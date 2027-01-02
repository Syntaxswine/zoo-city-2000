import { releaseJob as releaseGovernanceJob } from './citizens.js';
import { governancePlan } from './governance.js';
import { recordCivicAction } from "./civic-progress.js";
// ops.js — every player action, logged, costed, undoable. SPEC §11, §15.
//
// The renderer/input layer builds an op; `apply` validates it, charges the
// treasury through budget.post (the only cash path), records it in
// world.log with the tick (the input log check.mjs replays), and keeps a
// one-step snapshot for `undo`. The Options cheat is an op too ("cheat"):
// a lump posted under its own ledger key, logged, replayed, never undone.

import { campAt } from "./camps.js";
import { groundStationAt, groundStationCenter, groundStationPlan } from "./ground-station.js";
import { buildingSnapshot, syncBuildingAge } from "./building-age.js";
import { lockedReason, floodplain, computeInfrastructure } from "./progression.js";
import { parkingGate, parkingStrip } from "./parking.js";
import { KNOBS } from "./rules.js";
import { elevatedAnchor, platformProblem, platformTiles, underpassBlocked } from "./elevated.js";
import { canLayFootpath, isPavedGround, plazaTiles } from "./sidewalk.js";
import { yardLayout, yardInfo, quoteOrder, orderStock } from "./rail-fleet.js";
import { setTerrain, DECORATION, TERRAIN, SURFACE, ROAD, ZONE, CIVIC, CIVIC_SIDE, CIVIC_OF_KIND, isWaterGarden, isRailYard, idx, inBounds, anchorOf, footprintOf, civicAnchorOf, civicTiles, isMarket, marketKind, isParkingStrip } from "./world.js";
import { post, canSpend, exitReceivership, yearlyFigures } from "./budget.js";
import { computeUtilities } from "./utilities.js";
import { createGreatWork, setGreatWork } from "./great-work.js";
import { clearLot, invalidatePaths, releaseJob, replanStale, compact } from "./citizens.js";
import { policeAction } from "./police-actions.js";
import { resolveChoice } from "./events.js";
import { refreshLast } from "./tick.js";
import { computeOcclusion } from "./reach.js";
import { computeLandValue, computeRoadDist, computeStationDoors, touchesRoad, computeCamCover, computeKnowledgeCulture, computeFields, computeCoverage } from "./fields.js";
import { closeHall, hallAnchor, hallStock, resetMeatRoutes } from "./meat.js";
import { computeStreet } from "./street.js";
import { computeClass } from "./wealth.js";
import { clampUse } from "./use.js";
import { expandedCity } from "./expand.js";

const C = KNOBS.COST;
const ground = { grass: SURFACE.GRASS, dirt: SURFACE.DIRT, concrete: SURFACE.CONCRETE };
const furniture = { bench: DECORATION.BENCH, flowers: DECORATION.FLOWERS, fountain: DECORATION.FOUNTAIN };

function rect(world, op) {
  const x0 = Math.max(0, Math.min(op.x0, op.x1));
  const x1 = Math.min(world.w - 1, Math.max(op.x0, op.x1));
  const y0 = Math.max(0, Math.min(op.y0, op.y1));
  const y1 = Math.min(world.h - 1, Math.max(op.y0, op.y1));
  const out = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push(y * world.w + x);
  return out;
}

const isBuilt = (world, i) => world.tier[i] > 0 || world.burning[i] || world.rubble[i];
// Platform wings still carry ordinary through track. They cannot also
// carry a crossing, a tunnel or the centre line of a railway yard.
const onPlatform = (w, i) => w.rail[i] === 2 || (w.rail[i] === 1 && groundStationCenter(w,i) >= 0);

// A brush skips occupied squares, but can change the finish of a footpath.
// The preview can query one square without constructing the whole drag.
export function canPaint(w, i, camps) {
  return Number.isInteger(i) && (w.terrain[i] === TERRAIN.GRASS || w.terrain[i] === TERRAIN.TREE) &&
    !w.zone[i] && !w.civic[i] && !w.big[i] && !isBuilt(w, i) && !w.flooded[i] &&
    !w.road[i] && !w.rail[i] && !w.wall[i] && !w.cam[i] && !w.decoration[i] &&
    !w.elevated[i] && elevatedAnchor(w, i) < 0 && !(camps ? camps.has(i) : campAt(w, i));
}

// ---- the level crossing (SPEC §7.9) ---------------------------------------
// Test the whole drag. A straight rail can cross up to three parallel
// road strips. A seam is only internal when the adjacent strip continues
// on both sides of the railway. Stubs, bends and side streets still fail.
const CROSS_REASON = "a crossing must be square-on — a straight road across a straight line";
const M_N = 1, M_E = 2, M_S = 4, M_W = 8;
const M_NS = M_N | M_S, M_EW = M_E | M_W;

/** The 4-bit mask of `layer` round tile i (N=1 E=2 S=4 W=8), counting the tiles in `also` as present. */
export function maskAround(world, layer, also, i) {
  const { w, h } = world;
  const tx = i % w;
  const ty = (i / w) | 0;
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && (layer[y * w + x] !== 0 || (also !== null && also.has(y * w + x)));
  return (on(tx, ty - 1) ? M_N : 0) | (on(tx + 1, ty) ? M_E : 0) | (on(tx, ty + 1) ? M_S : 0) | (on(tx - 1, ty) ? M_W : 0);
}

/** Square-on: both runs straight, on different axes. The whole rule, in one line. */
export function squareOn(roadMask, railMask) {
  return (roadMask === M_NS && railMask === M_EW) || (roadMask === M_EW && railMask === M_NS);
}

/**
 * Could this tile carry a road AND a line at all, whatever the masks say?
 * The whole rule in one place, so it reads the same from either op. Each op
 * reaches only part of it — the road op meets a tunnel (`wall`) and a station
 * (`rail` 2), the rail op meets a tunnel — and refuses water, chalk, a civic
 * and a building on its own line above; the rest is this predicate saying the
 * rule out loud rather than leaving it to be inferred from two other lists.
 */
function crossable(world, i) {
  return world.terrain[i] !== TERRAIN.WATER && world.road[i] !== ROAD.BRIDGE && !world.wall[i] && !onPlatform(world,i) && !world.civic[i] && !world.zone[i] && !isBuilt(world, i);
}

/**
 * Judge the crossings a drag would make AND the crossings it would disturb,
 * on the drag's OWN result. `laying` is "road" or "rail" — the layer this op
 * puts down; `lay` is every tile it will put it on, and counts toward THAT
 * layer's mask. Returns the tiles to drop:
 *   - a tile that becomes a crossing which is not square-on, and
 *   - a tile whose new arm would leave a NEIGHBOURING crossing crooked.
 * A crossing the bulldozer has already left crooked is judged the same way:
 * beside it, the only ops allowed are the ones that make it square-on again,
 * and one press of the bulldozer on the crossing itself clears the line.
 * Every mask is read from the surviving set, and the whole CANDIDATE list is
 * re-judged each round until the answer settles. It has to be a fixpoint over
 * the candidates and not one downward pass: the first draft judged one round
 * and threw away a perfectly square-on crossing, because the L-drag's other
 * leg — refused for running ALONG the line — had put a phantom third arm on
 * it, and a tile refused in round one was never looked at again. Re-judging
 * lets a tile come BACK once the sibling that condemned it has gone.
 *
 * Legality is not monotone in the set (a tile can turn a neighbour's stub
 * into a straight run, or a straight run into a T), so a pair of candidates
 * could in principle flip each other for ever. `CROSS_ROUNDS` caps it, and
 * whatever set the loop ends on is then pruned DOWNWARD, which only ever
 * removes and so always terminates. `lay` is left holding the survivors and
 * the tiles taken out of it are returned.
 */
const CROSS_ROUNDS = 8;

