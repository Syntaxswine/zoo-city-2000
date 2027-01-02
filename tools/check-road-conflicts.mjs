// node tools/check-road-conflicts.mjs [--export]
// Two lorries, two factories and four named residents. Both lorries have a
// route through Carter Square, each on its own axis of the four-way street.
import assert from "node:assert/strict";
import {mkdirSync,writeFileSync} from "node:fs";
import {driveway,visitorStrip} from "./parking-fixture.mjs";
import {createWorld,ZONE} from "../js/sim/world.js";
import {rebuildDerived,save,load,fromPlain,toPlain,stateHash} from "../js/sim/save.js";
import {expandedCity} from "../js/sim/expand.js";
import {crossingPlan,crossingMonth,activeRoadCrashes,crossingInfo,roadClosureAt} from "../js/sim/crossings.js";
import {roadClock,roadContacts,pedestrianContact} from "../js/sim/junctions.js";
import {createHousehold,placeHousehold} from "../js/sim/citizens.js";
import {sample} from "./crossing-town.mjs";
import {createStreetLife} from "../js/street-life.js";
import {incidentStreet,roadBodies} from "../js/street-crossings.js";
import {overlaps} from "../js/street-space.js";

const at=(x,y)=>x+64*y;
const tile=at(30,30), west=at(20,29), north=at(29,20);
function district(tick,position,line) {
  const w=createWorld({w:64,h:64,seed:line!=null ? "Dodge "+line : "Carter 0"});
  w.terrain.fill(0);
  w.road.fill(0);
  w.rail.fill(0);
  for(let j=5;j<55;j++) w.road[at(30,j)]=w.road[at(j,30)]=1;
  function lot(i,k) {
    w.zone[i]=k;
    w.tier[i]=line!=null ? 3 : 2;
    w.maxTier[i]=3;
    w.since[i]=1;
    return i;
  }
  let x=6;
  const shops=[20,18,16,14,12];
  const jobs=line!=null ? [...shops.map(i=>i===16 ? lot(at(42,29),ZONE.I) : lot(at(i,29),ZONE.C)),lot(at(40,29),ZONE.I)] :
    [lot(west,ZONE.C),lot(north,ZONE.C),lot(at(40,29),ZONE.I),lot(at(29,40),ZONE.I)];
  const drivers=[];
  for (const job of jobs) {
    const hh=createHousehold(w,"rabbit",1);
    placeHousehold(w,hh,lot(at(job===at(42,29)?15:x++,31),ZONE.R));
    const c=w.byId.get(hh.members[0]);
    c.born=-280;
    c.job=job;
    drivers.push(c.id);
  }
  w.roadsDirty=true;
  w.tick=tick;
  // Same start on both roads, in millionths of a tile. The saved stop
  // orders are legitimate entries on each real truck's circular run.
  w.motorPositions={"1876-1-1960-40":position,"1309-2-2590-40":position};
  if(line!=null) {
    driveway(w,at(16,31));
    visitorStrip(w,at(40,31));
    w.motorPositions={};
    for(const [k,origin] of shops.entries()) {
      const key=origin===16 ? [at(15,31),drivers[k],at(42,30),52].join("-") : [at(origin,29),drivers[k],at(40,30),2*(40-origin)].join("-");
      w.motorPositions[key]=Math.round(([29.15,28.43,26.75,25.64,24.5][k]-origin)*1e6);
    }
  }
  rebuildDerived(w);
  return w;
}

