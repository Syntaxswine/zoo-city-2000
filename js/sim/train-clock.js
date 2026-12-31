// The renderer and level-crossing gates use the same distance along
// the same timetables. No drawing state, frame accumulation or RNG here.
import { GAP, PAD, LEAD, ARC, HEADWAY } from "./rail-fleet.js";
import { boulevardMap, section } from "../boulevards.js";
import { KNOBS } from "./rules.js";
const mod = (n,d) => (n%d+d)%d;
const FIRST_STOP = 1.35;

// The centreline in each tile is either straight or tangent to a quarter
// circle. Short straight ends guarantee that a reversing train at a fork
// is in exactly the same place when it changes to the next branch.
function track(path, world, loop, span) {
  const w = world.w, n=world.rail.length, pieces = [], stops = [];
  let length = 0;
  for (let j = 0; j < path.length; j++) {
    const i = path[j], prev = path[j-1] ?? (loop ? path.at(-1) : null);
    const next = path[j+1] ?? (loop ? path[0] : null);
    const a = prev == null ? next%n-i%n : i%n-prev%n, b = next == null ? a : next%n-i%n;
    const junction=world.road[i] && boulevardMap(world)[i];
    const len = a === b ? 1 : 2*LEAD + ARC;
    pieces.push({i, crossing:junction ? section(world,i,junction).filter(t=>world.rail[t]) : null, start:length, ax:a%w, ay:Math.trunc(a/w), bx:b%w, by:Math.trunc(b/w), bend:a!==b});
    if ((i>=n ? world.elevated[i-n] : world.rail[i]) === 2)
      stops.push({ i, at:length + (len+span)/2, index:j });
    length += len;
  }
  if (loop) stops.push({i:path[0], at:length + stops[0].at});
  else {
    const first=.5-PAD+span, last=length-.5+PAD;
    stops[0].at=first;
    stops.at(-1).at=last;
    // If a platform is closer to a terminal than half the fleet length,
    // slide the stops together so no carriage rolls past the buffers.
    for (let k=1;k<stops.length-1;k++) {
      const t=(stops[k].at-span/2-.5)/(length-1);
      stops[k].at=first+t*(last-first);
    }
  }
  return { pieces, length, stops, loop };
}

export function locate(path, s) {
  const parts = path.pieces;
  let lo = 0, hi = parts.length;
  while (lo + 1 < hi) {
    const mid = (lo+hi) >> 1;
    if (parts[mid].start <= s) lo = mid;
    else hi = mid;
  }
  return lo;
}

// On single track the trains run in sequence and reverse together, so
// they can never meet head-on. A ring shares the open space evenly.
// All engines on one line read the same curves and station timetable.
export function timetable(world,net,calendar) {
  const {paths,loop,running,limit}=net;
  if (net.shifts) {
    // Each engine clears the whole single-track block before the next
    // dispatch. All clocks seek to the same part of this roster on load.
    const trains=running.map(cars=>{
      const roster=calendar && { calls:[] };
      const tr=timetable(world,{...net,shifts:false,running:[cars]},roster)[0];
      if (calendar) {
        for (const call of roster.calls) calendar.calls.push({...call,at:calendar.period+call.at});
        calendar.period+=tr.period;
      }
      return tr;
    });
    const cycle=trains.reduce((t,tr)=>t+tr.period,0);
    let offset=0;
    return trains.map((tr,index)=>{
      const start=offset;
      offset+=tr.period;
      let time=0,inService=index===0;
      const seek=at=>{
        const phase=mod(at,cycle)-start;
        inService=phase>=0 && phase<tr.period;
        if (inService) tr.seek(phase);
        time=at;
      };
      return {index,cars:tr.cars,centre:tr.centre,seek,advance:dt=>seek(time+dt),
        reserve(...args){if(inService) tr.reserve(...args);},
        get time(){return time;},get inService(){return inService;},
        get at(){return inService?tr.at:null;},get next(){return tr.next;},
        get path(){return tr.path;},get reverse(){return tr.reverse;},
        get dwell(){return tr.dwell;},get step(){return tr.step;}};
    });
  }
  const length=running.reduce((a,n)=>a+n*GAP,0);
  // Leave over half the line for travel where possible, so the whole
  // fleet can pass a central yard before the return trip. On short lines
  // retain safe separation even when this reduces the distance travelled.
  const gap=loop ? (limit-length)/running.length
    : running.length===1 ? 0 : Math.max(HEADWAY,(.45*limit-length)/(running.length-1));
  const span=loop ? GAP : length+gap*(running.length-1);
  const runs=paths.map(p=>track(p,world,loop,span));
  let offset=0;
  return running.map((cars,index)=>{
    // Simultaneous engines share each departure. A shift has its own.
    const train=service(world,runs,loop,span,offset,cars,index,index===0 && calendar);
    offset+=cars*GAP+gap;
    return train;
  });
}

