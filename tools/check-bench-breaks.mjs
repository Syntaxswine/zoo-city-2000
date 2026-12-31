import assert from "node:assert/strict";
import { createWorld, TERRAIN, ZONE, rebuildTreeCover } from "../js/sim/world.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { apply, roadL } from "../js/sim/ops.js";
import { load, save, rebuildDerived, stateHash } from "../js/sim/save.js";
import { expandedCity } from "../js/sim/expand.js";
import { benchBreaks, walkingPlan, routineWalks, phaseAt, walkClock } from "../js/sim/walks.js";
import { crossingMonth, crossingPlan } from "../js/sim/crossings.js";
import { MONTH, streetTime } from "../js/sim/signals.js";
import { createWalkers } from "../js/walkers.js";

const at=(x,y=20)=>x+64*y;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+" vs "+b);
function build(w,op) {
  const r=apply(w,op);
  assert.ok(r.ok,op.kind+" "+r.reason);
}
function promenade({road=false,offset=0,stroll=false,people=1,last=38,animal="rabbit",benches=[22]}={}) {
  const w=createWorld({seed:"Grand promenade"});
  w.terrain.fill(TERRAIN.GRASS);
  w.rail.fill(0); w.road.fill(0); w.outside=-1; rebuildTreeCover(w);
  const y=20+offset;
  if (!road) build(w,{kind:"concrete",x0:6,y0:20,x1:last,y1:20});
  build(w,{kind:road ? "road":"footpath",tiles:roadL(w,6,20,last,20)});
  for (const x of benches) {
    if (offset) {
      build(w,{kind:"concrete",x0:x,y0:y,x1:x,y1:y});
      build(w,{kind:"footpath",tiles:[at(x,y)]});
    }
    build(w,{kind:"bench",tx:x,ty:y});
  }
  const home=at(6,19),job=at(last,19);
  w.zone[home]=ZONE.R;w.zone[job]=ZONE.C;
  w.tier[home]=w.tier[job]=w.since[home]=w.since[job]=1;
  const family=createHousehold(w,animal,people);
  placeHousehold(w,family,home);
  for (const c of w.citizens) {
    c.born=-240; c.deathAge=10000;
    if (!stroll) c.job=job;
  }
  w.tick=2;
  rebuildDerived(w);
  return w;
}
function advance(w) {
  crossingMonth(w);
  w.tick++;
}
function nextRest(w) {
  for (let m=0;m<240;m++) {
    const rest=benchBreaks(w).values().next().value;
    if (rest) return rest;
    advance(w);
  }
  assert.fail("no voluntary break");
}

// A shopping stroll and a trip to work both use the same schedule. A
// slower resident has enough time for the outward and return detours.
const poses=new Set(),kinds=new Set(),directions=new Set();
for (const opts of [{},{stroll:true,offset:1},{animal:"tortoise",offset:-1},{road:true,offset:-1}]) {
  const w=promenade(opts), person=w.citizens[0];
  const visit=nextRest(w), walkers=createWalkers(w);
  let seated=false, released=false, copied=false, resumed=false;
  assert.equal(visit.id,person.id);
  assert.equal(visit.seat,at(22,20+(opts.offset||0)));
  const vp={x0:20,x1:24,y0:18,y1:22}; // the home is well outside this view
  for(let j=0;j<13 && !resumed;j++) {
    const hash=stateHash(w);
    for(let f=0;f<30;f++) {
      const elapsed=f*MONTH/30, now=streetTime(w)+elapsed;
      walkers.update(.05,vp,elapsed);
      const who=walkers.list().find(a=>a.id===visit.id);
      assert.ok(who && !who.trainWait && !who.riding && !who.waiting);
      if (who.reading) {
        assert.equal(who.reading.i,visit.seat);
        assert.equal(who.reading.resting,visit.resting);
        poses.add(who.reading.phase);
        seated=true;
        const still=[who.tx,who.ty,who.reading.phase];
        walkers.update(0,vp,elapsed);
        assert.deepEqual([who.tx,who.ty,who.reading.phase],still);
        if (j && !copied) {
          const restored=load(save(w,{compact:true}));
          assert.equal(stateHash(restored),hash);
          const fresh=createWalkers(restored);
          fresh.update(0,vp,elapsed);
          const guest=fresh.list().find(a=>a.id===visit.id);
          assert.deepEqual([guest.tx,guest.ty,guest.reading.phase],still);
          close(benchBreaks(restored).get(visit.id).release,visit.release);
          copied=true;
        }
      }
      if (now>visit.release+.01) {
        assert.ok(!who.benchBreak && !who.reading);
        released=true;
        if (Math.abs(who.tx-22.5)>.3) resumed=true;
      }
    }
    assert.equal(stateHash(w),hash,"watching the bench changed the city");
    advance(w);
    walkers.notify();
  }
  assert.ok(seated && released && resumed && copied);
  assert.ok(!w.safety.rests);
  assert.ok(!JSON.parse(save(w)).safety.rests);
  kinds.add(visit.resting);
  directions.add(visit.back);
}

