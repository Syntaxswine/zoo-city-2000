// Continuous roof planes for the painted city. The authored solids remain
// authoritative for lot size, placement, signs and room lighting.
import { box, flatSkin } from "./solid.js";
import { RAMPS, rampOf } from "./palette.js";
import { hash } from "./terrain.js";

const width = b => b.a1 - b.a0, depth = b => b.b1 - b.b0;
const inside = (p, q) => p.a0 <= q.a0 + .01 && p.a1 >= q.a1 - .01 &&
  p.b0 <= q.b0 + .01 && p.b1 >= q.b1 - .01;
const mod = (x, d) => x - Math.floor(x / d) * d;
const stone = flatSkin("v", "V", "U"), trim = flatSkin("V", "U", "T");
const tin = flatSkin("/", ":", "_"), brass = flatSkin("]", "[", "}");
const brick = flatSkin("$", "#", "@");
const sea = RAMPS.verdigris.keys, clay = RAMPS.tile.keys;

// The wall inside a gable, with bargeboards and a little leaded attic light.
function pediment(u, span, h, rise, inset, light, style) {
  const x = Math.abs(u - span / 2), margin = span / 2 - inset - x;
  if (margin < .18) return light ? "V" : "U";
  if (margin < .38) return "T";
  if (span < 5 || rise < 3) return light ? "V" : "U";
  const y = (h - rise * .36) / 2;
  const r = Math.sqrt(x * x + y * y);
  if (r < .88 && span >= 6 && rise > 4) {
    if (r > .73) return "T";
    if (r > .56) return "V";
    if (x < .09 || Math.abs(y) < .09) return ":";
    return light ? "=" : "H";
  }
  if (style % 2 === 0) {
    if (x < .16 || h < .4 || Math.abs(x - span * .24) < .12) return "L";
    return light ? "V" : "U";
  }
  return light ? "#" : "@";
}

// Use the two along-roof coordinates rather than screen noise. The metal
// ribs run from eave to ridge. Laid slates overlap in alternating courses.
function covering(keys, u, drop, shade, detail, join) {
  if (join < .14 || drop < .07) return keys[shade + 1];
  if (join < .24 || drop < .115) return keys[shade - 1];
  if (keys === sea || keys === RAMPS.blueSteel.keys) {
    const rib = mod(u, 1.28);
    if (rib < .12) return keys[shade - 1];
    if (detail && rib < .24) return keys[shade + 1];
    return keys[shade];
  }
  const course = Math.floor(drop / .81);
  const t = mod(u + .49 * (course % 2), .98);
  const row = mod(drop, .81);
  if (row < .09 || detail && t < .07) return keys[shade - 1];
  if (detail && row > .72 && t > .16) return keys[shade + 1];
  return keys[shade];
}

