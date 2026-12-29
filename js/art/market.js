// The seven stages of the meat market, in world units. The order in world.js
// also drives the simulation's smell and crime sources. The pitches do not
// move, even when the six furthest ones come under the hall's roof.
import { shift } from "./palette.js";
import { A_STEP, box, flatSkin, litSkin } from "./solid.js";
import { KIT, solidSprite, registerCivicKind, registerCivicVariations } from "./buildings.js";
import { BLOCK_KIT } from "./blocks.js";
import { MARKET_STALL_ORDER } from "../sim/world.js";
import { KNOBS } from "../sim/rules.js";

const { BRICK, HOOK, TIMBER, M_ROOF, SLATE_SKIN, END_GLASS, STEP, POST, LAMP, brickGrain } = KIT;
const { pen, chimney } = BLOCK_KIT;
const brick = height => litSkin(BRICK, { grain: brickGrain, height });
const brass = {
  ...flatSkin("]", "[", "}"),
  detail(face, u, k, x, y, key, scale) {
    if (k < .16) return face === "end" ? "]" : "v";
    if (scale === 4 && u % 1.5 < .15) return shift(key, -1);
    return key;
  },
};
const enamel = flatSkin("l", "k", "j");
const stone = flatSkin("V", "O", "U");
const oak = flatSkin("t", "s", "r");
const iron = flatSkin(":", "_", "+");
const tread = flatSkin("+", "+", "+");

// Pavers and sawdust follow local coordinates at every zoom.
const paving = {
  top(a, b) {
    const row = Math.floor(b / 2);
    const u = a + (row % 2) * 1.75;
    if (u % 3.5 < .2 || b % 2 < .2) return "Q";
    return (row + Math.floor(u / 3.5)) % 4 ? "R" : "N";
  },
  detail(face, a, b, x, y, key) {
    return b % 2 < .35 && key !== "Q" ? "O" : key;
  },
};
const sawdust = {
  top(a, b) {
    if (a < .4 || b < .4 || a > 11.6 || b > 11.6) return "s";
    if ((a < 1.2 || a > 10.8) && (b < 1.2 || b > 10.8)) return "O";
    const x = Math.floor(a * 3), y = Math.floor(b * 3);
    const variation = ((x + 13) ** 2 * 31 ^ (y + 27) ** 2 * 7) % 43;
    return variation < 3 ? "t" : variation === 5 ? "V" : "u";
  },
  side: () => "t", end: () => "s",
};

function lantern(a, b, c) {
  return [
    box(a - .9, a + .9, b - .9, b + .9, c, c + .6, iron),
    box(a - .65, a + .65, b - .65, b + .65, c + .6, c + 3.3, LAMP),
    box(a - .9, a + .9, b - .9, b + .9, c + 3.3, c + 3.8, enamel),
    box(a - .35, a + .35, b - .35, b + .35, c + 3.8, c + 4.4, brass),
  ];
}

// The hanging brass scales of the guild. Short enough to clear the first
// counter, on the aisle to the left of the open gate.
function guildSign() {
  const emblem = {
    top: () => "]", end: () => "F",
    side(u, v) {
      v *= .75;
      const x = Math.abs(u - 4);
      if (x > 3.6 || v < .4 || v > 5.5) return "[";
      if ((x < .25 && v > .85 && v < 5) || (x < 2.8 && v > 1.3 && v < 1.75)) return "-";
      if (x < 1.2 && v > 4.5 && v < 5) return "]";
      const basket = Math.abs(x - 2);
      if (basket < .9 && v > 3 && v + basket * .6 < 4) return "-";
      if (v > 1.5 && v < 3.1 && Math.abs(basket - (v - 1.5) * .55) < .18) return "]";
      return "G";
    },
  };
  return [
    box(15.5, 16.5, 45.9, 46.9, 0, 15, POST),
    box(12, 20, 46.6, 47.35, 6, 14, emblem),
    box(13, 19, 46.5, 47.5, 14, 14.65, brass),
    box(14, 18, 46.5, 47.5, 14.65, 15.35, enamel),
    box(15.5, 16.5, 46.5, 47.5, 15.35, 16, brass),
  ];
}

