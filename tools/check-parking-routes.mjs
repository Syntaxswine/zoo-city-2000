// node tools/check-parking-routes.mjs
import assert from "node:assert/strict";
import { createWorld, ROAD, ZONE, TERRAIN, CIVIC } from "../js/sim/world.js";
import { apply, undo } from "../js/sim/ops.js";
import { computeRoadDist, commutePath, commuteTime, rides } from "../js/sim/fields.js";
import { CLASS } from "../js/sim/wealth.js";
import { KNOBS } from "../js/sim/rules.js";
import { lotSpaces, parkingEntrances, parkingGate, parkingLots, parkingVia } from "../js/sim/parking.js";
import { motorTrips, motorGrid } from "../js/motor-trips.js";
import { createStreetLife } from "../js/street-life.js";
import { courtDrive } from "../js/parking-layout.js";
import { parkedPose, parkingFlow } from "../js/parking-motion.js";
import { boulevardMap } from "../js/boulevards.js";

const at = (x,y=30)=>x+y*64;
const fresh = () => {
  const w=createWorld({seed:"Parking Row"});
  w.terrain.fill(TERRAIN.GRASS);
  w.road.fill(0);
  w.rail.fill(0);
  w.cash=10000;
  return w;
};
function build(w,anchor,side=3) {
  const r=apply(w,{kind:side===3 ? "parking":"parkingSpot",tx:anchor%64,ty:Math.floor(anchor/64)});
  assert.ok(r.ok,r.reason);
  return anchor;
}
function network(w) {
  const {exits,step}=motorGrid(w);
  return motorTrips(w,exits,step,boulevardMap(w));
}
function journey(trips,origin,loads=new Map()) {
  const source=trips.queue.find(s=>s.i===origin);
  return source && trips.plan(source,new Set(),false,loads);
}
function legal(w,run) {
  const {route}=run, {exits,step}=motorGrid(w);
  assert.equal(route[0].i,run.gate);
  assert.ok(route[0].home);
  assert.deepEqual(route.filter(p=>p.visit).map(p=>p.i),[run.stop]);
  for (let j=0;j<route.length;j++) {
    const i=route[j].i, next=route[(j+1)%route.length].i;
    assert.ok(exits.get(i)?.includes(step.indexOf(next-i)),"illegal road step "+i+" to "+next);
  }
}

for (const side of [1,3]) for (let facing=0;facing<4;facing++) {
  const w=fresh(), anchor=at(10,10), centre=anchor+(side>>1)*65;
  const gate=centre+[64,-1,-64,1][facing]*((side>>1)+1);
  assert.equal(parkingGate(w,anchor,side),null);
  w.road[gate]=ROAD.BRIDGE;
  assert.equal(parkingGate(w,anchor,side),null);
  w.road[gate]=ROAD.ROAD;
  for (const blocked of ["rail","wall","rubble","flooded","burning"]) {
    w[blocked][gate]=1;
    assert.equal(parkingGate(w,anchor,side),null);
    w[blocked][gate]=0;
  }
  assert.deepEqual(parkingGate(w,anchor,side),{gate,facing});
  build(w,anchor,side);
  assert.equal(parkingLots(w).has(anchor),side===3);
  w.flooded[anchor+(side-1)*65]=1;
  assert.equal(parkingGate(w,anchor,side),null);
  assert.equal(parkingLots(w).size,0);
}
{
  const w=fresh(), a=at(10,10);
  w.road[at(9,13)]=ROAD.ROAD; // diagonal only
  assert.equal(parkingGate(w,a),null);
  w.road[at(9,13)]=0;
  w.road[at(10,13)]=ROAD.ROAD;
  assert.equal(parkingGate(w,a).gate,at(10,13));
  w.road[at(11,13)]=ROAD.ROAD;
  for(let x=5;x<=9;x++) w.road[at(x,11)]=ROAD.ROAD;
  const two=parkingGate(w,a);
  assert.equal(two.gate,at(9,11));
  assert.equal(two.facing,1);
  assert.deepEqual(parkingEntrances(two).map(e=>e.gate),[at(9,11),at(11,13)]);
  w.road[at(8,11)]=0;
  assert.equal(parkingGate(w,a).facing,0);
  w.road[at(63,10)]=ROAD.ROAD;
  assert.equal(parkingGate(w,at(0,10),1),null,"no wrapping onto the last column");
}

