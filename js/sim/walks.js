// A routine walk has the same clock and street in the simulation and on
// screen. The camera samples these trips. It never decides who took one.
import { crossingChoice, waitForPassage, MONTH } from "./signals.js";
import { boardingPlaces, trainStop } from "./train-wait.js";
import { scheduleBreaks } from "./bench-breaks.js";
import { KNOBS } from "./rules.js";
import { DECORATION, ZONE, absent, isWalkway } from "./world.js";
import { crossable } from "./reach.js";
import { activeVisit, approach, scheduleParks } from "./parks.js";
import { walkDoorsOf, RIDE, TILE } from "./fields.js";
import { SPECIES_BY_ID } from "./species.js";

export const JOB_STAND = 1.5, HOME_STAND = 1, STROLL_STAND = 3;
export function walkSpeed(species, age) {
  return (species === "tortoise" ? .5 : 1) * (age === "cub" ? .9 : age === "elder" ? .7 : 1);
}

// A shopping stroll uses a shared road field. Park trips have their
// own scheduled paths, so nobody walks to a full park and stops outside.
const streets = new WeakMap();
function destinations(world) {
  const { w, h, road, tier, zone } = world;
  const dist = new Uint8Array(w * h).fill(255);
  const queue = new Int32Array(w * h);
  let tail = 0;
  const goal = i => zone[i] === ZONE.C && tier[i] > 0;
  for (let i = 0; i < road.length; i++) {
    if (!isWalkway(world,i)) continue;
    if (goal(i-w) || (i%w !== w-1 && goal(i+1)) || goal(i+w) || (i%w && goal(i-1))) {
      dist[i] = 0;
      queue[tail++] = i;
    }
  }
  function visit(i,j,d) {
    if (dist[j] === 255 && isWalkway(world,j) && crossable(world,i,j)) {
      dist[j] = d;
      queue[tail++] = j;
    }
  }
  for (let k = 0; k < tail; k++) {
    const i = queue[k], d = dist[i]+1;
    if (d > KNOBS.COMMUTE_MAX) break;
    visit(i,i-w,d);
    if (i%w !== w-1) visit(i,i+1,d);
    visit(i,i+w,d);
    if (i%w) visit(i,i-1,d);
  }
  return dist;
}

// One car belongs to one driver, even in a crowded household.
const errands=new WeakMap();
export function setErrands(world,plans) {
  if (plans?.size) errands.set(world,plans);
  else errands.delete(world);
}
export function strollPath(world, home, id) {
  const trip=errands.get(world)?.get(id);
  if (trip) return trip.length>1 ? trip : null;
  if (home < 0) return null;
  const { w, h, tick, log } = world;
  let s = streets.get(world);
  if (!s || s.tick !== tick || s.edits !== log.length || s.revision !== world._roadRevision) {
    s = { tick, edits:log.length, revision:world._roadRevision, seen:new Uint8Array(w*h), doors:new Map(), paths:new Map() };
    streets.set(world,s);
  }
  if (!s.doors.has(home)) {
    const doors=walkDoorsOf(world,home,s.seen);
    let best=doors[0];
    if (doors.length>1 && world._hasFootpaths) {
      const dist=s.shops ??= destinations(world);
      for (const j of doors) if (dist[j]<dist[best]) best=j;
    }
    s.doors.set(home,best);
  }
  let i = s.doors.get(home);
  if (i == null) return null;
  const key = i;
  if (s.paths.has(key)) return s.paths.get(key);
  const dist = s.shops ??= destinations(world);
  const path = [i];
  if (dist[i] !== 255) {
    while (dist[i]) {
      const d = dist[i]-1;
      i = dist[i-w] === d && crossable(world,i,i-w) ? i-w
        : i%w !== w-1 && dist[i+1] === d && crossable(world,i,i+1) ? i+1
        : dist[i+w] === d && crossable(world,i,i+w) ? i+w : i-1;
      path.push(i);
    }
  }
  const result = path.length > 1 ? path : null;
  s.paths.set(key,result);
  return result;
}

// Most paths are ordinary roads. Only a rail trip needs a timetable for
// its nonuniform steps. Cache it against the immutable commute path.
const timetables = new WeakMap();
function stations(path) {
  if (timetables.has(path)) return timetables.get(path);
  let times = null;
  if (path.some(p => p & RIDE)) {
    times = new Float64Array(path.length);
    for (let i=1; i<path.length; i++) {
      times[i] = times[i-1] + (((path[i-1] | path[i]) & RIDE) ? 1 / KNOBS.RIDE_SPEED : 1);
    }
  }
  timetables.set(path,times);
  return times;
}

// Stagger departures by citizen, without consuming randomness or storing
// a second position. A saved month resumes at the same point in the trip.
export function phaseAt(tick, id, period) {
  const offset = (Math.imul(id,0x9e3779b1) >>> 0) / 4294967296;
  return (tick * KNOBS.MONTH_SECONDS + offset * period) % period;
}

export function walkClock(path, speed, stop) {
  const times = stations(path);
  const duration = (times ? times[times.length-1] : path.length-1) / speed;
  return { times, duration, period:2*duration + stop + HOME_STAND };
}