// Exact departures in one repeating cycle, in seconds from street time
// zero. Track ids here include the upper layer, just like the trains.
export function departureTimes(world,net) {
  const calendar={period:0,calls:[]};
  if (net.running?.length) timetable(world,net,calendar);
  return calendar;
}

function service(world,runs,loop,span,offset,cars,index,calendar) {
  let leg = 0, path = runs[0], stop = 0, reverse = false;
  let dwell = FIRST_STOP, clock = 0, distance = path.stops[0].at, odometer = 0;
  let time=0;
  const head = () => distance - (reverse ? span-offset-cars*GAP : offset);
  const centre = k => head() - (reverse ? cars-Number(k) : Number(k))*GAP;
  // Skip whole circuits when a saved town is opened years after a line
  // was built. The first dwell is different from later station calls.
  let period=0;
  for (const [run,p] of runs.entries()) for (let j=1;j<p.stops.length;j++) {
    if (calendar) {
      const stop=p.stops[j-1];
      const onward=p.pieces[(stop.index+1)%p.pieces.length].i;
      calendar.calls.push({station:stop.i,onward,next:p.stops[j].i,at:FIRST_STOP+period,run,index:stop.index});
    }
    const dist=p.stops[j].at-p.stops[j-1].at;
    const v=Math.min(KNOBS.RIDE_SPEED*.72,Math.sqrt(dist*3.1));
    period+=dist/v+v/3.1+(!loop && j===p.stops.length-1 ? 1.58 : 1.04);
  }
  if (!loop && runs.length%2) {
    if (calendar) for (const call of calendar.calls.slice())
      calendar.calls.push({...call,at:period+call.at});
    period*=2;
  }
  if (calendar) calendar.period=period;
  function seek(at) {
    time=0; leg=0; path=runs[0]; stop=0; reverse=false;
    dwell=FIRST_STOP; clock=0; distance=path.stops[0].at; odometer=0;
    advance(at<FIRST_STOP ? at : FIRST_STOP+mod(at-FIRST_STOP,period));
    time=at;
  }

  function advance(dt) {
    time+=dt;
    while (dt > 1e-9) {
      if (dwell > 0) {
        const d = Math.min(dt,dwell);
        dwell -= d; dt -= d;
        continue;
      }
      // Symmetric acceleration and braking, with a constant speed centre
      // section on longer journeys. Short hops turn into a triangle.
      const a = path.stops[stop], b = path.stops[stop+1], span = b.at - a.at;
      const accel = 3.1, speed = Math.min(KNOBS.RIDE_SPEED*.72, Math.sqrt(span*accel));
      const ramp = speed/accel, duration = span/speed + ramp;
      const used = Math.min(dt,duration-clock);
      dt -= used; clock += used;
      const pos = clock < ramp ? a.at + .5*accel*clock*clock
        : clock <= duration-ramp ? a.at + (clock-ramp/2)*speed
        : b.at - .5*accel*(duration-clock)**2;
      odometer += (pos-distance)*(reverse ? -1 : 1);
      distance = pos;
      if (clock >= duration - 1e-9) {
        clock = 0; stop++;
        dwell = 1.04;
        if (stop === path.stops.length - 1) {
          if (!loop) { reverse = !reverse; dwell = 1.58; }
          leg = (leg+1) % runs.length;
          path = runs[leg]; stop = 0; distance = path.stops[0].at;
        }
      }
    }
  }

  function reserve(closed,occupied=null,headings=null) {
    // Let approaching cars clear the road before the train arrives.
    const leading=head(), a=leading-cars*GAP-.92;
    const b=leading+Math.min(path.stops[stop+1].at-distance+.92,dwell>.7 ? .92 : 3.35);
    const pieces = path.pieces;
    let k = locate(path,path.loop ? mod(a,path.length) : a);
    let cycle = path.loop ? Math.floor(a/path.length) : 0;
    for (let n = 0; n < pieces.length; n++) {
      const seg = pieces[k];
      if (!seg || seg.start+cycle*path.length > b) break;
      if (world.road[seg.i]) {
        if (seg.crossing) for (const i of seg.crossing) closed.add(i);
        else closed.add(seg.i);
        const start=seg.start+cycle*path.length;
        // A reserved tile can still be several metres ahead of the cab.
        // Test the centre of the crossing against the length of the train.
        const cross=start+.5;
        if (occupied && cross<=leading+.43 && cross>=leading-cars*GAP-.43) {
          occupied.add(seg.i);
          headings?.set(seg.i,seg.ax+seg.ay*world.w);
        }
      }
      if (++k === pieces.length && path.loop) { k = 0; cycle++; }
    }
  }

  return {
    advance, seek, reserve, centre, cars, index, period:period+FIRST_STOP, inService:true,
    get path() { return path; }, get reverse() { return reverse; },
    get dwell() { return dwell; }, get time() { return time; },
    get step() { return mod(Math.floor(odometer*16),8); },
    get at() { return dwell > 0 ? path.stops[stop].i : null; },
    get next() { return path.stops[stop+1].i; },
  };
}
