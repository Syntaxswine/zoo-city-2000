// A SAVE BETWEEN MONTHS IS STILL THE SAME CITY.
//
// The reload law (SPEC 15) is checked everywhere at tick boundaries, with the
// city untouched since the month turned. A player does not save there. The
// autosave fires when the tab is hidden, so a save lands in the month of an
// edit; and a loaded city is edited before its first month turns. Two things
// a save does not carry made those two moments differ:
//
//   the STALE flag. An op that cuts a worker off leaves the job for the next
//   tick to take away (citizens.replanStale). The loader planned commutes by
//   hand, flagged nobody, and the worker kept a job with no way to it.
//
//   the FIELDS and the STREET TRADE. Land value, pollution and where the
//   street's meat sellers stand are computed at the start of a tick. A running
//   city holds last month's; a loaded one holds fresh ones. A bulldozed family
//   chose its next home from whichever it had.
//
//   the PANEL. `world.last` is what the strip and the cards show. A load
//   rebuilds it from the end of the saved month; a running city's is what its
//   last month counted. A rule inside the tick that reads it decides twice.
//
// One scripted town: three edits, each compared against its own reload, and a
// year in which the panel is scribbled on before every month. Then one street
// with affluent addresses, because the scripted town has none.
import assert from "node:assert/strict";
import { createWorld, ZONE, ROAD, anchorOf } from "../js/sim/world.js";
import { KNOBS } from "../js/sim/rules.js";
import { tick } from "../js/sim/tick.js";
import { apply, undo } from "../js/sim/ops.js";
import { motorGrid, motorTrips } from "../js/motor-trips.js";
import { save, load, stateHash, rebuildDerived } from "../js/sim/save.js";
import { tileOf, computeFields } from "../js/sim/fields.js";
import { bestHome, householdSpecies, createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { CLASS } from "../js/sim/wealth.js";
import { foodSupport } from "../js/sim/governance.js";
import { USE } from "../js/sim/use.js";
import { createMayor } from "./mayor.mjs";

// Month 65 still presents at least five conflicting choices from each stale layer.
const MONTHS = 36, LATER = 65;
const town = createWorld({ seed: "stale-flag" });
const mayor = createMayor(town, {});
let base = "", before = "";
for (let t = 0; t < LATER; t++) {
  if (t === MONTHS) base = save(town);      // the town the first two edits are made in
  if (t === LATER - 1) before = save(town); // one month short: ticking a copy of it makes a RUNNING city
  mayor.month(t);
  tick(town);
}
assert.ok(JSON.parse(base).citizens.length > 300 && town.citizens.length > 700, "the scripted town grew");

const at = (w, i) => ({ x0: i % w.w, y0: (i / w.w) | 0, x1: i % w.w, y1: (i / w.w) | 0 });
const where = (w, i) => `(${i % w.w},${(i / w.w) | 0})`;
const ids = (list) => list.map((c) => c.id).sort((a, b) => a - b);
const stranded = (w) => w.citizens.filter((c) => !c.dead && c.home >= 0 && c.job >= 0 && !c.path);
const flagged = (w) => w.citizens.filter((c) => !c.dead && c.stale);
function sameCityFor(live, twin, months, what) {
  assert.equal(stateHash(twin), stateHash(live), `${what}: the save itself round-trips`);
  for (let m = 1; m <= months; m++) {
    tick(live);
    tick(twin);
    assert.equal(stateHash(twin), stateHash(live), `${what}: the reloaded city parted from the straight run at month +${m}`);
  }
}

// 1. A ROAD GOES, AND THE TAB IS HIDDEN.
{
  const probe = load(base), used = new Set();
  for (const c of probe.citizens) if (c.path) for (const p of c.path) if (probe.road[tileOf(p)]) used.add(tileOf(p));
  let op = null;
  for (const t of [...used].sort((a, b) => a - b)) {
    const trial = load(base), cut = { kind: "bulldoze", ...at(trial, t) };
    if (!apply(trial, cut).ok) continue;
    const n = stranded(trial).length;
    if (n >= 5 && n <= 40) { op = cut; break; }
  }
  assert.ok(op, "some road tile's loss strands a handful of workers");
  const live = load(base);
  assert.ok(apply(live, op).ok);
  const cut = ids(stranded(live));
  assert.ok(cut.length >= 5, "the bulldozer cut workers off");
  assert.deepEqual(ids(flagged(live)), cut, "the op holds their jobs and flags them for the tick");
  assert.ok(cut.every((id) => live.byId.get(id).job >= 0), "an op never takes a job (an undo could not give it back)");
  const twin = load(save(live));
  assert.deepEqual(ids(stranded(twin)), cut, "the loaded city finds the same workers cut off");
  assert.deepEqual(ids(flagged(twin)), cut, "and flags them, as the running city does");
  sameCityFor(live, twin, 3, `road bulldozed at ${where(live, op.y0 * live.w + op.x0)}`);
  for (const w of [live, twin]) {
    assert.ok(cut.every((id) => { const c = w.byId.get(id); return !c || c.job < 0 || c.path; }), "nobody holds a job they cannot reach");
    assert.equal(stranded(w).length, 0);
  }
  console.log(`same-month reload: a road bulldoze strands ${cut.length} workers; the reloaded city releases the same ${cut.length}`);
}

// 2. THE PLAYER DRAWS A LINE, AND THE TAB IS HIDDEN.
{
  const live = load(base), crews = new Map();
  for (const c of live.citizens) if (c.job >= 0 && c.path) crews.set(c.job, [...(crews.get(c.job) || []), c]);
  const [job, crew] = [...crews].filter(([i, cs]) => live.zone[i] !== ZONE.NONE && cs.every((c) => c.species !== "tortoise"))
    .sort((a, b) => b[1].length - a[1].length || a[0] - b[0])[0];
  assert.ok(crew.length >= 5, "a workplace with a crew and no tortoise on it");
  const staff = ids(crew), on = (w) => staff.filter((id) => w.byId.get(id)?.job === job).length;
  assert.ok(apply(live, { kind: "use", use: USE.TORTOISE, ...at(live, job) }).ok);
  assert.equal(on(live), staff.length, "the op holds the crew");
  assert.deepEqual(ids(flagged(live)).filter((id) => staff.includes(id)), staff, "and flags every one of them");
  const twin = load(save(live));
  assert.deepEqual(ids(flagged(twin)), ids(flagged(live)), "the loaded city reads the line the same way");
  assert.ok(staff.every((id) => !twin.byId.get(id).path), "no commute is planned through a line that bars the worker");
  sameCityFor(live, twin, 3, `tortoises-only line at ${where(live, job)}`);
  assert.equal(on(live), 0, "the line is enforced");
  assert.equal(on(twin), 0, "and still enforced after a reload");
  console.log(`same-month reload: a tortoises-only line releases a crew of ${staff.length}, with or without a reload`);
}

// 3. A CITY IS LOADED, AND A HOME IS BULLDOZED BEFORE THE MONTH TURNS.
{
  const running = () => { const w = load(before); tick(w); return w; }; // holds what its last month OPENED with
  const first = running(), loaded = load(save(first));
  assert.equal(stateHash(first), stateHash(town), "a ticked copy is the straight run");
  // What a running city would hold had the op refreshed its fields and left the street trade as it stood.
  const oldStreet = running();
  computeFields(oldStreet);
  const differs = (x, y, keys) => { let n = 0; for (let i = 0; i < x.lv.length; i++) if (keys.some((k) => x[k][i] !== y[k][i])) n++; return n; };
  assert.ok(differs(first, loaded, ["lv", "pol"]) > 50, "a running city and its reload hold different fields between months");
  assert.ok(first.street.sellers.length >= 3 && differs(oldStreet, loaded, ["streetDread"]) > 20, "and the street's sellers have moved on");
  // The homes whose families the game's own chooser (bestHome, as clearLot
  // calls it) would send to a different lot from each set: the cases that
  // used to part. A screen only - the bulldozer below is what is judged.
  const homes = [...new Set(first.households.filter((h) => !h.gone && h.home >= 0).map((h) => h.home))].sort((x, y) => x - y);
  const choices = (w, home) => w.households.filter((h) => h.home === home && !h.gone).map((h) => bestHome(w, householdSpecies(w, h), h.members.length, false));
  const splitBy = (stale) => homes.filter((home) => { const old = choices(stale, home), now = choices(loaded, home); return old.some((d, k) => d !== now[k] && d !== home && now[k] !== home); });
  const byStreet = splitBy(oldStreet), byFields = splitBy(first).filter((home) => !byStreet.includes(home));
  assert.ok(byStreet.length >= 5, "several families would choose differently from last month's street alone");
  assert.ok(byFields.length >= 5, "and several more from last month's fields");
  const one = (home) => at(first, home);
  const cases = [
    ...byStreet.slice(0, 5).map((home) => ["a home that hangs on the street trade", one(home)]),
    ...byFields.slice(0, 5).map((home) => ["a home that hangs on the fields", one(home)]),
  ];
  // A BLOCK: many households under one roof, all on its anchor tile. Press a tile that is not the anchor.
  const blocks = [];
  for (let i = 0; i < first.big.length; i++) if (first.big[i] && first.zone[i] === ZONE.R && anchorOf(first, i) !== i && first.occupants[anchorOf(first, i)] >= 20) blocks.push(i);
  assert.ok(blocks.length, "the town has grown a residential block with twenty or more residents");
  cases.push(["a block, by a tile that is not its anchor", one(blocks[0])]);
  // A DRAG: the bulldozer crosses a street tile first and the house beside it second.
  const beside = [...byStreet, ...byFields].map((home) => [home, [home - 1, home - first.w].find((t) => first.road[t])]).filter(([, t]) => t !== undefined).slice(0, 2);
  assert.equal(beside.length, 2, "two such homes stand east or south of a street tile");
  for (const [home, street] of beside) cases.push(["a drag over a street tile and then a home", { x0: street % first.w, y0: (street / first.w) | 0, x1: home % first.w, y1: (home / first.w) | 0 }]);
  cases.forEach(([what, rect], k) => {
    const live = k === 0 ? first : running(), twin = load(save(live));
    const op = { kind: "bulldoze", ...rect };
    const a = apply(live, op), b = apply(twin, op);
    assert.ok(a.ok && b.ok && a.evicts && a.cost === b.cost, what);
    assert.ok(live.citizens.every((c) => !c.dead), "an op leaves no dead record on the list");
    assert.equal(stateHash(twin), stateHash(live), `${what}: the families bulldozed out of (${rect.x1},${rect.y1}) went to two sets of addresses`);
    if (k === 0 || k >= 10) sameCityFor(live, twin, 2, what); // the first home, the block and the drags run on
  });
  console.log(`same-month reload: ${cases.length} evictions in a running city and in its reload (${Math.min(5, byStreet.length)} on the street trade, ${Math.min(5, byFields.length)} on the fields, a block, ${beside.length} drags); every family chose the same address`);
}

// 4. THE TICK ASKS THIS MONTH.
// Everything a save does not carry is either recomputed by the tick before
// anything reads it, or it is a second answer waiting to happen: a running
// city holds what its last month left there, a loaded city what the loader
// built. Two readers were found that way. The county's forced rate in
// receivership read the PANEL (`world.last.demand.n`): 11 against 10 in the
// month a town crossed 1,600 residents. And the street crossings read last
// month's CLASS layer (who owns a parking space, so who drives).
// So scribble over all of it before every month - the panel, the class, the
// fields, the street - and the month must come out the same.
// A SCRIBBLE MUST CHANGE WHAT IT WRITES OVER. Five of the fourteen field
// layers used to be "scribbled" with the value they already held on every
// tile of the scripted town (no fire or police cover, no knowledge, culture
// or civic reach there), and a boolean of the panel passed through untouched:
// the check said fourteen and covered nine (review 2027-01-01). So every
// layer is asserted to change on at least one tile, every month, and the
// panel's booleans are flipped.
const scribble = (v) => typeof v === "number" && Number.isFinite(v) ? v * 3 + 7
  : typeof v === "boolean" ? !v
  : Array.isArray(v) ? v.map(scribble)
  : v && Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, scribble(x)]))
  : v;
