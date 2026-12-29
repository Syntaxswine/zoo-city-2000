import { mapBounds, pickTile } from "./iso.js";

export const ZOOM_LEVELS = Object.freeze([.25, .5, 1, 2, 3, 4]);

// Fit the actual canvas, including after a drawer moves or a phone rotates.
// Reserve headroom for roofs and an unobscured edge below the map legend.
function fitScale(bounds, width, height) {
  const available = Math.max(height * .76, height - 100);
  return Math.max(.001, Math.min(1, width * .95 / bounds.width, available / (bounds.height + 240)));
}

export function fitCamera(camera, world, width, height) {
  const bounds = mapBounds(world.w, world.h);
  camera.fit ??= { x: camera.x, y: camera.y, zoom: camera.zoom };
  camera.x = (bounds.minX + bounds.maxX) / 2;
  camera.y = bounds.height / 2;
  camera.zoom = fitScale(bounds, width, height);
  return true;
}

export function restoreCamera(camera) {
  if (!camera.fit) return false;
  Object.assign(camera, camera.fit);
  delete camera.fit;
  return true;
}

// Calculate from the current camera, not the last rendered view. Several
// wheel events may arrive before the next frame.
export function zoomCamera(camera, dir, width, height, sx, sy, world = null) {
  if (!dir || (camera.fit && dir < 0)) return false;
  const zoom = dir > 0 ? ZOOM_LEVELS.find(z => z > camera.zoom)
    : ZOOM_LEVELS.findLast(z => z < camera.zoom);
  // On a large monitor a Classic city can already fit at the next stop.
  if (dir < 0 && world && (!zoom || zoom <= fitScale(mapBounds(world.w, world.h), width, height)))
    return fitCamera(camera, world, width, height);
  if (zoom == null) return false;
  const dx = (sx ?? width / 2) - width / 2;
  const dy = (sy ?? height / 2) - height / 2;
  // The + button and a wheel over the margin have no destination.
  // Step toward the marked neighborhood instead of losing it offscreen.
  if (camera.fit && (sx == null || sy == null || (world && !pickTile(
    camera.x + dx / camera.zoom, camera.y + dy / camera.zoom, world.w, world.h)))) {
    restoreCamera(camera);
  } else {
    delete camera.fit;
    camera.x += dx * (1 / camera.zoom - 1 / zoom);
    camera.y += dy * (1 / camera.zoom - 1 / zoom);
  }
  camera.zoom = zoom;
  return true;
}
