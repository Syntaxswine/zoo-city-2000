// City refuse service. The transfer station and the tip share the same
// brick piers, ribbed garage doors, painted fleet and enamel lettering.
// All distances are world units. One square on the map is 16 × 16.
import { box, flatSkin } from "./solid.js";
import { shift } from "./palette.js";
import { hash } from "./terrain.js";

const iron = flatSkin(";", ":", "_");
const tar = flatSkin(">", "<", "+");
const green = flatSkin("l", "k", "j");
const brass = flatSkin("]", "[", "}");
const stone = flatSkin("v", "V", "U");
const ashlar = flatSkin("*", "&", "^");
const red = flatSkin("$", "#", "@");
const glass = { ...flatSkin("/", "=", "H"), glazing: true };
const lamp = flatSkin("v", "-", "]");
const timber = flatSkin("u", "s", "r");
const grate = { ...tar, top: (u, v) => u < .3 || v < .3 ? "&" : u % .75 < .35 ? "%" : "<" };
const stripes = { ...iron, side: (u, v) => (u + .5 * v) % 3 < 1.5 ? "]" : "_",
  end: (u, v) => (u + .5 * v) % 3 < 1.5 ? "[" : "_" };

// A small builder keeps the dimensions together, including on the cross
// street where the same vehicle or gate can face the opposite way.
function builder(boxes, turn = false) {
  return (a, b, w, d, c, h, skin) => {
    if (turn) {
      // Exchange the local face coordinates for directional details such
      // as hubcaps and radiator slats. Flat materials keep their lighting.
      const faces = skin.turn ? { ...skin, side: skin.end, end: skin.side } : skin;
      boxes.push(box(b, b + d, a, a + w, c, c + h, faces));
    } else boxes.push(box(a, a + w, b, b + d, c, c + h, skin));
  };
}

const roof = {
  ...iron,
  top: (u, v) => v % 5 < .35 ? ":" : v % 5 < .65 ? "/" : ";",
  detail(face, u, v, x, y, ink) {
    if (face === "top" && u % 7 < .16) return shift(ink, -1);
    if (u % 3 < .18 && v % 5 < .35) return "*";
    return ink;
  },
};

// Brass on baked enamel. Letter widths stay in world units so that each
// sign has the same proportions when the close-up recipe is sampled.
const letters = {
  C: [7,4,4,4,7], I: [7,2,2,2,7], T: [7,2,2,2,2], Y: [5,5,2,2,2],
  D: [6,5,5,5,6], U: [5,5,5,5,7], M: [5,7,7,5,5], P: [7,5,7,4,4],
  R: [7,5,6,5,5], E: [7,4,7,4,7], F: [7,4,7,4,4], S: [7,4,7,1,7],
};
function sign(word, width, height) {
  const length = word.length * 4 - 1;
  return {
    ...green,
    side(u, v) {
      if (u < .32 || width - u < .32 || v < .6 || height - v < .6) return "]";
      const x = Math.floor((u - .9) * length / (width - 1.8));
      const y = Math.floor((v - 1.25) * 5 / (height - 2.5));
      return x >= 0 && x < length && x % 4 < 3 &&
        (letters[word[x >> 2]]?.[y] & (4 >> (x % 4))) ? "v" : "j";
    },
  };
}

function globe(put, a, b, z) {
  put(a - .9, b - .9, 1.8, 1.8, z, .7, brass);
  put(a - .7, b - .7, 1.4, 1.4, z + .7, 2.6, lamp);
  put(a - .9, b - .9, 1.8, 1.8, z + 3.3, .5, green);
}

