// Paint in world coordinates so the same coverage survives camera turns.
import { CIVIC_OF_KIND, TERRAIN } from "./sim/world.js";
import { responseMap } from "./sim/response-routes.js";
import { HALF_H } from "./iso/iso.js";

// Merge overlapping stations once. Their reach should never get darker
// just because two vehicles can use the same street.
const networks = new WeakMap();
function existing(w, mode) {
  const sites = w.responseSites;
  if (!sites?.length) return null;
  const old = networks.get(w);
  if (old?.mode === mode && old.sites === sites && old.revision === w._roadRevision &&
      old.tick === w.tick && old.network === w.infrastructure) return old;
  const roads = new Set(), lots = new Set();
  for (const site of sites) {
    if (w.civic[site] !== CIVIC_OF_KIND[mode]) continue;
    const map = responseMap(w, site);
    for (const i of map.roads.keys()) roads.add(i);
    for (const i of map.lots.keys()) lots.add(i);
  }
  const result = { mode, sites, roads, lots, revision: w._roadRevision, tick: w.tick, network: w.infrastructure };
  networks.set(w, result);
  return result;
}

// Join neighbouring tiles into strips. A long block then takes a single
// fill instead of hundreds, and panning can skip offscreen strips.
const bands = new WeakMap();
function strips(w, tiles, land) {
  if (bands.has(tiles)) return bands.get(tiles);
  const rows = [];
  const has = i => tiles.has(i) && (!land || w.terrain[i] !== TERRAIN.WATER);
  for (const i of tiles.keys()) {
    const x = i % w.w;
    if (!has(i) || (x && has(i - 1))) continue;
    let length = 1;
    while (x + length < w.w && has(i + length)) length++;
    rows.push([x, Math.floor(i / w.w), length]);
  }
  bands.set(tiles, rows);
  return rows;
}

export function drawResponse(ctx, world, scope, mode, base, projectTile) {
  const network = mode && existing(world, mode);
  if (!network && !scope) return;
  const { z, tx, ty } = base;
  // The two map axes meet at a diamond's centre. Move half a step back
  // on each to find its original northwest corner after any rotation.
  const [x0, y0] = projectTile(0, 0);
  const [x1, y1] = projectTile(1, 0), [x2, y2] = projectTile(0, 1);
  const ax = x1 - x0, ay = y1 - y0, bx = x2 - x0, by = y2 - y0;
  const ox = x0 - (ax + bx) / 2, oy = y0 + HALF_H - (ay + by) / 2;
  const left = -tx / z - Math.abs(bx), right = (ctx.canvas.width - tx) / z + Math.abs(bx);
  const top = -ty / z - Math.abs(by), bottom = (ctx.canvas.height - ty) / z + Math.abs(by);
  ctx.save();
  ctx.setTransform(z, 0, 0, z, tx, ty);
  ctx.lineJoin = ctx.lineCap = "round";
  function fill(tiles, land, colour) {
    ctx.fillStyle = colour;
    for (const [u, v, length] of strips(world, tiles, land)) {
      const x = ox + u * ax + v * bx, y = oy + u * ay + v * by;
      const a = x + ax * length, b = y + ay * length;
      if (Math.max(x, a) < left || Math.min(x, a) > right ||
          Math.max(y, b) < top || Math.min(y, b) > bottom) continue;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(a, b);
      ctx.lineTo(a + bx, b + by);
      ctx.lineTo(x + bx, y + by);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (network) {
    fill(network.lots, true, "rgba(62,175,163,.20)");
    fill(network.roads, false, "rgba(25,134,125,.43)");
  }
  if (scope) {
    fill(scope.lots, true, "rgba(124,225,203,.36)");
    fill(scope.roads, false, scope.proposed ? "rgba(64,209,188,.78)" : "rgba(25,162,148,.79)");
    const edge = scope.prevention;
    const line = Math.max(1, Math.min(2.4, z * 1.3)) / z;
    function rim(x, y, dx, dy) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
      ctx.lineWidth = line + 1.6 / z;
      ctx.strokeStyle = "rgba(23,54,47,.85)";
      ctx.stroke();
      ctx.lineWidth = line;
      ctx.strokeStyle = "#f8e6bd";
      ctx.stroke();
    }
    for (const i of edge) {
      const u = i % world.w, v = Math.floor(i / world.w);
      const x = ox + ax * u + bx * v, y = oy + ay * u + by * v;
      if (!edge.has(i - world.w)) rim(x, y, ax, ay);
      if (!edge.has(i + world.w)) rim(x + bx, y + by, ax, ay);
      if (!u || !edge.has(i - 1)) rim(x, y, bx, by);
      if (u === world.w - 1 || !edge.has(i + 1)) rim(x + ax, y + ay, bx, by);
    }
    if (scope.path?.length) drawRoute(ctx, scope.path, world.w, z, projectTile);
  }
  ctx.restore();
}

function drawRoute(ctx, path, width, z, projectTile) {
  const weight = Math.max(2, Math.min(6, 3 * z)) / z;
  ctx.beginPath();
  let x, y;
  for (let k = 0; k < path.length; k++) {
    const i = path[k];
    [x, y] = projectTile(i % width, Math.floor(i / width));
    y += HALF_H;
    if (k) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.strokeStyle = "#463622";
  ctx.lineWidth = weight + 2 / z;
  ctx.stroke();
  ctx.strokeStyle = "#ffc65b";
  ctx.lineWidth = weight;
  ctx.stroke();
  // A call right at the door has only a single tile in its route.
  const r = weight * 1.65;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  ctx.fillStyle = "#ffc65b";
  ctx.fill();
  ctx.lineWidth = 1.5 / z;
  ctx.strokeStyle = "#463622";
  ctx.stroke();
}