function refuseCrossings(world, lay, laying) {
  const candidates = [...lay];
  const { w, h } = world;
  /** Would tile i be legal if the op laid exactly `set`? */
  const legal = (i, set) => {
    const alsoRoad = laying === "road" ? set : null;
    const alsoRail = laying === "rail" ? set : null;
    const ok = j => {
      const tracks=maskAround(world,world.rail,alsoRail,j);
      const roads=maskAround(world,world.road,alsoRoad,j);
      if (squareOn(roads,tracks)) return true;
      const run=tracks===M_NS ? M_EW : tracks===M_EW ? M_NS : 0;
      if (!run || (roads&run)!==run) return false;
      const d=tracks===M_NS ? w : 1;
      let strips=1;
      for (const dir of [-d,d]) {
        let t=j;
        while (true) {
          const next=t+dir;
          if (next<0 || next>=w*h || (d===1 && Math.floor(next/w)!==Math.floor(j/w)) ||
              !world.road[next] && !alsoRoad?.has(next)) break;
          if (++strips>3 || (world.road[next] && world.road[next]!==ROAD.ROAD) ||
              !crossable(world,next) || (maskAround(world,world.road,alsoRoad,next)&run)!==run ||
              (!world.rail[next] && !alsoRail?.has(next)) ||
              maskAround(world,world.rail,alsoRail,next)!==tracks) return false;
          t=next;
        }
      }
      return true;
    };
    const other = laying === "road" ? world.rail[i] : world.road[i];
    if (other && !ok(i)) return false; // it would be a crossing, and not square-on
    const tx = i % w;
    const ty = (i / w) | 0;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const x = tx + dx;
      const y = ty + dy;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const j = y * w + x;
      if (world.road[j] && world.rail[j] && !ok(j)) return false; // it would leave a crossing crooked
    }
    return true;
  };
  let cur = new Set(candidates); // NOT `lay` — the loop can break on round 0, and the rebuild below clears it
  for (let round = 0; round < CROSS_ROUNDS; round++) {
    const next = new Set(candidates.filter((i) => legal(i, cur)));
    if (next.size === cur.size && candidates.every((i) => next.has(i) === cur.has(i))) break;
    cur = next;
  }
  for (;;) { // whatever it settled on, make it stable: this only removes
    const bad = candidates.filter((i) => cur.has(i) && !legal(i, cur));
    if (!bad.length) break;
    for (const i of bad) cur.delete(i);
  }
  lay.clear();
  for (const i of candidates) if (cur.has(i)) lay.add(i);
  return candidates.filter((i) => !cur.has(i));
}

// A tile snapshot cannot restore stock, jobs or custody. Include pens
// attached to a secondary entrance, as closeHall and penCount do.
function busyCivic(world, a) {
  if (isMarket(world.civic[a]) && (world.staff[a] || hallStock(world, a))) return true;
  if (world.greatWork?.site===a && world.citizens.some(c=>c.parkTrip?.[1]===a)) return true;
  return world.citizens.some(c => !c.dead && (c.job === a ||
    (c.held > world.tick && c.heldAt === a) || (c.pen && hallAnchor(world, c.heldAt) === a)));
}

// Resolve the two forms before checking the site. Quotes, undo and the log
// must all use the same footprint, including for a density-based request.
function resolveMarket(op) {
  if (op.kind !== "market" || op.density === 1) return op;
  const kind = marketKind(op.kind, op.density);
  return kind === "largeMarket" ? { kind, tx: op.tx, ty: op.ty } : { ...op, density: 1 };
}

// Only construction accepts these frontages. A paved path remains pedestrian
// and a parking court never becomes a through road. Query the live perimeter
// so repainting a path or undoing a lot also updates the paused preview.
function frontageAt(w,i) {
  if (w.footpath[i] && isPavedGround(w,i)) return "plaza";
  if (!w.civic[i]) return;
  const c=w.civic[civicAnchorOf(w,i)];
  if (c===CIVIC.PARKING || c===CIVIC.PUBLIC_PARKING || c===CIVIC.PARKING_SPOT || isParkingStrip(c)) return "parking";
}

export const needsTruckGate = kind => ["sanitation","garbage","delivery","warehouse"].includes(kind);

export function alternateFrontage(w,x,y,side) {
  const a=idx(w,x,y);
  for (let k=0;k<side;k++) {
    const edge=(x>0 && frontageAt(w,a+k*w.w-1)) ||
      (x+side<w.w && frontageAt(w,a+k*w.w+side)) ||
      (y>0 && frontageAt(w,a-w.w+k)) ||
      (y+side<w.h && frontageAt(w,a+side*w.w+k));
    if (edge) return edge;
  }
}

