// node tools/check-strip.mjs
import assert from "node:assert/strict";
import { createWorld, ROAD, ZONE, CIVIC, civicTiles, civicAnchorOf } from "../js/sim/world.js";
import { apply, replay, undo, costOf } from "../js/sim/ops.js";
import { computeRoadDist } from "../js/sim/fields.js";
import { CLASS } from "../js/sim/wealth.js";
import { expandedCity } from "../js/sim/expand.js";
import { load, save, rebuildDerived, stateHash } from "../js/sim/save.js";
import { paidVisits, yearlyFigures } from "../js/sim/budget.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { crossingPlan } from "../js/sim/crossings.js";
import { policy } from "../js/sim/governance.js";
import { KNOBS } from "../js/sim/rules.js";
import { tick } from "../js/sim/tick.js";
import { computeUtilities } from "../js/sim/utilities.js";
import { createStreetLife } from "../js/street-life.js";
import { parkedPose, visitorLoads } from "../js/parking-motion.js";
import { parkingGate, parkingStrip } from "../js/sim/parking.js";

const at=(x,y=30)=>x+64*y;
function town(facing=0,width=1) {
  const w=createWorld({seed:"Visitor Row",w:64,h:64});
  w.road.fill(0); w.terrain.fill(0); w.rail.fill(0);
  w.cash=40000;
  const vertical=!!(facing&1), sign=facing===1||facing===2 ? 1 : -1;
  const pt=(along,lateral=0)=>vertical ? at(30+lateral*sign,along) : at(along,30+lateral*sign);
  for (let x=1;x<63;x++) for(let k=0;k<width;k++) w.road[pt(x,-k)]=ROAD.ROAD;
  w.roadsDirty=true;
  rebuildDerived(w);
  const build=(kind,i)=>({kind,tx:i%64,ty:Math.floor(i/64)});
  const strip=pt(31,1), op=build("parkingStrip",strip);
  const homes=(count=5,start=9)=>{
    for (let k=0;k<count;k++) {
      const place=apply(w,build("parkingSpot",pt(start+k,1)));
      assert.ok(place.ok,place.reason);
    }
    computeRoadDist(w);
    for (let k=0;k<count;k++) {
      const home=pt(start+k,-width), job=pt(30+k,-width);
      w.zone[home]=ZONE.R; w.tier[home]=1; w.occupants[home]=2; w.klass[home]=CLASS.AFFLUENT;
      w.zone[job]=ZONE.C; w.tier[job]=1; w.staff[job]=2;
      w.citizens.push({home,job,id:k+1,born:-360,species:"fox",friends:[]});
    }
  };
  return {w,pt,op,strip,homes};
}

for (let facing=0;facing<4;facing++) {
  const {w,pt,op,strip}=town(facing);
  const before=yearlyFigures(w), cash=w.cash;
  const layout=costOf(w,op);
  assert.equal(layout.strip.facing,facing);
  assert.equal(layout.tiles.length,3);
  const expected=[strip,pt(32,1),pt(33,1)];
  assert.deepEqual(layout.tiles.map(t=>t.i),expected);
  assert.equal(apply(w,op).ok,true);
  assert.equal(w.cash,cash-75);
  assert.equal(yearlyFigures(w).upkeepYr,before.upkeepYr+12);
  assert.equal(yearlyFigures(w).parkingStrips,1);
  assert.equal(apply(w,op).ok,false);
  const {water,power}=computeUtilities(w);
  assert.equal(water.demand+power.demand,0);
  assert.equal(createStreetLife(w).list().length,0);

  for (const compact of [false,true]) {
    const loaded=load(save(w,{compact}));
    assert.equal(loaded.civic[strip],CIVIC.PARKING_STRIP);
    assert.deepEqual(civicTiles(loaded,strip),expected);
    assert.equal(parkingStrip(loaded,strip,loaded.civicSize[strip]).facing,facing);
    const far=expected.at(-1),x=far%64,y=Math.floor(far/64);
    assert.equal(civicAnchorOf(loaded,far),strip);
    assert.ok(apply(loaded,{kind:"bulldoze",x0:x,x1:x,y0:y,y1:y}).ok);
    assert.ok(expected.every(i=>!loaded.civic[i]));
    assert.equal(yearlyFigures(loaded).parkingStrips,0);
    assert.ok(undo(loaded).ok);
    assert.deepEqual(loaded.civic,w.civic);
    assert.deepEqual(loaded.civicSize,w.civicSize);
  }
  const expanded=expandedCity(w), shifted=expected.map(i=>Math.floor(i/64)*128+i%64);
  assert.deepEqual(civicTiles(expanded,shifted[2]),shifted);
  assert.ok(undo(w).ok);
  assert.equal(w.cash,cash);
  assert.equal(w.civic[strip],0);
}