// Three courses of stone, a central blade and a blackened parapet give
// every dispatch office the same skyline. The blade carries a brass bin.
function office(put, a, b, w, d, h) {
  const windows = (u, v, key, brick) =>
    u % 3.4 > .9 && u % 3.4 < 3 && v > 3 && v % 8 < 6.4 && v % 8 > 1.4 ? key : brick;
  put(a, b, w, d, .5, h, { ...red, glazing: true,
    side: (u, v) => windows(u, v, "=", "#"),
    end: (u, v) => windows(u, v, "H", "@") });
  put(a - .3, b - .3, w + .6, d + .6, .5, 2.2, ashlar);
  put(a, b + d, 3, .4, 1, 7, { ...green, side: (u, v) => u > 1.3 && v < 4 ? "=" : "k" });
  put(a - .5, b + d, w + 1, 1.8, 8.2, .9, green);
  for (const x of [a, a + w - 1]) put(x, b + d, 1, .6, 9, h - 7.5, stone);
  put(a - .4, b - .4, w + .8, d + .8, h, 1.3, stone);
  put(a - .3, b - .3, w + .6, d + .6, h + 1.3, .75, green);
  put(a + .6, b + .6, w - 1.2, d - 1.2, h + 2, .3, roof);
  const x = a + w / 2, y = b + d;
  put(x - 3.3, y - 3, 6.6, 3.7, h - 4, 8, stone);
  put(x - 2.6, y - 2, 5.2, 3, h - 6, 12, green);
  put(x - 2.6, y - 2, 5.2, 3, h + 6, .65, brass);
  put(x - 2.5, y + 1, 5, .1, h - 5, 10, { side(u, v) {
    const r = Math.abs(u - 2.5);
    if (v < 1.5 && r < .75 || v > 1.8 && v < 2.9 && r < 2.3) return "v";
    if (v > 3.4 && v < 8.9 && r < 1.9 - .06 * v) return v > 4 && v < 8 && Math.abs(r - .65) < .2 ? "}" : "]";
    return "j";
  } });
  if (d >= 11) {
    put(a + 1.5, b + 1.5, w - 3, d - 7, h + 2.3, 2, red);
    put(a + 1, b + 1, w - 2, d - 6, h + 4.3, .8, ashlar);
    put(a + 2, b + 1.7, w - 4, d - 7.4, h + 5.1, .2, grate);
  }
}

// Recessed lorry bays, clerestory windows, continuous limestone lintel.
function hall(put, a, b, bays, d, h) {
  const pitch = 9, w = bays * pitch + 1, y = b + d;
  put(a, b, w, d, .5, h, { ...red, glazing: true,
    side: (u, v) => v > 2 && v < h - 10 && u % pitch > 1.9 && u % pitch < 8.2 ? "=" : "#",
    end: (u, v) => v > 3 && v < h - 4 && u % 5.4 > 1.6 ? "H" : "@" });
  put(a, b, w + .35, d + .4, .5, 2, ashlar);
  for (let i = 0; i <= bays; i++) {
    const x = a + i * pitch;
    put(x, y, 1, .7, 2, h - 1.5, red);
    put(x - .25, y, 1.5, .85, h - 1, 1.5, stone);
    if (i === bays) break;
    const opening = i % 3 === 1 ? 3 : i % 3 === 2 ? 6.5 : 8.5;
    put(x + 1, y, 8, .45, .65, 9.5, {
      ...green,
      side(u, v) {
        if (v > opening) return "_";
        if (opening > 4 && v > 1.2 && v < 3.2 && u % 2 > .4) return "=";
        if (v > opening - .65) return "]";
        return v % 1.4 < .35 ? "j" : "k";
      },
    });
    put(x + 1, y, 8, 1.5, 10, 1.1, stone);
    put(x + 4, y + .7, 2, .6, 10, .8, lamp);
  }
  put(a - .45, b - .45, w + .9, d + .9, h, 1.5, stone);
  put(a - .6, b - .6, w + 1.2, d + 1.2, h + 1.5, .8, iron);
  put(a, b, w, d, h + 2.3, .3, roof);
  // A ridge of ventilating lights on the short garage, three on the works.
  for (let j = 3; j < d - 3; j += 8) {
    put(a + 2, b + j, w - 4, 3, h + 2.6, 3, glass);
    put(a + 1.7, b + j - .25, w - 3.4, 3.5, h + 5.6, .8, green);
    for (let i = 2; i < w - 2; i += 4.5) put(a + i, b + j + 3, .4, .25, h + 2.6, 3, iron);
  }
}

