// node tools/check-responses.mjs
import assert from "node:assert/strict";
import { createWorld, ROAD, PART, TERRAIN, ZONE, siteTiles } from "../js/sim/world.js";
import { apply } from "../js/sim/ops.js";
import { KNOBS } from "../js/sim/rules.js";
import { computeCoverage, computeRoadDist } from "../js/sim/fields.js";
import { computeOcclusion } from "../js/sim/reach.js";
import { dispatchResponses,advanceResponses,responseETA,responseProgress,routeOpen,fireScenes } from "../js/sim/responses.js";
import { ignite } from "../js/sim/blocks.js";
import { eventsTick } from "../js/sim/events.js";
import { tick } from "../js/sim/tick.js";
import { openFile,arrestChance,burglaryTick,filesTick } from "../js/sim/justice.js";
import { createHousehold,placeHousehold } from "../js/sim/citizens.js";
import { save,load,toPlain,fromPlain,stateHash } from "../js/sim/save.js";
import { expandedCity } from "../js/sim/expand.js";

function district(...stations) {
  const w=createWorld({seed:"Engine Company 9"}), at=(x,y)=>x+y*w.w;
  w.road.fill(0); w.terrain.fill(TERRAIN.GRASS); w.cash=25000;
  function settle() { computeOcclusion(w); computeRoadDist(w); computeCoverage(w); }
  for(let x=3;x<=42;x++) w.road[at(x,10)]=ROAD.ROAD;
  settle();
  for(const [kind,x,y=7] of stations) assert.ok(apply(w,{kind,tx:x,ty:y}).ok);
  settle();
  function lot(x,y=11,zone=ZONE.C) {
    const i=at(x,y);
    w.zone[i]=zone; w.tier[i]=w.maxTier[i]=3; w.since[i]=1;
    return i;
  }
  function resident(x=10) {
    const family=createHousehold(w,"rabbit",1);
    placeHousehold(w,family,lot(x,12,ZONE.R));
    return w.byId.get(family.members[0]);
  }
  return {w,at,lot,resident,settle};
}
function knobs(changes,work) {
  const old=Object.fromEntries(Object.keys(changes).map(k=>[k,KNOBS[k]]));
  try { Object.assign(KNOBS,changes); work(); } finally { Object.assign(KNOBS,old); }
}

// The game rolls this fire at the end of the month. The remote station
// is outside passive coverage and reaches the last street just in time.
for (const chance of [0,1]) knobs({EVENT_P:0,FIRE_SAVED:chance},()=>{
  const {w,lot}=district(["fire",5]), target=lot(31);
  assert.equal(w.fireCov[target],0);
  knobs({EVENT_P:1},()=>tick(w));
  const [engine]=w.responses;
  assert.equal(w.burning[target],2);
  assert.equal(engine.target,target);
  assert.equal(responseETA(engine),2);
  assert.equal(responseProgress(engine,.5),6);
  tick(w);
  assert.equal(engine.progress,12);
  assert.equal(w.burning[target],1);
  assert.equal(responseETA(engine),1);
  tick(w);
  assert.equal(engine.phase,"scene");
  assert.equal(responseETA(engine),0);
  assert.equal(w.burning[target],0);
  assert.deepEqual(w.fires,{saved:chance,razed:1-chance});
  assert.equal(w.tier[target],chance ? 2 : 0);
  assert.equal(w.rubble[target],chance ? 0 : KNOBS.RUBBLE_MONTHS);
  tick(w);
  assert.equal(engine.phase,"return");
  assert.equal(responseProgress(engine,.5),18);
  tick(w);
  assert.equal(engine.progress,12);
  tick(w);
  assert.equal(w.responses.length,0);
});

