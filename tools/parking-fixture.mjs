// Traffic tests lay out their roads and homes directly, before the first
// frame. Give the private drivers an actual home space on the same street.
import assert from "node:assert/strict";
import { CIVIC, TERRAIN } from "../js/sim/world.js";

export function driveway(w,i) {
  assert.ok(!w.civic[i] && !w.road[i] && !w.zone[i] && !w.rail[i],"Clear space for a driveway");
  w.terrain[i]=TERRAIN.GRASS;
  w.civic[i]=CIVIC.PARKING_SPOT;
  w.civicSize[i]=1;
}

// Between the street and its reserved space the logical road address is
// the gate. A vehicle may leave that tile only to enter its own driveway.
export function onStreet(w,road,pose) {
  const tile=Math.round(pose.tx)+w.w*Math.round(pose.ty);
  if (tile===road.i) return true;
  assert.equal(tile,road.parking?.anchor);
  assert.equal(road.i,road.parking.gate);
  assert.equal(w.civic[tile],CIVIC.PARKING_SPOT);
  return false;
}
