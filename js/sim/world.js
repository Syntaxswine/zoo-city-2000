// world.js — the state, and the map it starts with. SPEC §2, §15.
//
// One flat object holds everything; typed arrays per tile, plain arrays for
// citizens and households. Derived fields (roadDist, pol, lv, traffic,
// occupants, staff, majority, paths) are rebuilt by `rebuildDerived` and never saved.

import { makeRng, seedFromString, hash01 } from "./rng.js";
import { KNOBS } from "./rules.js";
import { USE } from "./use.js";
import { placeOutside } from "./outside.js";
import { newCampaign } from "./charter.js";

export { USE } from "./use.js";

export const TERRAIN = Object.freeze({ GRASS: 0, WATER: 1, TREE: 2 });
export const SURFACE = Object.freeze({ GRASS: 0, DIRT: 1, CONCRETE: 2 });
export const DECORATION = Object.freeze({ NONE: 0, BENCH: 1, FLOWERS: 2, FOUNTAIN: 3 });
export const ROAD = Object.freeze({ NONE: 0, ROAD: 1, BRIDGE: 2 });
export const ZONE = Object.freeze({ NONE: 0, R: 1, C: 2, I: 3, M: 4 });
// 9–12 are the knowledge-and-culture buildings (SPEC §9e, 2026-09-05): appended after the Zoo, never renumbered,
// and never inferred from a footprint's size — a 2×2 Library and a legacy 2×2 Large Park share a side and nothing else.
export const CIVIC = Object.freeze({ NONE: 0, PARK: 1, LARGE_PARK: 2, LARGE_PARK_PART: 3, FIRE: 4, POLICE: 5, CENTRE: 6, PART: 7, ZOO: 8, LIBRARY: 9, UNIVERSITY: 10, GALLERY: 11, AMPHITHEATER: 12, FARM: 13, CEMETERY: 14, SANITATION: 15, GARBAGE: 16, DOCTOR: 17, HOSPITAL: 18, GOVERNOR: 19, MARKET: 20, RAIL_YARD: 21, FREIGHT_YARD: 22, PASSENGER_STATION: 23, DELIVERY: 24, WAREHOUSE: 25, GREAT_WORK: 26, GREAT_WORK_PART: 27, WELL: 28, PUMP: 29, COAL: 30, OIL: 31, WIND: 32, NUCLEAR: 33, SOLAR: 34, PARKING: 35, PARKING_SPOT: 36, PARKING_STRIP: 37, PUBLIC_PARKING: 38, POND: 39, DECO_FOUNTAIN: 40, RESIDENT_STRIP: 41 });
/**
 * THE MEAT MARKET (docs/PROPOSAL-MEAT-MARKET-2026-09-26.md): a 3×3 or 9×9 site. Its anchor carries the STAGE
 * in `tier` and the FORM in `maxTier` (1 Light, 3 Heavy). It is deliberately NOT a civic employer: a civic's jobs
 * count toward the shops' valve, and 48 meat jobs counted that way starved real shops (PROPOSAL-CRIME-AND-PUNISHMENT,
 * "Why a zone") — a market's jobs are the meat valve's, Jm, and `jobZone` says so.
 */
export const isMarket = (c) => c === CIVIC.MARKET;
// A Heavy request selects the Grand footprint before quoting a price or testing access.
export const marketKind = (kind, density) => kind === "market" && density > 1 ? "largeMarket" : kind;
export function isLargeMarket(world, i) {
  const a = civicAnchorOf(world, i);
  return a >= 0 && isMarket(world.civic[a]) && world.civicSize[a] === CIVIC_SIDE.largeMarket;
}
/**
 * The smell an animal lives in: the markets' dread and the street trade's, to the field's cap. Every herbivore and
 * carnivore reader asks this (mood, home, leaving, the census); LAND VALUE reads world.dread alone, because a seller on
 * the kerb for a month frightens the herbivores who pass and does not reprice the street (the proposal's B.5, the owner's yes).
 */
export const smellAt = (world, i) => Math.min(100, world.dread[i] + (world.streetDread?.[i] || 0));
/**
 * Selling areas activate from the front (+ty) to the back, starting in the
 * middle of each row. Each area supplies one source of dread and crime.
 */
export const MARKET_STALL_ORDER = Object.freeze([[1, 2], [0, 2], [2, 2], [1, 1], [0, 1], [2, 1], [1, 0], [0, 0], [2, 0]]);
/**
 * Clear every tile of one zone to plain ground. A LOAD-TIME step, before a loaded world's first tick — the way worldgen
 * writes the ground, which is why it lives here (check.mjs's forecourt tripwire names world.js for exactly that): the
 * load's own rebuildDerived derives the paths over the new ground. meat.clearZonedMeat accounts for stock and pens first.
 */
