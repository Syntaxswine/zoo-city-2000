// node tools/check-ambulance.mjs
import assert from "node:assert/strict";
import {sample,legacyRailSample} from "./crossing-town.mjs";
import {apply} from "../js/sim/ops.js";
import {tick} from "../js/sim/tick.js";
import {rebuildDerived, save, load, stateHash, fromPlain, toPlain} from "../js/sim/save.js";
import {crossingPlan, crossingMonth} from "../js/sim/crossings.js";
import {expandedCity} from "../js/sim/expand.js";
import {legacyOf} from "../js/sim/legacy.js";
import {absent} from "../js/sim/world.js";
import {KNOBS} from "../js/sim/rules.js";
import {aidReport,dispatchAid,advanceAid,aidPosition} from "../js/sim/aid.js";
import {aidPose,responding,appendResponses} from "../js/emergency.js";
import {pinTarget} from "../js/follow.js";
function race(month=28,x=21,y=26) {
  const town=month===71 || month===15 ? legacyRailSample(month) : sample(month);
  const {w,at}=town;
  const built=apply(w,{kind:"hospital",tx:x,ty:y});
  if (!built.ok) throw Error(built.reason);
  town.hospital=at(x,y);
  rebuildDerived(w);
  return town;
}

function dispatch(month,x=21,y=26) {
  const town=race(month,x,y);
  const {w}=town, [crash]=crossingPlan(w).crashes;
  tick(w);
  const [call]=w.aid.calls;
  assert.equal(call.id,crash.id);
  assert.equal(call.phase,"outbound");
  assert.equal(call.fatal,null);
  assert.equal(w.safety.fatal,0);
  assert.ok(absent(w,w.byId.get(call.id)));
  assert.equal(pinTarget(w,[],call.id).tile,crash.tile);
  return {...town,crash,call};
}

{
  // The pre-existing crash roll is fatal. A hospital makes the difference.
  const {w,call,crash,hospital,hall}=dispatch(28);
  assert.ok(crash.fatal && crash.fled);
  const card=aidReport(w).calls[0];
  assert.ok(card.ambulance.eta<card.cart.eta);
  assert.ok(!("wouldDie" in card) && !("treatable" in card));
  assert.equal(w.events.files.find(f=>f.victimId===call.id).cause,"hit-and-run");
  assert.equal(call.ambulance.station,hospital);
  assert.equal(call.cart.station,hall);
  assert.equal(dispatchAid(w,{...crash,id:1},"Another patient"),null,"one ambulance per hospital");
  const phases=new Set();
  let loaded=false;
  for (let n=0;w.aid.calls.length && n<18;n++) {
    const copy=load(save(w));
    assert.equal(stateHash(w),stateHash(copy));
    assert.deepEqual(w.patients,copy.patients);
    const region=expandedCity(w), wide=region.aid.calls[0];
    const remap=i=>i%64+128*Math.floor(i/64);
    assert.equal(wide.tile,remap(call.tile));
    for(const kind of ["ambulance","cart"]) {
      assert.equal(wide[kind].station,remap(call[kind].station));
      assert.deepEqual(wide[kind].path,call[kind].path.map(remap));
      assert.deepEqual(wide[kind].times,call[kind].times);
    }
    phases.add(call.phase);
    const vehicles=responding(w,.01).filter(v=>v.call);
    for (const vehicle of vehicles) {
      assert.ok(Number.isFinite(vehicle.tx) && Number.isFinite(vehicle.ty));
      if (vehicle.r.kind==="cart") assert.ok(!vehicle.priority && !vehicle.loaded);
      if (vehicle.loaded) loaded=true;
      if (call.phase==="outbound") assert.equal(vehicle.priority,vehicle.r.kind==="ambulance");
    }
    for (let turns=0;turns<4;turns++) {
      const items=[];
      appendResponses(items,w,vehicles,2,turns,true,.35,false);
      assert.ok(items.some(i=>i.sprite.name.startsWith("motor-ambulance-")));
      assert.equal(items.some(i=>i.sprite.name.startsWith("aid-marker-")),call.phase!=="return");
    }
    assert.equal(stateHash(w),stateHash(copy),"view must not advance a response");
    tick(w);
    tick(copy);
    assert.equal(stateHash(w),stateHash(copy),"save and resume while racing");
  }
  assert.deepEqual([...phases],["outbound","scene","return"]);
  assert.ok(loaded);
  assert.equal(w.aid.calls.length,0);
  assert.ok(w.byId.has(call.id) && !w.patients.has(call.id));
  assert.equal(w.aid.saved,1);
  assert.equal(w.aid.first,1);
  assert.equal(call.fatal,false);
  assert.equal(call.collected,false);
  // A second lorry struck citizen 25 while the only ambulance was out.
  // That incident must not change the first patient's care or replenish
  // the market twice.
  assert.equal(w.safety.fatal,1);
  assert.equal(w.safety.market,1);
  assert.equal(legacyOf(w,25).cause,"hit-and-run");
  assert.equal(w.events.log.filter(e=>e.id==="ambulance").length,1);
  assert.match(w.events.log.find(e=>e.id==="ambulance").line,/saved by the crew/);
}

