// A round starts and ends at the same garage. A short group of curbside
// stops from the real service register makes each trip legible at 4×.
// Later trips continue through the register rather than repeating stop 1.
import { truckPath } from "./sim/refuse.js";

const PER_TRIP = 5;

export function collectionRound(world, depot, first = 0) {
  if (!depot?.connected) return null;
  const { gate, pickups, patrol, tip } = depot;
  const start = first % (pickups.length || 1);
  const stops = pickups.slice(start, start + PER_TRIP);
  const route = [{ i: gate }];
  const visit = (curb, action) => {
    const path = truckPath(world, route.at(-1).i, curb);
    if (!path.length) return false;
    for (let k = 1; k < path.length; k++) route.push({ i: path[k] });
    if (action) route.at(-1)[action] = true;
    return true;
  };

  // Keep a connected garage visible on a new street before residents
  // move in. A survey carries no sacks and earns no collection credit.
  if (!stops.length && !visit(patrol)) return null;
  for (const curb of stops) if (!visit(curb, "pickup")) return null;
  if (!visit(tip, "unload") || !visit(gate)) return null;
  if (route.length === 1 && !visit(patrol)) return null;
  if (route.length === 1) return null; // only a single shared curb
  if (route.at(-1).i !== gate && !visit(gate)) return null;
  const last = route.pop();
  // One cell may serve both a home and the yard. In that case the
  // pickup comes first and the same stop handles discharge.
  Object.assign(route[0], last);
  return { gate, tip, route, next: start + stops.length };
}

export function truckBody(car) {
  if (car.unloading && car.hold > .15) {
    if (car.hold > 1.38) return "tipper-full";
    if (car.hold > 1.1) return "tipper-lift";
    if (car.hold > .45) return "tipper-tip";
  }
  return car.loaded ? "tipper-full" : "tipper-empty";
}
