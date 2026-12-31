import { policy } from './governance.js';
// meat.js — stock, road/rail reach, pens and the hall's till. SPEC §9c.
//
// One unit is one body. All state-changing flows pass through addStock,
// takeStock or spoilStock, so the conservation identity can be audited:
// opening + bought + killed + convicted + PEN_YIELD·slaughtered - eaten - spoiled
// === stock. Routes are measured on fields.dial's real two-layer graph;
// freight walks roads at one step and rides any length of rail for ZERO
// measured steps. Property value never imports this module or reads a route.

import { KNOBS } from "./rules.js";
import { CIVIC, ZONE, anchorOf, footprintOf, capacityOf, absent, isMarket, isLargeMarket, civicAnchorOf, civicTiles, clearZoneTiles } from "./world.js";
import { WALK, TILE, dial, motorDoorsOf, nodePath } from "./fields.js";
import { DIET_OF } from "./species.js";
import { removeCitizen } from "./citizens.js";
import { KIND, remember } from "./life.js";
import { post } from "./budget.js";

const FLOW_KEYS = Object.freeze([
  "bought", "killed", "convicted", "slaughtered", "eaten", "spoiled",
  "penBought", "penReleased", "cartTrips", "cartPhysical", "cartWalk",
  "street", // units sold off the kerb (street.js) — already counted as killed and eaten; this says where
]);

const emptyFlow = () => Object.fromEntries(FLOW_KEYS.map((key) => [key, 0]));
const at = (world, i) => `(${i % world.w},${(i / world.w) | 0})`;
const nameOf = (c) => `${c.name} ${c.surname}`;
const ageYears = (world, c) => Math.floor((world.tick - c.born) / 12);

function stockSum(world) {
  let n = 0;
  for (let i = 0; i < world.meat.length; i++) n += world.meat[i];
  return n;
}

/** Lazily create the saved accounting record; an imported old stock is opening inventory. */
export function meatStats(world) {
  if (!world.meatStats) {
    world.meatStats = {
      opening: stockSum(world),
      openingPenned: world.citizens.reduce((n, c) => n + (!c.dead && c.pen ? 1 : 0), 0),
      total: emptyFlow(),
      year: Math.floor(world.tick / 12),
      yearly: emptyFlow(),
      halls: {},
      dry: {},
      demand: {},
    };
  }
  const s = world.meatStats;
  s.total = { ...emptyFlow(), ...(s.total || {}) };
  s.yearly = { ...emptyFlow(), ...(s.yearly || {}) };
  // Defensive migration for saves made during Part H development.  Derive
  // the oldest possible opening count without concealing a disappeared pen.
  if (!Number.isFinite(s.openingPenned)) {
    const penned = world.citizens.reduce((n, c) => n + (!c.dead && c.pen ? 1 : 0), 0);
    s.openingPenned = Math.max(0, penned + s.total.slaughtered + s.total.penReleased - s.total.penBought);
  }
  s.halls ||= {};
  s.dry ||= {};
  s.demand ||= {};
  return s;
}

function hallFlow(world, hall) {
  const s = meatStats(world);
  const key = String(hallAnchor(world, hall));
  return (s.halls[key] ||= emptyFlow());
}

function note(world, hall, kind, amount) {
  if (!amount) return;
  const s = meatStats(world);
  s.total[kind] = (s.total[kind] || 0) + amount;
  s.yearly[kind] = (s.yearly[kind] || 0) + amount;
  if (hall >= 0) {
    const h = hallFlow(world, hall);
    h[kind] = (h[kind] || 0) + amount;
  }
}

