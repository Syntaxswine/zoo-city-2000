// Tin roofs, curved wings and whitewalls. Unlike axis-aligned buildings,
// these turn in world space. Rasterise each heading once, then use the same
// indexed sprite and tint cache as the rest of the street.
import { tipperBody } from "./tipper.js";
import { blank, defineSprite, toRows } from "./format.js";
import { RAMPS } from "./palette.js";
import { TO_X, TO_Y } from "./solid.js";
import { hash01 } from "../sim/rng.js";

export const HEADINGS = 32;
const cache = new Map();
const TAU = Math.PI * 2;

// L..O are the four paint tones in the master sprite. Keep chrome, rubber
// and glass independent of the body colour. The lamps and cab sign use '9'.
const liveries = [RAMPS.wine.keys, RAMPS.verdigris.keys, "}[]z", "%&*(", RAMPS.blueSteel.keys, RAMPS.limestone.keys];
const paints = [false, true].map(night => liveries.map(ramp => Object.freeze({
  L: ramp[0], M: ramp[1], N: ramp[2], O: ramp[3], 9: night ? "-" : "Z",
})));
export const carPaint = (index, night) => paints[+night][index % liveries.length];

// Short wheelbase stake truck. Recess the bed behind the driver's cab
// so the planking is visible when the last consignment comes off.
function goodsBody(panel, full, scale) {
  function box(x, y, z, length, width, height, side, end, top) {
    const a = x + length, b = y + width, h = z + height;
    for (const v of [y,b]) panel(side, [x,v,z], [a,v,z], [a,v,h], [x,v,h]);
    for (const u of [x,a]) panel(end, [u,y,z], [u,b,z], [u,b,h], [u,y,h]);
    panel(top, [x,y,h], [a,y,h], [a,b,h], [x,b,h]);
  }
  box(-4.85,-1.9,3.5, 4.38,3.8,1, "L","M","s");
  if (scale > 1) for (let v = -1.2; v < 1.6; v += .6)
    box(-4.75,v,4.5, 4.18,.06,.02, "q","q","q");
  if (full) for (const [x,y,h,ink] of [[-4.56,-1.6,4.1,"t"],[-4.56,.06,5.4,"u"],[-2.6,-1.6,6.2,"u"],[-2.6,.06,4.7,"t"]]) {
    box(x,y,4.5, 1.8,1.53,h, ink,"s","V");
    // The steel straps wrap both faces. A paper label crosses the seam.
    for (const dx of [.24,1.38]) box(x+dx,y-.02,4.5, .13,1.57,h+.05, "1","T","W");
    box(x,y+.64,4.51, 1.81,.2,h+.08, "U","T","P");
    if (scale > 1) {
      box(x+.53,y+.47,h+4.6, .65,.55,.04, "U","U","v");
      for (const z of [h+2,h+3.7]) box(x-.02,y-.01,z, 1.84,1.55,.16, "r","r","U");
    }
  }
  for (const z of [4.6,5.76]) {
    for (const v of [-1.89,1.73]) box(-4.8,v,z, 4.3,.16,.92, "M","L","O");
    box(-4.84,-1.87,z, .18,3.74,.92, "L","M","O");
  }
  for (const v of [-1.95,1.78]) for (const x of [-4.82,-2.88,-.81]) {
    box(x,v,3.9, .23,.17,3.33, "<","1","*");
    if (scale > 1) box(x,v-.02,6.16, .21,.21,.3, "S","&","S");
  }
  for (const v of [-1.35,.99]) box(-4.9,v,4, .16,.36,1.2, "1","1","*");
}