function site() {
  const out = [box(1, 47, 1, 47, 0, .5, paving), ...guildSign()];
  const wall = (a, A, b, B) => out.push(
    box(a, A, b, B, 0, 2.25, brick(2.25)),
    box(a, A, b, B, 2.25, 2.8, stone),
  );
  wall(.5, 47.5, .5, 1.5);
  wall(.5, 1.5, 1.5, 47.5);
  wall(46.5, 47.5, 1.5, 46.5);
  wall(1.5, 20, 46.5, 47.5);
  wall(28, 47.5, 46.5, 47.5);
  for (const a of [1, 16, 32, 47]) {
    for (const b of [1, 16, 32, 47]) {
      if (a !== 1 && a !== 47 && b !== 1 && b !== 47) continue;
      out.push(box(a - .85, a + .85, b - .85, b + .85, 0, 3.5, brick(3.5)),
        box(a - 1, a + 1, b - 1, b + 1, 3.5, 4, stone));
      if ((a === 1 || a === 47) && (b === 1 || b === 47)) out.push(...lantern(a, b, 4));
    }
  }
  for (const a of [19.75, 28.25]) {
    out.push(box(a - 1.15, a + 1.15, 45.5, 48, 0, 5.5, brick(5.5)),
      box(a - 1.35, a + 1.35, 45.25, 48, 4.6, 5.15, brass),
      box(a - 1.35, a + 1.35, 45.25, 48, 5.5, 6.25, stone),
      ...lantern(a, 46.7, 6.25));
  }
  // Small cast-iron storm drains in the flagstone intersections.
  for (const a of [16, 32]) for (const b of [16, 32]) {
    out.push(box(a - 1, a + 1, b - 1, b + 1, .5, .65, {
      top: (u, v) => u < .25 || u > 1.75 || v % .5 < .25 ? "?" : "<",
    }));
  }
  for (const [dx, dy] of MARKET_STALL_ORDER) {
    const a = dx * A_STEP, b = dy * A_STEP;
    out.push(box(a + 2, a + 14, b + 2, b + 14, .5, .7, sawdust));
  }
  return out;
}

// Stall plans by address, back to front. Each booth keeps its identity as
// the market grows. Cloth colors run from sunlit fold to shaded valance.
const red = "`~),", green = "|lkj", ochre = "][}{", cream = "vzSR";
const pitches = [
  [
    { roof: "ridge", dye: red, bands: 5, eave: 12, rise: 4, goods: "herbs" },
    { roof: "tent", dye: green, bands: 3, eave: 11, rise: 6, goods: "sacks" },
    { roof: "barrel", dye: ochre, bands: 7, eave: 13, rise: 3, goods: "parcels" },
  ], [
    { roof: "sweep", dye: ochre, bands: 3, eave: 11, rise: 4, goods: "parcels" },
    { roof: "tent", dye: red, bands: 5, eave: 13, rise: 7, goods: "sacks" },
    { roof: "ridge", dye: green, bands: 5, eave: 12, rise: 5, goods: "herbs" },
  ], [
    { roof: "barrel", dye: green, bands: 3, eave: 11, rise: 4, goods: "sacks" },
    { roof: "ridge", dye: red, bands: 7, eave: 12, rise: 4, goods: "parcels" },
    { roof: "sweep", dye: red, bands: 3, eave: 11, rise: 3, goods: "herbs" },
  ],
];