// Long bonnet, divided windscreen, white cab and timber-sided tipper.
function lorry(put, a, b, full = true, body = green) {
  put(a + .4, b, 13, 4.5, .52, .24, tar);
  put(a, b, 13, 4.4, 2, 1.8, iron);
  for (const x of [2, 3.9, 11.4]) {
    put(a + x - 1, b + 3.9, 2, 1, .75, 3.7, { ...tar, turn: true,
      side(u, v) {
        const r = (u - 1) ** 2 + ((v - 1.85) / 1.85) ** 2;
        return r > 1 ? null : r < .06 ? "]" : r < .26 ? "*" : "<";
      } });
  }
  put(a, b, 7.2, 4.5, 3.7, 5.6, { ...green, turn: true,
    side: (u, v) => v < .45 || u % 2.3 < .34 ? "j" : v % 1.7 < .3 ? "}" : "]",
    detail: (face, u, v, x, y, ink) =>
      ink === "j" && u % 2.3 < .21 && v % 4.2 > .72 && v % 4.2 < 1 ? "V" : ink,
  });
  if (full) {
    put(a + .4, b + .35, 6.4, 3.7, 9.3, .9, scrap(3));
    put(a + 2, b + .75, 2.3, 1.5, 10.2, .9, ashlar);
    put(a + 4.6, b + 1.5, 1.5, 1.8, 10.2, 1.2, timber);
  } else put(a + .25, b + .25, 6.7, 4, 9.3, .35, grate);
  put(a + 7.2, b + .2, 3.3, 4.2, 3.7, 2.5, body);
  put(a + 7.45, b + .4, 2.95, 3.8, 6.2, 3, { ...glass, turn: true,
    end: (u, v) => Math.abs(u - 1.9) < .2 ? ":" : "H", side: u => u > .4 ? "=" : "j" });
  put(a + 7.25, b + .15, 3.35, 4.3, 9.2, .7, stone);
  put(a + 10.5, b + .65, 2.9, 3.2, 3.75, 2.6, body);
  put(a + 13.4, b + 1, .3, 2.5, 3.1, 3.1, { ...iron, turn: true, end: u => u % .55 < .25 ? "&" : "_" });
  put(a + 10.25, b + 3.85, 2.8, 1, 4, .7, iron);
  for (const y of [.3, 3.8]) put(a + 12.95, b + y, .75, .7, 4.1, 1.3, lamp);
  put(a + 12.95, b, 1.1, 4.5, 2.05, .8, ashlar);
}

function skip(put, a, b, h = 5, paint = green) {
  put(a + .3, b + .4, 6, 4, .5, 1, tar);
  put(a, b, 6.5, 4.7, 1.5, h - 1, paint);
  for (const x of [.4, 3, 5.6]) put(a + x, b + 4.7, .45, .25, 1.5, h - 1, iron);
  put(a - .2, b - .2, 6.9, 5.1, h + .5, .8, iron);
  put(a + .3, b + .3, 5.9, 4.1, h + 1.3, .2, scrap(a));
  put(a + 1.2, b + 1, 2.2, 1.75, h + 1.5, 1, timber);
}

