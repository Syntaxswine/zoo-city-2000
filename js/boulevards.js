// Derive road width entirely from the terrain. The low four bits point
// inwards across the road (N/E/S/W). The third strip adds the SIX flag
// on all three tiles. The middle tile points to both outer edges.
import { ROAD, CIVIC, civicAnchorOf } from "./sim/world.js";
import { freightDrive } from "./sim/rail-fleet.js";
import { viewMask } from "./iso/rotation.js";

export const SIX=16;
const N=1, E=2, S=4, W=8, MIN_RUN=3;
const layouts=new WeakMap();
const previews=new WeakMap();

export const isMiddle=code=>code===(SIX|N|S) || code===(SIX|E|W);

// Return the opposite kerb. The centre tile mirrors onto itself.
export function partner(w,i,code) {
  if (!code || isMiddle(code)) return i;
  const side=code&15;
  return i + (code & SIX ? 2 : 1)*(side===E ? 1 : side===W ? -1 : side===S ? w.w : -w.w);
}

// Always return indices in map order, independent of the selected strip.
export function section(w,i,code) {
  if (!code) return [i];
  const j=partner(w,i,code);
  if (isMiddle(code)) {
    const d=code&5 ? w.w : 1;
    return [i-d,i,i+d];
  }
  return code & SIX ? [Math.min(i,j),(i+j)/2,Math.max(i,j)] : [Math.min(i,j),Math.max(i,j)];
}

function detect(w,roads) {
  const out=new Uint8Array(roads.length), runs=[];
  const plain=i=>roads[i]===ROAD.ROAD && !w.rail[i] && !w.wall[i];
  // Start with adjacent pairs of rows or columns. Two by two has no
  // preferred axis and is left as an ordinary intersection.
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

  // Claim a third strip before a shorter cross street can split it.
  // Never absorb two neighbouring boulevards or a perpendicular arm
  // that continues past the whole candidate stretch.
  function widen(start,end,stride,offset,side,dir) {
    const index=offset===1 ? start%w.w : Math.floor(start/w.w);
    const size=offset===1 ? w.w : w.h;
    const third=index+(dir===1 ? 2 : -1);
    if (third<0 || third>=size) return;
    const extra=(third-index)*offset, next=extra+dir*offset;
    const opposite=side===E ? W : N;
    let first=start, fourth=false;
    for (let i=start;i<=end;i+=stride) {
      if (i<end && out[i]===side && !out[i+extra] && plain(i+extra)) {
        if (first===i) fourth=third+dir>=0 && third+dir<size;
        fourth= fourth && plain(i+next);
        continue;
      }
      if (!fourth && i-first>=MIN_RUN*stride) {
        for (let j=first;j<i;j+=stride) {
          const a=dir===1 ? j : j-offset;
          out[a]=SIX|side;
          out[a+offset]=SIX|side|opposite;
          out[a+2*offset]=SIX|opposite;
        }
      }
      first=i+stride;
    }
  }

  // At a crossing the longer axis owns the shared tiles. Split the
  // remaining stretches at the junction and keep the same minimum size.
  runs.sort((a,b)=>b.len-a.len || a.first-b.first || a.side-b.side);
  for (const {first,len,stride,offset,side} of runs) {
    let start=first;
    for (let k=0,i=first;k<=len;k++,i+=stride) {
      if (k<len && !out[i] && !out[i+offset]) continue;
      if (i-start>=MIN_RUN*stride) {
        for (let j=start;j<i;j+=stride) {
          out[j]=side;
          out[j+offset]=side===E ? W : N;
        }
        widen(start,i,stride,offset,side,1);
        widen(start,i,stride,offset,side,-1);
      }
      start=i+stride;
    }
  }
  return out;
}

// A branch converges before it leaves the wider road's footprint.
// All distances use tile centres. The same smoothstep moves the kerb,
// markings, traffic and pedestrians, with level tangents at both joins.
export function taperProgress(taper,toward) {
  const u=Math.max(0,Math.min(1,1-(taper.index+.5-toward)/taper.length));
  return u*u*(3-2*u);
}

