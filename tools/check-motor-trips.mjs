// node tools/check-motor-trips.mjs
import assert from "node:assert/strict";
import { driveway, visitorStrip, drivers } from "./parking-fixture.mjs";
import { createWorld, TERRAIN, ZONE, ROAD, PART } from "../js/sim/world.js";
import { CLASS } from "../js/sim/wealth.js";
import { createStreetLife } from "../js/street-life.js";

const at = (x,y) => 24*y+x;
function street() {
  const w = createWorld({seed:"merchant-row", w:24, h:24});
  w.terrain.fill(TERRAIN.GRASS);
  w.road.fill(0);
  for (let x = 2; x <= 21; x++) w.road[at(x,10)] = ROAD.ROAD;
  return w;
}
const store = at(4,9), mill = at(18,9), home = at(12,11);
const w = street();
w.zone[store] = ZONE.C;
w.zone[mill] = ZONE.I;
w.zone[home] = ZONE.R;
w.tier[mill] = w.tier[home] = 3;
w.staff[mill] = w.occupants[home] = 10;
w.klass[home] = CLASS.MODEST;
w.citizens.push({home,job:mill});
let gate = true;
const crossing = at(9,10);
w.rail[crossing] = 1;
const life = createStreetLife(w, i => gate && i === crossing);
function count(n) {
  life.refresh();
  assert.equal(life.list().length, n);
}
count(0); // roads, staff, occupied modest housing, empty commercial zoning
w.tier[store] = 1;
w.staff[store] = 2;
w.maxTier[store] = 1;
count(0);
w.maxTier[store] = 3;
count(0); // a corner shop on a high-density lot
w.tier[store] = 2;
w.staff[store] = 0;
count(0);
w.staff[store] = 2;
count(1);
const truck = life.list()[0];
assert.equal(truck.model, "lorry");
assert.equal(truck.run.origin, store);
assert.equal(truck.run.destination, mill);
assert.equal(truck.run.purpose, "Stock pickup");
assert.equal(truck.loaded, false);
for (let i=0;i<460;i++) {
  life.update(.05);
  if (!(i%30)) life.refresh();
  assert.equal(life.list()[0], truck);
  assert(truck.road.i < crossing);
  life.signals(() => assert.fail("freight honked at a closed crossing"));
}
assert(truck.wait > 15);
gate = false;
let loaded = false, delivered = false;
for (let k=0;k<700;k++) {
  const old = truck.loaded;
  life.update(.05);
  if (old === truck.loaded) continue;
  assert(truck.hold > 0);
  assert.equal(truck.road.i, truck.loaded ? at(18,10) : at(4,10));
  loaded ||= truck.loaded;
  delivered ||= loaded && !truck.loaded;
}
assert(delivered, "cargo never made it back to the store");
w.klass[home] = CLASS.AFFLUENT;
count(1); // affluence alone cannot put a private car on the road
driveway(w,at(12,9));
drivers(w);
count(1); // No arrival space yet.
visitorStrip(w,at(17,11));
count(2);
const car = life.list().find(c => c.run.origin === home);
assert.equal(car.model, "saloon");
assert.equal(car.run.purpose, "Work");
assert.equal(car.run.destination, mill);
assert.equal(life.tripsAt(at(15,10)).length, 2); // each round trip counted once
const before = JSON.stringify(w);
const visit = new Set();
for (let k=0;k<750;k++) {
  life.update(.05);
  if (car.hold > 0) visit.add(car.road.i);
  if (!(k%30)) life.refresh();
}
assert.deepEqual(visit, new Set([at(18,10),at(12,10)]));
assert.equal(JSON.stringify(w),before,"traffic wrote to simulation or save data");

w.citizens[0].job=-1;
count(1); // The shop is closer on foot than from the mill's strip.
assert.equal(life.tripsAt(home).length,0);
w.citizens[0].job=mill;
w.occupants[home] = 0;
count(1);
w.flooded[at(7,10)] = 2;
count(0); // no jumping the gap, even to a valid destination on another street
w.flooded[at(7,10)] = 0;
w.burning[mill] = 1;
count(0);
w.burning[mill] = 0;
count(1);
w.tier[store] = 1;
count(0);
w.occupants[home] = 1;
count(1);
w.klass[home] = CLASS.POVERTY;
count(1); // An income change alone cannot displace the nearest driver.
w.civic[at(12,9)]=w.civicSize[at(12,9)]=0;
count(0);

// Big blocks get just one vehicle. A dry shop can sell to a local family
// without a factory. It sends the crates out and returns empty.
w.tier[store] = 3;
const a = at(4,8);
w.big[store] = PART | 4;
w.big[a] = 2;
w.big[a+1] = PART | 1;
w.big[store+1] = PART | 5;
for (const i of [a,a+1,store+1]) {
  w.zone[i] = ZONE.C;
  w.staff[i] = w.tier[i] = 3;
}
w.staff[mill] = 0;
count(1);
const delivery = life.list()[0];
assert.equal(delivery.run.origin, a);
assert.equal(delivery.run.destination, home);
assert.equal(delivery.run.purpose, "Delivery");
assert(delivery.loaded);
for (let k=0;k<250 && delivery.loaded;k++) life.update(.05);
assert(!delivery.loaded && delivery.road.i === at(12,10));
w.rubble[store+1] = 1;
count(0);
w.rubble[store+1] = 0;
w.occupants[home] = 0;
count(0);
w.road[at(22,10)] = w.road[at(23,10)] = ROAD.ROAD;
count(1);
assert.equal(life.tripsAt(a)[0].purpose, "Imports");
const importing = life.list()[0];
life.update(1);
w.staff[mill] = 2;
count(1);
assert.equal(life.list()[0], importing, "a new supplier cut off an active delivery");
for (let k=0;k<900 && life.tripsAt(a)[0]?.purpose !== "Stock pickup";k++) life.update(.05);
assert.equal(importing.road.i, importing.run.gate);
assert.equal(life.tripsAt(a)[0].destination, mill, "did not switch to the new local supplier");
w.staff[mill] = 0;
w.road[at(21,10)] = ROAD.NONE;
count(0);

// More orders than there is space on the street. A route may give up
// its slot only after making the actual return journey.
const row = street();
for (const x of [3,7,11,15,19]) {
  const source = at(x,9);
  row.zone[source] = ZONE.C;
  row.staff[source] = row.tier[source] = 3;
  row.zone[source+48] = ZONE.R;
  row.occupants[source+48] = row.tier[source+48] = 2;
}
const runs = createStreetLife(row), served = new Set();
for (let k=0;k<2400;k++) {
  const last = [...runs.list()];
  runs.update(.05);
  assert(runs.list().length <= 3);
  for (const c of last) if (!runs.list().includes(c)) {
    assert.equal(c.road.i, c.run.gate);
    assert(c.trip >= c.run.route.length);
    served.add(c.run.origin);
  }
}
assert.equal(served.size, 5, "a row of shops monopolised the street");
console.log("Motor trips passed. Demand, real jobs, trains, return journeys, cargo transfer, closures, blocks and fair rotation.");
