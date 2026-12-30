import { TERRAIN } from "./sim/world.js";
import { HALF_H } from "./iso/iso.js";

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

// The caller restores the drawing context after the last coverage pass.
export function beginCoverage(ctx, world, base, projectTile) {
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
  return { fill, ax, ay, bx, by, ox, oy };
}

export function drawRoute(ctx, path, width, z, projectTile, destination = path.length - 1) {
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
  // Delivery vehicles loop back to the depot. Show the drop-off, while
  // a one-way dispatch has its destination on the last tile.
  if (destination !== path.length - 1) {
    const i = path[destination];
    [x, y] = projectTile(i % width, Math.floor(i / width));
    y += HALF_H;
  }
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
