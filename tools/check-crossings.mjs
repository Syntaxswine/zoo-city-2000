import assert from "node:assert/strict";
import { createWorld, ZONE } from "../js/sim/world.js";
import { apply } from "../js/sim/ops.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { tick } from "../js/sim/tick.js";
import { rebuildDerived, save, load, stateHash, fromPlain, toPlain } from "../js/sim/save.js";
import { crossingPlan, crossingInfo, crossingMonth } from "../js/sim/crossings.js";
import { walkLight, waitForPassage, gateAt, operatingTrack, marked, crossingChoice, MONTH } from "../js/sim/signals.js";
import { walkingPlan, timeWalking, JOB_STAND } from "../js/sim/walks.js";
import { createStreetLife } from "../js/street-life.js";
import { createRailLife } from "../js/rail-life.js";
import { expandedCity } from "../js/sim/expand.js";
import { epitaph, legacyOf } from "../js/sim/legacy.js";
import { RIDE } from "../js/sim/fields.js";
import { KNOBS } from "../js/sim/rules.js";
import { purchaseAccident } from "../js/sim/meat.js";

// Two intersections and a working railway across the middle of a busy street.
function avenue() {
  const w=createWorld({seed:"Fox Street",w:64,h:64});
  w.terrain.fill(0);w.road.fill(0);w.rail.fill(0);
  const at=(x,y=30)=>x+y*w.w;
  w.start={tx:5,ty:30}; w.outside=at(25,0); w.cash=40000;
  for (let x=0;x<=42;x++) w.road[at(x)]=1;
  for (let y=23;y<=37;y++) for (const x of [20,34]) w.road[at(x,y)]=1;
  for (let y=0;y<=44;y++) w.rail[at(25,y)]=1;
  w.rail[at(25,19)]=w.rail[at(25,41)]=2;
  w.roadsDirty=true;
  assert.ok(apply(w,{kind:"market",tx:21,ty:31,density:1}).ok);
  const hall=at(21,31);
  w.tier[hall]=1;
  const lot=(x,y,z)=>{
    const i=at(x,y);
    w.zone[i]=z; w.tier[i]=2; w.maxTier[i]=3; w.since[i]=1;
    return i;
  };
  const factory=lot(9,29,ZONE.I);
  for (let j=0;j<12;j++) {
    const home=lot(10+j%8,j<8 ? 29 : 31,ZONE.R);
    const shop=lot(27+j%6,j<6 ? 29 : 31,ZONE.C);
    const hh=createHousehold(w,["rabbit","cat","mouse","beaver"][j%4],4);
    placeHousehold(w,hh,home);
    for (const id of hh.members) {
      const c=w.byId.get(id);
      c.born=-240;c.deathAge=10000;c.job=shop;
    }
  }
  w.citizens.at(-1).job=factory;
  rebuildDerived(w);
  return {w,at,hall};
}

// Hold the same rosters and routes for a clock trace. Carry forward only
// signal delays so each test can resolve its own single encounter.
function sample(month) {
  const town=avenue();
  const {w}=town;
  while (w.tick<month) {
    w.safety.waits=crossingPlan(w).waits;
    w.tick++;
  }
  return town;
}

{
  const {w,at}=sample(2);
  const c=w.citizens[0], junction=at(20);
  assert.ok(marked(w,junction));
  assert.ok(!marked(w,at(19)) && !marked(w,at(25)));
  assert.equal(crossingInfo(w,junction).danger,"High");
  assert.equal(crossingChoice(w,c.id,junction),1);
  assert.ok(w.citizens.some(p=>crossingChoice(w,p.id,junction)===2));
  assert.ok(walkLight(0) && !walkLight(3) && walkLight(6));
  assert.equal(waitForPassage(w,junction,0,1),3);
  const plan=walkingPlan(w,c.id,c.path,1,JOB_STAND);
  assert.equal(plan.stops[0].tile,junction);
  assert.equal(timeWalking(plan,MONTH),0);
  const wait=w.safety.waits[c.id];
  const copy=load(save(w));
  for (const town of [w,copy]) {
    for (let k=0;k<2;k++) {
      assert.equal(walkingPlan(town,c.id,town.byId.get(c.id).path,1,JOB_STAND).start,plan.start);
      town.safety.waits=crossingPlan(town).waits;
      town.tick++;
    }
    assert.equal(town.safety.waits[c.id],wait+2*MONTH);
    const go=walkingPlan(town,c.id,town.byId.get(c.id).path,1,JOB_STAND);
    assert.equal(go.held,0);
    assert.deepEqual(go.entries[0],{tile:junction,from:at(21),at:0,back:true,jay:false});
  }
  assert.equal(stateHash(w),stateHash(copy));
  const ride=[at(18),at(19)|RIDE,junction|RIDE,at(21)|RIDE];
  for (let t=0;t<10;t++,w.tick++)
    assert.ok(!walkingPlan(w,c.id,ride,1,JOB_STAND).entries);
}

