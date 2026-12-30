import assert from "node:assert/strict";
import { createWorld, ZONE, ROAD } from "../js/sim/world.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { apply } from "../js/sim/ops.js";
import { load, save, stateHash, rebuildDerived, toPlain, fromPlain } from "../js/sim/save.js";
import { expandedCity } from "../js/sim/expand.js";
import { dispatchResponses, advanceResponses, routeOpen } from "../js/sim/responses.js";
import { pursuitWindow } from "../js/sim/pursuit-crashes.js";
import { accidentScenes } from "../js/street-crossings.js";
import { crossingPlan, CLEARANCE_COST } from "../js/sim/crossings.js";
import { stopAt } from "../js/sim/traffic-stops.js";
import { isRiskTaker } from "../js/sim/risk.js";
import { streetTime, MONTH } from "../js/sim/signals.js";
import { responding, appendResponses } from "../js/emergency.js";
import { createStreetLife } from "../js/street-life.js";
import { tick } from "../js/sim/tick.js";

const at=(x,y=30)=>x+64*y;
const station=at(17,27);
// Nine shops, four crossings and an ambulance. Seed the starting roster,
// then use real motor trips, commuters and dispatches for both impacts.
function district(seed="King Street 3",workers=48) {
  const w=createWorld({seed,w:64,h:64});
  w.terrain.fill(0);w.road.fill(0);w.rail.fill(0);w.cash=25000;
  for (let x=2;x<56;x++) w.road[at(x)]=ROAD.ROAD;
  for (let y=20;y<=40;y++) w.road[at(21,y)]=ROAD.ROAD;
  for (let x=24;x<=34;x+=4) for(let y=21;y<=37;y++)w.road[at(x,y)]=ROAD.ROAD;
  w.roadsDirty=true;
  assert.ok(apply(w,{kind:"hospital",tx:25,ty:26}).ok);
  assert.ok(apply(w,{kind:"police",tx:17,ty:27}).ok);
  function lot(x,y,z) {
    const i=at(x,y);
    w.zone[i]=z; w.tier[i]=2; w.maxTier[i]=3; w.since[i]=1;
    return i;
  }
  const mill=lot(42,29,ZONE.I);
  const outlets=[7,38,39,16,37,36,17,12,10].map(x=>lot(x,29,ZONE.C));
  for (let k=0;k<workers;k++) {
    const hh=createHousehold(w,"rabbit",1);
    placeHousehold(w,hh,lot(4+k%14,31+Math.floor(k/14),ZONE.R));
    const c=w.byId.get(hh.members[0]);
    c.born=-256; c.job=outlets[k]||mill;
  }
  rebuildDerived(w);
  return w;
}

function encounter(seed,n) {
  const w=district("King Street "+seed);
  for (;w.tick<n;w.tick++) {
    dispatchResponses(w);
    if (w.responses.length) advanceResponses(w,crossingPlan(w).sightings,[]);
  }
  dispatchResponses(w);
  return w;
}