// Canopy strips follow each rib. The top and the short riser below it
// share one dye to avoid turning pitched canvas into a staircase at 4x.
// Stitches stay on the panel seam, independent of the raster resolution.
function canopy({ roof, dye, bands, eave, rise }, flagship) {
  const out = [];
  const fabric = (u, n = bands) => Math.min(n - 1, Math.floor(u * n)) % 2 ? cream : dye;
  const seam = (u, n, i, key, scale) => {
    const d = Math.abs(u * n - Math.round(u * n)) / n;
    if (d < .009) return shift(key, -1);
    if (scale === 4 && d < .018 && i % 3 === 0) return "V";
    return key;
  };

  if (roof === "tent") {
    // The pointed pavilion: taper all four sides toward a single finial.
    for (let i = 0; i < 18; i++) {
      const f = i / 18, w = 12 - 11 * f, d = 10 - 9 * f;
      const base = eave + rise * f;
      const section = {
        top(u, v) {
          if (Math.abs(u / w - .5) > Math.abs(v / d - .5)) return fabric(v / d, 3)[2];
          return fabric(u / w)[v < d / 2 ? 0 : 1];
        },
        side: u => fabric(u / w)[1],
        end: u => fabric(u / d, 3)[2],
        detail(face, u, v, x, y, key, scale) {
          if (face === "end") return seam(u / d, 3, i, key, scale);
          if (face === "top" && Math.abs(u / w - .5) > Math.abs(v / d - .5)) return seam(v / d, 3, i, key, scale);
          return seam(u / w, bands, i, key, scale);
        },
      };
      out.push(box(8 - w / 2, 8 + w / 2, 7 - d / 2, 7 + d / 2, base, base + rise / 18, section));
    }
  } else {
    // A gable, a barrel or a shop awning pulled down at its leading edge.
    for (let i = 0; i < 40; i++) {
      const f = (i + .5) / 40;
      const t = 1 - Math.abs(2 * f - 1);
      const profile = roof === "barrel" ? Math.sqrt(1 - (1 - t) ** 2)
        : roof === "sweep" ? Math.sqrt(1 - f * f) : t;
      const shade = roof === "ridge" ? (f < .5 ? 0 : 1) : (profile > .8 ? 0 : 1);
      const panel = u => u < .2 || u > 11.8 ? dye[2] : fabric(u / 12)[shade];
      const h = eave + rise * profile;
      out.push(box(2, 14, 2 + i / 4, 2.25 + i / 4, eave, h, {
        top: panel, side: u => u === 12 ? null : panel(u),
        end: (u, k) => k < .45 ? dye[1] : dye[2],
        detail(face, u, v, x, y, key, scale) {
          if (face === "end") {
            if (v < .18 || h - v < eave + .2) return "]";
            return i % 10 === 0 ? dye[3] : key;
          }
          // Two narrow woven bands and pick-stitching on the selvedge.
          if (i === 38 || i === 1) return "V";
          if (scale === 4 && i === 36 && u % .65 < .32) return shift(key, -1);
          return seam(u / 12, bands, i, key, scale);
        },
      }));
    }
  }

  // Each panel ends in a rounded scallop over the butcher's rail.
  const valance = (u, k) => {
    const x = (u * bands / 12) % 1 - .5;
    const edge = 2.1 - 3.5 * x * x;
    return k > edge ? null : k > edge - .4 ? "]" : fabric(u / 12)[2];
  };
  out.push(box(2, 14, 2, 12, eave - 2.1, eave, {
    top: () => dye[1], side: valance, end: (u, v) => v > 1.65 ? "[" : dye[3],
    detail: (face, u, v, x, y, key) => face !== "top" && v < .25 ? "]" : key,
  }));
  if (roof === "tent" || roof === "ridge") {
    const h = eave + rise;
    const span = roof === "tent" ? 1 : 6;
    out.push(box(8 - span, 8 + span, 6.6, 7.4, h - .55, h + .3, brass));
    if (roof === "tent" || flagship) {
      out.push(box(7.75, 8.25, 6.75, 7.25, h, h + 6.5, brass),
        box(7.9, 8.1, 2.5, 7, h + 2.25, h + 6, {
          end: (x, k) => (4.5 - x) + Math.abs(k - 1.875) * 2.4 > 4.5 ? null : dye[1],
        }));
    }
  }
  return out;
}

const crate = {
  top: (u, v) => u < .3 || v < .3 || u > 2.2 || v > 2.2 ? "u" : "s",
  side: (u, k) => u < .3 || u > 2.2 ? "u" : k % .85 < .2 ? "r" : "t",
  end: (u, k) => u < .3 || u > 2.2 ? "t" : k % .85 < .2 ? "q" : "s",
};
function crates(a, b) {
  return [box(a, a + 2.5, b, b + 2.5, .5, 3, crate),
    box(a, a + 2.5, b, b + 2.5, 3, 5.5, crate),
    box(a, a + 2.5, b - 2.75, b - .25, .5, 3, crate)];
}

