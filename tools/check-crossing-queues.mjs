// A real pair of crossings on Fox Street, with traffic in both directions.
import assert from "node:assert/strict";
import { sample } from "./crossing-town.mjs";
import { createWalkers } from "../js/walkers.js";
import { crossingPlan } from "../js/sim/crossings.js";
import { MONTH, crossingChoice, walkLight } from "../js/sim/signals.js";
import { load, save, stateHash } from "../js/sim/save.js";

const {w,at}=sample(0), walkers=createWalkers(w);
const road=at(20), rail=at(25);
const dt=1/24, previous=new Map();
const positions=()=>walkers.list().map(p=>[p.id,p.tx,p.ty]);
let order=[], checkedJay=false, railWait=false;
walkers.notify();
for (let f=0; f<25*24; f++) {
  const clock=f/24, elapsed=clock%MONTH;
  while (w.tick<Math.floor(clock/MONTH)) {
    w.safety.waits=crossingPlan(w).waits;
    w.tick++;
    walkers.notify();
  }
  const before=elapsed===0 ? stateHash(w) : null;
  walkers.update(dt,null,elapsed);
  if (before) assert.equal(stateHash(w),before,"the camera cannot change crossing decisions");
  const walkersNow=walkers.list().filter(p=>p.routine);
  for (const p of walkersNow) {
    const last=previous.get(p.id);
    if (last && p.waitTile!=null)
      assert.ok(Math.hypot(last.x-p.tx,last.y-p.ty)<.18,"a walker jumped when the line moved");
    previous.set(p.id,{x:p.tx,y:p.ty});
    const leg=p.legs[p.leg];
    if (!walkLight(clock) && leg?.path[p.seg+1]===road && p.t>.55 &&
        crossingChoice(w,p.id,road)===2) {
      assert.ok(!p.waiting && p.frame,"jaywalkers bypass the queue");
      checkedJay=true;
    }
  }
  if (f===137) {
    const atGate=walkersNow.filter(p=>p.waiting && p.waitTile===rail);
    for (const dir of ["se","nw"]) {
      const group=atGate.filter(p=>p.facing===dir).sort((a,b)=>a.waitAt-b.waitAt);
      assert.ok(group.length>=2);
      for (let i=1;i<group.length;i++) {
        const gap=(group[i].tx-group[i-1].tx)*(dir==="se"?-1:1);
        assert.ok(gap>.28,"both approaches to a closed gate have their own line");
      }
    }
    railWait=true;
  }
  if (f===143) {
    const group=walkersNow.filter(p=>p.waiting && p.waitTile===road && p.facing==="se")
      .sort((a,b)=>a.waitAt-b.waitAt);
    assert.ok(group.length>=6);
    order=group.map(p=>p.id);
    for (let i=0;i<group.length;i++) {
      const p=group[i];
      assert.ok(p.ty>=30.8125 && p.ty<31 && p.tx<20 && p.frame===0,"wait on the sidewalk");
      if (i) assert.ok(group[i-1].tx-p.tx>.28,"keep a place in order of arrival");
    }
    const held=positions();
    walkers.update(0,null,elapsed);
    assert.deepEqual(positions(),held,"no drift when paused");
    const copy=load(save(w)), restored=createWalkers(copy);
    restored.notify();
    for (let i=0;i<22;i++) restored.update(dt,null,elapsed);
    const waiting=restored.list().filter(p=>p.waiting && p.waitTile===road && p.facing==="se");
    assert.ok(waiting.length>=4);
    assert.equal(new Set(waiting.map(p=>p.tx)).size,waiting.length,"restore separate places after reload");
  }
  if (f>=144 && f<=195) {
    const line=order.map(id=>walkersNow.find(p=>p.id===id));
    for (let i=1;i<line.length;i++)
      assert.ok(line[i-1].tx>line[i].tx+.10,"no overtaking or merging on the crosswalk");
    if (f===148) assert.ok(line[0].tx>20 && line.at(-1).frame===0,"the first steps off before the last");
    if (f===195) assert.ok(line.at(-1).tx>=21,"this group clears the road on green");
  }
}
assert.ok(checkedJay && railWait && order.length);
console.log("Crossing queues passed. Separate curbs, rail gates, order, staggered starts, jaywalkers, pause, reload and smooth motion.");