// One head-on collision, one interrupted getaway, one pedestrian who
// would die without prompt aid and one non-fatal crossing injury.
for (const [seed,n,delay,kind,id] of [
  [0,27,0,"car",8], [35,122,2,"car",8],
  [83,51,0,"pedestrian",14], [14,219,0,"pedestrian",31],
]) {
  const w=encounter(seed,n);
  const original=crossingPlan(w).sightings.get(station).stop;
  assert.ok(original.fled && isRiskTaker(w,original.driverId));
  if (seed===35) assert.ok(original.slipped);
  for(let j=0;j<=delay;j++) tick(w);
  const copy=load(save(w)), snapshot=save(w), run=w.responses.find(r=>r.station===station);
  const plan=crossingPlan(w),hit=plan.collisions.get(station);
  assert.equal(hit.kind,kind);
  assert.equal(hit.id,id);
  assert.notEqual(id,run.stop.driverId);
  const car=kind==="car", before={...w.events.trafficStops};
  const fines=w.ledger.fines||0, cost=w.ledger.clearance||0;
  assert.equal(plan.crashes.filter(c=>c.pursuit).length,car?0:1);
  if (car) assert.ok(Math.abs(hit.at-hit.car.at)*hit.car.speed<=.44);
  const life=createStreetLife(w);
  let final;
  for(const f of [0,hit.at/MONTH,(hit.at+.05)/MONTH,1]) {
    const poses=responding(w,f), after=f*MONTH>=hit.at;
    life.update(1/24,poses,streetTime(w,f));
    if (after) {
      assert.equal(poses.filter(v=>v.other).length,car?1:0);
      assert.ok(!life.list().some(c=>c.run?.driverId===original.driverId || (car && c.run?.origin===hit.car.origin)));
      if (car) assert.ok(poses.find(v=>v.other).wreck);
      else {
        const scene=[];
        const visitors=accidentScenes(scene,w,{x0:0,y0:0,x1:63,y1:63},0,2,f,false);
        assert.ok(visitors.has(id));
        if (f===1) assert.ok(scene.some(i=>i.sprite.name.startsWith("aid-marker")),"patient visible until dispatch");
      }
      for(let turn=0;turn<4;turn++){
        const items=[];
        appendResponses(items,w,poses,2,turn,true,0,false);
        assert.ok(items.every(i=>Number.isFinite(i.tx+i.ty+i.liftY)));
        assert.equal(items.filter(i=>i.sprite.name.startsWith("motor-lorry")).length,car?2:1);
        if (f===hit.at/MONTH && car) assert.ok(items.some(i=>i.sprite.name.startsWith("pursuit-strike")));
      }
    }
    final=poses;
  }
  assert.equal(save(w),snapshot,"painting the impact cannot settle it");
  const notices=tick(w).notices;
  tick(copy);
  assert.equal(stateHash(w),stateHash(copy),"off camera");
  assert.equal(run.stop.phase,"crash");
  assert.equal(run.target,hit.tile);
  assert.equal(stopAt(w,hit.tile),run);
  assert.equal(run.stop.impact.kind,kind);
  assert.equal(run.path.at(-1),original.path[hit.k-1]);
  const post=responding(w,0);
  for (const [i,p] of final.entries())
    assert.ok(Math.hypot(p.tx-post[i].tx,p.ty-post[i].ty)<.001,"no jump at settlement");
  const updated=w.events.trafficStops;
  assert.equal(updated.caught,before.caught+1);
  assert.equal(updated.escaped,before.escaped);
  assert.equal(updated.tickets,before.tickets+(car?1:0));
  assert.equal((w.ledger.fines||0)-fines,car?20:0);
  assert.equal((w.ledger.clearance||0)-cost,car?-CLEARANCE_COST:0);
  assert.ok(!notices.some(t=>t.startsWith("EVASION")));
  if(car) {
    assert.equal(updated.carCrashes,1);
    assert.equal(notices.filter(t=>t.startsWith("TICKET")).length,1);
  } else {
    assert.equal(updated.pedestrianHits,1);
    const files=w.events.files.filter(f=>f.victimId===id && f.culpritId===original.driverId);
    assert.equal(files.length,1);
    assert.equal(files[0].cause,"vehicular assault");
    assert.equal(files[0].tile,hit.tile);
    assert.equal(w.aid.calls.filter(c=>c.id===id).length,1);
    assert.ok(w.patients.has(id));
    assert.equal(notices.filter(t=>t.startsWith("ROAD ACCIDENT")).length,1);
  }
  const larger=expandedCity(w),up=i=>i%64+128*Math.floor(i/64);
  const scene=stopAt(larger,up(hit.tile));
  assert.equal(scene.stop.impact.id,id);
  if(car) {
    assert.equal(scene.stop.impact.from,up(hit.car.from));
    assert.equal(scene.stop.impact.origin,up(hit.car.origin));
    assert.equal(hit.car.from,run.stop.impact.from);
  }
  for(const bad of [{id:original.driverId},{at:MONTH},{kind:"train"},{police:-1}]) {
    const v=toPlain(w);
    Object.assign(v.responses.find(r=>r.stop).stop.impact,bad);
    assert.throws(()=>fromPlain(v),/Invalid pursuit crash/);
  }
  for(let j=0;j<5;j++) {
    const loaded=load(save(w));
    assert.equal(stateHash(w),stateHash(loaded));
    tick(w);tick(loaded);
    assert.equal(stateHash(w),stateHash(loaded));
  }
  assert.equal(updated.caught,before.caught+1);
  assert.ok(!run.stop);
  if (seed===83) {
    assert.equal(w.aid.saved,1);
    assert.ok(w.byId.has(id));
    assert.ok(w.events.files.some(f=>f.victimId===id && f.cause==="vehicular assault"));
  }
}

// Hold the route fixed and remove either participant or the overlap.
// Neither a risky driver nor a crowd alone creates a collision.
{
  const w=encounter(0,27);
  tick(w);
  const r=w.responses[0],hit=crossingPlan(w).collisions.get(station);
  function test(car) {
    const window=pursuitWindow(w,routeOpen);
    return window.match(new Map([[hit.tile,car?[car]:[]]]),[],[],new Set()).size;
  }
  assert.equal(test(),0);
  assert.equal(test({...hit.car,scheduled:true}),0);
  assert.equal(test({...hit.car,driverId:r.stop.driverId}),0);
  assert.equal(test({...hit.car,at:hit.at-.8}),0);
  assert.equal(test(hit.car),1);
  r.stop.phase="pulling";
  assert.equal(test(hit.car),0);
  r.stop.phase="chase";
  w.road[hit.tile]=0;
  assert.equal(test(hit.car),0);
}
console.log("Pursuit crashes passed. Real traffic, pedestrians, rescues, crimes, single outcomes, four views, reloads and expansion.");
