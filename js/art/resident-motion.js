// Articulate the fully dressed standing figure. Distance and idle time are
// walker-local and already respect pause. No clock, random draws or extra
// state to serialize. The same phase is used at every zoom.
import { BODY, BUILDS, CITIZEN_DETAILS, citizenSprite } from "./citizens.js";
import { citizenHat } from "./wardrobe.js";
import { shift } from "./palette.js";
import { hash01 } from "../sim/rng.js";

const strides = Array.from({length: 8}, (_, i) => "walk" + i);
const unit = (id, salt) => (hash01(id, salt, 737) + 1) % 1;

export function residentPose(w, reduced = false) {
  if (reduced || w.riding || w.done) return "still";
  const id = w.id ?? w.citizen ?? 0;
  if (!(w.idle > 0) && !(w.standUntil > 0) && Number.isFinite(w.dist)
      && (w.frame === 1 || w.frame === 2)) {
    // Small feet take shorter steps. A little individual variation keeps
    // commuters starting at the same door from marching in lockstep.
    const rate = (w.age === "cub" ? 3.25 : w.age === "elder" ? 2.72 : 2.42) + .16 * unit(id, 3);
    return strides[Math.floor((w.dist * rate + unit(id, 2)) * 8) & 7];
  }
  if (!(w.idle > 0) || !Number.isFinite(w.idle)) return "still";
  const t = w.idle, seed = unit(id, 4);
  // A pair of friends greet each other on arrival. Other greetings are
  // occasional, and hands stay busy with a cart or a sack.
  const hello = w.kind === "meeting" ? .16 + seed * .58 : w.kind === "park" ? .4 + seed * 1.5 : .4 + seed * 13;
  const beat = (t - hello) % (14 + 6 * seed);
  if (beat >= 0 && beat < .92 && !w.carry && w.kind !== "predation") {
    if (beat < .13 || beat > .79) return "look";
    return beat > .31 && beat < .6 ? "tip" : "wave";
  }
  if ((t + unit(id, 5) * 3) % (3.25 + seed) < .12) return "blink";
  const rest = (t + unit(id, 6) * 5) % (5.8 + seed);
  if (rest < .69) return "look";
  if (rest > 2.6 && rest < 3.42) return "pause";
  return "still";
}

// One ankle's path in the plane of travel, in native sprite pixels.
// Contact through toe-off is linear. Swing clears the pavement and the
// other ankle, with the knee leading the shoe. The opposite leg lags by 4.
const reach = [2.8, 1.4, 0, -1.4, -2.8, -2.94, -.67, 1.82];
const lift = [0, 0, 0, 0, .05, 1.48, 1.54, .83];
const bend = [.06, .39, .12, 0, .19, .76, .97, .42];
const bob = [-.25, 0, -.58, -.78];
const sway = [0, .64, 1, .7, 0, -.64, -1, -.7];
const clamp = x => Math.max(0, Math.min(1, x));
const mix = (a, b, t) => a + (b-a) * t;

// On a back view the tail covers part of the legs. These bounds
// [first row, left edge, right edge) enclose the authored tail stamps.
// Front views need no such table: the body itself masks the tail.
const backTails = {
  fox: [12, 5, 9], beaver: [15, 3, 9], raccoon: [12, 6, 9],
  mouse: [13, 6, 9], rabbit: [13, 5, 7], pig: [13, 5, 8],
  cow: [13, 5, 7], wolf: [12, 4, 8], cat: [9, 9, 12],
  hawk: [13, 4, 8],
};
const cubRows = [".x&&&^x.", ".x&&&^x.", "..xxxx..", "..yy.x..", ".yyy.xx."];

