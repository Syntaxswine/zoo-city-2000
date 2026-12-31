// A delivery district is measured on public streets. The curb gap is
// separate from the driving distance and never connects two road graphs.
import { CIVIC, N4, ZONE, anchorOf, civicAnchorOf, civicTiles, inBounds, siteTiles } from "./world.js";
import { KNOBS } from "./rules.js";
import { doorSearch, walkDoorsOf, served } from "./fields.js";
import { crossable, computeOcclusion, isBarrier } from "./reach.js";
import { driveable } from "./refuse.js";
import { freightDrive } from "./rail-fleet.js";

const cities=new WeakMap();
const owner=(w,i)=>w.civic[i] ? civicAnchorOf(w,i) : anchorOf(w,i);
const usable=(w,i,walking)=>driveable(w,i) || (walking && w.footpath[i] && !w.flooded[i] && !w.rubble[i] && !w.burning[i]);

// Per-city scratch and bounded snapshots. A delivery can be requested
// during a tick, before and after a hazard or commuter recalculation.
function context(w) {
  const n=w.w*w.h;
  let c=cities.get(w);
  if (!c || c.width!==w.w || c.seen.length!==n) {
    c={width:w.w,seen:new Uint8Array(n),cost:new Float64Array(n),nearest:new Int32Array(n),
      caches:new Map(),size:0};
    cities.set(w,c);
  }
  if (c.revision!==w._roadRevision || c.reach!==KNOBS.ROAD_REACH) {
    c.caches.clear();
    c.size=0;
    c.revision=w._roadRevision;
    c.reach=KNOBS.ROAD_REACH;
  }
  return c;
}
function state(w,i) {
  const closed=!!(w.flooded[i] || w.rubble[i] || w.burning[i]);
  const tile=w.big[i]<<24 | w.civicSize[i]<<16 | w.civic[i]<<10 | w.zone[i]<<7 |
    w.rail[i]<<5 | w.wall[i]<<4 | w.road[i]<<2 | w.footpath[i]<<1 | +closed;
  return tile+w.traffic[i]*4294967296;
}
function current(w,entry) {
  const {tiles,values}=entry;
  for (let k=0;k<tiles.length;k++) if (state(w,tiles[k])!==values[k]) return false;
  return true;
}
function remember(w,c,key,map,watch) {
  if (c.caches.has(key)) {
    c.size-=c.caches.get(key).tiles.length;
    c.caches.delete(key);
  }
  // A 20-step walking district watches almost four times the area of
  // the old 10-step one. Keep the index and state arrays under 5 MiB.
  const tiles=Uint16Array.from(watch), values=Float64Array.from(tiles,i=>state(w,i));
  c.size+=tiles.length;
  while (c.caches.size && (c.caches.size>=512 || c.size>480000)) {
    const oldest=c.caches.keys().next().value;
    c.size-=c.caches.get(oldest).tiles.length;
    c.caches.delete(oldest);
  }
  c.caches.set(key,{tiles,values,map});
  return map;
}

// Breadth first by road steps. On equally short routes, prefer the one
// with fewer commuters. All parents of a layer settle before it expands.
function search(w,start,limit,cost,watch,allowed,end,walking=false) {
  const roads=new Map(), prev=new Map();
  for (const i of start) { roads.set(i,0); prev.set(i,i); cost[i]=w.traffic[i]; }
  for (const [i,d] of roads) {
    if (i===end || d>=limit) break;
    const x=i%w.w, y=Math.floor(i/w.w);
    for (const [dx,dy] of N4) {
      if (!inBounds(w,x+dx,y+dy)) continue;
      const j=i+dx+dy*w.w;
      watch?.add(j);
      if ((allowed && !allowed.has(j)) || !usable(w,j,walking) || !crossable(w,i,j)) continue;
      const prior=roads.get(j), price=cost[i]+w.traffic[j];
      if (prior!==undefined && (prior<d+1 || price>=cost[j])) continue;
      roads.set(j,d+1);
      prev.set(j,i);
      cost[j]=price;
    }
  }
  return {roads,prev};
}
function trace(prev,i) {
  if (!prev.has(i)) return null;
  const path=[i];
  while (prev.get(i)!==i) { i=prev.get(i); path.push(i); }
  return path.reverse();
}
function join(w,map,a,b,cost) {
  if (a===b) return [a];
  const {prev}=search(w,[a],Infinity,cost,null,map.roads,b);
  return trace(prev,b);
}
function streetView(w,c) {
  if (!w.wallsDirty) return w;
  const view=Object.create(w);
  view.occl=c.occl ??= new Uint8Array(w.w*w.h);
  computeOcclusion(view);
  return view;
}