{
  // Two rivals arrive during the very same month. One street tile moves
  // the finish by a fraction of a month and flips the outcome.
  for (const y of [25,26]) {
    const {w,crash,call}=dispatch(71,21,y);
    const {ambulance,cart}=aidReport(w).calls[0];
    assert.ok(crash.rail && crash.fatal && call.treatable);
    assert.equal(Math.ceil(ambulance.eta),Math.ceil(cart.eta));
    const wins=y===26;
    assert.equal(ambulance.eta<cart.eta,wins);
    for (let k=0;k<3;k++) {
      tick(w);
      assert.equal(call.fatal,null);
      assert.ok(w.byId.has(call.id));
    }
    const finish=Math.min(cart.eta,ambulance.eta)-call.elapsed;
    const winner=wins ? call.ambulance : call.cart, loser=wins ? call.cart : call.ambulance;
    assert.equal(aidPosition(call,winner,finish).distance,winner.path.length-1);
    assert.ok(aidPosition(call,loser,finish).distance<loser.path.length-1);
    tick(w);
    assert.equal(call.winner,winner.kind);
    assert.equal(call.fatal,!wins);
    assert.equal(w.safety.market,Number(!wins));
    assert.equal(w.aid.saved,Number(wins));
    assert.equal(w.aid.cartFirst,Number(!wins));
    assert.equal(w.byId.has(crash.id),wins);
    if (!wins) {
      assert.equal(legacyOf(w,crash.id).cause,"train accident");
      assert.ok(!w.meatTrips.some(t=>t.subject?.id===crash.id),"no duplicate collection");
      tick(w);
      assert.ok(aidPose(w,call,call.cart,.1).loaded);
      assert.ok(!aidPose(w,call,call.ambulance,.1).loaded);
      assert.equal(w.safety.market,1);
      assert.equal(w.safety.fatal,1);
    }
  }
}

{
  const {w,call}=dispatch(15,21,24);
  while (call.phase==="outbound" && w.tick<25) tick(w);
  assert.equal(call.winner,"cart");
  assert.equal(call.fatal,false);
  assert.ok(w.byId.has(call.id));
  assert.equal(w.safety.market,0);
  assert.equal(w.byId.get(call.id).moodPenalty,-18);
  assert.match(w.events.log.find(e=>e.id==="ambulance").line,/empty/);
}

{
  const {w,hall}=race(28);
  w.meat[hall]=KNOBS.MEAT_CAP;
  crossingMonth(w);
  const [call]=w.aid.calls;
  assert.equal(call.cart,null);
  assert.equal(advanceAid(w,()=>assert.fail("premature arrival")),undefined);
  advanceAid(w,c=>assert.equal(c.fatal,false));
  assert.equal(w.aid.saved,1);
}

{
  const {w,call}=dispatch(28);
  // A previously legal trip can be interrupted by the mayor.
  w.road[call.tile]=0;
  w.roadsDirty=true;
  assert.equal(responding(w,.5).length,0);
  tick(w);
  assert.equal(w.aid.saved+w.aid.first+w.safety.market,0);
  assert.equal(w.safety.fatal,1);
  assert.ok(!w.patients.has(call.id));
  assert.equal(w.aid.calls.length,0);
}

{
  const {w,call}=dispatch(28);
  const original=toPlain(w);
  for (const invalid of [
    c=>c.ambulance.path.push(100000),
    c=>c.cart.times[1]=-1,
    c=>c.ambulance.kind="cart",
    c=>c.phase="missing",
    c=>c.elapsed=-1,
    c=>c.tile=0,
    c=>c.winner="cart",
  ]) {
    const data=toPlain(w);
    invalid(data.aid.calls[0]);
    assert.throws(()=>fromPlain(data),/ambulance/);
  }
  delete original.aid;
  assert.equal(fromPlain(original).aid.dispatched,0);
  call.ambulance.times=call.ambulance.times.map((_,k)=>k/call.ambulance.path.length);
  call.cart.times[call.cart.times.length-1]=call.ambulance.times.at(-1);
  call.cart.times[1]=call.cart.times.at(-1)/2;
  for(let k=0;k<2;k++)advanceAid(w,c=>assert.equal(c.winner,"ambulance"));
  assert.equal(w.aid.first,1,"ambulance has right of way on an exact tie");
}
console.log("Ambulances passed. Road and rail races, ties, survival, police, full halls, cuts, returns, transitions, saves and four views.");