function depot(boxes, v) {
  const put = builder(boxes);
  put(0, 0, 32, 32, 0, .5, {
    ...ashlar,
    top(u, v) {
      if (v > 20 && v < 30 && (u - 1) % 9 < .48) return "V";
      return u % 5 < .25 || v % 5 < .25 ? "%" : hash(Math.floor(u / 5), Math.floor(v / 5)) > .6 ? "^" : "3";
    },
  });
  const left = v === 1, x = left ? 11.5 : 1.5, y = v === 2 ? 14 : 16;
  hall(put, x, 2, 2, y, 16);
  office(put, left ? 1.7 : 20.7, v === 2 ? 3 : 5, 9.5, v === 2 ? 16 : 14, v === 1 ? 28 : 24);
  const width = v === 2 ? 14 : 17;
  put(x + 1, y + 2.8, width, .7, 11.15, 7, sign("REFUSE", width, 7));
  for (const i of [x, x + 18]) globe(put, i + .5, y + 2.2, 18.3);
  if (v === 2) {
    skip(put, 2, 18);
    skip(put, 10, 18, 4, red);
    lorry(put, 14, 25);
  } else {
    for (const i of [0, 1]) skip(put, (left ? 17 : 1.6) + i * 7, 22, 5 - i, i === 0 ? green : iron);
    lorry(put, left ? 1 : 16.5, 23.5, v === 0);
  }
  put(1, 30.2, 7, 1.3, .5, .12, grate);
  for (const i of [1, 30]) put(i, 28.4, .8, .8, .5, 3.4, stripes);
}

// Refuse lies in irregular strata. Each patch of rag or torn paper has a
// stable shape in world space. A few corners curl up at the closer zooms.
const litter = ["QPMN", "NQPL", "QPML", "MPLT", "RQM2", "QMPM", "43%>", "X32W",
  "QTM2", "hgfL", "E@!q", "NQPL", "SOPM", "UMLT", "W1<+", "/;:_", "MMLL"];
function scrap(seed) {
  function patch(u, v, shade) {
    const j = Math.floor(v * .93);
    const dx = u * .66 + j * .54, i = Math.floor(dx);
    const roll = hash(i, j, seed);
    const key = litter[Math.floor(roll * litter.length)];
    const edge = (dx - i) + (v * .93 - j) * (roll > .5 ? .6 : -.45);
    return key[shade + (edge > .92 || edge < .06 ? 1 : 0)];
  }
  return {
    top: (u, v) => patch(u, v, 0),
    side: (u, v) => patch(u, v, 1),
    end: (u, v) => patch(u, v, 2),
    detail(face, u, v, x, y, ink) {
      const spot = hash(Math.floor(u * 3), Math.floor(v * 3), seed);
      return spot > .95 ? shift(ink, 1) : spot < .05 ? shift(ink, -1) : ink;
    },
  };
}

const crate = {
  ...timber,
  side(u, v) {
    return u < .4 || u > 3.6 || v < .5 || v > 3.5 || Math.abs(u - v) < .5 ? "u" : "s";
  },
  end: (u, v) => v < .5 || v > 3.5 || Math.abs(u - v) < .5 ? "s" : "r",
  detail: (face, u, v, x, y, ink) => u % .9 < .16 ? shift(ink, -1) : ink,
};
const tyre = {
  top(u, v) {
    const r = (u - 2) ** 2 + (v - 2) ** 2;
    return r > 4 || r < 1.1 ? null : r < 1.8 ? "<" : ">";
  },
  side: u => u < .85 || u > 3.15 ? null : "<",
  end: u => u < .85 || u > 3.15 ? null : "+",
};
const newsprint = {
  ...flatSkin("S", "R", "Q"),
  top: (u, v) => u % 2.3 < .28 ? "M" : v % 1.4 < .2 ? "R" : "S",
  side: (u, v) => u % 2.3 < .28 ? "L" : v % .75 < .25 ? "N" : "O",
  end: (u, v) => v % .75 < .25 ? "M" : "N",
};
function drum(put, a, b, c, colour = red) {
  put(a, b, 3, 3, c, 5, colour);
  for (const z of [.8, 3.6]) put(a - .1, b - .1, 3.2, 3.2, c + z, .45, iron);
  put(a + .4, b + .45, .6, .6, c + 5, .22, tar);
}