function street(width=1) {
  const w=fresh();
  for(let y=30;y<30+width;y++) for(let x=1;x<60;x++) w.road[at(x,y)]=ROAD.ROAD;
  computeRoadDist(w);
  return w;
}
function address(w,i,zone,tier=1) {
  w.zone[i]=zone;
  w.tier[i]=tier;
  if (zone===ZONE.R) {
    w.occupants[i]=1;
    w.klass[i]=CLASS.AFFLUENT;
  } else w.staff[i]=1;
  return i;
}
function commute(w,home,job) {
  w.citizens.push({id:w.citizens.length+1,born:-360,home,job,species:"fox"});
}

// A closer household always wins. Only an equal walk calls for a
// tie-break, first by affluence, then by density and stable addresses.
{
  const w=street(), spot=build(w,at(12,29),1);
  const high=address(w,at(12,31),ZONE.R), near=address(w,at(13,31),ZONE.R);
  const far=address(w,at(10,31),ZONE.R), rich=address(w,at(15,31),ZONE.R);
  const outside=address(w,at(16,31),ZONE.R);
  w.klass[high]=w.klass[far]=CLASS.MODEST;
  w.klass[near]=CLASS.POVERTY;
  w.maxTier[near]=w.maxTier[far]=w.maxTier[outside]=1;
  assert.ok(apply(w,{kind:"publicParking",tx:44,ty:27}).ok);
  const job=address(w,at(45,31),ZONE.I);
  assert.equal(journey(network(w),high),null,"no driver at this address");
  commute(w,high,job);
  w.citizens[0].born=-60;
  assert.equal(journey(network(w),high),null,"children cannot drive");
  w.citizens[0].born=-360;
  const first=network(w);
  assert.deepEqual([...first.homes.keys()],[high]);
  const trip=journey(first,high);
  assert.equal(trip.destination,job);
  w.occupants[high]=0;
  assert.ok(!network(w).current(trip));
  assert.deepEqual([...network(w).homes.keys()],[near]);
  const tied=address(w,at(11,31),ZONE.R);
  assert.deepEqual([...network(w).homes.keys()],[tied]);
  w.klass[tied]=CLASS.MODEST;
  assert.deepEqual([...network(w).homes.keys()],[near]);
  w.occupants[tied]=0;
  w.flooded[at(13)]=1;
  assert.deepEqual([...network(w).homes.keys()],[far]);
  w.occupants[far]=0;
  assert.equal(network(w).homes.size,0);
  w.flooded[at(13)]=0;
  w.occupants[near]=w.occupants[rich]=0;
  assert.equal(network(w).homes.get(outside).anchor,spot);
  const extra=build(w,at(11,29),1);
  assert.deepEqual([...network(w).homes.values()].map(s=>s.anchor),[spot]);
  w.occupants[near]=w.occupants[far]=1;
  const both=network(w);
  assert.equal(both.homes.get(near).anchor,spot);
  assert.equal(both.homes.get(far).anchor,extra);
  assert.equal(both.queue.length,2);
}

// A public court can receive the car, never generate it. Drive from
// the exact single bay, park off street and return to that same space.
for (const width of [1,2,3]) {
  const w=street(width), lot=at(24,27);
  assert.ok(apply(w,{kind:"publicParking",tx:24,ty:27}).ok);
  const neighbour=address(w,at(25,30+width),ZONE.R);
  assert.equal(network(w).queue.length,0);
  assert.equal(network(w).reserved.has(lot),false);
  const spot=build(w,at(8,29),1);
  const home=address(w,at(6,29),ZONE.R), job=address(w,at(27,29),ZONE.C);
  w.klass[home]=CLASS.MODEST;
  w.maxTier[home]=1;
  commute(w,home,job);
  const routes=network(w), run=journey(routes,home);
  assert.equal(routes.homes.has(neighbour),false);
  assert.deepEqual([run.driverId,run.gate,run.stop,run.purpose],[1,at(8),at(25),"Work"]);
  assert.equal(run.parking.anchor,lot);
  assert.ok(run.parking.publicLot && !run.parking.strip && routes.current(run));
  legal(w,run);
  assert.equal(journey(routes,home,new Map([[lot,7]])).parking.anchor,lot);
  assert.equal(journey(routes,home,new Map([[lot,8]])),null);
  const life=createStreetLife(w);
  assert.equal(life.parkingAt(spot).parked,1);
  assert.equal(life.parkingAt(lot).arriving,1);
  let visited=false,returned=false;
  for (let i=0;i<1500 && !returned;i++) {
    life.update(.05);
    if (i%37===0) life.refresh();
    const s=life.parkingAt(lot);
    assert.equal(s.reserved,0);
    if (s.visitors) {
      visited=true;
      assert.equal(life.parkingAt(spot).away,1);
      assert.ok(life.list()[0].road.parking.publicLot);
    }
    returned=visited && life.parkingAt(spot).parked===1;
  }
  assert.ok(returned);
  w.burning[lot+1]=1;
  assert.ok(!network(w).current(run));
  assert.equal(journey(network(w),home),null);
  w.burning[lot+1]=0;
  w.civic[lot]=CIVIC.PARKING;
  assert.ok(!network(w).current(run),"a shared lot is a different type of booking");
  assert.deepEqual(new Set(network(w).homes.keys()),new Set([home,neighbour]));
  w.klass[neighbour]=CLASS.MODEST;
  w.maxTier[neighbour]=1;
  assert.equal(network(w).homes.get(neighbour)?.anchor,lot,"a modest low-density home can claim a lot car");
}

