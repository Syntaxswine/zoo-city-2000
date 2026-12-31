// Shared and public lots and individual spaces have one central gate.
// Placement, the completed building and route planning use the same test.
import { CIVIC, ROAD, TERRAIN, inBounds } from "./world.js";
import { KNOBS } from "./rules.js";
import { tunnelAxis } from "./reach.js";
import { elevatedAnchor } from "./elevated.js";

const faces = [[0,1],[-1,0],[0,-1],[1,0]];
const clear = (w,i) => !w.burning[i] && !w.flooded[i] && !w.rubble[i];
const frontage = (w,i) => w.road[i]===ROAD.ROAD && !w.wall[i] && !w.rail[i] && clear(w,i);

// Prefer a connected frontage to an isolated stub when several streets
// touch the site. Keep the preview local, even in a map full of roads.
function reach(w,gate) {
  const seen = new Set([gate]), queue = [gate];
  let head = 0;
  for (let d=0; d<KNOBS.PARKING_WALK && head<queue.length; d++) {
    const end = queue.length;
    while (head<end) {
      const i = queue[head++];
      for (const step of [1,-1,w.w,-w.w]) {
        const j = i+step;
        if (!w.road[j] || seen.has(j) || !clear(w,j)) continue;
        const along = Math.abs(step)===1;
        if (along && Math.abs(j%w.w-i%w.w)!==1) continue;
        const axis = along ? "ew" : "ns";
        if ((w.wall[i] && tunnelAxis(w,i)!==axis) || (w.wall[j] && tunnelAxis(w,j)!==axis)) continue;
        seen.add(j);
        queue.push(j);
      }
    }
  }
  return queue.length;
}

export function parkingGate(w,anchor,side=3) {
  if (!Number.isInteger(anchor) || anchor<0 || (side!==1 && side!==3)) return null;
  const x = anchor%w.w, y = Math.floor(anchor/w.w), centre = side>>1;
  if (!inBounds(w,x+side-1,y+side-1)) return null;
  for (let dy=0;dy<side;dy++) for (let dx=0;dx<side;dx++) {
    if (!clear(w,anchor+dy*w.w+dx)) return null;
  }
  let best = null, score = 0;
  for (let facing=0;facing<4;facing++) {
    const [sx,sy] = faces[facing];
    const dx = centre + sx*(centre+1), dy = centre + sy*(centre+1);
    if (!inBounds(w,x+dx,y+dy)) continue;
    const gate = anchor+dx+dy*w.w;
    if (!frontage(w,gate)) continue;
    if (best) {
      if (!score) score = reach(w,best.gate);
      const candidate = reach(w,gate);
      if (candidate<=score) continue;
      score = candidate;
    }
    best = {gate,facing};
  }
  return best;
}

export function parkingLots(w) {
  const lots = new Map();
  for (const code of [CIVIC.PARKING,CIVIC.PUBLIC_PARKING]) {
    for (let a=w.civic.indexOf(code);a>=0;a=w.civic.indexOf(code,a+1)) {
      const entry = parkingGate(w,a);
      if (entry) lots.set(a,entry);
    }
  }
  return lots;
}

// Only the preview can choose the axis. A built strip keeps its original
// three cells even when another street opens beside it. The gates follow
// local left to right, so north and east frontages reverse map order.
export function parkingStrip(w,anchor,width=0) {
  if (!Number.isInteger(anchor) || anchor<0 || ![0,1,3].includes(width)) return null;
  const x=anchor%w.w, y=Math.floor(anchor/w.w);
  let best=null, vacant=false, score=0;
  for (let facing=0;facing<4;facing++) {
    const [dx,dy]=faces[facing], across=dy!==0;
    const span=across ? 3 : 1, height=across ? 1 : 3;
    if ((width && width!==span) || !inBounds(w,x+span-1,y+height-1) ||
        !inBounds(w,x+dx,y+dy) || !inBounds(w,x+dx+span-1,y+dy+height-1)) continue;
    const step=across ? 1 : w.w;
    const gate=anchor+step+dx+dy*w.w, along=dy-dx*w.w;
    const gates=[gate-along,gate,gate+along];
    if (!gates.every(i=>frontage(w,i))) continue;
    const site=[anchor,anchor+step,anchor+2*step];
    if (!site.every(i=>clear(w,i))) continue;
    // Trees can be cleared at placement. The building itself obviously
    // occupies the footprint when a fixed width is supplied.
    const open=!!width || site.every(i=>w.terrain[i]!==TERRAIN.WATER && !w.road[i] &&
      !w.rail[i] && !w.wall[i] && !w.elevated[i] && elevatedAnchor(w,i)<0 &&
      !w.footpath[i] && !w.civic[i] && !w.zone[i] && !w.tier[i]);
    if (best && vacant && !open) continue;
    if (best && vacant===open) {
      if (!score) score=reach(w,best.gate);
      const candidate=reach(w,gate);
      if (candidate<=score) continue;
      score=candidate;
    } else score=0;
    vacant=open;
    best={width:span,height,facing,gate,gates};
  }
  return best;
}

// Dispatch, crossing forecasts and live traffic each own a short-lived
// count map. Preserve that interface while remembering exactly which
// strip bays are occupied (drivers can depart in any order).
const stripBays=new WeakMap();

function occupied(loads,anchor) {
  const count=loads.get(anchor)||0;
  const entry=stripBays.get(loads)?.get(anchor);
  // A plain count supplied without individual bookings fills from bay 0.
  return entry?.count===count ? entry.mask : (1<<Math.min(count,KNOBS.PARKING_STRIP_SPACES))-1;
}

export function stripBayFree(loads,{anchor,bay}) {
  return Number.isInteger(bay) && bay>=0 && bay<KNOBS.PARKING_STRIP_SPACES &&
    !(occupied(loads,anchor)&(1<<bay));
}

export function bookVisitor(loads,slot) {
  if (!slot) return false;
  const count=(loads.get(slot.anchor)||0)+1;
  if (slot.strip) {
    if (!stripBayFree(loads,slot)) return false;
    let bays=stripBays.get(loads);
    if (!bays) stripBays.set(loads,bays=new Map());
    bays.set(slot.anchor,{count,mask:occupied(loads,slot.anchor)|(1<<slot.bay)});
  }
  loads.set(slot.anchor,count);
  return true;
}