function mound(put, a, b, w, d, height, seed) {
  const rnd = (i, j) => hash(i, j, seed);
  // Staggered shovel loads, with the highest ridge off-centre.
  const steps = Math.ceil(height / 4.5);
  const cx = a + w * (.4 + rnd(0, 0) * .2), cy = b + d * (.4 + rnd(0, 1) * .2);
  for (let layer = 0; layer < steps; layer++) {
    const t = layer / steps, r = 1 - t * .84;
    const x = (a + w / 2) * (1 - t) + cx * t, y = (b + d / 2) * (1 - t) + cy * t;
    const z = height * t, thick = height / steps;
    const strips = Math.ceil(d * r / 5.3), depth = d * r / strips;
    for (let i = 0; i < strips; i++) {
      const span = Math.sqrt(1 - ((i + .5) * 2 / strips - 1) ** 2) * w * r;
      const u = x - span * .5 + 2 * rnd(i, layer) - 1;
      const v = y + depth * (i - strips / 2);
      const h = .5 + z + thick + rnd(i + 2, layer) * 1.8;
      const surface = scrap(seed + i * 17 + layer * 31);
      for (let dx = 0; dx < span; dx += 8) {
        put(u + dx, v, Math.min(span - dx, 8), depth + .3, z, h - z, surface);
      }
      // Discarded stock sits partly embedded in the face of the heap.
      for (const side of [0, 1]) {
        const n = i * 2 + side, px = u + span * side - 2, py = v + rnd(n, 8) - .3, pz = h - .9;
        const k = rnd(n + 80, layer);
        if (k < .1) put(px, py, 4, 4, pz, 4, crate);
        else if (k < .19) drum(put, px, py, pz, side ? green : red);
        else if (k < .33) put(px, py, 4, 4, pz, 1.7, tyre);
        else if (k < .43) put(px, py, 4, 2.7, pz, 2.2, newsprint);
        else if (k < .58) put(px, py, 5, 1.4, pz, 1.3, timber);
        else if (k < .71) put(px, py, 2, 4, pz, 1.5, grate);
        else put(px, py, 4, 3, pz, 2 + rnd(layer, n), scrap(n + layer));
      }
    }
  }
}

// Tire ruts connect the two gates to the unloading bays. The shaggy edge
// of the hardstanding is broken by loose cinders and low patches of weeds.
function hardstanding(seed) {
  return {
    top(a, b) {
      const s = hash(Math.floor(a * 1.2), Math.floor(b * 1.2), seed);
      const field = hash(Math.floor(a / 4), Math.floor(b / 4), seed);
      const edge = Math.min(a, b, 144 - a, 144 - b);
      if (edge < 2 + 4 * field + s) return edge < 1 ? "g" : s < .15 ? "i" : s > .6 ? "g" : "h";
      const route = Math.min(Math.abs(a - 79), a > 80 ? Math.abs(b - 76) : 100, b < 67 ? Math.abs(b - 49) : 100);
      if (route < 9.5 + field + s || (a > 90 && b > 89 && b < 137)) {
        if (route < 6.5 && route > 5.2 && s > .09) return "P";
        if (route < 2.8 && route > 2 && s > .25) return "M";
        return s < .025 ? "L" : s > .95 ? "R" : field > .55 ? "N" : "Q";
      }
      if (a < 33 && b > 110) {
        const d = ((a - 14) / 9) ** 2 + ((b - 129) / 6) ** 2 + .35 * field + .3 * s;
        if (d < 1) return d > .84 ? "j" : s > .94 ? "l" : "k";
        if (d < 1.3) return "L";
      }
      if (s < .025) return "O";
      if (s > .94) return "L";
      return field > .7 ? "s" : field < .15 ? "M" : "T";
    },
  };
}