/** Roll the annual counters before any January transaction; returns last year's market line. */
export function beginMeatMonth(world) {
  const s = meatStats(world);
  const year = Math.floor(world.tick / 12);
  if (s.year === year) return null;
  const y = s.yearly;
  const supplied = y.bought + y.killed + y.convicted + y.slaughtered * KNOBS.PEN_YIELD;
  const line = `THE MARKET — ${supplied} units came in last year; ${y.eaten} sold, ${stockSum(world)} remain on the hooks.`;
  // A town without a hall has no market edition. This also leaves a pre-H
  // save with no markets byte-for-byte compatible across later year turns.
  const active = supplied > 0 || y.eaten > 0 || stockSum(world) > 0
    || world.zone.some((_, i) => isHall(world, i));
  if (active) world.events.log.push({ t: world.tick, id: "market", line });
  s.year = year;
  s.yearly = emptyFlow();
  s.halls = {};
  return active ? line : null;
}

/**
 * A standing hall is a MEAT MARKET's anchor above its bare site (docs/PROPOSAL-MEAT-MARKET-2026-09-26.md): the one
 * predicate every meat rule reads. Until 2026-09-26 it was a lot zoned M. Road access is a route concern, not existence.
 */
export function isHall(world, i) {
  if(policy(world,'meatTrade')==='prohibited')return false;
  if (!(i >= 0 && i < world.w * world.h)) return false;
  return isMarket(world.civic[i]) && world.tier[i] > 0 && !world.rubble[i] && !world.burning[i];
}

/**
 * Every hall's anchor, standing or burning — the instruments' one view of the
 * market (`tools/meatprobe.mjs`, `tools/playtest.mjs`), so that a probe reads
 * the same thing before and after the meat market moves from a zone to a
 * placed site. Read-only; nothing in the sim calls it.
 */
export function hallSites(world) {
  const out = [];
  for (let i = 0; i < world.w * world.h; i++) {
    if (isMarket(world.civic[i]) && world.tier[i] > 0) out.push(i);
  }
  return out;
}

// The original zoned markets used block offsets. A placed market uses
// civic offsets instead, including the eighty parts of the large hall.
export function hallAnchor(world, i) {
  if (world.civic[i] === CIVIC.PART) {
    const a = civicAnchorOf(world, i);
    if (isMarket(world.civic[a])) return a;
  }
  return anchorOf(world, i);
}
const stockTiles = (world, a) => isLargeMarket(world, a) ? civicTiles(world, a) : footprintOf(world, a);

/** Aggregate defensively over the footprint. Stock normally lives on its anchor. */
export function hallStock(world, hall) {
  const a = hallAnchor(world, hall);
  let stock = 0;
  for (const i of stockTiles(world, a)) stock += world.meat[i] || 0;
  return stock;
}

const roomScale = (world, hall) => world && isLargeMarket(world, hall) ? KNOBS.LARGE_MARKET_SCALE : 1;
// A caller with no site is asking for the original 3×3 market capacity.
export const hallCapacity = (world, hall) => KNOBS.MEAT_CAP * roomScale(world, hall);

function penCount(world, hall) {
  const a = hallAnchor(world, hall);
  let n = 0;
  for (const c of world.citizens) if (!c.dead && c.pen && hallAnchor(world, c.heldAt) === a) n++;
  return n;
}

function releasePen(world, c) {
  const hall = hallAnchor(world, c.heldAt);
  note(world, hall, "penReleased", 1);
  c.pen = false;
  c.penSince = 0;
  c.held = 0;
  c.heldAt = -1;
}

/** Invalid/down-tiered halls deterministically shed excess animals alive. */
function reconcilePens(world) {
  const byHall = new Map();
  for (const c of world.citizens) {
    if (c.dead || !c.pen) continue;
    const hall = hallAnchor(world, c.heldAt);
    if (!isHall(world, hall)) { releasePen(world, c); continue; }
    let list = byHall.get(hall);
    if (!list) byHall.set(hall, (list = []));
    list.push(c);
  }
  for (const [hall, list] of byHall) {
    list.sort((a, b) => (a.penSince || 0) - (b.penSince || 0) || a.id - b.id);
    for (let i = penCapacity(world, hall); i < list.length; i++) releasePen(world, list[i]);
  }
}