/** What an op would do: { cost, tiles: [{i, cost, what}], reason }. */
export function costOf(world, op) {
  op = resolveMarket(op);
  const locked = lockedReason(world, op);
  if (locked) return { cost: 0, tiles: [], reason: locked };
  const utility = KNOBS.UTILITIES[op.kind];
  const stripTool=isParkingStrip(CIVIC_OF_KIND[op.kind]);
  const parking = op.kind==="publicParking" || op.kind==="parking" || op.kind==="parkingSpot" || stripTool;
  const garden = isWaterGarden(CIVIC_OF_KIND[op.kind]);
  if ((utility || garden || parking) && (!Number.isInteger(op.tx) || !Number.isInteger(op.ty)))
    return { cost: 0, tiles: [], reason: "Select clear land for the whole site." };
  const strip=stripTool && inBounds(world,op.tx,op.ty)
    ? parkingStrip(world,idx(world,op.tx,op.ty)) : null;
  if (stripTool && !strip)
    return {cost:0,tiles:[],reason:"Place the long edge against three clear, paved road tiles."};
  const yard=isRailYard(CIVIC_OF_KIND[op.kind]) ? yardLayout(world,idx(world,op.tx,op.ty)) : null;
  const tiles = [];
  // Every footprint a tile op writes — the four knowledge-and-culture kinds included: until session 18 the list stopped at
  // the centre, so a Library could be dropped on an occupied tent (found while building the wealth arc; fixed as seen).
  if (utility || garden || parking || [ "zone", "road", "footpath", "rail", "elevatedRail", "station", "railYard", "freightYard", "passengerStation", "wall", "bulldoze", "tree", "park", "largePark", "zoo", "fire", "police", "centre", "library", "university", "gallery", "amphitheater", "farm", "cemetery", "sanitation", "garbage", "delivery", "warehouse", "doctor", "hospital", "governor", "market", "largeMarket", "greatWork"].includes(op.kind)) {
    const side = strip?.width || yard?.width || CIVIC_SIDE[op.kind] || 1;
    const requested = op.tiles || (op.x0 != null ? rect(world, op) : Array.from({ length: side * (strip?.height || yard?.height || side) }, (_, k) => idx(world, op.tx + k % side, op.ty + Math.floor(k / side))));
    if (requested.some(i => campAt(world, i))) return { cost: 0, tiles, reason: "someone is camping here — provide housing before building" };
  }
  let cost = 0;
  let replaced = 0;
  let evicts = 0;
  const add = (i, c, what) => { tiles.push({ i, cost: c, what }); cost += c; };
  switch (op.kind) {
    case "bench": case "flowers": case "fountain": {
      const {tx,ty}=op;
      const i=Number.isInteger(tx) && Number.isInteger(ty) && inBounds(world,tx,ty) ? idx(world,tx,ty) : -1;
      if (i>=0 && (world.elevated[i] || elevatedAnchor(world,i)>=0))
        return {cost:0,tiles,reason:"Choose a sidewalk outside the elevated tracks and platforms."};
      if (i<0 || !world.footpath[i] || world.surface[i]!==SURFACE.CONCRETE)
        return {cost:0,tiles,reason:"Choose a paved footpath. Use Plaza (Page Down) or lay Walking path (%) on Concrete (F9)."};
      if (world.decoration[i]) return {cost:0,tiles,reason:"One decoration per tile. Bulldoze it first to keep the paving."};
      if (world.flooded[i] || world.burning[i] || world.rubble[i] || campAt(world,i))
        return {cost:0,tiles,reason:"Choose a clear sidewalk."};
      add(i,C[op.kind],op.kind);
      break;
    }
    case "zone": {
      // Meat is placed, not zoned, since 2026-09-26 (docs/PROPOSAL-MEAT-MARKET-2026-09-26.md): the Meat market, key 4.
      if (op.zone === ZONE.M) return { cost: 0, tiles: [], reason: "meat is no longer zoned — place a Meat market (4)" };
      const zc = op.zone === ZONE.R ? C.zoneR : op.zone === ZONE.C ? C.zoneC : C.zoneI;
      for (const i of rect(world, op)) {
        if (world.terrain[i] === TERRAIN.WATER || world.road[i] || world.footpath[i] || world.civic[i] || world.wall[i] || world.rail[i] || world.elevated[i] || elevatedAnchor(world,i)>=0) continue;
        if (isBuilt(world, i)) continue;
        if (world.zone[i] === op.zone && world.maxTier[i] === (op.density || 3)) continue;
        let c = zc;
        if (world.terrain[i] === TERRAIN.TREE) c += C.bulldozeTree;
        add(i, c, "zone");
      }
      break;
    }
    case "plaza": {
      for (const i of plazaTiles(world,op.x0,op.y0,op.x1,op.y1,true))
        add(i,world.footpath[i] ? 0 : C.footpath+(world.terrain[i]===TERRAIN.TREE ? C.bulldozeTree : 0),"plaza");
      if (!tiles.length) return {cost:0,tiles,reason:"Choose open land, trees or a dirt path. Existing paved paths stay in place."};
      break;
    }
    case "footpath": {
      // A path ends at the sidewalk. Crossing an existing street costs
      // nothing and does not remove its road, bridge, camera or markings.
      for (const i of new Set(op.tiles || [])) {
        if (!canLayFootpath(world, i)) continue;
        add(i, C.footpath + (world.terrain[i] === TERRAIN.TREE ? C.bulldozeTree : 0), "footpath");
        if (world.zone[i]) replaced++;
      }
      if (!tiles.length) return { cost: 0, tiles, reason: "A footpath needs clear land. It can meet a street at either end." };
      break;
    }
    case "road": {
      const line = (op.tiles || []).filter((i) => i >= 0 && i < world.w * world.h);
      const lay = new Set();
      for (const i of line) {
        if (world.road[i] || world.civic[i] || world.decoration[i] || isBuilt(world, i) || underpassBlocked(world,i)) continue;
        if (world.rail[i] && !crossable(world, i)) continue; // a station, a tunnel, a bridge — never a crossing
        lay.add(i);
      }
      const refused = refuseCrossings(world, lay, "road");
      for (const i of line) {
        if (!lay.has(i)) continue;
        let c = world.terrain[i] === TERRAIN.WATER ? C.bridge : world.footpath[i] ? C.road - C.footpath : C.road;
        if (world.terrain[i] === TERRAIN.TREE) c += C.bulldozeTree;
        add(i, c, world.terrain[i] === TERRAIN.WATER ? "bridge" : world.rail[i] ? "crossing" : "road");
        if (world.zone[i]) replaced++; // an empty zoned lot under the road: the strip says so
      }
      if (!tiles.length && refused.length) return { cost: 0, tiles, reason: CROSS_REASON };
      break;
    }
    case "bulldoze": {
      const taken = new Set(); // a block's tiles, listed once however many the rect touches
      for (const i of rect(world, op)) {
        if (taken.has(i)) continue;
        const station=elevatedAnchor(world,i);
        if (station>=0) {
          for (const t of platformTiles(world,station)) {
            taken.add(t);
            add(t,C.bulldoze,"elevated station");
          }
          continue;
        }
        if (world.elevated[i]) { add(i,C.bulldoze,"elevated rail"); continue; }
        const platform=world.rail[i] && groundStationAt(world,i);
        if (platform) {
          for (const t of platform.tiles) {
            taken.add(t);
            add(t,C.bulldoze,"ground station");
          }
          continue;
        }
        if (world.terrain[i] === TERRAIN.WATER && !world.road[i] && !world.rail[i]) continue;
        if (world.cam[i]) { add(i, C.bulldoze, "camera"); continue; } // the camera comes off before the road it stands on
        if (world.wall[i]) { add(i, C.bulldoze, "wall"); continue; } // a tunnel's wall comes down first; the road stays
        if (world.rail[i] && !world.civic[i]) { add(i, C.bulldoze, world.rail[i] === 2 ? "station" : "rail"); continue; }
        if (world.road[i]) { add(i, C.bulldoze, "road"); continue; }
        if (world.decoration[i]) { add(i, C.bulldoze, "decoration"); continue; }
        if (world.footpath[i]) { add(i, C.bulldoze, "footpath"); continue; }
        if (world.civic[i]) {
          const a = civicAnchorOf(world, i);
          for (const j of civicTiles(world, i)) { taken.add(j); add(j, C.bulldoze, "civic"); }
          // Jobs/custody change on demolition, so occupied sites cannot be undone — nor a market with meat on its hooks,
          // which spoils (its penned animals are custody, and count above).
          if (busyCivic(world, a)) evicts++;
          continue;
        }
        if (world.big[i]) {
          // A block goes as one building: every tile of its footprint, §2 each; its people are on the anchor.
          const a = anchorOf(world, i);
          for (const j of footprintOf(world, a)) { taken.add(j); add(j, C.bulldoze, "building"); }
          if (world.occupants[a] || world.staff[a]) evicts++;
          continue;
        }
        if (isBuilt(world, i)) {
          add(i, C.bulldoze, "building");
          if (world.occupants[i] || world.staff[i]) evicts++;
          continue;
        }
        if (world.zone[i]) { add(i, 0, "unzone"); continue; }
        if (world.terrain[i] === TERRAIN.TREE) { add(i, C.bulldozeTree, "tree"); continue; }
      }
      break;
    }
    case "grass": case "dirt": case "concrete": {
      if (![op.x0, op.y0, op.x1, op.y1].every(Number.isInteger)) break;
      const surface = ground[op.kind];
      const camps = new Set(world.campers.filter(c => c.kind !== "scout").map(c => c.tile));
      for (const i of rect(world, op)) {
        if (world.surface[i] !== surface && canPaint(world, i, camps)) add(i, 0, op.kind);
      }
      break;
    }
    case "tree": {
      for (const i of rect(world, op)) {
        if (world.surface[i] === SURFACE.CONCRETE) continue;
        if (world.terrain[i] !== TERRAIN.GRASS || world.road[i] || world.footpath[i] || world.zone[i] || world.civic[i] || world.wall[i] || world.rail[i] || world.elevated[i] || elevatedAnchor(world,i)>=0) continue;
        add(i, C.tree, "tree");
      }
      break;
    }
    case "well": case "pump": case "coal": case "oil": case "wind": case "nuclear": case "solar":
    case "publicParking": case "residentStrip": case "parkingStrip": case "parkingSpot": case "parking": case "park": case "fire": case "police": case "centre": case "largePark": case "pond": case "decoFountain": case "zoo": case "library": case "university": case "gallery": case "amphitheater": case "farm": case "cemetery": case "railYard": case "freightYard": case "passengerStation": case "sanitation": case "garbage": case "delivery": case "warehouse": case "doctor": case "hospital": case "governor": case "market": case "largeMarket": case "greatWork": {
      if (op.kind === "greatWork") {
        if (world.greatWork) return {cost:0,tiles:[],reason:"The city already has a Great Work. Inspect it to fund the next section."};
        if (!Number.isInteger(op.tx) || !Number.isInteger(op.ty)) return {cost:0,tiles:[],reason:`Select a 13×13 site within ${KNOBS.ROAD_REACH} tiles of a road or beside parking or a paved plaza.`};
      }
      if (op.kind === "governor" && world.civic.includes(CIVIC.GOVERNOR)) return { cost: 0, tiles: [], reason: "Only one Governor’s Mansion is allowed per city" };
      if (op.kind === "sanitation" && world.civic.includes(CIVIC.SANITATION)) return { cost: 0, tiles: [], reason: "One dump serves the whole city. Add garbage depots for more pickups." };
      if (op.kind === "cemetery" && world.civic.includes(CIVIC.CEMETERY)) return { cost: 0, tiles: [], reason: "Only one cemetery is allowed per city" };
      const side = strip?.width || yard?.width || CIVIC_SIDE[op.kind];
      for (let dy = 0; dy < (strip?.height || yard?.height || side); dy++) for (let dx = 0; dx < side; dx++) {
        const tx = op.tx + dx, ty = op.ty + dy;
        if (!inBounds(world, tx, ty)) return { cost: 0, tiles: [], reason: "the whole footprint must fit on the map" };
        const i = idx(world, tx, ty);
        if ((utility || garden || parking || op.kind==="greatWork") && (world.burning[i] || world.flooded[i] || world.rubble[i]))
          return {cost:0,tiles:[],reason:"Wait for the site to be clear of fire, floodwater and rubble."};
        if (world.terrain[i] === TERRAIN.WATER || world.road[i] || world.footpath[i] || world.zone[i] || world.civic[i] || world.wall[i] || world.elevated[i] || elevatedAnchor(world,i)>=0 || (world.rail[i] && (!yard?.rails.includes(i) || onPlatform(world,i))) || isBuilt(world, i))
          return {cost:0,tiles:[],reason:yard ? "Clear a 7×9 site or align its middle with straight track." : "the whole footprint needs clear ground"};
        add(i, (dx || dy ? 0 : C[op.kind]) + (world.terrain[i] === TERRAIN.TREE ? C.bulldozeTree : 0), dx || dy ? "civicPart" : op.kind);
      }
      if (strip) return {cost,tiles,replaced,evicts,strip};
      if (parking) {
        const entry=parkingGate(world,idx(world,op.tx,op.ty),side);
        if (entry) return {cost,tiles,replaced,evicts,entry};
        return {cost:0,tiles:[],reason:side===1 ? "Place the spot beside a paved road clear of rails, walls and floodwater." : "Place any edge beside a clear paved road or share an edge with a connected 3×3 lot."};
      }
      if (op.kind === "farm") {
        const fertile = floodplain(world);
        if (!tiles.some(t => fertile[t.i])) return { cost: 0, tiles: [], reason: "farms need floodplain within 3 tiles of the river (isolated ponds do not count)" };
      }
      if (yard) {
        if (refuseCrossings(world,new Set(yard.rails.filter(i=>!world.rail[i])),"rail").length)
          return {cost:0,tiles:[],reason:CROSS_REASON};
        return {cost,tiles,replaced,evicts,yard};
      }
      if (!parking && !utility && !garden && op.kind !== "park" && op.kind !== "largePark" && op.kind !== "cemetery") {
        const site=tiles.map(t=>t.i);
        if (touchesRoad(world,site)) break;
        const frontage=alternateFrontage(world,op.tx,op.ty,side);
        // Refuse and freight gates open directly on the road. Other
        // services can reach the nearest kerb from the site.
        const needsGate=needsTruckGate(op.kind);
        const needsRoad=needsGate || !touchesRoad(world,site,KNOBS.ROAD_REACH);
        if (!frontage) {
          if (!needsRoad) break;
          const reason=needsGate ? "Trucks need a road along one edge. You can also reserve the site beside parking or a paved plaza."
            : `Place within ${KNOBS.ROAD_REACH} tiles of a road or beside parking or a paved plaza.`;
          return {cost:0,tiles:[],reason};
        }
        return {cost,tiles,replaced,evicts,frontage,needsRoad,needsGate};
      }
      break;
    }
    case "use": {
      // The player's line (SPEC §7.8): a rectangle repaint of lots and roads to
      // A checkbox mask: mixed / predator / prey / fourteen species in any
      // combination, §1 a changed tile. Grass, water, civics and chalk-less
      // ground take no line.
      const v = clampUse(op.use);
      const painted = new Set();
      for (const i of rect(world, op)) {
        if (painted.has(i)) continue;
        if (world.zone[i] === ZONE.NONE && world.road[i] === ROAD.NONE && !world.footpath[i] && !(world.rail && world.rail[i])) continue;
        // A block takes one line over its whole footprint (its tiles must agree for the merge and stay agreed after).
        const tiles = world.big[i] ? footprintOf(world, anchorOf(world, i)) : [i];
        for (const j of tiles) {
          painted.add(j);
          if (world.use[j] === v) continue;
          add(j, C.use, "use");
        }
      }
      break;
    }
    case "elevatedRail": {
      for (const i of new Set(op.tiles || [])) {
        if (!Number.isInteger(i) || i<0 || i>=world.rail.length || world.elevated[i] ||
            world.civic[i] || world.zone[i] || world.wall[i] || world.cam[i] || world.decoration[i] || onPlatform(world,i) ||
            isBuilt(world,i) || elevatedAnchor(world,i)>=0) continue;
        add(i,C.elevatedRail+(world.terrain[i]===TERRAIN.TREE ? C.bulldozeTree : 0),"elevated rail");
      }
      if (!tiles.length) return {cost:0,tiles,reason:"Elevated rail needs open land, water, a road, a path or plain track below."};
      break;
    }
    case "elevatedStation": {
      const i=inBounds(world,op.tx,op.ty) ? idx(world,op.tx,op.ty) : -1;
      const reason=platformProblem(world,i);
      if (reason) return {cost:0,tiles,reason};
      for (const t of platformTiles(world,i)) {
        if (world.decoration[t]) return {cost:0,tiles:[],reason:"Remove plaza decorations under the platform first."};
        if (campAt(world,t)) return {cost:0,tiles:[],reason:"Someone is camping here. Provide housing before building."};
        add(t,(i===t ? C.elevatedStation : 0)+(world.terrain[t]===TERRAIN.TREE ? C.bulldozeTree : 0),"elevated station");
      }
      break;
    }
    case "rail": {
      // Rail is an L-drag like a road (SPEC §7.9): grass or trees (felled), across a wall (a tunnel),
      // square-on across a road (a level crossing); water makes a rail bridge; not on chalk, a civic or a building.
      const line = (op.tiles || []).filter((i) => i >= 0 && i < world.w * world.h);
      const lay = new Set();
      for (const i of line) {
        if (world.cam[i] || world.footpath[i] || world.rail[i] || world.civic[i] || world.zone[i] || underpassBlocked(world,i) || isBuilt(world, i)) continue;
        if (world.road[i] && !crossable(world, i)) continue;
        lay.add(i);
      }
      const refused = refuseCrossings(world, lay, "rail");
      for (const i of line) {
        if (!lay.has(i)) continue;
        let c = world.terrain[i] === TERRAIN.WATER ? C.railBridge : C.rail;
        if (world.terrain[i] === TERRAIN.TREE) c += C.bulldozeTree;
        add(i, c, world.terrain[i] === TERRAIN.WATER ? "rail bridge" : world.wall[i] ? "tunnel" : world.road[i] ? "crossing" : "rail");
      }
      if (!tiles.length && refused.length) return { cost: 0, tiles, reason: CROSS_REASON };
      break;
    }
    case "station": {
      if (!Number.isInteger(op.tx) || !Number.isInteger(op.ty) || !inBounds(world,op.tx,op.ty))
        return { cost:0, tiles, reason:"Select a railway tile on the map." };
      const i=idx(world,op.tx,op.ty);
      if (op.span!==1) {
        const station=groundStationPlan(world,i);
        if (station.reason) return {cost:0,tiles,station,reason:station.reason};
        if (station.tiles.some(t=>campAt(world,t)))
          return {cost:0,tiles,station,reason:"Someone is camping here. Provide housing before building."};
        for (const t of station.tiles) add(t,t===station.center ? C.station : 0,"ground station");
        return {cost,tiles,station,replaced,evicts};
      }
      // Replays of old towns retain their one-tile platforms.
      if (world.terrain[i] === TERRAIN.WATER || world.civic[i] || world.elevated[i] || elevatedAnchor(world,i)>=0 || world.rail[i] !== 1 || onPlatform(world,i)) return { cost: 0, tiles, reason: "blocked" };
      if (world.road[i]) return { cost: 0, tiles, reason: "a station cannot stand on a level crossing" }; // the platform would sit in the road
      // A PLATFORM IS THE EXCEPTION, and the owner ruled it so: a line is laid
      // ahead of the town, and a platform no road reaches yet wears the NO ROAD
      // zot, exactly as a house too far from one does. Placeable, visibly idle,
      // and its effects gated by `served` like everything else.
      add(i, C.station, "station");
      break;
    }
    case "wall": {
      // A wall is an L-drag like a road (SPEC §6b); across a road or rail tile it
      // is a TUNNEL. Never on water, chalk, a civic or a building — a wall
      // stands on ground of its own — and never over a level crossing, which
      // has two open axes and a tunnel has one (SPEC §7.9).
      let walled = 0;
      for (const i of op.tiles || []) {
        if (!(i >= 0 && i < world.w * world.h)) continue;
        if (world.cam[i] || world.footpath[i] || world.wall[i] || onPlatform(world,i) || world.elevated[i] || elevatedAnchor(world,i)>=0 || world.terrain[i] === TERRAIN.WATER || world.civic[i] || world.zone[i] || isBuilt(world, i)) continue;
        if (world.road[i] && world.rail[i]) { walled++; continue; }
        let c = C.wall;
        if (world.terrain[i] === TERRAIN.TREE) c += C.bulldozeTree;
        add(i, c, world.road[i] || (world.rail && world.rail[i]) ? "tunnel" : "wall");
      }
      if (!tiles.length && walled) return { cost: 0, tiles, reason: "a tunnel is open along one axis — a level crossing has two" };
      break;
    }
    case "camera": {
      // A camera is a drag along a street, like a road (SPEC §9d). It stands
      // ON a plain road tile and does not replace it: never a bridge (nothing
      // to watch and nowhere to stand), never the rail half of a level
      // crossing, never a tunnel's road — a camera under a wall sees the wall.
      // Idempotent on a tile that already has one.
      let refused = 0;
      for (const i of op.tiles || []) {
        if (!(i >= 0 && i < world.w * world.h)) continue;
        if (world.cam[i]) continue;
        if (world.road[i] !== ROAD.ROAD || world.rail[i] || world.wall[i] || world.elevated[i] || elevatedAnchor(world,i)>=0) { refused++; continue; }
        add(i, C.camera, "camera");
      }
      // Only a WHOLLY refused drag gets a sentence; a drag that crosses a road
      // and then a field must go through at the road tiles and stay quiet.
      if (!tiles.length && refused) return { cost: 0, tiles, reason: "a camera stands on a street — not a bridge, a crossing or a tunnel" };
      break;
    }
    default:
      return { cost: 0, tiles };
  }
  // `replaced`: empty zoned lots a road will take (no refund; the chalk was
  // a few §). `evicts`: built lots with animals in them; a bulldoze that
  // displaces citizens is NOT undoable (undo restores tiles, never people).
  return { cost, tiles, replaced, evicts };
}

