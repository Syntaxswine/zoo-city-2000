import assert from "node:assert/strict";
import { createWorld, ZONE, TERRAIN, ROAD, CIVIC, rebuildTreeCover } from "../js/sim/world.js";
import { createHousehold, placeHousehold, moodTerms } from "../js/sim/citizens.js";
import { apply } from "../js/sim/ops.js";
import { tick } from "../js/sim/tick.js";
import { KNOBS } from "../js/sim/rules.js";
import { load, save, stateHash, rebuildDerived } from "../js/sim/save.js";
import { expandedCity } from "../js/sim/expand.js";
import { activeVisit, parkCapacity, parkRoster, parkRoutes, finishParkMonth, visitStage } from "../js/sim/parks.js";
import { planWalks } from "../js/sim/walks.js";
import { createWalkers } from "../js/walkers.js";

const at = (x,y) => y*64+x;
const site = at(12,11);
const home = at(5,11);
const mood = (w,c) => moodTerms(w,c).find(t=>t.code==="PARK")?.value || 0;
const here = (w,park=site) => (parkRoster(w).get(park) || []).filter(({v})=>v.arrive<=w.tick && w.tick<v.leave);

function residents(w,lot,n) {
  w.zone[lot]=ZONE.R;
  w.tier[lot]=3;
  w.maxTier[lot]=3;
  const family=createHousehold(w,"rabbit",n);
  placeHousehold(w,family,lot);
  return w.byId.get(family.members[0]);
}

function town(size,n=1) {
  const w=createWorld({seed:"Bandstand",w:64,h:64});
  w.terrain.fill(TERRAIN.GRASS);
  rebuildTreeCover(w);
  w.road.fill(0);
  w.cash=50000;
  for(let x=5;x<=25;x++) w.road[at(x,10)]=ROAD.ROAD;
  if (size===2) {
    w.civic[site]=CIVIC.LARGE_PARK;
    for(const i of [site+1,site+64,site+65])w.civic[i]=CIVIC.LARGE_PARK_PART;
  } else assert(apply(w,{kind:size===1?"park":"largePark",tx:12,ty:11}).ok);
  const c=residents(w,home,n);
  return {w,c};
}

function month(w) {
  finishParkMonth(w);
  w.tick++;
  planWalks(w);
}

// Parallel demand for the same time, including an older save's garden.
// An outgoing guest gives way to the next reservation right at the gate.
for (const [side,capacity] of [[1,1],[3,5],[2,5]]) {
  const {w}=town(side,20);
  const local = at(8,11);
  w.tier[local]=w.maxTier[local]=3;
  w.zone[local]=ZONE.R;
  placeHousehold(w,w.households[0],local);
  for(const c of w.citizens)c.born=-100;
  assert.equal(parkCapacity(w,site),capacity);
  assert.equal(parkRoutes(w,local),parkRoutes(w,local),"shared address route");
  planWalks(w);
  const actors=createWalkers(w);
  const rewarded=new Set();
  let peak=0,turnover=false;
  for(let k=0;k<32;k++) {
    const visitors=here(w);
    const present=new Set(visitors.map(({c})=>c.id));
    assert(visitors.length<=capacity);
    assert.equal(new Set(visitors.map(({v})=>v.slot)).size,visitors.length);
    peak=Math.max(peak,visitors.length);
    if (visitors.length===capacity && (parkRoster(w).get(site) || []).some(({v})=>v.leave===w.tick)) turnover=true;
    const hash=stateHash(w);
    actors.notify();
    for(const elapsed of [0,.55,1.49]) {
      actors.update(0,null,elapsed);
      const inside=actors.list().filter(p=>p.parkInside);
      assert.equal(inside.length,visitors.length);
      const seats=new Set();
      for(const p of actors.list().filter(p=>p.kind==="park")) {
        assert.equal(p.tx>=12 && p.tx<12+side && p.ty>=11 && p.ty<11+side,present.has(p.id),"cross the gate at the booked time");
        if (p.standUntil>0) seats.add(p.tx+","+p.ty);
      }
      assert.equal(seats.size,inside.filter(p=>p.standUntil>0).length,"separate resting spots");
    }
    assert.equal(stateHash(w),hash,"watching does not change attendance");
    for(const {c,v} of visitors) {
      if (w.tick<v.reward) assert.equal(mood(w,c),0);
      else {
        assert.equal(mood(w,c),10);
        assert.equal(c.parkMonths,12);
        rewarded.add(c.id);
      }
    }
    month(w);
  }
  assert.equal(peak,capacity);
  assert(turnover);
  assert(rewarded.size>capacity,"the next guests get in");
}