// Keep a saved offset only for residents who have paused along the trip.
// The same interval is sampled by the animator, tree memory and accidents.
export function streetPhase(world,id,period) {
  const held=world.safety?.waits[id]||0;
  const t=phaseAt(world.tick,id,period)-held%period;
  return t<0 ? t+period : t;
}

export function timeWalking(plan,elapsed) {
  let t=elapsed;
  for (const pause of plan?.stops||[]) {
    t-=Math.max(0,Math.min(pause.end,elapsed)-pause.at);
  }
  return t;
}

// Seat assignments and street encounters must use the same residents,
// including those whose home is outside the current viewport.
export function* routineWalks(world) {
  for (const c of world.citizens) {
    if (c.dead || c.home<0 || c.onLeave || c.parkTrip || absent(world,c)) continue;
    const years=Math.floor((world.tick-c.born)/12);
    if (years<KNOBS.ADULT_AGE) continue;
    const stroll=c.stale || !(c.path?.length>1);
    const path=stroll ? strollPath(world,c.home,c.id) : c.path;
    if (!path) continue;
    const age=years>=SPECIES_BY_ID[c.species].retire ? "elder":"adult";
    yield {c,path,age,stroll,speed:walkSpeed(c.species,age),stop:stroll ? STROLL_STAND : JOB_STAND};
  }
}

const trips=new WeakMap();
function walkBatch(world) {
  let batch=trips.get(world);
  if (!batch || batch.tick!==world.tick || batch.edits!==world.log.length ||
      batch.revision!==world._roadRevision || batch.plaza!==world._plazaRevision ||
      batch.state!==world.infrastructure || batch.safety!==world.safety) {
    batch={tick:world.tick,edits:world.log.length,revision:world._roadRevision,plaza:world._plazaRevision,
      state:world.infrastructure,safety:world.safety,plans:new Map(),breaks:new Map(),
      hasSeats:!!world.decoration?.includes(DECORATION.BENCH)};
    trips.set(world,batch);
    if (batch.hasSeats) scheduleBreaks(world,batch,routineWalks(world),
      (id,path,speed,stop,pause)=>planRoute(world,batch,id,path,speed,stop,pause));
  }
  return batch;
}

export function benchBreaks(world) {
  return walkBatch(world).breaks;
}

export function walkingPlan(world,id,path,speed,stop) {
  const batch=walkBatch(world);
  const old=batch.plans.get(id);
  if (old?.path===path && old.speed===speed && old.stop===stop) return old;
  return planRoute(world,batch,id,path,speed,stop);
}

function planRoute(world,batch,id,path,speed,stop,rest=null) {
  const {times,period,duration}=walkClock(path,speed,stop);
  const start=streetPhase(world,id,period), home=2*duration+stop;
  const plan={path,speed,stop,start,held:0};
  if (batch.hasSeats) {
    plan.times=times;
    const elapsed=world.tick*MONTH+phaseAt(0,id,period)-(world.safety?.waits[id]||0);
    plan.cycle=Math.round((elapsed-start)/period);
  }
  // A continuing break may finish early enough for another crossing.
  // A new one always extends beyond the end of this short interval.
  if (rest?.at===0) { plan.stops=[rest]; plan.held=rest.end; }
  const limit=rest?.at || MONTH;
  batch.plans.set(id,plan);
  const boarding=times && stop===JOB_STAND && boardingPlaces(world,batch,path);
  // The kerb is half a step before a crossing tile. Binary search the
  // mixed rail/walk clock rather than scanning the full commute.
  function pass(reverse,shift) {
    const base=reverse ? home+shift-start : shift-start;
    const seats=boarding && (reverse ? boarding.back : boarding.out);
    const d=reverse?-1:1;
    let seat=0;
    // A plaza pause happens at a tile centre. Merge these events with
    // the half-step kerb events in actual walking order in either direction.
    function boardBefore(t) {
      while (seat<seats.length && d*(times[seats[seat].k]-t)<=1e-7) {
        const leg=seats[seat++];
        const at=base+d*times[leg.k]/speed+plan.held;
        if (at>=MONTH-1e-8) break;
        if (at< -1e-7) continue;
        const pause=trainStop(world,leg,Math.max(0,at),speed,reverse);
        if (pause) {
          (plan.stops??=[]).push(pause);
          plan.held+=pause.end-pause.at;
        }
      }
    }
    const threshold=(reverse ? base-MONTH : -base)*speed+(reverse ? -.5 : .5);
    let lo=reverse ? 0 : 1, hi=path.length-(reverse?1:0);
    if (times) {
      while (lo<hi) {
        const mid=(lo+hi)>>>1;
        if (times[mid]<threshold-1e-7) lo=mid+1;
        else hi=mid;
      }
    } else lo=Math.max(lo,Math.ceil(threshold-1e-7));
    let k=lo;
    if (reverse) {
      const upper=base*speed-.5;
      while (k<path.length-1 && (times?times[k]:k)<=upper+1e-7) k++;
      k--;
    }
    for (; k>=0 && k<path.length; k+=d) {
      if (reverse ? k<lo : k===0) break;
      const t=(times?times[k]:k)-d*.5;
      if (seats) boardBefore(t);
      let at=base+d*t/speed+plan.held;
      if (at>=limit-1e-8) break;
      if (at< -1e-7 || (path[k]|path[k-d])&RIDE) continue;
      const tile=path[k], choice=crossingChoice(world,id,tile);
      if (!choice) continue;
      at=Math.max(0,at);
      const wait=choice===1 ? waitForPassage(world,tile,at,speed) : 0;
      if (wait>1e-8) {
        const end=Math.min(MONTH,at+wait);
        (plan.stops??=[]).push({at,end,tile});
        plan.held+=end-at;
        at=end;
        if (at>=MONTH-1e-8) break;
      }
      (plan.entries??=[]).push({tile,from:path[k-d],at,back:reverse,jay:choice===2});
    }
    if (seats) boardBefore(d*Infinity);
  }
  if (start<=duration) pass(false,0);
  if (start+MONTH>=duration+stop && start<=home) pass(true,0);
  if (start+MONTH>=period) pass(false,period);
  if (rest?.at>0) {
    (plan.stops??=[]).push(rest);
    plan.held+=rest.end-rest.at;
  }
  return plan;
}

