// roads.js — the 16 road tiles, the busy variant, and the bridge. SPEC §12.4.
//
// THE MASK. Bit N = 1 (ty − 1, up-right on screen), E = 2 (tx + 1,
// down-right), S = 4 (ty + 1, down-left), W = 8 (tx − 1, up-left). A road
// tile is the union of a centre pad and one ARM per set bit; the three
// authored strips SPEC names — straight (N|S), corner (N|E), stub (N) — are
// exported below as the reference rows, and every mask is that same arm
// composition evaluated in world space rather than by flipping pixels,
// because a pixel flip of a 2:1 diamond lands half a pixel off and shows a
// seam down the tile's spine. (Rotating the ARM by 90° in world space is
// exact; rotating its pixels is not.)
//
// The carriageway is 10 of the tile's 16 units wide. A granite kerb and
// flagstones occupy the verge, leaving both lanes clear. The scale belongs
// to diamond(), so a block joint or stripe keeps its position at every zoom.
//
// THE BRIDGE is a deck box on two piers (four for a junction), rendered by
// solid.js, whose top face is skinned with the SAME road predicate — so a
// bridge tile's road lines up with the road tiles on either bank. It stands
// DECK_TOP (3) px above the water and the deck slab is 2 px thick (a
// 1.5-px slab sampled every other column and its rail came out as white
// dots). A straight deck is the road's width plus a HALF-UNIT PARAPET each
// side, drawn on purpose in mid concrete '&': round 2 made the deck exactly
// road width and let the top skin fall back to light concrete wherever the
// rasteriser's sample landed on a = a0 or a1 (`onRoad` is strict), which
// happens on alternate columns of a 2:1 edge — a boundary-sample stipple,
// not a rail. Now the rim is a deliberate 2-px line plus its own faces.
// The un-roaded top of a corner/junction deck is the same '&', not the
// palette's lightest key (which read as a white L). Anything standing on a
// bridge tile is lifted by DECK_TOP: the painter applies an item's `dy`,
// and the scene in tools/shots.mjs sets dy = −DECK_TOP for walkers on
// bridge tiles; the renderer must do the same for `road === 2` (it does
// not yet — see the round-3 report).

import { defineSprite, T } from "./format.js";
import { keysOf } from "./palette.js";
import { box, render, litSkin, A_STEP, RECIPES } from "./solid.js";
import { diamond, groundSprite, grassKey, hash, TILE_ANCHOR } from "./terrain.js";

const ASPH = keysOf("asphalt"); // 1 2 3 4
const CONC = keysOf("concrete");
const STONE = keysOf("fabric"); // P Q R S — shadow, mortar, flags, kerb
const BRASS = keysOf("rust");
const STEEL = keysOf("blueSteel");
const LIME = keysOf("limestone");

export const N = 1, E = 2, S = 4, W = 8;
const HALF = 5; // half the road width, in units
const ARMS = Array.from({ length: 16 }, (_, mask) => [N, E, S, W].filter(bit => mask & bit).length);

/** Is world point (a, b) on the road of `mask`? Points outside the tile continue the arm. */
export function onRoad(mask, a, b) {
  const ca = a - 8, cb = b - 8;
  const inA = Math.abs(ca) < HALF, inB = Math.abs(cb) < HALF;
  if (inA && inB) return true;
  if (inA && cb < 0 && mask & N) return true;
  if (inA && cb > 0 && mask & S) return true;
  if (inB && ca > 0 && mask & E) return true;
  if (inB && ca < 0 && mask & W) return true;
  return false;
}

// The longer of the two offsets points at the nearest tile edge. If a
// road goes through that edge, follow it. Otherwise use its end face.
// This wraps the same pavement around a dead end, a turn and a junction.
function alongA(mask, a, b) {
  return Math.abs(a - 8) > Math.abs(b - 8)
    ? !!(mask & (a < 8 ? W : E))
    : !(mask & (b < 8 ? N : S));
}