const flips = (v) => typeof v === "boolean" ? 1 : v && typeof v === "object" ? Object.values(v).reduce((n, x) => n + flips(x), 0) : 0;
function scribbleOver(w, layers) {
  const n = w.last.demand.n;
  w.last = scribble(w.last);
  assert.notEqual(w.last.demand.n, n, "the panel really was scribbled on");
  for (const [layer, value] of Object.entries(layers)) {
    assert.ok(w[layer].some((v) => v !== value), `the ${layer} layer really was scribbled on`);
    w[layer].fill(value);
  }
  w.street = { unserved: 0, prohibited: false, sellers: [], pitches: [], near: null };
}
{
  const LAYERS = { klass: 2, majority: 5, carnAt: 40, lv: 0, pol: 100, crime: 100, dread: 100, streetDread: 100, traffic: 50, fireCov: 9, policeCov: 9, camCov: 200, knowledge: 9, culture: 9, civicReach: 9 };
  // Driveways first, so that a home's class decides who drives: without one
  // nobody owns a car, and the crossings never ask.
  const lot = load(base);
  let drives = 0;
  for (let i = 0; i < lot.zone.length && drives < 40; i++) {
    if (lot.zone[i] || lot.road[i] || lot.civic[i] || lot.rail[i] || ![i - 1, i + 1, i - lot.w, i + lot.w].some((t) => lot.road[t])) continue;
    if (apply(lot, { kind: "parkingSpot", tx: i % lot.w, ty: (i / lot.w) | 0 }).ok) drives++;
  }
  assert.equal(drives, 40, "forty driveways along the streets");
  const streets = save(lot), plain = load(streets), scribbled = load(streets);
  plain.cash = scribbled.cash = KNOBS.RECEIVERSHIP - 30000; // the county takes the books, and keeps them all year
  assert.ok(flips(plain.last) > 0, "the panel holds booleans to flip");
  let forced = 0;
  for (let m = 1; m <= 12; m++) {
    const saved = m === 1 ? save(scribbled) : "";
    scribbleOver(scribbled, LAYERS);
    if (m === 1) assert.equal(save(scribbled), saved, "and nothing a save carries was touched");
    tick(plain);
    tick(scribbled);
    assert.equal(stateHash(scribbled), stateHash(plain), `month +${m}: a rule inside the tick read something the save does not carry`);
    if (plain.flags.receivership && plain.rates.R === Math.min(20, Math.ceil(plain.now.demand.n + 2))) forced++;
  }
  assert.ok(forced >= 10, "the county forced the rate from this month's demand, all year");
  console.log(`same-month reload: ${forced} months in receivership with the panel, the class layer, ${Object.keys(LAYERS).length - 1} fields and the street scribbled on; every month came out the same`);
}

