// One 16-unit strip of a four- or six-lane boulevard. u increases along
// the street, v across it. All distances are in the rotated world plane.
import { groundSprite, grassKey, hash, TILE_ANCHOR } from "./terrain.js";
import { N, E, S, W, pavementKey, tarmacKey } from "./roads.js";
import { pavedRail } from "./track-bed.js";
import { taperProgress } from "../boulevards.js";
import { keysOf } from "./palette.js";

const ASPH = keysOf("asphalt"), GOLD = keysOf("rust"), IRON = keysOf("blueSteel");
const STONE = keysOf("fabric"), IVORY = keysOf("limestone")[3], BRONZE = keysOf("earth")[4];
const cache = new Map();
const abs = Math.abs;

// Flanged cast-iron grate. Two bronze bolts hold the frame on each side.
function grate(x, y, scale) {
  const dx = abs(x), dy = abs(y);
  if (dx > 1.25 || dy > .57) return null;
  if (dx > 1.13 || dy > .48) return x + y < 0 ? ASPH[0] : IRON[2];
  if (scale >= 4 && abs(dx - .98) < .087 && abs(dy - .31) < .085) return BRONZE;
  if (dx > .86 || dy > .36) return IRON[1];
  return (x + 1) % .4 < .21 ? IRON[0] : IRON[2];
}

// Cast-iron access cover at the shared centre of the two streets.
function cover(x, y) {
  const r = x*x + y*y;
  if (r > 1.76) return null;
  if (r > 1.51) return ASPH[0];
  if (r > 1.12) return x+y < 0 ? IRON[2] : IRON[1];
  if (abs(x) < .15 && abs(y) > .66) return IRON[0];
  return (x + y + 2) % .54 < .15 || (x - y + 2) % .54 < .15 ? IRON[2] : IRON[0];
}

const stopBar = t => abs(t - 5.55) < .24 || abs(t - 6.94) < .19;

// The low nibble points to every strip meeting this tile, including
// both neighbours on the middle strip. Bit 4 marks a six-lane road.
const SIX = 16;
function centre(code) {
  const sides = code & 15;
  const span = code & SIX ? 16 : 8;
  if (sides === E || sides === S) return span;
  if (sides === W || sides === N) return -span;
  return 0;
}

// A single coordinate frame for the whole approach. s increases toward
// the narrow road, x outward toward the moving kerb. If both kerbs move,
// mirror the same sweep across the original centre line.
const mergeProfiles = new WeakMap();
export const mergeProfile = sprite => mergeProfiles.get(sprite);
const sweeps = new Map();

// Pixel centres at 4× lie on a 1/32 unit lattice. Measure the moving
// kerb once along that lattice, so its mortar joints run perpendicular
// to the tangent and the flags stay evenly spaced on a short S bend.
function sweep(length, span) {
  const id = length*64 + span;
  if (sweeps.has(id)) return sweeps.get(id);
  const n = length * 16 * 32;
  const path = [];
  let arc = 0;
  for (let i = 0; i <= n; i++) {
    const tile = Math.min(length - 1, Math.floor(i / 512));
    const t = taperProgress({ length, index: length-1-tile }, i/512-tile-.5);
    const edge = -span*t;
    if (i) arc += Math.hypot(1/32, edge - path[i-1].edge);
    path.push({ t, edge, arc });
  }
  const pitch = 4*Math.round(arc/4)/arc;
  for (let i = 0; i <= n; i++) {
    const p = path[i];
    p.slope = i && i < n ? (path[i+1].edge - path[i-1].edge)*16 : 0;
    // Limit flare at the tight end of a two-strip, one-tile reverse curve.
    p.stretch = Math.hypot(1, span === 32 && length === 1 ? .7*p.slope : p.slope);
    p.arc *= pitch;
  }
  sweeps.set(id, path);
  return path;
}