/** The sidewalk outside the road. The last half-unit is the grass verge. */
export function pavementKey(mask, a, b, px, py, scale = 1) {
  const eastWest = alongA(mask, a, b);
  const along = eastWest ? a : b;
  const across = eastWest ? b : a;
  const d = Math.abs(across - 8) - HALF;
  if (d < 0 || d >= 2.5) return null;
  const sun = across < 8;
  // A small cast-iron storm drain on one side of a through street.
  if (scale >= 2 && !sun && (mask === (E | W) || mask === (N | S))
      && along > 8 && along < 9.75 && d < 1.1) {
    if (along > 9.6 || d > 0.96) return STEEL[2];
    if (along < 8.14 || d < 0.12) return ASPH[0];
    return (along - 8) % 0.375 < 0.18 ? STEEL[0] : STEEL[2];
  }
  if (d < 0.5) {
    if (along % 2 < 0.14) return STONE[1];
    if (scale >= 2 && d < 0.12) return sun ? LIME[2] : LIME[3];
    return STONE[3];
  }
  if (d >= 2.25) return sun ? STONE[1] : STONE[0];
  // Offset the joints on facing sidewalks. A large slab changes colour
  // as a whole, with just a little grit on the stone.
  const slab = along + (sun ? 0 : 2);
  if (slab % 4 < 0.16 || d < 0.63) return STONE[1];
  if (scale >= 2 && (slab % 4 < 0.25 || d < 0.74)) return STONE[3];
  const grit = hash(px, py, 32);
  if (grit < 0.022) return STONE[1];
  if (grit > 0.98) return STONE[3];
  return (Math.floor(slab / 4) + Number(eastWest)) % 3 ? STONE[2] : "O";
}

// Raised iron rim, recessed diagonal grid and two lifting holes.
function manhole(a, b) {
  const r2 = a * a + b * b;
  if (r2 > 1.45) return null;
  if (r2 > 1.16) return ASPH[0];
  if (r2 > 0.91) return a + b < 0 ? STEEL[2] : STEEL[1];
  if (Math.abs(a) < 0.15 && Math.abs(b) > 0.55) return ASPH[0];
  return (a + 2) % 0.5 < 0.13 || (b + 2) % 0.5 < 0.13 ? STEEL[2] : STEEL[0];
}

/** Road surface key at (a, b, px, py) for mask; null for off-road. */
export function roadKey(mask, busy, a, b, px, py, scale = 1) {
  if (!onRoad(mask, a, b)) return null;
  const eastWest = alongA(mask, a, b);
  const along = eastWest ? a : b;
  const across = Math.abs((eastWest ? b : a) - 8);
  const arm = Math.abs(along - 8);
  if (across >= 4.5) {
    // A slotted drain at each street corner, cut into the dark gutter.
    if (ARMS[mask] >= 3 && arm > 5.4 && arm < 7 && along % 0.5 < 0.25) return ASPH[3];
    return ASPH[0];
  }
  if (ARMS[mask] >= 3) {
    // Paired stop lines across the approaches and a cast-iron access
    // cover at the junction. The middle stays clear for vehicles.
    if (across < 4 && (arm > 5.25 && arm < 5.75 || arm > 6.75 && arm < 7.25)) {
      return scale >= 2 && hash(px, py, 23) < 0.08 ? STONE[2] : STONE[3];
    }
    const cover = manhole(a - 8, b - 8);
    if (cover) return cover;
  } else if (ARMS[mask]) {
    // Amber paint rounds a bend in world space, so adjacent arms always
    // meet on the centreline. Busy streets have brighter, closer dashes.
    const turn = ARMS[mask] === 2 && mask !== (N | S) && mask !== (E | W);
    const lane = turn
      ? Math.abs(Math.hypot(Math.max(0, 4 - (a - 8) * (mask & E ? 1 : -1)),
                             Math.max(0, 4 - (b - 8) * (mask & S ? 1 : -1))) - 4)
      : across;
    const spacing = busy ? 4 : 8;
    // Include the quarter-unit edges so a half-unit sample grid still sees
    // the lane marking on either side of a level crossing.
    if (lane <= 0.25 && (turn || (along + spacing / 2 + 1) % spacing < 2)) return busy ? BRASS[3] : BRASS[2];
    // Wear follows wheel pairs, not the screen's pixel grid.
    if (scale >= 2 && !turn && Math.abs(Math.abs(across - 2.25) - 1) < 0.28 && hash(px, py, 76) < 0.65) return ">";
  }
  return tarmacKey(px, py);
}