// 5. A STREET WITH AFFLUENT ADDRESSES.
// The scripted town above holds no affluent home. Run the metered street
// with a driveway per working household, then with a single shared one.
//
// The third family is also what Food assistance is for. It counts the POOR,
// by the class layer; the count is made inside the fields pass, before the
// class is derived. On load the layer was empty, every resident counted as
// poor, and a loaded city showed food for everyone until its first edit or
// month (the same on the commit before this branch). Here two of the three
// homes are not poor, so the count decides: a loaded city must count the poor
// by its own class, and a scribbled class must not reach a running one's.
function meterRow(shared = false) {
  const at = (x, y) => x + 64 * y;
  const w = createWorld({ seed: "Meter Row" });
  w.terrain.fill(0); w.road.fill(0); w.rail.fill(0);
  for (let x = 3; x < 43; x++) w.road[at(x, 12)] = ROAD.ROAD;
  rebuildDerived(w);
  assert.ok(apply(w, { kind: "cheat", amount: 100000 }).ok);
  for (const [kind, tx, ty] of [["gallery", 13, 10], ["amphitheater", 4, 13], ["library", 14, 13], ["university", 20, 13], ["largePark", 16, 6], ["police", 9, 13], ["fire", 16, 13], ["governor", 28, 13],
    ["oil", 4, 5], ["pump", 25, 8], ["parkingSpot", 10, 11], ["parkingStrip", 17, 11]]) assert.ok(apply(w, { kind, tx, ty }).ok, kind);
  if (!shared) assert.ok(apply(w, {kind:"parkingSpot", tx:11, ty:11}).ok);
  const homes = shared ? [at(9, 10), at(11, 10), at(40, 11)] : [at(11, 10), at(12, 10), at(40, 11)];
  homes.forEach((home, k) => {
    w.zone[home] = ZONE.R; w.tier[home] = 1;
    const family = createHousehold(w, "fox", 2);
    placeHousehold(w, family, home);
    if (k === 2) return; // the family down the road has no work
    const job = at(16 + 4 * k, 11);
    w.zone[job] = ZONE.C; w.tier[job] = 1;
    for (const id of family.members) w.byId.get(id).job = job;
  });
  rebuildDerived(w);
  for (const key of ["parkingMeters", "foodAid"]) assert.ok(apply(w, { kind: "governance", key, value: true }).ok, key);
  assert.ok(apply(w, { kind: "toggle", key: "noDisasters", value: true }).ok);
  return { w, homes };
}
const fed = (x) => x.infrastructure.food - x.infrastructure.farmFood;
{
  const { w, homes } = meterRow();
  assert.deepEqual(homes.map((i) => w.klass[i]), [CLASS.AFFLUENT, CLASS.AFFLUENT, 0], "two affluent addresses and one in poverty");
  const living = (x) => x.citizens.filter((c) => !c.dead).length;
  assert.equal(fed(w), 2, "Food assistance feeds the two who are poor");
  assert.ok(fed(w) < living(w), "and not everyone: the class decides the count");
  // every layer here holds something other than the value written over it
  const LAYERS = { klass: 0, majority: 5, carnAt: 40, lv: 0, pol: 100, crime: 100, dread: 100, streetDread: 100, traffic: 50, fireCov: 0, policeCov: 0, camCov: 200, knowledge: 0, culture: 0, civicReach: 0 };
  const text = save(w), plain = load(text), scribbled = load(text);
  assert.equal(fed(plain), fed(w), "a loaded city shows the food the running one shows");
  for (let m = 1; m <= 12; m++) {
    scribbleOver(scribbled, LAYERS);
    if (m === 1) assert.equal(save(scribbled), text, "nothing a save carries was touched");
    tick(plain);
    tick(scribbled);
    assert.equal(stateHash(scribbled), stateHash(plain), `the affluent street, month +${m}: a rule inside the tick read something the save does not carry`);
    assert.equal(fed(scribbled), fed(plain), `month +${m}: the food count read a class layer the save does not carry`);
    // A running city's figure is as of its count inside the month (a cub born
    // later in the month shows after the next edit or month); a loaded one
    // counts at the boundary. What both must do is count the POOR.
    const copy = load(save(plain));
    assert.equal(fed(copy), foodSupport(copy), `month +${m}: a loaded city counts the poor by its own class`);
    assert.ok(fed(copy) < living(copy), `month +${m}: and not every resident, as an empty class layer would`);
  }
  const meters = plain.ledger.parkingMeters || 0;
  assert.ok(meters > 0, "the affluent homes drove to the metered strip");
  assert.ok(fed(plain) < living(plain), "and to the end the class decided who was fed");
  console.log(`same-month reload: an affluent street, ${meters} meter receipts and food for ${fed(plain)} of ${living(plain)} on aid; scribbled, loaded and running agree for a year`);
}