// A sloped course in world space. At height v above the eaves the view ray
// is (s + v/2, t + v/2) and the four walls have receded by (da*v, db*v).
// Clip that ray against the four planes and ridge. This also covers a
// vertical gable (zero setback) and a steep, hidden far pitch.
function slope(out, spec, z, height, a, b, x, y) {
  const { base, w, d, rise, keys, style, detail, stacks = [] } = spec;
  const a0 = base.a0 + a, b0 = base.b0 + b, c0 = base.c1 + z;
  const W = w - 2 * a, D = d - 2 * b;
  const da = (x - a) / height, db = (y - b) / height;
  const trace = (h, Y, px, py, turns=0) => {
    const s = (Y + h + c0) * .5 - a0, t = (Y - h + c0) * .5 - b0;
    const va = (W - s) / (da + .5), vb = (D - t) / (db + .5);
    const ba = da > .5 ? s / (da - .5) : Infinity;
    const bb = db > .5 ? t / (db - .5) : Infinity;
    const v = Math.min(height, va, vb, ba, bb);
    if (v < -1e-6 || s + v * .5 < da * v - 1e-6 || t + v * .5 < db * v - 1e-6) return null;
    // Mirrored coordinates restore the exact shingle, drip and chimney
    // positions on the source plan. The sun stays on the screen left.
    const alongA = a + s + v / 2, alongB = b + t + v / 2, c = c0 + v;
    const A = turns>=2 ? w-alongA : alongA;
    const B = turns===1 || turns===2 ? d-alongB : alongB;
    // a + b = Y + c. Return the very same depth as a solid box.
    const depth = Y + 3 * c;
    if (v === height) return { depth, face: 1, key: keys[2], light: .74 };
    const across = v === va || v === ba, back = v === ba || v === bb;
    const u = across ? B : A;
    if ((across ? da : db) === 0) {
      const inset = across ? b + db * v : a + da * v;
      return { depth, face: across ? 3 : 2,
        key: pediment(u, across ? d : w, z + v, rise, inset, !across, style) };
    }
    const dark = (across !== !!(turns&1)) && !back;
    const edge = across ? Math.min(B, d - B) - b - db * v : Math.min(A, w - A) - a - da * v;
    const drop = rise - z - v;
    let light = back ? .74 : dark ? .41 : .59;
    let key = covering(keys, u, drop, dark ? 1 : 2, detail, edge);
    // Copper gathers patina in narrow rivulets. Clay varies by firing and
    // the grit collects just above the gutter. Stain follows the material.
    if (detail) {
      const speck = hash(Math.floor(7*u), Math.floor(5*drop), style);
      const wet = hash(Math.floor(4*u), Math.floor(drop*.32), style + 1);
      if (keys === sea || keys === RAMPS.blueSteel.keys) {
        light += (wet - .64) * .22 + (speck - .5) * .14;
        if (wet + speck * .25 < .18) key = dark ? ":" : ";";
        if (wet + speck * .46 > 1.36) key = dark ? "T" : "U";
      } else {
        const row = Math.floor(drop / .81);
        const tile = hash(Math.floor((u + .49 * (row % 2)) / .98), row, style);
        light += (tile - .59) * .38 + (speck - .5) * .17;
        if (tile + speck * .25 < .17) key = dark ? "T" : "C";
      }
      if (drop + wet * .8 > rise - .3) light -= .16;
    }
    // Lead flashing against each chimney, then a wash of soot.
    for (const s of stacks) {
      const dx = Math.max(s.a0 - base.a0 - A, A + base.a0 - s.a1, 0);
      const dy = Math.max(s.b0 - base.b0 - B, B + base.b0 - s.b1, 0);
      const r2 = dx * dx + dy * dy;
      if (r2 < .08) key = dark ? ":" : ";";
      if (r2 < 5) light -= .3 * (1 - r2 / 5);
    }
    light += .16 * ((v + z) / rise - .5);
    return { depth, face: 1, key, light: Math.max(.02, Math.min(.98, light)) };
  };
  // Only the projected envelope is scanned. Its rear corner is empty above
  // the old skyline, even when the ridge at the centre is physically higher.
  const ceiling = Math.min(c0 + height, a0 + b0 - spec.sky);
  if (ceiling > c0) out.push(box(a0, a0 + W, b0, b0 + D, c0, ceiling, { trace, axial:true }));
}

function pitch(out, spec, shape) {
  const { w, d } = spec;
  const hipped = shape === "hip" || shape === "mansard";
  const alongB = hipped ? d >= w : shape === "front";
  const hip = hipped ? Math.min(w, d) * .32 : 0;
  const x = alongB ? w / 2 - .12 : hip;
  const y = alongB ? hip : d / 2 - .12;
  let a = 0, b = 0, z = 0;
  // Convex, rolled copper shoulders rather than a stack of flat decks.
  const profile = shape === "mansard" || shape === "gambrel"
    ? [[.53, .19], [.8, .42], [.95, .69], [1, 1]] : [[1, 1]];
  // Limit the ridge and each shoulder to the original projected skyline.
  // A low roof can still gain height where its walls recede behind the eaves.
  const room = spec.base.a0 + spec.base.b0 - spec.base.c1 - spec.sky;
  const rise = Math.min(spec.rise, ...profile.map(([up, run]) => (room + (x + y) * run - .03) / up));
  if (rise <= .1) return;
  const body = { ...spec, rise };
  for (const [up, run] of profile) {
    const next = rise * up;
    slope(out, body, z, next - z, a, b, x * run, y * run);
    z = next; a = x * run; b = y * run;
  }
  const { base, keys } = spec;
  const cap = flatSkin(keys[3], keys[2], keys[1]);
  const h = base.c1 + rise;
  if (base.a0 + x + base.b0 + y - h - .55 > spec.sky) {
    out.push(box(base.a0 + x, base.a1 - x, base.b0 + y, base.b1 - y, h - .03, h + .35, cap));
  }
}