// Banded flues, stepped inward toward a dark throat.
function stack(put, a, b, h) {
  const drum = (r, z, height, skin) => put(a - r, b - r, r * 2, r * 2, z, height, skin);
  drum(5, .5, 16, red);
  drum(5.45, 14, 2, stone);
  for (let i = 0; i < 4; i++) {
    const span = (h - 16) / 4, z = 16 + span * i, r = 4.2 - .5 * i;
    drum(r, z, span, red);
    drum(r + .2, z + span - 2.5, i < 2 ? .85 : 2.5, i < 2 ? iron : stone);
  }
  drum(3.25, h, 1.2, iron);
  drum(3.55, h + 1.2, 1.3, ashlar);
  drum(2.6, h + 2.5, .2, tar);
}

// Each [a, b, c] origin is centred on the flue lip for moving smoke.
const flues = [
  [[10, 10, 79.7], [10, 29, 64.7]],
  [[10, 10, 72.7], [25, 10, 80.7]],
  [[10, 10, 80.7], [10, 29, 67.7], [29, 10, 67.7]],
];
export const dumpFlues = variant => flues[(variant >>> 0) % flues.length];

function works(put, v) {
  const left = v === 1, x = left ? 31 : 17;
  hall(put, x, 9, 5, 27, 25);
  office(put, left ? 17 : 63, 19, 13, 18, v === 2 ? 41 : 36);
  for (const [a, b, c] of dumpFlues(v)) stack(put, a, b, c - 2.7);
  // Steam mains bridge the gap between the flues and the boiler room.
  for (const b of [15, 18]) {
    put(9, b, x - 5, 1.75, 17, 2.5, ashlar);
    put(11, b - .25, 1, 2.25, 16.5, 3.5, brass);
  }
  put(x + 2, 36.6, 42, 3.5, 12.5, .85, roof);
  for (let i = 0; i < 4; i++) {
    put(x + 4 + 10 * i, 38, 5, 5.5, .55, .15, grate);
  }
}

function crane(put, v) {
  const h = v === 1 ? 48 : 44, y = v === 2 ? 28 : 20;
  const trolley = [117, 107, 124][v], cab = v === 1 ? 124 : 87;
  const web = (u, k) => k < .8 || k > 7 || u % 6 < .5 || Math.abs(k - 4) < .55 ? "[" :
    Math.abs(Math.abs(u % 12 - 6) - k * .75) < .55 ? "}" : null;
  const cross = (u, k) => u < .7 || u > 8.3 || k % 12 < .85 ? ":" :
    Math.abs(Math.abs(k % 24 - 12) - u * 1.33) < 1 ? ";" : null;
  for (const a of [88, 132]) {
    for (const b of [y, y + 9]) {
      put(a - 1, b - 1, 4, 4, .5, 4, ashlar);
      put(a - .4, b - .4, 2.8, 2.8, 4.5, 3, stripes);
      put(a, b, 2, 2, 7.5, h - 7.5, iron);
    }
    put(a, y + 1, 2, 9, 4, h - 4, { end: cross });
  }
  for (const b of [y, y + 10]) for (let a = 84; a < 138; a += 12) {
    const span = Math.min(12, 138 - a);
    put(a, b, span, 1.3, h, 8, { ...brass, side: web });
    put(a, b - .3, span, 2, h - .7, 1.2, iron);
    put(a, b - .3, span, 2, h + 8, .7, brass);
  }
  for (let a = 85; a < 138; a += 6) put(a, y + 1, 1, 9, h + 7.5, .75, iron);
  put(cab, y - 2, 10, 15.5, h - 2, 4.2, brass);
  put(cab + .8, y, 8.4, 13, h + 2.2, 7.5, glass);
  put(cab, y - .6, 10, 14.2, h + 9.7, 1, iron);
  put(cab + 2, y + 1, 6, 4, h + 10.7, 1.6, grate);
  put(cab + 1, y + 13, 8, .4, h - 1.5, 3, stripes);
  globe(put, cab + 8, y + 11.5, h + 10.7);
  // Twin falls to the toothed grab, clear of the storage pile.
  const jaw = h - 23;
  put(trolley - 3, y + 8, 6, 6, h + 6, 4, iron);
  put(trolley - 2.4, y + 14, 4.8, .6, h + 5, 4.6, stripes);
  for (const dx of [-1.7, 1.7]) put(trolley + dx, y + 13, .5, .5, jaw + 6, h - jaw, tar);
  put(trolley - 2.5, y + 11, 5, 4.5, jaw + 4, 2, brass);
  put(trolley - 4, y + 10, 8, 6.5, jaw + 2, 2.5, iron);
  for (const dx of [-4, 1]) {
    put(trolley + dx, y + 10, 3, 6.5, jaw - 2, 4.5, brass);
    for (const dy of [10, 12.4, 15]) put(trolley + dx + .5, y + dy, 2.3, 1.4, jaw - 4, 2, iron);
  }
}