// 6. THE ONLY DRIVEWAY IS EQUALLY FAR FROM BOTH HOMES. The park gives
// the second address priority. With the park gone the first one drives.
// Only that driver reaches the meter this month.
{
  const { w, homes } = meterRow(true);
  const oldClass = w.klass.slice();
  const removePark = { kind:"bulldoze", x0:16, y0:6, x1:16, y1:6 };
  function checkStreet(city, owner, poor) {
    const { exits, step } = motorGrid(city);
    assert.deepEqual([...motorTrips(city, exits, step).homes.keys()], [owner], "driveway owner while paused");
    assert.equal(fed(city), poor, "aid matches the homes while paused");
    assert.equal(city.last.census.byClass[0], poor, "the Census agrees with food aid");
  }
  checkStreet(w, homes[1], 4);
  assert.ok(apply(w, removePark).ok);
  checkStreet(w, homes[0], 6);
  assert.ok(undo(w).ok);
  checkStreet(w, homes[1], 4);
  assert.ok(apply(w, removePark).ok);
  const copy = load(save(w));
  checkStreet(copy, homes[0], 6);
  // Independently test the ordering inside tick even when the edit itself
  // already updated the class. The saved city does not contain this layer.
  const stale = load(save(w));
  stale.klass.set(oldClass);
  tick(w);
  tick(copy);
  tick(stale);
  assert.equal(w.ledger.parkingMeters, KNOBS.PARKING_FEE);
  assert.equal(stale.ledger.parkingMeters, w.ledger.parkingMeters, "crossings used this month's class");
  assert.equal(stateHash(stale), stateHash(w));
  sameCityFor(w, copy, 11, "park removed beside a shared driveway");
}
console.log("Same-month reload passed. Road cuts, use lines, evictions, food aid and a contested driveway agree after reloading.");