// A little depth buffer for the convex panels of the coachwork. u runs
// toward the bonnet, v to the driver's right. The units are solid.js's:
// 16 across a tile, z in vertical projection pixels.
// Keep the depth samples available for parked vehicles in a civic yard.
export function coachwork(heading, scale, halfWidth, above, below, paint = null) {
  const angle = heading * TAU / HEADINGS;
  const c = Math.cos(angle), s = Math.sin(angle);
  const ox = halfWidth * scale, oy = above * scale;
  const grid = blank(2 * ox + 1, oy + below * scale + 1);
  const depth = new Float32Array(grid.length * grid[0].length).fill(-Infinity);
  function project([u, v, z]) {
    const a = u * c - v * s, b = u * s + v * c;
    return [ox + scale * TO_X(a, b), oy + scale * TO_Y(a, b, z), z];
  }
  function triangle(ink, [x0, y0, z0], [x1, y1, z1], [x2, y2, z2]) {
    const det = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
    if (Math.abs(det) < 1e-7) return;
    const xMin = Math.ceil(Math.min(x0, x1, x2)), xMax = Math.max(x0, x1, x2);
    const yMin = Math.ceil(Math.min(y0, y1, y2)), yMax = Math.max(y0, y1, y2);
    for (let y = yMin; y <= yMax; y++) for (let x = xMin; x <= xMax; x++) {
      const a = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / det;
      const b = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / det;
      if (a < -1e-6 || b < -1e-6 || a + b > 1.000001) continue;
      const z = z2 + a * (z0 - z2) + b * (z1 - z2);
      const i = y * grid[0].length + x;
      if (z + 1e-5 < depth[i]) continue;
      grid[y][x] = ink;
      depth[i] = z;
    }
  }
  function panel(ink, ...vertices) {
    if (paint) ink = paint[ink] ?? ink;
    const p = vertices.map(project);
    for (let i = 2; i < p.length; i++) triangle(ink, p[0], p[i - 1], p[i]);
  }

  // Join successive bevelled sections through the body. Offset the rear,
  // windscreen and bonnet independently to get a curved, stepped silhouette.
  function shell(top, ...rings) {
    let last;
    for (const [l, r, w, z, bevel, ink] of rings) {
      const rim = [[l, bevel - w], [l + bevel, -w], [r - bevel, -w], [r, bevel - w],
        [r, w - bevel], [r - bevel, w], [l + bevel, w], [l, w - bevel]].map(([x, y]) => [x, y, z]);
      if (last) for (let i = 0; i < rim.length; i++) {
        const j = (i + 1) % rim.length;
        const side = i % 2 === 0 ? 2 : i === 3 || i === 7 ? 0 : 1;
        panel(ink[side] || ink[0], last[i], last[j], rim[j], rim[i]);
      }
      last = rim;
    }
    panel(top, ...last);
  }
  // Profile circles describe tyres and their curved wings. A lamp faces
  // along u instead, so its disc foreshortens through the same turn.
  const oval = (radius, i) => [radius * Math.cos(i * TAU / 20), radius * 2.4 * Math.sin(i * TAU / 20)];
  function disc(ink, x, y, z, r, front = false) {
    panel(ink, ...Array.from({ length: 20 }, (_, i) => {
      const [a, b] = oval(r, i);
      return front ? [x, y + a, z + b] : [x + a, y, z + b];
    }));
  }
  function finish(model) {
    return defineSprite({ name: `motor-${model}-${heading}-${scale}`,
      rows: toRows(grid), anchor: [ox, oy], tags: ["motorcar"] });
  }
  return { panel, shell, oval, disc, finish, depth };
}