export function animateCitizen(grid, info, s, pose, style) {
  const { species, age, facing, ox, lift: top } = info;
  const cub = age === "cub", west = facing[1] === "w", front = facing[0] === "s";
  const carry = cub ? null : info.carry;
  const curl = !cub && front && (species === "cat" || species === "mouse");
  if (!pose || (pose === "still" || pose === "blink") && carry !== "cart" && !curl) return;
  const walk = pose.startsWith("walk"), k = walk ? +pose[4] : 0;
  const look = pose === "look", rest = pose === "pause", tip = pose === "tip";
  const greet = !carry && (pose === "wave" || tip);
  const build = BUILDS[species], wings = !cub && species === "hawk";
  const body = cub ? cubRows : BODY[build].se[0];
  const centre = cub ? 4 : 6, shoulder = cub ? 7 : 8;
  const longCoat = !cub && !info.suit && [1, 2, 5].includes(style);
  const hip = cub ? 10 : longCoat ? 16 : 14, foot = cub ? 12 : 20;
  const size = cub ? .57 : age === "elder" || carry ? .85 : 1;
  const near = front ? -1 : 1;
  const weight = walk ? sway[k] : 0;
  const px = n => Math.round(n * s);
  const dx = px(weight * (cub ? .27 : .38));
  // A cub's subpixel rise otherwise rounds away at the overview scale.
  const dy = px(walk ? bob[k % 4] * (cub && s === 1 ? .8 : size) : 0);
  const chin = px(look ? .72 : rest ? -.53 : tip ? .31 : 0);
  const hat = citizenHat(info, style);
  const flick = rest && !hat && !carry && !["tortoise", "hawk", "skunk"].includes(species)
    && !(cub && (species === "owl" || species === "cow"));
  const tail = !cub && backTails[species];
  const wag = walk ? sway[(k + 2) % 8] : look ? -.82 : rest ? .75 : 0;

  // Work in the original east-facing coordinates. Reflect both the read
  // and the write, preserving the artist's west-facing colour and light.
  const h = grid.length, w = grid[0].length;
  const x0 = (ox + 2) * s, y0 = (top + 4) * s;
  const source = grid.map(row => west ? row.slice().reverse() : row.slice());
  for (const row of grid) row.fill(".");
  function put(x, y, c) {
    if (c !== "." && x >= 0 && x < w && y >= 0 && y < h) grid[y][west ? w - 1 - x : x] = c;
  }
  function ink(x, y) {
    return source[y0 + Math.floor(y * s)]?.[x0 + Math.floor(x * s)] || ".";
  }
  function line([ax, ay], [bx, by], r, color) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx-ax, by-ay)*2*s));
    for (let j = 0; j <= n; j++) {
      const cx = mix(ax,bx,j/n)*s + x0 + dx, cy = mix(ay,by,j/n)*s + y0 + dy;
      const R = r*s;
      for (let y = Math.floor(cy-R); y < cy+R; y++) for (let x = Math.floor(cx-R); x < cx+R; x++) {
        if ((x+.5-cx)**2 + (y+.5-cy)**2 <= R*R) put(x,y,color);
      }
    }
  }
  const ankle = side => (side === 1 ? k : k + 4) % 8;
  // Keep sleeves fixed at the shoulder. Below the elbow their swing is
  // opposite to the foot on the same side. A laden arm stays by its load.
  function swing(side) {
    if (!walk || species === "tortoise" || carry && side === near) return 0;
    const forward = -reach[ankle(side)];
    const arc = side === near && side * forward < 0 ? .94 : .42;
    return forward * (wings ? .2 : arc) * size;
  }
  const left = swing(-1), right = swing(1);
  const bodyAt = (x, y) => body[y - shoulder]?.[x] ?? ".";
  // In the suit pattern only fur not covered by the trousers is visible.
  // This preserves the fine holes between stripes, a curl and its ribbon.
  const pattern = !front && tail && (info.suit ? info : CITIZEN_DETAILS.get(
    citizenSprite(species, facing, 0, age, {look: info.look, suit: true})));
  function backTailAt(x, y) {
    if (!pattern || y < tail[0] || y > 18 || x < tail[1] || x >= tail[2]) return false;
    const key = pattern.authored[pattern.lift + y][pattern.ox + (west ? 11 - x : x)];
    return "wxyzWXYZ".includes(key) && !(species === "cat" && y < 13 && x === 9);
  }

  // A moving leg uncovers the rest of the cart. Rebuild its tray and
  // wheels on the street plane, lifting only the grip with the carrier.
  const carrier = carry === "cart" && CITIZEN_DETAILS.get(
    citizenSprite(species, facing, 0, age, {look: info.look, suit: info.suit}));
  if (carrier) {
    for (let j = 14*s; j < 20*s; j++) for (let i = 0; i < 8*s; i++) {
      const x = (i+.5)/s, y = (j+.5)/s;
      const axle = x < 4 ? 1.58 : 6.42;
      const r = (x-axle)**2 + (y-18.53)**2;
      let c = ".";
      if (y < 17.9) {
        const band = x < .55 || x > 7.45 || Math.abs(x-4) < .27;
        c = y < 14.46 ? "V" : y > 17.27 ? "q" : band ? "r" : y < 15.74 ? "u" : y < 16 ? "s" : "t";
        if (band && Math.abs(y-15) < .18) c = "]";
      }
      if (r < 1.94) c = r < .18 ? "]" : r < .7 ? "?" : "<";
      put(x0 + (front ? -4*s+i : 16*s-1-i), y0+j, c);
    }
    const grip = front ? (build === "big" ? 1.4 : 2.5) : build === "small" ? 9.5 : 11.5;
    line([grip,12.5], [(front ? .1 : 11.9)-dx/s, 14.5-dy/s], .52, "r");
  }

  // A few narrow tails have their root hidden by the stationary leg.
  // Paint that little section first so a stride can uncover it.
  if (!cub && (front || species === "cat")) {
    const root = {cat: front ? [0,13] : [10,13], mouse:[2,13], beaver:[2,15], pig:[2,13]}[species];
    if (root) {
      const [x, y] = root, c = ink(x+.5, y+.5);
      for (let j = 0; j < s; j++) {
        const iy = y0 + y*s + j + dy;
        const lx = front ? x : centre, rx = front ? centre : x+1;
        for (let i = lx*s; i < rx*s; i++) put(x0+i+dx, iy, c);
      }
    }
  }
  if (curl) {
    const cat = species === "cat";
    const c = ink(.5, cat ? 12.5 : 15.5);
    const a = cat ? [.5,13.5] : [2.5,13.5], b = [cat ? 2.5 : .5, 15.5];
    line(a, b, .46, c);
    if (cat) line(b, [3.5, 13.5], .43, c);
  }

  // The first pass keeps the head, jacket, silhouette and accessories
  // together. Feet, moving hands and visible tail are drawn independently.
  for (let iy = 0; iy < h; iy++) {
    const v = (iy - y0 + .5) / s, y = Math.floor(v);
    for (let ix = 0; ix < w; ix++) {
      const c = source[iy][ix];
      if (c === ".") continue;
      const x = Math.floor((ix-x0)/s), side = x < centre ? -1 : 1;
      const part = bodyAt(x, y);
      const head = y <= shoulder - (cub ? 1 : 0);
      const arm = y >= (cub ? 7 : 9) && y <= (cub ? 8 : 12) && !wings
        && (part === "x" || part === "y");
      let ax = dx, ay = dy;
      if (carrier && y >= 11 && (carrier.authored[y]?.[west ? 11 - x : x] ?? ".") === ".") continue;
      if (head) {
        ax += chin;
        if (flick && x >= centre && y < 3 && species !== "skunk") ax += px((3 - v) * .39);
      } else if (backTailAt(x, y)) {
        continue; // in front of the trousers
      } else if (walk && y >= hip && (part !== "." || species === "tortoise")) {
        continue;
      } else if (arm || (wings && y < 16 && (x < 3 || x >= 9))) {
        if (greet && side === 1 && y > shoulder) continue;
        // The nearer sleeve is painted on top of the coat below.
        if (arm && side === near && walk) continue;
        const u = clamp((v - shoulder - (cub ? 1 : 2)) / (wings ? 5 : cub ? 1 : 2.7));
        ax += px((side < 0 ? left : right) * u);
      } else if (front && part === "." && x < centre && (tail || species === "skunk")
          && info.authored[top + y]?.[ox + (west ? 11 - x : x)] !== ".") {
        const f = clamp((Math.abs(v - (species === "beaver" ? 15 : 13)) - 1) / 4);
        ax += px(wag * f);
      }
      put(ix + ax, iy + ay, c);
    }
  }

  // Swing the near forearm across the shirt. On the return stroke the
  // elbow trails and the wrist rises a little as it passes the hip.
  if (walk && !wings) {
    const travel = near === -1 ? left : right;
    const first = cub ? 7 : 9, last = cub ? 9 : 13;
    for (let j = first*s; j < last*s; j++) {
      const u = clamp(((j+.5)/s - first - .6) / (cub ? 1.15 : 2.9));
      const ax = dx + px(travel * (.58 * u + .42 * u * u));
      const ay = dy - px(Math.abs(travel) * .36 * u * u);
      for (let x = near < 0 ? 0 : centre; x < (near < 0 ? centre : 2*centre); x++) {
        const y = Math.floor(j / s), part = bodyAt(x,y);
        if (part !== "x" && part !== "y" || backTailAt(x,y)) continue;
        for (let f = 0; f < s; f++) {
          const ix = x0 + x*s + f;
          put(ix + ax, y0 + j + ay, source[y0+j][ix]);
        }
      }
    }
  }

  // Draw the far leg first. Resample the pant leg above a rigid shoe so
  // a raised foot bends its knee without flattening its sole. Depth also
  // affects the vertical position of heel strike on the isometric street.
  if (walk) for (const side of [-near, near]) {
    const p = ankle(side), stride = reach[p] * size;
    const offset = stride - side * (cub ? .44 : 1.28);
    const ground = (front ? stride : -stride) * .27 - .7 * size + side * near * .46 * size;
    const heel = Math.min(0, Math.max(px((hip-foot)*.44), px(ground - lift[p] * size)));
    const start = y0 + hip*s + dy, end = y0 + foot*s + heel;
    const shoe = Math.min((cub ? 1 : 2)*s, Math.floor((end - start)*.42));
    const length = end - start - shoe;
    const knee = offset * .39 + bend[p] * size;
    for (let j = 0; j < end - start; j++) {
      const srcY = j >= length ? foot*s - (end-start-j)
        : hip*s + Math.floor((j+.5) / length * ((foot-hip)*s - shoe));
      const y = Math.floor(srcY/s), u = clamp((j+.5) / (length+shoe*.5));
      const move = u < .5 ? mix(dx, px(knee), u*2) : mix(px(knee), px(offset), u*2-1);
      for (let x = side < 0 ? 0 : centre; x < (side < 0 ? centre : centre*2); x++) {
        if (bodyAt(x, y) === ".") continue;
        let from = x;
        if (backTailAt(x, y)) {
          for (const b of [x + side, x - side, 11 - x]) {
            if (bodyAt(b, y) !== "." && !backTailAt(b, y)) { from = b; break; }
          }
        }
        for (let f = 0; f < s; f++) {
          const c = backTailAt(from, y) ? (y >= 18 ? "<" : ">") : source[y0 + srcY][x0 + from*s + f];
          put(x0 + x*s + f + Math.round(move), start+j, c);
        }
      }
    }
  }

  if (!front && tail) {
    for (let j = tail[0]*s; j < 19*s; j++) {
      const y = Math.floor(j/s);
      const f = clamp((Math.abs(j/s - 13) - 1) / 4);
      const xShift = dx + px(wag * f * 1.12);
      for (let i = tail[1]*s; i < tail[2]*s; i++) {
        const x = Math.floor(i/s);
        if (!backTailAt(x,y)) continue;
        put(x0+i+xShift, y0+j+dy, source[y0+j][x0+i]);
      }
    }
  }

  if (greet) {
    // Two separate positions for the lifted paw. The palm swings inward
    // toward the brim and out again, with the elbow still by the coat.
    const edge = cub ? 6 : build === "small" ? 9 : 11;
    const coat = ink(edge + .25, cub ? 7.5 : 10.5);
    const glove = ink(edge + .5, cub ? 8.5 : 12.5);
    const cuff = shift(coat, 1);
    const elbow = cub ? [8.23, 7.83] : tip ? [12.48, 8.69] : [11.95, 9.74];
    const palm = cub ? (tip ? [7.63, 4.65] : [8.96, 5.37])
      : tip ? [11.12, hat ? 3.02 : 5.46] : [12.84, 6.05];
    const radius = cub ? .62 : .85;
    const joint = [cub ? 5.58 : build === "stout" ? 8.75 : edge-.87, shoulder+1.35];
    if (s > 1) {
      line(joint, elbow, radius+.24, shift(coat,-1));
      line(elbow, palm, radius+.24, shift(coat,-1));
    }
    line(joint, elbow, radius, coat);
    line(elbow, palm, radius, coat);
    line([palm[0]-.43, palm[1]+.47], [palm[0]+.49, palm[1]+.47], radius*.47, cuff);
    line(palm, [palm[0]-.14, palm[1]-.82], radius, glove);
    line(palm, [palm[0]-.84, palm[1]-.32], radius*.51, glove);
    if (s === 4) {
      line([palm[0]-.24, palm[1]-.79], [palm[0]+.21, palm[1]-.96], radius*.28, shift(glove, 1));
    }
  }
}
