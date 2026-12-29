// A little letterpress sound effect, drawn in screen pixels like the speech
// balloons. The strikes face the bonnet. The lettering always reads forward.
import { blank, defineSprite, toRows } from "./format.js";

// Four hand-cut sizes. Each word is H, O, N, K, ! in columns of row masks.
// Thin diagonals at overview size get an extra stroke in the closer views.
const TYPE = [
  [
    [25,25,25,31,25,25,25], [14,25,25,25,25,25,14],
    [17,25,29,21,23,19,17], [25,26,28,24,28,26,25], [3,3,3,3,3,0,3],
  ],
  [
    [51,51,51,63,63,51,51,51], [30,51,51,51,51,51,51,30],
    [51,51,59,59,55,55,51,51], [51,54,60,56,60,54,51,51], [3,3,3,3,3,0,3,3],
  ],
  [
    [99,99,99,127,127,99,99,99,99], [62,119,99,99,99,99,99,119,62],
    [99,99,115,115,107,103,103,99,99], [99,102,108,120,120,108,102,99,99], [7,7,7,7,6,6,0,6,6],
  ],
  [
    [195,195,195,195,255,255,195,195,195,195,195], [126,255,195,195,195,195,195,195,195,255,126],
    [195,195,227,243,243,219,207,207,199,195,195], [195,199,206,220,248,248,220,206,199,195,195], [7,7,7,7,7,6,6,0,0,6,6],
  ],
];
const cache = new Map();

// A two-beat pop, then let the action lines fly free while the word lifts.
const stages = [
  // lift, flare, reach, scatter
  [0, 0, 1, 0],
  [2, 2, 3, 0],
  [1, 1, 2, 1],
  [2, 1, 3, 1],
  [3, 0, 2, 2],
  [4, 0, 1, 3],
];

function drawHorn(z, frame, left) {
  const letters = TYPE[z - 1];
  const [lift, flare, reach, scatter] = stages[frame];
  const width = z + 4, bang = z > 2 ? 3 : 2, gap = z > 2 ? 2 : 1;
  const w = width * 4 + gap * 4 + bang, h = letters[0].length;
  const side = 5 + z, W = w + 2 * side, H = [21, 24, 28, 32][z - 1];
  const mid = Math.floor(W / 2), top = H - h - 5 - z - lift;
  const tip = mid - 3 - z;
  const g = blank(W, H);
  const spot = (x, y, k) => {
    if (x >= 0 && x < W && y >= 0 && y < H) g[y][left ? W - 1 - x : x] = k;
  };
  const x0 = side - (z === 1 ? 1 : 2), x1 = W - 1 - x0;
  const y0 = top - 1, y1 = top + h;
  const ray = reach + z - 1;
  const crown = z + flare;
  const edge = [
    [x0, y0], [x0 + 5, y0 + 1], [x0 + 1, y0 - crown],
    [mid - 4, y0], [mid + 1, y0 - crown - 1], [mid + 3, y0],
    [x1 - 1, y0 - crown], [x1 - 5, y0], [x1 + 2, y0 - flare],
    [x1, y0 + 3], [x1 + ray, y0 + 4], [x1, y1 - 2],
    [x1 + 1, y1 + flare], [mid + 8, y1 - 1], [mid + 10, y1 + crown - 1],
    [mid + 1, y1], [tip, H - 1 - Math.floor(lift / 2)], [tip, y1],
    [x0 + 4, y1 + crown - 1], [x0 + 5, y1], [x0 - 1, y1 + 1],
    [x0, y1 - 3], [x0 - ray, y1 - 3], [x0, y0 + 3],
  ];
  // Ink the burst a scanline at a time, with gold along its bottom edges.
  for (let y = 1; y < H - 1; y++) {
    const cut = [];
    for (let i = 0; i < edge.length; i++) {
      const [x, a] = edge[i], [X, b] = edge[(i + 1) % edge.length];
      if ((a > y) !== (b > y)) cut.push(x + (X - x) * (y - a) / (b - a));
    }
    cut.sort((a, b) => a - b);
    for (let i = 0; i < cut.length; i += 2) {
      for (let x = Math.ceil(cut[i]); x <= cut[i + 1]; x++) spot(x, y, y >= y1 ? "9" : "v");
    }
  }
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) spot(x, y, y === y1 ? "9" : "v");
  }
  // Two loose sparks follow the first strike. Leave room for the keyline.
  if (frame) {
    const length = Math.min(reach + (z >> 1), x0 - scatter - 2);
    for (let i = 0; i < length; i++) {
      const step = Math.round(i * .75);
      spot(x0 - 2 - scatter - i, y0 + 1 - step, "9");
      spot(x1 + 2 + scatter + i, y1 - 1 + step, "9");
      if (z >= 3 && i > 1) {
        spot(x0 - 2 - scatter - i, y0 - step, "v");
        spot(x1 + 2 + scatter + i, y1 + step, "v");
      }
    }
  }
  const paper = k => k === "9" || k === "v";
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (g[y][x] !== ".") continue;
    if (paper(g[y][x - 1]) || paper(g[y][x + 1]) || paper(g[y - 1]?.[x]) || paper(g[y + 1]?.[x])) g[y][x] = "_";
  }
  // Keep the smallest face upright. The larger ones lean one or two pixels.
  let start = side - Math.floor((z - 1) / 2);
  for (let i = 0; i < letters.length; i++) {
    const span = i === 4 ? bang : width;
    for (let y = 0; y < h; y++) {
      const lean = z === 1 ? 0 : Math.round((h - y - 1) / 6);
      for (let x = 0; x < span; x++) if (letters[i][y] & (1 << (span - 1 - x))) {
        if (z >= 3) g[top + y + 1][start + x + lean] = "9";
        g[top + y][start + x + lean] = i === 4 ? "~" : "_";
      }
    }
    start += span + gap;
  }
  return defineSprite({ name: "horn-" + z + "-" + frame + (left ? "-l" : "-r"),
    rows: toRows(g), anchor: [left ? W - 1 - tip : tip, H - 1], tags: ["horn", "screen-space"] });
}

// Progress is the fraction of one honk. Paint this sprite at native size.
export function hornSprite(progress, zoom = 1, facing = 1) {
  const z = Math.max(1, Math.min(4, Math.round(zoom)));
  const frame = progress < .09 ? 0 : progress < .2 ? 1 : progress < .33 ? 2 :
    progress < .57 ? 3 : progress < .8 ? 4 : 5;
  const key = (z * stages.length + frame) * 2 + (facing < 0 ? 1 : 0);
  if (!cache.has(key)) cache.set(key, drawHorn(z, frame, facing < 0));
  return cache.get(key);
}