/** A registered farm, workshop or hub uses its full real footprint.
 * A proposed delivery station or warehouse supplies side=3 or 9. */
export function goodsMap(w,site,range,side=0) {
  const valid=Number.isInteger(site) && site>=0 && site<w.w*w.h;
  if (valid && !side) site=owner(w,site);
  const type=w.civic[site];
  range??=side===9 || type===CIVIC.WAREHOUSE ? KNOBS.WAREHOUSE_RANGE :
    side===3 || type===CIVIC.DELIVERY ? KNOBS.DELIVERY_RANGE : KNOBS.WALK_GOODS;
  const map={site,range,roads:new Map(),prev:new Map(),lots:new Map(),curb:new Map(),doors:[],gates:new Map()};
  if (!valid || site<0 || (side && !inBounds(w,site%w.w+side-1,Math.floor(site/w.w)+side-1))) return map;
  const c=context(w), key=site+":"+range+":"+side, old=c.caches.get(key);
  if (old && current(w,old)) return old.map;
  const view=streetView(w,c);
  const source=side ? Object.assign(Object.create(view),{
    civic:{[site]:side===9 ? CIVIC.WAREHOUSE : CIVIC.DELIVERY}, civicSize:{[site]:side}
  }) : view;
  const watch=new Set(), reach=KNOBS.ROAD_REACH;
  const tiles=siteTiles(source,site), first=tiles[0], last=tiles.at(-1);
  for (let y=Math.max(0,Math.floor(first/w.w)-reach);y<=Math.min(w.h-1,Math.floor(last/w.w)+reach);y++)
    for (let x=Math.max(0,first%w.w-reach);x<=Math.min(w.w-1,last%w.w+reach);x++) watch.add(y*w.w+x);
  // Hubs have vehicle bays, so even after an edit they must open directly
  // onto a street. Producers and shops can carry boxes to a nearby curb.
  const hub=side || type===CIVIC.DELIVERY || type===CIVIC.WAREHOUSE;
  const walking=!hub && w._hasFootpaths;
  const doors=walking ? walkDoorsOf(source,site,c.seen) : doorSearch(source,site,c.seen,{reach:hub ? 1 : reach}).doors;
  map.doors=doors.filter(i=>usable(w,i,walking));
  if (!map.doors.length) return remember(w,c,key,map,watch);
  Object.assign(map,search(view,map.doors,range,c.cost,watch,null,null,walking));
  const {roads,lots,curb,gates}=map;
  // A station can touch two separate street grids. Group the reachable
  // tiles once to avoid searching for an impossible journey between
  // every supplier and shop on opposite sides of such a station.
  if (hub && map.doors.length>1) {
    const groups=new Map();
    for (const start of map.doors) {
      if (groups.has(start)) continue;
      const queue=[start];
      groups.set(start,start);
      for (const i of queue) for (const [dx,dy] of N4) {
        const j=i+dx+dy*w.w;
        if (groups.has(j) || !roads.has(j) || !inBounds(w,i%w.w+dx,Math.floor(i/w.w)+dy) ||
            !crossable(view,i,j)) continue;
        groups.set(j,start);
        queue.push(j);
      }
    }
    map.groups=groups;
  }
  // The nearest accessible frontage of a merged building represents
  // its whole address. Ties favour less driving and then lighter traffic.
  const queue=[...roads.keys()].sort((i,j)=>roads.get(i)-roads.get(j) || c.cost[i]-c.cost[j] || i-j);
  const yards=new Set();
  c.seen.fill(0);
  for (const i of queue) c.nearest[i]=i;
  for (let head=0,gap=1;gap<=reach && head<queue.length;gap++) {
    const end=queue.length;
    for (;head<end;head++) {
      const i=queue[head], x=i%w.w, y=Math.floor(i/w.w);
      for (const [dx,dy] of N4) {
        if (!inBounds(w,x+dx,y+dy)) continue;
        const j=i+dx+dy*w.w;
        watch.add(j);
        if (w.road[j] || (walking && w.footpath[j]) || c.seen[j] || isBarrier(view,j) || !crossable(view,i,j)) continue;
        c.seen[j]=1;
        c.nearest[j]=c.nearest[i];
        queue.push(j);
        if (!w.zone[j] && !w.civic[j]) continue;
        const a=owner(w,j);
        if (a===site || a<0 || lots.has(a)) continue;
        watch.add(a);
        if (gap>1 && (w.civic[a]===CIVIC.DELIVERY || w.civic[a]===CIVIC.WAREHOUSE)) continue;
        if (w.civic[a]===CIVIC.FREIGHT_YARD) { yards.add(a); continue; }
        const road=c.nearest[j];
        // Porters may leave a road-served producer on foot. A dirt path
        // alone cannot turn an isolated factory or farm into a supplier.
        if (walking && w.footpath[road] && (w.zone[a]===ZONE.I || w.civic[a]===CIVIC.FARM) && !served(w,a)) continue;
        lots.set(a,roads.get(road));
        curb.set(a,road);
      }
    }
  }
  for (const a of yards) {
    const g=freightDrive(w,a);
    for (const j of civicTiles(w,a)) watch.add(j);
    if (g.entry>=0) watch.add(g.entry);
    if (g.exit>=0) watch.add(g.exit);
    if (!g.open || !roads.has(g.entry) || !roads.has(g.exit)) continue;
    // Never connect two otherwise disconnected public networks through
    // a yard. Its one-way lane is for making this delivery only.
    if (!join(view,map,g.entry,g.exit,c.cost)) continue;
    gates.set(a,g);
    curb.set(a,g.entry);
    lots.set(a,roads.get(g.entry));
  }
  return remember(w,c,key,map,watch);
}