export function viewTaper(taper,turns) {
  if (!taper || !turns) return taper;
  return {...taper,end:viewMask(taper.end,turns),drop:viewMask(taper.drop,turns)};
}

// Apply the inward sweep only to the moving kerb. The opposite
// sidewalk stays straight for the full length of the road.
export function followKerb(taper,dx,dy) {
  if (!taper) return [dx,dy];
  const sign=taper.drop&(E|S) ? 1 : -1;
  // Bins and camera masts can stand well away from the tile centre.
  const along=taper.end&(E|W) ? dx : dy;
  const amount=sign*taperProgress(taper,taper.end&(E|S) ? along : -along);
  if (taper.drop&(E|W)) {
    if (dx*sign>0) dx-=amount;
  } else if (dy*sign>0) dy-=amount;
  return [dx,dy];
}

function findTapers(w,roads,wide) {
  const tapers=new Map();
  // A through street must keep the full width of its junction. A
  // loading gate needs the same clear opening as a public side street.
  const opening=(kerb,beyond)=>{
    if (roads[beyond]) return true;
    if (!w.civic?.[beyond]) return false;
    const site=civicAnchorOf(w,beyond);
    if (w.civic[site]!==CIVIC.FREIGHT_YARD) return false;
    const drive=freightDrive(w,site);
    return drive.entry===kerb || drive.exit===kerb;
  };
  for (let i=0;i<wide.length;i++) {
    if (!isMiddle(wide[i])) continue;
    const ew=!!(wide[i]&5), stride=ew ? 1 : w.w, across=ew ? w.w : 1;
    const along=ew ? i%w.w : Math.floor(i/w.w), size=ew ? w.w : w.h;
    const lateral=ew ? Math.floor(i/w.w) : i%w.w, span=ew ? w.h : w.w;
    for (const sign of [-1,1]) {
      if (along+sign<0 || along+sign>=size) continue;
      const step=sign*stride, next=i+step, code=wide[next];
      if (!(code & wide[i]) || (code & SIX)) continue;
      const low=code===N || code===W;
      // A crossing, bridge or tunnel on the third strip is still
      // traversable. It must never be paved over as a dropped lane.
      if (roads[next+(low ? across : -across)]) continue;
      const end=ew ? (sign===1 ? E : W) : (sign===1 ? S : N);
      const drop=ew ? (low ? S : N) : (low ? E : W);
      let length=0;
      // Up to three tiles per end. On a short widening share the
      // straight evenly and leave any odd middle section full width.
      for (let k=0;k<6;k++) {
        const u=along-sign*k, centre=i-step*k;
        if (u<0 || u>=size) break;
        if (wide[centre]!==wide[i]) {
          if (wide[centre]&wide[i] && !(wide[centre]&SIX)) length=Math.floor(k/2);
          break;
        }
        if ((lateral>1 && opening(centre-across,centre-2*across)) ||
            (lateral<span-2 && opening(centre+across,centre+2*across))) break;
        length++;
      }
      length=Math.min(3,length);
      for (let index=0;index<length;index++) {
        const taper={end,drop,index,length}, centre=i-step*index;
        tapers.set(centre-across,taper);
        tapers.set(centre,taper);
        tapers.set(centre+across,taper);
      }
    }
  }
  return tapers;
}

export function taperMap(w) {
  boulevardMap(w);
  return layouts.get(w).tapers;
}

