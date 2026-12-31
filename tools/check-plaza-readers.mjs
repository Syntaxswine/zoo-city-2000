import assert from "node:assert/strict";
import { createWorld, TERRAIN, ZONE, rebuildTreeCover } from "../js/sim/world.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { apply, roadL } from "../js/sim/ops.js";
import { rebuildDerived, stateHash } from "../js/sim/save.js";
import { crossingPlan } from "../js/sim/crossings.js";
import { MONTH } from "../js/sim/signals.js";
import { walkClock, phaseAt, JOB_STAND } from "../js/sim/walks.js";
import { nearbyBenches, skirtFurniture } from "../js/plaza-layout.js";
import { createPlazaReaders } from "../js/plaza-readers.js";
import { createWalkers } from "../js/walkers.js";

const at=(x,y)=>64*y+x;
function plaza() {
  const w=createWorld({seed:"Morning Edition"});
  w.terrain.fill(TERRAIN.GRASS);
  w.rail.fill(0); w.road.fill(0); w.outside=-1;
  rebuildTreeCover(w);
  return w;
}
function build(w,op) {
  const r=apply(w,op);
  assert.ok(r.ok,op.kind+" "+r.reason);
}
function pave(w,x0,y0,x1,y1) {
  build(w,{kind:"concrete",x0,y0,x1,y1});
  build(w,{kind:"footpath",tiles:roadL(w,x0,y0,x1,y1)});
}

// One reader per seat. Preserve the reservation when walkers are sampled
// again in a different order. The paper folds before the return walk.
{
  const w=plaza(), start=at(10,22), chair=start+2;
  pave(w,10,22,12,22);
  build(w,{kind:"bench",tx:12,ty:22});
  const seat=nearbyBenches(w,start)[0];
  assert.deepEqual(seat.path,[start,start+1,chair]);
  const passenger=id=>({id,speed:1,trainWait:{tile:start,station:at(10,20),at:0,release:12}});
  const a=passenger(1), b=passenger(2), arrange=createPlazaReaders();
  const hash=stateHash(w);
  arrange(w,[b,a],0);
  arrange(w,[a,b],1);
  assert.equal(a.tx,11.5);
  assert.ok(!a.reading && !b.reading);
  const phases=new Set();
  for(let t=2.3;t<9.71;t+=.04) {
    arrange(w,[b,a],t);
    assert.equal(a.reading.i,chair);
    assert.equal(a.tx,seat.tx);
    assert.equal(a.ty,seat.ty);
    assert.ok(!b.reading);
    const paused=JSON.stringify(a);
    arrange(w,[a,b],t);
    assert.equal(JSON.stringify(a),paused);
    phases.add(a.reading.phase);
  }
  assert.deepEqual([...phases].sort(),[0,1,2,3,4]);
  assert.equal(stateHash(w),hash);
  arrange(w,[b,a],11);
  assert.ok(!a.reading && !b.reading);
  assert.equal(a.tx,11.5);
  assert.equal(a.facing,"nw");
  const short=passenger(3);
  arrange(w,[short],9);
  arrange(w,[short],11.4);
  assert.ok(!short.reading);
  const removed=passenger(4);
  arrange(w,[removed],0);
  arrange(w,[removed],4);
  assert.ok(removed.reading);
  build(w,{kind:"bulldoze",x0:12,x1:12,y0:22,y1:22});
  arrange(w,[removed],4);
  assert.ok(!removed.reading);
}

// Walk around the same physical edge in both directions, never jumping
// at tile centres or diverting the path into a neighbouring lot.
for (const kind of ["bench","flowers","fountain"]) {
  const w=plaza(), a=at(10,22), b=at(11,22);
  build(w,{kind:"concrete",x0:10,y0:21,x1:12,y1:23});
  build(w,{kind:"footpath",tiles:[a,b,b+1,b-64,b+64]});
  build(w,{kind,tx:11,ty:22});
  const p={ty:22.5},q={ty:22.5};
  skirtFurniture(w,p,a,b,.71);
  skirtFurniture(w,q,b,a,.29);
  assert.ok(Math.abs(p.ty-q.ty)<1e-7);
  assert.ok(Math.abs(p.ty-22.5)>.1 && Math.floor(p.ty)===22);
  skirtFurniture(w,p,a,b,1);
  assert.ok(Math.abs(p.ty-q.ty)<1e-7);
}

// Follow a real sampled commuter across month boundaries and into a train.
{
  const w=plaza();
  build(w,{kind:"rail",tiles:roadL(w,8,20,42,20)});
  for(const tx of [10,40]) {
    build(w,{kind:"station",tx,ty:20});
    pave(w,tx,21,tx,26);
  }
  pave(w,11,22,12,22);
  build(w,{kind:"bench",tx:12,ty:22});
  const home=at(9,26),job=at(41,26);
  w.zone[home]=ZONE.R;w.zone[job]=ZONE.C;
  w.tier[home]=w.tier[job]=w.since[home]=w.since[job]=1;
  placeHousehold(w,createHousehold(w,"rabbit",1),home);
  const c=w.citizens[0];
  c.born=-240; c.deathAge=10000; c.job=job;
  w.tick=2;
  rebuildDerived(w);
  const {period}=walkClock(c.path,1,JOB_STAND);
  w.safety.waits[c.id]=(phaseAt(w.tick,c.id,period)-3.7+period)%period;
  const walkers=createWalkers(w);
  walkers.attend(c.id);
  let stood=false,boarded=false;
  const phases=new Set();
  for (let k=0;k<24 && !boarded;k++) {
    const initial=stateHash(w);
    for(let f=0;f<30;f++) {
      walkers.update(.05,null,f*MONTH/30);
      const who=walkers.list().find(p=>p.citizen===c.id);
      if(who.reading) {
        assert.ok(who.trainWait && !who.waiting && !who.riding);
        assert.equal(who.reading.i,at(12,22));
        phases.add(who.reading.phase);
      } else if(phases.size) stood=true;
      if(who.riding) { boarded=true; break; }
    }
    assert.equal(stateHash(w),initial);
    w.safety={...w.safety,waits:crossingPlan(w).waits};
    w.tick++;
    walkers.notify();
  }
  assert.deepEqual([...phases].sort(),[0,1,2,3,4]);
  assert.ok(stood && boarded);
}
console.log("Plaza readers passed. Seating, priority, timing, scenery, page turns, pause, demolition and boarding.");