for (const width of [1,2,3]) {
  const w=street(width);
  const home=address(w,at(5,29),ZONE.R), job=address(w,at(25,29),ZONE.I);
  commute(w,home,job);
  assert.equal(network(w).queue.length,0,"a private car needs a home bay");
  const spot=build(w,at(8,29),1);
  assert.equal(journey(network(w),home),null,"no visitor parking at work");
  const lot=build(w,at(30,27));
  const before=JSON.stringify(w);
  const routes=network(w), run=journey(routes,home);
  assert.equal(JSON.stringify(w),before,"allocation and routing are read-only");
  assert.equal(run.walkSteps,9,"three steps at home and six at work");
  assert.equal(routes.current({...run,parking:undefined}),false,"drop a stale kerb stop");
  assert.deepEqual(routes.homes.get(home),{anchor:spot,gate:at(8),facing:0,side:1,bay:0});
  assert.deepEqual(run.spot,routes.homes.get(home));
  assert.deepEqual(run.parking,{anchor:lot,gate:at(31),facing:0,steps:6});
  assert.deepEqual([run.driverId,run.origin,run.destination,run.purpose,run.stop],[1,home,job,"Work",at(31)]);
  legal(w,run);
  assert.ok(network(w).current(run));
  assert.equal(routes.upgrade(run),false);
  const loads=new Map([[lot,KNOBS.PARKING_SPACES]]);
  assert.equal(journey(routes,home,loads),null,"a full visitor lot precludes driving");
  loads.set(lot,KNOBS.PARKING_SPACES-1);
  assert.equal(journey(routes,home,loads).parking.anchor,lot);
  loads.set(lot,KNOBS.PARKING_SPACES);
  assert.equal(loads.get(lot),8);
  w.burning[lot+2]=1;
  assert.equal(network(w).current(run),false);
  w.burning[lot+2]=0;
  assert.ok(apply(w,{kind:"bulldoze",x0:32,y0:29,x1:32,y1:29}).ok);
  assert.equal(network(w).current(run),false);
  assert.equal(journey(network(w),home),null);
  assert.ok(undo(w).ok);
  assert.ok(network(w).current(run));
  w.rubble[spot]=1;
  assert.equal(network(w).current(run),false);
  assert.equal(journey(network(w),home),undefined);
}

// The same gates are available throughout. The car saves two steps at first.
// A plaza at one station ties it, and two plazas make the train the clear winner.
{
  const w=street();
  build(w,at(7,29),1);
  assert.ok(apply(w,{kind:"publicParking",tx:38,ty:31}).ok);
  assert.ok(apply(w,{kind:"rail",tiles:Array.from({length:33},(_,k)=>at(k+5,27))}).ok);
  for (const tx of [6,36]) assert.ok(apply(w,{kind:"station",tx,ty:27}).ok);
  const home=address(w,at(6,31),ZONE.R), job=address(w,at(36,31),ZONE.I);
  commute(w,home,job);
  const walkToTrain=()=>{
    const {path}=commutePath(w,"fox",at(6),at(36));
    assert.ok(rides(path));
    return commuteTime(path);
  };
  const before=network(w), run=journey(before,home);
  assert.equal(walkToTrain(),6);
  assert.equal(run.walkSteps,4);
  const car=before.commutes().jobs.get(run.driverId);
  assert.equal(car.mode,"car");
  assert.equal(commuteTime(car),4);
  assert.ok(!rides(car));
  for (const [x,steps] of [[6,4],[36,2]]) {
    assert.ok(apply(w,{kind:"plaza",x0:x,x1:x,y0:28,y1:29}).ok);
    assert.equal(walkToTrain(),steps);
    const after=network(w);
    assert.equal(journey(after,home),null);
    assert.equal(after.commutes().jobs.size,0);
    assert.equal(after.current(run),false);
  }
  assert.ok(undo(w).ok);
  assert.equal(walkToTrain(),4);
  assert.ok(apply(w,{kind:"dirt",x0:6,x1:6,y0:28,y1:29}).ok);
  assert.equal(walkToTrain(),6);
  assert.equal(journey(network(w),home).walkSteps,4);
}