function counter(goods) {
  const out = [
    box(3, 13, 10, 13, .7, 3.4, oak),
    box(2.8, 13.2, 9.8, 13.5, 3.4, 3.9, TIMBER),
    box(3, 13, 13, 13.25, 1.4, 3.1, enamel),
  ];
  const herbs = {
    ...flatSkin("e", "d", "b"),
    detail: (face, u, v, x, y, key) => face === "top" && Math.floor(3 * u + 5 * v) % 3 === 1 ? "c" : key,
  };
  for (const x of [4, 6.5, 9]) {
    if (goods === "sacks") {
      out.push(box(x, x + 1.7, 11, 12.8, 3.9, 5.2, stone),
        box(x + .4, x + 1.3, 11.4, 12.5, 5.2, 5.8, oak));
    } else if (goods === "herbs") {
      out.push(box(x, x + 2, 10.5, 13, 3.9, 4.9, crate),
        box(x + .2, x + 1.7, 11, 12.6, 4.9, 5.4, herbs),
        box(x + .5, x + 1.4, 11.2, 12.2, 5.4, 5.9, herbs));
    } else {
      out.push(box(x, x + 2, 11.25, 12.75, 3.9, 4.9, flatSkin("z", "S", "O")),
        box(x + .8, x + 1.2, 11.2, 12.8, 4.1, 5, oak),
        box(x, x + 2, 11.8, 12.1, 4.8, 5, oak));
    }
  }
  // A brass pan balanced on a little red scale.
  out.push(box(11.3, 12.6, 11.2, 12.6, 3.9, 5.4, brick(1.5)),
    box(11, 13, 11, 12.8, 5.4, 5.8, brass));
  return out;
}

function stall(dx, dy) {
  const pitch = pitches[dy][dx], h = pitch.eave;
  const local = [
    box(3, 13, 3, 7, .7, h, brick(h)),
    box(13, 13.2, 3.7, 6.3, 3.5, h - 2.3, {
      ...enamel,
      detail(face, u, k, x, y, key, scale) {
        if (face !== "end") return key;
        if (u < .22 || u > 2.38 || k < .35) return "U";
        if (Math.abs(u - 1.3) < .14 || k % 2.2 < .24) return "j";
        if (scale === 4 && u % .5 < .13) return "k";
        return "l";
      },
    }),
    box(13, 13.4, 3.5, 6.5, 3.3, 3.8, brass),
    box(3, 13, 7, 7.3, 3.5, h - 1, iron),
    ...counter(pitch.goods).map(p => ({ ...p, b0: p.b0 - .8, b1: p.b1 - .8 })),
    ...canopy(pitch, dx === 1 && dy === 2),
  ];
  for (const a of [2.5, 13.5]) {
    local.push(box(a - .3, a + .3, 11, 11.6, .7, h, oak),
      box(a - .45, a + .45, 10.9, 11.7, h - 2.6, h - 2, brass));
  }
  // A few keep their extra stock in the shade of the brick booth.
  if (pitch.goods === "parcels") local.push(box(12, 14.5, 7.6, 10.1, .7, 3.2, crate));
  if (pitch.goods === "sacks") {
    const barrel = {
      top: () => "t", side: (u, k) => k % 2 < .45 ? ":" : "s",
      end: (u, k) => k % 2 < .45 ? "_" : "r",
    };
    local.push(box(12, 14.25, 7.8, 10, .7, 5.1, barrel),
      box(12.3, 13.95, 8.1, 9.7, 5.1, 5.3, oak));
  }
  // Empty butcher hooks. The stock on the block stays wrapped in paper.
  local.push(box(3, 13, 11.9, 12.3, h - 2.1, h - 1.7, iron));
  for (const a of [4.4, 6.8, 9.2, 11.6]) local.push(box(a - .2, a + .2, 12, 12.35, h - 3.4, h - 2, HOOK));
  // A brass bracket with a warm lamp over the display.
  const light = dx === 2 ? 12.5 : 3.5;
  local.push(box(light - .5, light + .5, 11.5, 12.5, h - 3.8, h - 2.2, LAMP),
    box(light - .6, light + .6, 11.4, 12.6, h - 4.15, h - 3.8, brass));
  const a = dx * A_STEP, b = dy * A_STEP;
  return local.map(p => box(p.a0 + a, p.a1 + a, p.b0 + b, p.b1 + b, p.c0, p.c1, p.faces));
}