/** Pens by what the market's stage stands for: a stall's 2, a hall's 4, a cold store's 8 (KNOBS.MARKET_TIER). */
export function penCapacity(world, hall) {
  const a = hallAnchor(world, hall);
  const tier = KNOBS.MARKET_TIER[world.tier[a]] || 0;
  return (KNOBS.PEN_CAP[tier] || 0) * roomScale(world, a);
}

/** Derived route caches are never saved or hashed. */
export function resetMeatRoutes(world) {
  world._meatReachTick = world.tick;
  world._meatReach = new Map();
}

function routeLimit(world, max) {
  if (!Number.isFinite(max)) return world.w * world.h * WALK;
  return Math.max(0, Math.floor(max * WALK));
}

function routeResult(world, prev, door, hall, cost) {
  const path = nodePath(world, prev, door);
  return Object.freeze({
    hall,
    door,
    from: path.length ? path[0] & TILE : -1, // the door the cart actually left by
    walkSteps: cost / WALK,
    physicalSteps: Math.max(0, path.length - 1),
    path,
  });
}

function hallCandidates(world, opts) {
  const byDoor = new Map();
  // Many homes ask this each month. Look up actual market anchors before
  // testing supply rules, instead of checking trade policy on open land.
  const sites = world.civic;
  for (let hall = sites.indexOf(CIVIC.MARKET); hall >= 0; hall = sites.indexOf(CIVIC.MARKET, hall + 1)) {
    if (!isHall(world, hall)) continue;
    if (opts.space && hallStock(world, hall) >= hallCapacity(world, hall)) continue;
    if (opts.penSpace && penCount(world, hall) >= penCapacity(world, hall)) continue;
    // Every side of the hall is a loading bay (SPEC 6c): the cart takes the
    // one nearest wherever it is coming from. An unserved hall has no doors.
    for (const door of motorDoorsOf(world, hall)) {
      let list = byDoor.get(door);
      if (!list) byDoor.set(door, (list = []));
      list.push(hall);
    }
  }
  // The lists come out in anchor order already - the loop above walks `hall`
  // from 0 upward - so this sort cannot currently reorder anything, and a
  // mutant deleting it lives. It stays because "ties are settled by hall
  // anchor, never by discovery order" is the CLAIM, and the day that loop
  // stops being a raster scan is the day the claim would quietly stop being
  // true. Named here rather than left looking load-bearing.
  for (const list of byDoor.values()) list.sort((a, b) => a - b);
  return byDoor;
}

/**
 * Nearest hall from a lot on the real road/station/rail graph. Only WALK
 * edges count toward `max`; board, alight and every rail edge cost zero.
 * Ties are settled by hall anchor, never by discovery order.
 */
export function hallReach(world, lot, max = KNOBS.MEAT_ROAD, opts = {}) {
  const from = motorDoorsOf(world, lot);
  if (!from.length) return null;
  if (world._meatReachTick !== world.tick || !world._meatReach) resetMeatRoutes(world);
  const key = `${lot}|${Number.isFinite(max) ? max : "inf"}|${opts.space ? 1 : 0}|${opts.penSpace ? 1 : 0}`;
  if (world._meatReach.has(key)) return world._meatReach.get(key);
  const candidates = hallCandidates(world, opts);
  if (!candidates.size) {
    world._meatReach.set(key, null);
    return null;
  }
  let bestHall = -1;
  let bestDoor = -1;
  let bestCost = Infinity;
  const { prev } = dial(world, null, from, routeLimit(world, max), (tile, cost) => {
    if (cost > bestCost) return true;
    const halls = candidates.get(tile);
    if (!halls) return false;
    const hall = halls[0];
    if (cost < bestCost || (cost === bestCost && hall < bestHall)) {
      bestCost = cost;
      bestHall = hall;
      bestDoor = tile;
    }
    return false;
  }, { railCost: KNOBS.MEAT_RAIL_COST, neutral: true });
  const result = bestHall < 0 ? null : routeResult(world, prev, bestDoor, bestHall, bestCost);
  world._meatReach.set(key, result);
  return result;
}

