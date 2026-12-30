import { HALF_H } from "./iso/iso.js";
import { beginCoverage, drawRoute } from "./coverage-paint.js";
import { goodsNetwork } from "./goods-scope.js";
import { roadTarget } from "./sim/outside.js";

export function drawGoods(ctx, world, scope, mode, base, projectTile) {
  if (!scope && !mode) return;
  const { fill } = beginCoverage(ctx, world, base, projectTile);
  if (mode) fill(goodsNetwork(world).roads, false, "rgba(19,138,130,.44)");
  if (scope?.roads) {
    fill(scope.roads, false, "rgba(64,209,188,.8)");
    fill(scope.suppliers, true, "rgba(250,136,80,.8)");
    fill(scope.shops, true, "rgba(106,174,255,.84)");
  }
  if (scope?.rail) drawRoute(ctx, scope.rail, world.w, base.z, projectTile);
  for (const run of scope?.runs || []) {
    const stop = run.stops?.find(s => s.target === scope.site && !s.done);
    drawRoute(ctx, run.path, world.w, base.z, projectTile, run.delivered ? undefined : stop?.drop ?? run.drop);
  }
  ctx.restore();
}

// Keep the destination visible after a bridge or track is removed so
// players can find the exact tile to rebuild, even in older cities.
export function outsideMarkers(w) {
  return [roadTarget(w), w.outside].map((i, k) => ({
    i, rail: !!k, missing: !(k ? w.rail[i] : w.road[i]),
  }));
}

// Matching enamel road and rail signs on the map, atlas and jump controls.
export function drawGate(ctx, { rail, missing }, x, y, radius) {
  const paint = rail ? "#8a3e36" : "#106159";
  const paper = "#ffefbc";
  ctx.save();
  ctx.setTransform(radius / 12, 0, 0, radius / 12, x, y);
  ctx.beginPath();
  ctx.moveTo(-12,-8); ctx.lineTo(-7,-12); ctx.lineTo(7,-12); ctx.lineTo(12,-8);
  ctx.lineTo(12,7); ctx.lineTo(0,12); ctx.lineTo(-12,7); ctx.closePath();
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#223630"; ctx.lineWidth = 5; ctx.stroke();
  ctx.strokeStyle = paper; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = missing ? paper : paint; ctx.fill();
  ctx.strokeStyle = missing ? paint : paper;
  ctx.lineWidth = 2;
  function stroke(x, y, a, b) {
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(a,b); ctx.stroke();
  }
  if (rail) {
    for (const dx of [-4,4]) stroke(dx,-8,dx,7);
    for (const dy of [-6,-1,4]) stroke(-7,dy,7,dy);
  } else {
    for (const dx of [-3,3]) stroke(dx,-8,dx*2.5,6);
    stroke(0,-6,0,-2); stroke(0,1,0,6);
  }
  ctx.restore();
}

export function drawOutside(ctx, world, base, projectTile) {
  const { z, tx, ty } = base;
  const radius = Math.max(8, Math.min(15, 10 + 1.5 * z));
  for (const mark of outsideMarkers(world)) {
    if (!(mark.i >= 0)) continue;
    const u = mark.i % world.w, v = Math.floor(mark.i / world.w);
    const [x, y] = projectTile(u, v);
    const cx = tx + z*x, cy = ty + z*(y + HALF_H);
    const { width, height } = ctx.canvas;
    if (cx < -32 || cx > width+32 || cy < -32 || cy > height+32) continue;
    // Offset outwards, leaving the road end clear for precision placement.
    const [ix, iy] = projectTile(u === 0 ? 1 : u === world.w-1 ? u-1 : u,
      v === 0 ? 1 : v === world.h-1 ? v-1 : v);
    const distance = radius + Math.min(48, 15*z);
    const pad = radius+4;
    const xx = Math.max(pad, Math.min(width-pad, cx + Math.sign(x-ix)*distance));
    const yy = Math.max(pad, Math.min(height-pad, cy + Math.sign(y-iy)*distance));
    ctx.save();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(xx,yy);
    ctx.lineCap = "round";
    ctx.strokeStyle = "#223630"; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = "#ffefbc"; ctx.lineWidth = 2; ctx.stroke();
    drawGate(ctx, mark, xx, yy, radius);
    ctx.restore();
  }
}
