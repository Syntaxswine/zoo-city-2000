// Paint in world coordinates so the same coverage survives camera turns.
import { CIVIC_OF_KIND } from "./sim/world.js";
import { responseMap } from "./sim/response-routes.js";
import { beginCoverage, drawRoute } from "./coverage-paint.js";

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

export function drawResponse(ctx, world, scope, mode, base, projectTile) {
  const network = mode && existing(world, mode);
  if (!network && !scope) return;
  const { z } = base;
  const { fill, ax, ay, bx, by, ox, oy } = beginCoverage(ctx, world, base, projectTile);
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