{
  const {w}=avenue(),street=createStreetLife(w);
  let stopped=0,rushed=0;
  for (let k=0;k<1200;k++) {
    w.tick=Math.floor(k/30);
    street.update(.05,[],k*.05);
    for (const car of street.list()) {
      if (car.atLight) {
        assert.ok(!marked(w,car.road.i) && !w.rail[car.road.i]);
        stopped++;
      }
      if (car.rush>0) rushed++;
    }
  }
  assert.ok(stopped && rushed,"both patient drivers and drivers forcing the light");
  assert.ok(street.list().some(c=>c.trip>20));
  assert.equal(w.safety.road,0,"drawing traffic must never cause an accident");
}

{
  const {w,at}=sample(9), before=stateHash(w);
  assert.deepEqual(crossingPlan(w).crashes,crossingPlan(load(save(w))).crashes);
  assert.equal(stateHash(w),before);
  const out=crossingMonth(w);
  assert.match(out.notices[0],/HIT AND RUN.*injured.*against the light/);
  assert.equal(w.byId.get(46).moodPenalty,-12);
  assert.equal(w.byId.get(46).moodPenaltyUntil,w.tick+4);
  assert.equal(w.safety.fled,1);
  assert.equal(crossingInfo(w,at(20)).incidents,1);
  assert.equal(w.events.files.at(-1).culpritId,25);
  assert.equal(w.events.files.at(-1).victimId,46);
  assert.equal(w.events.files.at(-1).cause,"hit-and-run");
}

{
  const {w,at}=sample(28), copy=load(save(w));
  const event=crossingPlan(w).crashes[0];
  assert.ok(event.rash && event.fled && event.jay && event.tile===at(19));
  tick(w);
  tick(copy);
  assert.equal(stateHash(w),stateHash(copy));
  assert.equal(w.byId.has(event.id),false);
  assert.equal(legacyOf(w,event.id).cause,"hit-and-run");
  assert.match(epitaph(w,event.id),/was killed in a hit-and-run/);
  assert.equal(w.events.log.filter(e=>e.id==="accident").length,1);
  assert.equal(w.safety.fatal,1);
  assert.equal(w.safety.road,1);
  assert.equal(w.safety.market,0);
  const region=expandedCity(w);
  assert.equal(region.safety.spots[30*region.w+19],1);
  assert.equal(region.events.log.find(e=>e.id==="accident").tile,30*region.w+19);
  const data=toPlain(w);
  data.safety.fatal=5;
  assert.throws(()=>fromPlain(data),/street safety/);
  delete data.safety;
  assert.equal(fromPlain(data).safety.road,0);
}

{
  const {w,at}=sample(15), tile=at(25);
  assert.equal(operatingTrack(w,tile),true);
  assert.equal(gateAt(w,tile,.52),1,"early bell is a warning only");
  assert.ok(waitForPassage(w,tile,.52,1)>0);
  const scene=crossingPlan(w).crashes[0];
  assert.ok(scene.rail && scene.jay && !scene.fatal && scene.tile===tile);
  assert.equal(gateAt(w,tile,scene.at),2);
  const rail=createRailLife(w);
  rail.update(0,w.tick*MONTH+scene.at);
  assert.ok(rail.list().some(t=>Math.abs(t.pose(0).ty-30)<.5));
  crossingMonth(w);
  assert.equal(w.byId.get(scene.id).moodPenalty,-18);
  assert.equal(w.safety.rail,1);
  assert.equal(w.events.files.length,0);
  const idle=avenue().w;
  idle.rail[at(25,41)]=1;
  idle.roadsDirty=true;
  rebuildDerived(idle);
  assert.ok(!operatingTrack(idle,tile));
  assert.equal(waitForPassage(idle,tile,0,1),0);
  for(let t=0;t<90;t++,idle.tick++) {
    const plan=crossingPlan(idle);
    idle.safety.waits=plan.waits;
    assert.ok(plan.crashes.every(c=>!c.rail));
  }
}

{
  const {w,at,hall}=sample(127);
  const copy=load(save(w));
  const {notices}=tick(w);
  assert.ok(notices.some(line=>line.includes("LEVEL CROSSING") && line.includes("collected")));
  const cart=w.meatTrips.find(t=>t.kind==="body");
  assert.equal(cart.subject.id,13);
  assert.equal(cart.from,at(25));
  assert.equal(cart.hall,hall);
  assert.equal(w.safety.market,1);
  assert.equal(legacyOf(w,13).cause,"train accident");
  assert.match(epitaph(w,13),/was killed at a level crossing/);
  assert.equal(stateHash(load(save(w))),stateHash(w));
  copy.meat[hall]=KNOBS.MEAT_CAP;
  assert.equal(purchaseAccident(copy,at(25),cart.subject),-1);
  copy.meat[hall]=0;
  copy.road[at(25)]=0;
  assert.equal(purchaseAccident(copy,at(25),cart.subject),-1);
}
console.log("Crossings passed. WALK, stop lines, jaywalking, hit-and-runs, train timing, market carts, replay, old saves and expansion.");
