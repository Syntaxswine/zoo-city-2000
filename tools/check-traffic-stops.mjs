import assert from "node:assert/strict";
import { createWorld, ZONE, ROAD } from "../js/sim/world.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { apply } from "../js/sim/ops.js";
import { load, save, stateHash, rebuildDerived, toPlain, fromPlain } from "../js/sim/save.js";
import { expandedCity } from "../js/sim/expand.js";
import { dispatchResponses, advanceResponses, responseProgress } from "../js/sim/responses.js";
import { crossingPlan } from "../js/sim/crossings.js";
import { stopAt, watchTraffic, violation } from "../js/sim/traffic-stops.js";
import { isRiskTaker } from "../js/sim/risk.js";
import { marked, stopCars, streetTime, MONTH } from "../js/sim/signals.js";
import { responding, appendResponses } from "../js/emergency.js";
import { createStreetLife } from "../js/street-life.js";
import { tick } from "../js/sim/tick.js";

const at=(x,y=30)=>x+64*y;
const station=at(17,27), signal=at(21);
// A working shop sends its lorry across the main street to the mill.
// The police watch from the near kerb while commuters head to work.
function district(seed="King Street 3",workers=7) {
  const w=createWorld({seed,w:64,h:64});
  w.terrain.fill(0);w.road.fill(0);w.rail.fill(0);w.cash=25000;
  for (let x=2;x<56;x++) w.road[at(x)]=ROAD.ROAD;
  for (let y=20;y<=40;y++) w.road[at(21,y)]=ROAD.ROAD;
  w.roadsDirty=true;
  assert.ok(apply(w,{kind:"police",tx:17,ty:27}).ok);
  function lot(x,y,z) {
    const i=at(x,y);
    w.zone[i]=z; w.tier[i]=2; w.maxTier[i]=3; w.since[i]=1;
    return i;
  }
  const shop=lot(7,29,ZONE.C), mill=lot(42,29,ZONE.I);
  for (let k=0;k<workers;k++) {
    const hh=createHousehold(w,"rabbit",1);
    placeHousehold(w,hh,lot(4+k%14,k<14?31:32,ZONE.R));
    const c=w.byId.get(hh.members[0]);
    c.born=-256; c.job=k?mill:shop;
  }
  rebuildDerived(w);
  return w;
}

// Hold the roster steady until the named trip and the squad meet.
// From the sighting onward run full months, including jobs and justice.
function encounter(seed,n,t) {
  const w=district("King Street "+seed,n);
  for (;w.tick<t;w.tick++) {
    dispatchResponses(w);
    advanceResponses(w,crossingPlan(w).sightings,[]);
  }
  dispatchResponses(w);
  return w;
}

