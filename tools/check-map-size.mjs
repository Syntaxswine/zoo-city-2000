// node tools/check-map-size.mjs
import assert from "node:assert/strict";
import { createCity, createWorld, TERRAIN, ROAD, ZONE, CIVIC, civicAnchorOf } from "../js/sim/world.js";
import { canExpand, expandedCity } from "../js/sim/expand.js";
import { save, load, stateHash, exportSlot, TILE_ARRAYS } from "../js/sim/save.js";
import { apply, undo, replay } from "../js/sim/ops.js";
import { floodplain } from "../js/sim/progression.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { legacyCode, decodeLegacy } from "../js/sim/legacy.js";
import { KIND, lifeLines } from "../js/sim/life.js";
import { commutePath, computeFields, tileOf, riding } from "../js/sim/fields.js";
import { tick } from "../js/sim/tick.js";
import { meatStats } from "../js/sim/meat.js";

const compact = world => save(world, { compact: true });
for (const campaign of [false, true]) {
  const seed = "Waterford";
  const large = createCity({ seed, campaign });
  assert.deepEqual([large.w, large.h], [128, 128]);
  assert.equal(large.terrain.length, 16384);
  assert.equal(!!large.flags.campaign, campaign);
  assert.deepEqual(large.terrain, createCity({ seed, campaign }).terrain);
  assert(large.road[large.start.ty * large.w + large.start.tx]);
  assert(floodplain(large).some(Boolean));
  const classic = createCity({ seed, campaign, size: 64 });
  assert.equal(save(classic), save(createWorld({ seed, campaign })));
  assert.equal(compact(classic), save(classic));
  assert(compact(large).length < save(large).length / 4);
  assert.deepEqual(JSON.parse(exportSlot(compact(large))), JSON.parse(save(large)));
  assert.equal(stateHash(large), stateHash(load(compact(large))));
  assert.throws(() => expandedCity(large));
}
assert.throws(() => createCity({ size: 256 }));

// Exercise the very last tile, an old boundary and rail routes in the top
// range of the path encoding. Check that no edits wrap into the next row.
const outer = createCity({ seed: "terminus" });
outer.terrain.fill(TERRAIN.GRASS);
outer.road.fill(0);
const at = (x, y) => y * 128 + x;
const last = at(127, 127);
assert(apply(outer, { kind: "road", tiles: [last] }).ok);
assert(outer.road[last]);
assert(undo(outer).ok);
assert.equal(outer.road[last], 0);
assert(apply(outer, { kind: "road", tiles: [at(63, 99), at(64, 99), at(65, 99), at(118, 127)] }).ok);
assert(apply(outer, { kind: "sanitation", tx: 119, ty: 119 }).ok);
assert.equal(civicAnchorOf(outer, last), at(119, 119));
assert(!outer.civic[at(0, 127)]);
assert(apply(outer, { kind: "zone", zone: ZONE.R, x0: 126, x1: 127, y0: 114, y1: 115, density: 1 }).ok);
const rail = Array.from({ length: 34 }, (_, x) => at(x + 94, 110));
assert(apply(outer, { kind: "rail", tiles: rail }).ok);
for (const i of [rail[0], rail.at(-1)]) {
  outer.rail[i] = 2;
  outer.road[i + outer.w] = ROAD.ROAD;
}
computeFields(outer);
const route = commutePath(outer, "rabbit", rail[0] + 128, rail.at(-1) + 128);
assert(route.path.some(riding));
assert(route.path.every(i => tileOf(i) >= at(94, 110)));
const stored = compact(outer);
assert.equal(stateHash(outer), stateHash(load(stored)));
const broken = JSON.parse(stored);
broken.tileEdits.road.push(last + 1, 1);
assert.throws(() => load(JSON.stringify(broken)), /tile index/);

