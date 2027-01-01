// node tools/check-parking-routes.mjs
import assert from "node:assert/strict";
import { createWorld, ROAD, ZONE, TERRAIN, CIVIC } from "../js/sim/world.js";
import { apply, undo } from "../js/sim/ops.js";
import { computeRoadDist } from "../js/sim/fields.js";
import { CLASS } from "../js/sim/wealth.js";
import { KNOBS } from "../js/sim/rules.js";
import { parkingGate, parkingLots } from "../js/sim/parking.js";
import { motorTrips, motorGrid } from "../js/motor-trips.js";
import { createStreetLife } from "../js/street-life.js";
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
  w.road[at(10,13)]=ROAD.ROAD; // a corner is not a driveway
  assert.equal(parkingGate(w,a),null);
  w.road[at(11,13)]=ROAD.ROAD;
  for(let x=5;x<=9;x++) w.road[at(x,11)]=ROAD.ROAD;
  assert.deepEqual(parkingGate(w,a),{gate:at(9,11),facing:1});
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
  const first=network(w);
  assert.deepEqual([...first.homes.keys()],[high]);
  const trip=journey(first,high);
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
  assert.equal(journey(routes,home,new Map([[lot,8]])).parking,undefined);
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
  assert.equal(journey(network(w),home).parking,undefined);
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
  const bare=journey(network(w),home);
  assert.equal(bare.stop,at(25));
  assert.equal(bare.gate,at(8));
  assert.equal(bare.parking,undefined);
  const lot=build(w,at(30,27));
  const before=JSON.stringify(w);
  const routes=network(w), run=journey(routes,home);
  assert.equal(JSON.stringify(w),before,"allocation and routing are read-only");
  assert.equal(routes.upgrade(bare),true);
  assert.ok(routes.current(bare),"a new lot waits for the current round trip to end");
  assert.deepEqual(routes.homes.get(home),{anchor:spot,gate:at(8),facing:0,side:1,bay:0});
  assert.deepEqual(run.spot,routes.homes.get(home));
  assert.deepEqual(run.parking,{anchor:lot,gate:at(31),facing:0,steps:6});
  assert.deepEqual([run.driverId,run.origin,run.destination,run.purpose,run.stop],[1,home,job,"Work",at(31)]);
  legal(w,run);
  assert.ok(network(w).current(run));
  assert.equal(routes.upgrade(run),false);
  const loads=new Map([[lot,KNOBS.PARKING_SPACES]]);
  const kerb=journey(routes,home,loads);
  assert.equal(kerb.stop,at(25));
  assert.equal(kerb.parking,undefined);
  assert.equal(routes.upgrade(kerb,loads),false);
  assert.equal(routes.upgrade(kerb,new Map()),true);
  assert.equal(loads.get(lot),8);
  w.burning[lot+2]=1;
  assert.equal(network(w).current(run),false);
  w.burning[lot+2]=0;
  assert.ok(apply(w,{kind:"bulldoze",x0:32,y0:29,x1:32,y1:29}).ok);
  assert.equal(network(w).current(run),false);
  assert.equal(journey(network(w),home).parking,undefined);
  assert.ok(undo(w).ok);
  assert.ok(network(w).current(run));
  w.rubble[spot]=1;
  assert.equal(network(w).current(run),false);
  assert.equal(journey(network(w),home),undefined);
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
  assert.equal(journey(routes,out,new Map([[lot,5]])).parking,undefined);
  use.parking.bay=2;
  assert.equal(routes.current(use),false);
  use.parking.bay=7;
  assert.equal(routes.current(use),true);
  const own=journey(routes,homes[1]);
  assert.ok(!own?.parking,"a driver cannot park at the home gate again");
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
  assert.equal(journey(routes,visitor).parking,undefined);
  w.occupants[high[0]]=0;
  routes=network(w);
  assert.equal(routes.homes.get(low[0]).bay,0);
  assert.ok(routes.homes.has(low[1]));
  assert.equal(journey(routes,visitor).parking,undefined);
  w.occupants[high[1]]=w.occupants[high[2]]=0;
  routes=network(w);
  assert.equal(routes.reserved.get(lot),7);
  assert.ok(routes.homes.has(low[1]));
  assert.equal(journey(routes,visitor).parking.anchor,lot);
  assert.equal(journey(routes,visitor,new Map([[lot,1]])).parking,undefined);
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
// shop. Neither that nor a connection far down the road justifies a detour.
{
  const w=street();
  for (let x=15;x<55;x++) w.road[at(x,32)]=ROAD.ROAD;
  computeRoadDist(w);
  const home=address(w,at(5,29),ZONE.R), shop=address(w,at(25,31),ZONE.C);
  commute(w,home,shop);
  build(w,at(6,29),1);
  const lot=build(w,at(22,33));
  const curb=journey(network(w),home);
  assert.equal(curb.parking,undefined);
  assert.equal(curb.stop,at(25));
  w.road[at(52,31)]=ROAD.ROAD;
  computeRoadDist(w);
  assert.equal(journey(network(w),home).parking,undefined);
  w.road[at(22,31)]=ROAD.ROAD;
  computeRoadDist(w);
  const run=journey(network(w),home);
  assert.deepEqual(run.parking,{anchor:lot,gate:at(23,32),facing:2,steps:2});
  legal(w,run);
  w.flooded[at(22,31)]=1;
  assert.ok(!network(w).current(run));
  assert.equal(journey(network(w),home).parking,undefined);
}

{
  const w=street(), home=address(w,at(5,29),ZONE.R), job=address(w,at(8,29),ZONE.I);
  commute(w,home,job);
  const lot=build(w,at(4,31));
  const run=journey(network(w),home);
  assert.equal(run.spot.anchor,lot);
  assert.equal(run.parking,undefined);
  assert.equal(run.stop,at(8));
  assert.equal(network(w).upgrade(run),false);
  const spot=build(w,at(9,29),1);
  assert.ok(network(w).current(run),"four steps is too far for an individual home bay");
  w.road[at(8)]=0;
  w.road[at(7,31)]=ROAD.ROAD;
  computeRoadDist(w);
  assert.ok(!network(w).current(run));
  assert.notEqual(network(w).homes.get(home)?.anchor,spot);
}

// Commercial freight and out-of-town journeys retain their original stops.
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
  const run=journey(network(w),home);
  assert.deepEqual([run.purpose,run.parking,run.stop],["Out of town",undefined,at(0)]);
}

console.log("Parking passed. Gates, home assignments, visitor capacity, walk limits, detours, kerbs, edits and boulevard routes.");