const cases=[];
function take(w) {
  const plain=save(w), before=stateHash(w), plan=crossingPlan(w);
  assert.equal(before,stateHash(w));
  const resumed=crossingPlan(load(plain));
  assert.deepEqual(plan.crashes,resumed.crashes);
  assert.deepEqual(plan.roadCrashes,resumed.roadCrashes);
  assert.deepEqual(plan.junctions.saved,resumed.junctions.saved);
  cases.push({town:JSON.parse(plain),end:plan.junctions.saved,
    road:plan.roadCrashes,pedestrians:plan.crashes,
    frames:Object.fromEntries([...plan.junctions.cars.values()].map(d=>[d.key,Array.from(d.position)])),
    poses:plan.roadCrashes.map(hit=>[-.48,-.01,0,.35].map(t=>roadBodies(w,hit,t).map(p=>[p.tx,p.ty,p.angle]))) });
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

// Two trucks waiting at the red light, an approaching driver and
// two more behind. Keep the same roads and initial gaps in each case.
const stopped=district(0,0,34);
stopped.motorPositions["1999-3-1962-52"]=11710000;
assert.equal(take(stopped).roadCrashes.length,0,"a risk-taker already stopped in line stays safe");
const queueIndex=cases.length;
const careful=take(district(0,0,2));
assert.equal(careful.roadCrashes.length,0);
assert.equal(careful.junctions.saved["1999-3-1962-52"],11710000);
for (const [seed,kind] of [[34,"rear-end"],[45,"sideswipe"]]) {
  const city=district(0,0,seed), probe=take(city);
  assert.equal(probe.roadCrashes.length,1);
  const [h]=probe.roadCrashes;
  assert.deepEqual([h.kind,h.tile,h.car.driverId,h.other.driverId],[kind,at(28,30),3,2]);
  for (let f=1;f<=70;f++) assert.ok(!overlaps(...roadBodies(city,h,-f/100)),kind+" clear before impact");
  const [v,b]=roadBodies(city,h,0);
  assert.ok(overlaps(v,b,1e-8));
  assert.ok(Math.abs(b.ty-v.ty-(seed===34?0:.25))<1e-8);
  assert.ok(!overlaps(...roadBodies(city,h,.2)));
  for(let f=0;f<36;f++) {
    const street=incidentStreet(city,f/36);
    assert.equal(street.queues.length,3);
    for(const p of street.queues) for(const other of street.bodies)
      if(p!==other) assert.ok(!overlaps(p,other),"no phantom third impact at "+f);
  }
  assert.equal(roadClosureAt(city,h.tile,(h.at-.01)/1.5),undefined);
  assert.equal(roadClosureAt(city,h.tile,(h.at+.01)/1.5),kind);
  assert.equal(h.car.model,"saloon");
  const street=createStreetLife(city);
  for(let f=0;f<36;f++) street.update(1/24,[],f/24);
  const line=crossingMonth(city).notices.join(" ");
  assert.match(line,seed===34?/rear-ended/:/sideswiped/);
  city.tick++;
  assert.equal(city.ledger.clearance,-25);
  street.refresh();
  for(let f=0;f<36;f++) street.update(1/24,[],1.5+f/24);
  for(const x of [20,14,12]) {
    const released=street.list().filter(v=>v.run?.origin===at(x,29));
    assert.equal(released.length,1,"each vehicle rejoins normal traffic exactly once");
    assert.ok(released[0].pose.tx>26,"no jump back to the depot");
  }
  const resume=load(save(city));
  assert.deepEqual(resume.roadIncidents,city.roadIncidents);
  const clear=take(resume);
  assert.equal(roadClosureAt(resume,h.tile,0),kind);
  assert.equal(roadClosureAt(resume,h.tile,.99),undefined);
  assert.equal(clear.roadCrashes.length,0,"no repeated impact while clearing");
  const reopen=Math.ceil((h.at+1.45-1.5)*24);
  const first=clear.junctions.cars.get(at(14,29)).position;
  const second=clear.junctions.cars.get(at(12,29)).position;
  assert.equal(first[reopen],first[0],"first car waits for the tow");
  assert.ok(first[reopen+1]>first[0] && second[36]>second[reopen]);
  for(let f=0;f<=36;f++)assert.ok(2+first[f]-second[f]>=.719999,"the backup stays spaced");
  const big=expandedCity(resume);
  assert.equal(big.roadIncidents[0].tile,30*128+28);
  const bad=toPlain(resume);
  bad.roadWrecks[0][4][2]=0;
  assert.throws(()=>fromPlain(bad),/clearance/);
  crossingMonth(resume);
  assert.equal(resume.safety.carCrashes,1);
  assert.equal(resume.ledger.clearance,-25);
  assert.ok(!toPlain(resume).roadWrecks);
}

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
console.log("Road contacts passed. Signals, walkers, junction crashes, rear ends, sideswipes, queue release, reload and expansion.");

if (process.argv.includes("--export")) {
  const dir=new URL("../out/test-towns/",import.meta.url);
  mkdirSync(dir,{recursive:true});
  for (const [i,name] of [[queueIndex,"Wait"],[queueIndex+1,"Rear-end"],[queueIndex+3,"Sideswipe"]]) {
    writeFileSync(new URL("Dodge-"+name+".json",dir),JSON.stringify({...cases[i].town,start:{tx:28,ty:30}}));
  }
  for (const [i,name] of ["Stop","Yield","Collision"].entries()) {
    const city={...cases[i].town,start:{tx:30,ty:30}};
    writeFileSync(new URL("Carter-"+name+".json",dir),JSON.stringify(city));
  }
}