export function clearZoneTiles(world, zone) {
  for (let i = 0; i < world.w * world.h; i++) {
    if (world.zone[i] !== zone) continue;
    world.zone[i] = ZONE.NONE; world.tier[i] = 0; world.maxTier[i] = 3; world.big[i] = 0; world.theme[i] = 0; world.burning[i] = 0;
  }
}
/** The footprint tiles a market smells from at its stage: KNOBS.MARKET_STALLS of them, in stall order. */
export function marketStallTiles(world, anchor) {
  const n = KNOBS.MARKET_STALLS[world.tier[anchor]] || 0;
  if (!n) return [];
  // Keep nine sources at full trade. The Grand market has one in the
  // centre of each 3×3 wing, spreading the same activity across the site.
  if (isLargeMarket(world, anchor)) return MARKET_STALL_ORDER.slice(0, n)
    .map(([dx, dy]) => anchor + (3*dx + 1) + (3*dy + 1)*world.w);
  // A hand-built or legacy site smaller than 3×3 smells from one tile.
  if ((world.civicSize[anchor] || 3) < 3) return [anchor];
  return MARKET_STALL_ORDER.slice(0, n).map(([dx, dy]) => anchor + dx + dy * world.w);
}
export const isWaterGarden = c => c === CIVIC.POND || c === CIVIC.DECO_FOUNTAIN;
export const isStation = (c) => c === CIVIC.FIRE || c === CIVIC.POLICE; // coverage
export const isKnowledgeCivic = (c) => c === CIVIC.LIBRARY || c === CIVIC.UNIVERSITY; // the knowledge field
export const isCultureCivic = (c) => c === CIVIC.GALLERY || c === CIVIC.AMPHITHEATER; // the culture field
export const isCivicEmployer = (c) => c === CIVIC.GOVERNOR || c === CIVIC.DOCTOR || c === CIVIC.HOSPITAL || c === CIVIC.FARM || c === CIVIC.SANITATION || c === CIVIC.GARBAGE || c === CIVIC.DELIVERY || c === CIVIC.WAREHOUSE || isStation(c) || c === CIVIC.CENTRE || c === CIVIC.ZOO || isKnowledgeCivic(c) || isCultureCivic(c); // jobs
/** The footprint side a kind is BUILT at (ops.js): the small services 2×2, the campuses 3×3, the park 1×1. Legacy saves carry their own side in civicSize. */
const utilities = Object.entries(KNOBS.UTILITIES);
export const CIVIC_SIDE = Object.freeze({ ...Object.fromEntries(utilities.map(([kind, def]) => [kind, def.side])), parkingSpot: 1, parking: 3, publicParking: 3, parkingStrip: 3, residentStrip: 3, greatWork: 13, railYard: 7, freightYard: 7, passengerStation: 7, governor: 3, doctor: 2, hospital: 3, farm: 2, cemetery: 6, sanitation: 9, garbage: 2, delivery: 3, warehouse: 9, park: 1, fire: 3, police: 3, centre: 3, largePark: 3, pond: 2, decoFountain: 3, zoo: 3, library: 2, university: 3, gallery: 2, amphitheater: 3, market: 3, largeMarket: 9 });
export const CIVIC_OF_KIND = Object.freeze({ ...Object.fromEntries(utilities.map(([kind]) => [kind, CIVIC[kind.toUpperCase()]])), parkingSpot: CIVIC.PARKING_SPOT, parking: CIVIC.PARKING, publicParking: CIVIC.PUBLIC_PARKING, parkingStrip: CIVIC.PARKING_STRIP, residentStrip: CIVIC.RESIDENT_STRIP, greatWork: CIVIC.GREAT_WORK, railYard: CIVIC.RAIL_YARD, freightYard: CIVIC.FREIGHT_YARD, passengerStation: CIVIC.PASSENGER_STATION, governor: CIVIC.GOVERNOR, doctor: CIVIC.DOCTOR, hospital: CIVIC.HOSPITAL, farm: CIVIC.FARM, cemetery: CIVIC.CEMETERY, sanitation: CIVIC.SANITATION, garbage: CIVIC.GARBAGE, delivery: CIVIC.DELIVERY, warehouse: CIVIC.WAREHOUSE, park: CIVIC.PARK, fire: CIVIC.FIRE, police: CIVIC.POLICE, centre: CIVIC.CENTRE, largePark: CIVIC.LARGE_PARK, pond: CIVIC.POND, decoFountain: CIVIC.DECO_FOUNTAIN, zoo: CIVIC.ZOO, library: CIVIC.LIBRARY, university: CIVIC.UNIVERSITY, gallery: CIVIC.GALLERY, amphitheater: CIVIC.AMPHITHEATER, market: CIVIC.MARKET, largeMarket: CIVIC.MARKET });
// Both market sizes share a save code. Only the stored footprint tells
// them apart, so keep the original market as the canonical reverse lookup.
export const KIND_OF_CIVIC = Object.freeze({
  ...Object.fromEntries(Object.entries(CIVIC_OF_KIND).map(([k,v])=>[v,k])),
  [CIVIC.MARKET]: "market",
});
/**
 * The jobs a civic anchor offers — EXPLICIT per kind. The knowledge-and-culture
 * review (F4) found that jobsOf fell through to STATION_JOBS for any employer
 * it did not list, so an unlisted University would have offered four jobs and
 * nothing would have said so. A kind not in this table offers none.
 */