// A private space cannot pull a household away from a closer lot.
// Shared home reservations occupy the lowest bays, even while away.
{
  const w=street();
  const privateBay=build(w,at(16,29),1), lot=build(w,at(18,27));
  const nearer=address(w,at(18,31),ZONE.R);
  assert.equal(network(w).homes.get(nearer).anchor,lot);
  w.occupants[nearer]=0;
  const out=address(w,at(5,31),ZONE.R), shop=address(w,at(18,32),ZONE.C);
  build(w,at(5,29),1);
  const homes=[16,19,20,21].map(x=>address(w,at(x,31),ZONE.R));
  commute(w,out,shop);
  const routes=network(w);
  assert.equal(routes.homes.get(homes[0]).anchor,privateBay);
  assert.equal(routes.reserved.get(lot),3);
  assert.deepEqual(homes.slice(1).map(i=>routes.homes.get(i).bay),[0,1,2]);
  const use=journey(routes,out,new Map([[lot,4]]));
  assert.equal(use.parking.anchor,lot);
  assert.equal(journey(routes,out,new Map([[lot,5]])),null);
  use.parking.bay=2;
  assert.equal(routes.current(use),false);
  use.parking.bay=7;
  assert.equal(routes.current(use),true);
  commute(w,homes[1],shop);
  assert.equal(journey(network(w),homes[1]),null,"a driver cannot park at the home gate again");
  w.flooded[at(19)]=1;
  assert.ok(!network(w).current(use));
}

// Where the two walks overlap, use the closer gate for each occupied
// address. Closing a gate transfers those cars to the other lot.
{
  const w=street(), west=build(w,at(9,27)), east=build(w,at(21,27));
  const a=address(w,at(15,31),ZONE.R), b=address(w,at(17,31),ZONE.R);
  w.klass[a]=CLASS.POVERTY;
  w.klass[b]=CLASS.MODEST;
  w.maxTier[b]=1;
  const routes=network(w);
  assert.equal(routes.homes.get(a).anchor,west);
  assert.equal(routes.homes.get(b).anchor,east);
  assert.equal(routes.reserved.get(west)+routes.reserved.get(east),2);
  w.flooded[at(10,29)]=1;
  const next=network(w);
  assert.equal(next.homes.get(a).anchor,east);
  assert.equal(next.homes.get(b).anchor,east);
  assert.equal(next.reserved.get(east),2);
}

// Four residents take the first four places. The fifth car belongs to
// the nearer household until an affluent neighbour is just as close.
{
  const w=street();
  assert.ok(apply(w,{kind:"residentStrip",tx:12,ty:29}).ok);
  for (const x of [11,12,13,14]) address(w,at(x,31),ZONE.R);
  const near=address(w,at(15,31),ZONE.R), far=address(w,at(16,31),ZONE.R);
  w.klass[near]=CLASS.POVERTY;
  const first=network(w).homes;
  assert.equal(first.size,5);
  assert.equal(first.get(near).gate,at(14));
  assert.ok(!first.has(far));
  const tied=address(w,at(15,29),ZONE.R);
  w.maxTier[tied]=1;
  const next=network(w).homes;
  assert.equal(next.get(tied).gate,at(14));
  assert.ok(!next.has(near) && !next.has(far));
  w.klass[tied]=CLASS.MODEST;
  assert.ok(network(w).homes.has(near),"density only decides after distance and affluence");
}

// At most eight households can use a shared lot. One additional home
// remains a destination even though it cannot send out a car of its own.
{
  const w=street(), lot=build(w,at(18,27));
  for (const y of [31,32]) for(let x=16;x<=22;x++) address(w,at(x,y),ZONE.R);
  const routes=network(w);
  assert.equal(routes.homes.size,8);
  assert.equal(routes.reserved.get(lot),8);
  assert.equal(routes.queue.length,8);
  assert.deepEqual([...routes.homes.values()].map(s=>s.bay),[0,1,2,3,4,5,6,7]);
  assert.deepEqual(network(w).homes,routes.homes);
}

