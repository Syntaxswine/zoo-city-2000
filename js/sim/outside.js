// The outside connection is an actual edge of the rail graph. Initial
// placement uses a coordinate hash, leaving both simulation streams alone.
import { CIVIC, CLASSIC_SIDE, ROAD, TERRAIN, civicAnchorOf, civicTiles, setTerrain } from "./world.js";
import { hash01 } from "./rng.js";
import { railNetwork } from "./rail-fleet.js";
import { AXIS_EW, AXIS_NS, tunnelMask } from "./reach.js";

const LEAD = 6;
function inward(w,i) {
  if (!Number.isInteger(i) || i<0 || i>=w.w*w.h) return 0;
  const x=i%w.w, y=Math.floor(i/w.w);
  return x===0 ? 1 : x===w.w-1 ? -1 : y===0 ? w.w : y===w.h-1 ? -w.w : 0;
}
function project(old,w,i) {
  const x=i%old.w, y=Math.floor(i/old.w);
  // A corner rail still touches the boundary if either edge stays put.
  if (x===0 || y===0) return y*w.w+x;
  return (x===old.w-1 ? w.w-1 : x) + (y===old.h-1 ? w.h-1 : y)*w.w;
}

// The starter T is five steps inland. Expanded towns retain the original
// camera start, even when the east or south exit has moved outwards.
export function roadTarget(w) {
  if (!w.start) return -1;
  const {tx:x,ty:y}=w.start;
  if (x===LEAD-1) return y*w.w;
  if (y===LEAD-1) return x;
  if (x===w.w-LEAD) return (y+1)*w.w-1;
  if (y===w.h-LEAD) return (w.h-1)*w.w+x;
  if (w.w>CLASSIC_SIDE && x===CLASSIC_SIDE-LEAD) return (y+1)*w.w-1;
  if (w.h>CLASSIC_SIDE && y===CLASSIC_SIDE-LEAD) return (w.h-1)*w.w+x;
  return -1;
}

export function roadExit(w) {
  const i=roadTarget(w);
  return w.road[i] ? i : -1;
}

export function outsideLinks(w) {
  const road=roadExit(w);
  return {roads:road<0 ? [] : [road], rails:inward(w,w.outside) ? [w.outside] : []};
}

function* perimeter(w) {
  for (let x=0;x<w.w;x++) { yield x; yield (w.h-1)*w.w+x; }
  for (let y=1;y<w.h-1;y++) { yield y*w.w; yield (y+1)*w.w-1; }
}

// Every candidate has a dry, straight approach. Prefer a clear stretch
// of grass and leave generous room for the starter neighbourhood.
function candidate(w,length,old=null,preferred=-1) {
  let best=-1, score=Infinity;
  outer: for (const i of perimeter(w)) {
    const x=i%w.w, y=Math.floor(i/w.w), step=inward(w,i);
    if ((x<4 || x>=w.w-4) && (y<4 || y>=w.h-4)) continue;
    if (Math.abs(step)===1 ? w.w<length : w.h<length) continue;
    let trees=0;
    for (let k=0;k<length;k++) {
      const j=i+k*step, tx=j%w.w, ty=Math.floor(j/w.w);
      if (old && tx<old.w && ty<old.h) continue outer;
      if (w.start && Math.max(Math.abs(tx-w.start.tx),Math.abs(ty-w.start.ty))<12) continue outer;
      if (w.terrain[j]===TERRAIN.WATER || w.road[j] || w.footpath[j] || w.rail[j] || w.civic[j] ||
          w.zone[j] || w.wall[j] || w.rubble[j] || w.tier[j]) continue outer;
      if (w.terrain[j]===TERRAIN.TREE) trees++;
    }
    const scoreAt=hash01(x,y,w.seedNum^0x6c11);
    let rank=trees + (scoreAt<0 ? scoreAt+1 : scoreAt);
    if (preferred>=0) rank+=10*(Math.abs(x-preferred%w.w)+Math.abs(y-Math.floor(preferred/w.w)));
    if (rank<score) { score=rank; best=i; }
  }
  return best;
}

// Old saves are not repainted. Adopt an existing edge rail if possible.
// Otherwise show a place to build the connection without laying any rail.
export function legacyOutside(w) {
  for (const i of perimeter(w)) if (w.rail[i]) return i;
  const site=candidate(w,LEAD);
  return site<0 ? candidate(w,1) : site;
}