export function civicJobs(c) {
  switch (c) {
    case CIVIC.GOVERNOR: return 12;
    case CIVIC.DOCTOR: return KNOBS.DOCTOR_JOBS;
    case CIVIC.HOSPITAL: return KNOBS.HOSPITAL_JOBS;
    case CIVIC.FARM: return KNOBS.FARM_JOBS;
    case CIVIC.DELIVERY: return 3;
    case CIVIC.WAREHOUSE: return 24;
    case CIVIC.SANITATION: case CIVIC.GARBAGE: return 8;
    case CIVIC.ZOO: return KNOBS.ZOO_JOBS;
    // A Large Park offers none: parks have no workers (the owner, 2026-09-07). Its twelve were a leftover from when the garden was the zoo; save.js lets a saved city's park hands go at load.
    case CIVIC.CENTRE: return KNOBS.CENTRE_JOBS;
    case CIVIC.FIRE: case CIVIC.POLICE: return KNOBS.STATION_JOBS;
    case CIVIC.LIBRARY: return KNOBS.LIBRARY_JOBS;
    case CIVIC.UNIVERSITY: return KNOBS.UNIVERSITY_JOBS;
    case CIVIC.GALLERY: return KNOBS.GALLERY_JOBS;
    case CIVIC.AMPHITHEATER: return KNOBS.AMPHITHEATER_JOBS;
    default: return 0;
  }
}
export const ZONE_NAME = ["none", "R", "C", "I", "M"];
/** Use-zoning: who a lot or road admits. Stable 16-bit codes live in use.js; species.js applies them. */
/** People in custody, in a pen or awaiting medical aid are off the street. */
export const absent = (world, c) => !!c.pen || (c.held || 0) > world.tick || !!world.patients?.has(c.id);

export const idx = (w, tx, ty) => ty * w.w + tx;
export const inBounds = (w, tx, ty) => tx >= 0 && ty >= 0 && tx < w.w && ty < w.h;

export const CLASSIC_SIDE = 64;
export const LARGE_SIDE = 128;

/** Player-facing games default to a large map. Keep the original dimensions
 * for seed-only simulation replays and saves that predate a size choice. */
export function createCity({ seed, campaign, size = LARGE_SIDE } = {}) {
  if (size !== LARGE_SIDE && size !== CLASSIC_SIDE) throw new Error("Unknown map size");
  return createWorld({ seed, campaign, w: size, h: size });
}

