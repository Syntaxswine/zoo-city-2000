import { readGoods } from "./goods.js";
import { readCampaign } from "./charter.js";
import { restoreCivic } from "./civic-progress.js";
import { validateGreatWork } from "./great-work.js";
import { packWrecks, readWrecks } from "./road-wrecks.js";
import { readSafety } from "./crossings.js";
import { legacyOutside } from "./outside.js";
import { readResponses } from "./responses.js";
import { readTrafficStops } from "./traffic-tickets.js";
import { readAid } from "./aid.js";
import { POLICIES } from './governance.js';
// save.js — JSON round trip and the state hash. SPEC §15.
//
// Saved: tiles, citizens, households, campers, valves, events, ledger,
// history, the input log, flags, rng states. Derived and NOT saved (rebuilt
// by rebuildDerived): roadDist, pol, lv, traffic, occupants, staff, majority, paths,
// id maps. Paths are re-derived BEFORE the first tick so a loaded city and
// the straight run see the same traffic — the save/load hash invariant.

import { elevatedAnchor, validateElevated } from "./elevated.js";
import { validateGroundStations } from "./ground-station.js";
import { createWorld, DECORATION, jobsOf, LARGE_SIDE, SURFACE, TERRAIN, isRailYard, CIVIC, CIVIC_SIDE, YARD_LENGTH } from "./world.js";
import { KNOBS } from "./rules.js";
import { makeRng } from "./rng.js";
import { computeFields, recountRosters } from "./fields.js";
import { citizenDefaults, rebuildMaps, replanStale } from "./citizens.js";
import { clearZonedMeat } from "./meat.js";
import { computeStreet } from "./street.js";
import { locateCamps } from "./camps.js";
import { refreshLast } from "./tick.js";
import { migrateLegacyNames } from "./legacy.js";
import { normalizeUse } from "./use.js";

export const TILE_ARRAYS = Object.freeze(["terrain", "surface", "decoration", "road", "footpath", "zone", "maxTier", "tier", "civic", "civicSize", "burning", "rubble", "variant", "flooded", "wall", "use", "rail", "elevated", "groundStation", "meat", "big", "theme", "since", "cam", "mansion"]);
// Leave new, unused layers out of old town saves and state hashes.
const optionalLayers = new Set(["surface", "decoration", "elevated", "groundStation", "footpath", "civicSize", "mansion"]);

// This expanded shape is the pre-Part-B save shape. stateHash deliberately
// keeps using it: storage compaction must not redefine simulation identity.
function canonicalCitizen(c) {
  const out = {
    id: c.id, name: c.name, surname: c.surname, species: c.species, born: c.born, deathAge: c.deathAge,
    home: c.home, job: c.job, household: c.household, friends: c.friends.slice(), life: (c.life || []).map((e) => e.slice()), mood: c.mood,
    jobless: c.jobless, native: c.native, onLeave: c.onLeave, hired: c.hired,
    grief: c.grief || 0, centenary: !!c.centenary,
    // crime and punishment: custody, the record, the knife
    held: c.held || 0, heldAt: c.heldAt ?? -1, fixed: !!c.fixed, record: c.record || 0, wrongful: !!c.wrongful, wrongedBy: c.wrongedBy || 0, exonerated: !!c.exonerated,
    moodPenalty: c.moodPenalty || 0, moodPenaltyUntil: c.moodPenaltyUntil || 0,
  };
  // Optional in old saves/hashes: a penned animal carries the market state;
  // ordinary citizens retain the exact pre-H canonical shape.
  if (c.careBonus) out.careBonus = c.careBonus;
  if (c.treeMonths) out.treeMonths = c.treeMonths;
  if (c.parkMonths) out.parkMonths = c.parkMonths;
  if (c.parkTrip) out.parkTrip = c.parkTrip.slice();
  if (c.thefts) out.thefts = c.thefts;
  if (c.tickets) out.tickets = c.tickets;
  if (c.pen) { out.pen = true; out.penSince = c.penSince || 0; }
  if (c.burgled) out.burgled = true;
  return out;
}

