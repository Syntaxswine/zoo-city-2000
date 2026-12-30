// rail.js — the 16 rail tiles and the station. SPEC §12.4c.
//
// The same arm composition as roads.js (mask N=1 E=2 S=4 W=8, the arms
// evaluated in world space, never pixel-flipped): a ballast bed 6 of the
// tile's 16 units wide in dark earth, a sleeper every two units across each
// arm, and two rails 1.2 units either side of the arm's centre line in the
// asphalt ramp's lightest key. The margins are the same dithered grass as
// the road's, so a rail tile never shows a different green.
//
// THE STATION is a standing solid over a rail tile: a platform slab along
// one side of the track and a shelter with a lamp and a clock, so the
// track sprite shows under the canopy. Its axis is the track's ("ns" runs
// along b); the platform sits on the +a side of a N–S track and the +b side
// of an E–W one. A station is served when a road reaches it within
// ROAD_REACH; passengers walk the intervening forecourt (sim/fields.js).
// The art does not know, and the card says.

import { defineSprite } from "./format.js";
import { keysOf } from "./palette.js";
import { box, render, flatSkin, A_STEP, RECIPES } from "./solid.js";
import { groundSprite, grassKey, hash, TILE_ANCHOR } from "./terrain.js";
import { onRoad, roadKey, tarmacKey, pavementKey, bridgeBoxes } from "./roads.js";

const EARTH = keysOf("earth"); // q r s t u
const ASPH = keysOf("asphalt"); // 1 2 3 4
const CONC = keysOf("concrete"); // % ^ & * (
export const N = 1, E = 2, S = 4, W = 8;
const HALF = 3; // half the bed's width, units
const RAIL_AT = 1.2; // a rail's offset from the arm's centre line
const RAIL_W = 0.45;

/** Is world point (a, b) on the bed of `mask`? Points outside the tile continue the arm (roads.js's rule). */
export function onRail(mask, a, b) {
  const ca = a - 8, cb = b - 8;
  const inA = Math.abs(ca) < HALF, inB = Math.abs(cb) < HALF;
  if (inA && inB) return true;
  if (inA && cb < 0 && mask & N) return true;
  if (inA && cb > 0 && mask & S) return true;
  if (inB && ca > 0 && mask & E) return true;
  if (inB && ca < 0 && mask & W) return true;
  return false;
}

/** Which arm axis a bed point belongs to: "ns" (along b), "ew" (along a), or "pad" at the centre. */
function armOf(mask, a, b) {
  const ca = a - 8, cb = b - 8;
  const inA = Math.abs(ca) < HALF, inB = Math.abs(cb) < HALF;
  if (inA && inB) {
    // The pad: a junction shows sleepers of the arm the point leans toward.
    if (Math.abs(cb) >= Math.abs(ca) && mask & (N | S)) return "ns";
    if (mask & (E | W)) return "ew";
    return mask & (N | S) ? "ns" : "pad";
  }
  if (inA) return "ns";
  return "ew";
}

/** Rail surface key at (a, b, px, py) for mask; null off the bed. */
export function railKey(mask, a, b, px, py) {
  if (!onRail(mask, a, b)) return null;
  const axis = armOf(mask, a, b);
  const ca = a - 8, cb = b - 8;
  if (axis === "pad") return EARTH[0];
  const across = axis === "ns" ? ca : cb; // distance across the arm
  const along = axis === "ns" ? b : a; // position along the arm
  if (Math.abs(Math.abs(across) - RAIL_AT) < RAIL_W) return ASPH[3]; // the rails
  if (Math.floor(along) % 2 === 0 && Math.abs(across) < HALF - 0.5) return EARTH[2]; // a sleeper
  return hash(px, py, 83) < 0.15 ? EARTH[1] : EARTH[0]; // ballast
}

const railFn = (mask) => (a, b, px, py) => railKey(mask, a, b, px, py) || grassKey(px, py, 0);

/** RAILS[mask] — 16 sprites (ground diamonds with a recipe, so the hi-res set can remake them at 2×). */
export const RAILS = Array.from({ length: 16 }, (_, mask) => groundSprite({ name: `rail-${mask}`, anchor: TILE_ANCHOR, tags: ["ground", "rail"] }, railFn(mask)));

export function railSprite(mask) {
  return RAILS[mask & 15];
}

// ------------------------------------------------------------------ station