/** A fresh, generated world. */
export function createWorld({ seed = "zoo", w = CLASSIC_SIDE, h = CLASSIC_SIDE, campaign = false, extendFrom = null } = {}) {
  const seedNum = seedFromString(String(seed));
  const n = w * h;
  const world = {
    version: 1,
    seed: String(seed),
    seedNum,
    w,
    h,
    tick: 0,
    cash: KNOBS.START_CASH,
    rates: { R: 8, C: 8, I: 8 },
    terrain: new Uint8Array(n),
    surface: new Uint8Array(n), // dry ground under trees, roads and buildings, retained on demolition
    treeCover: new Uint8Array(n), // adjacent trees, derived and never saved
    decoration: new Uint8Array(n), // one piece per paved pedestrian tile
    plazaCover: new Uint8Array(n), // within a step, including this path tile
    road: new Uint8Array(n),
    footpath: new Uint8Array(n), // unpaved pedestrian tiles, independent of roads
    zone: new Uint8Array(n),
    maxTier: new Uint8Array(n).fill(3),
    tier: new Uint8Array(n),
    since: new Uint32Array(n), // cosmetic building history: last expansion tick + 1; zero when empty
    civic: new Uint8Array(n),
    civicSize: new Uint8Array(n), // anchor side or encoded part offset (see civicAnchorOf)
    burning: new Uint8Array(n),
    responseSites: [], // derived with the station coverage fields
    safety: {road:0,rail:0,trainCars:0,trainSpots:{},fled:0,fatal:0,market:0,spots:{},waits:{}},
    aid: {calls:[],dispatched:0,first:0,saved:0,cartFirst:0},
    patients: new Set(), // derived from active calls on load
    responses: [],     // active dispatches, including the trip home
    outside: -1,       // designated rail connection, even if its track is cut
    goods: { inventory:{}, runs:[], totals:{} },
    rubble: new Uint8Array(n),
    variant: new Uint8Array(n),
    flooded: new Uint8Array(n),
    wall: new Uint8Array(n), // a wall tile; with a road or rail on it, a tunnel (SPEC §6b, sim/reach.js)
    use: new Uint16Array(n), // bitmask: mixed (0), predator/prey, and any combination of 14 species (SPEC §7.8)
    greatWork: null,
    railYards: {}, // rolling stock at each yard anchor (sim/rail-fleet.js)
    elevated: new Uint8Array(n), // upper tracks, 2 at each 3×3 station centre
    groundStation: new Uint8Array(n), // 1 east-west, 2 north-south at a three-tile platform centre only
    rail: new Uint8Array(n), // 0 none · 1 rail · 2 station (SPEC §7.9); served from road within ROAD_REACH across a walked forecourt
    meat: new Uint16Array(n), // units on hand at a meat hall; Part H supplies the flows
    big: new Uint8Array(n), // a BLOCK (SPEC §3b, sim/blocks.js): 0 a lot of its own · 2 | 3 the anchor of a 2×2 | 3×3 · PART | dx | dy << 2 a part pointing at its anchor
    cam: new Uint8Array(n), // a security CAMERA on this road tile (SPEC §9d, docs/PROPOSAL-CAMERAS.md): 0 none · 1 a camera
    theme: new Uint8Array(n), // a LANDMARK (SPEC §3c, sim/landmarks.js): on a 3×3's anchor, the id of the species' landmark it rose as; 0 the plain block
    mansion: new Uint8Array(n), // WEALTH (SPEC §9f, sim/wealth.js): 1 on a MANSION's anchor — a 3×3 R block that rose where the address became affluent; 0 everywhere else, and omitted from the save and the hash while it is
    // derived
    roadDist: new Uint8Array(n),
    walkDist: new Uint8Array(n), // nearest road or path
    pol: new Uint8Array(n),
    lv: new Uint8Array(n),
    traffic: new Uint16Array(n),
    crime: new Uint8Array(n),
    fireCov: new Uint8Array(n),
    policeCov: new Uint8Array(n),
    camCov: new Uint8Array(n),
    knowledge: new Uint8Array(n), // 0 none · 1 a Library · 2 a University reaches this tile (the strongest; fields.computeKnowledgeCulture; SPEC §9e)
    culture: new Uint8Array(n), // 0 none · 1 a Gallery · 2 an Amphitheater
    klass: new Uint8Array(n), // WEALTH (SPEC §9f, wealth.computeClass): the class the ADDRESS attains this month — 0 poverty · 1 modest · 2 affluent — on every R lot of its own or block anchor; derived after the fields, never saved
    civicReach: new Uint8Array(n), // WEALTH (SPEC §9f, fields.computeKnowledgeCulture): WHICH of the four public buildings reach the tile, fields.REACH bits — the checklist asks for each by name where the knowledge and culture fields keep only the stronger; derived, never saved
    _camGen: 0, // the camera walk’s visited-set generation (fields.computeCamCover)
    dread: new Uint8Array(n),
    streetDread: new Uint8Array(n), // THE STREET TRADE's smell (street.js): herbivores fear it, land value never reads it — derived
    carnAt: new Uint16Array(n), // Uint16 since the blocks: a 3×3 R block keeps 270 animals on its anchor
    occupants: new Uint16Array(n),
    staff: new Uint16Array(n),
    majority: new Uint8Array(n), // majority resident/staff species index + 1; 0 means none
    occl: new Uint8Array(n), // reach.js: the eight directions influence may cross a tile (derived)
    roadsDirty: true,
    wallsDirty: true,
    wallCount: 0,
    // sim
    valves: { R: 0, C: 0, I: 0, M: 0 },
    festivalBonus: 0,
    citizens: [],
    households: [],
    campers: [],
    names: {}, // compatibility-only: old object records migrate to `legacy` at load
    legacy: [], // permanent shorthand citizen records; derived lookup is not saved
    deaths: [], // compact [tick, id] ring; details live in the permanent archive
    lifeEvents: [], // this tick only; storyTick is the sole bridge to news
    nextId: 1,
    nextHouseholdId: 1,
    events: { active: [], cooldown: 0, log: [], lastGrant: -100000, lastFestival: -100000, choice: null, noDisasters: false, scrubbers: false, revoltArmed: 0, centenaries: [], files: [], licence: false, lastLicenceOffer: -100000, lastRaid: -100000, killings: 0, arrests: [], justice: { takenIn: 0, cells: 0, wrongful: 0, exonerated: 0, cold: 0, sold: 0, pacified: 0, trespass: 0 } },
    ledger: {},
    meterVisits: [], // paid arrivals by public parking address, oldest month first
    history: [],
    log: [],
    flags: { receivership: false, milestone: 0 },
    notices: [],
    rng: makeRng(seedNum ^ 0x5a17),
    rngNames: makeRng(seedNum ^ 0x9e37),
    last: null,
    byId: new Map(),
    hhById: new Map(),
  };
  for (let i = 0; i < n; i++) world.variant[i] = Math.floor(hash01(i % w, (i / w) | 0, seedNum) * 256);
  if (campaign) world.flags.campaign = newCampaign();
  generateTerrain(world, extendFrom);
  if (!extendFrom) placeStartingRoad(world);
  else world.start = { ...extendFrom.start };
  placeOutside(world,extendFrom);
  rebuildTreeCover(world);
  return world;
}

