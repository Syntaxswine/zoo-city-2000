// Both a municipal lot and a residential space have one central gate.
// Placement, the completed building and route planning use the same test.
import { CIVIC, ROAD, inBounds } from "./world.js";
import { KNOBS } from "./rules.js";
import { tunnelAxis } from "./reach.js";

const faces = [[0,1],[-1,0],[0,-1],[1,0]];
const clear = (w,i) => !w.burning[i] && !w.flooded[i] && !w.rubble[i];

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
    if (w.road[gate]!==ROAD.ROAD || w.wall[gate] || w.rail[gate] || !clear(w,gate)) continue;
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
  for (let a=w.civic.indexOf(CIVIC.PARKING);a>=0;a=w.civic.indexOf(CIVIC.PARKING,a+1)) {
    const entry = parkingGate(w,a);
    if (entry) lots.set(a,entry);
  }
  return lots;
}