/** The plain tarmac at a screen pixel — the road away from its kerb and its dashes. The level crossing (rail.js) lays its rails in this, so the two can never disagree about what a road looks like. */
export function tarmacKey(px, py) {
  const h = hash(px, py, 61);
  return h < 0.015 ? ASPH[0] : h > 0.986 ? ASPH[2] : h < 0.22 ? ">" : ASPH[1];
}

const roadFn = (mask, busy) => (a, b, px, py, scale) =>
  roadKey(mask, busy, a, b, px, py, scale) || pavementKey(mask, a, b, px, py, scale) || grassKey(px, py, 0);
function roadRows(mask, busy) {
  return diamond(roadFn(mask, busy));
}

/** The three reference strips SPEC §12.4 names. */
export const STRIP_STRAIGHT = roadRows(N | S, false);
export const STRIP_CORNER = roadRows(N | E, false);
export const STRIP_STUB = roadRows(N, false);

/** ROADS[busy ? 1 : 0][mask] — 32 sprites (ground diamonds with a recipe, so the hi-res set can remake them at 2×). */
export const ROADS = [0, 1].map((busy) =>
  Array.from({ length: 16 }, (_, mask) => groundSprite({ name: `road-${mask}${busy ? "-busy" : ""}`, anchor: TILE_ANCHOR, tags: ["ground", "road"] }, roadFn(mask, !!busy)))
);

export function roadSprite(mask, busy = false) {
  return ROADS[busy ? 1 : 0][mask & 15];
}

// ------------------------------------------------------------------ bridge

/** Height of the bridge deck above the water, in px; lift what stands on it by this. */
export const DECK_TOP = 3;
const DECK_THICK = 2;
const PARAPET = 0.5;
export function bridgeBoxes(mask, surface = (a,b,x,y) => roadKey(mask, false, a,b,x,y)) {
  const straightNS = mask === (N | S);
  const straightEW = mask === (E | W);
  const a0 = straightNS ? 8 - HALF - PARAPET : 0, a1 = straightNS ? 8 + HALF + PARAPET : 16;
  const b0 = straightEW ? 8 - HALF - PARAPET : 0, b1 = straightEW ? 8 + HALF + PARAPET : 16;
  const deckSkin = {
    top: (a, b, x, y) => surface(a + a0, b + b0, x, y) || CONC[2],
    side: () => CONC[1],
    end: () => CONC[0],
  };
  const pierTop = DECK_TOP - DECK_THICK;
  const pier = litSkin(CONC, { height: pierTop });
  const boxes = [];
  if (straightNS) {
    boxes.push(box(a0 + 0.5, a1 - 0.5, 0.5, 2.5, 0, pierTop, pier), box(a0 + 0.5, a1 - 0.5, 13.5, 15.5, 0, pierTop, pier));
  } else if (straightEW) {
    boxes.push(box(0.5, 2.5, b0 + 0.5, b1 - 0.5, 0, pierTop, pier), box(13.5, 15.5, b0 + 0.5, b1 - 0.5, 0, pierTop, pier));
  } else {
    for (const [pa, pb] of [[0.5, 0.5], [13.5, 0.5], [0.5, 13.5], [13.5, 13.5]]) boxes.push(box(pa, pa + 2, pb, pb + 2, 0, pierTop, pier));
  }
  boxes.push(box(a0, a1, b0, b1, pierTop, DECK_TOP, deckSkin));
  return boxes;
}

export const BRIDGES = Array.from({ length: 16 }, (_, mask) => {
  const boxes = bridgeBoxes(mask);
  const r = render(boxes, { hub: A_STEP / 2 });
  const s = defineSprite({ name: `bridge-${mask}`, anchor: r.anchor, rows: r.rows, tags: ["ground", "bridge"] });
  RECIPES.set(s, { name: s.name, boxes, hub: A_STEP / 2, footprint: [1, 1], extent: [], stamps: [] }); // the hi-res set re-renders it at 2×
  return s;
});

export function bridgeSprite(mask) {
  return BRIDGES[mask & 15];
}

/** Every road sprite, named, for the audit. */
export function allRoads() {
  const out = [];
  for (const busy of [0, 1]) for (const s of ROADS[busy]) out.push({ name: s.name, sprite: s });
  for (const s of BRIDGES) out.push({ name: s.name, sprite: s });
  return out;
}