// Closer low-density homes beat apartments further down the road.
// At equal distance and wealth an apartment gets a space first.
{
  const w=street(), lot=build(w,at(18,27));
  const low=[19,20].map(x=>address(w,at(x,31),ZONE.R));
  for (const i of low) w.maxTier[i]=1;
  const high=[16,17,18,21,22].map(x=>address(w,at(x,31),ZONE.R));
  for (const x of [16,17,18]) high.push(address(w,at(x,32),ZONE.R));
  const visitor=address(w,at(5,31),ZONE.R), destination=address(w,at(23,29),ZONE.C);
  build(w,at(5,29),1);
  commute(w,visitor,destination);
  let routes=network(w);
  assert.ok(low.every(i=>routes.homes.has(i)));
  assert.equal(routes.homes.get(low[0]).bay,0);
  assert.ok(routes.homes.get(high[2]).bay<routes.homes.get(low[1]).bay);
  assert.equal(routes.reserved.get(lot),8);
  assert.ok(high.some(i=>!routes.homes.has(i)));
  assert.equal(journey(routes,visitor),null);
  w.occupants[high[0]]=0;
  routes=network(w);
  assert.equal(routes.homes.get(low[0]).bay,0);
  assert.ok(routes.homes.has(low[1]));
  assert.equal(journey(routes,visitor),null);
  w.occupants[high[1]]=w.occupants[high[2]]=0;
  routes=network(w);
  assert.equal(routes.reserved.get(lot),7);
  assert.ok(routes.homes.has(low[1]));
  assert.equal(journey(routes,visitor).parking.anchor,lot);
  assert.equal(journey(routes,visitor,new Map([[lot,1]])),null);
}
{
  const w=street(), spot=build(w,at(15,29),1), lot=build(w,at(18,27));
  const low=address(w,at(15,31),ZONE.R), high=address(w,at(16,31),ZONE.R);
  w.maxTier[low]=1;
  const routes=network(w);
  assert.equal(routes.homes.get(low).anchor,spot);
  assert.equal(routes.homes.get(high).anchor,lot);
}

// Picking a visitor bay changes neither the outing nor its destination.
// A home with its own single bay can still receive visitors at a shared lot.
for (const purpose of ["Shopping","Outing","Visit"]) {
  const w=street(), home=address(w,at(5,29),ZONE.R), destination=at(25,29);
  build(w,at(5,31),1);
  if (purpose==="Outing") w.civic[destination]=CIVIC.PARK;
  else address(w,destination,purpose==="Visit" ? ZONE.R : ZONE.C);
  if (purpose==="Visit") build(w,at(25,31),1);
  const near=build(w,at(28,27)), far=build(w,at(18,27));
  commute(w,home,-1);
  const routes=network(w);
  assert.equal(routes.homes.get(destination)?.anchor,purpose==="Visit" ? at(25,31) : undefined);
  const run=journey(routes,home);
  assert.deepEqual([run.purpose,run.destination,run.parking.anchor,run.parking.steps],[purpose,destination,near,4]);
  const next=journey(routes,home,new Map([[near,8]]));
  assert.deepEqual([next.parking.anchor,next.parking.steps],[far,6]);
  assert.equal(routes.upgrade(next),false,"do not move an assigned visitor between lots");
  legal(w,next);
  w.road[at(17)]=0;
  assert.equal(network(w).current(next),false);
}

// A nearby disconnected street may reach the other door of the same
// shop. A long drive is fine once the gate becomes reachable.
{
  const w=street();
  for (let x=15;x<55;x++) w.road[at(x,32)]=ROAD.ROAD;
  computeRoadDist(w);
  const home=address(w,at(5,29),ZONE.R), shop=address(w,at(25,31),ZONE.C);
  commute(w,home,shop);
  build(w,at(6,29),1);
  const lot=build(w,at(22,33));
  assert.equal(journey(network(w),home),null);
  w.road[at(52,31)]=ROAD.ROAD;
  computeRoadDist(w);
  const detour=journey(network(w),home);
  assert.equal(detour.parking.anchor,lot);
  assert.ok(detour.route.some(p=>p.i===at(52,31)));
  legal(w,detour);
  w.road[at(22,31)]=ROAD.ROAD;
  computeRoadDist(w);
  const run=journey(network(w),home);
  assert.deepEqual(run.parking,{anchor:lot,gate:at(23,32),facing:2,steps:2});
  legal(w,run);
  w.flooded[at(22,31)]=1;
  assert.ok(!network(w).current(run));
  assert.ok(network(w).current(detour));
  w.flooded[at(52,31)]=1;
  assert.equal(journey(network(w),home),null);
}