/** The H route to a chosen hall, used to carry a body from a neighbour's door. */
export function routeToHall(world, lot, hall, max = KNOBS.MEAT_ROAD) {
  hall = hallAnchor(world, hall);
  if (!isHall(world, hall)) return null;
  const from = motorDoorsOf(world, lot);
  const to = new Set(motorDoorsOf(world, hall));
  if (!from.length || !to.size) return null;
  let end = -1;
  const { dist, prev } = dial(world, null, from, routeLimit(world, max), (tile) => (to.has(tile) ? ((end = tile), true) : false),
    { railCost: KNOBS.MEAT_RAIL_COST, neutral: true });
  if (end < 0) return null;
  return routeResult(world, prev, end, hall, dist[end]);
}

function addStock(world, hall, source, units) {
  hall = hallAnchor(world, hall);
  if (!isHall(world, hall) || !(units > 0)) return 0;
  const have = hallStock(world, hall);
  const accepted = Math.max(0, Math.min(units, hallCapacity(world, hall) - have));
  const spoiled = units - accepted;
  // A doorstep buyer refuses a body when the hooks are full: rejected
  // natural/killing/convict supply is not a flow at all. A grown pen animal
  // cannot be refused after slaughter, so its full yield is supply and any
  // overflow is explicit spoilage in the conservation equation.
  // The public source counter counts animals. A slaughtered adult is one
  // source animal whose declared yield is PEN_YIELD units; this keeps the
  // conservation equation visibly `+ PEN_YIELD × slaughtered`.
  note(world, hall, source, source === "slaughtered" ? units / KNOBS.PEN_YIELD : accepted);
  if (accepted) {
    world.meat[hall] += accepted;
    meatStats(world).dry[String(hall)] = false; // even if demand empties it later this month, that is a new dry spell
  }
  if (spoiled && source === "slaughtered") note(world, hall, "spoiled", spoiled);
  resetMeatRoutes(world); // a full hall is no longer a supply candidate
  return accepted;
}

function takeStock(world, hall, units) {
  hall = hallAnchor(world, hall);
  meatStats(world); // capture opening inventory before the first subtraction
  const n = Math.max(0, Math.min(world.meat[hall] || 0, Math.floor(units)));
  if (!n) return 0;
  world.meat[hall] -= n;
  note(world, hall, "eaten", n);
  resetMeatRoutes(world);
  return n;
}

function spoilStock(world, hall, amount = hallStock(world, hall)) {
  hall = hallAnchor(world, hall);
  const n = Math.max(0, Math.floor(amount));
  if (!n) return 0;
  meatStats(world); // capture opening inventory before the first destructive transition
  for (const i of stockTiles(world, hall)) world.meat[i] = 0;
  note(world, hall, "spoiled", n);
  resetMeatRoutes(world);
  return n;
}

function queueTrip(world, kind, route, extra = {}) {
  if (!route) return;
  const trips = world.meatTrips || (world.meatTrips = []);
  const trip = {
    id: world.tick * 256 + trips.length,
    kind,
    hall: route.hall,
    from: route.from,
    walkSteps: route.walkSteps,
    physicalSteps: route.physicalSteps,
    path: Array.from(route.path),
    ...extra,
  };
  trips.push(trip);
  note(world, route.hall, "cartTrips", 1);
  note(world, route.hall, "cartPhysical", route.physicalSteps);
  note(world, route.hall, "cartWalk", route.walkSteps);
}

/**
 * A killing sold OFF THE KERB (street.js): killed and eaten the same month, so it holds no stock and the identity
 * stands as written — inflow +1, eaten +1. Nobody pays the mayor; the "street" counter says where it went.
 */
export function streetSale(world) {
  meatStats(world); // capture opening inventory before the first flow
  note(world, -1, "killed", 1);
  note(world, -1, "eaten", 1);
  note(world, -1, "street", 1);
}

/** Put a killing or convicted sale into stock exactly once. */
export function receiveMeat(world, hall, source, units = 1) {
  return addStock(world, hall, source, units);
}