function fence(put, y, lo, hi) {
  const bars = {
    ...iron,
    side: (u, v) => u % 2 < .32 || v < .4 || v > 3.3 ? ":" : null,
    end: (u, v) => u % 2 < .32 || v < .4 || v > 3.3 ? "_" : null,
  };
  // Rasterise a panel at a time. A long diagonal wall would otherwise
  // scan the entire bounding rectangle of a nine-tile street per rail.
  for (let a = lo; a <= hi; a += 12) {
    const span = Math.min(12, hi - a);
    if (span) {
      put(a, y, span, 1.3, .5, 3, red);
      put(a, y - .15, span, 1.6, 3.5, .65, ashlar);
      put(a, y + .4, span, .6, 4.1, 3.7, bars);
    }
    put(a - .9, y - .3, 1.9, 1.9, .5, 8, red);
    put(a - 1.1, y - .5, 2.3, 2.3, 8.5, .85, stone);
  }
}

function gate(put, centre, main) {
  for (const i of [-1, 1]) {
    const a = centre + 12 * i, h = main ? 20 : 12;
    put(a - 2.5, 137.5, 5, 5, .5, 3, ashlar);
    put(a - 2, 138, 4, 4, 3.5, h - 3, red);
    put(a - 2.25, 137.75, 4.5, 4.5, h - 1, 1.5, stone);
    put(a - 1.8, 138.2, 3.6, 3.6, h + .5, 1, green);
    put(a - .65, 142, 1.3, .5, 6, h - 8, stone);
    globe(put, a, 140, h + 1.5);
    put(centre + i * 8 - .65, 140, 1.3, 1.3, .5, 4, stripes);
  }
  if (main) {
    put(centre - 11, 138, 22, 4, 13, 1, iron);
    put(centre - 11.5, 139, 23, 3.35, 14, 9.2, sign("CITY DUMP", 23, 9.2));
    put(centre - 12, 138.75, 24, 3.8, 23.2, .85, brass);
    put(centre - 8, 139, 16, 3.25, 24, 1.2, green);
    put(centre - 5, 139.5, 10, 2.5, 25, .85, brass);
  } else {
    put(centre - 9, 138.5, 18, .7, 4, 1.5, stripes);
  }
}