// One byte per tile, including the diagonals. The count survives overlaps,
// and a lone tree never shades its own square. Bulk terrain generation and
// loading rebuild once. All subsequent edits touch only the neighbours.
function adjustTreeCover({ w, h, treeCover }, i, delta) {
  const x = i % w, y = Math.floor(i / w);
  for (let b = Math.max(0, y - 1); b <= Math.min(h - 1, y + 1); b++) {
    for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++) {
      const j = b * w + a;
      if (i !== j) treeCover[j] += delta;
    }
  }
}

export function rebuildTreeCover(world) {
  world.treeCover.fill(0);
  for (let i = 0; i < world.terrain.length; i++) {
    if (world.terrain[i] === TERRAIN.TREE) adjustTreeCover(world, i, 1);
  }
}

export function setTerrain(world, i, next) {
  const before = world.terrain[i];
  if (before === next) return;
  world.terrain[i] = next;
  // A new beaver pond permanently replaces dry land. Seasonal flooding
  // uses its own layer and leaves the finish intact when the water recedes.
  if (next === TERRAIN.WATER) world.surface[i] = SURFACE.GRASS;
  if (before === TERRAIN.TREE) adjustTreeCover(world, i, -1);
  if (next === TERRAIN.TREE) adjustTreeCover(world, i, 1);
}

// ---------------------------------------------------------------------------
// Terrain: one river as a biased random walk edge to edge, ponds, tree
// clumps. Uses its own stream so the sim stream starts identical for every
// map size.
// ---------------------------------------------------------------------------

function drawRiver(world, rng) {
  const { w, h, terrain } = world;
  const vertical = rng.chance(0.5);
  const len = vertical ? h : w;
  const span = vertical ? w : h;
  let pos = Math.floor(span * (0.3 + 0.4 * rng.next()));
  let width = 2;
  let drift = 0;
  for (let t = 0; t < len; t++) {
    drift += (rng.next() - 0.5) * 0.9;
    drift = Math.max(-1.2, Math.min(1.2, drift));
    pos += drift;
    if (pos < 4) { pos = 4; drift = Math.abs(drift); }
    if (pos > span - 5) { pos = span - 5; drift = -Math.abs(drift); }
    if (t % 9 === 0) width = 2 + (rng.chance(0.4) ? 1 : 0);
    const c = Math.round(pos);
    for (let k = 0; k < width; k++) {
      const p = c + k - (width >> 1);
      if (p < 0 || p >= span) continue;
      const tx = vertical ? p : t;
      const ty = vertical ? t : p;
      terrain[idx(world, tx, ty)] = TERRAIN.WATER;
    }
  }
}

// Keep the old map at the same coordinates. Continue each stretch of water
// leaving its two former edges, including rivers interrupted by a dam.
// A one-tile bend still shares an edge with the previous row of water.
function extendRivers(world, old, rng) {
  const { w, h, terrain } = world;
  for (let y = 0; y < old.h; y++) terrain.set(old.terrain.subarray(y * old.w, (y + 1) * old.w), y * w);
  for (const vertical of [true, false]) {
    const seam = vertical ? old.h : old.w;
    const span = vertical ? old.w : old.h;
    const edge = vertical ? h : w;
    const index = (p, t) => vertical ? t * w + p : p * w + t;
    for (let p = 0; p < span;) {
      if (terrain[index(p, seam - 1)] !== TERRAIN.WATER) { p++; continue; }
      let bank = p;
      while (p < span && terrain[index(p, seam - 1)] === TERRAIN.WATER) p++;
      const width = p - bank;
      let drift = 0;
      for (let t = seam; t < edge; t++) {
        drift = Math.max(-1, Math.min(1, drift + rng.next() - .5));
        const next = Math.max(0, Math.min((vertical ? w : h) - width, bank + Math.round(drift)));
        for (let k = Math.min(bank, next); k < Math.max(bank, next) + width; k++)
          terrain[index(k, t)] = TERRAIN.WATER;
        bank = next;
      }
    }
  }
}