function snapshot(world, tiles) {
  return tiles.map(({ i }) => ({
    i,
    stock: world.railYards[i]?.slice(),
    groundStation: world.groundStation[i],
    ...(world.greatWork?.site===i ? { greatWork:world.greatWork } : {}),
    since: world.since[i],
    terrain: world.terrain[i], surface: world.surface[i], decoration: world.decoration[i], road: world.road[i], footpath: world.footpath[i], zone: world.zone[i], maxTier: world.maxTier[i],
    tier: world.tier[i], civic: world.civic[i], civicSize: world.civicSize[i], rubble: world.rubble[i], wall: world.wall[i], use: world.use[i], rail: world.rail[i], elevated: world.elevated[i], big: world.big[i], theme: world.theme[i], cam: world.cam[i], mansion: world.mansion[i],
  }));
}

// Only the amenities in the housing checklist and edits that change
// access or remove existing shops can affect the class of a home.
const CLASS_EDITS = new Set([
  "zone", "bulldoze", "road", "footpath", "plaza", "wall", "rail",
  "park", "largePark", "pond", "decoFountain", "police", "fire",
  "library", "university", "gallery", "amphitheater"
]);

// Siting, road changes, demolition and undo must agree with the pollution
// and land-value cards even before a paused game advances another month.
function refreshServices(world,op,decorated=false) {
  const facility=KNOBS.UTILITIES[op.kind];
  const changesDemand=op.kind==="bulldoze" || op.kind==="zone" || CIVIC_SIDE[op.kind];
  if (facility || (op.kind==="bulldoze" && (world.utilities?.sites.size ||
      Object.keys(KNOBS.UTILITIES).some(kind=>world.civic.includes(CIVIC_OF_KIND[kind])))) ||
      world.infrastructure?.total.sanitation || world.civic.includes(CIVIC.SANITATION)) computeFields(world);
  else {
    computeInfrastructure(world);
    computeCoverage(world);
    if (changesDemand || !world.utilities) computeUtilities(world);
    if (decorated) computeLandValue(world);
  }
  // An amenity or a new way to a shop can break a tie for a driveway.
  // Refresh class after coverage, on both apply and undo. Only a change
  // needs a fresh census, food aid count and tax breakdown while paused.
  if (world.last && world.citizens.length && CLASS_EDITS.has(op.kind) && computeClass(world))
    refreshLast(world);
  else if (changesDemand && world.last) world.last.budget=yearlyFigures(world);
}