function fan(side, taper) {
  const four = taper.from === 4;
  const half = four ? 13 : 21;
  const symmetric = taper.drop === 0;
  const span = taper.toTwo && !four && !symmetric ? 32 : 16;
  const path = sweep(taper.length, span);
  const sign = taper.drop & (E|S) ? 1 : -1;
  const toward = taper.end & (E|S) ? 1 : -1;
  const base = (taper.length - taper.index - .5) * 16;
  const offset = centre(side);
  return (u, v) => {
    const s = base + toward*u;
    const x = symmetric ? abs(v-offset) : sign*(v-offset);
    const { t, edge, slope, stretch, arc } = path[Math.round(s*32)];
    const gap = (x - half - edge)/stretch;
    const run = arc + gap*slope;
    // Distance from the fixed kerb. A folded, symmetric profile never
    // reaches this edge: both sides use the same moving pavement.
    const fixed = x + half;
    const mid = x - (symmetric ? 0 : edge/2);
    let tyre;
    if (taper.toTwo) {
      // All lanes on either side meet the normal street's wheel ruts.
      // Start with two lanes at 8 ± 2.88, or three at 2.88 and 16 ± 2.88.
      const wide = 1-t, z = abs(mid) - 2.25*t;
      tyre = four ? Math.min(abs(z-5.12*wide), abs(z-10.88*wide)) :
        Math.min(abs(z-2.88*wide), abs(z-13.12*wide), abs(z-18.88*wide));
    } else {
      tyre = Math.min(abs(x+18.88), abs(x+13.12), abs(x+2.88+10.24*t),
        abs(x-2.88+5.76*t), abs(x-13.12+16*t), abs(x-18.88+16*t));
    }
    return { s, x, t, mid, fixed, gap, run, slope, stretch, tyre };
  };
}

// Pale coping, recessed seams, iron catch basins and a narrow strip of
// loose gravel between the outer row of setts and the grass.
function curvedPavement({ gap, run, s, x }, px, py, scale) {
  const grain = hash(Math.floor(s*4), Math.floor(x*4), 37);
  const fleck = hash(px, py, 43);
  if (gap >= 2.5) {
    const grit = .7*grain + .3*fleck;
    if (gap < 2.83 + grit*.64) return grit < .34 ? "M" : grit < .68 ? "N" : "t";
    if (gap < 3.86 && grain < .35) return fleck < .6 ? "n" : "s";
    return grassKey(px, py);
  }
  const slab = run + 4;
  if (scale >= 2) {
    const drain = grate(slab % 16 - 8, .58 - gap, scale);
    if (drain) return drain;
  }
  if (gap < .5) {
    if (slab % 2 < .15) return STONE[1];
    if (scale >= 2 && gap < .13) return IVORY;
    return STONE[3];
  }
  if (gap >= 2.25) return STONE[0];
  if (slab % 4 < .17 || gap < .63) return STONE[1];
  if (scale >= 2 && (slab % 4 < .26 || gap < .73)) return STONE[3];
  if (fleck < .02) return STONE[1];
  return Math.floor(slab/4)%3 ? STONE[2] : "O";
}

// Each former lane divider approaches the continuing lane on its
// own side. Stop the strokes before they touch a wheel track. Taking
// widths normal to the road keeps steep one-tile merges legible.
function twoLanePaint(p, taper, busy, dash, ivory) {
  const { t, mid, slope } = p;
  const six = taper.from === 6, z = abs(mid);
  const rate = slope / (six && taper.drop ? 32 : 16);
  const speed = taper.drop ? slope*.5 : 0;
  const median = z / Math.hypot(1,speed);
  // Two fine gold rules join into a single amber stripe, picking up
  // the ordinary road's length, phase and colour at the narrow end.
  const spread = Math.min(1, Math.max(0, (.84-t)*4));
  if (median < .25+.53*spread) {
    if (median < .26*spread) return ASPH[0];
    if (spread) return GOLD[3];
    if (dash < 1) return busy ? GOLD[3] : GOLD[2];
  }
  if (t < .78 && dash < (busy ? .92 : 1.65)*(1-.8*t)) {
    const direction = Math.sign(mid);
    const inner = Math.hypot(1, speed + direction*5.12*rate);
    if (abs(z-8+5.12*t) <= .25*inner) return ivory;
    if (six && t < .72) {
      const outer = Math.hypot(1, speed + direction*13.12*rate);
      if (abs(z-16+13.12*t) <= .25*outer) return ivory;
    }
  }
  return null;
}