// Verify the drawn boundary from every side, with all the park layouts.
// A household shares an entrance but has five independent resting places.
for (const [dx,dy] of [[1,0],[-1,0],[0,-1],[0,1]]) for (const style of [0,1,2]) {
  const {w}=town(3,5);
  const neighbour=site+65+2*(dx+dy*w.w);
  w.variant[site]=style;
  w.road.fill(0);
  placeHousehold(w,w.households[0],neighbour);
  planWalks(w);
  const actors=createWalkers(w);
  for(let t=0;t<=5;t++) {
    actors.notify();
    for(let step=0;step<15;step++) {
      actors.update(0,null,step/10);
      const guests=actors.list().filter(o=>o.kind==="park");
      assert.equal(guests.length,5);
      for (const p of guests) {
        const x=(p.tx-12)*16, y=(p.ty-11)*16;
        assert.equal(x>=0 && x<48 && y>=0 && y<48,t>0 && t<5);
        if (style===0) {
          assert(!(x>4 && x<16 && y>7 && y<20),"pond");
          assert(!(x>31 && x<44 && y>5 && y<16),"kiosk");
          assert(!(x>31 && x<44 && y>31 && y<42),"pavilion");
        }
        if (style===2)assert(!(x>19 && x<29 && y>18 && y<28),"fountain");
        assert.equal(p.parkJoy!=null,t===4);
      }
    }
    month(w);
  }
}

// Walk in, rest for two full months, leave, walk home. Neither a house
// against the fence nor a freshly scheduled visit has a mood bonus.
{
  const {w,c}=town(1);
  placeHousehold(w,w.households[0],site-1);
  w.tier[site-1]=1;
  w.zone[site-1]=ZONE.R;
  assert.equal(mood(w,c),0);
  planWalks(w);
  const v=activeVisit(w,c);
  assert.equal(v.walk,1);
  for(const stage of ["going","entering","resting","resting","leaving","returning"]) {
    assert.equal(visitStage(v,w.tick),stage);
    if (w.tick<v.reward)assert.equal(mood(w,c),0);
    if (w.tick===v.reward)assert.equal(mood(w,c),10);
    month(w);
  }
  assert.equal(c.parkTrip,null);
  while (w.tick<v.reward+12) {
    assert.equal(mood(w,c),Math.ceil(10*(v.reward+12-w.tick)/12));
    month(w);
  }
  assert.equal(mood(w,c),0);
  assert(c.parkTrip,"may visit again after the memory fades");
}

// The long-trip traveller is still walking while a local guest fits into
// the earlier interval. Do not occupy the bench from the moment of booking.
{
  const {w,c}=town(1);
  c.species="tortoise";
  c.born=-60;
  planWalks(w);
  const later=activeVisit(w,c);
  const neighbour=residents(w,site-1,1);
  month(w);
  assert(activeVisit(w,neighbour).leave<=later.arrive);
  while (w.tick<later.arrive)month(w);
  assert.deepEqual(here(w).map(({c})=>c.id),[c.id]);
  assert(mood(w,neighbour)>0);
}
{
  const {w}=town(1,3);
  assert(apply(w,{kind:"park",tx:13,ty:11}).ok);
  planWalks(w);
  assert.deepEqual(new Set(w.citizens.filter(c=>c.parkTrip).map(c=>c.parkTrip[1])),new Set([site,site+1]));
}

for (const event of ["demolish","cut","custody","move"]) {
  const {w,c}=town(3);
  planWalks(w);
  const v=activeVisit(w,c);
  while(w.tick<v.reward-1)month(w);
  assert.equal(here(w).length,1);
  if (event==="custody") c.held=w.tick+6;
  else if(event==="move")placeHousehold(w,w.households[0],at(42,43));
  else {
    const [x,y]=event==="demolish"?[14,13]:[6,10];
    assert(apply(w,{kind:"bulldoze",x0:x,y0:y,x1:x,y1:y}).ok);
  }
  assert(!activeVisit(w,c),event);
  month(w);
  assert.equal(mood(w,c),0,event);
}
for (const barrier of ["wall","water","building"]) {
  const {w,c}=town(3);
  for(let y=0;y<64;y++) {
    const p=at(6,y);
    w.road[p]=0;
    if (barrier==="water")w.terrain[p]=TERRAIN.WATER;
    if (barrier==="wall")w.wall[p]=1;
    if (barrier==="building")w.tier[p]=2;
  }
  planWalks(w);
  assert.equal(c.parkTrip,null,barrier);
}