export function boulevardMap(w) {
  const prior=layouts.get(w);
  if (prior && prior.revision===w._roadRevision && prior.roads===w.road) return prior.map;
  const map=detect(w,w.road);
  layouts.set(w,{map,tapers:findTapers(w,w.road,map),revision:w._roadRevision,roads:w.road});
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
      if (after[i]) for (const j of section(w,i,after[i])) changes.set(j,after[j]);
      // Refresh the previous end caps too when the new tiles join
      // existing stretches or turn an existing boulevard.
      patches.add(i);
      for (const j of [i-1,i+1,i-w.w,i+w.w]) {
        if (after[j] && (Math.abs(i-j)!==1 || Math.floor(i/w.w)===Math.floor(j/w.w)))
          for (const k of section(w,j,after[j])) patches.add(k);
      }
    }
    const tapers=findTapers(w,roads,after);
    // Extending one strip can move the start of the curve three tiles
    // back, including portions with unchanged nominal lane counts.
    for (const i of new Set([...state.tapers.keys(),...tapers.keys()])) {
      const a=state.tapers.get(i), b=tapers.get(i);
      if (!a || !b || a.end!==b.end || a.drop!==b.drop || a.index!==b.index || a.length!==b.length) patches.add(i);
    }
    previews.set(changes,{wide:after,roads,patches,tapers});
  }
  state.key=key;
  state.changes=changes;
  return changes;
}

// Count once at the north or west edge, even on mixed-width drags.
export function previewCounts(changes) {
  let four=0, six=0;
  for (const side of changes.values()) {
    if (side===S || side===E) four++;
    else if (side===(SIX|S) || side===(SIX|E)) six++;
  }
  return {four,six};
}

export function previewLayout(changes) {
  return previews.get(changes);
}

// Find the mouth of a crossing street at either kerb. The entire
// intersection must agree even if there is only one approach (a T).
export function branchPair(w,map,i) {
  const side=map[i], offset=side&5 ? w.w : 1;
  const axis=side&5 ? E|W : N|S;
  const j=partner(w,i,side);
  const first=isMiddle(side) ? i-offset : Math.min(i,j);
  const last=isMiddle(side) ? i+offset : Math.max(i,j);
  for (const k of [first-offset,last+offset]) {
    const other=map[k];
    if (!(other & axis)) continue;
    if (offset===1 && Math.floor(k/w.w)!==Math.floor(i/w.w)) continue;
    if (map[partner(w,i,other)]===side) return other;
  }
  return 0;
}

// A six-lane section's middle tile has no kerb. Its two exterior road
// masks come from the outside tiles, including private loading gates.
export function boulevardShape(w,map,i,mask,otherMask,nearMask=mask,tapers) {
  const side=map[i], vertical=!!(side & (E|W));
  const before=vertical ? N : W, after=vertical ? S : E, stride=vertical ? w.w : 1;
  const j=partner(w,i,side);
  const middle=isMiddle(side), low=side&15;
  const inward=middle ? (vertical ? E : S) : low;
  const opposite=inward===N ? S : inward===E ? W : inward===S ? N : E;
  const cross=!!((nearMask&opposite) || (otherMask&inward));
  let through=0, adjacent=0;
  for (const end of [before,after]) {
    if (!(mask&end)) continue;
    const d=end===before ? -stride : stride;
    const next=map[i+d];
    if (!next) continue;
    // A transverse street owns the intersection. Approach it at full
    // width. If the next section narrows, curve the dividing line onto
    // the new centre and cap only the strip which actually ends.
    if (next & (before|after)) {
      if (map[j+d]===next) through|=end;
    } else if (next===side) through|=end;
    else if ((next^side)&SIX) {
      through|=end;
      // A planned merge reaches the narrow profile before the seam.
      // The compact centre-line blend is only for interrupted runs.
      const taper=tapers?.get(side&SIX ? i : i+d);
      if (!taper || taper.index!==0) adjacent|=next << (end===before ? 0 : 5);
    }
  }
  return {side,through,cross,branch:cross ? branchPair(w,map,i) : 0,adjacent};
}

// Rotate compass bits only. The width flag stays in bit 4. The two
// transition codes exchange ends whenever the street axis reverses.
export const viewSide=(side,turns)=>(side&SIX)|viewMask(side&15,turns);
export function viewAdjacent(side,adjacent,turns) {
  if (!adjacent) return 0;
  const neg=viewSide(adjacent&31,turns), pos=viewSide(adjacent>>5,turns);
  return viewMask(side&5 ? W : N,turns)&(S|E) ? pos|(neg<<5) : neg|(pos<<5);
}