{
  const w=street(), home=address(w,at(5,29),ZONE.R), job=address(w,at(8,29),ZONE.I);
  commute(w,home,job);
  const lot=build(w,at(4,31));
  assert.equal(network(w).homes.get(home).anchor,lot);
  assert.equal(journey(network(w),home),null);
  const spot=build(w,at(9,29),1);
  assert.equal(network(w).homes.get(home).anchor,lot,"keep the nearer home bay");
  assert.ok(apply(w,{kind:"publicParking",tx:10,ty:27}).ok);
  assert.equal(journey(network(w),home),null,"walking three steps ties the car's walk");
  assert.ok(apply(w,{kind:"parkingStrip",tx:7,ty:31}).ok);
  const run=journey(network(w),home);
  assert.equal(run.walkSteps,0);
  assert.equal(run.stop,at(8));
  w.road[at(8)]=0;
  w.road[at(7,32)]=ROAD.ROAD;
  computeRoadDist(w);
  assert.ok(!network(w).current(run));
  assert.notEqual(network(w).homes.get(home)?.anchor,spot);
}

// Both ends can be inside a court. Reach follows the public street even
// when the final lot is offset and one or more aisles behind the entrance.
{
  const w=street(), add=(kind,tx,ty)=>{
    const result=apply(w,{kind,tx,ty});
    assert.ok(result.ok,result.reason);
    return at(tx,ty);
  };
  // Both walks are at the 20-step limit. Route the street around a block
  // so that walking the entire way would take more than 40 steps.
  for(let x=29;x<=32;x++) w.road[at(x)]=0;
  for(let y=31;y<=50;y++) w.road[at(28,y)]=w.road[at(33,y)]=ROAD.ROAD;
  for(let x=29;x<=32;x++) w.road[at(x,50)]=ROAD.ROAD;
  computeRoadDist(w);
  const front=add("publicParking",4,27);
  const corner=add("publicParking",4,24);
  const back=add("parking",7,22);
  const home=address(w,at(25,31),ZONE.R);
  const far=address(w,at(26,31),ZONE.R);
  const job=address(w,at(36,31),ZONE.I);
  commute(w,home,job);
  const workGate=add("publicParking",55,27);
  const workBack=add("publicParking",56,24);
  const routes=network(w), loads=new Map([[workGate,10]]);
  assert.equal(routes.homes.get(home).anchor,back);
  assert.ok(!routes.homes.has(far));
  assert.equal(routes.residentBays.size,1);
  const run=journey(routes,home,loads);
  assert.deepEqual([run.gate,run.stop,run.parking.anchor,run.parking.steps],[at(5),at(56),workBack,20]);
  assert.equal(run.spot.court.parent.anchor,corner);
  assert.equal(run.spot.court.parent.parent.anchor,front);
  assert.equal(run.parking.court.parent.anchor,workGate);
  assert.ok(network(w).current(run));
  legal(w,run);
  loads.set(workBack,10);
  assert.equal(run.walkSteps,40);
  assert.equal(journey(routes,home,loads),null);
  w.staff[job]=0;
  w.citizens[0].job=address(w,at(35,31),ZONE.I);
  assert.equal(journey(network(w),home),null,"21 steps is beyond visitor parking reach");
  w.citizens[0].job=job;
  w.staff[job]=1;
  w.flooded[corner+1]=1;
  assert.ok(!network(w).current(run));
  assert.equal(network(w).homes.size,0);
}

// Work trips use a real private aisle. In particular a right turn and
// a one-tile overlap must not cause a straight sweep across empty land.
{
  const w=street();
  for (const [kind,tx,ty] of [["publicParking",8,27],["publicParking",8,24],["parking",11,22],
      ["publicParking",39,27],["publicParking",39,24]]) assert.ok(apply(w,{kind,tx,ty}).ok);
  const back=at(11,22), links=[at(8,27),at(8,24),back];
  for (let x=6;x<14;x++) commute(w,address(w,at(x,31),ZONE.R),address(w,at(36+x-6,31),ZONE.I));
  const life=createStreetLife(w), visits=new Set(), returned=new Set(), covered=new Set();
  assert.equal(life.parkingAt(back).reserved,8);
  for (let t=0;t<6600;t++) {
    if (t%60===0) life.refresh();
    life.update(.05);
    const busy=new Set();
    for (const car of life.list()) {
      const p=car.road.parking;
      if (!p) continue;
      if (car.t===car.road.flow.parkAt) {
        if (car.index) visits.add(car.id);
        else if (visits.has(car.id)) returned.add(car.id);
      } else {
        assert.ok(!busy.has(p.gate),"two cars moving in one shared driveway");
        busy.add(p.gate);
      }
      if (p.anchor!==back || car.pose.ty>=29.5) continue;
      const a=links.find(i=>Math.abs(car.pose.tx-i%64-1)<=1.5 && Math.abs(car.pose.ty-Math.floor(i/64)-1)<=1.5);
      assert.ok(a,"car crossed the grass");
      covered.add(a);
    }
    if (returned.size>=8) break;
  }
  assert.deepEqual(covered,new Set(links));
  assert.ok(returned.size>=8,"drivers made the full round trip through the connected lots");
}