function cart(a, b) {
  return [
    box(a, a + 5, b, b + 3, 1.2, 2.4, oak),
    box(a + 1.5, a + 3, b + 3, b + 3.4, .2, 1.8, tread),
    box(a - 2, a, b + .4, b + .8, 1.8, 2.2, TIMBER),
    box(a - 2, a, b + 2.2, b + 2.6, 1.8, 2.2, TIMBER),
    box(a + .8, a + 3.3, b + .25, b + 2.75, 2.4, 4.9, crate),
    box(a + 3.5, a + 4.7, b + .5, b + 2.5, 2.4, 3.9, stone),
  ];
}

// Tall, metal-framed arched openings, with a stone architrave around the
// recessed panes. On the street facade the centre bay is the public door.
function hallWall(h) {
  const masonry = brick(h);
  const window = (face, count) => (u, k, x, y) => {
    const period = (face === "side" ? 44 : 28) / count;
    const dx = Math.abs(u % period - period / 2);
    const r = period * .32;
    const door = face === "side" && Math.abs(u - 22) < r;
    const arch = Math.hypot(dx, Math.max(0, 6 - k));
    if (arch > r + .5 || !door && k > h - 3) return masonry[face](u, k, x, y);
    if (arch > r || !door && k > h - 3.5) return face === "side" ? "u" : "t";
    if (door && k > h - 7) return "+";
    if (dx < .3 || Math.abs(k - 6) < .3 || Math.abs(k - 10) < .3) return ">";
    return face === "side" ? "=" : END_GLASS;
  };
  return { glazing: true, top: masonry.top, side: window("side", 7), end: window("end", 4) };
}

// A steel-and-glass train-shed vault. Paired ribs divide the skylight into
// bays; the ends of the curved trusses gather around the public clock.
function vault(h) {
  const out = [];
  for (let i = 0; i < 40; i++) {
    const b = 6 + i / 2, y = b + .25 - 16;
    const rise = Math.sqrt(100 - y * y) * .85;
    const glass = u => {
      if (u < .6 || u > 43.4 || (u + .25) % 5.5 < .5) return "G";
      if ((u + .25) % 5.5 < .8) return "]";
      if (i % 8 === 0 || Math.abs(y) < .6) return "H";
      return Math.abs(y) < 2 ? "K" : y > 0 ? i % 8 === 1 ? "(" : "=" : "J";
    };
    out.push(box(2, 46, b, b + .5, h, h + rise, {
      top: glass, side: u => u === 44 ? null : glass(u),
      detail(face, u, k, x, py, key, scale) {
        if (face === "end") return key;
        const mullion = (u + .25) % 2.75;
        if (mullion < .2) return ":";
        if (key === "]") return scale === 4 && i % 4 === 0 ? "V" : key;
        if (key !== "=" && key !== "J") return key;
        const glint = (u + i * .17) % 5.5;
        if (glint < .42 || scale === 4 && glint > .6 && glint < .76) return key === "=" ? "(" : "K";
        return i % 8 === 7 ? (key === "=" ? ";" : "I") : key;
      },
      end: (u, k) => {
        if (k < .8) return "G";
        if (k < 1.4) return "[";
        return Math.abs(Math.sin(10 * Math.atan2(y, rise - k))) < .22 ? "F" : "I";
      },
    }));
  }
  out.push(box(2, 46, 15.4, 16.6, h + 8, h + 8.8, brass));
  return out;
}

const clock = {
  top: () => "]", side: () => "G",
  end(b, k) {
    const x = (b - 3.5) * 1.5, y = (k - 6) * .85, r = Math.hypot(x, y);
    if (r > 4.75) return "G";
    if (r > 4.1) return "]";
    if (r > 3.7) return "{";
    if (r > 2.8 && Math.abs(Math.sin(6 * Math.atan2(y, x))) < .38) return "P";
    const minute = r < 3 && Math.abs(x) < .28 && y < 0;
    const hour = r < 2.5 && x > 0 && Math.abs(y - .55 * x) < .35;
    if (r < .6 || minute || hour) return "<";
    return "z";
  },
};

