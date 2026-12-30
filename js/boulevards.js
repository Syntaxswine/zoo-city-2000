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
  // A level crossing carries the same number of traffic lanes over the rails.
  // Require a connected crossing, so an isolated rail stub left after
  // demolition doesn't strand a signal post between traffic lanes.
  const plain=i=>roads[i]===ROAD.ROAD && !w.wall[i] && (!w.rail[i] ||
    w.rail[i-w.w] || w.rail[i+w.w] || i%w.w && w.rail[i-1] || i%w.w<w.w-1 && w.rail[i+1]);
  // Start with adjacent pairs of rows or columns. Two by two has no
  // preferred axis and is left as an ordinary intersection.
  function scan(start,stride,count,offset,side) {
    let len=0;
    for (let k=0,i=start;k<=count;k++,i+=stride) {
      if (k<count && plain(i) && plain(i+offset)) { len++; continue; }
      if (len>=MIN_RUN) {
        const first=i-len*stride;
        // A three-by-three block can widen either axis. Prefer the
        // one with roads continuing beyond the ends of its strips.
        const entries=j=>Number(!!roads[j])+Number(!!roads[j+offset]);
        const links=(k>len ? entries(first-stride) : 0)+(k<count ? entries(i) : 0);
        runs.push({first,len,stride,offset,side,links});
      }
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
  runs.sort((a,b)=>b.len-a.len || b.links-a.links || a.first-b.first || a.side-b.side);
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

// A two-strip sweep moves a single kerb twice as far. In a centred
// merge each kerb still moves only one tile.
export const kerbTravel=taper=>taper.from===6 && taper.drop ? 2 : 1;

// Follow the moving sidewalk, including both sides of a centred 6→2.
// Off-centre masts and bins sample the curve at their own positions.
export function followKerb(taper,dx,dy) {
  if (!taper) return [dx,dy];
  const ew=taper.end&(E|W), along=ew ? dx : dy, lateral=ew ? dy : dx;
  const sign=Math.sign(lateral);
  if (taper.drop && sign!==(taper.drop&(E|S) ? 1 : -1)) return [dx,dy];
  const amount=sign*kerbTravel(taper)*taperProgress(taper,taper.end&(E|S) ? along : -along);
  return ew ? [dx,dy-amount] : [dx-amount,dy];
}

function findTapers(w,roads,wide) {
  const tapers=new Map();
  // A loading gate needs the same clear opening as a public side street.
  const opening=(kerb,beyond)=>{
    if (roads[beyond]) return true;
    if (!w.civic?.[beyond]) return false;
    const site=civicAnchorOf(w,beyond);
    if (w.civic[site]!==CIVIC.FREIGHT_YARD) return false;
    const drive=freightDrive(w,site);
    return drive.entry===kerb || drive.exit===kerb;
  };
  // Walk each parallel stretch once from its north or west kerb.
  for (let first=0;first<wide.length;first++) {
    const code=wide[first], inward=code&15;
    if (inward!==S && inward!==E) continue;
    const ew=inward===S, stride=ew ? 1 : w.w, across=ew ? w.w : 1;
    const along=ew ? first%w.w : Math.floor(first/w.w), size=ew ? w.w : w.h;
    if (along && wide[first-stride]===code) continue;
    const lateral=ew ? Math.floor(first/w.w) : first%w.w, span=ew ? w.h : w.w;
    const width=code&SIX ? 3 : 2, opposite=ew ? N : W;
    let run=1;
    while (along+run<size && wide[first+run*stride]===code) run++;
    const last=first+(run-1)*stride;

    function approach(start,step,end) {
      // Count the actual outlets. A crossing, bridge or tunnel still
      // carries traffic, even if it is excluded from width detection.
      let exit=-1, count=0;
      for (let n=0;n<width;n++) {
        const i=start+n*across, j=i+step;
        if (roads[j]) {
          if (exit<0) exit=n;
          count++;
        } else if (opening(i,j)) return;
      }
      if (!count || count===width) return;
      const next=start+step+exit*across;
      if (count===1) {
        if (wide[next]) return; // a perpendicular boulevard owns the junction
      } else if (wide[next]!==inward || wide[next+across]!==opposite) return;

      const drop=exit===0 ? inward : exit+count===width ? opposite : 0;
      const shape=count===1 ? {end,drop,toTwo:true,from:width*2} : {end,drop};
      // Reaching a single outside strip from six lanes moves one
      // pavement twice as far. Give that bend a longer approach.
      const limit=width===3 && count===1 && drop ? 5 : 3;
      let length=0;
      while (length<run && length<limit) {
        const near=start-step*length, far=near+(width-1)*across;
        if ((lateral>0 && opening(near,near-across)) ||
            (lateral+width<span && opening(far,far+across))) break;
        length++;
      }
      return {start,step,length,shape};
    }

    const before=along ? approach(first,-stride,ew ? W : N) : null;
    const after=along+run<size ? approach(last,stride,ew ? E : S) : null;
    // Share short stretches between their ends without overlapping.
    // Keep the middle straight on odd lengths with matching approaches.
    if (before && after && before.length+after.length>run) {
      const half=Math.floor(run/2), a=before.length, b=after.length;
      before.length=Math.min(a,Math.max(half,run-b));
      after.length=Math.min(b,Math.max(half,run-a));
    } else if (!before || !after) {
      // Keep a full-width return at a blind end. A short four-lane
      // step fed by six lanes can use the whole run, even one tile.
      const part=before || after;
      if (part && part.length===run) {
        const back=before ? last+stride : first-stride;
        const inside=before ? along+run<size : along>0;
        const fed=width===2 && inside && (wide[back]&SIX) &&
          (wide[back]&inward) && (wide[back+across]&opposite);
        if (!fed) part.length--;
      }
    }
    for (const part of [before,after]) {
      if (!part) continue;
      const {start,step,length,shape}=part;
      for (let index=0;index<length;index++) {
        const taper={...shape,index,length}, near=start-step*index;
        for (let n=0;n<width;n++) tapers.set(near+n*across,taper);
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
    // Extending one strip can move the start of the curve five tiles
    // back, including portions with unchanged nominal lane counts.
    for (const i of new Set([...state.tapers.keys(),...tapers.keys()])) {
      const a=state.tapers.get(i), b=tapers.get(i);
      if (!a || !b || a.end!==b.end || a.drop!==b.drop || a.from!==b.from || a.index!==b.index || a.length!==b.length) patches.add(i);
    }
    // Let the ordinary road show through its placement grid at the end
    // of a new merge. Its lane count need not have changed at all.
    if (patches.size) for (const {i} of tiles) {
      if (roads[i]===ROAD.ROAD && !w.wall[i]) patches.add(i);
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