// The dormers are small houses in their own right. Their pitched caps cut
// through the main roof at the same depth, so the valleys meet naturally.
function dormer(out, roof, centre, reverse, window) {
  const { base, rise, keys, sky } = roof;
  const z = base.c1, h = Math.min(3.7, rise * .58);
  const a = reverse ? base.a1 - .02 - 2.35 : centre - 1.15;
  const b = reverse ? centre - 1.15 : base.b1 - .02 - 2.35;
  const light = window?.faces.side?.(1, 1, 0, 0) === "-";
  const pane = front => (u, k) => {
    if (u < .31 || u > 1.99 || k < .31 || k > h - .45) return front ? "V" : "U";
    if (Math.abs(u - 1.15) < .1 || Math.abs(k - 1.25) < .1) return "T";
    return light ? "-" : front ? "=" : "H";
  };
  if (a + b - z - h - .68 < sky) return;
  const gable = box(a, a + (reverse ? 2.35 : 2.3), b, b + (reverse ? 2.3 : 2.35), z, z + h,
    { ...stone, side: reverse ? trim.side : pane(true), end: reverse ? pane(false) : trim.end });
  out.push(gable);
  const cap = box(gable.a0 - .2, gable.a1 + .2, gable.b0 - .2, gable.b1 + .2, z + h, z + h + .28, tin);
  out.push(cap);
  pitch(out, { base: cap, w: width(cap), d: depth(cap), rise: 1.45, keys, sky }, reverse ? "side" : "front");
}

// Solve the ray against a cylinder or cone. The octagonal window lights and
// copper ribs follow the same azimuth through both, including in the mirror.
function turret(out, a, b, z) {
  function lathe(r, h, end, cone, paint) {
    const H = end - h, k = cone ? r / H : 0, A = .5 - k * k;
    const trace = (x, y) => {
      const u = (y + h + x) / 2 - a, v = (y + h - x) / 2 - b;
      const B = u + v + 2 * r * k, C = u * u + v * v - r * r;
      const delta = B * B - 4 * A * C;
      if (delta < 0) return null;
      const root = Math.sqrt(delta), t = Math.min(H, (root - B) / (2 * A));
      if (t < 0 || t < (-root - B) / (2 * A)) return null;
      const ax = u + t / 2, by = v + t / 2, angle = Math.atan2(by, ax);
      const section = angle * 4 / Math.PI, panel = Math.floor(section);
      const top = t === H, depth = y + 3 * (h + t);
      const light = top ? .82 : .52 - .29 * Math.cos((panel + .5) * Math.PI / 4);
      const key = paint(t, section - panel, top, ax < by);
      return { depth, key, face: top || cone ? 1 : ax < by ? 2 : 3, light };
    };
    out.push(box(a - r, a + r, b - r, b + r, h, end, { trace }));
  }
  lathe(1.95, 3.6, z + 1.5, false, (t, u, top, sun) => {
    const floor = mod(t + 3.6, 8);
    if (floor < .65 || t < .65 || top) return sun ? "v" : "V";
    if (floor < 1.25 || t < 1.2) return "T";
    if (u < .15 || floor < 2.1 || floor > 6.9) return sun ? "V" : "U";
    if (u < .25 || u > .9 || Math.abs(floor - 5.5) < .15) return "T";
    return sun ? "=" : "H";
  });
  lathe(2.2, z + 1.5, z + 2.4, false, (t, u, top) => top ? "|" : "k");
  lathe(2.08, z + 2.4, z + 12.5, true, (t, u, top, sun) =>
    u < .1 ? "C" : u < .2 ? "V" : sun ? "E" : "D");
  out.push(box(a - .18, a + .18, b - .18, b + .18, z + 11.6, z + 14.6, brass),
    box(a - .34, a + .34, b - .34, b + .34, z + 13.6, z + 14.2, stone));
}