const IRON = flatSkin(";", ":", "_"), BRASS = flatSkin("v", "]", "[");
const GREEN = flatSkin("|", "l", "k"), ENAMEL = flatSkin("l", "k", "j");
const OAK = flatSkin("V", "t", "r"), WINE = flatSkin("~", ")", ",");
const PLATFORM = {
  ...flatSkin("S", "R", "Q"),
  top: (u, v) => u < .46 ? "v" : u % 2.5 < .13 || (v + (u < 2.5 ? 0 : 1.6)) % 3.2 < .13 ? "R" : "S",
};

// Cast bezel, enamel dial, twelve indices and hands at ten past ten.
const CLOCK = {
  // The platform clock hangs from a post behind its round enamel case.
  left(u,k) {
    const x = (u-1.85)/1.85, y = (k-3.78)/3.78;
    const r = Math.hypot(x,y);
    if (r>1) return null;
    if (r>.91) return "j";
    if (r>.81) return "[";
    if (r>.7 && Math.abs(Math.sin(Math.atan2(y,x)*4))<.12) return "V";
    return Math.abs(x)<.22 && y>-.24 ? ":" : y<-.42 ? "l" : "k";
  },
  end(u, k) {
    const x = (u - 1.85) / 1.85, y = (k - 3.78) / 3.78, r = Math.hypot(x, y);
    if (r > 1) return null;
    if (r > .91) return "j";
    if (r > .75) return y < 0 ? "V" : "[";
    if (r < .15 || r < .68 && Math.abs(y + .61 * Math.abs(x)) < .1) return "<";
    if (r > .56 && Math.abs(Math.sin(Math.atan2(y, x) * 6)) < .4) return "r";
    return "v";
  },
};

// Across the platform a always runs from the rails (11) to the street
// (16); b runs along it. Turning the plan turns the face artwork too.
function stationBoxes(axis, pavilion) {
  const boxes = [];
  function add(a0, a1, b0, b1, z, h, skin) {
    if (axis === "ns") boxes.push(box(a0, a1, b0, b1, z, h, skin));
    else boxes.push(box(b0, b1, a0, a1, z, h, {
      ...skin, side: skin.end, end: skin.side, back: skin.left, left: skin.back,
      top: skin.top && ((u, v, x, y) => skin.top(v, u, x, y)),
    }));
  }
  add(11, 16, 0, 16, 0, 1.58, PLATFORM);
  add(15.94, 16, 0, 16, .14, .51, IRON);
  const start = pavilion ? 7 : .48, end = pavilion ? 15.68 : 11.43;
  // Open, ribbed canopy with iron knees above the bench.
  for (const b of [start + .93, end - .93]) {
    add(12.82, 13.85, b - .32, b + .32, 1.58, 9.07, IRON);
    add(12.6, 14, b - .49, b + .49, 1.58, 2.54, ENAMEL);
    add(12.7, 13.94, b - .4, b + .4, 2.54, 2.9, BRASS);
    add(12.54, 14.26, b - .51, b + .51, 7.59, 8.23, GREEN);
    add(11.65, 15.49, b - .77, b + .77, 8.23, 9.07, ENAMEL);
  }
  const seat0 = start + 2.06, seat1 = end - 2.06;
  for (const b of [seat0 + .32, seat1 - .32]) add(13.25, 14.9, b - .2, b + .2, 1.58, 3.43, IRON);
  add(13.07, 13.43, seat0, seat1, 3.3, 5.68, OAK);
  for (const a of [13.2, 13.88, 14.56]) add(a, a + .55, seat0, seat1, 3.27, 3.8, OAK);
  const accent = pavilion ? WINE : ENAMEL;
  add(11.04, 15.95, start, end, 9, 9.69, accent);
  add(11.02, 15.98, start, end, 9.69, 10.04, BRASS);
  add(11.05, 15.96, start, end, 10.04, 10.63, {
    ...accent, top: (a, b) => b % 1.55 < .22 ? "j" : a > 3 ? "k" : "l",
  });
  add(12.32, 14.52, start + .25, end - .25, 10.63, 11.35, {
    ...ENAMEL, top: (a, b) => b % 1.55 < .21 ? "k" : a < .29 ? "|" : "l",
  });
  // Frosted glass pendant beneath the eaves.
  const b = (start + end) / 2;
  add(15.35, 15.76, b - .18, b + .18, 7.96, 9, IRON);
  add(14.86, 15.99, b - .63, b + .63, 7.49, 8.09, BRASS);
  add(14.96, 15.93, b - .56, b + .56, 6.14, 7.54, flatSkin("v", "-", "-"));
  add(15.12, 15.86, b - .44, b + .44, 5.77, 6.14, IRON);
  if (pavilion) {
    const booth = (u, k) => {
      if (u < .35 || u > 4.72 || k < .66 || k > 8.77) return ")";
      if (k > 6.5) return k < 6.98 || u % 1.48 < .16 ? "," : "~";
      if (k < 1.91 || k > 5.84) return "V";
      return Math.abs(u - 2.48) < .15 ? "r" : k < 3.04 ? "-" : "=";
    };
    add(11.49, 15.55, .83, 5.91, 1.58, 11.65, {
      top: () => "V", side: (a, k) => a < .47 || a > 3.59 ? ")" : booth(a + .5, k), end: booth, glazing: true,
    });
    add(15.46, 16, 1.23, 5.48, 5.12, 5.71, BRASS);
    add(11.1, 15.91, .41, 6.32, 11.65, 12.56, WINE);
    add(11.23, 15.8, .55, 6.18, 12.56, 13, BRASS);
    add(11.54, 15.49, .87, 5.91, 13, 13.81, WINE);
    add(12.06, 15.02, 1.3, 5.41, 13.81, 14.61, WINE);
  }
  // The ticket office carries its clock above its window. At
  // the open halt a shorter stand keeps a sightline under the shelter.
  const p = pavilion ? 3.4 : 13.73, z = pavilion ? 13.7 : 7.86;
  add(13.75, 14.41, p - .37, p + .37, pavilion ? 14.61 : 1.58, z + 5, IRON);
  add(13.47, 14.66, p - .53, p + .53, z - .22, z + .89, BRASS);
  add(14.33, 14.85, p - 1.85, p + 1.85, z, z + 7.56, CLOCK);
  return boxes;
}