// Near, unreachable, and unreachable despite prevention coverage.
// Force spread to isolate the effect of the crew physically arriving.
knobs({EVENT_P:0,FIRE_SPREAD:1,FIRE_SPREAD_COVERED:1,FIRE_SAVED:0},()=>{
  for(const mode of ["near","cut","far"]) {
    const {w,lot,at}=district(["fire",5]);
    const x=mode==="far" ? 7+KNOBS.RESPONSE_RANGE+KNOBS.ROAD_REACH : 13, target=lot(x), adjacent=lot(x+1);
    ignite(w,target,2);
    if(mode==="cut") w.flooded[at(8,10)]=3;
    assert.equal(Boolean(w.fireCov[target]),mode!=="far");
    dispatchResponses(w);
    assert.equal(w.responses.length,mode==="near" ? 1 : 0);
    tick(w);
    if(mode==="near") {
      assert.equal(w.fires.saved,1);
      assert.equal(w.burning[target]+w.burning[adjacent],0);
      assert.equal(w.tier[target],2);
    } else {
      assert.equal(w.fires.saved,0);
      assert.equal(w.burning[target],1);
      assert.equal(w.burning[adjacent],2);
      tick(w);
      assert.ok(w.rubble[target]>0);
    }
  }
});

// Every part of a burning block is a single call, even with two
// available stations. One arrival protects the entire building.
knobs({EVENT_P:0,FIRE_SPREAD:1,FIRE_SPREAD_COVERED:1},()=>{
  const {w,lot,at}=district(["fire",5],["fire",12]);
  const a=at(10,11);
  for(let y=0;y<2;y++) for(let x=0;x<2;x++)
    w.big[lot(10+x,11+y)]=x||y ? PART|x|y<<2 : 2;
  const tiles=siteTiles(w,a), other=lot(12);
  ignite(w,tiles.at(-1),2);
  dispatchResponses(w);
  dispatchResponses(w);
  assert.equal(w.responses.length,1);
  assert.equal(w.responses[0].station,at(12,7));
  assert.equal(w.responses[0].target,a);
  advanceResponses(w);
  assert.deepEqual(fireScenes(w),new Set(tiles));
  eventsTick(w,{shares:{}},{n:7});
  assert.ok(tiles.every(i=>!w.burning[i] && !w.rubble[i] && w.tier[i]===2));
  assert.equal(w.burning[other],0);
});

// One late rescue roll for a whole block, even when another fire
// alongside it is trying to spread straight back to the crew's address.
for (const rescue of [false,true]) knobs({EVENT_P:0,FIRE_SPREAD:1,FIRE_SPREAD_COVERED:1},()=>{
  const {w,lot,at}=district(["fire",5]);
  const a=at(9,11);
  for(let y=0;y<2;y++) for(let x=0;x<2;x++)
    w.big[lot(9+x,11+y)]=x||y ? PART|x|y<<2 : 2;
  const tiles=siteTiles(w,a);
  ignite(w,a,1);
  dispatchResponses(w);
  advanceResponses(w);
  ignite(w,lot(11),2);
  let rolls=0;
  const chance=w.rng.chance;
  w.rng.chance=p=>p===KNOBS.FIRE_SAVED ? (++rolls===1 && rescue) : chance(p);
  eventsTick(w,{shares:{}},{n:7});
  assert.equal(rolls,1);
  assert.deepEqual(w.fires,{saved:Number(rescue),razed:Number(!rescue)});
  assert.ok(tiles.every(i=>!w.burning[i] && (rescue ? w.tier[i]===2 : w.rubble[i]>0)));
});

// Older calls first. A busy station cannot send a second vehicle from
// the scene or the trip home. The garage reopens on actual return.
{
  const {w,lot}=district(["fire",5]);
  const first=lot(12), second=lot(9);
  ignite(w,second,2); ignite(w,first,1);
  dispatchResponses(w);
  assert.equal(w.responses[0].target,first);
  advanceResponses(w);
  w.burning[first]=0;
  dispatchResponses(w);
  assert.equal(w.responses.length,1);
  advanceResponses(w);
  dispatchResponses(w);
  assert.equal(w.responses.length,1);
  assert.equal(w.responses[0].phase,"return");
  advanceResponses(w);
  dispatchResponses(w);
  assert.equal(w.responses[0].target,second);
}

