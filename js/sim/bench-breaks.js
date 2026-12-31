// Voluntary stops on an ordinary walk. Decide who can sit for the whole
// city together, even if only a few of these walkers are currently drawn.
import { BENCH_OFFSET, plazaLayout, nearbyBenches } from "../plaza-layout.js";
import { boulevardMap } from "../boulevards.js";
import { ROAD } from "./world.js";
import { chance, crossingChoice, marked, MONTH, streetTime } from "./signals.js";

const EPS=1e-7;
function open(w,i) {
  return !w.flooded[i] && !w.burning[i] && !w.rubble[i];
}

// A seat can be on the path or just beside it. On a straight street
// only step outwards from the actual kerb. Never cross traffic for a rest.
function seatAt(w,layout,path,k,back,id) {
  const tile=path[k];
  if (!w.plazaCover[tile] || !open(w,tile)) return null;
  if (w.footpath[tile]) {
    if (layout.benches.has(tile)) return tile;
    for (const step of [-1,1,-w.w,w.w]) {
      const j=tile+step;
      if (j===path[k-1] || j===path[k+1] || !layout.benches.has(j) || !open(w,j)) continue;
      if (Math.abs(j%w.w-tile%w.w)<=1) return j;
    }
  } else if (w.road[tile]===ROAD.ROAD && !w.rail[tile] && !w.wall[tile] &&
      !marked(w,tile) && !boulevardMap(w)[tile]) {
    const d=back ? -1 : 1, heading=path[k+d]-tile;
    if (tile-path[k-d]!==heading || !w.road[path[k-d]] || !w.road[path[k+d]]) return null;
    // Match the side changes on the rendered walk (including jaywalking).
    let side=1;
    for (let j=back ? path.length-2 : 1; d*(k-j)>=0; j+=d) {
      const i=path[j];
      if (w.rail[i] || marked(w,i)) side=1;
      else if (crossingChoice(w,id,i)===2) side=-side;
    }
    const j=tile+side*(Math.abs(heading)===1 ? heading*w.w : -Math.sign(heading));
    if (Math.abs(j%w.w-tile%w.w)<=1 && layout.benches.has(j) && open(w,j)) return j;
  }
  return null;
}

// Choose a single stopping point per leg. Most months never look beyond
// the one or two tile centres the resident actually passes this month.
function opportunity(w,layout,walk,id,stroll) {
  const {path,speed,start,stop,held}=walk, last=path.length-1;
  if (last<5) return null;
  const duration=last/speed, back=start>duration;
  const pos=(back ? 2*duration+stop-start : start)*speed;
  const d=back ? -1 : 1, first=d*Math.ceil(d*pos-EPS);
  const steps=(MONTH-held)*speed;
  const roll=id^w.seedNum, leg=2*walk.cycle+Number(back);
  const rate=Math.min(.83,.26+.032*(last-5)+(stroll ? .14 : 0)+(speed<1 ? .12 : 0));
  if (chance(roll,leg,0x685d)>=rate) return null;
  for (let k=first;d*(k-pos)<steps-EPS;k+=d) {
    if (k<2 || k>last-2 || !w.plazaCover[path[k]]) continue;
    const seat=seatAt(w,layout,path,k,back,id);
    if (seat==null) continue;
    // Spread the stops along a furnished avenue instead of always
    // sending the whole neighbourhood to the first available bench.
    const choices=[];
    for (let p=2;p<=last-2;p++) if (w.plazaCover[path[p]] && seatAt(w,layout,path,p,back,id)!=null) choices.push(p);
    if (k!==choices[Math.floor(chance(roll,leg,0xb123)*choices.length)]) continue;
    let at=Math.max(0,d*(k-pos)/speed);
    for (const wait of walk.stops||[]) if (wait.at<=at+EPS) at+=wait.end-wait.at;
    if (at>=MONTH-EPS) continue;
    const tile=path[k], startAt=streetTime(w)+at;
    const resting=chance(roll,leg,0x4c11)<.5;
    const sit=(resting ? 2.8 : 4.6)+chance(roll,leg,0x61ab)*2.4;
    const release=startAt+2*((seat===tile ? 0 : 1)+BENCH_OFFSET)/speed+sit;
    return {id,seat,tile,k,back,resting,startAt,release,from:path[0],to:path[last]};
  }
  return null;
}

function continuing(w,layout,walk,visit) {
  const {path,speed,stop,start}=walk;
  const {id,k,seat,tile,back,from,to}=visit;
  if (visit.release<=streetTime(w)+EPS || path[0]!==from || path.at(-1)!==to ||
      path[k]!==tile || k<2 || k>path.length-3) return false;
  const pos=(back ? 2*(path.length-1)/speed+stop-start : start)*speed;
  return Math.abs(pos-k)<EPS && seatAt(w,layout,path,k,back,id)===seat;
}

export function scheduleBreaks(w,batch,routines,planFor) {
  const layout=plazaLayout(w), busy=new Set(), passengers=new Set(), arrivals=[];
  const now=streetTime(w);
  function reserve(visit) {
    if (busy.has(visit.seat)) return;
    busy.add(visit.seat);
    const at=Math.max(0,visit.startAt-now), end=Math.min(MONTH,visit.release-now);
    const pause={...visit,at,end,bench:true};
    batch.breaks.set(visit.id,pause);
    const {path,speed,stop}=batch.plans.get(visit.id);
    planFor(visit.id,path,speed,stop,pause);
  }
  for (const {c,path,speed,stop,stroll} of routines) {
    const id=c.id, walk=planFor(id,path,speed,stop);
    if (walk.times) {
      // Keep space for passengers already waiting or due this month.
      for (const stop of walk.stops||[]) if (stop.train)
        for (const seat of nearbyBenches(w,stop.tile)) passengers.add(seat.i);
      continue;
    }
    const visit=w.safety.rests?.[id];
    if (visit) {
      if (continuing(w,layout,walk,visit)) reserve(visit);
      continue;
    }
    const request=opportunity(w,layout,walk,id,stroll);
    if (request) arrivals.push(request);
  }
  arrivals.sort((a,b)=>a.startAt-b.startAt || a.id-b.id);
  for (const visit of arrivals) if (!passengers.has(visit.seat)) reserve(visit);
}

// Only unfinished breaks need a record. Crossing waits store the elapsed
// part as usual, so resuming or bulldozing never rewinds the walker.
export function pendingBreaks(w,breaks) {
  let pending;
  for (const {at,end,bench,...visit} of breaks.values()) {
    if (visit.release>=streetTime(w)+MONTH-EPS) (pending??={})[visit.id]=visit;
  }
  return pending;
}
