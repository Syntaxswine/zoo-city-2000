// Time in seconds of simulated street life, shared by the pedestrian
// clock, the street renderer and the signal posts. The final second
// of WALK clears the carriageway before motorists get their turn.
import { KNOBS } from "./rules.js";
import { ROAD } from "./world.js";
import { hash01 } from "./rng.js";
import { isRiskTaker } from "./risk.js";
import { railNetwork } from "./rail-fleet.js";
import { timetable } from "./train-clock.js";
import { boulevardMap } from "../boulevards.js";

export const MONTH=KNOBS.MONTH_SECONDS, CYCLE=4*MONTH, WALK=2.15;
export const chance=(key,tile,salt)=>(hash01(key,tile,salt)+1)%1;
export const streetTime=(w,fraction=0)=>(w.tick+fraction)*MONTH;
// An upper deck has its own layer. It casts a shadow but never closes
// a road. A station, bridge or tunnel cannot be a level crossing either.
export const atGrade=(w,i)=>w.rail[i]===1 && w.road[i]===ROAD.ROAD && !w.wall[i];

export function marked(w,i) {
  if (w.road[i]!==ROAD.ROAD || w.rail[i] || w.wall[i] || w.flooded[i] || w.burning[i]) return false;
  const x=i%w.w, n=!!w.road[i-w.w], s=!!w.road[i+w.w];
  const e=x<w.w-1 && !!w.road[i+1], b=x>0 && !!w.road[i-1];
  if (n+s+e+b<3) return false;
  // The seam between parallel strips isn't an intersection.
  const inward=boulevardMap(w)[i]&15;
  if (inward&5) return n && !(inward&1) || s && !(inward&4);
  if (inward&10) return e && !(inward&2) || b && !(inward&8);
  return true;
}
export const walkLight=time=>time%CYCLE<WALK;
export const stopCars=time=>time%CYCLE<WALK+.32 || time%CYCLE>CYCLE-.38;

// Timed warning and occupancy are separate. Walking past a bell does
// not mean being hit by a train. Only active service paths count.
const forecasts=new WeakMap();
const HZ=8;
function forecast(w) {
  let o=forecasts.get(w);
  if (o && o.tick===w.tick && o.revision===w._roadRevision && o.edits===w.log.length &&
      o.state===w.infrastructure) return o;
  const graph=railNetwork(w), active=new Set(), frames=[], arrivals=[];
  const trains=[];
  for (const net of graph.lines) if (net.running?.length) {
    let crossing=false;
    for (const path of net.paths) for (const i of path) {
      active.add(i);
      if (w.road[i]) crossing=true;
    }
    if (crossing) trains.push(...timetable(w,net));
  }
  // Include one frame of history so a leading wheel reaching a road
  // on the stroke of a new month can be distinguished from a coach.
  const first=w.tick ? -1 : 0;
  let prev;
  for (const engine of trains) engine.seek(streetTime(w)+first/HZ);
  if (trains.length) for (let k=first;k<=HZ*(MONTH+2);k++) {
    const closed=new Set(), occupied=new Set(), headings=k>=0 && k<HZ*MONTH ? new Map() : null;
    for (const engine of trains) {
      engine.reserve(closed,occupied,headings);
      engine.advance(1/HZ);
    }
    // Record one encounter with the leading end, never a fresh roll
    // against each coach. Both the bell and the physical overlap must be
    // on this train's timetable. The clock is independent of drawing.
    if (prev && headings) for (const tile of occupied) {
      if (atGrade(w,tile) && prev.closed.has(tile) && !prev.occupied.has(tile))
        arrivals.push({tile,at:k/HZ,heading:headings.get(tile)});
    }
    prev={closed,occupied};
    if (k>=0) frames.push(prev);
  }
  o={tick:w.tick,revision:w._roadRevision,edits:w.log.length,state:w.infrastructure,active,frames,arrivals};
  forecasts.set(w,o);
  return o;
}
export function trainArrivals(w) {
  // Avoid a network build on the common maps with a starter spur only.
  for (let i=w.rail.indexOf(1);i>=0;i=w.rail.indexOf(1,i+1))
    if (atGrade(w,i)) return forecast(w).arrivals;
  return [];
}
export function operatingTrack(w,i) {
  return !!w.rail[i] && forecast(w).active.has(i);
}
export function gateAt(w,i,at) {
  const frame=forecast(w).frames[Math.max(0,Math.round(at*HZ))];
  return frame?.occupied.has(i) ? 2 : frame?.closed.has(i) ? 1 : 0;
}
export function driverRisk(w,i) {
  return Math.min(1,(w.traffic[i]||0)/22);
}
// Use the same trip and probability for a visible driver and for
// off-screen encounters. Refreshing the camera never rerolls a light.
export function impatient(w,i,trip,tick=w.tick) {
  if (!trip || trip.scheduled) return false;
  const pressure=driverRisk(w,i);
  const bold=isRiskTaker(w,trip.driverId);
  if (!bold && pressure<=.22) return false;
  const threshold=bold ? .35+.53*pressure : .12+.43*pressure;
  return chance(trip.origin^w.seedNum,i,0x4837+tick)<threshold;
}

// A resident makes one decision at the kerb. A law-abiding walker
// who has already waited cannot flip to jaywalking on the next tick.
export function crossingChoice(w,id,i) {
  if (w.road[i]!==ROAD.ROAD || w.wall[i] || w.burning[i] || w.flooded[i] || w.rubble[i]) return 0;
  const roll=chance(id^w.seedNum,i,0x42b1);
  const bold=isRiskTaker(w,id);
  if (w.rail[i]) return roll<(bold ? .30 : .07) ? 2 : 1;
  if (marked(w,i)) return roll<(bold ? .42 : .10) ? 2 : 1;
  // A short cut across an unmarked block. Most pedestrians stay
  // on their pavement the entire length of this block.
  return roll<(bold ? .105 : .024) ? 2 : 0;
}
export function waitForPassage(w,i,at,speed) {
  if (!w.rail[i]) {
    const phase=(streetTime(w)+at)%CYCLE;
    return phase<Math.max(.38,WALK-.94/speed) ? 0 : CYCLE-phase;
  }
  if (!operatingTrack(w,i)) return 0;
  const clear=Math.ceil(.94/speed*HZ);
  for (let k=0;k<=HZ*MONTH;k++) {
    let ok=true;
    for (let j=0;j<=clear;j++) if (gateAt(w,i,at+(k+j)/HZ)) { ok=false; break; }
    if (ok) return k/HZ;
  }
  return MONTH;
}
