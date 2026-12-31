import { DECORATION } from "./sim/world.js";
import { isPavedGround } from "./sim/sidewalk.js";

// Coordinates here use the walker's convention, with (.5,.5) at tile centre.
// Choose an outside edge and face into the square, leaving its centre free.
const sides = [[-1,0,"se"],[0,-1,"sw"],[1,0,"nw"],[0,1,"ne"]];
export const BENCH_OFFSET=.29; // walk from the tile centre to the seat
function neighbour(w,i,dx,dy) {
  const x=i%w.w+dx, j=i+dy*w.w+dx;
  return x>=0 && x<w.w && j>=0 && j<w.footpath.length ? j : -1;
}
function paved(w,i) {
  return !!w.footpath[i] && isPavedGround(w,i);
}
export function plazaPiece(w,i,kind) {
  const x=i%w.w, y=Math.floor(i/w.w);
  const weights=sides.map(([dx,dy])=>{
    const j=neighbour(w,i,dx,dy);
    return j<0 ? 0 : paved(w,j) ? 4 : w.footpath[j] || w.road[j] ? 3 : w.civic[j] || w.rail[j] ? 2 : 0;
  });
  const side=weights.indexOf(Math.min(...weights));
  const [dx,dy,facing]=sides[side];
  if(kind==="fountain") {
    const sx=weights[0]<=weights[2] ? -1 : 1, sy=weights[1]<=weights[3] ? -1 : 1;
    return {i,kind,tx:x+.5+.23*sx,ty:y+.5+.23*sy,facing};
  }
  return {i,kind,tx:x+.5+BENCH_OFFSET*dx,ty:y+.5+BENCH_OFFSET*dy,facing};
}

const kinds=[null,"bench","flowers","fountain"];
const layouts=new WeakMap();
export function plazaLayout(w) {
  const old=layouts.get(w);
  if(old && old.revision===w._roadRevision && old.edits===w.log.length &&
      old.finish===w._plazaRevision && old.layer===w.decoration) return old;
  const benches=new Map(), pieces=new Map();
  const result={benches,pieces,near:new Map(),revision:w._roadRevision,
    edits:w.log.length,finish:w._plazaRevision,layer:w.decoration};
  for (let i=0;i<w.decoration.length;i++) {
    const d=w.decoration[i];
    if (!d) continue;
    const piece=plazaPiece(w,i,kinds[d]);
    pieces.set(i,piece);
    if (d===DECORATION.BENCH) benches.set(i,piece);
  }
  layouts.set(w,result);
  return result;
}

// One step from tile centre to tile centre. Bend around the end of a
// seat or the rim of a fountain, keeping the simulation's arrival times.
export function skirtFurniture(w,person,a,b,t) {
  if ((!w.decoration[a] && !w.decoration[b]) || t<=0 || t>=1) return;
  const {pieces}=plazaLayout(w);
  const horizontal=Math.abs(b-a)===1;
  if (!horizontal && Math.abs(b-a)!==w.w) return;
  let offset=0;
  for (const i of [a,b]) {
    const piece=pieces.get(i);
    if (!piece) continue;
    const x=piece.tx-i%w.w-.5, y=piece.ty-Math.floor(i/w.w)-.5;
    const along=(horizontal ? x : y)*Math.sign((i===a ? b-a : a-b));
    if (along<=0) continue;
    const across=horizontal ? y : x;
    const d=i===a ? t : 1-t;
    const u=Math.min(1,d/along,Math.max(0,(.78-d)/(.78-along)));
    const bend=(across ? -.14*Math.sign(across) : .394)*u*u*(3-2*u);
    if (Math.abs(bend)>Math.abs(offset)) offset=bend;
  }
  if (horizontal) person.ty+=offset;
  else person.tx+=offset;
}

// A short walk across contiguous paving only. Share the search across all
// passengers using a station entrance, refreshing for temporary floods.
export function nearbyBenches(w,i) {
  const layout=plazaLayout(w);
  if (!layout.benches.size || !paved(w,i) || w.flooded[i]) return [];
  if (layout.tick!==w.tick) { layout.near.clear(); layout.tick=w.tick; }
  if (layout.near.has(i)) return layout.near.get(i);
  const found=[], queue=[[i]], seen=new Set([i]);
  for (const path of queue) {
    const j=path[path.length-1], seat=layout.benches.get(j);
    if (seat) found.push({...seat,path,steps:path.length-1});
    if (path.length>=4) continue;
    for (const [dx,dy] of sides) {
      const k=neighbour(w,j,dx,dy);
      if (!seen.has(k) && paved(w,k) && !w.flooded[k] && !w.burning[k] && !w.rubble[k]) {
        seen.add(k);
        queue.push([...path,k]);
      }
    }
  }
  layout.near.set(i,found);
  return found;
}