function generateTerrain(world, old) {
  const { w, h, terrain } = world;
  const rng = makeRng(world.seedNum ^ 0x7e11);
  if (old) extendRivers(world, old, rng);
  else drawRiver(world, rng);

  // One or two ponds per classic map's worth of new land.
  const area = w * h - (old ? old.w * old.h : 0);
  const ponds = Math.max(1, Math.floor(area / (CLASSIC_SIDE ** 2))) * (1 + (rng.chance(0.5) ? 1 : 0));
  for (let p = 0; p < ponds; p++) {
    for (let attempt = 0; attempt < 20; attempt++) {
      const cx = 6 + rng.int(w - 12);
      const cy = 6 + rng.int(h - 12);
      if (terrain[idx(world, cx, cy)] === TERRAIN.WATER) continue;
      const rx = 2 + rng.int(3);
      const ry = 1 + rng.int(3);
      if (old && cx - rx <= old.w && cy - ry <= old.h) continue;
      for (let ty = cy - ry; ty <= cy + ry; ty++) {
        for (let tx = cx - rx; tx <= cx + rx; tx++) {
          if (!inBounds(world, tx, ty)) continue;
          const dx = (tx - cx) / (rx + 0.5);
          const dy = (ty - cy) / (ry + 0.5);
          if (dx * dx + dy * dy <= 1) terrain[idx(world, tx, ty)] = TERRAIN.WATER;
        }
      }
      break;
    }
  }

  // Trees: clumps until ~18% of land.
  const land = countLand(world) - (old ? countLand(old) : 0);
  const target = Math.floor(land * 0.18);
  let planted = 0;
  let guard = 0;
  while (planted < target && guard++ < 4000) {
    const cx = rng.int(w);
    const cy = rng.int(h);
    const r = 1 + rng.int(4);
    for (let ty = cy - r; ty <= cy + r; ty++) {
      for (let tx = cx - r; tx <= cx + r; tx++) {
        if (!inBounds(world, tx, ty)) continue;
        const d2 = (tx - cx) ** 2 + (ty - cy) ** 2;
        if (old && tx < old.w && ty < old.h) continue;
        if (d2 > r * r) continue;
        const i = idx(world, tx, ty);
        if (terrain[i] !== TERRAIN.GRASS) continue;
        if (rng.chance(0.75 - d2 / (r * r + 1) * 0.5)) {
          terrain[i] = TERRAIN.TREE;
          planted++;
        }
      }
    }
  }
}

function countLand(world) {
  let n = 0;
  for (let i = 0; i < world.terrain.length; i++) if (world.terrain[i] !== TERRAIN.WATER) n++;
  return n;
}

/**
 * The opening beat: one edge road, a 6-tile stub entering from the map edge
 * nearest the centroid of the largest dry region, ending in a T.
 */
function placeStartingRoad(world) {
  const { w, h } = world;
  // Largest dry component by flood fill.
  const seen = new Uint8Array(w * h);
  let best = null;
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || world.terrain[s] === TERRAIN.WATER) continue;
    const stack = [s];
    seen[s] = 1;
    let count = 0;
    let sx = 0;
    let sy = 0;
    while (stack.length) {
      const i = stack.pop();
      count++;
      sx += i % w;
      sy += (i / w) | 0;
      const tx = i % w;
      const ty = (i / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = tx + dx;
        const ny = ty + dy;
        if (!inBounds(world, nx, ny)) continue;
        const j = idx(world, nx, ny);
        if (seen[j] || world.terrain[j] === TERRAIN.WATER) continue;
        seen[j] = 1;
        stack.push(j);
      }
    }
    if (!best || count > best.count) best = { count, cx: sx / count, cy: sy / count };
  }
  const cx = Math.round(best.cx);
  const cy = Math.round(best.cy);
  // Nearest edge to the centroid.
  const cands = [
    { d: cx, dir: [1, 0], start: [0, cy] },
    { d: w - 1 - cx, dir: [-1, 0], start: [w - 1, cy] },
    { d: cy, dir: [0, 1], start: [cx, 0] },
    { d: h - 1 - cy, dir: [0, -1], start: [cx, h - 1] },
  ].sort((a, b) => a.d - b.d);
  for (const c of cands) {
    // Walk 6 tiles in from the edge; require all dry.
    const tiles = [];
    let ok = true;
    for (let k = 0; k < 6; k++) {
      const tx = c.start[0] + c.dir[0] * k;
      const ty = c.start[1] + c.dir[1] * k;
      if (!inBounds(world, tx, ty) || world.terrain[idx(world, tx, ty)] === TERRAIN.WATER) { ok = false; break; }
      tiles.push([tx, ty]);
    }
    if (!ok) continue;
    for (const [tx, ty] of tiles) {
      const i = idx(world, tx, ty);
      world.road[i] = ROAD.ROAD;
      world.terrain[i] = TERRAIN.GRASS;
    }
    // The T: two tiles either side of the stub's end, perpendicular.
    const [ex, ey] = tiles[tiles.length - 1];
    const perp = [c.dir[1], c.dir[0]];
    for (const s of [-1, 1]) {
      for (let k = 1; k <= 2; k++) {
        const tx = ex + perp[0] * s * k;
        const ty = ey + perp[1] * s * k;
        if (!inBounds(world, tx, ty) || world.terrain[idx(world, tx, ty)] === TERRAIN.WATER) break;
        const i = idx(world, tx, ty);
        world.road[i] = ROAD.ROAD;
        world.terrain[i] = TERRAIN.GRASS;
      }
    }
    world.start = { tx: ex, ty: ey };
    return;
  }
  world.start = { tx: cx, ty: cy };
}

