// Only the view turns. Saves, paths, lot indices and tool operations
// stay in the original world grid. Positive quarter turns are clockwise.
import { toScreen, toWorld } from "./iso.js";

export function viewVector(dx, dy, turns) {
  switch (turns & 3) {
    case 1: return [-dy, dx];
    case 2: return [-dx, -dy];
    case 3: return [dy, -dx];
    default: return [dx, dy];
  }
}

// The painter indexes a tile by its centre and a rectangular lot by its
// north corner tile. Use side=0 for continuous grid vertices.
export function viewTile(world, x, y, turns, side = 1, height = side) {
  switch (turns & 3) {
    case 1: return [world.h - height - y, x];
    case 2: return [world.w - side - x, world.h - height - y];
    case 3: return [y, world.w - side - x];
    default: return [x, y];
  }
}

export function worldTile(world, x, y, turns, side = 1) {
  switch (turns & 3) {
    case 1: return [y, world.h - side - x];
    case 2: return [world.w - side - x, world.h - side - y];
    case 3: return [world.w - side - y, x];
    default: return [x, y];
  }
}

// N, E, S, W occupy the low four bits in that order.
export function viewMask(mask, turns) {
  const n = turns & 3;
  return ((mask << n) | (mask >> (4 - n))) & 15;
}

const FACINGS = ["se", "sw", "nw", "ne"];
export function viewFacing(facing, turns) {
  const i = FACINGS.indexOf(facing);
  return i < 0 ? facing : FACINGS[(i + turns) & 3];
}

// Carry both the current centre and the return point from Fit through
// a rotation or expansion, including fractional points between tiles.
export function orientCamera(camera, world, turns, nextWorld = world) {
  const from = camera.turns || 0;
  const to = turns & 3;
  function move(point) {
    const [u, v] = toWorld(point.x, point.y);
    const [x, y] = worldTile(world, u, v, from, 0);
    [point.x, point.y] = toScreen(...viewTile(nextWorld, x, y, to, 0));
  }
  move(camera);
  if (camera.fit) move(camera.fit);
  camera.turns = to;
}
