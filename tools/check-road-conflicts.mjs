// node tools/check-road-conflicts.mjs
// Two lorries, two factories and four named residents. Both lorries have a
// route through Carter Square, each on its own axis of the four-way street.
import assert from "node:assert/strict";
import {createWorld,ZONE} from "../js/sim/world.js";
import {rebuildDerived,save,load,fromPlain,toPlain,stateHash} from "../js/sim/save.js";
import {expandedCity} from "../js/sim/expand.js";
import {crossingPlan,crossingMonth,activeRoadCrashes,crossingInfo} from "../js/sim/crossings.js";
import {roadClock,roadContacts,pedestrianContact} from "../js/sim/junctions.js";
import {createHousehold,placeHousehold} from "../js/sim/citizens.js";
import {sample} from "./crossing-town.mjs";
import {roadBodies} from "../js/street-crossings.js";
import {overlaps} from "../js/street-space.js";

const at=(x,y)=>x+64*y;
const tile=at(30,30), west=at(20,29), north=at(29,20);
function district(tick,position) {
  const w=createWorld({w:64,h:64,seed:"Carter 0"});
  w.terrain.fill(0);
  w.road.fill(0);
  w.rail.fill(0);
  for(let j=5;j<55;j++) w.road[at(30,j)]=w.road[at(j,30)]=1;
  function lot(i,k) {
    w.zone[i]=k;
    w.tier[i]=2;
    w.maxTier[i]=3;
    w.since[i]=1;
    return i;
  }
  let x=6;
  for (const job of [lot(west,ZONE.C),lot(north,ZONE.C),lot(at(40,29),ZONE.I),lot(at(29,40),ZONE.I)]) {
    const hh=createHousehold(w,"rabbit",1);
    placeHousehold(w,hh,lot(at(x++,31),ZONE.R));
    const c=w.byId.get(hh.members[0]);
    c.born=-280;
    c.job=job;
  }
  w.roadsDirty=true;
  w.tick=tick;
  // Same start on both roads, in millionths of a tile. The saved stop
  // orders are legitimate entries on each real truck's circular run.
  w.motorPositions={"1876-1-1960-40":position,"1309-2-2590-40":position};
  rebuildDerived(w);
  return w;
}

function take(w) {
  const plain=save(w), before=stateHash(w), plan=crossingPlan(w);
  assert.equal(before,stateHash(w));
  const resumed=crossingPlan(load(plain));
  assert.deepEqual(plan.crashes,resumed.crashes);
  assert.deepEqual(plan.roadCrashes,resumed.roadCrashes);
  assert.deepEqual(plan.junctions.saved,resumed.junctions.saved);
  return plan;
}

const red=take(district(0,9000000));
assert.equal(red.roadCrashes.length,0);
for(const d of red.junctions.cars.values()) assert.equal(d.position[36],9.15);
const green=take(district(2,9000000));
assert.equal(green.roadCrashes.length,0);
assert.ok([...green.junctions.cars.values()].some(d=>d.position[8]===d.position[9]),"one approach yields");
for(const d of green.junctions.cars.values()) assert.ok(d.position[36]>10,"the priority car and the queue both clear");

// Both drivers have already crossed the stop line. Their front corners
// touch, so crossing priority cannot erase the collision after the fact.
const town=district(2,9280000), plan=take(town);
assert.equal(plan.roadCrashes.length,1);
const [hit]=plan.roadCrashes;
assert.deepEqual([hit.tile,hit.car.origin,hit.other.origin],[tile,west,north]);
assert.ok(Math.abs(hit.at-.46/hit.other.speed)<1e-8);
assert.equal(overlaps(...roadBodies(town,hit,-.01)),false);
assert.equal(overlaps(...roadBodies(town,hit,0),1e-8),true,"rendered bumpers meet on the impact frame");
const {notices}=crossingMonth(town);
assert.equal(town.ledger.clearance,-25);
assert.equal(town.safety.carCrashes,1);
assert.equal(crossingInfo(town,tile).carCrashes,1);
assert.equal(town.safety.fatal+town.safety.road,0);
assert.equal(town.events.log.filter(e=>e.id==="carCollision" && e.tile===tile).length,1);
assert.equal(notices.filter(s=>s.includes("ROAD COLLISION")).length,1);
town.tick++;
const clearing=[];
activeRoadCrashes(town,0,(h,t)=>{if(t>=0) clearing.push(h.tile);});
assert.deepEqual(clearing,[tile]);
assert.equal(stateHash(town),stateHash(load(save(town))));
const expanded=expandedCity(town), wide=30+30*128;
assert.equal(expanded.safety.carSpots[wide],1);
assert.equal(expanded.events.log.find(e=>e.id==="carCollision").tile,wide);
assert.equal(expanded.motorPositions["3732-1-3880-40"],town.motorPositions["1876-1-1960-40"]);
const bad=toPlain(town);
bad.safety.carSpots[tile]++;
assert.throws(()=>fromPlain(bad),/street safety/);
const wrong=toPlain(town);
wrong.motorPositions["1876-1-1960-40"]=-1;
assert.throws(()=>fromPlain(wrong),/vehicle clock/);

const w=district(2,9000000);
delete w.motorPositions;
function car(origin,begin,step=1) {
  const route=[-2,-1,0,1,2,1,0,-1].map(dx=>({i:tile+dx*step}));
  return {begin,speed:1.6,trip:{origin,driverId:origin,route}};
}
const lane=roadClock(w,[car(1,1.1),car(2,.25),car(3,1.1,-1)],new Map());
assert.deepEqual(roadContacts(lane,new Set(),new Set()),[],"opposing or following traffic");
const inner=car(1,1.28);
inner.trip.route[2].inner={from:5,to:5};
const crossing=roadClock(w,[inner,car(2,1.28,64)],new Map());
const [inside]=roadContacts(crossing,new Set(),new Set());
assert.ok(inside.car.inner);
assert.equal(overlaps(...roadBodies(w,inside,-.01)),false);
assert.equal(overlaps(...roadBodies(w,inside,0),1e-8),true,"inner lane contact");
const a=lane.cars.get(1),b=lane.cars.get(2);
for(let f=0;f<=36;f++) assert.ok(a.position[f]-b.position[f]>=.719999);
const foot={c:{id:77},entry:{tile,from:tile-64,at:.13},speed:1};
const passenger=roadClock(w,[car(1,1)],new Map([[tile,[foot]]]));
assert.ok(passenger.cars.get(1).position[12]<=1.15,"walkers retain priority");
assert.equal(pedestrianContact(foot,[],passenger.passes.get(tile),new Set()),undefined);
const walkers=take(sample(4).w);
assert.equal(walkers.crashes.length,1,"the end of the previous kerb step is still live");
assert.equal(walkers.crashes[0].id,40);
assert.equal(take(sample(9).w).crashes.length,0,"parallel pedestrians stay on the pavement");
assert.equal(take(sample(28).w).crashes[0].id,40);
console.log("Road contacts passed. Red and green signals, queues, walkers, two-car collision, receipts and expansion.");