/** Release pens and account for every unit when a hall is razed. */
export function closeHall(world, hall) {
  hall = hallAnchor(world, hall);
  const spoiled = spoilStock(world, hall);
  let released = 0;
  for (const c of world.citizens) {
    if (c.dead || !c.pen || hallAnchor(world, c.heldAt) !== hall) continue;
    releasePen(world, c);
    released++;
  }
  resetMeatRoutes(world);
  return { spoiled, released };
}

/**
 * A save made while meat was ZONED (before 2026-09-26): its halls close on load through the path a bulldozer takes —
 * stock spoiled, penned animals home alive, both inside the identity meatBalance() audits — and their lots become
 * plain ground. The owner accepted that such saves break ("it will break the saves, but thats ok"); this keeps the
 * rest of the town (docs/PROPOSAL-MEAT-MARKET-2026-09-26.md A.7). A no-op on any city saved since. Returns the halls closed.
 */
export function clearZonedMeat(world) {
  const n = world.w * world.h;
  let halls = 0;
  let zoned = false;
  for (let i = 0; i < n; i++) {
    if (world.zone[i] !== ZONE.M) continue;
    zoned = true;
    if (anchorOf(world, i) === i && world.tier[i] > 0) { closeHall(world, i); halls++; }
  }
  if (!zoned) return 0;
  for (let i = 0; i < n; i++) if (world.zone[i] === ZONE.M && world.meat[i]) spoilStock(world, i, world.meat[i]); // a stray unit on a part or a bare lot, accounted all the same
  clearZoneTiles(world, ZONE.M); // the ground itself is world.js's to write, at load as at worldgen
  if (halls) {
    const line = `THE MEAT MARKETS — this city was saved when meat was zoned: its ${halls} hall${halls === 1 ? "" : "s"} closed, the stock spoiled and the penned animals went home. Meat is placed now — a Meat market, key 4.`;
    world.events.log.push({ t: world.tick, id: "market", line });
  }
  resetMeatRoutes(world);
  return halls;
}

/**
 * Before birthdays, a penned animal reaching 16 yields two units instead of
 * being released or splitting its household. An invalid hall frees it alive.
 */
export function penMaturityTick(world) {
  const notices = [];
  // Do this before birthdays and slaughter: a hall that lost a storey cannot
  // temporarily retain more animals than its new capacity.
  reconcilePens(world);
  for (const c of world.citizens.slice()) {
    if (c.dead || !c.pen) continue;
    const hall = hallAnchor(world, c.heldAt);
    if (!isHall(world, hall)) {
      releasePen(world, c);
      continue;
    }
    if ((c.held || 0) > world.tick) continue;
    const family = world.hhById.get(c.household)?.members.filter((id) => id !== c.id) || [];
    const since = 2000 + Math.floor((c.penSince ?? world.tick) / 12);
    const line = `THE PEN — ${nameOf(c)}, raised at the hall at ${at(world, hall)} since ${since}, went to market this morning.`;
    addStock(world, hall, "slaughtered", KNOBS.PEN_YIELD);
    for (const id of family) {
      const member = world.byId.get(id);
      if (member && !member.dead) remember(world, member, KIND.LOST_CHILD, c.id);
    }
    removeCitizen(world, c, "slaughtered");
    world.events.log.push({ t: world.tick, id: "pen", line, links: [c.id] });
    notices.push(line);
  }
  return notices;
}

/** Consolidate block inventory and account for stock on anything no longer a hall. */
function normalizeStock(world) {
  const stats = meatStats(world);
  const stock = new Map();
  let changed = false;
  for (let i = 0; i < world.meat.length; i++) {
    const units = world.meat[i];
    if (!units) continue;
    const hall = hallAnchor(world, i);
    if (!isHall(world, hall)) {
      world.meat[i] = 0;
      note(world, hall, "spoiled", units);
      changed = true;
      continue;
    }
    stock.set(hall, (stock.get(hall) || 0) + Number(units));
    world.meat[i] = 0; // sum in Number space first: Uint16 must never wrap while parts merge
    if (i !== hall) changed = true;
  }
  for (const [hall, units] of stock) {
    const kept = Math.min(hallCapacity(world, hall), units);
    world.meat[hall] = kept;
    if (units > kept) { note(world, hall, "spoiled", units - kept); changed = true; }
  }
  // Fire, rubble, decay, a lost storey and hand-edited saves can invalidate
  // a pen or shrink its capacity without going through ops.closeHall.
  const released = stats.total.penReleased;
  reconcilePens(world);
  if (changed || stats.total.penReleased !== released) resetMeatRoutes(world);
}