// ---------------------------------------------------------------------------
// Small shared helpers used by several sim modules.
// ---------------------------------------------------------------------------

export const N4 = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);

/** Connected pedestrian surfaces. Motor traffic deliberately uses only road. */
export const isWalkway = (world, i) => !!(world.road[i] || world.footpath[i]);

export function isRoad(world, i) {
  return world.road[i] !== ROAD.NONE;
}

/** Zoned lots that can hold a building (not rubble is handled by callers). */
export function isLot(world, i) {
  return world.zone[i] !== ZONE.NONE;
}

// ---------------------------------------------------------------------------
// Blocks (SPEC §3b; the mechanics are in sim/blocks.js). `big[i]` is 0 for a
// lot of its own, the side (2 or 3) on a block's anchor, and PART | dx |
// (dy << 2) on a part. A part keeps its zone and tier, holds nobody, and
// offers nothing; the anchor holds the block's people and offers its jobs.
// ---------------------------------------------------------------------------

export const PART = 0x80;
export const isPart = (world, i) => (world.big[i] & PART) !== 0;
/** The anchor of the block tile i is in — i itself for a lot of its own or an anchor. */
export function anchorOf(world, i) {
  const b = world.big[i];
  if (!(b & PART)) return i;
  return i - (b & 3) - ((b >> 2) & 3) * world.w;
}
/** 1 for a lot of its own; the side of the block tile i is in. */
export function sideOf(world, i) {
  const b = world.big[anchorOf(world, i)];
  return b === 2 || b === 3 ? b : 1;
}
/** The tiles of the block anchored at `anchor` (just [anchor] for a lot of its own), raster order. */
export function footprintOf(world, anchor) {
  const s = sideOf(world, anchor);
  const out = [];
  for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) out.push(anchor + dx + dy * world.w);
  return out;
}
/** Resolve any civic tile to its owner; parts encode offsets, so adjacent campuses are unambiguous. */
export function civicAnchorOf(world, i) {
  const c = world.civic[i];
  if (!c) return -1;
  // Larger than a legacy part byte can encode alongside the older
  // campuses. Its own part code makes all 168 offsets unambiguous.
  if (c === CIVIC.GREAT_WORK_PART) {
    const p=world.civicSize[i], side=CIVIC_SIDE.greatWork;
    return i - p%side - Math.floor(p/side)*world.w;
  }
  if (c === CIVIC.PART) {
    const p = world.civicSize[i];
    // For a 9×9 civic the 80 non-anchor cells use the previously unused
    // low byte range, in row-major order. Old saves keep their exact bytes.
    if (p > 0 && p < 81) return i - p % 9 - Math.floor(p / 9) * world.w;
    // Bit 64 selects wider offsets for 5×5 through 8×8 civics; old part bytes remain valid.
    return p & 128 ? i - (p & (p & 64 ? 7 : 3)) - ((p >> (p & 64 ? 3 : 2)) & (p & 64 ? 7 : 3)) * world.w : -1;
  }
  if (c !== CIVIC.LARGE_PARK_PART) return i;
  // Legacy two-tile-side zoo parts retain their existing footprint on load.
  const tx = i % world.w, ty = (i / world.w) | 0;
  for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) {
    const ax = tx + dx, ay = ty + dy;
    if (inBounds(world, ax, ay) && world.civic[idx(world, ax, ay)] === CIVIC.LARGE_PARK) return idx(world, ax, ay);
  }
  return -1;
}

export function civicSideOf(world, i) {
  const a = civicAnchorOf(world, i);
  return a < 0 ? 1 : world.civicSize[a] || (world.civic[a] === CIVIC.LARGE_PARK ? 2 : 1);
}

export const YARD_LENGTH = 9;
export function isRailYard(code) {
  return code === CIVIC.RAIL_YARD || code === CIVIC.FREIGHT_YARD || code === CIVIC.PASSENGER_STATION;
}

export const isParkingStrip = code => code===CIVIC.PARKING_STRIP || code===CIVIC.RESIDENT_STRIP;