// A city paused after planning its kerb stops should use a newly built
// strip as soon as the same five residents leave their home spaces.
{
  const {w,strip,op,homes}=town();
  homes();
  const life=createStreetLife(w);
  assert.equal(life.list().length,5);
  assert.ok(life.list().every(c=>!c.run.parking));
  assert.ok(apply(w,op).ok);
  life.refresh();
  life.update(0);
  assert.equal(life.parkingAt(strip).arriving,5);
  assert.equal(life.parkingAt(strip).reserved,0);
  assert.equal(life.list().length,5);
}

// On each side of a street, enter and reverse out of all five spaces.
// Two surplus drivers have to use the kerb until visitors depart.
for (let facing=0;facing<4;facing++) for (const width of [1,2,3]) {
  const {w,strip,op,homes}=town(facing,width);
  assert.ok(apply(w,op).ok);
  homes(7);
  const life=createStreetLife(w);
  const parked=new Set(),returned=new Set(),bays=new Set();
  const before=save(w);
  assert.equal(life.parkingAt(strip).arriving,5);
  assert.equal(life.list().filter(c=>!c.run.parking).length,2);
  for (let n=0;n<2100;n++) {
    if (n%60===0) life.refresh();
    life.update(.05);
    const status=life.parkingAt(strip);
    assert.equal(status.reserved,0);
    assert.ok(status.visitors+status.arriving<=5);
    assert.equal(status.visitors+status.arriving,visitorLoads(life.list()).get(strip)||0);
    const occupied=new Set();
    for (const c of life.list()) {
      assert.ok(c.wait<15,"queue stuck on "+width+" road tiles, facing "+facing);
      if (!(c.hold>0)) continue;
      if (!c.index && parked.has(c.id)) returned.add(c.id);
      const slot=c.road.parking;
      if (!slot?.strip) continue;
      const p=parkedPose(slot,w.w);
      assert.ok(Math.hypot(c.pose.tx-p.tx,c.pose.ty-p.ty)<1e-6);
      assert.equal(occupied.has(slot.bay),false);
      occupied.add(slot.bay);
      parked.add(c.id);
      bays.add(slot.bay);
    }
  }
  assert.equal(bays.size,5);
  assert.ok(returned.size>=5);
  assert.equal(save(w)===before,true,"drawing and parking changed the simulation");
}
// Two affluent households with jobs beside each public format. Let the
// actual amenity checks and monthly clock run, including across a reload.
for (const parkingKind of ["parkingStrip","publicParking"]) {
  const w=createWorld({seed:"Meter Row"});
  const isStrip=parkingKind==="parkingStrip", siteY=isStrip ? 11 : 9;
  w.terrain.fill(0); w.road.fill(0); w.rail.fill(0);
  for(let x=3;x<43;x++) w.road[at(x,12)]=ROAD.ROAD;
  rebuildDerived(w);
  const law=value=>({kind:"governance",key:"parkingMeters",value});
  assert.equal(policy(w,"parkingMeters"),false);
  assert.equal(apply(w,law(true)).ok,false);
  assert.ok(apply(w,{kind:"cheat",amount:100000}).ok);
  for(const [kind,tx,ty] of [
    ["gallery",13,10],["amphitheater",4,13],["library",14,13],["university",20,13],
    ["largePark",16,6],["police",9,13],["fire",16,13],["governor",28,13],
    ["oil",4,5],["pump",25,8],["parkingSpot",10,11],["parkingSpot",11,11],[parkingKind,17,siteY],
  ]) assert.ok(apply(w,{kind,tx,ty}).ok,kind);
  const site=at(17,siteY);
  for (let k=0;k<2;k++) {
    const home=at(11+k,10), job=at(16+4*k,11);
    w.zone[home]=ZONE.R; w.zone[job]=ZONE.C;
    w.tier[home]=w.tier[job]=1;
    const family=createHousehold(w,"fox",2);
    placeHousehold(w,family,home);
    for (const id of family.members) w.byId.get(id).job=job;
  }
  rebuildDerived(w);
  const free=load(save(w)), replayed=load(save(w)), before=w.cash;
  assert.equal(policy(free,"parkingMeters"),false);
  assert.ok(apply(w,law(true)).ok);
  assert.ok(replay(replayed,w.log.at(-1)).ok);
  assert.equal(stateHash(replayed),stateHash(w));
  assert.equal(w.cash,before);
  assert.equal(createStreetLife(w).parkingAt(site).arriving,2);
  assert.equal(paidVisits(w),0);
  // On a mixed street, each workplace has a different nearest gate.
  // Aggregate both public addresses once, then remove just one.
  if (!isStrip) {
    const mixed=load(save(w)), other=at(21,11);
    assert.ok(apply(mixed,{kind:"parkingStrip",tx:21,ty:11}).ok);
    const life=createStreetLife(mixed);
    assert.equal(life.parkingAt(site).arriving,1);
    assert.equal(life.parkingAt(other).arriving,1);
    for (let m=0;m<KNOBS.TICKS_PER_YEAR;m++) tick(mixed);
    const lotVisits=paidVisits(mixed,site), stripVisits=paidVisits(mixed,other);
    assert.ok(lotVisits && stripVisits);
    const receipts=(lotVisits+stripVisits)*KNOBS.PARKING_FEE;
    assert.equal(mixed.ledger.parkingMeters,receipts);
    assert.equal(yearlyFigures(mixed).meterYr,receipts);
    assert.ok(apply(mixed,{kind:"bulldoze",x0:17,y0:9,x1:17,y1:9}).ok);
    assert.equal(yearlyFigures(mixed).meterYr,stripVisits*KNOBS.PARKING_FEE);
    assert.equal(mixed.ledger.parkingMeters,receipts);
  }
  const closed=load(save(w));
  assert.ok(apply(closed,{kind:"bulldoze",x0:18,y0:12,x1:18,y1:12}).ok);
  if (!isStrip) {
    // The square lot still has separate entrances to both road ends.
    // Remove those as well before testing the no-revenue case.
    assert.equal(parkingGate(closed,site).court.group.entrances.length,2);
    assert.ok(apply(closed,{kind:"bulldoze",x0:17,y0:12,x1:19,y1:12}).ok);
  }
  assert.equal(isStrip ? parkingStrip(closed,site,3) : parkingGate(closed,site),null);
  const shared=load(save(w));
  assert.ok(apply(shared,{kind:"bulldoze",x0:18,y0:11,x1:18,y1:11}).ok);
  assert.ok(apply(shared,{kind:"parking",tx:17,ty:9}).ok);
  assert.equal(createStreetLife(shared).parkingAt(at(17,9)).arriving,2);
  let paid=0, copy;
  for(let k=0;k<12;k++) {
    const hash=stateHash(w);
    const visits=crossingPlan(w).meterVisits;
    assert.ok(visits.every(i=>i===site));
    yearlyFigures(w);
    crossingPlan(w);
    assert.equal(stateHash(w),hash,"forecast and inspection must never post cash");
    paid+=visits.length;
    tick(w); tick(free); tick(closed); tick(shared);
    if (copy) {
      tick(copy);
      assert.equal(stateHash(copy),stateHash(w));
    } else if (paid) copy=load(save(w));
    const amount=paid*KNOBS.PARKING_FEE;
    assert.equal(w.cash-free.cash,amount);
    assert.equal(w.ledger.parkingMeters||0,amount);
    assert.equal(w.last.budget.meterYr,amount);
    assert.equal(w.last.budget.netYr-free.last.budget.netYr,amount);
    assert.equal(paidVisits(w,site),paid);
    assert.equal(free.ledger.parkingMeters,undefined);
    assert.equal(closed.ledger.parkingMeters,undefined);
    assert.equal(shared.ledger.parkingMeters,undefined);
  }
  assert.ok(paid>1 && paid<12,"receipts should depend on visits, not the number of months");
  assert.equal(w.cash,KNOBS.START_CASH+Object.values(w.ledger).reduce((a,b)=>a+b,0));
  const larger=expandedCity(w);
  const moved=siteY*128+17;
  assert.equal(paidVisits(larger,moved),paid);
  assert.equal(policy(larger,"parkingMeters"),true);
  const restored=load(save(larger,{compact:true}));
  assert.deepEqual(restored.meterVisits,larger.meterVisits);
  assert.equal(restored.civic[moved],isStrip ? CIVIC.PARKING_STRIP : CIVIC.PUBLIC_PARKING);
  assert.equal(yearlyFigures(restored).meterYr,paid*KNOBS.PARKING_FEE);
  assert.ok(apply(restored,{kind:"bulldoze",x0:18,y0:11,x1:18,y1:11}).ok);
  assert.equal(yearlyFigures(restored).meterYr,0);
  assert.ok(undo(restored).ok);
  assert.equal(yearlyFigures(restored).meterYr,paid*KNOBS.PARKING_FEE);
  const invalid=JSON.parse(save(w));
  invalid.meterVisits=[[-1]];
  assert.throws(()=>load(JSON.stringify(invalid)),/parking meter history/);
  assert.ok(apply(w,law(false)).ok);
  assert.equal(yearlyFigures(w).meterYr,0);
  for(let k=0;k<12;k++) tick(w);
  assert.equal(paidVisits(w),0);
  assert.equal(w.ledger.parkingMeters,paid*KNOBS.PARKING_FEE,"repeal keeps past receipts");
}
console.log("Public parking passed. Both axes, costs, utilities, save/load, expansion, pause, occupied bays, kerb overflow, returns and metered visits.");