// A dispatched market cart is already at the casualty. Credit only its
// own hall, without scheduling another walker or a second collection.
export function receiveAccident(world,hall) {
  if (!addStock(world,hall,"bought",1)) return false;
  post(world,"cut",KNOBS.MEAT_PRICE);
  note(world,hall,"cartTrips",1);
  return true;
}

/** The collection starts on the actual crash tile, never at the home.
 * Only a legal, reachable market with space can dispatch the cart. */
export function purchaseAccident(world,tile,body) {
  if (!world.road[tile] || world.burning[tile] || world.flooded[tile]) return -1;
  const route=hallReach(world,tile,KNOBS.MEAT_ROAD,{space:true});
  if (!route || route.from!==tile || !addStock(world,route.hall,"bought",1)) return -1;
  post(world,"cut",KNOBS.MEAT_PRICE);
  queueTrip(world,"body",route,{subject:body});
  return route.hall;
}

function buyNaturalDeaths(world) {
  const notices = [];
  if (KNOBS.MEAT_BUY_P <= 0) return notices;
  for (const body of world.naturalDeaths || []) {
    const route = hallReach(world, body.home, KNOBS.MEAT_ROAD, { space: true });
    if (!route || (KNOBS.MEAT_BUY_P < 1 && !world.rng.chance(KNOBS.MEAT_BUY_P))) continue;
    if (!addStock(world, route.hall, "bought", 1)) continue;
    post(world, "cut", KNOBS.MEAT_PRICE);
    const line = `BOUGHT — the cart from the hall at ${at(world, route.hall)} called at ${at(world, body.home)} for ${body.name}.`;
    world.events.log.push({ t: world.tick, id: "bought", line, links: [body.id] });
    notices.push(line);
    queueTrip(world, "body", route, { subject: body });
  }
  return notices;
}

function buyPens(world) {
  const notices = [];
  if (KNOBS.PEN_BUY_P <= 0) return notices;
  for (const hh of world.households) {
    if (hh.gone || hh.home < 0 || !["pig", "cow"].includes(hh.species)) continue;
    if (world.occupants[hh.home] < capacityOf(world, hh.home)) continue;
    const cubs = hh.members.map((id) => world.byId.get(id)).filter((c) => c && !c.dead && !c.pen && !absent(world, c) && ageYears(world, c) < KNOBS.ADULT_AGE && ["pig", "cow"].includes(c.species)) // livestock only: a wedding (SPEC §7.2) can put a cat cub under a pig roof
      .sort((a, b) => ageYears(world, b) - ageYears(world, a) || a.id - b.id);
    if (!cubs.length) continue;
    const route = hallReach(world, hh.home, KNOBS.MEAT_ROAD, { penSpace: true });
    if (!route || (KNOBS.PEN_BUY_P < 1 && !world.rng.chance(KNOBS.PEN_BUY_P))) continue;
    const c = cubs[0];
    c.pen = true;
    c.penSince = world.tick;
    c.heldAt = route.hall;
    c.held = c.born + KNOBS.ADULT_AGE * 12;
    note(world, route.hall, "penBought", 1);
    post(world, "cut", KNOBS.PEN_PRICE);
    const line = `THE PEN — ${nameOf(c)}, ${ageYears(world, c)}, was bought from the ${hh.surname} family for the hall at ${at(world, route.hall)}.`;
    world.events.log.push({ t: world.tick, id: "pen", line, links: [c.id] });
    notices.push(line);
    queueTrip(world, "pen", route, { citizen: c.id, subject: { id: c.id, name: nameOf(c), species: c.species } });
    resetMeatRoutes(world);
  }
  return notices;
}