// A farm, family, job, landmark, records and market accounts all above row
// zero. An animal ID is deliberately in the same range as an old tile ID.
const original = createCity({ size: 64, seed: "Orchard", campaign: true });
const home = 52 * 64 + 49, job = 49 * 64 + 55, road = 51 * 64 + 48;
const wider = i => Math.floor(i / 64) * 128 + i % 64;
original.terrain.fill(TERRAIN.GRASS);
original.road.fill(0);
original.terrain.fill(TERRAIN.WATER, 47 * 64, 48 * 64);
assert(apply(original, { kind: "road", tiles: Array.from({ length: 14 }, (_, i) => road + i) }).ok);
assert(apply(original, { kind: "farm", tx: 55, ty: 49 }).ok);
original.zone[home] = ZONE.R;
original.tier[home] = original.since[home] = 1;
const family = createHousehold(original, "rabbit", 2);
placeHousehold(original, family, home);
const [worker, guest] = original.citizens;
worker.job = job;
worker.life = [[0, KIND.BORN, home], [0, KIND.HIRED, job], [0, KIND.FRIEND, 901]];
guest.heldAt = home;
original.campers.push({ kind: "camp", id: 903, tile: home + 1, species: "rabbit" });
original.events.files.push({ tile: home, opened: 0, until: 8, cause: "burglary", crime: 2, radius: 1 });
original.events.arrests.push({ tile: job, citizenId: 901 });
original.events.centenaries.push({ tile: home, radius: 3, bonus: 8 });
original.legacy.push(legacyCode({ ...worker, id: 901 }, "left", 0));
const stats = meatStats(original);
stats.halls[job] = { bought: 3 };
stats.demand[job] = .5;
stats.dry[job] = true;
const before = save(original);
const big = expandedCity(original);
assert(canExpand(original) && !canExpand(big));
assert.equal(save(original), before);
assert.deepEqual(big.start, original.start);
assert.deepEqual(big.flags, original.flags);
assert.equal(big.rng.state, original.rng.state);
assert.equal(big.rngNames.state, original.rngNames.state);
for (const k of TILE_ARRAYS) for (let y = 0; y < 64; y++)
  assert.deepEqual(big[k].slice(y * 128, y * 128 + 64), original[k].slice(y * 64, y * 64 + 64), k);
assert.equal(big.road.filter(Boolean).length, 14);
assert.equal(big.terrain[at(64, 47)], TERRAIN.WATER);
assert(big.terrain.some((t, i) => i % 128 === 127 && t === TERRAIN.WATER));
assert.equal(big.infrastructure.food, 25);
assert.equal(big.civic[wider(job)], CIVIC.FARM);
assert.equal(big.households[0].home, wider(home));
assert.equal(big.citizens[0].home, wider(home));
assert.equal(big.citizens[0].job, wider(job));
assert(big.citizens[0].path.length > 1);
assert.equal(big.citizens[1].heldAt, wider(home));
assert.equal(big.campers[0].tile, wider(home + 1));
assert.deepEqual(lifeLines(big, big.citizens[0]), lifeLines(original, worker));
assert.equal(big.citizens[0].life[2][2], 901);
assert.equal(decodeLegacy(big.legacy[0]).origin, wider(home));
assert.equal(big.events.files[0].tile, wider(home));
assert.equal(big.events.arrests[0].tile, wider(job));
assert.equal(big.events.arrests[0].citizenId, 901);
assert.equal(big.events.centenaries[0].tile, wider(home));
assert.equal(big.log[0].op.tiles[0], road);
assert.equal(big.log.at(-1).op.kind, "expand");
assert.equal(big.meatStats.halls[wider(job)].bought, 3);
assert.equal(big.meatStats.demand[wider(job)], .5);
assert.equal(big.meatStats.dry[wider(job)], true);
assert.equal(stateHash(big), stateHash(load(compact(big))));
assert.equal(stateHash(big), stateHash(expandedCity(original)));

// A seed replay must use the old stride until the expansion, even with
// actions on both sides of the change during the very same month.
const seed = "West Ferry";
const town = createCity({ seed, size: 64 });
assert(apply(town, { kind: "road", tiles: [42 * 64 + 3, 42 * 64 + 4] }).ok);
tick(town);
assert(apply(town, { kind: "road", tiles: [42 * 64 + 5] }).ok);
const county = expandedCity(town);
assert(apply(county, { kind: "road", tiles: [at(122, 122)] }).ok);
tick(county);
const replayed = createCity({ seed, size: county.log.find(e => e.op.kind === "expand").op.from });
for (const row of county.log) {
  while (replayed.tick < row.t) tick(replayed);
  assert(replay(replayed, row).ok);
}
while (replayed.tick < county.tick) tick(replayed);
assert.equal(stateHash(replayed), stateHash(county));

// Multiple seeds cover both axes and different starting-road edges.
for (const seed of ["marsh", "Granary", "midtown", "zoo"]) {
  const small = createCity({ seed, size: 64 });
  const area = expandedCity(small);
  const wet = floodplain(area);
  assert(floodplain(small).every((flag, i) => !flag || wet[wider(i)]));
  const reloaded = load(compact(area));
  for (let i = 0; i < 3; i++) { tick(area); tick(reloaded); }
  assert.equal(stateHash(area), stateHash(reloaded));
}
console.log("Map extent passed. Fourfold area, classic saves, crossings, addresses, expanded rivers and compact slot round trips.");
