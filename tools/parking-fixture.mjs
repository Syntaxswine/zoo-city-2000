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
  if (road.parking?.strip) {
    const p=road.parking;
    assert.equal(w.civic[p.anchor],CIVIC.PARKING_STRIP);
    if (w.road[tile]) {
      assert.ok(Math.abs(tile%w.w-p.gate%w.w)+Math.abs(Math.floor(tile/w.w)-Math.floor(p.gate/w.w))<=1);
      return true;
    }
    assert.ok([0,1,2].some(k=>tile===p.anchor+k*(p.width===3 ? 1:w.w)));
    return false;
  }
  assert.equal(tile,road.parking?.anchor);
  assert.equal(road.i,road.parking.gate);
  assert.equal(w.civic[tile],CIVIC.PARKING_SPOT);
  return false;
}

// Real arrival spaces for the driving fixtures, aligned on a street.
export function visitorStrip(w,a,vertical=false) {
  for (let k=0;k<3;k++){
    const i=a+k*(vertical?w.w:1);
    assert.ok(!w.civic[i] && !w.road[i] && !w.zone[i] && !w.rail[i],"Clear space for strip at "+i);
    w.terrain[i]=TERRAIN.GRASS;
    w.civic[i]=k ? CIVIC.PART:CIVIC.PARKING_STRIP;
    if (k) w.civicSize[i]=128 | (vertical ? k<<2 : k);
  }
  w.civicSize[a]=vertical ? 1:3;
}
export function drivers(w) {
  for (const [k,c] of w.citizens.entries()){
    c.id??=k+1; c.species??="fox"; c.born??=-360;
  }
}