// Every walk can decline. On a busy avenue use just one seat per leg,
// even with several more available up ahead.
{
  const w=promenade({animal:"owl",benches:[12,18,22,26,30]});
  const used=new Set();
  for (let m=0;m<260;m++) {
    const visit=benchBreaks(w).values().next().value;
    if (visit && !w.safety.rests) {
      const {c,path,speed,stop}=[...routineWalks(w)][0];
      const plan=walkingPlan(w,c.id,path,speed,stop);
      const leg=plan.cycle*2+Number(visit.back);
      assert.ok(!used.has(leg));
      used.add(leg);kinds.add(visit.resting);directions.add(visit.back);
    }
    advance(w);
  }
  assert.ok(used.size>=4 && used.size<12);
  assert.equal(kinds.size,2);assert.equal(directions.size,2);
  assert.ok(poses.size>=3);
}

// A head-to-head tie is settled by id independently of display order.
{
  const w=promenade({people:3});
  w.tick=24;
  const routines=[...routineWalks(w)];
  for (const {c,path,speed,stop} of routines) {
    const {period}=walkClock(path,speed,stop);
    w.safety.waits[c.id]=phaseAt(w.tick,c.id,period)-path.indexOf(at(22))+.4+period;
  }
  const decisions=routines.map(({c,path,speed,stop})=>walkingPlan(w,c.id,path,speed,stop));
  const winners=decisions.filter(plan=>plan.stops?.some(v=>v.bench));
  assert.equal(winners.length,1);
  assert.equal(decisions.filter(plan=>plan.held===0).length,routines.length-1);
  const winner=benchBreaks(w).keys().next().value;
  const copy=load(save(w));copy.citizens.reverse();
  assert.deepEqual([...benchBreaks(copy).keys()],[winner]);
  assert.deepEqual(crossingPlan(copy).rests,crossingPlan(w).rests);
  advance(w);
  const larger=expandedCity(w);
  assert.equal(benchBreaks(larger).get(winner).seat,20*larger.w+22);
  assert.equal(w.safety.rests[winner].seat,at(22));
  const bad=JSON.parse(save(w));
  bad.safety.rests[winner].release=-1;
  assert.throws(()=>load(JSON.stringify(bad)),/Invalid street safety/);
  build(w,{kind:"bulldoze",x0:22,y0:20,x1:22,y1:20});
  assert.equal(benchBreaks(w).size,0);
  advance(w);
  assert.ok(!w.safety.rests);
}

// No pretext for a wait on a short errand or a path with no benches.
for(const opts of [{last:10,benches:[8]},{benches:[]},{road:true,offset:1}]) {
  const w=promenade(opts);
  for (let k=0;k<28;k++) {
    assert.equal(benchBreaks(w).size,0);
    advance(w);
  }
  assert.deepEqual(w.safety.waits,{});
}
console.log("Bench breaks passed. Real strolls and commutes, kerbs, reading, rest, fairness, release, offscreen homes, saves, expansion and demolition.");
