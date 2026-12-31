// Emergency vehicles start on the same nearest doors as other street
// traffic. Walking distance to a frontage never extends the road graph.
import { CIVIC, CIVIC_SIDE, N4, civicAnchorOf, civicSideOf, inBounds, isStation, siteTiles } from "./world.js";
import { KNOBS } from "./rules.js";
import { doorSearch } from "./fields.js";
import { crossable, isBarrier, computeOcclusion } from "./reach.js";
import { driveable } from "./refuse.js";

export const RESPONSE_RANGE = KNOBS.RESPONSE_RANGE;

// Entries live outside saves, including all preview scratch. Bound the
// cache even when an inspector or construction cursor tours a large map.
const cities = new WeakMap();
const MAX_MAPS = 32;
function empty() {
  return {doors:[], roads:new Map(), lots:new Map(), curb:new Map(), prev:new Map()};
}

// Road edits have a revision. Fires, floods and lot mergers can also
// change during the same tick. Check exactly the local inputs previously
// used, including blocked exits so that a reopened road is discovered.
function state(w,i) {
  return w.big[i]<<24 | w.civicSize[i]<<16 | w.civic[i]<<10 |
    w.rail[i]<<6 | w.wall[i]<<5 | w.road[i]<<1 | +driveable(w,i);
}
function current(w,entry) {
  if (entry.reach!==KNOBS.ROAD_REACH || entry.revision!==w._roadRevision) return false;
  const {tiles,values} = entry;
  for (let k=0;k<tiles.length;k++) if (state(w,tiles[k])!==values[k]) return false;
  return true;
}

/** Distances are road edges, zero at every station door. For an empty
 * site, the anchor is the top-left tile of a prospective 3x3 station.
 * The returned maps are shared read-only snapshots. */
export function responseMap(world,stationAnchor) {
  const {w,h} = world;
  if (!Number.isInteger(stationAnchor) || stationAnchor<0 || stationAnchor>=w*h) return empty();
  const owner = civicAnchorOf(world,stationAnchor);
  const placed = owner>=0 && isStation(world.civic[owner]);
  const a = placed ? owner : stationAnchor, side = placed ? civicSideOf(world,a) : CIVIC_SIDE.fire;
  const x = a%w, y = Math.floor(a/w);
  if (!inBounds(world,x+side-1,y+side-1)) return empty();
  let city = cities.get(world);
  if (!city || city.width!==w || city.seen.length!==w*h) {
    city = {width:w,seen:new Uint8Array(w*h),maps:new Map()};
    cities.set(world,city);
  }
  const hit = city.maps.get(a);
  if (hit && current(world,hit)) return hit.map;

  const map = empty(), {roads,prev,curb,lots} = map;
  const reach = KNOBS.ROAD_REACH, watched = new Set();
  // The shared door search may see any cell within reach of the station.
  for (let j=Math.max(0,y-reach);j<Math.min(h,y+side+reach);j++)
    for (let i=Math.max(0,x-reach);i<Math.min(w,x+side+reach);i++) watched.add(j*w+i);

  let view = world;
  if (world.wallsDirty) {
    view = Object.create(world);
    view.occl = city.occl ??= new Uint8Array(w*h);
    computeOcclusion(view);
  }
  const station = placed ? view : Object.assign(Object.create(view),{
    civic:{[a]:CIVIC.FIRE}, civicSize:{[a]:side}
  });
  map.doors = doorSearch(station,a,city.seen).doors.filter(i=>driveable(view,i));
  for (const i of map.doors) { roads.set(i,0); prev.set(i,i); }

  // Map iteration visits newly inserted roads in breadth-first order.
  // The sorted doors and fixed cardinal order make equal paths stable.
  for (const [i,d] of roads) {
    if (d>=RESPONSE_RANGE) continue;
    const tx = i%w, ty = Math.floor(i/w);
    for (const [dx,dy] of N4) {
      if (!inBounds(view,tx+dx,ty+dy)) continue;
      const j = i+dx+dy*w;
      watched.add(j);
      if (roads.has(j) || !driveable(view,j) || !crossable(view,i,j)) continue;
      roads.set(j,d+1);
      prev.set(j,i);
    }
  }

  // One simultaneous search for all frontages. Prefer the closest
  // reachable kerb, then the shortest drive, then the lower tile number.
  // An unserved or closed road never becomes a shortcut to another street.
  const queue = [...roads.keys()].sort((a,b)=>roads.get(a)-roads.get(b) || a-b);
  const nearest = new Map();
  for (let head=0,gap=1;gap<=reach && head<queue.length;gap++) {
    const end = queue.length;
    for (;head<end;head++) {
      const i = queue[head], tx = i%w, ty = Math.floor(i/w);
      for (const [dx,dy] of N4) {
        if (!inBounds(view,tx+dx,ty+dy)) continue;
        const j = i+dx+dy*w;
        watched.add(j);
        if (view.road[j] || nearest.has(j) || isBarrier(view,j) || !crossable(view,i,j)) continue;
        nearest.set(j,nearest.get(i) ?? i);
        queue.push(j);
      }
    }
  }

  // Expand a whole site only after the flood finishes. Its best frontage
  // serves every part of the building but never relays coverage beyond it.
  const campus = siteTiles(station,a);
  for (const [i,road] of nearest) {
    if (lots.has(i)) continue;
    const target = campus.includes(i) ? campus : siteTiles(view,i);
    for (const j of target) {
      watched.add(j);
      if (view.road[j]) continue;
      lots.set(j,roads.get(road));
      curb.set(j,road);
    }
  }
  const tiles = Int32Array.from(watched), values = tiles.map(i=>state(world,i));
  if (city.maps.size>=MAX_MAPS && !hit) city.maps.delete(city.maps.keys().next().value);
  city.maps.set(a,{map,reach,revision:world._roadRevision,tiles,values});
  return map;
}

/** Inclusive route from the responding door to a street or a lot's kerb.
 * A one-tile route is a call at the station door itself. */
export function responsePath(map,tile) {
  if (!map) return null;
  let i = map.roads.has(tile) ? tile : map.curb.get(tile);
  if (i===undefined) return null;
  const path = [i];
  while (map.prev.get(i)!==i) {
    i = map.prev.get(i);
    path.push(i);
  }
  return path.reverse();
}