function mergeSurface(axis, profile, busy, cap, taper) {
  const ns = axis === (N|S), period = busy ? 4 : 8;
  return (a, b, px, py, scale) => {
    const u = (ns ? b : a) - 8, v = (ns ? a : b) - 8;
    const p = profile(u,v);
    const { s, x, t, gap, run, slope, stretch, tyre } = p;
    // A short boulevard extension can finish at a cul-de-sac on its
    // broad end. Keep the return pavement where there is no approach.
    if (cap && s < 4.2) return cap(a, b, px, py, scale);
    if (p.fixed <= 0) {
      const drain = scale >= 2 && grate(u + (v < 0 ? 2.8 : -2.8), 5.57 - abs(v), scale);
      return drain || pavementKey(axis, a, b, px, py, scale) || grassKey(px, py);
    }
    if (gap >= 0) return curvedPavement(p, px, py, scale);
    if (p.fixed <= .5 || gap > -.5) return ASPH[0];

    const ivory = scale > 1 && hash(px, py, 33) < .15 ? STONE[3] : IVORY;
    const dash = abs(s%period - period/2);
    if (taper.toTwo) {
      const paint = twoLanePaint(p, taper, busy, dash, ivory);
      if (paint) return paint;
    } else {
      // Six into four keeps the gold pair and the outer dividers.
      const median = abs(p.mid) / Math.hypot(1,slope*.5);
      if (median < .78) {
        if (median <= .26) return ASPH[0];
        return scale > 1 && hash(px, py, 19) < .1 ? GOLD[2] : GOLD[3];
      }
      if (dash < (busy ? .92 : 1.65) &&
          (abs(x+16) <= .25 || abs(x-16+16*t) <= .25*stretch)) return ivory;
      if (t < .79 && dash < (busy ? .92 : 1.65)*(1-.8*t) &&
          (abs(x+8+5.12*t) <= .25*Math.hypot(1,slope*.32) ||
           abs(x-8+10.88*t) <= .25*Math.hypot(1,slope*.68))) return ivory;
    }

    // Fluted ivory guides tucked just inside the curving gutter.
    if (t > .05 && t < .95 && gap > -1.06 && gap*stretch > -1.84 && gap < -.58 &&
        (run - gap) % 1.85 < .49) return STONE[3];
    if (scale >= 2 && abs(tyre - 1) < .24 && hash(px, py, 76) < .68) return ">";
    return tarmacKey(px, py);
  };
}