// Rectangular sites store their width on the anchor. Preserve the
// footprint even when the road or track along the site is removed.
export function civicHeight(world,anchor,width) {
  if (isParkingStrip(world.civic[anchor])) return width===1 ? 3 : 1;
  return isRailYard(world.civic[anchor])
    ? (width===YARD_LENGTH ? CIVIC_SIDE.railYard : YARD_LENGTH) : width;
}

export function civicTiles(world, i) {
  const a = civicAnchorOf(world, i);
  if (a < 0) return [i];
  const width = civicSideOf(world, a), height = civicHeight(world,a,width), out = [];
  for (let dy = 0; dy < height; dy++) for (let dx = 0; dx < width; dx++) out.push(a + dx + dy * world.w);
  return out;
}

// Compatibility helpers for legacy callers; new code asks about any civic.
export const zooAnchorOf = (world, i) => {
  const a = civicAnchorOf(world, i);
  return a >= 0 && world.civic[a] === CIVIC.LARGE_PARK ? a : -1;
};
export const zooTiles = civicTiles;

/** Every tile of one site: a civic campus, zoned block, or individual lot. */
export function siteTiles(world, i) {
  return world.civic[i] ? civicTiles(world, i) : footprintOf(world, anchorOf(world, i));
}

/** What a block holds over what its lots held: side² × BIG_BONUS (1 for a lot of its own). */
export const blockMultiplier = (side) => (side > 1 ? side * side * KNOBS.BIG_BONUS : 1);
/** People housed on tile j for readers that want them per TILE (crime's density, a shop's customers): a block's are spread over its footprint. */
export function occAt(world, j) {
  const a = anchorOf(world, j);
  const s = sideOf(world, a);
  return s > 1 ? world.occupants[a] / (s * s) : world.occupants[j];
}
export function carnAtOf(world, j) {
  const a = anchorOf(world, j);
  const s = sideOf(world, a);
  return s > 1 ? world.carnAt[a] / (s * s) : world.carnAt[j];
}

export function capacityOf(world, i) {
  if (world.civic[i]===CIVIC.GREAT_WORK) return world.staff[i];
  const z = world.zone[i];
  const t = world.tier[i];
  const b = world.big[i];
  if (b & PART) return 0;
  if (world.mansion[i]) return t > 0 ? KNOBS.MANSION_CAP : 0; // a MANSION houses one household of MANSION_CAP (SPEC §9f) on nine tiles that would hold 270
  const m = blockMultiplier(b);
  if (z === ZONE.R) return Math.round(KNOBS.R_CAP[t] * m);
  if (z === ZONE.C) return Math.round(KNOBS.C_JOBS[t] * m);
  if (z === ZONE.I) return Math.round(KNOBS.I_JOBS[t] * m);
  if (isMarket(world.civic[i])) return marketJobs(world, i);
  return civicJobs(world.civic[i]); // a civic anchor's places; a PART is 0 by the table
}

/** Jobs offered by a tile (C, I, M, a zoo anchor, a fire or police station, the centre); a block's part offers none. */
export function jobsOf(world, i) {
  // Public works take only the remaining unemployed after regular hiring.
  // Show occupied posts without advertising vacancies to the job search.
  if (world.civic[i]===CIVIC.GREAT_WORK) return world.staff[i];
  if (world.civic[i] === CIVIC.ZOO) return KNOBS.ZOO_JOBS;
  const z = world.zone[i];
  const b = world.big[i];
  if (b & PART) return 0;
  const m = blockMultiplier(b);
  if (z === ZONE.C) return Math.round(KNOBS.C_JOBS[world.tier[i]] * m);
  if (z === ZONE.I) return Math.round(KNOBS.I_JOBS[world.tier[i]] * m);
  if (isMarket(world.civic[i])) return marketJobs(world, i);
  return civicJobs(world.civic[i]);
}

/** A market anchor's places at its stage — none while the trade is prohibited (governance), none at the bare site. */
export function marketJobs(world, i) {
  if (world.events.governance?.meatTrade === "prohibited") return 0;
  return KNOBS.MARKET_JOBS[world.tier[i]] || 0;
}

/** Which demand a job site counts toward: C (zoo, stations and the centre count as C), I, or M (the meat market — its own valve). */
export function jobZone(world, i) {
  if (isMarket(world.civic[i])) return ZONE.M;
  if (world.zone[i] === ZONE.C || isCivicEmployer(world.civic[i])) return ZONE.C;
  if (world.zone[i] === ZONE.I) return ZONE.I;
  return ZONE.NONE;
}

/** Deterministic per-tile hash in [0,1) for the painter and variants. */
export function tileHash(world, i, salt = 0) {
  return hash01(i % world.w, (i / world.w) | 0, world.seedNum ^ salt);
}