// A roof starts where a slab covers a complete glazed room. Ignore ledges,
// the seam between two storeys, and intentional flat decks with a tank.
function decks(boxes) {
  const rooms = boxes.filter(b => b.faces.glazing && b.c1 - b.c0 >= 5 && width(b) > 4 && depth(b) > 2.5);
  return boxes.filter(b => {
    if (b.c1 - b.c0 > 1.51 || b.c0 < 5 || width(b) < 4.5 || depth(b) < 3.5) return false;
    return rooms.some(r => Math.abs(r.c1 - b.c0) < .01 && inside(b, r)) &&
      !rooms.some(r => r.c0 >= b.c0 && inside(b,r));
  });
}

function remodel(out, boxes, b, style, block, sky, detail, stacks, deck) {
  const w = width(b), d = depth(b);
  const eave = box(b.a0, b.a1, b.b0, b.b1, b.c0, b.c0 + .7, {
    ...tin, side: (u, v) => v < .28 ? "V" : "T", end: (u, v) => v < .28 ? "U" : "_",
  });
  const levels = boxes.filter(p => p.c0 >= b.c0 && inside(b, p) &&
    width(p) >= 3 && depth(p) >= 3 && p.c1 - p.c0 <= 1.6 &&
    Math.abs(p.a0 + p.a1 - b.a0 - b.a1) < .01 && Math.abs(p.b0 + p.b1 - b.b0 - b.b1) < .01);
  const plate = levels[1] || b;
  const ramp = rampOf(plate.faces.top?.(.9, .9, 0, 0))?.name;
  const material = ["tile","wine","verdigris","brick","blueSteel"].includes(ramp) ? RAMPS[ramp].keys : clay;
  const tiled = levels.length > 1, wide = w > d;
  const shoulder = Math.min(w,d);
  const shape = block ? (style % 3 === 2 ? "hip" : "mansard") :
    !tiled ? "hip" : ["front", "hip", "mansard", "gambrel"][style % 4];
  const keys = shape === "mansard" ? sea : material;
  const rise = Math.min(block ? 8.3 : 7.5, shoulder * (shape === "hip" ? .51 : .72));
  const spec = { base: eave, w, d, rise, style, keys, sky, detail, stacks };
  out.push(eave);
  // The old step under a water tank carries a real load. Rise as one
  // continuous plane to that same flat platform, keeping all its supports.
  if (deck) {
    spec.rise = deck.c0 - eave.c1;
    spec.keys = material;
    slope(out, spec, 0, spec.rise, 0, 0, deck.a0 - b.a0, deck.b0 - b.b0);
    return;
  }
  pitch(out, spec, shape);
  // Restore the window rhythm along a whole terrace. A short cottage has
  // space for a single projecting window or a pair over a broad front.
  const reverse = block && !wide;
  if ((block || shape === "mansard" || shape === "gambrel") && rise > 4 && w > 6) {
    const span = reverse ? d : w, lo = reverse ? b.b0 : b.a0;
    const n = Math.max(1, Math.floor((span - 2) / 5.9));
    const window = boxes.find(p => p.faces.glazing && p.c0 > b.c0 && inside(b, p));
    for (let j = 0; j < n; j++) {
      const centre = lo + 2 + (span - 4) * (j + .5) / n;
      dormer(out, spec, centre, reverse, window);
    }
  }
}

/** Use the same footprint, projected extent and anchors as the source.
 * No original box, occupancy skin or cached sprite is modified. */