/** Apply an op. Returns { ok, cost, reason }. */
export function apply(world,op,options) {
  op = resolveMarket(op);
  const revision=world._plazaRevision;
  const rate=op.kind==="rate" ? world.rates[op.zone] : null;
  const before=buildingSnapshot(world),result=applyOperation(world,op,options);
  // Infrastructure is a TILE fact (farms, works, roads, walls): a rate slider or a police interview cannot move it.
  // computeFields already recomputes it on every fields pass (fields.js), so this call is the tile op's immediate
  // refresh and nothing more; with a hospital standing each recompute floods half the map (1.7 → 8.1 ms an op,
  // hostile review 2026-09-13 — the standing cost lives in computeFields, like the University's halo, and is a
  // knob-free fact of the design, not a defect this line can fix).
  if(result.ok) {
    syncBuildingAge(world,before);
    if(!NON_TILE_OPS.has(op.kind)) refreshServices(world,op,revision!==world._plazaRevision);
    if (world.flags.campaign) recordCivicAction(world,op,op.kind==="rate" && rate!==world.rates[op.zone]);
  }
  return result;
}
const NON_TILE_OPS = new Set(["civicFollow", "fundGreatWork", "railOrder", "rate", "toggle", "cheat", "choice", "governance", "interview", "collect"]);
function applyOperation(world, op, { log = true, legacyHeavyShop = false } = {}) {
  const locked = lockedReason(world, op);
  if (locked) return { ok: false, cost: 0, reason: locked };
  if (op.kind==="civicFollow") {
    const person=world.byId.get(op.citizenId);
    if (!world.flags.campaign?.civic || !person || person.dead) return {ok:false,cost:0,reason:"Select a resident."};
    if (log && !world.flags.campaign.civic.best.follow)
      world.log.push({t:world.tick,op:{kind:"civicFollow",citizenId:person.id}});
    return {ok:true,cost:0};
  }
  if (op.kind === "fundGreatWork") {
    const {budget,paused}=op;
    const result=setGreatWork(world,{budget,paused});
    if (!result.ok) return {ok:false,cost:0,reason:result.reason};
    if (log) world.log.push({t:world.tick,op:{kind:op.kind,budget,paused}});
    world.undoStack=[];
    if (world.last) refreshLast(world); // A reduced crew changes the Census immediately.
    return {ok:true,cost:0};
  }
  if (op.kind === "railOrder") {
    const info=yardInfo(world,op.yard);
    const {cost,reason}=quoteOrder(info,op.train);
    if (reason) return {ok:false,cost:0,reason};
    const can=canSpend(world,cost);
    if (!can.ok) return {ok:false,cost,reason:can.reason};
    orderStock(world,info,op.train);
    post(world,"build",-cost);
    if (log) world.log.push({t:world.tick,op:{kind:"railOrder",yard:info.site,train:op.train}});
    world.undoStack=[];
    const message=op.train===-1 ? "Steam train and one car added" : "Car added to train "+(op.train+1);
    return {ok:true,cost,notices:[message+" · Line "+info.net.line]};
  }
  if (op.kind === "interview" || op.kind === "collect") {
    const result = policeAction(world, op);
    if (!result.ok) return result;
    if (log) world.log.push({ t: world.tick, op: { kind: op.kind, citizenId: op.citizenId } });
    world.undoStack = []; // tile snapshots cannot undo changed custody, deaths, or an interview roll
    compact(world);
    refreshLast(world);
    return result;
  }
  if (op.kind === "governance") {
    const plan=governancePlan(world,op.key,op.value);
    if(plan.reason)return {ok:false,cost:plan.cost||0,reason:plan.reason};
    // The one gate every other op pays: a town in receivership buys no scrubbers and no licence (the county holds the books).
    const can=canSpend(world,plan.cost);
    if(!can.ok)return {ok:false,cost:plan.cost,reason:can.reason};
    if(plan.cost)post(world,"governance",-plan.cost);
    world.events.governance={...(world.events.governance||{}),[op.key]:op.value}; // no `unlocked` bit: governance.js derives it
    if(op.key==='scrubbers')world.events.scrubbers=true;
    if(op.key==='meatTrade'){
      world.events.licence=op.value==='inspected';
      if(op.value==='prohibited'){
        for(let i=0;i<world.civic.length;i++)if(isMarket(world.civic[i]))closeHall(world,i);
        for(const c of world.citizens)if(c.job>=0&&isMarket(world.civic[c.job]))releaseGovernanceJob(world,c);
      }
      resetMeatRoutes(world);
    }
    if(['licence','scrubbers'].includes(world.events.choice?.id))world.events.choice=null;
    const label=plan.def.options.find(([v])=>v===op.value)[1];
    const line='GOVERNANCE — '+plan.def.name+': '+label+'.';
    world.events.log.push({t:world.tick,id:'governance',line});
    if(log)world.log.push({t:world.tick,op:{kind:'governance',key:op.key,value:op.value}});
    world.undoStack=[];
    refreshLast(world);
    return {ok:true,cost:plan.cost,notices:[line+" (a law is not undoable; the tile undo stack is cleared.)"]};
  }
  // Non-tile ops first.
  if (op.kind === "rate") {
    const v = Math.max(0, Math.min(20, Math.round(op.value)));
    if (!["R", "C", "I"].includes(op.zone)) return { ok: false, cost: 0, reason: "bad zone" };
    world.rates[op.zone] = v;
    if (log) world.log.push({ t: world.tick, op: { kind: "rate", zone: op.zone, value: v } });
    if (world.last) refreshLast(world); // the Budget tab follows the stepper at once
    return { ok: true, cost: 0 };
  }
  if (op.kind === "toggle") {
    world.events[op.key] = !!op.value;
    if (log) world.log.push({ t: world.tick, op: { kind: "toggle", key: op.key, value: !!op.value } });
    return { ok: true, cost: 0 };
  }
  if (op.kind === "cheat") {
    // The Options cheat: a lump of cash. budget.post books it under "cheat"
    // (still the only cash path), the log records it like a zoning drag, and
    // it is never undoable. If it clears a receivership the books come back
    // at once (SPEC §8). The amount is clamped: a hand-edited log cannot
    // post Infinity.
    const a = Math.round(Math.max(0, Math.min(KNOBS.CHEAT_MAX, Number(op.amount) || KNOBS.CHEAT_CASH)));
    if (!a) return { ok: false, cost: 0, reason: "nothing to do" };
    post(world, "cheat", a);
    const notice = world.flags.receivership && world.cash >= 0 ? exitReceivership(world) : null;
    if (log) world.log.push({ t: world.tick, op: { kind: "cheat", amount: a } });
    if (world.last) refreshLast(world); // the strip's net/yr and the Budget tab read the treasury at once
    return { ok: true, cost: 0, amount: a, notice };
  }
  if (op.kind === "choice") {
    const line = resolveChoice(world, !!op.accept);
    if (log) world.log.push({ t: world.tick, op: { kind: "choice", accept: !!op.accept } });
    return { ok: true, cost: 0, reason: line };
  }
  const plan = costOf(world, op);
  if (plan.reason) return { ok: false, cost: 0, reason: plan.reason };
  if (!plan.tiles.length) return { ok: false, cost: 0, reason: "nothing to do" };
  const can = canSpend(world, plan.cost);
  if (!can.ok) return { ok: false, cost: plan.cost, reason: can.reason };

  const snap = snapshot(world, plan.tiles);
  // A FAMILY THE BULLDOZER TURNS OUT PICKS ITS NEXT HOME FROM THE CITY AS IT
  // STANDS. `clearLot` rehomes through `bestHome`, which scores lots on land
  // value, pollution and the street's smell: fields the tick computes at its
  // START and nothing saves. A running city therefore still held last month's
  // opening fields where a loaded one holds fresh ones (`rebuildDerived`), and
  // the same bulldozer on the same saved state sent one family to two
  // addresses - (57,34) live, (60,33) loaded, and every month after differed.
  // So bring both to the same place first: the street, then the fields, in
  // the tick's own order. Only a demolition with residents in it pays for it.
  if (op.kind === "bulldoze" && plan.tiles.some(({ i, what }) => what === "building" && world.occupants[i])) {
    computeStreet(world);
    computeFields(world);
  }
  let roads = false;
  let walls = false;
  let lines = false; // a use repaint: every commute may prefer another way now
  let rails = false;
  let cams = false;
  let civics = false; // a knowledge or culture building placed or razed: its field is rebuilt at the op, like a camera's cover
  for (const { i, what } of plan.tiles) {
    switch (op.kind) {
      case "bench": case "flowers": case "fountain":
        world.decoration[i]=furniture[op.kind];
        break;
      case "zone":
        if (world.terrain[i] === TERRAIN.TREE) setTerrain(world, i, TERRAIN.GRASS);
        world.zone[i] = op.zone;
        world.maxTier[i] = op.density === 1 ? 1 : 3;
        world.tier[i] = 0;
        break;
      case "plaza":
        // Paving and the walking route share one quote, snapshot and undo.
        if (world.terrain[i]===TERRAIN.TREE) setTerrain(world,i,TERRAIN.GRASS);
        if (!isPavedGround(world,i)) world.surface[i]=SURFACE.CONCRETE;
        world.footpath[i]=1;
        // Resurfacing an existing path can extend a station entrance.
        roads=true;
        break;
      case "footpath":
      case "road":
        if (world.terrain[i] === TERRAIN.TREE) setTerrain(world, i, TERRAIN.GRASS);
        world.footpath[i] = what === "footpath" ? 1 : 0;
        world.road[i] = what === "bridge" ? ROAD.BRIDGE : world.footpath[i] ? ROAD.NONE : ROAD.ROAD;
        world.zone[i] = ZONE.NONE;
        world.maxTier[i] = 3;
        roads = true;
        break;
      case "bulldoze":
        if (what === "camera") world.cam[i] = 0;
        else if (what === "decoration") world.decoration[i]=DECORATION.NONE;
        // A road going takes its camera with it. Once the ladder row above
        // exists this is unreachable (a camera'd tile yields "camera", never
        // "road"), and it stays because it is what makes "no camera without a
        // road under it" true by construction instead of by argument.
        else if (what === "road") { world.road[i] = ROAD.NONE; world.cam[i] = 0; roads = true; }
        else if (what === "footpath") { world.footpath[i] = 0; world.use[i] = 0; roads = true; }
        else if (what === "wall") { world.wall[i] = 0; walls = true; }
        else if (what === "elevated station") { if (world.elevated[i]===2) world.elevated[i]=1; rails=true; }
        else if (what === "elevated rail") { world.elevated[i]=0; rails=true; }
        else if (what === "ground station") { world.groundStation[i]=0; world.rail[i]=1; rails=true; }
        else if (what === "rail" || what === "station") { world.rail[i] = 0; rails = true; }
        else if (what === "civic") {
          // Removing a terminal releases its platform back to the through line.
          if (world.rail[i] === 2) { world.rail[i] = 1; rails = true; }
          removeCivic(world, i);
          civics = true;
        }
        else if (what === "building") {
          // Unzone FIRST: clearLot rehomes the family by bestHome(), which
          // would otherwise see this very lot as a freshly vacated R lot and
          // move them straight back in (the play-tester's ghost residents).
          // A block: the first of its tiles the loop meets clears the whole
          // footprint and its anchor's people; the rest are plain ground by then.
          const a = anchorOf(world, i);
          const tiles = world.big[i] ? footprintOf(world, a) : [i];
          for (const j of tiles) { world.tier[j] = 0; world.zone[j] = ZONE.NONE; world.rubble[j] = 0; world.burning[j] = 0; world.maxTier[j] = 3; world.big[j] = 0; world.theme[j] = 0; world.mansion[j] = 0; }
          clearLot(world, a);
        }
        else if (what === "unzone") { world.zone[i] = ZONE.NONE; world.maxTier[i] = 3; }
        else if (what === "tree") setTerrain(world, i, TERRAIN.GRASS);
        break;
      case "grass": case "dirt": case "concrete":
        if (world.footpath[i] && (ground[op.kind]===SURFACE.CONCRETE || world.surface[i]===SURFACE.CONCRETE)) roads=true;
        world.surface[i] = ground[op.kind];
        break;
      case "tree":
        setTerrain(world, i, TERRAIN.TREE);
        break;
      case "well": case "pump": case "coal": case "oil": case "wind": case "nuclear": case "solar":
      case "publicParking": case "residentStrip": case "parkingStrip": case "parkingSpot": case "parking": case "park": case "fire": case "police": case "centre": case "largePark": case "pond": case "decoFountain": case "zoo": case "library": case "university": case "gallery": case "amphitheater": case "farm": case "cemetery": case "railYard": case "freightYard": case "passengerStation": case "sanitation": case "garbage": case "delivery": case "warehouse": case "doctor": case "hospital": case "governor": case "market": case "largeMarket": case "greatWork": {
        setTerrain(world, i, TERRAIN.GRASS);
        const a = idx(world, op.tx, op.ty), dx = i % world.w - op.tx, dy = ((i / world.w) | 0) - op.ty;
        world.civic[i] = i === a ? CIVIC_OF_KIND[op.kind] : op.kind === "greatWork" ? CIVIC.GREAT_WORK_PART : CIVIC.PART;
        if (plan.yard?.rails.includes(i)) {
          world.rail[i] = op.kind === "passengerStation" && i === plan.yard.rails[plan.yard.rails.length >> 1] ? 2 : 1;
          rails = true;
        }
        const side = plan.strip?.width || plan.yard?.width || CIVIC_SIDE[op.kind];
        // Both orientations fit the same nine-wide part encoding as a dump.
        world.civicSize[i] = i === a ? side : op.kind === "greatWork" ? dy * side + dx
          : (plan.yard || side === 9) ? dy * 9 + dx
          : side > 4 ? 192 | dx | dy << 3 : 128 | dx | dy << 2;
        // The smaller market starts bare. The Grand market opens on its Heavy floor.
        // Both store a single stage and form on their anchor.
        if (i === a && isMarket(world.civic[i])) {
          const large = op.kind === "largeMarket";
          world.maxTier[i] = large || legacyHeavyShop ? 3 : 1;
          world.tier[i] = large ? KNOBS.MARKET_FLOOR[3] : 0;
        }
        civics = true;
        break;
      }
      case "wall":
        if (world.terrain[i] === TERRAIN.TREE) setTerrain(world, i, TERRAIN.GRASS);
        world.wall[i] = 1;
        walls = true;
        break;
      case "use":
        world.use[i] = clampUse(op.use);
        lines = true;
        break;
      case "elevatedRail":
      case "elevatedStation":
        if (world.terrain[i]===TERRAIN.TREE) setTerrain(world,i,TERRAIN.GRASS);
        if (op.kind==="elevatedRail") world.elevated[i]=1;
        else if (i===idx(world,op.tx,op.ty)) world.elevated[i]=2;
        rails=true;
        break;
      case "rail":
        if (world.terrain[i] === TERRAIN.TREE) setTerrain(world, i, TERRAIN.GRASS);
        world.rail[i] = 1;
        rails = true;
        break;
      case "station":
        if (plan.station) {
          if (i!==plan.station.center) break;
          world.groundStation[i]=plan.station.axis==="ew" ? 1 : 2;
        }
        world.rail[i] = 2;
        rails = true;
        break;
      case "camera":
        world.cam[i] = 1;
        cams = true;
        break;
      default:
        break;
    }
  }
  if (op.kind==="greatWork") world.greatWork=createGreatWork(world,idx(world,op.tx,op.ty));
  // A BULLDOZER THAT FINDS A FAMILY NOWHERE TO GO REMOVES IT (clearLot), and
  // the dead records stayed on the list until the month turned: 467 of 739
  // after clearing a town's homes. Every op that recounts the panel then ran a
  // census over them (P 739 on the strip against 272 living) and put them back
  // into `byId`. The police actions compact after their removals; so does this.
  if (world._removed) compact(world);
  // A wall changes what a road can reach (doors, road distance) as much as a road does; a road across a wall makes a tunnel.
  // Both derived road fields are rebuilt HERE, not at the next tick: a loaded
  // city opens paused, so a road laid before Space would leave every lot beside
  // it reading "no road" on the card and in the access overlay until
  // the month turned. Two O(tiles) passes, well under a millisecond, and
  // hash-neutral — the tick recomputed exactly these before anything read them.
  if (roads || walls || rails) { world.roadsDirty = true; invalidatePaths(world); computeOcclusion(world); computeRoadDist(world); computeStationDoors(world); }
  else if (lines) invalidatePaths(world); // the stale pass re-searches under the line and releases the workers it forbids
  // A CIVIC or a BULLDOZE changes `tier`/`civic`, which is ground a station's
  // forecourt is measured on, and neither sets `roads`. Recompute the door
  // graph after every op and invalidate if it moved - the same rule tick.js
  // applies after lotsTick, for the same reason.
  computeStationDoors(world);
  if (world.doorsMoved) { world.doorsMoved = false; invalidatePaths(world); }
  // AND RE-PLAN, AT THE OP. An invalidation is a promise that someone will
  // rebuild, and nobody was: the next tick counts TRAFFIC at step 1 and
  // repairs stale commutes at step 5, so the month after any op the whole
  // town's traffic was counted from nothing - and pollution, land value and
  // crime are computed from traffic, in the same tick that rolls growth and
  // decay. It was farmable: one §1 use-op a month bought +5.8% population,
  // -27% pollution, +1.5 land value, -1.7 crime and MORE cash than doing
  // nothing (balanced seed 7 and millbelt seed 5, 20 years, weather on). It
  // also showed on the panel with no tick at all, because `refreshLast`
  // recounts the census off the null paths.
  //
  // This is the "OPEN - a save taken in the SAME MONTH as an op" item in
  // BACKLOG, which was framed as a save/load divergence and was really this.
  // The cost is one commute pass per op, measured at well under the tick it
  // sits in; the alternative was a hole a curious player finds by accident.
  replanStale(world, { release: false }); // rebuild what still has a route; the TICK decides who loses a job
  // A camera moves nothing and reaches nothing, so it never joins the flag
  // above: that would re-run four O(tiles) passes for no reason AND make the
  // op look like a road change to undo's `u.roads`. Its own field, only.
  if (cams || roads || walls || rails) computeCamCover(world);
  // A Library placed while the clock is stopped must SHOW its catchment, and a
  // road taken away must take the service with it before the month ends —
  // the overlay, the card and the wishes read the field, not the tick.
  if (civics || roads || walls || rails) computeKnowledgeCulture(world);
  resetMeatRoutes(world); // a hall, its door, capacity or the freight graph may have changed inside this tick
  // Painting and its undo leave the books untouched, even on a tree.
  if (snap.some(s=>s.decoration!==world.decoration[s.i])) world._plazaRevision=(world._plazaRevision||0)+1;
  if (!Object.hasOwn(ground, op.kind)) post(world, "build", -plan.cost);
  if (op.kind==="bulldoze" && world.last && snap.some(s=>s.greatWork)) refreshLast(world);
  world.undoStack = plan.evicts ? [] : [{ op, snap, cost: plan.cost, roads: roads || walls || rails, t: world.tick }];
  if (log) world.log.push({ t: world.tick, op: stripOp(op) });
  return { ok: true, cost: plan.cost, replaced: plan.replaced, evicts: plan.evicts, undoable: !plan.evicts };
}