function hall() {
  const h = 16;
  const out = [
    box(2, 46, 2, 30, .5, h, hallWall(h)),
    box(1.7, 46.3, 1.7, 30.3, 1, 2.6, stone),
    box(1.7, 46.3, 1.7, 30.3, h - 1.5, h - .8, brass),
    box(1.5, 46.5, 1.5, 30.5, h, h + 1, SLATE_SKIN),
    ...vault(h + 1),
    box(46.7, 47, 12.5, 19.5, 11, 23, clock),
    box(45.7, 47.25, 12, 20, 23, 23.8, brass),
    box(45.5, 47.15, 13.5, 18.5, 23.8, 24.7, enamel),
    box(19, 29, 30, 32, .5, 1.5, STEP),
    box(20, 28, 30, 30.6, 1.5, 8.5, {
      ...iron, side: (u, k) => k < 2.2 && u % 2 > .35 ? "-" : "F",
      detail(face, u, v, x, y, key) {
        if (face !== "side" || v < 2.2) return key;
        if (u % 2 < .27 || v < 2.5 || v > 6.5) return "U";
        return v < 5.5 ? "k" : "j";
      },
    }),
    box(18, 30, 30, 32, 8.5, 9.4, enamel),
    box(18, 30, 31.8, 32.2, 9, 9.6, brass),
  ];
  for (let i = 0; i <= 7; i++) {
    const a = 2 + 44 * i / 7;
    out.push(box(a - .5, a + .5, 29.5, 30.7, 1, h + 1.5, brick(h)),
      box(a - .75, a + .75, 29.25, 31, h + 1.5, h + 2.1, stone));
  }
  for (let i = 0; i <= 4; i++) {
    const b = 2 + 7 * i;
    out.push(box(45.5, 46.7, b - .5, b + .5, 1, h, brick(h)));
  }
  for (const a of [19, 29]) {
    out.push(...lantern(a, 30.2, h + 4.8), box(a - 1, a + 1, 29, 31.25, 1, h + 4, brick(h + 3)),
      box(a - .6, a + .6, 31.2, 31.5, 10, h + 3, brass),
      box(a - 1.2, a + 1.2, 28.8, 31.5, h + 4, h + 4.8, stone));
  }
  out.push(box(20, 28, 28, 31, h, h + 2, enamel),
    box(21, 27, 28, 31, h + 2, h + 3, brass),
    box(22, 26, 28, 31, h + 3, h + 4, enamel));
  return out;
}

// A delivery truck with a box body, short bonnet, narrow radiator and
// running boards. The driver's side faces the street.
function truck() {
  const out = [
    box(34, 45, 34, 38.5, 1, 2, iron),
    box(34, 40, 34, 38, 2, 8.7, {
      ...stone,
      detail(face, u, k, x, y, key) {
        if (face === "top") return u % 1.5 < .2 ? "U" : key;
        return u < .35 || u > 5.65 || k < .35 ? "T" : "V";
      },
    }),
    box(34, 40, 34, 38.2, 3.5, 4.3, enamel),
    box(40, 43, 34, 38, 2, 7.4, enamel),
    box(40, 43.3, 33.8, 38.2, 7.4, 7.95, iron),
    box(40.5, 42.5, 38, 38.2, 4.6, 6.9, flatSkin(":", "=", END_GLASS)),
    box(43, 43.15, 34.4, 37.6, 4.6, 6.9, flatSkin("I", "J", END_GLASS)),
    box(43, 45.2, 34.3, 37.7, 2, 3.8, enamel),
    box(45.2, 45.4, 35, 37, 1.7, 3.7, { ...iron, end: u => u % .5 < .24 ? ":" : "<" }),
    box(45, 45.6, 34.4, 35, 2.8, 3.7, LAMP),
    box(45, 45.6, 37, 37.6, 2.8, 3.7, LAMP),
  ];
  for (const a of [35.5, 43.6]) out.push(box(a - .85, a + .85, 38, 38.7, .6, 2.65, tread),
    box(a - .35, a + .35, 38.7, 38.9, 1.15, 2.1, brass));
  return out;
}