// Weighbridge, stacked paper bales, salvage shed and vehicle apron.
function apron(put, cross, v) {
  office(put, 55, 116, 10, 15, 17);
  put(70, 106, 17, 28, .5, .4, iron);
  put(71, 106, 15, 28, .9, .15, { ...ashlar, top: (u, v) =>
    u < .65 || u > 14.35 ? (v % 3 < 1.5 ? "]" : "_") : v % 4 < .3 ? "%" : "^" });
  for (const b of [106, 132]) put(73, b, 11, 1.8, 1.05, .1, grate);
  for (const i of [0, 1, 2]) {
    skip(put, 99 + i * 9, 124, 6, [green, red, iron][i]);
    for (let j = 0; j < 3 - i; j++) put(129 + i * 3.7, 122, 3.6, 7, .5 + 4 * j, 4, newsprint);
  }
  for (const x of [95, 136]) {
    for (const b of [91, 105]) put(x, b, 1, 1, .5, 14, iron);
  }
  put(94, 89, 44, 18, 14.5, 1.1, roof);
  put(94, 106.6, 44, .9, 13, 2.3, stripes);
  for (const x of [98, 109, 120, 131]) {
    put(x, 91, 4, 13, 15.6, .45, iron);
    put(x + .5, 91.5, 3, 12, 16.05, .35, { ...ashlar,
      top: (u, v) => v % 3 < .26 || u % 2 < .2 ? ":" : "H" });
  }
  for (let i = 0; i < 5; i++) {
    put(96 + i * 9, 92, 4, 5, .5, 4, crate);
    put(96 + i * 9, 98, 4, 4, .5, 4, crate);
    if (i % 2) put(96 + i * 9, 98, 4, 4, 4.5, 4, crate);
  }
  lorry(put, 96, 111, false);
  lorry(put, 118, 111, true, v === 1 ? red : green);
  if (v !== 1) lorry(cross, 114, 75.5, true);
  if (v !== 0) lorry(put, 110, 72, false, red);
}

function dump(boxes, v) {
  const put = builder(boxes), cross = builder(boxes, true);
  put(0, 0, 144, 144, 0, .5, hardstanding(v));
  for (const build of [put, cross]) {
    fence(build, 1, 2, 142);
    fence(build, 141, 2, 64);
    fence(build, 141, 94, 142);
  }
  gate(put, 79, true);
  gate(cross, 79, false);
  works(put, v);
  crane(put, v);
  apron(put, cross, v);
  const heaps = [
    [[9, 64, 48, 45, 36], [12, 92, 32, 33, 20], [34, 82, 25, 31, 17]],
    [[12, 64, 29, 51, 24], [28, 69, 31, 33, 33], [18, 103, 33, 25, 21]],
    [[8, 62, 40, 39, 37], [20, 97, 31, 32, 26], [36, 82, 23, 27, 16]],
  ][v];
  for (const [a, b, w, d, h] of heaps) mound(put, a, b, w, d, h, a + v * 100);
  mound(put, 94, 21, 34, 34, 14, 438 + v);
  mound(put, 106, 40, 28, 20, 10, 384 + v);
  for (let i = 0; i < 5; i++) drum(put, 97 + i * 3.5, 9, .5, i % 2 ? iron : red);
  for (let i = 0; i < 4; i++) skip(put, 8 + i * 9, 54, 5, i % 2 ? green : iron);
  for (const a of [41, 45, 49]) drum(put, a, 121, .5, a === 45 ? green : red);
  for (const [a, b] of [[8, 117], [22, 129], [28, 130], [23, 134]]) {
    for (let i = 0; i < 1 + Math.floor(hash(a, b) * 4); i++) put(a, b, 4, 4, .55 + i * 1.5, 1.5, tyre);
  }
  for (const [a, b] of [[67, 96], [91, 87], [56, 58], [133, 60], [37, 130]]) {
    put(a, b, 2, 2, .5, 4.5, iron);
    put(a + .6, b + .6, .8, .8, 5, 17, iron);
    put(a - .1, b - .1, 2.2, 2.2, 3, .7, brass);
    put(a - 3, b + .5, 5.5, 1, 21, 1.2, iron);
    put(a - 4, b, 2.6, 2, 19, 2.2, lamp);
    put(a - 4.4, b - .3, 3.4, 2.6, 21.2, 1.2, green);
    put(a - 3.35, b + .25, 1.3, 1.3, 22.4, .9, brass);
  }
  lorry(put, 111, 58, false);
  lorry(cross, 76, 62);
  lorry(put, v === 0 ? 24 : 37, 45);
}

// Legacy 3×3 treatment works are still drawn from the original recipes.
export function refuseBoxes(kind, side, variant) {
  const boxes = [];
  if (kind === "garbage" && side === 2) depot(boxes, variant);
  else if (kind === "sanitation" && side === 9) dump(boxes, variant);
  else return null;
  return boxes;
}
