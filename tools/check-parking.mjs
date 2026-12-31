// node tools/check-parking.mjs
import assert from "node:assert/strict";
import { createWorld, ROAD, ZONE, CIVIC } from "../js/sim/world.js";
import { apply, undo } from "../js/sim/ops.js";
import { computeRoadDist } from "../js/sim/fields.js";
import { CLASS } from "../js/sim/wealth.js";
import { load, save, rebuildDerived } from "../js/sim/save.js";
import { yearlyFigures } from "../js/sim/budget.js";
import { computeUtilities } from "../js/sim/utilities.js";
import { createStreetLife } from "../js/street-life.js";

const at=(x,y=30)=>x+64*y;
function town() {
  const w=createWorld({seed:"Motor Row",w:64,h:64});
  w.road.fill(0); w.terrain.fill(0); w.rail.fill(0);
  w.cash=40000;
  for (let x=1;x<62;x++) w.road[at(x)]=ROAD.ROAD;
  w.roadsDirty=true;
  rebuildDerived(w);
  return w;
}
function homes(w) {
  computeRoadDist(w);
  for (let k=0;k<8;k++) {
    const home=at(8+k%4,31+(k>>2)), job=at(30+k%4,31+(k>>2));
    w.zone[home]=ZONE.R; w.tier[home]=1; w.occupants[home]=2;
    w.klass[home]=CLASS.AFFLUENT;
    w.zone[job]=ZONE.C; w.tier[job]=1; w.staff[job]=2;
    w.citizens.push({home,job,id:k+1,born:-360,species:"fox"});
  }
}
const owner=at(9,27), visitor=at(31,27);
function lots(w) {
  for (const tx of [9,31]) assert.ok(apply(w,{kind:"parking",tx,ty:27}).ok);
}

{
  const w=town(), before=yearlyFigures(w), cash=w.cash;
  assert.match(apply(w,{kind:"parking",tx:9,ty:23}).reason,/middle/);
  assert.match(apply(w,{kind:"parkingSpot",tx:11,ty:28}).reason,/paved/);
  assert.equal(w.cash,cash);
  assert.ok(apply(w,{kind:"parkingSpot",tx:7,ty:29}).ok);
  assert.equal(w.cash,cash-20);
  assert.equal(yearlyFigures(w).upkeepYr,before.upkeepYr);
  lots(w);
  const fig=yearlyFigures(w);
  assert.equal(w.cash,cash-320);
  assert.equal(fig.parkingLots,2);
  assert.equal(fig.upkeepYr,before.upkeepYr+48);
  for (const utility of ["water","power"]) assert.equal(computeUtilities(w)[utility].demand,0);
  for (const compact of [false,true]) {
    const saved=load(save(w,{compact}));
    assert.equal(saved.civic[at(7,29)],CIVIC.PARKING_SPOT);
    assert.equal(saved.civic[owner],CIVIC.PARKING);
    assert.equal(yearlyFigures(saved).parkingLots,2);
    assert.ok(apply(saved,{kind:"bulldoze",x0:11,y0:29,x1:11,y1:29}).ok);
    for (let y=27;y<=29;y++) for (let x=9;x<=11;x++) assert.equal(saved.civic[at(x,y)],0);
    assert.ok(undo(saved).ok);
    assert.deepEqual(saved.civic,w.civic);
  }
  assert.ok(undo(w).ok);
  assert.equal(w.cash,cash-170);
  assert.equal(w.civic[visitor],0);
  assert.equal(yearlyFigures(w).parkingLots,1);
}

{
  const w=town();
  homes(w);
  const life=createStreetLife(w);
  assert.equal(life.list().length,0,"no private cars without a home space");
  lots(w);
  // Placement can recompute rosters. Restore the test city's occupants.
  w.citizens.length=0;
  homes(w);
  life.refresh();
  assert.equal(life.list().length,8);
  assert.equal(life.parkingAt(owner).parked,8);
  assert.equal(life.parkingAt(owner).highDensity,8);
  assert.equal(life.parkingAt(visitor).arriving,8);
  assert.equal(new Set(life.list().map(c=>c.run.parking.bay)).size,8);
  const start=life.list().map(c=>c.pose);
  life.update(0);
  assert.deepEqual(life.list().map(c=>c.pose),start);

  // The same two narrow gates serve drivers in both directions. An
  // arriving driver must leave the exit clear for the departing one.
  const parked=new Set(),returned=new Set();
  let most=0;
  for (let t=0;t<4400;t++) {
    if (t%60===0) life.refresh();
    life.update(.05);
    const home=life.parkingAt(owner), away=life.parkingAt(visitor);
    assert.equal(home.parked+home.away,8);
    assert.ok(away.arriving+away.parked<=8);
    most=Math.max(most,away.visitors);
    for (const car of life.list()) {
      assert.equal(life.parkingSpotFor(car.run.origin),owner);
      assert.ok(car.wait<12,"driveway jam");
      if (!(car.hold>0)) continue;
      const slot=car.road.parking;
      assert.equal(car.t,car.road.flow.parkAt);
      assert.ok(Math.abs(car.pose.tx-(slot.anchor%64+1))<=1);
      assert.ok(Math.abs(car.pose.ty-28)<=1.2);
      if (slot.anchor===visitor) parked.add(car.id);
      if (slot.anchor===owner && parked.has(car.id)) returned.add(car.id);
    }
  }
  assert.ok(most>=2);
  for (let id=0;id<8;id++) assert.ok(returned.has(id),"each initial driver parked at work and came home");
  assert.ok(returned.size>=10,"multiple rounds of visits");
  w.road[at(10)]=0;
  life.refresh();
  assert.equal(life.parkingAt(owner).reserved,0);
  assert.equal(life.list().length,0);
}
console.log("Parking costs, utilities, save, undo, reservations and two-way driveway traffic passed.");