function exchange() {
  // The cold store stands proud of both hall faces. The tower's fluted
  // bays carry air vents in place of windows. The clock stays visible.
  const out = [
    box(29, 47, 1.75, 12.25, .6, 30, brick(30)),
    box(28.5, 47.5, 1.25, 12.75, 29, 30, stone),
    box(28.5, 47.5, 1.25, 12.75, 30, 31, M_ROOF),
    box(30, 46, 2.5, 11.5, 31, 34.5, brick(3.5)),
    box(29.75, 46.25, 2.25, 11.75, 34.5, 35, brass),
    box(30.5, 45.5, 3, 11, 35, 36, enamel),
    box(32, 40, 4, 10, 36, 38, {
      top: a => a % 1.1 < .45 ? "?" : "<", side: () => ">", end: () => "<",
    }),
    chimney(42, 4, 48, 2.5),
    box(41.5, 45, 3.5, 7, 46.5, 47.5, stone),
    box(42.5, 44, 4.5, 6, 48, 48.25, iron),
    box(33, 46, 30, 32.5, .5, 2, STEP),
    box(34, 45, 29.5, 32.8, 8, 8.7, enamel),
    box(34, 45, 32.8, 33, 7.2, 8.7, {
      top: () => "]", side: (u, k) => (u + k * .6) % 2 < 1 ? "[" : "_",
    }),
    ...truck(),
    ...pen(33, 39.5, 39.5, 46, null),
    ...pen(39.5, 46, 39.5, 46, null),
    box(34, 36.5, 41, 43.5, .7, 3, crate),
    box(43.5, 44.5, 40.5, 45, .7, 2.1, stone),
    box(43.7, 44.3, 40.7, 44.8, 2.1, 2.25, enamel),
  ];
  const vents = {
    top: () => "N",
    side: (a, k) => k % 1.25 < .5 ? "?" : "<",
    end: (b, k) => k % 1.25 < .5 ? ">" : "+",
  };
  for (const b of [3, 6.5, 10]) {
    out.push(box(47, 47.3, b, b + 1.2, 3, 30.5, stone),
      box(47, 47.6, b, b + 1.2, 20, 28, vents));
  }
  for (const a of [30.5, 34.5, 38.5, 42.5]) {
    out.push(box(a, a + 2.5, 12.25, 12.6, 25, 29, vents));
  }
  return out;
}

// At stage 5 six booths move under the hall. Stage 6 also converts the
// near corner into a loading bay while the guild stall stays by the gate.
function stageBoxes(stage) {
  const boxes = site();
  const stalls = KNOBS.MARKET_STALLS[stage] || 0;
  let open = MARKET_STALL_ORDER.slice(0, stalls);
  if (stage >= 5) open = MARKET_STALL_ORDER.filter(([dx, dy]) => dy === 2 && !(stage >= 6 && dx === 2));
  for (const [dx, dy] of open) boxes.push(...stall(dx, dy));
  if (stage === 3 || stage === 4) boxes.push(...cart(30, 29.5)); // in the aisle before the front row
  if (stage === 4) boxes.push(...cart(14, 13.5), ...crates(14.75, 41.5));
  if (stage >= 5) boxes.push(...cart(5, 31)); // the hall takes the aisle: the barrow waits by its wall
  if (stage >= 5) boxes.push(...hall());
  if (stage >= 6) boxes.push(...exchange());
  return boxes;
}

const STAGES = KNOBS.MARKET_JOBS.map((_, stage) => solidSprite(`market-${stage}`, stageBoxes(stage), { hub: 24, footprint: [3, 3], tags: ["civic", "market"] }));

/** The market's family, in stage order: the renderer passes the stage as the variant (render.js). */
export const MARKET_FAMILY = { kind: "market", side: 3, staged: true, sprites: STAGES };
registerCivicKind("market", 3, STAGES[0]);
registerCivicVariations(STAGES[0], STAGES.slice(1));
export const allMarket = () => STAGES.map((sprite) => ({ name: sprite.name, sprite }));