{
  const {w,c}=town(3,8);
  const old=JSON.parse(save(w));
  assert(!("parkMonths" in old.citizens[0]) && !("parkTrip" in old.citizens[0]));
  assert.equal(load(JSON.stringify(old)).citizens[0].parkMonths,0);
  planWalks(w);
  const v=activeVisit(w,c);
  while(w.tick<v.reward-1)month(w);
  const copy=load(save(w,{compact:true}));
  assert.deepEqual(copy.byId.get(c.id).parkTrip,c.parkTrip);
  assert.equal(here(copy).length,5);
  const big=expandedCity(w);
  const bc=big.byId.get(c.id);
  assert.equal(activeVisit(big,bc).park,11*128+12);
  assert.equal(activeVisit(big,bc).reward,v.reward);
  assert.equal(activeVisit(w,c).park,site);
  for(const sim of [w,copy,big]) {
    month(sim);
    const p=sim.byId.get(c.id);
    assert.equal(mood(sim,p),10);
    assert.equal(load(save(sim)).byId.get(c.id).parkMonths,12);
  }
  const bad=JSON.parse(save(w));
  bad.citizens[0].parkTrip[5]=5;
  assert.throws(()=>load(JSON.stringify(bad)),/Invalid park trip/);
}

// THE REAL MONTH SETTLES THE VISIT. Everything above steps time with
// `month()`, which calls finishParkMonth by hand, so the line in tick.js that
// calls it could be deleted with every check still green: no visit would ever
// pay its mood or end. Here the town runs on `tick` alone.
{
  const {w,c}=town(1);
  c.born=-100;
  assert.ok(apply(w,{kind:"toggle",key:"noDisasters",value:true}).ok);
  rebuildDerived(w);
  planWalks(w);
  assert.ok(c.parkTrip,"a visit is booked");
  const {reward,end}=activeVisit(w,c);
  assert.ok(reward>w.tick && end>reward);
  while (w.tick<reward) {
    assert.equal(c.parkMonths,0,"no mood before the visit");
    assert.equal(mood(w,c),0);
    tick(w);
  }
  assert.equal(c.parkMonths,KNOBS.PARK_MONTHS,"the tick pays the visit in the month it rewards");
  assert.equal(mood(w,c),10);
  tick(w);
  assert.equal(c.parkMonths,KNOBS.PARK_MONTHS-1,"and counts the good mood down each month");
  while (w.tick<end) tick(w);
  assert.equal(c.parkTrip,null,"the tick closes the finished visit");
  const copy=load(save(w));
  for (let n=0;n<3;n++) { tick(w); tick(copy); }
  assert.equal(stateHash(copy),stateHash(w));
}

// ...AND SETTLES IT BEFORE IT AWARDS MOOD (parks.js, finishParkMonth). The
// block above looks only after the tick has returned, where a visit settled
// at the very end of the month looks the same as one settled before the
// census: with that line moved to the end of the tick every check stayed
// green while a recorded game ended as a different city (review 2027-01-01,
// round 3). What tells the two apart is the mood the tick STORED in the month
// the visit rewards. The child above cannot show it (a child's stored mood is
// floored at 50), and an adult without work loses the home before the visit
// pays. So: an adult with a job, who books the outing during a real month.
{
  const {w,c}=town(1);
  const job=at(8,11);
  c.born=-300;
  w.zone[job]=ZONE.C; w.tier[job]=1; w.maxTier[job]=1;
  c.job=job;
  assert.ok(apply(w,{kind:"toggle",key:"noDisasters",value:true}).ok);
  rebuildDerived(w);
  const sum=terms=>Math.max(0,Math.min(100,Math.round(terms.reduce((n,t)=>n+t.value,0))));
  let months=0;
  while (c.parkMonths!==KNOBS.PARK_MONTHS) {
    assert.ok(++months<=24,"the worker reaches the park within two years");
    assert.equal(mood(w,c),0,"no park mood before the visit rewards");
    tick(w);
  }
  assert.equal(c.job,job,"still at work");
  assert.equal(activeVisit(w,c).reward,w.tick,"this is the month the visit rewards");
  const terms=moodTerms(w,c);
  assert.equal(mood(w,c),KNOBS.PARK_MOOD);
  assert.equal(c.mood,sum(terms),"the mood the tick stored this month counts the park already");
  assert.equal(c.mood-sum(terms.filter(t=>t.code!=="PARK")),KNOBS.PARK_MOOD,"by the park's whole ten, clear of the cap");
}

console.log("Park visits passed. One or five guests, time inside, rotating places, barriers, mood, return walks, interruptions, the real month, saves and expansion.");
