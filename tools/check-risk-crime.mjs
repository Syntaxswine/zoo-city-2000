// Two adults share a home, job status and history. The risk-taker gets
// four chances in five when both qualify.
import assert from "node:assert/strict";
import { createWorld, TERRAIN, ZONE } from "../js/sim/world.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { apply, roadL } from "../js/sim/ops.js";
import { KNOBS } from "../js/sim/rules.js";
import { ROSTER } from "../js/sim/events.js";
import { isRiskTaker, RISK_CRIME_WEIGHT } from "../js/sim/risk.js";
import { thiefPool, killWeight, killTotal, killingTick, burglaryTick,
  arrestChance, sentenceFor, openFile, filesTick } from "../js/sim/justice.js";

const at = (x,y) => x+y*24, home=at(11,11), shop=at(11,12);
const force = {policeStations:1};
const heist = ROSTER.find(e=>e.id==="heist");
assert.equal(RISK_CRIME_WEIGHT,4);

function pair(extra=false) {
  const w=createWorld({seed:"Market Alley",w:24,h:24});
  w.terrain.fill(TERRAIN.GRASS);
  w.rail.fill(0);
  w.road.fill(0);
  assert.ok(apply(w,{kind:"road",tiles:roadL(w,1,13,20,13)}).ok);
  assert.ok(apply(w,{kind:"zoo",tx:2,ty:10}).ok);
  w.zone[home]=ZONE.R; w.tier[home]=1;
  w.zone[shop]=ZONE.C; w.tier[shop]=2;
  w.crime[shop]=100;
  // Each resident has a separate household, sharing an address.
  function adult(risk) {
    while (w.nextId<500 && isRiskTaker(w,w.nextId)!==risk) w.nextId++;
    assert.ok(w.nextId<500);
    const hh=createHousehold(w,"wolf",1);
    placeHousehold(w,hh,home);
    const c=w.byId.get(hh.members[0]);
    c.born=-360;
    assert.equal(isRiskTaker(w,c.id),risk);
    return c;
  }
  const bold=adult(true), other=adult(false);
  return {w,bold,other,third:extra ? adult(false) : null};
}

// Route each existing random draw to a known quantile. An extra draw
// is an error even if it happens to select the right resident.
function draws(w,values,run) {
  const next=w.rng.next;
  let cursor=0;
  w.rng.next=()=>{
    assert.ok(cursor<values.length,"unexpected extra draw");
    return values[cursor++];
  };
  try {
    const value=run();
    assert.equal(cursor,values.length);
    return value;
  } finally {
    w.rng.next=next;
  }
}

{
  const {w,bold,other}=pair();
  const state=w.rng.state;
  assert.equal(killWeight(w,bold),4*killWeight(w,other));
  assert.equal(killTotal(w),2*killWeight(w,other),"citywide attempt rate stays at the ordinary baseline");
  assert.equal(w.rng.state,state);
  let chosen=0;
  for(let k=0;k<100;k++)
    if(draws(w,[(k+.5)/100],()=>thiefPool(w,shop))===bold) chosen++;
  assert.equal(chosen,80);
  // Existing prior-conviction and food-aid effects still apply.
  other.record=2;
  assert.equal(draws(w,[.51],()=>thiefPool(w,shop)),other);
  w.events.governance={foodAid:true};
  assert.equal(draws(w,[.49,.25],()=>thiefPool(w,shop)),null);
  assert.equal(draws(w,[.49,.75],()=>thiefPool(w,shop)),bold);
}

for (const fields of [{fixed:true},{home:-1},{dead:true},{held:6},{pen:true},{born:-12}]) {
  const {w,bold,other}=pair();
  Object.assign(bold,fields);
  assert.equal(killWeight(w,bold),0);
  assert.equal(draws(w,[0],()=>thiefPool(w,shop)),other);
  other.fixed=true;
  assert.equal(draws(w,[],()=>thiefPool(w,shop)),null);
  draws(w,[],()=>killingTick(w,force,[]));
}

for (const [q,wins] of [[.79,true],[.81,false]]) {
  const {w,bold,other}=pair();
  const picked=wins ? bold : other;
  draws(w,[0,.5,q],()=>burglaryTick(w,force,[]));
  assert.equal(w.events.files.at(-1).culpritId,picked.id);
  assert.equal(w.events.files.at(-1).cause,"burglary");
  const result=draws(w,[.5,q],()=>heist.fire(w));
  assert.deepEqual(result.links,[picked.id]);
  assert.equal(w.events.files.at(-1).cause,"heist");
  assert.equal(w.events.files.at(-1).culpritId,picked.id);
  const previous=KNOBS.KILL_P;
  try {
    KNOBS.KILL_P=1/killTotal(w);
    draws(w,[.88,q,.15],()=>killingTick(w,force,[]));
    assert.equal(w.events.killings,1);
    assert.equal(w.predations[0].killer,picked.id);
  } finally {
    KNOBS.KILL_P=previous;
  }
}

{
  const {w,bold,other,third}=pair(true);
  // Fixed residents remain eligible victims. Equally exposed victims
  // each own half the draw even when one of them takes risks.
  bold.fixed=other.fixed=true;
  const previous=KNOBS.KILL_P;
  try {
    KNOBS.KILL_P=1/killTotal(w);
    draws(w,[.5,.1,.6],()=>killingTick(w,force,[]));
    assert.equal(w.predations[0].killer,third.id);
    assert.equal(w.predations[0].victim.id,other.id);
  } finally {
    KNOBS.KILL_P=previous;
  }
}

{
  const {w,bold,other,third}=pair(true);
  const f=openFile(w,{tile:shop,cause:"burglary",culpritId:third.id});
  w.tick++;
  assert.equal(arrestChance(w,force,f,bold),arrestChance(w,force,f,other));
  assert.deepEqual(sentenceFor(w,f,bold),sentenceFor(w,f,other));
  // Force a wrongful arrest. With both bystanders at the same address
  // the second still occupies the upper half of the proximity draw.
  draws(w,[0,0,.6],()=>filesTick(w,force,[]));
  const arrest=w.events.arrests.at(-1);
  assert.ok(arrest.wrongful);
  assert.equal(arrest.citizenId,other.id);
  assert.equal(arrest.culpritId,third.id);
}

console.log("Risk and crime passed. Fourfold offender odds, unchanged attempt rate, eligibility, draw counts and neutral policing.");
