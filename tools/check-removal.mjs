// NOTHING KEEPS AN ANIMAL WHO IS GONE (the dangling-id law).
//
// `removeCitizen` is the one way out of the city, and every live structure
// that holds an id must be cleared there. The street's books arrived later
// and were cleared only by a street death: an animal that moved away, died in
// bed or went to market stayed in the ambulance's care, on its run sheet, in
// the crossing ledgers and in `byId` until the next month rebuilt them, and a
// save taken in between carried the ghost.
import assert from "node:assert/strict";
import { sample } from "./crossing-town.mjs";
import { createWorld, TERRAIN, ZONE, rebuildTreeCover, absent, capacityOf } from "../js/sim/world.js";
import { apply, roadL } from "../js/sim/ops.js";
import { tick } from "../js/sim/tick.js";
import { rebuildDerived, save, load, stateHash } from "../js/sim/save.js";
import { crossingPlan } from "../js/sim/crossings.js";
import { aidReport } from "../js/sim/aid.js";
import { computeFields } from "../js/sim/fields.js";
import { createHousehold, placeHousehold, removeHousehold, compact } from "../js/sim/citizens.js";
import { hallStock } from "../js/sim/meat.js";
import { KNOBS } from "../js/sim/rules.js";

// The ambulance fixture: a crash this month, a hospital in range, one call.
function dispatch() {
  const { w } = sample(28);
  const built = apply(w, { kind: "hospital", tx: 21, ty: 26 });
  assert.ok(built.ok, built.reason);
  rebuildDerived(w);
  const [crash] = crossingPlan(w).crashes;
  tick(w);
  const [call] = w.aid.calls;
  assert.equal(call.id, crash.id);
  assert.equal(call.phase, "outbound");
  assert.ok(w.patients.has(call.id) && absent(w, w.byId.get(call.id)), "the victim is in care");
  return { w, call, id: call.id };
}
// The whole household goes, as it does when a family moves away.
function moveAway(w, id) {
  const hh = w.hhById.get(w.byId.get(id).household);
  removeHousehold(w, hh, "left");
  compact(w);
  assert.ok(!w.byId.has(id) && !w.citizens.some((c) => c.id === id), "the patient has left the city");
}
function sameCity(w, copy, what) {
  assert.equal(stateHash(copy), stateHash(w), what);
  assert.deepEqual(copy.patients, w.patients, `${what}: the loader derives the same patients`);
}

// 1. THE FAMILY LEAVES WHILE THE AMBULANCE IS STILL ON ITS WAY.
{
  const { w, call, id } = dispatch();
  w.safety.waits[id] = 2.5;          // held at a kerb earlier this month
  w.safety.rests = { [id]: { id } }; // and on a bench (only the key is read here)
  // A BYSTANDER holds the same four records, and keeps every one of them:
  // the scrub takes this animal's, not everyone's.
  const other = w.citizens.find((c) => !c.dead && c.household !== w.byId.get(id).household);
  const second = { ...call, id: other.id };
  w.aid.calls.push(second);
  w.patients.add(other.id);
  w.safety.waits[other.id] = 1.25;
  w.safety.rests[other.id] = { id: other.id };
  moveAway(w, id);
  assert.ok(!w.patients.has(id), "nobody is in care who is not here");
  assert.ok(!w.aid.calls.includes(call), "an outbound call for someone gone has nobody to reach");
  assert.ok(!(id in w.safety.waits), "the crossing-wait ledger lets go");
  assert.ok(!(id in w.safety.rests), "and the bench-rest ledger with it (a rest must have a wait)");
  assert.deepEqual(w.aid.calls, [second], "the ambulance on its way to someone else keeps going");
  assert.ok(w.patients.has(other.id), "the other patient is still in care");
  assert.equal(w.safety.waits[other.id], 1.25, "the other walker's wait stands");
  assert.deepEqual(Object.keys(w.safety.rests), [String(other.id)], "and so does their rest");
  // The bystander's records were laid by hand; take them back before the save.
  w.aid.calls = [];
  w.patients.delete(other.id);
  delete w.safety.waits[other.id];
  delete w.safety.rests;
  const copy = load(save(w));
  sameCity(w, copy, "after the family left");
  for (let m = 1; m <= 3; m++) {
    tick(w);
    tick(copy);
    sameCity(w, copy, `month +${m} after the family left`);
    assert.ok(!w.patients.has(id));
  }
}

// Old saves retained the outbound call even after the household left.
// Import it as a cancelled trip, keeping dispatch history and the input intact.
{
  const { w, id } = dispatch();
  const active = JSON.parse(save(w)).aid;
  moveAway(w, id);
  const legacy = JSON.parse(save(w));
  legacy.aid = active;
  const restored = load(JSON.stringify(legacy));
  assert.equal(restored.aid.dispatched, active.dispatched);
  assert.ok(!restored.patients.has(id));
  assert.deepEqual(aidReport(restored).calls, [], "no trip to a missing resident on the dispatch board");
  assert.deepEqual(JSON.parse(save(restored)).aid.calls, [], "saving while paused does not perpetuate the call");
  sameCity(w, restored, "the repaired older save matches a departure today");
}

// 2. THE FAMILY LEAVES WHILE THE CREW IS DRIVING THE PATIENT IN.
{
  const { w, call, id } = dispatch();
  for (let n = 0; n < 6 && call.phase !== "return"; n++) tick(w);
  assert.equal(call.phase, "return");
  assert.ok(call.winner === "ambulance" && call.fatal === false && w.patients.has(id), "saved, and riding to hospital");
  moveAway(w, id);
  assert.ok(!w.patients.has(id), "nobody is in care who is not here");
  assert.ok(w.aid.calls.includes(call), "the crew is still on the road: the call stays until it is home");
  const copy = load(save(w));
  sameCity(w, copy, "a call driving home from someone gone");
  let months = 0;
  while (w.aid.calls.length && months < 12) {
    tick(w);
    tick(copy);
    months++;
    assert.ok(!w.patients.has(id), "the drive home does not put a ghost back into care");
    sameCity(w, copy, `month +${months} of the drive home`);
  }
  assert.ok(months >= 1 && !w.aid.calls.length, "the crew gets home and the call closes");
}