// Each lot contributes the lane on its own side of the divider. With
// two rows of five, drivers can pass between lots while another parks.
{
  const w=street(), front=build(w,at(12,27)), rear=build(w,at(12,24));
  const seats=parkingLots(w);
  assert.equal(seats.get(front).court.edges,7<<6);
  assert.equal(seats.get(rear).court.edges,7);
  const side=build(w,at(15,25));
  const door=parkingGate(w,side);
  assert.equal(door.gate,at(13));
  for (const returning of [true,false]) {
    const path=courtDrive(door.court,64,returning);
    assert.ok(path.every(p=>Number.isFinite(p.angle)));
    const seam=14.5;
    const lanes=new Set();
    for (const p of path) if (Math.abs(p.tx-seam)<.4 && Math.abs(Math.sin(p.angle))>.99) {
      const dy=Math.sin(p.angle)*(returning ? -1 : 1);
      assert.ok((p.tx-seam)*dy<0,"drive on the right of the divider");
      lanes.add(Math.sign(dy));
    }
    assert.equal(lanes.size,2);
  }
  assert.ok(undo(w).ok);
  for(const ty of [27,24]) assert.ok(apply(w,{kind:"publicParking",tx:41,ty}).ok);
  for(let x=4;x<24;x++) commute(w,address(w,at(x,31),ZONE.R),address(w,at(35+x%16,31),ZONE.I));
  const life=createStreetLife(w), returns=new Set();
  for (const site of [front,rear]) assert.equal(life.parkingAt(site).reserved,10);
  let passing=false;
  for (let t=0;t<8000;t++) {
    if (t%60===0) life.refresh();
    life.update(.05);
    let inbound=false, outbound=false;
    for (const c of life.list()) {
      if (c.road.parking?.gate!==at(13)) continue;
      if (c.t<c.road.flow.parkAt) inbound=true;
      else if (c.t>c.road.flow.parkAt) outbound=true;
      else if (c.trip) returns.add(c.run.origin);
    }
    passing ||= inbound && outbound;
    if (returns.size===20 && passing) break;
  }
  assert.equal(returns.size,20);
  assert.ok(passing,"opposing movements can coexist in linked lots");
}

// On every side, even a one-tile end-on road opens into the same fixed
// bays. An uninterrupted three-tile kerb gets a single centred opening.
for (const shift of [-1,0,1]) {
  const w=fresh(), a=at(30,30), gates=[];
  for (const [dx,dy] of [[0,1],[-1,0],[0,-1],[1,0]]) {
    const i=at(31+2*dx+shift*dy,31+2*dy-shift*dx);
    w.road[i]=w.road[i+dx+64*dy]=ROAD.ROAD;
    gates.push(i);
    if (!shift) w.road[i-dy+64*dx]=w.road[i+dy-64*dx]=ROAD.ROAD;
  }
  build(w,a);
  const lots=parkingLots(w), main=lots.get(a);
  assert.equal(lotSpaces(main),8);
  assert.deepEqual(new Set(parkingEntrances(main).map(e=>e.gate)),new Set(gates));
  assert.equal(main.court.openings,(1<<(1+shift)) | (1<<(4+shift)) | (1<<(7-shift)) | (1<<(10-shift)),
    "the painted cuts meet the road on all four sides");
  assert.equal(parkingVia(w,lots,a,at(29,29)),null);
  for (const {gate,facing} of parkingEntrances(main)) {
    const drive=parkingVia(w,lots,a,gate);
    assert.equal(drive.facing,main.facing);
    const [dx,dy]=[[0,1],[-1,0],[0,-1],[1,0]][facing];
    const curb=sign=>({tx:gate%64+dx*.5+sign*dy*.18,ty:Math.floor(gate/64)+dy*.5-sign*dx*.18,
      angle:Math.atan2(dy*sign,dx*sign)});
    for (let bay=0;bay<8;bay++) {
      const space={anchor:a,side:3,bay,...drive};
      assert.deepEqual(parkedPose(space,64),parkedPose({...space,...main},64));
      const flow=parkingFlow(space,64,curb(-1),curb(1));
      assert.ok(flow.parkAt>0 && flow.parkAt<1);
      for (const p of flow.samples) {
        const atGate=Math.abs(p.tx-gate%64)<=.5 && Math.abs(p.ty-Math.floor(gate/64))<=.5;
        assert.ok(Number.isFinite(p.angle) && (atGate ||
          (Math.abs(p.tx-31)<=1.5 && Math.abs(p.ty-31)<=1.5)),"turn stays inside the opening");
      }
    }
  }
}