// A squad reaches a file once. The investigation roll receives its bonus
// only in that month, then returns to the baseline even for an open file.
{
  const {w,lot,resident}=district(["police",5],["police",9]);
  const culprit=resident(), site=lot(35);
  const f=openFile(w,{tile:site,culpritId:culprit.id,cause:"burglary"});
  const cen={policeStations:2}, baseline=arrestChance(w,cen,f,culprit), rolls=[];
  w.rng.chance=p=>{ rolls.push(p); return false; };
  dispatchResponses(w);
  dispatchResponses(w);
  assert.equal(w.responses.length,1);
  const [squad]=w.responses;
  assert.equal(responseETA(squad),3);
  assert.equal(responseProgress(squad,.5),4);
  for(let month=1;month<=4;month++) {
    w.tick++;
    advanceResponses(w);
    filesTick(w,cen,[]);
    const expected=baseline+(month===3 ? KNOBS.SQUAD_ARREST : 0);
    assert.equal(rolls.length,month);
    assert.equal(rolls.at(-1),expected);
    assert.equal(f.squadArrived,month<3 ? undefined : 3);
    dispatchResponses(w);
    assert.equal(w.responses.length,1);
  }
  assert.equal(squad.phase,"return");
  assert.ok(!f.closed);
}

// Only a live patrol can prevent a new burglary at its address.
// A comparable unguarded address generates a real file.
knobs({BURGLARY_P:1,BURGLARY_MAX:1},()=>{
  for(const staffed of [false,true]) {
    const {w,lot,resident}=district(["police",4]);
    const target=lot(9);
    resident();
    w.crime[target]=99;
    if(staffed) {
      dispatchResponses(w);
      assert.ok(w.responses[0].patrol);
      assert.equal(w.responses[0].target,target);
      advanceResponses(w);
      assert.equal(w.responses[0].phase,"scene");
    }
    burglaryTick(w,{policeStations:1},[]);
    assert.equal(w.events.files.length,staffed ? 0 : 1);
    if(staffed) {
      advanceResponses(w);
      burglaryTick(w,{policeStations:1},[]);
      assert.equal(w.events.files.length,1);
    }
  }
});

// An active file outranks routine patrol. Stations on the same cadence
// must not both accept that case or ignore a separate high-crime street.
{
  const {w,lot,resident}=district(["police",4],["police",8]);
  const site=lot(11), hot=lot(15);
  const culprit=resident();
  w.crime[site]=100; w.crime[hot]=90;
  openFile(w,{tile:site,culpritId:culprit.id,cause:"burglary"});
  dispatchResponses(w);
  dispatchResponses(w);
  assert.equal(w.responses.length,2);
  assert.equal(new Set(w.responses.map(r=>r.station)).size,2);
  assert.equal(w.responses.find(r=>!r.patrol).target,site);
  assert.equal(w.responses.find(r=>r.patrol).target,hot);
}

// Four hot tiles in one merged address are one beat. A file on a
// non-anchor tile retains its exact identity while reserving the site.
for(const withFile of [false,true]) knobs({BURGLARY_P:1,BURGLARY_MAX:1},()=>{
  const {w,at,lot,resident}=district(["police",4],["police",8]);
  const culprit=resident(12), site=at(10,11), part=at(11,12);
  for(let y=0;y<2;y++) for(let x=0;x<2;x++) {
    const i=lot(10+x,11+y);
    w.big[i]=x||y ? PART|x|y<<2 : 2;
    w.crime[i]=99;
  }
  const file=withFile && openFile(w,{tile:part,culpritId:culprit.id,cause:"burglary"});
  dispatchResponses(w);
  dispatchResponses(w);
  assert.equal(w.responses.length,1,"duplicate police dispatch to one building");
  const [car]=w.responses;
  assert.ok(siteTiles(w,site).includes(car.target));
  if(withFile) assert.equal(car.target,part);
  else assert.ok(car.patrol);
  advanceResponses(w);
  assert.equal(car.phase,"scene");
  if(withFile) assert.equal(file.squadArrived,w.tick);
  burglaryTick(w,{policeStations:2},[]);
  assert.equal(w.events.files.length,Number(withFile),"patrol failed to cover the full address");
});