function removeCivic(world, i) {
  const a = civicAnchorOf(world, i);
  if (a < 0) return;
  // A market's hall closes FIRST: stock spoils explicitly and penned animals go home alive, inside the identity
  // meatBalance() audits — the release below frees jobs and custody, and knows nothing of pens or hooks.
  if (isMarket(world.civic[a])) { closeHall(world, a); world.tier[a] = 0; world.maxTier[a] = 3; }
  for (const c of world.citizens) {
    if (c.job === a) releaseJob(world, c);
    if (c.heldAt === a) { c.held = 0; c.heldAt = -1; }
  }
  if (world.greatWork?.site===a) {
    world.greatWork=null;
    for (const c of world.citizens) if (c.parkTrip?.[1]===a) c.parkTrip=null;
  }
  delete world.railYards[a];
  world.staff[a] = 0;
  for (const j of civicTiles(world, a)) { world.civic[j] = CIVIC.NONE; world.civicSize[j] = 0; }
}

function stripOp(op) {
  const o = { ...op };
  if (o.kind==="station") o.span=op.span===1 ? 1 : 3;
  if (o.tiles) o.tiles = Array.from(o.tiles);
  return o;
}

/** One-step undo of the last tile op: restore tiles, refund. */
export function undo(world) {
  const u = world.undoStack && world.undoStack.pop();
  if (!u) return { ok: false, reason: "nothing to undo" };
  if (u.t !== world.tick) { world.undoStack = []; return { ok: false, reason: "too late — the month has turned" }; }
  if (u.snap.some(s => campAt(world, s.i))) return {ok:false, reason:"someone is camping here — cannot restore construction"};
  // Stage four belongs to the placement itself. Other growth stays put.
  const opened = u.op.kind === "largeMarket" ? idx(world, u.op.tx, u.op.ty) : -1;
  if (opened >= 0 && busyCivic(world, opened)) return { ok: false, reason: "the market is in use" };
  if (u.op.kind==="greatWork") world.greatWork=null;
  const decorated=u.snap.some(s=>s.decoration!==world.decoration[s.i]);
  if (decorated) world._plazaRevision=(world._plazaRevision||0)+1;
  for (const s of u.snap) {
    if (s.greatWork) world.greatWork=s.greatWork;
    if (s.i !== opened && world.tier[s.i] > 0 && s.tier === 0) continue;
    if (s.stock) world.railYards[s.i] = s.stock.slice();
    world.since[s.i] = s.since || 0;
    world.surface[s.i] = s.surface;
    world.groundStation[s.i] = s.groundStation;
    world.decoration[s.i] = s.decoration;
    setTerrain(world, s.i, s.terrain); world.road[s.i] = s.road; world.footpath[s.i] = s.footpath; world.zone[s.i] = s.zone; world.maxTier[s.i] = s.maxTier;
    world.tier[s.i] = s.tier; world.civic[s.i] = s.civic; world.civicSize[s.i] = s.civicSize; world.rubble[s.i] = s.rubble; world.wall[s.i] = s.wall; world.use[s.i] = s.use; world.rail[s.i] = s.rail; world.elevated[s.i]=s.elevated; world.big[s.i] = s.big; world.theme[s.i] = s.theme; world.cam[s.i] = s.cam; world.mansion[s.i] = s.mansion;
  }
  if (u.roads) { world.roadsDirty = true; invalidatePaths(world); computeOcclusion(world); computeRoadDist(world); computeStationDoors(world); } // live, as apply does
  else if (u.op.kind === "use") invalidatePaths(world);
  computeStationDoors(world);
  if (world.doorsMoved) { world.doorsMoved = false; invalidatePaths(world); }
  replanStale(world, { release: false }); // an undo is an op: it rebuilds, and it fires nobody
  computeCamCover(world);
  computeKnowledgeCulture(world); // an undo can put a building or a road back
  refreshServices(world,u.op,decorated);
  resetMeatRoutes(world);
  if (!Object.hasOwn(ground, u.op.kind)) post(world, "build", u.cost);
  for (const k of u.civicKeys||[]) delete world.flags.campaign.civic.best[k];
  if (u.op.kind==="bulldoze" && world.last && u.snap.some(s=>s.greatWork)) refreshLast(world);
  world.log.push({ t: world.tick, op: { kind: "undo" } });
  return { ok: true };
}

