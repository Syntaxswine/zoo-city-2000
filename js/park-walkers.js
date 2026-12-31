// The city owns the booking. Recreate the same walk at any camera angle,
// including when the player first sees the park halfway through a stay.
import { isWaterGarden } from "./sim/world.js";
import { approach, parkCapacity, visitStage } from "./sim/parks.js";
import { KNOBS } from "./sim/rules.js";

// Points along the paths, in the artwork's 48-unit square. Leave the
// central fountain and the pavilion clear. Scale old 2x2 gardens too.
const places = [
  [[23,9],[10,26],[23,26],[39,26],[23,40]],
  [[20,9],[11,26],[20,26],[38,26],[29,35]],
  [[16,10],[10,30],[16,36],[36,30],[26,39]],
];
const crossings = [[23,26],[20,26],[16,30]];
const facing = (dx,dy) => Math.abs(dx) > Math.abs(dy) ? dx>0 ? "se" : "nw" : dy>0 ? "sw" : "ne";

// Join the nearest path from the rim. Go around the pond, roofs and
// fountain rather than walking straight across them. Cache the few
// segments on the actor, in world space, for both directions.
function gardenWalk(world,w,v) {
  const ax = v.park%world.w, ay = Math.floor(v.park/world.w), scale = v.side/48;
  let tx = w.tx, ty = w.ty, length = 0;
  const parts = [];
  function via(a,b) {
    const nx = ax+a*scale, ny = ay+b*scale, dx = nx-tx, dy = ny-ty;
    const len = Math.hypot(dx,dy);
    if (len<.0001) return;
    parts.push({tx,ty,dx,dy,length,len});
    tx = nx; ty = ny;
    length += len;
  }
  const garden = isWaterGarden(world.civic[v.park]);
  if (v.side===13 || garden) {
    // Stay on the perimeter walk as construction moves up the hill.
    // One slot maps to one resting place. The stroll follows the shorter
    // arc, taking each corner in order instead of cutting through stone.
    const inset=garden ? .16 : 9.6/16, edge=v.side-2*inset, rim=v.side-inset;
    const span=t=>Math.min(edge,Math.max(0,t-inset));
    const ex=w.tx-ax, ey=w.ty-ay;
    const entry=ey<inset ? span(ex) : ex>rim ? edge+span(ey) :
      ey>rim ? 3*edge-span(ex) : 4*edge-span(ey);
    // Rest between the corner lamps. Avoid the pointed ends of the pools.
    const destination=garden ? (v.slot/parkCapacity(world,v.park)+(v.side===2?.125:.095))*4*edge : ((7*v.slot)%30+.5)*4*edge/30;
    const delta=(destination-entry+6*edge)%(4*edge)-2*edge;
    const go=t=>{
      const s=(t+4*edge)%(4*edge);
      const [dx,dy]=s<edge ? [s,0] : s<2*edge ? [edge,s-edge] : s<3*edge ? [3*edge-s,edge] : [0,4*edge-s];
      via((dx+inset)/scale,(dy+inset)/scale);
    };
    go(entry);
    const sign=delta>0 ? 1 : -1;
    const next=delta>0 ? Math.floor(entry/edge)+1 : Math.ceil(entry/edge)-1;
    for (let t=next*edge;sign*(entry+delta-t)>1e-6;t+=sign*edge) go(t);
    go(destination);
    return {parts,length};
  }
  const style = world.variant[v.park]%3;
  const [x,y] = v.side===1 ? (style ? [33,35] : [24,24]) : places[style][v.slot];
  if (v.side>1) {
    const [cx,cy] = crossings[style];
    const fromSide = v.path.at(-2)%world.w !== v.entry%world.w;
    if (fromSide) {
      via(w.tx<ax+.5 ? 2 : 46,cy);
      if (y!==cy) via(cx,cy);
    } else {
      const front = w.ty>ay+.5;
      const pathX = front && style===1 ? 29 : cx;
      via(pathX,front ? 46 : 2);
      if (x!==pathX) via(pathX,cy);
    }
    if (x!==cx && y!==cy && Math.abs(tx-ax-x*scale)>.001) via(x,cy);
  }
  via(x,y);
  return {parts,length};
}

export function placeVisitor(world,w,month,sidewalkStep) {
  const v = w.visit, stage = visitStage(v,month);
  const back = month >= v.reward;
  const path = v.path, last = path.length-2;
  const d = approach(v,month);
  const i = Math.floor(d);
  // Exactly at release, stand on the street side of a shared tile edge.
  const t = month===v.leave ? .499 : d-i;
  const leg = w.legs[0];
  let {ax,ay,dx,dy,xt,yt} = sidewalkStep(leg,i,w.lane,t);
  // Keep the sidewalk offset parallel to the park boundary, so feet
  // cross that boundary at precisely the time the place is occupied.
  if (i === last) {
    if (path[i]%world.w === path[i+1]%world.w) dy = 2*(Math.floor(path[i]/world.w)+.5+Math.sign(dy)*.5-ay);
    else dx = 2*(path[i]%world.w+.5+Math.sign(dx)*.5-ax);
  }
  w.tx = ax + dx*xt;
  w.ty = ay + dy*yt;
  w.leg = back ? 1 : 0;
  w.seg = i;
  w.dist = d;
  w.idle = w.standUntil = 0;
  w.parkInside = month >= v.arrive && month < v.leave;
  w.parkJoy = stage === "leaving" ? month-v.reward : null;
  if (w.parkInside) {
    const walk = w.garden ??= gardenWalk(world,w,v);
    const along = walk.length * Math.max(.001, Math.min(1,month-v.arrive,v.leave-month));
    const part = walk.parts.find(p=>along<=p.length+p.len) || walk.parts.at(-1);
    const u = (along-part.length)/part.len;
    dx = part.dx;
    dy = part.dy;
    w.tx = part.tx + dx*u;
    w.ty = part.ty + dy*u;
    w.dist += along;
    if (stage === "resting") {
      w.idle = (month-v.arrive-1)*KNOBS.MONTH_SECONDS;
      w.standUntil = (v.reward-month)*KNOBS.MONTH_SECONDS;
      w.frame = w.idle>1 ? 3 : 0;
      w.facing = (v.slot + w.id)%2 ? "sw" : "se";
      return;
    }
  }
  w.facing = back ? facing(-dx,-dy) : facing(dx,dy);
  w.frame = Math.floor(w.dist*4)%2 + 1;
}
