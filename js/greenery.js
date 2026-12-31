// Land-value reach, in original world tiles. A click, drag and inspection
// share the same calculation. These are the direct terms in computeLandValue,
// before the pollution adjustment, other sources and the overall 0–100 cap.
import { CIVIC, DECORATION, TERRAIN, civicAnchorOf, civicTiles } from "./sim/world.js";
import { KNOBS } from "./sim/rules.js";
import { DIRS, forEachWithinAll } from "./sim/reach.js";
import { HALF_W, HALF_H } from "./iso/iso.js";

const ornaments = Object.freeze({
  [DECORATION.BENCH]:"bench", [DECORATION.FLOWERS]:"flowers", [DECORATION.FOUNTAIN]:"fountain",
});
const plaza = { bonus: KNOBS.LV_NATURE, radius: 1, label: "Plaza reach" };
export const GREENERY = Object.freeze({
  tree: { bonus: KNOBS.LV_NATURE, radius: 1, label: "Tree reach" },
  bench: plaza, flowers: plaza, fountain: plaza,
  park: { bonus: KNOBS.LV_PARK, radius: KNOBS.LV_PARK_RADIUS, label: "Park reach" },
  pond: { bonus: KNOBS.LV_LARGE_PARK, radius: KNOBS.LV_LARGE_PARK_RADIUS, label: "Pond reach", guests: KNOBS.POND_GUESTS, upkeep: KNOBS.UPKEEP_POND },
  decoFountain: { bonus: KNOBS.LV_LARGE_PARK, radius: KNOBS.LV_LARGE_PARK_RADIUS, label: "Fountain reach", guests: KNOBS.DECO_FOUNTAIN_GUESTS, upkeep: KNOBS.UPKEEP_DECO_FOUNTAIN },
  largePark: { bonus: KNOBS.LV_LARGE_PARK, radius: KNOBS.LV_LARGE_PARK_RADIUS, label: "Park reach" },
});

export function greeneryAt(world, tile) {
  if (tile == null || tile < 0 || tile >= world.w * world.h) return null;
  if (world.terrain[tile] === TERRAIN.TREE) return "tree";
  if (world.decoration[tile]) return ornaments[world.decoration[tile]];
  const owner = world.civic[civicAnchorOf(world, tile)];
  if (owner === CIVIC.POND) return "pond";
  if (owner === CIVIC.DECO_FOUNTAIN) return "decoFountain";
  return owner === CIVIC.PARK ? "park" : owner === CIVIC.LARGE_PARK ? "largePark" : null;
}

// Keep the simulation's reach scratch space and dirty flags untouched. Only
// a small window is needed, with one extra tile for the axis of an edge tunnel.
export function localReach(world, tiles, radius, visit) {
  const xs = tiles.map(i => i % world.w), ys = tiles.map(i => Math.floor(i / world.w));
  const left = Math.max(0, Math.min(...xs) - radius - 1);
  const top = Math.max(0, Math.min(...ys) - radius - 1);
  const w = Math.min(world.w, Math.max(...xs) + radius + 2) - left;
  const h = Math.min(world.h, Math.max(...ys) + radius + 2) - top;
  const offset = top * world.w + left;
  const crop = layer => {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const start = offset + y * world.w;
      out.set(layer.subarray(start, start + w), y * w);
    }
    return out;
  };
  const area = { w, h, wall: crop(world.wall), road: crop(world.road), rail: crop(world.rail),
    occl: new Uint8Array(w * h), wallsDirty: true };
  const seeds = xs.map((x, k) => x - left + (ys[k] - top) * w);
  forEachWithinAll(area, seeds, radius, i => visit(offset + i % w + Math.floor(i / w) * world.w));
}

/** tiles are the accepted plan's indices, or the existing site's full footprint. */
export function greeneryScope(world, kind, tiles) {
  if (!GREENERY[kind] || !tiles?.length) return null;
  const { bonus, radius } = GREENERY[kind];
  const sources = new Set(tiles), values = new Map();
  const { w, h } = world;
  if (kind === "tree" || GREENERY[kind] === plaza) {
    // Each natural feature or decoration affects neighbours, including
    // diagonals. The source itself is excluded from the land-value bonus.
    for (const i of sources) {
      const x = i % w, y = Math.floor(i / w);
      for (const [dx, dy] of DIRS) {
        if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) continue;
        const j = i + dx + dy * w;
        values.set(j, (values.get(j) || 0) + bonus);
      }
    }
  } else {
    localReach(world, tiles, radius, i => values.set(i, bonus));
  }
  return { w, kind, sources, values, bonus, radius };
}

export function inspectGreenery(world, tile) {
  const kind = greeneryAt(world, tile);
  if (!kind) return null;
  return greeneryScope(world, kind, kind === "tree" || world.decoration[tile] ? [tile] : civicTiles(world, tile));
}

// Draw one continuous boundary for the union, even across a drag. Only the
// outer line crosses rooftops at full strength, so streets and doors stay clear.
export function drawGreenery(ctx, scope, base, projectTile) {
  const { w, values, sources } = scope;
  const { z, tx, ty } = base;
  const [x0, y0] = projectTile(0, 0);
  // Associate each world neighbour with its diamond edge in this view.
  const edges = [[1,0], [0,1], [-1,0], [0,-1]].map(([a,b]) => {
    const [x, y] = projectTile(Math.abs(a), Math.abs(b));
    const sign = a || b;
    return { a, delta: a + b * w, x: (x - x0) * sign, y: (y - y0) * sign };
  });
  function outline(region, colour) {
    ctx.beginPath();
    for (const i of region.keys()) {
      const col = i % w, [x, y] = projectTile(col, Math.floor(i / w));
      for (const edge of edges) {
        if (col + edge.a >= 0 && col + edge.a < w && region.has(i + edge.delta)) continue;
        ctx.moveTo(x + edge.x, y + HALF_H);
        ctx.lineTo(x, y + HALF_H + edge.y);
      }
    }
    const width = Math.min(3, Math.max(1.5, 1.5 * z));
    ctx.lineWidth = (width + 2) / z;
    ctx.strokeStyle = "#12342fe6";
    ctx.stroke();
    ctx.lineWidth = width / z;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
  ctx.save();
  ctx.setTransform(z, 0, 0, z, tx, ty);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const i of values.keys()) {
    if (sources.has(i)) continue;
    const [x, y] = projectTile(i % w, Math.floor(i / w));
    ctx.moveTo(x, y);
    ctx.lineTo(x + HALF_W, y + HALF_H);
    ctx.lineTo(x, y + 2 * HALF_H);
    ctx.lineTo(x - HALF_W, y + HALF_H);
    ctx.closePath();
  }
  ctx.fillStyle = "rgba(50,222,180,.23)";
  ctx.fill();
  // At building scale let players count the steps even when the edge
  // is outside the viewport. At survey scale leave the patch continuous.
  if (z >= 1) {
    ctx.lineWidth = 1 / z;
    ctx.strokeStyle = "rgba(207,255,226,.18)";
    ctx.stroke();
  }
  outline(values, "#74f1ce");
  outline(sources, "#ffdb79");
  ctx.restore();
}
