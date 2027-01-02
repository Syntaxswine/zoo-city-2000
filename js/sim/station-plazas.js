// A contiguous paved footpath touching a station is one extended entrance.
// Keep cost separate from geometry: access can be free while the passenger
// still follows a real, orthogonal path around the buildings and garden beds.
import { CIVIC, N4, civicAnchorOf, civicTiles } from "./world.js";
import { groundStationAt } from "./ground-station.js";
import { platformTiles } from "./elevated.js";
import { isPavedGround } from "./sidewalk.js";

const cache = new WeakMap();
const empty = Object.freeze([]);
const byTile = (a,b) => a-b;

export function invalidateStationPlazas(w) { cache.delete(w); }

// Station keys are the physical rail stop, including the platform in a
// passenger hall. Returned lists are shared, so callers treat them as read-only.
export function stationPlazas(w) {
  const prev = cache.get(w);
  if (prev && prev.revision === w._roadRevision && prev.tick === w.tick) return prev;
  const n=w.w*w.h, parts=[null], stops=new Map();
  const component = new Uint32Array(n);
  function adjacent(i, visit) {
    const x=i%w.w, y=(i/w.w)|0;
    for (const [dx,dy] of N4) {
      const u=x+dx, v=y+dy;
      if (u>=0 && u<w.w && v>=0 && v<w.h) visit(u+v*w.w);
    }
  }
  function paved(i) {
    return w.footpath[i] && !w.burning[i] && !w.rubble[i] && !w.flooded[i] &&
      !w.wall[i] && isPavedGround(w,i);
  }
  // Discover only components that actually touch a station. The lists for a
  // shared plaza are stored once even if several stations border it.
  function identify(tile) {
    if (component[tile]) return component[tile];
    const id=parts.length, tiles=[tile];
    component[tile]=id;
    const add=j=>{ if (!component[j] && paved(j)) {component[j]=id; tiles.push(j);} };
    for (let k=0;k<tiles.length;k++) adjacent(tiles[k],add);
    parts.push({tiles:tiles.sort(byTile),stations:[]});
    return id;
  }
  if (w.footpath.includes(1)) for (let i=0;i<n;i++) {
    const raised=w.elevated[i]===2;
    if (!raised && w.rail[i]!==2) continue;
    const hall=w.civic[i] && w.civic[civicAnchorOf(w,i)]===CIVIC.PASSENGER_STATION;
    const footprint=raised ? platformTiles(w,i) : hall ? civicTiles(w,i) : groundStationAt(w,i)?.tiles ?? [i];
    const seeds=new Map(), ids=new Set();
    for (const door of footprint) {
      if (w.burning[door] || w.rubble[door] || w.flooded[door]) continue;
      if (paved(door)) seeds.set(door,door); // walking surface under a raised platform
      adjacent(door,j=>{if (!seeds.has(j) && paved(j)) seeds.set(j,door);});
    }
    if (!seeds.size) continue;
    for (const tile of seeds.keys()) ids.add(identify(tile));
    for (const id of ids) parts[id].stations.push(i);
    stops.set(i,{seeds,ids});
  }
  // Build a shortest-path tree only when actual movement needs it. A single
  // search from every entrance finds the nearest one for each plaza tile.
  function routes(station,tile) {
    const stop=stops.get(station);
    if (!stop?.ids.has(component[tile])) return null;
    if (!stop.routes) {
      const queue=[...stop.seeds.keys()].sort(byTile), routes=new Map();
      for (const i of queue) routes.set(i,{prev:-1,door:stop.seeds.get(i)});
      for (let k=0;k<queue.length;k++) {
        const i=queue[k], door=routes.get(i).door;
        adjacent(i,j=>{
          if (component[j] && !routes.has(j)) {routes.set(j,{prev:i,door}); queue.push(j);}
        });
      }
      stop.routes=routes;
    }
    return stop.routes;
  }
  const map={
    revision:w._roadRevision,tick:w.tick,
    tiles(station) {
      const stop=stops.get(station);
      if (!stop) return empty;
      return stop.tiles ??= stop.ids.size===1 ? parts[stop.ids.values().next().value].tiles :
        [...stop.ids].flatMap(id=>parts[id].tiles).sort(byTile);
    },
    stations(tile) { return parts[component[tile]]?.stations ?? empty; },
    entrance(station,tile) { return routes(station,tile)?.get(tile).door ?? -1; },
    path(station,tile) {
      const tree=routes(station,tile), path=[];
      if (tree) for (let j=tile;j>=0;j=tree.get(j).prev) path.push(j);
      return path.reverse();
    }
  };
  cache.set(w,map);
  return map;
}