// A washout can cause a detour. Only distance already driven on the
// shared prefix survives. A second cut or demolition cancels the run.
for (const closure of ["road","station","case"]) {
  const {w,at,lot,settle}=district(["police",5]);
  const f=openFile(w,{tile:lot(17),culpritId:99,cause:"burglary"});
  for(let x=10;x<=12;x++) w.road[at(x,9)]=ROAD.ROAD;
  settle();
  dispatchResponses(w);
  const [squad]=w.responses;
  advanceResponses(w);
  assert.equal(squad.progress,8);
  w.flooded[at(11,10)]=1;
  assert.ok(!routeOpen(w,squad));
  advanceResponses(w);
  assert.equal(squad.progress,3);
  assert.ok(squad.path.includes(at(11,9)) && routeOpen(w,squad));
  if(closure==="road") w.burning[at(11,9)]=2;
  if(closure==="station") assert.ok(apply(w,{kind:"bulldoze",x0:5,x1:5,y0:7,y1:7}).ok);
  if(closure==="case") f.closed=true;
  advanceResponses(w);
  if(closure==="case") {
    assert.equal(squad.phase,"return");
    advanceResponses(w);
  }
  assert.equal(w.responses.length,0);
  assert.equal(f.squadArrived,undefined);
}

// Save and reload in all three phases, then replay seven complete
// months. Expansion must translate every stored tile using the new stride.
knobs({EVENT_P:0,FIRE_SAVED:1},()=>{
  const {w,lot,resident}=district(["fire",5],["police",9]);
  assert.equal(toPlain(w).responses,undefined);
  assert.deepEqual(load(save(w)).responses,[]);
  const culprit=resident(19), fire=lot(31), crime=lot(35);
  ignite(w,fire,2);
  openFile(w,{tile:crime,culpritId:culprit.id,cause:"burglary"});
  dispatchResponses(w);
  assert.equal(w.responses.length,2);
  const phases=new Set();
  for(let month=0;month<7;month++) {
    const copy=load(save(w));
    assert.equal(stateHash(copy),stateHash(w));
    assert.deepEqual(copy.responses,w.responses);
    for(const r of w.responses) phases.add(r.phase);
    if(month===1) {
      const original=save(w), large=expandedCity(w);
      const remap=i=>Math.floor(i/w.w)*large.w+i%w.w;
      assert.equal(save(w),original);
      assert.equal(large.responses.length,2);
      for(let k=0;k<w.responses.length;k++) {
        const r=w.responses[k];
        assert.deepEqual(large.responses[k],{...r,station:remap(r.station),target:remap(r.target),path:r.path.map(remap)});
        assert.ok(routeOpen(large,large.responses[k]));
      }
      assert.equal(large.events.files[0].tile,remap(crime));
      const compact=load(save(large,{compact:true}));
      assert.equal(stateHash(compact),stateHash(large));
      tick(compact);
      assert.equal(compact.fires.saved,1);
      assert.equal(compact.burning[remap(fire)],0);
    }
    tick(w);
    tick(copy);
    assert.equal(stateHash(copy),stateHash(w));
  }
  assert.deepEqual(phases,new Set(["outbound","scene","return"]));
});

// Malformed stored routes must not resurrect a vehicle at a bad tile.
{
  const {w,lot}=district(["fire",5]);
  ignite(w,lot(15),2);
  dispatchResponses(w);
  for (const change of [
    rows=>rows.push({...rows[0]}), rows=>rows[0].station=-1,
    rows=>rows[0].path.splice(1,1), rows=>rows[0].progress=rows[0].path.length
  ]) {
    const data=toPlain(w);
    change(data.responses);
    assert.throws(()=>fromPlain(data),/emergency/i);
  }
}
console.log("Emergency responses passed. Dispatch, rerouting, fire outcomes, investigations, patrol, save, load and expansion.");
