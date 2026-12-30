// A counter displays stored units. A cage displays named residents. Either
// can be empty while the other is full and neither needs a new save field.
import { marketForeground } from "./art/market.js";
import { buildingView } from "./art/building-view.js";
import { viewVector } from "./iso/rotation.js";
import { Z_BUILDING } from "./iso/painter.js";
import { civicSideOf } from "./sim/world.js";
import { hallCapacity } from "./sim/meat.js";

export function counterLevel(world, hall) {
  const capacity = hallCapacity(world, hall);
  return capacity ? Math.min(4, Math.ceil(4 * world.meat[hall] / capacity)) : 0;
}

// The market is a single lot to its neighbours. Within it the front bars
// pass over the figures, with the nearest animals drawn last in every view.
export function appendMarkets(items, world, art, halls, range, turns, people, drawPerson) {
  if (!halls.length) return;
  const residents = new Map();
  for (const w of people) if (w.penSide) {
    const hall = w.heldAt0;
    if (!residents.has(hall)) residents.set(hall, []);
    residents.get(hall).push(w);
  }
  for (const hall of halls) {
    const tx = hall % world.w, ty = Math.floor(hall / world.w);
    const side = civicSideOf(world, hall) === 9 ? 9 : 3;
    if (tx + side <= range.x0 || ty + side <= range.y0 || tx > range.x1 || ty > range.y1) continue;
    const stage = world.tier[hall], level = counterLevel(world, hall);
    const sprite = buildingView(art.market(side, stage, level), turns);
    items.push({ sprite, tx, ty, kind:"building" });
    const pen = residents.get(hall);
    if (!pen) continue;
    for (const w of pen) {
      const [x,y] = viewVector(w.tx - tx - side/2, w.ty - ty - side/2, turns);
      items.push({ ...drawPerson(w), keyAt:[tx,ty], footprint:[side,side],
        z:Z_BUILDING + 1 + side + x + y });
    }
    const front = marketForeground(side, stage, level, turns);
    if (front) items.push({sprite:front, tx, ty, kind:"building", alpha:1, z:Z_BUILDING + 2 + 2*side});
  }
}