// Generation only, before tree cover and occlusion are rebuilt. Existing
// city tiles are copied by expandedCity after the new territory is made.
export function placeOutside(w,old=null) {
  if (inward(w,w.outside)) return w.outside;
  const lay=(i,rail)=>{
    const step=inward(w,i);
    for (let k=0;k<LEAD;k++) {
      const j=i+k*step;
      if (w.terrain[j]===TERRAIN.TREE) setTerrain(w,j,TERRAIN.GRASS);
      if (rail) w.rail[j]=1;
      else w.road[j]=w.terrain[j]===TERRAIN.WATER ? ROAD.BRIDGE : ROAD.ROAD;
    }
  };
  let preferred=-1, build=true;
  if (old) {
    const road=roadExit(old);
    if (road>=0 && inward(old,road)<0) lay(project(old,w,road),false);
    if (inward(old,old.outside)) {
      preferred=project(old,w,old.outside);
      if (preferred%w.w<old.w && Math.floor(preferred/w.w)<old.h) return w.outside=preferred;
      build=!!old.rail[old.outside];
    }
  }
  const i=candidate(w,LEAD,old,preferred);
  if (i>=0 && build) lay(i,true);
  return w.outside=i;
}

// Check the same physical rails the train roster uses. A commercial yard
// needs no passenger platforms. A yard's long sides never act as gates.
function mouth(graph,i,j) {
  const owner=graph.yardRails.get(i);
  if (owner===undefined) return true;
  const y=graph.yards.get(owner);
  return !y.closed && (graph.yardRails.get(j)===owner ||
    (i===y.rails[0] && j%graph.tiles===y.ends[0]) || (i===y.rails.at(-1) && j%graph.tiles===y.ends[1]));
}
function trackOpen(w,i,axis) {
  if (i>=w.rail.length) return !!w.elevated[i-w.rail.length];
  return w.rail[i] && !w.rubble[i] && !w.flooded[i] && !w.burning[i] &&
    (!w.wall[i] || (tunnelMask(w,i)&axis));
}

// One search from the boundary can serve every freight yard. As with
// street closures, rail floods can change between two edits in one month.
const networks=new WeakMap();
function railState(w,i) {
  return w.rail[i] | w.wall[i]<<2 | w.civic[i]<<3 | w.civicSize[i]<<9 | w.road[i]<<18 | w.elevated[i]<<21 |
    (w.burning[i] || w.rubble[i] || w.flooded[i] ? 1<<17 : 0);
}
function network(w) {
  const gate=w.outside;
  if (!inward(w,gate) || !w.rail[gate]) return null;
  const prior=networks.get(w);
  if (prior && prior.gate===gate && prior.width===w.w && prior.height===w.h &&
      prior.revision===w._roadRevision && prior.tiles.every((i,k)=>prior.stamp[k]===railState(w,i))) return prior;
  const graph=railNetwork(w), next=new Map(), line=graph.links[gate];
  // A new connection must first touch this component. Watch its fringe,
  // including closed rails, and entire yards (any flooded tile closes one).
  const watch=new Set([gate]), yards=new Set();
  for (const node of line?.nodes || []) {
    const i=node%w.rail.length;
    if (i>=w.w) watch.add(i-w.w);
    if (i+w.w<w.rail.length) watch.add(i+w.w);
    if (i%w.w) watch.add(i-1);
    if (i%w.w!==w.w-1) watch.add(i+1);
    const yard=graph.yardRails.get(i);
    if (yard!==undefined) yards.add(yard);
  }
  for (const yard of yards) for (const j of civicTiles(w,yard)) watch.add(j);
  const tiles=Int32Array.from(watch), stamp=Int32Array.from(tiles,i=>railState(w,i));
  if (line && trackOpen(w,gate,AXIS_NS|AXIS_EW)) {
    next.set(gate,gate);
    for (const i of next.keys()) for (const j of graph.edges[i] || []) {
      if (next.has(j)) continue;
      const axis=i%w.w===j%w.w ? AXIS_NS : AXIS_EW;
      if (trackOpen(w,i,axis) && trackOpen(w,j,axis) && mouth(graph,i,j) && mouth(graph,j,i)) next.set(j,i);
    }
  }
  const result={gate,width:w.w,height:w.h,revision:w._roadRevision,tiles,stamp,graph,next};
  networks.set(w,result);
  return result;
}

export function outsidePath(w,yard) {
  const a=civicAnchorOf(w,yard);
  if (w.civic[a]!==CIVIC.FREIGHT_YARD) return null;
  const net=network(w), info=net?.graph.yards.get(a);
  if (!info || info.closed || !net.next.has(info.track)) return null;
  const path=[info.track];
  while (path.at(-1)!==net.gate) path.push(net.next.get(path.at(-1)));
  return path.map(node=>node%w.rail.length);
}

export function outsideConnected(w,yard) {
  return outsidePath(w,yard)!==null;
}