// 3. A PENNED ANIMAL GOES TO MARKET AT THE START OF THE MONTH.
// The census runs after it, and used to count the animal: the list was only
// compacted before the census in a month with a street death.
{
  const at = (x, y) => x + y * 64, site = at(12, 10), home = at(3, 20);
  const w = createWorld({ seed: "Grand Market" });
  w.terrain.fill(TERRAIN.GRASS);
  w.rail.fill(0);
  w.road.fill(0);
  w.outside = -1;
  w.cash = 95000;
  rebuildTreeCover(w);
  computeFields(w);
  for (const op of [{ kind: "road", tiles: roadL(w, 2, 19, 56, 19) }, { kind: "largeMarket", tx: 12, ty: 10 }]) assert.ok(apply(w, op).ok, op.kind);
  w.zone[home] = ZONE.R;
  w.tier[home] = 1;
  const hh = createHousehold(w, "pig", 2);
  placeHousehold(w, hh, home);
  const [penned, parent] = hh.members.map((id) => w.byId.get(id));
  Object.assign(penned, { born: w.tick - 192, held: w.tick, heldAt: site, pen: true, penSince: 0 });
  rebuildDerived(w);
  const living = w.citizens.length, stock = hallStock(w, site);
  tick(w);
  assert.equal(hallStock(w, site), stock + KNOBS.PEN_YIELD, "the pen sent it to market this month");
  assert.ok(w.events.log.some((e) => e.id === "pen" && e.links.includes(penned.id)));
  assert.equal(w.last.census.P, living - 1, "this month's census does not count an animal already at market");
  assert.equal(w.last.census.penned, 0);
  assert.ok(!w.byId.has(penned.id), "and byId does not hold its dead record");
  assert.equal(w.byId.size, w.citizens.length);
  assert.ok(w.byId.get(parent.id) === parent, "its family is still here");
}
// 4. A BULLDOZER FINDS A FAMILY NOWHERE TO GO.
// clearLot removes it, between months. The dead records used to stay on the
// list until the month turned: any op that recounts the panel ran a census
// over them, and the next month's census counted them unless a street death
// happened to compact the list, which a reloaded city (saved without them)
// did not - two cities from one save.
// Twice: a full house of families of three, and ONE ANIMAL living alone. The
// second is the smallest removal there is - a compact that waited for two
// removed records would pass the first case and leave this one on the list.
for (const alone of [false, true]) {
  const at = (x, y) => x + y * 64, homes = [at(10, 20), at(12, 20)];
  const w = createWorld({ seed: "Nowhere to go" });
  w.terrain.fill(TERRAIN.GRASS);
  w.rail.fill(0);
  w.road.fill(0);
  w.outside = -1;
  w.cash = 50000;
  rebuildTreeCover(w);
  computeFields(w);
  assert.ok(apply(w, { kind: "toggle", key: "noDisasters", value: true }).ok);
  assert.ok(apply(w, { kind: "road", tiles: roadL(w, 2, 19, 30, 19) }).ok);
  for (const home of homes) {
    w.zone[home] = ZONE.R;
    w.tier[home] = 1;
    if (alone && home === homes[0]) { placeHousehold(w, createHousehold(w, "rabbit", 1), home); continue; }
    while (w.occupants[home] + 3 <= capacityOf(w, home)) placeHousehold(w, createHousehold(w, "rabbit", 3), home);
    while (alone && w.occupants[home] < capacityOf(w, home)) placeHousehold(w, createHousehold(w, "rabbit", 1), home);
  }
  rebuildDerived(w);
  const before = w.citizens.length, turnedOut = w.occupants[homes[0]];
  if (alone) assert.ok(turnedOut === 1 && w.occupants[homes[1]] === capacityOf(w, homes[1]), "one animal alone, and the other home full to the last bed");
  else assert.ok(turnedOut >= 3 && capacityOf(w, homes[1]) - w.occupants[homes[1]] < 3, "two full homes: nobody has room for a family of three");
  const result = apply(w, { kind: "bulldoze", x0: 10, y0: 20, x1: 10, y1: 20 });
  assert.ok(result.ok && result.evicts);
  assert.equal(w.citizens.filter((c) => !c.dead).length, before - turnedOut, "the family had nowhere to go and left");
  assert.ok(w.citizens.every((c) => !c.dead), "the op leaves no dead record on the list");
  assert.equal(w.citizens.length, before - turnedOut);
  assert.ok(w.households.every((h) => !h.gone), "nor a household that is gone");
  assert.ok(apply(w, { kind: "rate", zone: "R", value: w.rates.R }).ok); // any op that recounts the panel
  assert.equal(w.last.census.P, before - turnedOut, "the panel counts the living");
  assert.equal(w.byId.size, w.citizens.length, "and byId holds nobody who is gone");
  const copy = load(save(w));
  assert.equal(stateHash(copy), stateHash(w));
  for (let m = 1; m <= 3; m++) {
    tick(w);
    tick(copy);
    assert.equal(stateHash(copy), stateHash(w), `month +${m} after the bulldozer`);
    assert.equal(w.now.census.P, copy.now.census.P);
  }
}
console.log("Removal passed. A patient who leaves, on either leg of the call, a penned animal sent to market and a family the bulldozer could not rehouse are gone from every record at once; a bystander's records stand.");
