// Half of a paired avenue. u runs along the street, v points IN towards
// the other tile. Draw to the edge of the diamond on the shared side so
// the two halves have one surface, with a gold rule on each side of v=8.
import { groundSprite, grassKey, hash, TILE_ANCHOR } from "./terrain.js";
import { N, E, S, W, pavementKey, tarmacKey } from "./roads.js";
import { keysOf } from "./palette.js";

const ASPH = keysOf("asphalt"), GOLD = keysOf("rust"), IRON = keysOf("blueSteel");
const STONE = keysOf("fabric"), IVORY = keysOf("limestone")[3];
const cache = new Map();
const abs = Math.abs;

// Flanged cast-iron grate. Two brass bolts hold the frame on each side.
function grate(x, y, scale) {
  const dx = abs(x), dy = abs(y);
  if (dx > 1.25 || dy > .57) return null;
  if (dx > 1.13 || dy > .48) return x + y < 0 ? ASPH[0] : IRON[2];
  if (scale >= 4 && abs(dx - .98) < .087 && abs(dy - .31) < .085) return GOLD[3];
  if (dx > .86 || dy > .36) return IRON[1];
  return (x + 1) % .4 < .21 ? IRON[0] : IRON[2];
}

// Each tile carries half of the cast-iron access cover in the junction.
function cover(x, y) {
  const r = x*x + y*y;
  if (r > 1.76) return null;
  if (r > 1.51) return ASPH[0];
  if (r > 1.12) return x+y < 0 ? IRON[2] : IRON[1];
  if (abs(x) < .15 && abs(y) > .66) return IRON[0];
  return (x + y + 2) % .54 < .15 || (x - y + 2) % .54 < .15 ? IRON[2] : IRON[0];
}

const stopBar = t => abs(t - 5.55) < .24 || abs(t - 6.94) < .19;

function surface(side, mask, through, cross, busy, axis, mouth) {
  const ns = axis === (N|S);
  const sign = side === E || side === S ? 1 : -1;
  const outer = side === E ? W : side === W ? E : side === N ? S : N;
  const street = !!(mask & outer);
  const period = busy ? 4 : 8;
  return (a, b, px, py, scale) => {
    const u = (ns ? b : a) - 8;
    const v = ((ns ? a : b) - 8) * sign;
    const d = abs(u);
    const end = u < 0 ? (ns ? N : W) : (ns ? S : E);
    const paired = !!(through & end), arm = !!(mask & end);
    const capped = !arm && d >= 5;
    const inside = mouth && end===mouth;
    const branch = street && (inside || d < 5) && v < -5;

    // Ordinary pavements wrap corners and the short end of a dead end.
    // No kerb crosses an opening to the paired half.
    if (capped || (v <= -5 && !branch)) {
      if (!street && scale >= 2 && !capped) {
        const drain = grate(u + sign * 2.8, v + 5.57, scale);
        if (drain) return drain;
      }
      return pavementKey(mask, a, b, px, py, scale) || grassKey(px, py);
    }

    // At the last paired tile let the inner kerb ease out of the centre
    // seam. Reuse the ordinary flags in the kerb's shifted coordinates;
    // the final cross-section must register with an ordinary 10-unit arm.
    if (v > 0 && arm && !paired && d > 4.25) {
      const t = Math.min(1, (d - 4.25) / 3.55);
      const edge = 8 - 3*t*t*(3 - 2*t);
      const inset = v - edge;
      if (inset >= 0) {
        const p = 8 + sign * (5 + inset);
        return pavementKey(axis, ns ? p : a, ns ? b : p, px, py, scale) || grassKey(px, py);
      }
      if (inset > -.45 && t > .17) return ASPH[0];
    }
    if ((v <= -4.5 && (!street || (!inside && d >= 5))) || (!arm && d >= 4.5) ||
        (branch && !inside && d >= 4.5)) return ASPH[0];

    if (cross) {
      // Paired stop lines across the approaches, followed by a broken
      // quarter-circle tracing the mouth of each turning pocket.
      // Two boulevards share one open centre and one iron cover.
      if ((!inside && arm && stopBar(d) && v > -4.1 && v < (paired ? 7 : 4.1)) ||
          (branch && stopBar(-v) && d < (inside ? 7 : 4.1))) {
        return scale > 1 && hash(px, py, 72) < .09 ? STONE[2] : STONE[3];
      }
      if (street && arm && !inside && d < 5 && v <= 0 && v > -5 &&
          abs(Math.hypot(5 - d, 5 + v) - 5) < .17 &&
          abs((d + v + 5) % 2.5 - 1.25) < .72) return STONE[3];
      const casting = cover(mouth ? u+(mouth===E || mouth===S ? -8 : 8) : u, sign * (v - 8));
      if (casting) return casting;
    } else {
      if (v > 7.22 && (paired || d < 3.8)) {
        if (v >= 7.74) return ASPH[0];
        return scale > 1 && hash(px, py, 19) < .1 ? GOLD[2] : GOLD[3];
      }
      if (abs(v) <= .25 && (arm || d < 4) &&
          abs((u + 8) % period - period / 2) < (busy ? .92 : 1.65))
        return scale > 1 && hash(px, py, 33) < .15 ? STONE[3] : IVORY;
    }
    // Worn wheel tracks on the two running lines. The asphalt weather
    // pass adds the varied patches, wet tar and broken repair seams.
    if (scale >= 2 && !cross && abs(abs(abs(v) - 2.88) - 1) < .24 &&
        hash(px, py, 76) < .68) return ">";
    return tarmacKey(px, py);
  };
}

export function boulevardSprite(side, mask, through, cross = false, busy = false, mouth = 0) {
  const axis = side === E || side === W ? N|S : E|W;
  const name = `road-${axis}-boulevard-${side}-${mask}-${through}-${+cross}-${mouth}${busy ? "-busy" : ""}`;
  if (!cache.has(name)) {
    cache.set(name, groundSprite({ name, anchor: TILE_ANCHOR, tags: ["ground", "road", "boulevard"] },
      surface(side, mask, through, cross, busy, axis, mouth)));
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
