// node tools/check-strip-routes.mjs
import assert from "node:assert/strict";
import { createWorld, ROAD, ZONE, TERRAIN, CIVIC, civicTiles } from "../js/sim/world.js";
import { apply, undo } from "../js/sim/ops.js";
import { computeRoadDist } from "../js/sim/fields.js";
import { CLASS } from "../js/sim/wealth.js";
import { KNOBS } from "../js/sim/rules.js";
import { parkingStrip, parkingLots, bookVisitor, stripBayFree } from "../js/sim/parking.js";
import { motorTrips, motorGrid } from "../js/motor-trips.js";
import { boulevardMap } from "../js/boulevards.js";

const at = (x,y=30)=>x+y*64;
const fresh = () => {
  const w=createWorld({seed:"Visitor Strip"});
  w.terrain.fill(TERRAIN.GRASS);
  w.road.fill(0);
  w.rail.fill(0);
  w.cash=10000;
  return w;
};
function build(w,anchor,kind="parkingStrip") {
  const r=apply(w,{kind,tx:anchor%64,ty:Math.floor(anchor/64)});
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

// Use the same approach relative to each frontage, rotating the whole street.
function street(facing=0,lanes=1) {
  const w=fresh(), along=[1,64,-1,-64][facing], front=[64,-1,-64,1][facing];
  const local=(x,y=0)=>at(30,30)+along*x+front*y;
  const anchor=Math.min(local(-1,-1),local(1,-1));
  for (let x=-22;x<=22;x++) for (let y=0;y<lanes;y++) w.road[local(x,y)]=ROAD.ROAD;
  computeRoadDist(w);
  return {w,local,anchor};
}
function trip({w,local},x=0,lanes=1) {
  build(w,local(-16,-1),"parkingSpot");
  const home=address(w,local(-17,-1),ZONE.R), job=address(w,local(x,lanes),ZONE.I);
  commute(w,home,job);
  return {home,job};
}

for (let facing=0;facing<4;facing++) {
  const {w,anchor,local}=street(facing);
  const width=facing%2 ? 1:3, height=4-width;
  const gates=[local(-1),local(0),local(1)];
  const geometry={width,height,gate:gates[1],facing,gates};
  assert.deepEqual(parkingStrip(w,anchor),geometry);
  assert.equal(parkingStrip(w,anchor,height),null);
  for (const i of gates) {
    for (const key of ["rail","wall","flooded","burning","rubble"]) {
      w[key][i]=1;
      assert.equal(parkingStrip(w,anchor),null);
      w[key][i]=0;
    }
    w.elevated[i]=1;
    assert.deepEqual(parkingStrip(w,anchor),geometry);
    w.elevated[i]=0;
    for (const road of [0,ROAD.BRIDGE]) {
      w.road[i]=road;
      assert.equal(parkingStrip(w,anchor),null);
    }
    w.road[i]=ROAD.ROAD;
  }
  build(w,anchor);
  assert.equal(w.civic[anchor],CIVIC.PARKING_STRIP);
  assert.equal(w.civicSize[anchor],width);
  assert.deepEqual(parkingStrip(w,anchor,width),geometry);
  assert.equal(civicTiles(w,anchor).length,3);
  for (const i of civicTiles(w,anchor)) for (const key of ["flooded","rubble","burning"]) {
    w[key][i]=1;
    assert.equal(parkingStrip(w,anchor,width),null);
    w[key][i]=0;
  }
  address(w,local(3,-1),ZONE.R);
  const routes=network(w);
  assert.equal(parkingLots(w).size,0);
  assert.equal(routes.queue.length,0,"visitor bays never generate cars");
  assert.equal(routes.homes.size,0);
  assert.equal(routes.reserved.size,0);
}

for (const lanes of [1,2,3]) for (let facing=0;facing<4;facing++) {
  const streetPlan=street(facing,lanes), {w,anchor,local}=streetPlan;
  build(w,anchor);
  const {home,job}=trip(streetPlan,0,lanes);
  const before=JSON.stringify(w), routes=network(w), loads=new Map(), arrivals=[];
  for (let k=0;k<KNOBS.PARKING_STRIP_SPACES;k++) {
    const run=journey(routes,home,loads), slot=run.parking;
    assert.ok(slot);
    const offset=[-1,-1,0,1,1][slot.bay], width=facing%2 ? 1:3;
    assert.deepEqual(slot,{anchor,strip:true,width,height:4-width,gate:local(offset),
      facing,steps:Math.abs(offset)+lanes-1,bay:slot.bay});
    assert.deepEqual([run.origin,run.destination,run.purpose,run.stop],[home,job,"Work",slot.gate]);
    legal(w,run);
    assert.ok(routes.current(run));
    assert.ok(bookVisitor(loads,slot));
    assert.equal(bookVisitor(loads,slot),false);
    assert.equal(loads.get(anchor),k+1);
    assert.equal(stripBayFree(loads,slot),false);
    arrivals.push(run);
  }
  assert.equal(arrivals[0].parking.bay,2,"shortest walk first");
  assert.deepEqual(arrivals.map(r=>r.parking.bay).sort(),[0,1,2,3,4]);
  assert.equal(journey(routes,home,loads),null,"a full strip has no visitor bay");
  for (const released of arrivals) {
    const remaining=new Map();
    for (const r of arrivals) if (r!==released) bookVisitor(remaining,r.parking);
    const resumed=journey(routes,home,remaining);
    assert.deepEqual(resumed.parking,released.parking);
    assert.ok(routes.current(resumed));
  }
  assert.equal(JSON.stringify(w),before);
  const first=arrivals[0];
  assert.equal(routes.current({...first,parking:{...first.parking,bay:0}}),false);
  w.flooded[local(1)]=1;
  assert.equal(network(w).current(first),false);
  w.flooded[local(1)]=0;
  const corner=local(-1,-1), x=corner%64, y=Math.floor(corner/64);
  assert.ok(apply(w,{kind:"bulldoze",x0:x,y0:y,x1:x,y1:y}).ok);
  assert.equal(network(w).current(first),false);
  assert.equal(journey(network(w),home),null);
  assert.ok(undo(w).ok);
  assert.ok(network(w).current(first));
}

// A visitor can use a strip for errands and outings. Freight stays at
// its loading address even with the same road and available bays.
for (const purpose of ["Shopping","Outing","Visit","Stock pickup"]) {
  const {w,anchor,local}=street(), origin=local(-17,-1), dest=local(0,1);
  build(w,anchor);
  const freight=purpose==="Stock pickup";
  if (freight) {
    address(w,origin,ZONE.C,2);
    w.maxTier[origin]=3;
    address(w,dest,ZONE.I);
  } else {
    build(w,local(-16,-1),"parkingSpot");
    address(w,origin,ZONE.R);
    if (purpose==="Outing") w.civic[dest]=CIVIC.PARK;
    else address(w,dest,purpose==="Visit" ? ZONE.R : ZONE.C);
    commute(w,origin,-1);
  }
  const run=journey(network(w),origin);
  assert.deepEqual([run.purpose,run.destination,run.parking?.anchor],[purpose,dest,freight ? undefined : anchor]);
  legal(w,run);
}

// At the walking limit only the closest pair of bays works.
{
  const plan=street(), {w,anchor,local}=plan;
  build(w,anchor);
  const {home}=trip(plan,KNOBS.PARKING_WALK+1), routes=network(w), loads=new Map();
  for (const bay of [3,4]) {
    const slot=journey(routes,home,loads).parking;
    assert.deepEqual([slot.steps,slot.gate,slot.bay],[KNOBS.PARKING_WALK,local(1),bay]);
    bookVisitor(loads,slot);
  }
  assert.equal(journey(routes,home,loads),null);
}

// Count-only clients and municipal lots retain their existing contract.
{
  const plan=street(), {w,anchor,local}=plan;
  build(w,anchor);
  const lot=build(w,local(4,-3),"parking");
  const {home}=trip(plan), routes=network(w), loads=new Map([[anchor,4]]);
  assert.equal(routes.reserved.get(lot),0);
  assert.equal(routes.reserved.has(anchor),false);
  const strip=journey(routes,home,loads).parking;
  assert.equal(strip.bay,4);
  bookVisitor(loads,strip);
  const other=journey(routes,home,loads).parking;
  assert.deepEqual(other,{anchor:lot,facing:0,gate:local(5),steps:5});
  bookVisitor(loads,other);
  assert.equal(loads.get(lot),1);
  assert.equal(loads.get(anchor),5);
}

// A shop can open to a different, disconnected street. Check the drive
// before accepting that entrance, including on a change to the network.
{
  const plan=street(), {w}=plan;
  for (let x=15;x<55;x++) w.road[at(x,32)]=ROAD.ROAD;
  computeRoadDist(w);
  const anchor=build(w,at(22,33));
  const {home}=trip(plan,-5);
  assert.equal(journey(network(w),home),null);
  w.road[at(51,31)]=ROAD.ROAD;
  computeRoadDist(w);
  const detour=journey(network(w),home);
  assert.equal(detour.parking.anchor,anchor);
  assert.ok(detour.route.some(p=>p.i===at(51,31)));
  legal(w,detour);
  w.road[at(22,31)]=ROAD.ROAD;
  computeRoadDist(w);
  const run=journey(network(w),home);
  assert.equal(run.parking.anchor,anchor);
  assert.equal(run.stop,at(24,32));
  legal(w,run);
  w.flooded[at(22,31)]=1;
  assert.equal(network(w).current(run),false);
  assert.ok(network(w).current(detour));
  w.flooded[at(51,31)]=1;
  assert.equal(journey(network(w),home),null);
}

// Prefer an unobstructed placement. An already-built strip keeps its axis.
{
  const w=fresh(), a=at(10,10);
  for (let t=10;t<13;t++) w.road[at(9,t)]=w.road[at(t,9)]=ROAD.ROAD;
  w.zone[at(10,11)]=ZONE.R;
  assert.equal(parkingStrip(w,a).width,3);
  assert.equal(parkingStrip(w,a,1).width,1);
  w.zone[at(10,11)]=0;
  w.terrain[at(11,10)]=TERRAIN.WATER;
  assert.equal(parkingStrip(w,a).width,1);
  build(w,a);
  w.road[at(9,12)]=0;
  assert.equal(parkingStrip(w,a,w.civicSize[a]),null);
}
{
  const w=fresh();
  for (let i=0;i<3;i++) {
    w.road[at(62,13)+i]=ROAD.ROAD;
    w.road[at(0,30+i)-1]=ROAD.ROAD;
    w.road[at(i,62)]=ROAD.ROAD;
  }
  assert.equal(parkingStrip(w,at(62,12)),null);
  assert.equal(parkingStrip(w,at(0,30),1),null);
  assert.equal(parkingStrip(w,at(0,63)).facing,2);
  assert.equal(parkingStrip(w,-1),null);
  assert.equal(parkingStrip(w,at(0,64)),null);
  assert.equal(parkingStrip(w,at(0,63),2),null);
}
console.log("Visitor parking strips passed. All four faces, street widths, five bays, full and freed spaces, walking, detours, edits and undo.");
