// A boulevard is a pair of ordinary, adjacent streets. Derive the
// geometry from the map so the order of the drags never affects a save.
// The bit on each half points across the centre seam to its partner.
import { ROAD } from "./sim/world.js";

const N=1, E=2, S=4, W=8, MIN_RUN=3;
const layouts=new WeakMap();
const previews=new WeakMap();

// The renderer needs the post-drag neighbours to draw tapers and turns.
export function previewLayout(changes) {
  return previews.get(changes);
}

export function partner(w,i,side) {
  return i + (side===E ? 1 : side===W ? -1 : side===S ? w.w : -w.w);
}

function detect(w,roads) {
  const out=new Uint8Array(roads.length), runs=[];
  const plain=i=>roads[i]===ROAD.ROAD && !w.rail[i] && !w.wall[i];
  // Scan each adjacent pair of rows or columns just once. Two by two
  // has no preferred axis and is left as an ordinary intersection.
  function scan(start,stride,count,offset,side) {
    let len=0;
    for (let k=0,i=start;k<=count;k++,i+=stride) {
      if (k<count && plain(i) && plain(i+offset)) { len++; continue; }
      if (len>=MIN_RUN) runs.push({first:i-len*stride,len,stride,offset,side});
      len=0;
    }
  }
  for (let y=0;y<w.h-1;y++) scan(y*w.w,1,w.w,w.w,S);
  for (let x=0;x<w.w-1;x++) scan(x,w.w,w.h,1,E);

  // At a crossing the longer axis owns the shared tiles. A third road
  // cannot claim a tile twice. Split the remaining stretches at the
  // occupied junction, keeping the same minimum length on each arm.
  runs.sort((a,b)=>b.len-a.len || a.first-b.first || a.side-b.side);
  for (const {first,len,stride,offset,side} of runs) {
    let start=0;
    for (let k=0,i=first;k<=len;k++,i+=stride) {
      if (k<len && !out[i] && !out[i+offset]) continue;
      if (k-start>=MIN_RUN) {
        for (let j=first+start*stride;j<i;j+=stride) {
          out[j]=side;
          out[j+offset]=side===E ? W : N;
        }
      }
      start=k+1;
    }
  }
  return out;
}

export function boulevardMap(w) {
  const prior=layouts.get(w);
  if (prior && prior.revision===w._roadRevision && prior.roads===w.road) return prior.map;
  const map=detect(w,w.road);
  layouts.set(w,{map,revision:w._roadRevision,roads:w.road});
  return map;
}

// The price strip and cursor ask independently. Hold one candidate per
// city so a stationary drag never scans the entire map a second time.
export function previewBoulevards(w,tiles) {
  const before=boulevardMap(w), state=layouts.get(w);
  const key=tiles.map(t=>t.i).join(",");
  if (state.key===key) return state.changes;
  const changes=new Map();
  if (tiles.length) {
    const roads=w.road.slice();
    for (const {i,what} of tiles) roads[i]=what==="bridge" ? ROAD.BRIDGE : ROAD.ROAD;
    const after=detect(w,roads);
    const patches=new Set();
    for (let i=0;i<after.length;i++) {
      if (after[i]===before[i]) continue;
      if (after[i]) changes.set(i,after[i]);
      // Refresh the previous end caps too when the new tiles join
      // existing stretches or turn an existing boulevard.
      patches.add(i);
      for (const j of [i-1,i+1,i-w.w,i+w.w]) if (after[j]) patches.add(j);
    }
    previews.set(changes,{wide:after,roads,patches});
  }
  state.key=key;
  state.changes=changes;
  return changes;
}

// A second boulevard opens a two-tile mouth. Find its centre line
// from either approach, even where only one end connects (a T).
export function branchPair(w,map,i) {
  const side=map[i], j=partner(w,i,side), offset=j-i;
  const axis=side & (N|S) ? E|W : N|S;
  for (const k of [i-offset,j+offset]) {
    const other=map[k];
    if (!(other & axis)) continue;
    if (Math.abs(offset)===1 && Math.floor(k/w.w)!==Math.floor(i/w.w)) continue;
    if (map[partner(w,i,other)]===side) return other;
  }
  return 0;
}

// At real junctions the centre stripes clear both halves, even for
// a one-sided turn such as a freight gate. The opposing road tile is
// always a neighbour, but never counts as a side street of its own.
export function boulevardShape(w,map,i,mask,otherMask) {
  const side=map[i];
  const vertical=side===E || side===W;
  const before=vertical ? N : W, after=vertical ? S : E, stride=vertical ? w.w : 1;
  const j=partner(w,i,side);
  // On the approach to a wide crossing, the transverse road owns the
  // centre four tiles. Continue at full width up to that open junction.
  const open=d=>map[i+d]===side || ((map[i+d] & (before|after)) && map[i+d]===map[j+d]);
  const through=((mask&before) && open(-stride) ? before : 0)
    | ((mask&after) && open(stride) ? after : 0);
  const opposite=side===N ? S : side===E ? W : side===S ? N : E;
  const cross=!!((mask&opposite) || (otherMask&side));
  return {side,through,cross,branch:cross ? branchPair(w,map,i) : 0};
}
