// The pond is water, including for bridges. Remember its timberwork as
// part of the existing event record. Coordinates survive map expansion.
import { TERRAIN, inBounds } from "./world.js";

function site(w,x,y) {
  const water=(u,v)=>inBounds(w,u,v) && w.terrain[v*w.w+u]===TERRAIN.WATER;
  // The dam spans the mouth of the pond. Turn zero faces the +y bank.
  const edges=[
    water(x,y+2)+water(x+1,y+2), water(x-1,y)+water(x-1,y+1),
    water(x,y-1)+water(x+1,y-1), water(x+2,y)+water(x+2,y+1)
  ];
  return {x,y,face:edges.indexOf(Math.max(...edges))};
}

export function beaverDams(w) {
  const valid=({x,y,face}={})=>Number.isInteger(x) && Number.isInteger(y) &&
    Number.isInteger(face) && face>=0 && face<4 && inBounds(w,x,y) && inBounds(w,x+1,y+1) &&
    [0,1,w.w,w.w+1].every(d=>w.terrain[x+y*w.w+d]===TERRAIN.WATER);
  if (Array.isArray(w.events?.beaverDams)) return w.events.beaverDams.filter(s=>s && valid(s));
  // Before sites were retained, only the Gazette distinguished these
  // ponds from natural water. Never infer dams from a river's shape.
  const old=[];
  for (const e of w.events?.log || []) {
    if (e?.id!=="beaverDam") continue;
    const match=/pond at \((\d+),\s*(\d+)\)/.exec(e.line);
    if (!match) continue;
    const s=site(w,Number(match[1]),Number(match[2]));
    if (valid(s)) old.push(s);
  }
  return old;
}

export function beaverPondAt(w,i) {
  if (w.terrain[i]!==TERRAIN.WATER) return false;
  const u=i%w.w, v=Math.floor(i/w.w);
  return beaverDams(w).some(({x,y})=>u>=x && u<x+2 && v>=y && v<y+2);
}

export function rememberDam(w,x,y) {
  w.events.beaverDams=[...beaverDams(w),site(w,x,y)];
}