function eat(world) {
  const customers = new Map();
  for (const c of world.citizens) {
    if (c.dead || c.home < 0 || absent(world, c) || DIET_OF[c.species] !== "carn") continue;
    const route = hallReach(world, c.home);
    if (route) customers.set(route.hall, (customers.get(route.hall) || 0) + 1);
  }
  const s = meatStats(world);
  for (let hall = 0; hall < world.meat.length; hall++) {
    if (!isHall(world, hall)) continue;
    const key = String(hall);
    const demand = (s.demand[key] || 0) + (customers.get(hall) || 0) * KNOBS.MEAT_EAT;
    const wanted = Math.floor(demand + 1e-9);
    s.demand[key] = demand - wanted;
    const sold = takeStock(world, hall, wanted);
    if (sold) {
      const gross = sold * KNOBS.MEAT_SALE;
      post(world, world.events.licence ? "tax" : "cut", world.events.licence ? gross * world.rates.C / 100 : gross);
    }
  }
}

function dryNotices(world) {
  const out = [];
  const s = meatStats(world);
  // Read the final roster once, including purchases made this month. A pen
  // can be attached to any part of the site, including a Grand market corner.
  const occupied = new Set();
  for (const c of world.citizens) if (c.pen && !c.dead) occupied.add(hallAnchor(world, c.heldAt));
  for (let hall = 0; hall < world.meat.length; hall++) {
    const key = String(hall);
    if (!isHall(world, hall)) { delete s.dry[key]; delete s.demand[key]; continue; }
    if (occupied.has(hall) || hallStock(world, hall) > 0) { s.dry[key] = false; continue; }
    if (s.dry[key]) continue;
    s.dry[key] = true;
    const line = `EMPTY HOOKS — the market at ${at(world, hall)} has no fresh cuts and its pens are empty.`;
    world.events.log.push({ t: world.tick, id: "empty-hooks", line });
    out.push(line);
  }
  return out;
}

/** One month after justice: normalize, buy bodies/cubs, sell meals, report. */
export function meatTick(world) {
  normalizeStock(world);
  const notices = [...buyNaturalDeaths(world), ...buyPens(world)];
  eat(world);
  notices.push(...dryNotices(world));
  return notices;
}

export function hallYear(world, hall) {
  return { ...emptyFlow(), ...(world.meatStats?.halls?.[String(hallAnchor(world, hall))] || {}) };
}

export function meatCensus(world) {
  const s = world.meatStats || { yearly: emptyFlow() };
  let penned = 0;
  for (const c of world.citizens) if (!c.dead && c.pen) penned++;
  return {
    meatOnHand: stockSum(world),
    meatSold: s.yearly.eaten,
    meatBought: s.yearly.bought,
    meatKilled: s.yearly.killed,
    meatConvicted: s.yearly.convicted,
    meatSlaughtered: s.yearly.slaughtered * KNOBS.PEN_YIELD,
    penned,
  };
}

export function meatBalance(world) {
  const s = meatStats(world);
  const inflow = s.total.bought + s.total.killed + s.total.convicted + s.total.slaughtered * KNOBS.PEN_YIELD;
  const stock = stockSum(world);
  const expected = s.opening + inflow - s.total.eaten - s.total.spoiled;
  const penned = world.citizens.reduce((n, c) => n + (!c.dead && c.pen ? 1 : 0), 0);
  const penExpected = s.openingPenned + s.total.penBought - s.total.slaughtered - s.total.penReleased;
  return {
    opening: s.opening, inflow, eaten: s.total.eaten, spoiled: s.total.spoiled, stock, expected,
    openingPenned: s.openingPenned, penBought: s.total.penBought, slaughtered: s.total.slaughtered,
    penReleased: s.total.penReleased, penned, penExpected,
    ok: expected === stock, penOk: penExpected === penned,
  };
}