export function goodsPath(map,tile) {
  if (!map) return null;
  const i=map.roads.has(tile) ? tile : tile===map.site ? map.doors[0] : map.curb.get(tile);
  return trace(map.prev,i);
}

// The two service paths can start at different hub doors, potentially
// on disconnected streets. Require a continuous public middle leg and
// return to exactly the original door. Pickup and drop are path indices.
export function goodsTrip(w,map,source,target) {
  if (!map || source===target) return null;
  const fromHub=source===map.site, toHub=target===map.site;
  const outward=goodsPath(map,fromHub ? target : source);
  if (!outward) return null;
  const c=context(w), view=streetView(w,c);
  if (outward.some((i,k)=>!driveable(w,i) || (k && !crossable(view,outward[k-1],i)))) return null;
  const path=outward, pickup=fromHub ? 0 : path.length-1;
  if (!fromHub && !toHub) {
    const dest=map.roads.has(target) ? target : map.curb.get(target);
    if (dest===undefined || (map.groups && map.groups.get(path.at(-1))!==map.groups.get(dest))) return null;
    const middle=join(view,map,path.at(-1),dest,c.cost);
    if (!middle) return null;
    path.push(...middle.slice(1));
  }
  let drop=path.length-1;
  const g=map.gates.get(target);
  if (g) {
    const live=freightDrive(w,target);
    if (!live?.open || live.entry!==g.entry || live.exit!==g.exit) return null;
    drop+=1+(g.lane.length>>1);
    path.push(...g.lane,g.exit);
  }
  const home=g || (!fromHub && !toHub) ? join(view,map,path.at(-1),path[0],c.cost) : path.slice().reverse();
  if (!home) return null;
  path.push(...home.slice(1));
  return {path,pickup,drop:toHub ? path.length-1 : drop};
}