// A specialist body can share the same axles, lighting and depth buffer
// as ordinary traffic. Its own factory caches the finished headings.
export function drawCar(model, heading, scale, equipment = null) {
  const truck = model.startsWith("tipper-") || !!equipment?.truck;
  const lorry = model === "lorry" || model === "lorry-full";
  const van = model === "van" || truck || lorry, taxi = model === "taxi";
  const { panel, shell, oval, disc, finish } = coachwork(heading,scale,
    truck ? 25 : 17, truck ? 26 : 20, 10, equipment?.paint);

  // Chassis, cabin and the long narrow bonnet with its centre hinge.
  shell("N", [-4.35, 4.38, 1.35, 1.7, .35], [-4.4, 4.38, 1.56, 3.9, .4, "<"]);
  const rear = lorry ? -.56 : -4.19;
  shell("N", [rear-.19, 1.68, 1.48, 2.6, .4], [rear, 1.6, 1.72, 5.9, .36, "MMN"],
    [rear, 1.6, 1.72, 6.3, .36, "O"]);
  shell("O", [1, 4.5, 1.25, 3, .1], [1, 4.36, 1.13, 5.77, .12, "LMN"],
    [1, 4.25, .88, 6.45, .18, "NNO"]);
  panel("*", [1, -.08, 6.49], [4.33, -.08, 6.49], [4.33, .08, 6.49], [1, .08, 6.49]);
  const back = van ? -.55 : -3.97;
  shell("1", [back, 1.55, 1.66, 6.27, .3], [back + .45, 1.06, 1.49, 9.5, .31, "LMN"]);
  shell(truck ? "v" : van ? "N" : ">", [back + .15, 1.24, 1.62, 9.38, .32],
    [back + .27, 1.12, 1.6, 9.86, .42, "<"], [back + .67, .86, 1.31, 10.38, .47, truck ? "v" : van ? "O" : "3"]);
  if (taxi) {
    shell("<", [-1, -.02, 1.04, 10.35, .12], [-1, -.02, 1.04, 10.63, .12, "<"]);
    shell("9", [-.92, -.1, .96, 10.62, .1], [-.79, -.23, .88, 12.45, .1, "9NN"]);
    if (scale === 4) for (const sign of [-1, 1]) {
      const text = ["### .#. #.# ###", ".#. #.# #.# .#.", ".#. ### .#. .#.", ".#. #.# #.# .#.", ".#. #.# #.# ###"];
      const pt = (x, y) => [-.51 + sign * (.328 + .018 * y), sign * (.75 - .1 * x), 12.13 - .26 * y];
      for (let j = 0; j < 5; j++) for (let i = 0; i < 15; i++) if (text[j][i] === "#") {
        panel("<", pt(i, j), pt(i+1, j), pt(i+1, j+1), pt(i, j+1));
      }
    }
  }
  if (truck) {
    shell("1", [-6.54, -.34, 1.56, 1.96, .12], [-6.54, -.34, 1.82, 3.61, .12, "<"]);
    if (!equipment) tipperBody(panel, model.slice(7), scale);
  } else if (lorry) {
    goodsBody(panel, model === "lorry-full", scale);
  } else if (van) {
    shell("v", [-4.69, -.47, 1.89, 3.3, .19], [-4.69, -.47, 1.89, 6.2, .19, "MMN"],
      [-4.69, -.47, 1.89, 10.8, .19, "uVv"], [-4.48, -.56, 1.58, 11.66, .29, "Vv"]);
    panel("M", [-4.71, -.07, 4], [-4.71, .07, 4], [-4.71, .07, 10.94], [-4.71, -.07, 10.94]);
    panel("1", [-4.73, -.4, 5.1], [-4.73, .4, 5.1], [-4.73, .4, 5.6], [-4.73, -.4, 5.6]);
  } else {
    panel("G", [-3.94, -.98, 6.7], [-3.94, .98, 6.7], [-3.56, .98, 9], [-3.56, -.98, 9]);
    panel("=", [-3.92, -.94, 7.1], [-3.92, .94, 7.1], [-3.66, .94, 8.68], [-3.66, -.94, 8.68]);
    disc("<", -4.52, 0, 4.1, 1.06, true);
    disc("N", -4.55, 0, 4.1, .79, true);
    disc("*", -4.61, 0, 4.1, .35, true);
  }

  for (const sign of [-1, 1]) {
    const b = truck && sign < 0 ? -6.77 : sign * 4.86;
    panel("*", [b,-1.89,1.9], [b,1.89,1.9], [b,1.89,2.59], [b,-1.89,2.59]);
    panel("(", [b,-1.89,2.59], [b,1.89,2.59], [b-sign*.47,1.89,2.59], [b-sign*.47,-1.89,2.59]);
    panel("1", [b,-.5,1.55], [b,.5,1.55], [b,.5,2.45], [b,-.5,2.45]);
  }
  for (const side of [-1, 1]) {
    // Divided windscreen, window pillars and two running boards.
    panel("=", [1.52, side * .08, 6.7], [1.52, side * 1.22, 6.7],
      [1.16, side * 1.08, 9.12], [1.16, side * .08, 9.12]);
    if (scale > 1) {
      panel("(", [1.54, side * .4, 6.8], [1.54, side * .6, 6.8],
        [1.18, side * 1.03, 9.03], [1.18, side * .83, 9.03]);
    }
    for (const [a, b] of (van ? [[-.28, 1]] : [[-3.39, -1.51], [-1.25, 1]])) {
      const p = side * 1.68, q = side * 1.55;
      panel("G", [a, p, 6.54], [b, p, 6.54], [b - .21, q, 9.25], [a + .16, q, 9.25]);
      panel("=", [a + .11, p, 6.66], [b - .12, p, 6.66], [b - .3, q+side*.04, 8.7], [a + .25, q+side*.04, 8.7]);
      if (scale > 1) {
        panel("/", [a+.2, p, 6.75], [a+.48, p, 6.75], [a+.99, q+side*.05, 8.66], [a+.71, q+side*.05, 8.66]);
        panel("L", [a, side*1.58, 2.92], [a+.09, side*1.58, 2.92], [a+.09, side*1.74, 5.86], [a, side*1.74, 5.86]);
        panel("(", [a+.12, side*1.74, 5.19], [a+.6, side*1.74, 5.19], [a+.6, side*1.74, 5.6], [a+.12, side*1.74, 5.6]);
      }
    }
    for (let x = 1.86; x < 3.75; x += .36) {
      panel("L", [x, side * 1.22, 3.8], [x + .13, side * 1.22, 3.8],
        [x + .13, side * 1.17, 5.4], [x, side * 1.17, 5.4]);
    }
    if (taxi) {
      // Ceramic check ribbon below the glass. Merge pairs at city scale
      // so the contrasting band survives even in a one-pixel window.
      const v = side * 1.76, rows = scale === 4 ? 2 : 1;
      const count = scale === 1 ? 8 : 16, step = 5 / count;
      for (let j = 0; j < rows; j++) for (let i = 0; i < count; i++) {
        const a = -3.78 + i * step, b = a + step;
        const z = 6.34 - .52 * j, h = z - 1.04 / rows;
        panel((i + j) % 2 ? "<" : "v", [a, v, z], [b, v, z], [b, v, h], [a, v, h]);
      }
    }
    if (truck || lorry) {
      disc("V", .52, side*1.75, 4.13, .34);
      disc(lorry ? "L" : "j", .52, side*1.77, 4.13, .19);
    } else if (van) {
      // A painted parcel and two speed stripes on the delivery body.
      const v = side * 1.91;
      panel("N", [-4.26, v, 8.2], [-.94, v, 8.2], [-.94, v, 8.83], [-4.26, v, 8.83]);
      panel("M", [-3.4, v, 8.5], [-2.6, v, 6.68], [-1.8, v, 8.5], [-2.6, v, 10.32]);
      disc("z", -2.6, v, 8.5, .3);
    }
    panel("1", [-3, side * 1.2, 2.35], [3, side * 1.2, 2.35], [3, side * 2, 2.35], [-3, side * 2, 2.35]);
    panel("&", [-2.3, side * 2, 2.35], [2.3, side * 2, 2.35], [2.3, side * 2, 1.98], [-2.3, side * 2, 1.98]);
    for (const x of (truck ? [-5.15, -3.06, 3.04] : [-3.1, 3.04])) {
      const wheel = (r, i, v) => {
        const [a, b] = oval(r, i);
        return [x + a, v * side, 2.2 + b];
      };
      for (let i = 0; i < 20; i++) {
        panel("<", wheel(.94, i, 1.34), wheel(.94, i, 1.94), wheel(.94, i+1, 1.94), wheel(.94, i+1, 1.34));
        if (i < 10) {
          panel(i < 3 || i > 6 ? "1" : "W", wheel(1.28, i, 1.1), wheel(1.28, i, 2.04),
            wheel(1.28, i+1, 2.04), wheel(1.28, i+1, 1.1));
          panel("<", wheel(1.28, i, 2.04), wheel(1.05, i, 2.04), wheel(1.05, i+1, 2.04), wheel(1.28, i+1, 2.04));
        }
      }
      disc("<", x, side * 1.94, 2.2, .95);
      disc("S", x, side * 1.95, 2.2, .71);
      disc("W", x, side * 1.96, 2.2, .55);
      disc("(", x, side * 1.99, 2.2, .32);
    }
    if (model === "van") for (const h of [6.8, 9.6]) {
      const v = side * 1.48;
      panel("W", [-4.72, v, h], [-4.72, v-.39*side, h], [-4.72, v-.39*side, h+.38], [-4.72, v, h+.38]);
    }
    disc("8", truck ? -6.64 : lorry ? -4.9 : -4.72, side * 1.46, 3.44, .21, true);
    disc("&", 4.44, side * 1.52, 4.95, .58, true);
    disc("9", 4.47, side * 1.52, 4.95, .41, true);
  }
  const grille = (r, z, h, ink, x) =>
    panel(ink, [x,-r,z], [x,r,z], [x,r,z+h], [x,-r,z+h]);
  grille(.93, 2.46, 4.05, "*", 4.53);
  grille(.75, 2.88, 3.24, "<", 4.55);
  for (let y = -.6; y < .72; y += .3) {
    panel("&", [4.57,y,2.91], [4.57,y+.1,2.91], [4.57,y+.1,6.02], [4.57,y,6.02]);
  }
  grille(.14, 6.5, .86, "(", 4.48);
  equipment?.draw({ panel, shell, disc });
  return finish(model);
}