const makeStation = (axis, variant = 0) => {
  const boxes = stationBoxes(axis, variant);
  const r = render(boxes, { hub: A_STEP / 2 });
  const s = defineSprite({ name: `station-${axis}${variant ? "-pavilion" : ""}`, anchor: r.anchor, rows: r.rows, tags: ["building", "station"] });
  RECIPES.set(s, { name: s.name, boxes, hub: A_STEP / 2, footprint: [1, 1], extent: [], stamps: [] }); // the hi-res set re-renders it at 2×
  return s;
};
export const STATIONS = { ns: makeStation("ns"), ew: makeStation("ew") };
export const STATION_VARIANTS = {ns:[STATIONS.ns,makeStation("ns",1)],ew:[STATIONS.ew,makeStation("ew",1)]};

export function stationSprite(axis = "ns", variant = 0) {
  return STATION_VARIANTS[axis === "ew" ? "ew" : "ns"][(variant >>> 0) % 2];
}

// ------------------------------------------------------------------ the level crossing

/**
 * THE LEVEL CROSSING (SPEC §7.9, §12.4c) — a road and a line on one tile.
 *
 * The road half is drawn by roads.js's own predicate and the line half by
 * this file's, each from the tile's LIVE mask, so a crossing can never
 * disagree with the road beside it or the track beside it — and one whose
 * neighbour came down draws the stub it has become rather than a straight
 * run that is no longer there. Where the two overlap the ballast, the
 * sleepers and the lane dash all stop and the two rails run flush in the
 * tarmac, which is what a crossing looks like from above; where the line
 * leaves the road it is ordinary track again. The one piece of furniture is
 * a concrete apron in each corner where the road's edge meets the bed's
 * edge — composed from BOTH masks, so a stub grows only the corners it
 * still has.
 *
 * The family is 16 road masks × 16 rail masks × busy = 512 tiles, so it is
 * composed LAZILY and cached: a city pays for the crossings it actually
 * has, and a city with none pays nothing — which is why `squareOnCrossings`
 * below is a function and not a const. The four square-on tiles the rule
 * allows (SPEC §7.9) are in the audit and on the sheet; the suite walks all
 * 512 for legality.
 */
const APRON = 1.5; // the concrete corner, in units