function plainCitizen(c) {
  const full = canonicalCitizen(c);
  const defaults = citizenDefaults();
  const o = {
    id: full.id, name: full.name, surname: full.surname, species: full.species,
    born: full.born, deathAge: full.deathAge, household: full.household,
  };
  for (const [key, value] of Object.entries(full)) {
    if (key in o || !(key in defaults)) continue;
    const fallback = defaults[key];
    if (Array.isArray(value)) {
      if (value.length) o[key] = value;
    } else if (value !== fallback) {
      o[key] = value;
    }
  }
  return o;
}

export function toPlain(world) {
  // Repeat the household address only for residents whose address differs.
  const homes=new Map(world.households.filter(h=>!h.gone).map(h=>[h.id,h.home]));
  const o = {
    version: world.version, justiceVersion: 2, citizenHomes: 1, seed: world.seed, seedNum: world.seedNum, w: world.w, h: world.h, tick: world.tick,
    cash: world.cash, rates: { ...world.rates }, start: world.start,
    valves: { ...world.valves }, festivalBonus: world.festivalBonus,
    citizens: world.citizens.filter((c) => !c.dead).map(c=>{const p=plainCitizen(c); if(c.home===homes.get(c.household))delete p.home; else p.home=c.home; return p;}),
    deaths: (world.deaths || []).map((entry) => Array.isArray(entry) ? entry.slice() : { ...entry }),
    households: world.households.filter((h) => !h.gone).map((h) => ({ id: h.id, members: h.members.slice(), home: h.home, species: h.species, surname: h.surname, arrived: h.arrived, notice: h.notice || 0, ...(h.companions ? { companions: true } : {}), ...(h.homed != null && h.homed !== h.arrived ? { homed: h.homed } : {}), ...(h.burnedAt != null ? { burnedAt: h.burnedAt } : {}) })), // companions (SPEC §7.2) only when true, homed only when it differs from arrived, burnedAt only when set (§7.4): a town without them saves and hashes as it did
    campers: world.campers.map((c) => ({ ...c })),
    nextId: world.nextId, nextHouseholdId: world.nextHouseholdId,
    ...(world.responses.length ? { responses:world.responses.map(r=>({...r,path:r.path.slice(),
      ...(r.stop ? {stop:{...r.stop,path:r.stop.path.slice(),
        ...(r.stop.impact ? {impact:{...r.stop.impact}} : {})}} : {})})) } : {}),
    ...(world.aid.dispatched ? { aid:JSON.parse(JSON.stringify(world.aid)) } : {}),
    events: JSON.parse(JSON.stringify({ ...world.events, log: world.events.log.slice(-200) })),
    ledger: { ...world.ledger },
    ...(world.meterVisits.length ? {meterVisits:world.meterVisits.map(month=>month.slice())} : {}),
    history: world.history.slice(),
    log: world.log.slice(),
    flags: JSON.parse(JSON.stringify(world.flags)),
    rng: { sim: world.rng.state, names: world.rngNames.state },
    friendCursor: world._friendCursor || 0,
    jobCursor: world._jobCursor || 0,
  };
  if (world.meatStats) o.meatStats = JSON.parse(JSON.stringify(world.meatStats));
  if (world.legacy?.length) o.legacy = world.legacy.slice();
  if (Object.keys(world.names || {}).length) o.names = { ...world.names };
  o.outside=world.outside;
  const safety=world.safety;
  if (safety.road || safety.rail || safety.trainCars || safety.carCrashes || Object.keys(safety.waits).length)
    o.safety={...safety,spots:{...safety.spots},trainSpots:{...safety.trainSpots},waits:{...safety.waits}};
  if (safety.carCrashes) o.safety.carSpots={...safety.carSpots};
  if (world.roadIncidents?.length) {
    const rows=packWrecks(world.roadIncidents);
    if(rows.length) o.roadWrecks=rows;
  }
  if (world.motorPositions && Object.keys(world.motorPositions).length) o.motorPositions={...world.motorPositions};
  if (o.safety && safety.rests) o.safety.rests=structuredClone(safety.rests);
  if (world.goods.runs.length || Object.keys(world.goods.inventory).length || world.goods.totals.railExports || world.goods.totals.roadExports)
    o.goods=JSON.parse(JSON.stringify(world.goods));
  if (world.greatWork) o.greatWork=structuredClone(world.greatWork);
  const yards=Object.entries(world.railYards);
  if (yards.length) o.railYards=Object.fromEntries(yards.map(([i,cars])=>[i,cars.slice()]));
  for (const k of TILE_ARRAYS) if (!optionalLayers.has(k) || world[k].some(Boolean)) o[k] = Array.from(world[k]);
  return o;
}