function surface(side, mask, through, cross, busy, axis, mouth, adjacent) {
  const ns = axis === (N|S);
  const before = ns ? N : W, after = ns ? S : E;
  const left = ns ? W : N, right = ns ? E : S;
  const offset = centre(side), branchOffset = centre(mouth);
  const period = busy ? 4 : 8;
  return (a, b, px, py, scale) => {
    const u = (ns ? b : a) - 8, v = (ns ? a : b) - 8;
    const d = abs(u), w = abs(v);
    const end = u < 0 ? before : after, edge = v < 0 ? left : right;
    const arm = !!(mask & end), inner = !!(side & edge);
    const next = (u < 0 ? adjacent : adjacent >> 5) & 31;
    const joined = inner && (through & end) && (!next || (next & edge));
    // The middle strip has lateral road neighbours by definition. Only
    // the outer strips touch a side street or need any roadside furniture.
    const street = !inner && cross && (mask & edge);
    const inside = !!(mouth & end);
    const capped = !arm && d >= 5;
    const branch = street && (inside || d < 5) && w > 5;

    if (capped || (!inner && w >= 5 && !branch)) {
      if (!street && scale >= 2 && !capped) {
        const drain = grate(u + (v < 0 ? 2.8 : -2.8), 5.57 - w, scale);
        if (drain) return drain;
      }
      return pavementKey(mask, a, b, px, py, scale) || grassKey(px, py);
    }

    // Ease a disappearing strip into the ordinary pavement. At 6→4
    // one side of the middle strip stays open, the other gains a kerb.
    if (inner && arm && !joined && d > 4.25) {
      const t = Math.min(1, (d - 4.25) / 3.55);
      const inset = w - 8 + 3*t*t*(3 - 2*t);
      if (inset >= 0) {
        const p = 8 + Math.sign(v) * (5 + inset);
        return pavementKey(axis, ns ? p : a, ns ? b : p, px, py, scale) || grassKey(px, py);
      }
      if (inset > -.45 && t > .17) return ASPH[0];
    }
    if ((!inner && w >= 4.5 && (!street || (!inside && d >= 5))) ||
        (!arm && d >= 4.5) || (branch && !inside && d >= 4.5)) return ASPH[0];

    if (cross) {
      // Only the exterior approaches get stop lines. A T opens the
      // entire crossing, but has a turning pocket on the connected side.
      if ((!inside && arm && stopBar(d) && w < (joined ? 7 : 4.1)) ||
          (branch && stopBar(w) && d < (inside ? 7 : 4.1))) {
        return scale > 1 && hash(px, py, 72) < .09 ? STONE[2] : STONE[3];
      }
      if (street && arm && !inside && d < 5 && w < 5 &&
          abs(Math.hypot(5 - d, 5 - w) - 5) < .17 &&
          abs((d - w + 5) % 2.5 - 1.25) < .72) return STONE[3];
      const casting = cover(u - branchOffset, v - offset);
      if (casting) return casting;
    } else {
      // At a change in width both adjoining rows draw half of the same
      // smoothstep, using the new centre in *this* strip's coordinates.
      const t = d / 16;
      const line = next ? offset + (centre(next) - offset)*t*t*(3 - 2*t) : offset;
      const centreDistance = abs(v - line);
      if (centreDistance < .78 && ((through & end) || d < 3.8)) {
        if (centreDistance <= .26) return ASPH[0];
        return scale > 1 && hash(px, py, 19) < .1 ? GOLD[2] : GOLD[3];
      }

      // Outer strips split at their own centre. The other two dividers
      // straddle the inner seams, drawn half on each adjoining tile.
      const divider = (offset !== 0 && w <= .25) ||
        ((side & SIX) && inner && w >= 7.75 && (joined || d < 3.8));
      if (divider && (arm || d < 4) &&
          abs((u + 8) % period - period / 2) < (busy ? .92 : 1.65))
        return scale > 1 && hash(px, py, 33) < .15 ? STONE[3] : IVORY;
    }
    // Wheel tracks follow the two running lines within each strip.
    if (scale >= 2 && !cross && abs(abs(w - 2.88) - 1) < .24 &&
        hash(px, py, 76) < .68) return ">";
    return tarmacKey(px, py);
  };
}

// adjacent contains the neighbouring strip codes at a change of width:
// five bits for N/W, five for S/E, all in the current view.
export function boulevardSprite(side, mask, through, cross = false, busy = false, mouth = 0, adjacent = 0, taper = null, tracks = 0) {
  const axis = side & (E|W) ? N|S : E|W;
  const change = taper ? `-fan-${taper.end}-${taper.drop}-${taper.index}-${taper.length}${taper.toTwo ? "-to2" : ""}` :
    adjacent ? `-to-${adjacent}` : "";
  const name = `road-${axis}-boulevard-${side}-${mask}-${through}-${+cross}-${mouth}${change}${tracks?"-crossing-"+tracks:""}${busy ? "-busy" : ""}`;
  if (!cache.has(name)) {
    const profile = taper && fan(side, taper);
    const plain = surface(side, mask, through, cross, busy, axis, mouth, adjacent);
    const cap = profile && !(through & (axis ^ taper.end)) ? plain : null;
    const draw = profile ? mergeSurface(axis, profile, busy, cap, taper) : plain;
    const crossing = (a,b,px,py,s)=>pavedRail(tracks,a,b,px,py) || draw(a,b,px,py,s);
    const sprite = groundSprite({ name, anchor: TILE_ANCHOR, tags: ["ground", "road", "boulevard"] }, tracks?crossing:draw);
    if (profile) mergeProfiles.set(sprite, profile);
    cache.set(name, sprite);
  }
  return cache.get(name);
}

// Outline the whole run, leaving the lane markings visible while pricing it.
export function boulevardRim(edges) {
  const name="boulevard-rim-"+edges;
  if (!cache.has(name)) {
    cache.set(name,groundSprite({name,anchor:TILE_ANCHOR,tags:["glyph"]}, (a,b) =>
      ((edges & N) && b<.75) || ((edges & E) && a>=15.25) ||
      ((edges & S) && b>=15.25) || ((edges & W) && a<.75) ? "(" : null));
  }
  return cache.get(name);
}