// The two streets are disconnected. A resident can walk into a public
// lot to reach a reserved car in the back, then drive out the opposite
// way. The visitor lot at the shops can overflow through either gate.
{
  const w=street();
  for (let x=1;x<60;x++) w.road[at(x,23)]=ROAD.ROAD;
  const put=(kind,x,y)=>{
    const op=apply(w,{kind,tx:x,ty:y});
    assert.ok(op.ok,op.reason);
    return at(x,y);
  };
  const walkIn=put("publicParking",4,27), garage=put("parking",4,24);
  const near=put("publicParking",40,24), rear=put("publicParking",40,27);
  const home=address(w,at(5,31),ZONE.R), job=address(w,at(41,22),ZONE.C);
  commute(w,home,job);
  const trips=network(w), loads=new Map([[near,10]]);
  assert.equal(trips.residentBays.get(garage).length,10);
  assert.equal(trips.homes.get(home).gate,at(5,30));
  assert.equal(trips.homes.get(home).court.parent.anchor,walkIn);
  const run=journey(trips,home,loads);
  assert.deepEqual([run.gate,run.spot.gate,run.stop,run.parking.anchor],[at(5,23),at(5,23),at(41,23),rear]);
  assert.equal(run.parking.court.parent.anchor,near);
  assert.equal(run.spot.bay,trips.homes.get(home).bay);
  assert.ok(trips.current(run));
  legal(w,run);
  assert.ok(run.route.every(p=>Math.floor(p.i/64)===23),"never use parking as a road shortcut");
  loads.set(rear,10);
  assert.equal(journey(trips,home,loads),null,"two gates do not double the bay count");
  for (let x=4;x<=6;x++) w.flooded[at(x,23)]=1;
  const changed=network(w);
  assert.ok(!changed.current(run));
  assert.equal(changed.homes.get(home).gate,at(5,30));
  assert.notEqual(journey(changed,home)?.destination,job);
}

// Two shopping strips face separate streets. Traffic turns through a
// short driveway on each side, sharing eight bays without overbooking.
{
  const w=street(), lot=at(32,26);
  for(let x=1;x<60;x++) w.road[at(x,24)]=ROAD.ROAD;
  w.road[at(33,25)]=w.road[at(33,29)]=ROAD.ROAD;
  assert.ok(apply(w,{kind:"publicParking",tx:32,ty:26}).ok);
  for(const y of [24,30]) for(const x of [12,15,47,50]) build(w,at(x,y===24?23:31),1);
  computeRoadDist(w);
  for(const y of [24,30]) for(const [x,j] of [[12,30],[15,31],[47,35],[50,36]]){
    const side=y===24 ? 1 : -1;
    commute(w,address(w,at(x,y+side),ZONE.R),address(w,at(j,y+side),ZONE.C));
  }
  const life=createStreetLife(w), visited=new Set(), returned=new Set(), entrances=new Set();
  for(let k=0;k<6800 && returned.size<8;k++){
    if(k%100===0)life.refresh();
    life.update(.05);
    const status=life.parkingAt(lot);
    assert.ok(status.arriving+status.parked<=8);
    for(const c of life.list()){
      if (!c.road.parking || c.t!==c.road.flow.parkAt) continue;
      if(c.index) {
        visited.add(c.id);
        entrances.add(c.run.stop);
      } else if(visited.has(c.id)) returned.add(c.run.origin);
    }
  }
  assert.deepEqual(entrances,new Set([at(33,25),at(33,29)]));
  assert.equal(returned.size,8,"all shoppers returned from both approaches");
}

// Commercial freight retains its loading stop. A private car needs a real destination.
{
  const w=street(), store=address(w,at(5,29),ZONE.C,3);
  const home=address(w,at(25,29),ZONE.R);
  build(w,at(28,27));
  const delivery=journey(network(w),store);
  assert.equal(delivery.destination,home);
  assert.equal(delivery.purpose,"Delivery");
  assert.ok(delivery.freight && !delivery.spot && !delivery.parking);
  assert.equal(delivery.stop,at(25));
  legal(w,delivery);
}
{
  const w=street();
  w.road[at(0)]=ROAD.ROAD;
  const home=address(w,at(14,29),ZONE.R);
  build(w,at(14,31),1);
  build(w,at(1,27));
  commute(w,home,-1);
  assert.equal(journey(network(w),home),null,"no invented out-of-town drive");
}

console.log("Parking passed. Gates, drivers, home assignments, visitor capacity, walk limits, detours, edits and boulevard routes.");
