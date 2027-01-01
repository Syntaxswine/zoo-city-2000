// A group of motor courts can share a street gate. Derive the private
// driveways from the civic grid, never by adding edges to public roads.
import { CIVIC, ROAD, TERRAIN, inBounds } from "./world.js";
import { KNOBS } from "./rules.js";
import { tunnelAxis } from "./reach.js";
import { elevatedAnchor } from "./elevated.js";

const faces = [[0,1],[-1,0],[0,-1],[1,0]];
const clear = (w,i) => !w.burning[i] && !w.flooded[i] && !w.rubble[i];
const frontage = (w,i) => w.road[i]===ROAD.ROAD && !w.wall[i] && !w.rail[i] && clear(w,i);
export const lotSpaces = entry => entry?.court?.group.lots>1 ? KNOBS.PARKING_LINKED_SPACES : KNOBS.PARKING_SPACES;

// Prefer a connected frontage to an isolated stub when several streets
// touch the site. Keep the preview local, even in a map full of roads.
function reach(w,gate,limit=KNOBS.PARKING_WALK) {
  const seen = new Set([gate]), queue = [gate];
  let head = 0;
  for (let d=0; d<limit && head<queue.length; d++) {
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

function usable(w,anchor,side) {
  if (!Number.isInteger(anchor) || anchor<0 || (side!==1 && side!==3) ||
      !inBounds(w,anchor%w.w+side-1,Math.floor(anchor/w.w)+side-1)) return false;
  for (let dy=0;dy<side;dy++) for (let dx=0;dx<side;dx++) {
    if (!clear(w,anchor+dy*w.w+dx)) return false;
  }
  return true;
}

// One opening per uninterrupted length of paved kerb. Use the middle
// wherever possible, including on a wide street. A short end-on road
// can also meet the first or last tile without touching the middle.
function frontages(w,anchor,side) {
  const x=anchor%w.w, y=Math.floor(anchor/w.w), centre=side>>1;
  const gates=[];
  for (let facing=0;facing<4;facing++) {
    const [sx,sy]=faces[facing];
    const u=x+centre+sx*(centre+1), v=y+centre+sy*(centre+1);
    for (const offset of side===1 ? [0] : [0,-1,1]) {
      const gx=u+sy*offset, gy=v-sx*offset, gate=gx+gy*w.w;
      if (!inBounds(w,gx,gy) || !frontage(w,gate)) continue;
      gates.push({anchor,gate,facing,offset});
      if (!offset) break;
    }
  }
  // This chooses the default orientation only. Every opening stays live.
  if (gates.length>1) {
    const scores=gates.map(g=>reach(w,g.gate));
    let best=0;
    for (let k=1;k<gates.length;k++)
      if (scores[k]>scores[best] || (scores[k]===scores[best] && !gates[k].offset && gates[best].offset)) best=k;
    if (best) gates.unshift(...gates.splice(best,1));
  }
  return gates;
}

function primary(g) {
  return g ? {gate:g.gate,facing:g.facing} : null;
}

export function parkingEntrances(entry) {
  return entry?.court?.group.entrances ?? (entry ? [entry] : []);
}

// A 3×3 neighbour shares at least one tile of edge, including staggered
// rows. Check the anchors so a corner, a strip or a private spot can't link.
function *neighbours(w,a,preview) {
  const x=a%w.w, y=Math.floor(a/w.w);
  for (let face=0;face<4;face++) {
    const [dx,dy]=faces[face];
    for (const shift of [0,-1,1,-2,2]) {
      const u=x+3*dx+shift*dy, v=y+3*dy+shift*dx;
      if (!inBounds(w,u,v)) continue;
      const b=u+v*w.w;
      if (b===preview || w.civic[b]===CIVIC.PARKING || w.civic[b]===CIVIC.PUBLIC_PARKING)
        yield [b,(face+2)%4];
    }
  }
}

// Locate kerb cuts in the same rotating coordinates as the lane stripes.
// Three bits per face from low to high local x (or y on the sides).
function openings(gates,facing) {
  let mask=0;
  for (const g of gates) {
    const edge=(g.facing-facing)&3;
    const offset=edge>=2 ? -g.offset : g.offset;
    mask|=1<<(3*edge+offset+1);
  }
  return mask;
}

// Build a default route from the nearest street and a single directory of
// all the entrances in each connected block. No gate-by-lot routing table.
export function parkingLots(w,preview) {
  const lots=new Map(), roads=new Map(), queue=[], stubs=[];
  function seed(a) {
    if (!usable(w,a,3)) return;
    const gates=frontages(w,a,3);
    if (!gates.length) return;
    roads.set(a,gates);
    if (reach(w,gates[0].gate,1)===1) stubs.push(a);
    else { lots.set(a,primary(gates[0])); queue.push(a); }
  }
  for (const code of [CIVIC.PARKING,CIVIC.PUBLIC_PARKING]) {
    for (let a=w.civic.indexOf(code);a>=0;a=w.civic.indexOf(code,a+1)) seed(a);
  }
  if (preview!=null && w.civic[preview]!==CIVIC.PARKING && w.civic[preview]!==CIVIC.PUBLIC_PARKING) seed(preview);
  function connect() {
    for (const a of queue) {
      const door=lots.get(a), gates=roads.get(a) ?? [];
      const links=Array.from(neighbours(w,a,preview)).filter(([b])=>usable(w,b,3));
      // Preserve the original eight-bay forecourt and ticket office
      // where the only approach is straight into the central aisle.
      if (!links.length && gates.length===1 && !gates[0].offset) continue;
      const parent=door.court?.parent ?? null;
      const court=door.court={anchor:a,facing:door.facing,parent,depth:parent ? parent.depth+1 : 0,
        street:parent ? null : door.gate,openings:openings(gates,door.facing),edges:0};
      for (const [b,from] of links) {
        // The two halves of a divider must agree even on a short overlap.
        const edge=(from+2-door.facing)&3;
        const sx=b%w.w-a%w.w, sy=Math.floor(b/w.w)-Math.floor(a/w.w);
        const [dx,dy]=faces[door.facing], along=sx*dx+sy*dy;
        const offset=edge%2 ? along : sx*dy-sy*dx;
        const shared=offset<0 ? 7>>-offset : (7<<offset)&7;
        court.edges |= shared<<(edge*3);
        if (lots.has(b)) continue;
        const facing=along<0 ? door.facing : (door.facing+2)&3;
        lots.set(b,{gate:door.gate,facing,court:{parent:court}});
        queue.push(b);
      }
    }
    queue.length=0;
  }
  connect();
  for (const a of stubs) if (!lots.has(a)) { lots.set(a,primary(roads.get(a)[0])); queue.push(a); }
  connect();
  // Two independently road-facing lots still share the entire block.
  for (const [start,{court}] of lots) {
    if (!court || court.group) continue;
    const group=court.group={lots:0,entrances:[]};
    const block=[start];
    for (const a of block) {
      group.lots++;
      if (roads.has(a)) group.entrances.push(...roads.get(a));
      for (const [b] of neighbours(w,a,preview)) {
        const other=lots.get(b)?.court;
        if (!other || other.group) continue;
        other.group=group;
        block.push(b);
      }
    }
    group.gateKey=group.entrances.map(e=>e.gate).join(",");
  }
  return lots;
}

// Only a selected trip needs an alternate private path. Walk back from
// the bay to the chosen road, then rebuild that chain with the same fixed
// bay orientations, even if we now enter from the side or the far end.
export function parkingVia(w,lots,anchor,gate) {
  const entry=lots.get(anchor);
  if (entry?.gate===gate) return entry;
  const group=entry?.court?.group;
  if (!group) return null;
  const starts=new Set(group.entrances.filter(e=>e.gate===gate).map(e=>e.anchor));
  if (!starts.size) return null;
  const next=new Map([[anchor,null]]), queue=[anchor];
  for (const a of queue) {
    if (starts.has(a)) {
      let parent=null, depth=0;
      for (let i=a;i!=null;i=next.get(i)) {
        parent={...lots.get(i).court,parent,depth:depth++,street:i===a ? gate : null};
      }
      return {gate,facing:entry.facing,court:parent};
    }
    for (const [b] of neighbours(w,a)) {
      if (next.has(b) || lots.get(b)?.court?.group!==group) continue;
      next.set(b,a);
      queue.push(b);
    }
  }
  return null;
}

export function parkingGate(w,anchor,side=3) {
  if (!usable(w,anchor,side)) return null;
  if (side===1) return primary(frontages(w,anchor,side)[0]);
  if (neighbours(w,anchor).next().done) {
    const gates=frontages(w,anchor,side);
    if (!gates.length || (gates.length===1 && !gates[0].offset)) return primary(gates[0]);
  }
  // Include the unbuilt lot in the same search as completed sites.
  return parkingLots(w,anchor).get(anchor) ?? null;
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