export function motorcar(model, heading, scale = 1) {
  const key = `${model}-${heading}-${scale}`;
  if (!cache.has(key)) cache.set(key, drawCar(model, heading, scale));
  return cache.get(key);
}

// A contact patch hugs the axle line, even partway around a bend. The
// two faint pools of lamplight share its ground-plane coordinates.
const patches = new Map();
export function roadPatch(heading, scale, lights = false, extension = 0) {
  const key = (heading + (lights ? HEADINGS : 0)) * 8 + scale + extension*1024;
  if (patches.has(key)) return patches.get(key);
  const angle = heading * TAU / HEADINGS;
  const c = Math.cos(angle), s = Math.sin(angle);
  const ox = ((lights ? 32 : 16) + 4*extension) * scale, oy = ox / 2;
  const g = blank(2 * ox + 1, 2 * oy + 1);
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[y].length; x++) {
    const a = ((y - oy) + (x - ox) / 2) / (2 * scale);
    const b = ((y - oy) - (x - ox) / 2) / (2 * scale);
    const u = a * c + b * s, v = b * c - a * s;
    if (lights) {
      // Fade into the asphalt in small steps. A little grain hides the
      // colour boundaries where the beams overlap a pavement lantern.
      const d = ((u - 7.55 - extension) / 4.45) ** 2 + ((Math.abs(v) - 1.24) / 1.65) ** 2;
      const rung = Math.floor(d * 7 + hash01(x, y, 147) * .58);
      g[y][x] = "-vVutUM"[Math.max(0, rung)] || ".";
    } else if ((u / (4.88+extension)) ** 4 + (v / 2.08) ** 4 < 1) g[y][x] = "+";
  }
  const sprite = defineSprite({ name: `motor-${lights ? "lights" : "shadow"}-${heading}-${scale}`,
    rows: toRows(g), anchor: [ox, oy], tags: ["motorcar"] });
  patches.set(key, sprite);
  return sprite;
}