// Does an on-foot tile centre fall in this part of the trip? No search
// through trees or other residents. Even a long rail journey is sampled
// only at the steps passed in this interval.
function shaded(world, path, times, start, end) {
  if (end < 0) return false;
  let i = Math.max(0,Math.ceil(start - 1e-8));
  if (times) {
    i = 0;
    let hi = times.length;
    while (i < hi) {
      const m = (i + hi) >>> 1;
      if (times[m] < start - 1e-8) i = m+1;
      else hi = m;
    }
  }
  for (; i < path.length && (times ? times[i] : i) <= end + 1e-8; i++) {
    const p = path[i];
    if (!(p & RIDE) && (world.treeCover[p & TILE] || world.plazaCover?.[p & TILE])) return true;
  }
  return false;
}

export function passesTree(world, c, elapsed = KNOBS.MONTH_SECONDS) {
  if (elapsed <= 0 || c.dead || c.onLeave || c.home < 0 || absent(world,c)) return false;
  if (c.parkTrip) {
    const v = activeVisit(world,c);
    if (!v || (world.tick >= v.arrive && world.tick < v.leave)) return false;
    const a = approach(v,world.tick);
    const b = approach(v,world.tick+elapsed/KNOBS.MONTH_SECONDS);
    return shaded(world,v.path,null,Math.min(a,b),Math.max(a,b));
  }
  const years = Math.floor((world.tick-c.born)/12);
  if (years < KNOBS.ADULT_AGE) return false;
  const commute = !c.stale && c.path?.length > 1;
  const path = commute ? c.path : strollPath(world,c.home,c.id);
  if (!path) return false;
  const speed = walkSpeed(c.species, years >= SPECIES_BY_ID[c.species].retire ? "elder" : "adult");
  const stop = commute ? JOB_STAND : STROLL_STAND;
  const { times, period, duration } = walkClock(path,speed,stop);
  const plan=walkingPlan(world,c.id,path,speed,stop);
  const a=plan.start, b=a+timeWalking(plan,elapsed);
  const home = 2 * duration + stop;
  // Forward, return (read the same path backwards), or a new outbound
  // walk after spending a moment at home. Standing still is not a visit.
  return (a <= duration && shaded(world,path,times,a*speed,b*speed)) ||
    (b >= duration + stop && a <= home && shaded(world,path,times,(home-b)*speed,(home-a)*speed)) ||
    (b >= period && shaded(world,path,times,0,(b-period)*speed));
}

export function treeMood(months) {
  return Math.ceil((months || 0) * KNOBS.TREE_MOOD / KNOBS.TREE_MONTHS);
}

// Leave for recreation from home, never from the middle of a shift
// or a train. A trip replaces the usual loop without touching the job.
function departureSpeed(world,c) {
  const years = Math.floor((world.tick-c.born)/12);
  if (years < KNOBS.ADULT_AGE) return walkSpeed(c.species,"cub");
  const speed = walkSpeed(c.species,years >= SPECIES_BY_ID[c.species].retire ? "elder" : "adult");
  const commute = !c.stale && c.path?.length > 1;
  const path = commute ? c.path : strollPath(world,c.home,c.id);
  if (!path) return speed;
  const { period } = walkClock(path,speed,commute ? JOB_STAND : STROLL_STAND);
  const t = streetPhase(world,c.id,period);
  return t >= period-HOME_STAND || t < KNOBS.MONTH_SECONDS-HOME_STAND ? speed : 0;
}

export const planWalks = world => scheduleParks(world,departureSpeed);

export function treeMonth(world) {
  for (const c of world.citizens) {
    if (c.dead) continue;
    if (passesTree(world,c)) c.treeMonths = KNOBS.TREE_MONTHS;
    else if (c.treeMonths > 0) c.treeMonths--;
  }
}
