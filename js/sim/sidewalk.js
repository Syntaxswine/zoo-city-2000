// A footpath's finish follows the ground. A temporary flood covers
// that finish, while an elevated span above permanent water has no slab.
import { SURFACE, TERRAIN } from "./world.js";
import { elevatedAnchor, rampMask } from "./elevated.js";

export function isPavedGround(w, i) {
  if (w.terrain[i]===TERRAIN.TREE) return w.surface[i]===SURFACE.CONCRETE;
  return w.terrain[i] === TERRAIN.GRASS && (w.surface[i] === SURFACE.CONCRETE ||
    !!w.elevated[i] || elevatedAnchor(w, i) >= 0);
}

// Shared by a path stroke and plaza selection. Pedestrians may approach
// station stairs, but a track descending to street level takes the ground.
export function canLayFootpath(w, i) {
  return Number.isInteger(i) && i >= 0 && i < w.w * w.h && w.terrain[i] !== TERRAIN.WATER &&
    !w.road[i] && !w.footpath[i] && !w.civic[i] && !w.rail[i] && !w.wall[i] &&
    !w.tier[i] && !w.burning[i] && !w.rubble[i] && !rampMask(w, i);
}

// A plaza fills only unused paving. Unlike an ordinary path stroke it
// skips tents and keeps even undeveloped plots intact. Return real tile
// indices for the usual footpath quote, construction, undo and replay.
export function plazaTiles(w, x0, y0, x1, y1) {
  const tiles = [];
  if (![x0, y0, x1, y1].every(Number.isInteger)) return tiles;
  const left = Math.max(0, Math.min(x0, x1)), right = Math.min(w.w - 1, Math.max(x0, x1));
  const top = Math.max(0, Math.min(y0, y1)), bottom = Math.min(w.h - 1, Math.max(y0, y1));
  const camps = new Set(w.campers.filter(c => c.kind !== "scout").map(c => c.tile));
  for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
    const i = y * w.w + x;
    // Rectangle fills go around tree wells. A deliberate path stroke
    // across one is still a paid clearance, like a path through woods.
    if (w.terrain[i]===TERRAIN.TREE || !isPavedGround(w, i) || w.zone[i] || w.big[i] || w.cam[i] || w.flooded[i] || camps.has(i)) continue;
    if (canLayFootpath(w, i)) tiles.push(i);
  }
  return tiles;
}