/** The L-shaped road path from (ax, ay) to (bx, by): horizontal leg first. */
export function roadL(world, ax, ay, bx, by, straight = false) {
  const tiles = [];
  const push = (x, y) => { if (inBounds(world, x, y)) tiles.push(idx(world, x, y)); };
  if (straight) {
    if (Math.abs(bx - ax) >= Math.abs(by - ay)) by = ay; else bx = ax;
  }
  const sx = Math.sign(bx - ax) || 1;
  for (let x = ax; x !== bx + sx; x += sx) push(x, ay);
  const sy = Math.sign(by - ay) || 1;
  if (by !== ay) for (let y = ay + sy; y !== by + sy; y += sy) push(bx, y);
  return tiles;
}

/** Replay an op from the input log (no re-logging). */
export function replay(world, entry) {
  if (entry.op.kind === "expand") {
    // The replay driver holds the world by reference. Replace the old
    // stride's scratch buffers and undo state along with the saved layers.
    const next = expandedCity(world);
    next.log = world.log;
    for (const key of Object.keys(world)) if (!Object.hasOwn(next, key)) delete world[key];
    Object.assign(world, next);
    return { ok: true };
  }
  if (entry.op.kind === "undo") return undo(world);
  // The action log can travel without any saved map layers. Before
  // three-tile stations, a station entry had no span and meant one tile.
  if (entry.op.kind==="station" && entry.op.span==null)
    return apply(world,{...entry.op,span:1},{log:false});
  // Old 3×3 Heavy shops cost §12 and could fit between existing streets.
  // New log entries always name the Grand tool or explicitly record Light.
  if (entry.op.kind === "market" && entry.op.density !== 1)
    return apply(world, { ...entry.op, density: 1 }, { log: false, legacyHeavyShop: true });
  return apply(world, entry.op, { log: false });
}
