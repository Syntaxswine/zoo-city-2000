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
// One scripted town, three edits, each compared against its own reload.
import assert from "node:assert/strict";
import { createWorld, ZONE } from "../js/sim/world.js";
import { tick } from "../js/sim/tick.js";
import { apply } from "../js/sim/ops.js";
import { save, load, stateHash } from "../js/sim/save.js";
import { tileOf, computeFields } from "../js/sim/fields.js";
import { homeScore } from "../js/sim/citizens.js";
import { USE } from "../js/sim/use.js";
import { createMayor } from "./mayor.mjs";

const MONTHS = 36, LATER = 48;
const town = createWorld({ seed: "stale-flag" });
const mayor = createMayor(town, {});
let base = "", before = "";
for (let t = 0; t < LATER; t++) {
  if (t === MONTHS) base = save(town);      // the town the first two edits are made in
  if (t === LATER - 1) before = save(town); // one month short: ticking a copy of it makes a RUNNING city
  mayor.month(t);
  tick(town);
}
assert.ok(JSON.parse(base).citizens.length > 300 && town.citizens.length > 500, "the scripted town grew");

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
  // The families that would pick a different lot from each come first: the cases that used to part.
  const lots = [], homes = [];
  for (let i = 0; i < first.zone.length; i++) if (first.zone[i] === ZONE.R && first.tier[i] > 0) lots.push(i);
  for (const h of first.households) if (!h.gone && h.home >= 0 && !homes.includes(h.home)) homes.push(h.home);
  homes.sort((x, y) => x - y);
  const pick = (w, species, not) => lots.reduce((best, i) => i !== not && homeScore(w, species, i) > best[1] ? [i, homeScore(w, species, i)] : best, [-1, -Infinity])[0];
  const splitBy = (stale) => homes.filter((home) => { const h = first.households.find((x) => x.home === home && !x.gone); return pick(stale, h.species, home) !== pick(loaded, h.species, home); });
  const byStreet = splitBy(oldStreet), byFields = splitBy(first).filter((home) => !byStreet.includes(home));
  assert.ok(byStreet.length >= 5, "several families would choose differently from last month's street alone");
  assert.ok(byFields.length >= 5, "and several more from last month's fields");
  const order = [...byStreet.slice(0, 6), ...byFields.slice(0, 6)];
  for (const home of order) {
    const live = home === order[0] ? first : running(), twin = load(save(live));
    const op = { kind: "bulldoze", ...at(live, home) };
    const a = apply(live, op), b = apply(twin, op);
    assert.ok(a.ok && b.ok && a.evicts && a.cost === b.cost);
    assert.equal(stateHash(twin), stateHash(live), `the family bulldozed out of ${where(live, home)} went to two addresses`);
    if (home === order[0] || home === order[6]) sameCityFor(live, twin, 2, `home bulldozed at ${where(live, home)}`);
  }
  console.log(`same-month reload: ${order.length} occupied homes bulldozed in a running city and in its reload (6 that hung on the street trade, 6 on the fields); every family chose the same address`);
}
console.log("Same-month reload passed. A road cut, a use line and an eviction each match their own reload.");