export function pitchedRoofs(recipe, scale = 1) {
  const house = /^R([12])-(?:cottage|two-storey)-(\d)(?:-facade-(\d))?/.exec(recipe.name);
  const court = /^R(?:2x2-(terrace-court|garden-villas)|3x3-(towers))-(\d)/.exec(recipe.name);
  if (!house && !court) return recipe;
  const { boxes } = recipe;
  // A water tower stands on a flat deck. Keep that whole assembly together.
  const tanks = boxes.filter((p,i) => {
    const stave = boxes[i + 1];
    return stave && Math.abs(p.c1 - p.c0 - .6) < .01 && width(p) > 3 &&
      Math.abs(width(p) - depth(p)) < .01 && width(stave) < .5 &&
      Math.abs(stave.c1 - stave.c0 - 5) < .01 && Math.abs(stave.c0 - p.c1) < .01;
  });
  const platforms = new Map();
  const roofs = decks(boxes).filter(b => {
    const tank = tanks.find(p => inside(b, p) && p.c0 > b.c0);
    if (!tank) return true;
    const deck = boxes.filter(p => inside(b, p) && inside(p, tank) && p.c0 > b.c1 &&
      width(p) > 4 && depth(p) > 4 && p.c1 < tank.c0 - 1).at(-1);
    if (deck) platforms.set(b, deck);
    return !!deck;
  });
  if (!roofs.length) return recipe;
  const stacks = boxes.filter(p => width(p) > 1 && width(p) <= 2.4 && depth(p) > 1 && depth(p) <= 2.4 && p.c1 - p.c0 >= 4.8 &&
    roofs.some(b => inside(b,p) && p.c1 > b.c0 + 3));
  const crown = court?.[2] && boxes.find(b => b.c0 >= 40 && b.c1 - b.c0 > 7 && width(b) >= 6 && depth(b) >= 6);
  const keep = [], extent = [...recipe.extent];
  // Remove old steps, flat caps, dormers and rooftop railings. The original
  // high points still bound the sprite even when a new roof falls below them.
  for (const p of boxes) {
    const old = roofs.some(b => p.c0 >= b.c0 && p.c0 < (platforms.get(b)?.c0 ?? Infinity) && (inside(b, p) || (
      p.c0 > b.c0 && p.a0 >= b.a0 - .55 && p.a1 <= b.a1 + .55 &&
      p.b0 >= b.b0 - .55 && p.b1 <= b.b1 + .55)));
    const tower = crown && (p === crown || p.c0 >= crown.c1);
    const chimney = stacks.some(s => p.a0 >= s.a0 - .35 && p.a1 <= s.a1 + .35 &&
      p.b0 >= s.b0 - .35 && p.b1 <= s.b1 + .35 && p.c0 >= s.c0);
    // A cantilevered tank leg can fall inside the porch's footprint too.
    const tank = tanks.some(t => inside(t, p) && p.c0 >= t.c1 - 4.01);
    if (old && !chimney && !tower && !tank) extent.push({ ...p, faces: {} });
    else keep.push(p);
  }
  const sky = Math.min(...[...keep, ...extent].map(p => p.a0 + p.b0 - p.c1));
  const style = house ? (5 * Number(house[2]) + 3 * Number(house[1]) + 7 * Number(house[3] || 0) + 1) % 31 :
    court[1] === "garden-villas" ? 2 : 0;
  roofs.forEach((b, i) => remodel(keep, boxes, b, style + i, !!court, sky, scale >= 2, stacks, platforms.get(b)));
  if (court?.[1] === "terrace-court") {
    const mirror = court[3] === "1";
    turret(keep, mirror ? 9.5 : 29.6, mirror ? 29.6 : 9.5, 24);
  }
  if (house?.[1] === "2" && house[2] === "3" && style % 4 === 2) {
    const b = roofs[0], a = b.a1 - 1.55, y = b.b1 - 1.55;
    if (a + y - b.c0 - 16.7 >= sky) turret(keep, a, y, b.c0);
  }
  for (const s of stacks) {
    // Courses at the neck, a projecting coping and a soot-dark flue.
    keep.push(box(s.a0 - .1, s.a1 + .1, s.b0 - .1, s.b1 + .1, s.c1 - 1.55, s.c1 - 1.16, trim));
    if (s.a0 + s.b0 - s.c1 - sky > 1.6 && s.c0 === 0) {
      keep.push(box(s.a0 - .18, s.a1 + .18, s.b0 - .18, s.b1 + .18, s.c1, s.c1 + .65, stone),
        box(s.a0 + .18, s.a1 - .18, s.b0 + .18, s.b1 - .18, s.c1 + .65, s.c1 + 1.25, brick),
        box(s.a0 + .38, s.a1 - .38, s.b0 + .38, s.b1 - .38, s.c1 + 1.25, s.c1 + 1.31, tin));
    }
  }
  return { ...recipe, boxes: keep, extent };
}