for (const [seed,n,t,reason,fled,slipped] of [
  [0,7,57,"red",false,false], [3,7,16,"reckless",false,false],
  [3,2,136,"red",true,false], [43,2,13,"red",true,true],
  [3,7,3,"reckless",true,false],
]) {
  const w=encounter(seed,n,t), run=w.responses[0], snapshot=save(w);
  const e=crossingPlan(w).sightings.get(station);
  assert.equal(run.station,station);
  assert.ok(run.patrol && run.traffic);
  assert.ok(e);
  const s=e.stop;
  assert.equal(s.reason,reason);
  assert.equal(s.fled,fled);
  assert.equal(s.slipped,slipped);
  assert.equal(s.driverId,1);
  assert.equal(w.byId.get(1).job,s.origin);
  if (!seed) assert.ok(!isRiskTaker(w,s.driverId));
  if (fled) assert.ok(isRiskTaker(w,s.driverId));
  if (reason==="red") {
    assert.equal(s.tile,signal);
    assert.ok(marked(w,s.tile) && stopCars(streetTime(w)+e.at-.85/e.speed));
  }
  const first=responding(w,.9), life=createStreetLife(w);
  life.update(1/24,first,streetTime(w,.9));
  assert.equal(first.filter(v=>v.offender).length,1);
  assert.ok(!life.list().some(c=>c.run?.driverId===1),"no ambient twin");
  assert.equal(save(w),snapshot,"preview cannot issue a fine");
  const baseline=w.ledger.fines||0, before=w.events.trafficStops?.tickets||0;
  const reports=[], cameraFree=load(snapshot);
  let previous;
  for(let month=0;month<=s.duration+(slipped?1:3);month++) {
    const copy=load(save(w));
    assert.equal(stateHash(w),stateHash(copy));
    for (let k=0;k<=30;k++){
      const poses=responding(w,k/30).filter(v=>v.stop);
      if(month===0 || month<=s.duration+1) assert.equal(poses.length,2);
      if(!poses.length)continue;
      const [squad,driver]=poses;
      assert.ok(Math.hypot(driver.tx-squad.tx,driver.ty-squad.ty)>.34,"the patrol leaves room to pass");
      if(month>0 && k===0 && previous) {
        assert.ok(Math.hypot(driver.tx-previous.tx,driver.ty-previous.ty)<.05,"driver continuity");
      }
      if (run.stop?.phase==="ticket" && run.stop.elapsed<2) {
        assert.ok(Math.abs(Math.hypot(driver.tx-squad.tx,driver.ty-squad.ty)-1)<.05);
        assert.equal(stopAt(w,run.target),run);
        assert.equal(stopAt(w,s.tile),run);
      }
      previous=driver;
      if(k===6)for(let view=0;view<4;view++) {
        const items=[];
        appendResponses(items,w,poses,2,view,true,0,false);
        assert.ok(items.every(i=>Number.isFinite(i.tx+i.ty+i.liftY)));
        assert.equal(items.filter(i=>i.sprite.name.startsWith("motor-police")).length,1);
        assert.equal(items.filter(i=>i.sprite.name.startsWith("motor-lorry")).length,1);
      }
    }
    const result=tick(w);
    tick(copy);tick(cameraFree);
    assert.equal(stateHash(w),stateHash(copy),"mid-chase reload");
    assert.equal(stateHash(w),stateHash(cameraFree),"which frames were painted has no effect");
    reports.push(...result.notices.filter(t=>/^(PURSUIT|EVASION|TICKET) /.test(t)));
    assert.ok(w.responses.filter(r=>r.station===station).length<=1);
    if(!month) {
      const larger=expandedCity(w), up=i=>i%64+128*Math.floor(i/64);
      const r=larger.responses.find(r=>r.station===up(station));
      assert.deepEqual(r.stop.path,s.path.map(up));
      assert.equal(r.stop.origin,up(s.origin));
      assert.equal(r.stop.tile,up(s.tile));
      assert.equal(r.stop.driverId,s.driverId);
      assert.equal(stopAt(larger,up(s.tile)),r);
    }
  }
  assert.equal(reports.length,fled?2:1);
  assert.equal(w.events.trafficStops.tickets-before,slipped?0:1);
  assert.equal((w.ledger.fines||0)-baseline,slipped?0:fled?20:5);
  for(const line of reports) assert.equal(w.events.log.filter(e=>e.line===line).length,1);
  if (slipped) assert.ok(w.events.files.some(f=>f.culpritId===1 && f.cause==="evasion"));
  assert.equal(run.phase,"return");
}

{
  const w=encounter(3,2,136), car=1;
  const before=save(w);
  for (const change of ["absent","blind","blocked","urgent","distant","corner","empty"]) {
    const v=load(before), r=v.responses[0];
    if (change==="absent") v.byId.get(car).held=v.tick+2;
    if (change==="blind") v.wall[signal]=1;
    if (change==="blocked") v.flooded[signal]=1;
    if (change==="urgent") r.patrol=false;
    if (change==="distant") {r.path=[at(17)];r.progress=0;}
    if (change==="corner") {r.path=[at(20,29)];r.progress=0;}
    if (change==="empty") v.responses=[];
    assert.ok(!crossingPlan(v).sightings?.size,change);
  }
  const event=crossingPlan(w).sightings.get(station);
  const sample={driverId:car,origin:event.stop.origin,from:at(22),at:event.at,speed:event.speed};
  assert.equal(violation(w,signal,sample),"red");
  assert.equal(violation(w,signal,{...sample,scheduled:true}),undefined);
  assert.equal(violation(w,signal,{...sample,driverId:0}),undefined);
  // A green light always protects a legal crossing.
  w.tick=138;
  assert.equal(violation(w,signal,sample),undefined);
  w.tick=136;
  const observer=w.responses[0];
  const watch=watchTraffic(w,[observer,{...observer,station:station-5}],responseProgress);
  watch.see({route:event.stop.path.map(i=>({i}))},event.stop.cross,sample);
  assert.equal(watch.choose([],[]).size,1);
  assert.equal(watch.choose([{car:sample,tile:signal}],[]).size,0,"no chase for a crash");
  tick(w);
  const hash=stateHash(w), r=w.responses[0];
  for (const change of [s=>s.driverId=-4,s=>s.path[0]=0,s=>s.cross=2.5,
    s=>s.duration=1e8,s=>s.phase="ticket",s=>s.model="engine",s=>s.head=NaN]) {
    const plain=toPlain(w);
    change(plain.responses[0].stop);
    assert.throws(()=>fromPlain(plain),/Invalid traffic stop/);
  }
  assert.equal(stateHash(w),hash);
  const road=r.stop.path[r.stop.end-1], fines=w.ledger.fines;
  w.flooded[road]=3;
  assert.equal(responding(w,.4).length,0);
  advanceResponses(w);
  assert.equal(w.responses.length,0);
  assert.equal(w.ledger.fines,fines,"no charge for a cut route");
}
console.log("Patrol traffic passed. Witnesses, pulled-over drivers, chases, fines, escapes, scene timing, offscreen replay, roads, saves and expansion.");