/** Crossing surface key at (a, b, px, py) for the two masks; null off both. */
export function crossingKey(roadMask, railMask, busy, a, b, px, py, scale = 1) {
  const onBed = onRail(railMask, a, b);
  const onTar = onRoad(roadMask, a, b);
  if (onBed && onTar) {
    const axis = armOf(railMask, a, b);
    // A line with no neighbour left is a bare bed pad and has no direction to
    // lay rails along — `art.rail(0)` draws it as bare ballast, and so does
    // this. Falling through to tarmac here made a crossing whose line had been
    // bulldozed off BOTH sides pixel-identical to a plain road, while the city
    // went on charging for the line, counting it, riding it and smoking it.
    if (axis === "pad") return railKey(railMask, a, b, px, py);
    const across = axis === "ns" ? a - 8 : b - 8;
    if (Math.abs(Math.abs(across) - RAIL_AT) < RAIL_W) return ASPH[3]; // the rails, flush in the road
    return tarmacKey(px, py); // no ballast, no sleeper, no dash where the line crosses
  }
  if (onBed) return railKey(railMask, a, b, px, py);
  if (onTar) return roadKey(roadMask, busy, a, b, px, py, scale);
  const nearRoad = onRoad(roadMask, a + APRON, b) || onRoad(roadMask, a - APRON, b) || onRoad(roadMask, a, b + APRON) || onRoad(roadMask, a, b - APRON);
  const nearBed = onRail(railMask, a + APRON, b) || onRail(railMask, a - APRON, b) || onRail(railMask, a, b + APRON) || onRail(railMask, a, b - APRON);
  if (nearRoad && nearBed) return CONC[1]; // the apron in the corner
  return pavementKey(roadMask, a, b, px, py, scale);
}

const crossFn = (roadMask, railMask, busy) => (a, b, px, py, scale) => crossingKey(roadMask, railMask, busy, a, b, px, py, scale) || grassKey(px, py, 0);

const CROSSINGS = new Map();

/** The crossing of `roadMask` and `railMask` — composed on first sight and kept (512 in the family; a city builds the few it has). */
export function crossingSprite(roadMask, railMask, busy = false) {
  const rd = roadMask & 15;
  const rl = railMask & 15;
  const b = busy ? 1 : 0;
  const key = (rd << 5) | (rl << 1) | b;
  let s = CROSSINGS.get(key);
  if (!s) {
    s = groundSprite({ name: `crossing-${rd}-${rl}${b ? "-busy" : ""}`, anchor: TILE_ANCHOR, tags: ["ground", "rail", "crossing"] }, crossFn(rd, rl, !!b));
    CROSSINGS.set(key, s);
  }
  return s;
}

/**
 * The four the rule allows (SPEC §7.9), keyed by the LINE's axis:
 * `squareOnCrossings()[busy][railAxis]`. A FUNCTION, not a const: at module
 * scope it would rasterise four diamonds on every import and the family
 * would not be lazy after all — only 508 of the 512 would be. The audit and
 * the sheet call it; the game never does.
 */
export const squareOnCrossings = () => [0, 1].map((busy) => ({
  ns: crossingSprite(E | W, N | S, !!busy), // a N–S line across an E–W road
  ew: crossingSprite(N | S, E | W, !!busy), // an E–W line across a N–S road
}));

export const RAIL_BRIDGES = Array.from({length:16},(_,mask)=>{
  const boxes=bridgeBoxes(mask,(a,b,x,y)=>railKey(mask,a,b,x,y));
  const r=render(boxes,{hub:A_STEP/2});
  const s=defineSprite({name:`rail-bridge-${mask}`,anchor:r.anchor,rows:r.rows,tags:["ground","rail","bridge"]});
  RECIPES.set(s,{name:s.name,boxes,hub:A_STEP/2,footprint:[1,1],extent:[],stamps:[]});return s;
});
export const railBridgeSprite = mask => RAIL_BRIDGES[mask&15];

/** Every rail sprite, named, for the audit. */
export function allRail() {
  const out = [...RAILS,...RAIL_BRIDGES].map((s) => ({ name: s.name, sprite: s }));
  for(const axis of ["ns","ew"]) for(const sprite of STATION_VARIANTS[axis]) out.push({name:sprite.name,sprite});
  const sq = squareOnCrossings();
  for (const busy of [0, 1]) for (const axis of ["ns", "ew"]) out.push({ name: sq[busy][axis].name, sprite: sq[busy][axis] });
  return out;
}