// A large map has over 300,000 layer entries, most of them empty. For
// browser slots store sparse layers as flat (index, value) pairs. Dense
// layers, exported files and the state hash keep their ordinary arrays.
export function save(world, { compact = false } = {}) {
  const data = toPlain(world);
  if (compact && world.w === LARGE_SIDE && world.h === LARGE_SIDE) {
    data.tileEdits = {};
    for (const k of TILE_ARRAYS) {
      const layer = data[k];
      if (!layer || k === "variant" || k === "terrain") continue;
      const base = k === "maxTier" ? 3 : 0;
      const pairs = [];
      for (let i = 0; i < layer.length; i++) if (layer[i] !== base) pairs.push(i, layer[i]);
      if (pairs.length * 3 >= layer.length) continue;
      data.tileEdits[k] = pairs;
      delete data[k];
    }
  }
  return JSON.stringify(data);
}

function unpack(data) {
  if (!data.tileEdits) return data;
  const n = LARGE_SIDE ** 2;
  if (data.w !== LARGE_SIDE || data.h !== LARGE_SIDE) throw new Error("Invalid map size for compact save");
  for (const [k, pairs] of Object.entries(data.tileEdits)) {
    if (!TILE_ARRAYS.includes(k) || Object.hasOwn(data, k) || !Array.isArray(pairs) || pairs.length % 2)
      throw new Error("Invalid map layer");
    const layer = new Array(n).fill(k === "maxTier" ? 3 : 0);
    for (let i = 0; i < pairs.length; i += 2) {
      const tile = pairs[i];
      if (!Number.isInteger(tile) || tile < 0 || tile >= n) throw new Error("Invalid tile index");
      layer[tile] = pairs[i + 1];
    }
    data[k] = layer;
  }
  delete data.tileEdits;
  return data;
}

export function exportSlot(json) {
  return json && json.includes('"tileEdits":') ? JSON.stringify(unpack(JSON.parse(json))) : json;
}

// The 13×13 site uses an independent part code with row-major offsets.
// Validate the entire reservation before any route uses a saved address.
function checkWorkSite(w,o) {
  const anchor=w.civic.indexOf(CIVIC.GREAT_WORK), side=CIVIC_SIDE.greatWork;
  const invalid=()=>{throw Error("Invalid Great Work footprint")};
  if (anchor<0) {
    if (o.greatWork!=null || w.civic.includes(CIVIC.GREAT_WORK_PART)) invalid();
    return;
  }
  const x=anchor%w.w,y=Math.floor(anchor/w.w);
  if (anchor!==o.greatWork?.site || x+side>w.w || y+side>w.h || !o.civicSize) invalid();
  let count=0;
  for (let i=0;i<w.civic.length;i++) {
    const code=w.civic[i];
    if (code!==CIVIC.GREAT_WORK && code!==CIVIC.GREAT_WORK_PART) continue;
    const dx=i%w.w-x, dy=Math.floor(i/w.w)-y;
    if (dx<0 || dy<0 || dx>=side || dy>=side || (i!==anchor && code!==CIVIC.GREAT_WORK_PART) ||
        o.civic[i]!==code || o.civicSize[i]!== (i===anchor ? side : dy*side+dx) ||
        w.terrain[i]!==TERRAIN.GRASS || w.road[i] || w.rail[i] || w.zone[i] || w.tier[i] || w.wall[i]) invalid();
    count++;
  }
  if (count!==side*side) invalid();
}

