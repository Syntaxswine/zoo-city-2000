// node tools/check-train-wait.mjs
import assert from "node:assert/strict";
import { createWorld, TERRAIN, ZONE, rebuildTreeCover } from "../js/sim/world.js";
import { apply, roadL } from "../js/sim/ops.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { save, load, stateHash, rebuildDerived } from "../js/sim/save.js";
import { commutePath, rides } from "../js/sim/fields.js";
import { walkingPlan, walkClock, phaseAt, timeWalking, JOB_STAND } from "../js/sim/walks.js";
import { streetTime, MONTH, crossingChoice } from "../js/sim/signals.js";
import { crossingPlan } from "../js/sim/crossings.js";
import { railNetwork } from "../js/sim/rail-fleet.js";
import { departureTimes, timetable } from "../js/sim/train-clock.js";

const at=(x,y=20)=>64*y+x;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+" differs from "+b);
function fresh() {
  const w=createWorld({seed:"Reading Room"});
  w.terrain.fill(TERRAIN.GRASS);
  w.rail.fill(0); w.road.fill(0);
  w.outside=-1;
  rebuildTreeCover(w);
  return w;
}
function build(w,op) {
  const result=apply(w,op);
  assert.ok(result.ok,op.kind+" "+result.reason);
}
function line(w,kind,x0,y0,x1,y1) {
  build(w,{kind,tiles:roadL(w,x0,y0,x1,y1)});
}
function plaza(w,x0,y0,x1=x0,y1=y0) {
  build(w,{kind:"concrete",x0,y0,x1,y1});
  line(w,"footpath",x0,y0,x1,y1);
}
function depart(w,id,path,phase,speed=1) {
  const {period}=walkClock(path,speed,JOB_STAND);
  w.safety.waits[id]=(phaseAt(w.tick,id,period)-phase+period)%period;
  return walkingPlan(w,id,path,speed,JOB_STAND);
}
function route(raised=false,extra=0) {
  const w=fresh(), rail=raised?"elevatedRail":"rail", kind=raised?"elevatedStation":"station";
  line(w,rail,8,20,42,20);
  for (const tx of [10,40]) {
    build(w,{kind,tx,ty:20});
    plaza(w,tx,21,tx,26);
    if (extra) plaza(w,tx+1,22,tx+extra,22);
    build(w,{kind:"bench",tx:tx+extra,ty:22});
  }
  const home=at(9,26),job=at(41,26);
  w.zone[home]=ZONE.R; w.zone[job]=ZONE.C;
  w.tier[home]=w.tier[job]=w.since[home]=w.since[job]=1;
  const family=createHousehold(w,"rabbit",1);
  placeHousehold(w,family,home);
  const c=w.citizens[0];
  c.born=-240; c.deathAge=10000; c.job=job;
  w.tick=2;
  rebuildDerived(w);
  assert.ok(c.path && rides(c.path));
  return {w,c};
}

// Follow the very same clock as signal encounters. Confirm that both
// platform arrivals occur while a real train is present with doors open.
for (const [raised,extra] of [[false,0],[true,3]]) {
  let {w,c}=route(raised,extra);
  const graph=railNetwork(w), level=raised?w.rail.length:0;
  const engines=timetable(w,graph.links[at(10)+level]);
  const {duration,times}=walkClock(c.path,1,JOB_STAND);
  const home=2*duration+JOB_STAND;
  const boarded=[], announced=[];
  let expected, previous;
  depart(w,c.id,c.path,3.7);
  for (let count=0;count<48;count++) {
    const plan=walkingPlan(w,c.id,c.path,1,JOB_STAND);
    assert.equal(walkingPlan(w,c.id,c.path,1,JOB_STAND),plan);
    const wait=plan.stops?.[0], now=streetTime(w);
    if (wait) {
      assert.ok(wait.train && wait.at>=0 && wait.end<=MONTH);
      const tx=wait.back ? 40 : 10;
      assert.equal(wait.tile,at(tx,22));
      assert.equal(wait.station,at(tx));
      close(wait.remaining,wait.release-now-wait.at);
      close(plan.held,wait.end-wait.at);
      close(timeWalking(plan,wait.end),wait.at);
      if (previous) {
        close(wait.departure,previous.departure);
        assert.ok(wait.remaining<previous.remaining);
      } else {
        assert.ok(wait.remaining>MONTH);
        announced.push(wait.back);
        expected=wait;
      }
    }
    previous=wait;
    const boarding=expected?.release+2;
    if (now<=boarding && boarding<now+MONTH) {
      const phase=plan.start+timeWalking(plan,boarding-now);
      const index=c.path.indexOf(expected.station);
      close(phase,expected.back ? home-times[index] : times[index]);
      const train=engines[0];
      train.seek(boarding);
      assert.equal(train.at,expected.station+level);
      close(train.dwell,expected.departure-boarding);
      train.advance(train.dwell+.001);
      assert.equal(train.at,null);
      boarded.push(expected.back);
      expected=null;
    }
    const waits=crossingPlan(w).waits;
    close(waits[c.id],w.safety.waits[c.id]+plan.held);
    w.safety.waits=waits;
    w.tick++;
    if (count===4 || count===32) {
      const copy=load(save(w));
      assert.equal(stateHash(copy),stateHash(w));
      w=copy;
      c=w.byId.get(c.id);
    }
  }
  assert.deepEqual(announced,[false,true]);
  assert.deepEqual(boarded,[false,true]);
}