export function fromPlain(o) {
  const world = createWorld({ seed: o.seed, w: o.w, h: o.h });
  world.tick = o.tick;
  world.cash = o.cash;
  world.rates = { ...o.rates };
  world.start = o.start;
  world.valves = { ...world.valves, ...o.valves }; // an old save without M keeps the default 0
  world.festivalBonus = o.festivalBonus;
  // Validate the original numbers before Uint8Array.set could truncate
  // them. Concrete may have been poured around an existing tree.
  if (Object.hasOwn(o, "surface")) {
    if (!Array.isArray(o.surface) || o.surface.length !== world.surface.length) throw Error("Invalid surface layer");
    for (let i = 0; i < o.surface.length; i++) {
      const s = o.surface[i];
      if (s === SURFACE.GRASS) continue;
      const terrain = o.terrain?.[i];
      if ((s !== SURFACE.DIRT && s !== SURFACE.CONCRETE) ||
          (terrain !== TERRAIN.GRASS && terrain !== TERRAIN.TREE)) throw Error("Invalid surface layer");
    }
  }
  if (Object.hasOwn(o,"decoration") && (!Array.isArray(o.decoration) || o.decoration.length!==world.decoration.length ||
      o.decoration.some(v=>!Number.isInteger(v) || v<0 || v>DECORATION.FOUNTAIN))) throw Error("Invalid decoration layer");
  for (const k of TILE_ARRAYS) if (o[k] && k !== "use" && k !== "groundStation") world[k].set(o[k]);
  if (!o.rail) world.rail.fill(0);
  // Validate the original numbers against both rail layers before
  // packing them into bytes. No directions means only legacy platforms.
  validateGroundStations(world,o.groundStation);
  if (o.groundStation) world.groundStation.set(o.groundStation);
  validateElevated(world,o.elevated);
  checkWorkSite(world,o);
  // An older save has no path layer. Validate new path tiles against
  // the same mutually exclusive land uses as the construction tool.
  if (o.footpath && (o.footpath.length !== world.footpath.length ||
      o.footpath.some((v,i)=>v!==0 && (v!==1 || world.terrain[i] !== TERRAIN.GRASS ||
        world.road[i] || world.rail[i] || world.zone[i] || world.civic[i] || world.wall[i] || world.tier[i]))))
    throw Error("Invalid footpath layer");
  if (o.decoration?.some((v,i)=>v && (!world.footpath[i] || world.surface[i]!==SURFACE.CONCRETE ||
      world.elevated[i] || elevatedAnchor(world,i)>=0))) throw Error("Invalid decoration site");
  world.outside=Number.isInteger(o.outside) ? o.outside : legacyOutside(world);
  if (world.outside < -1 || world.outside>=world.rail.length) throw Error("Invalid outside connection");
  world.goods=readGoods(world,o.goods);
  world.safety=readSafety(world,o.safety);
  if (o.roadWrecks!==undefined) world.roadIncidents=readWrecks(world,o.roadWrecks);
  if (o.motorPositions!==undefined) {
    const rows=o.motorPositions, size=world.road.length;
    if (!rows || typeof rows!=="object" || Array.isArray(rows) || Object.keys(rows).length>64)
      throw Error("Invalid vehicle clock");
    for (const [key,pos] of Object.entries(rows)) {
      const [origin,driver,mid,n]=key.split("-").map(Number);
      if (![origin,driver,mid,n].every(i=>Number.isSafeInteger(i) && i>=0) ||
          [origin,driver,mid,n].join("-")!==key || origin>=size || mid>=size || n<2 || n>size*4 ||
          !Number.isSafeInteger(pos) || pos<0 || pos>=n*1e6) throw Error("Invalid vehicle clock");
    }
    world.motorPositions={...rows};
  }
  if (o.railYards!=null) {
    if (typeof o.railYards!=="object" || Array.isArray(o.railYards)) throw Error("Invalid rail yard data");
    for (const [i,cars] of Object.entries(o.railYards)) {
      if (!isRailYard(world.civic[i]) || ![CIVIC_SIDE.railYard,YARD_LENGTH].includes(world.civicSize[i]) ||
          !Array.isArray(cars) || !cars.length || cars.length>KNOBS.MAX_TRAINS ||
          cars.some((n,k)=>!Number.isInteger(n) || n<(k?1:0) || n>KNOBS.MAX_COACHES-(k?0:1))) throw Error("Invalid rail yard fleet");
      world.railYards[i]=cars.slice();
    }
  }
  // Old exports have no construction dates: begin observation now, never
  // invent decades of wear. Reject future/wrapped dates before typed coercion.
  for(let i=0;i<world.since.length;i++) {
    const n=o.since?.[i];
    world.since[i]=world.tier[i] ? (Number.isInteger(n)&&n>=0&&n<=world.tick+1?n:world.tick+1) : 0;
  }
  // Validate BEFORE Uint16 assignment: typed-array coercion would otherwise
  // turn an impossible imported 70000 into the plausible mask 4464.
  if (o.use) for (let i = 0; i < world.use.length && i < o.use.length; i++) world.use[i] = normalizeUse(o.use[i]);
  const homes=new Map((o.households||[]).map(h=>[h.id,h.home]));
  world.citizens = (o.citizens || []).map((c) => ({
    ...citizenDefaults(), ...c,
    ...(o.citizenHomes===1&&!Object.hasOwn(c,"home")?{home:homes.get(c.household)??-1}:{}),
    friends: (c.friends || []).slice(), life: (c.life || []).map((e) => e.slice()), path: null, stale: false,
  }));
  world.greatWork=validateGreatWork(world,o.greatWork);
  for (const c of world.citizens) if (!Number.isFinite(c.careBonus) || c.careBonus < 0 || c.careBonus > c.deathAge * KNOBS.HEALTH_BONUS_MAX) throw new Error("Invalid health bonus");
  for (const c of world.citizens) {
    if (!Number.isSafeInteger(c.tickets) || c.tickets < 0) throw new Error("Invalid traffic tickets");
    if (!Number.isInteger(c.treeMonths) || c.treeMonths < 0 || c.treeMonths > KNOBS.TREE_MONTHS) throw new Error("Invalid tree sighting");
    if (!Number.isInteger(c.parkMonths) || c.parkMonths < 0 || c.parkMonths > KNOBS.PARK_MONTHS) throw new Error("Invalid park visit");
    if (c.parkTrip != null) {
      const trip = c.parkTrip;
      if (!Array.isArray(trip) || trip.length !== 6 || !trip.every(k => Number.isSafeInteger(k) && k >= 0) ||
          trip.slice(0,3).some(k => k >= world.w * world.h) || trip[3] > world.tick ||
          !trip[4] || trip[4] > 2 * KNOBS.PARK_WALK || trip[5] >= (trip[1]===world.greatWork?.site ? world.greatWork.stage : 1)*KNOBS.LARGE_PARK_GUESTS) throw new Error("Invalid park trip");
      c.parkTrip = trip.slice();
    }
  }
  world.households = o.households.map((h) => ({ ...h, members: h.members.slice(), homed: h.homed ?? h.arrived })); // an old save's household took its home when it arrived, for all the push knows (SPEC §7.4)
  world.names = { ...(o.names || {}) };
  world.legacy = Array.isArray(o.legacy) ? o.legacy.filter((row) => typeof row === "string") : [];
  migrateLegacyNames(world);
  world.deaths = (o.deaths || []).map((entry) => Array.isArray(entry) ? entry.slice() : { ...entry });
  world.campers = o.campers.map((c) => ({ ...c }));
  locateCamps(world);
  world.nextId = o.nextId;
  world.nextHouseholdId = o.nextHouseholdId;
  // Legacy saves recorded total convictions, but not the theft count.
  // Recover only thefts actually present in their retained arrest history.
  if (!o.justiceVersion) for (const c of world.citizens) {
    if (c.thefts) continue;
    c.thefts = (o.events.arrests || []).filter(a => a.citizenId === c.id && !a.exonerated && ["burglary", "theft"].includes(a.cause)).length;
  }
  const jDefaults = world.events.justice;
  world.events = { ...world.events, ...o.events };
  if ("trafficStops" in world.events) world.events.trafficStops = readTrafficStops(world.events.trafficStops);
  world.responses = readResponses(world,o.responses);
  readAid(world,o.aid);
  if(world.events.governance){
    const g=world.events.governance;
    // `unlocked` is a legacy key (saves of 2026-09-12/13): tolerated, never read, never added — forcing it in
    // here put a key on a loaded city that the straight run lacked, and the save/load hash invariant broke.
    for(const [key,value] of Object.entries(g))if(key!=='unlocked'&&!POLICIES.some(p=>p.key===key&&p.options.some(([v])=>v===value)))throw Error('Invalid governance policy');
    world.events.governance={...g};
  }
  // A pending Butchers' licence or Scrubbers card survives a save: the offers are live again in a town with no
  // Governor (events.js); a governor's own governance op clears them.
  world.events.justice = { ...jDefaults, ...(o.events.justice || {}) }; // an old save without a counter keeps 0, never NaN
  world.ledger = { ...o.ledger };
  if (o.meterVisits != null) {
    if (!Array.isArray(o.meterVisits) || o.meterVisits.length > KNOBS.TICKS_PER_YEAR ||
        !o.meterVisits.every(month=>Array.isArray(month) && month.length<=world.w*world.h &&
          month.every(i=>Number.isInteger(i) && i>=0 && i<world.w*world.h)))
      throw Error("Invalid parking meter history");
    world.meterVisits=o.meterVisits.map(month=>month.slice());
  }
  world.history = o.history.slice();
  world.log = o.log.slice();
  world.flags = { ...o.flags };
  if (o.flags?.campaign) { // a hand-built save may carry no flags at all; the old spread tolerated that
    world.flags.campaign = readCampaign(o.flags.campaign,world);
  }
  world.rng = makeRng(o.rng.sim);
  world.rngNames = makeRng(o.rng.names);
  world._friendCursor = o.friendCursor || 0;
  world._jobCursor = o.jobCursor || 0;
  world.meatStats = o.meatStats ? JSON.parse(JSON.stringify(o.meatStats)) : null;
  rebuildDerived(world);
  restoreCivic(world,o.flags?.campaign?.civic===undefined);
  return world;
}