// A through platform must ignore calls bound for the opposite terminal.
// Short-block engine shifts use the exact same schedule as the animator.
{
  const {w}=route();
  build(w,{kind:"station",tx:25,ty:20});
  plaza(w,25,21,25,26);
  build(w,{kind:"bench",tx:25,ty:22});
  const net=railNetwork(w).links[at(25)], train=timetable(w,net)[0];
  const departures=[];
  for (const tx of [10,40]) {
    const {path}=commutePath(w,"rabbit",at(25,26),at(tx,26));
    const stop=depart(w,tx,path,3.75).stops[0];
    train.seek(stop.release+2);
    assert.equal(train.at,at(25));
    assert.equal(train.next,at(tx));
    departures.push(stop.departure);
  }
  assert.notEqual(...departures);
  const shifts={...net,shifts:true,running:[1,2]};
  const trains=timetable(w,shifts);
  const schedule=departureTimes(w,shifts);
  for (const call of schedule.calls) {
    for (const tr of trains) tr.seek(call.at+schedule.period*7-.1);
    const active=trains.filter(t=>t.inService);
    assert.equal(active.length,1);
    assert.equal(active[0].at,call.station);
    assert.equal(active[0].next,call.next);
    close(active[0].dwell,.1);
  }
}

// The track beside a platform can point towards two different branches.
// Only the train reaching the requested branch can hold this rider.
{
  const {w}=route();
  line(w,"rail",30,8,30,19);
  build(w,{kind:"station",tx:30,ty:10});
  build(w,{kind:"station",tx:20,ty:20});
  plaza(w,20,21,20,24);
  plaza(w,31,10);
  build(w,{kind:"bench",tx:20,ty:22});
  const net=railNetwork(w).links[at(20)];
  const outbound=departureTimes(w,net).calls.find(c=>c.station===at(20) && c.onward===at(21));
  w.tick=4;
  for (const [dest,station] of [[at(40,26),at(40)],[at(31,10),at(30,10)]]) {
    const {path}=commutePath(w,"rabbit",at(20,24),dest);
    const plan=depart(w,dest,path,1.75);
    assert.equal(plan.held>0,outbound.next===station);
  }
}

// A passenger terminal has a real forecourt and concourse. The walk
// from this bench to the middle track is eight tiles, in both layouts.
for (const across of [true,false]) {
  const w=fresh();
  const cell=(k,q=0)=>across ? at(18+k,21+q) : at(21+q,18+k);
  build(w,{kind:"rail",tiles:Array.from({length:29},(_,k)=>cell(k-10))});
  build(w,{kind:"passengerStation",tx:18,ty:18});
  const start=cell(2,-6), end=cell(18,-1), centre=cell(4);
  for (const i of [cell(-10),cell(18)]) build(w,{kind:"station",tx:i%64,ty:i>>6});
  for (const i of [start,end]) plaza(w,i%64,i>>6);
  build(w,{kind:"bench",tx:start%64,ty:start>>6});
  const {path}=commutePath(w,"rabbit",start,end);
  assert.equal(path.indexOf(centre),8);
  for (const speed of [1,.5]) {
    const stop=depart(w,3,path,0,speed).stops[0];
    assert.deepEqual([stop.tile,stop.station],[start,centre]);
    const tr=timetable(w,railNetwork(w).links[centre])[0];
    tr.seek(stop.release+8/speed);
    assert.equal(tr.at,centre);
    assert.equal(tr.next,cell(17)); // middle of the last three rails
    close(tr.dwell,.35);
  }
}

// A signal still gets the first turn if it lies before the plaza.
{
  const {w,c}=route(), path=c.path;
  line(w,"road",9,25,11,25);
  line(w,"road",10,24,10,24);
  const crossing=at(10,25);
  let id=1;
  while (id<100 && crossingChoice(w,id,crossing)!==1) id++;
  assert.ok(id<100);
  const red=depart(w,id,path,0);
  assert.deepEqual(red.stops,[{tile:crossing,at:.5,end:MONTH}]);
  let crossed=false, waited=false;
  for (let j=0;j<9;j++) {
    const p=walkingPlan(w,id,path,1,JOB_STAND);
    if (p.entries?.some(e=>e.tile===crossing)) crossed=true;
    if (p.stops?.some(s=>s.train)) {
      assert.ok(crossed);
      waited=true;
      break;
    }
    w.safety.waits[id]+=p.held;
    w.tick++;
  }
  assert.ok(waited);
}

// Edits release the walker in place. An old offset must never hold a
// rerouted trip, and paving alone creates no delay without a seat.
for (const change of ["closed","removed","flooded","broken path","too far"]) {
  const {w,c}=route(false,change==="too far" ? 4 : 2);
  const path=c.path;
  const first=depart(w,c.id,path,3.7);
  if (change==="too far") {
    assert.equal(first.held,0);
    continue;
  }
  assert.ok(first.held>0);
  w.safety.waits=crossingPlan(w).waits;
  w.tick++;
  if (change==="closed") w.flooded[at(24)]=1;
  if (change==="removed") build(w,{kind:"bulldoze",x0:12,y0:22,x1:12,y1:22});
  if (change==="flooded") w.flooded[at(12,22)]=1;
  if (change==="broken path") build(w,{kind:"dirt",x0:11,y0:22,x1:11,y1:22});
  const next=walkingPlan(w,c.id,path,1,JOB_STAND);
  close(next.start,4);
  assert.equal(next.held,0);
  assert.equal(timeWalking(next,MONTH),MONTH);
}
console.log("Train waits passed. Direction, shifts, return trips, seated approaches, terminal walks, elevations, signals, save and interruptions.");