export function load(json) {
  return fromPlain(unpack(JSON.parse(json)));
}

/** Rebuild everything derived, in the order the tick expects. */
export function rebuildDerived(world) {
  rebuildMaps(world);
  clearZonedMeat(world); // a save from when meat was zoned: its halls close, in the identity (meat.js) — before the orphaned hall jobs go
  releaseOrphanJobs(world);
  world.roadsDirty = true;
  world.wallsDirty = true;
  recountRosters(world);
  // Paths first (deterministic), then fields (traffic reads paths).
  computeFields(world); // computes roadDist and the station links, so doorsOf and the commute search work
  // (No `doorsMoved` reset here: this runs on a world createWorld has just
  // made, so fields.markDoorsMoved has no previous signature to compare and
  // claims nothing by design. A line resetting the flag looked prudent and
  // could never fire - a mutant deleting it survived every check there is.)
  // EVERY COMMUTE, BY THE RULE AN OP USES. Neither `c.path` nor `c.stale` is
  // saved, and a city can be saved in the month of an edit (the autosave fires
  // when the tab is hidden). The live city then holds workers an op cut off:
  // no route, or a workplace repainted against them, flagged STALE so that the
  // next tick releases them (`replanStale`). This loop used to plan paths by
  // hand - no Use-line test, no flag - so the loaded city kept them on the
  // payroll with no commute, for months, and a player's "tortoises only" line
  // went unenforced after a reload. One rule, one function: flag them all and
  // let `replanStale` decide, holding jobs exactly as `ops.apply` does. It is
  // the weighted commute (use-zoning), never the unit BFS: a loaded city must
  // take the roads the live one took.
  for (const c of world.citizens) {
    if (c.dead || c.job < 0 || c.home < 0) continue;
    c.path = null;
    c.stale = true;
  }
  replanStale(world, { release: false });
  // The street trade (street.js) needs the routes computeFields just built; refreshLast's fields then carry its smell
  // and crime for the card. The first tick recomputes it from this same state, so nothing here can steer a month.
  computeStreet(world);
  // A loaded city reads complete at once (the play-tester saw placeholders
  // in the header until the first tick). `refreshLast` recomputes the fields
  // itself, so the paths rebuilt above are in the traffic it counts - there is
  // no second `computeFields` here, and a mutant deleting one proved it.
  refreshLast(world);
}

/** FNV-1a over the canonical state (everything but the input log and history). */
export function stateHash(world, { news = true } = {}) {
  const o = toPlain(world);
  o.citizens = world.citizens.filter((c) => !c.dead).map(canonicalCitizen);
  delete o.citizenHomes; // storage-only household address deduplication
  delete o.justiceVersion; // migration marker, not simulation state
  delete o.log;
  delete o.history;
  if (!news) delete o.events.log;
  if (o.outside===-1) delete o.outside; // preserve the identity of pre-rail towns
  // Part K adds empty, backward-compatible save fields without changing the
  // standing simulation hash. Once Parts B/H put state in them, it is hashed.
  if (!Object.keys(o.names || {}).length) delete o.names;
  if (!o.deaths.length) delete o.deaths;
  if (o.meat.every((n) => n === 0)) delete o.meat;
  if (o.meatStats) {
    const m = o.meatStats;
    const flows = [...Object.values(m.total || {}), ...Object.values(m.yearly || {}), ...Object.values(m.halls || {}).flatMap((x) => Object.values(x || {}))];
    const live = flows.some((n) => n !== 0) || Object.values(m.demand || {}).some((n) => n !== 0) || Object.values(m.dry || {}).some(Boolean) || (m.opening || 0) !== 0;
    if (!live) delete o.meatStats; // lazy all-zero H scaffolding does not redefine a pre-H city's identity
  }
  if (o.big.every((n) => n === 0)) delete o.big; // a town with no block yet hashes as it did before the blocks
  if (o.theme.every((n) => n === 0)) delete o.theme; // and one with no landmark as it did before the landmarks (SPEC §3c)
  if (o.cam.every((n) => n === 0)) delete o.cam; // and one with no camera as it did before the network (SPEC §9d)

  for (const c of o.citizens) if (!c.life?.length) delete c.life;
  const s = JSON.stringify(o);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** The simulation identity with the saved news feed removed (Part F proof). */
export function stateHashNoNews(world) {
  return stateHash(world, { news: false });
}

/**
 * PARKS HAVE NO WORKERS (the owner, 2026-09-07): the Large Park's twelve jobs
 * were a leftover from when the garden was the zoo, and civicJobs offers none
 * now. A city saved before that ruling may still hold animals whose job is a
 * park. They are let go here, silently and at once - a rule changed, nothing
 * happened to them, so no LOST_JOB chapter - before recountRosters counts the
 * staff and before the paths are rebuilt. Runs on every load; the sim never
 * mints a job at a site that offers none, so it is a no-op on a current city.
 * Returns how many were released, for the suite.
 */
export function releaseOrphanJobs(world) {
  let released = 0;
  for (const c of world.citizens) {
    // The works roster is counted just below this pass. The assignment
    // itself is the job, so its current staff count can still be zero.
    if (c.dead || c.job < 0 || c.job===world.greatWork?.site || jobsOf(world, c.job) > 0) continue;
    c.job = -1;
    c.path = null;
    c.hired = -1;
    released++;
  }
  return released;
}
