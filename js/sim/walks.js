// A routine walk has the same clock and street in the simulation and on
// screen. The camera samples these trips. It never decides who took one.
import { KNOBS } from "./rules.js";
import { ZONE, absent } from "./world.js";
import { activeVisit, approach, scheduleParks } from "./parks.js";
import { doorOf, RIDE, TILE } from "./fields.js";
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
    if (!road[i]) continue;
    if (goal(i-w) || (i%w !== w-1 && goal(i+1)) || goal(i+w) || (i%w && goal(i-1))) {
      dist[i] = 0;
      queue[tail++] = i;
    }
  }
  function visit(j,d) {
    if (road[j] && dist[j] === 255) { dist[j] = d; queue[tail++] = j; }
  }
  for (let k = 0; k < tail; k++) {
    const i = queue[k], d = dist[i]+1;
    if (d > 40) break;
    visit(i-w,d);
    if (i%w !== w-1) visit(i+1,d);
    visit(i+w,d);
    if (i%w) visit(i-1,d);
  }
  return dist;
}

export function strollPath(world, home) {
  if (home < 0) return null;
  const { w, h, tick, log } = world;
  let s = streets.get(world);
  if (!s || s.tick !== tick || s.edits !== log.length) {
    s = { tick, edits:log.length, seen:new Uint8Array(w*h), doors:new Map(), paths:new Map() };
    streets.set(world,s);
  }
  if (!s.doors.has(home)) s.doors.set(home,doorOf(world,home,s.seen));
  let i = s.doors.get(home);
  if (i == null) return null;
  const key = i;
  if (s.paths.has(key)) return s.paths.get(key);
  const dist = s.shops ??= destinations(world);
  const path = [i];
  if (dist[i] !== 255) {
    while (dist[i]) {
      const d = dist[i]-1;
      i = dist[i-w] === d ? i-w : i%w !== w-1 && dist[i+1] === d ? i+1 : dist[i+w] === d ? i+w : i-1;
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

// Does an on-foot tile centre fall in this part of the trip? No search
// through trees or other residents. Even a long rail journey is sampled
// only at the steps passed in this interval.
function shaded(cover, path, times, start, end) {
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
    if (!(p & RIDE) && cover[p & TILE]) return true;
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
    return shaded(world.treeCover,v.path,null,Math.min(a,b),Math.max(a,b));
  }
  const years = Math.floor((world.tick-c.born)/12);
  if (years < KNOBS.ADULT_AGE) return false;
  const commute = !c.stale && c.path?.length > 1;
  const path = commute ? c.path : strollPath(world,c.home);
  if (!path) return false;
  const speed = walkSpeed(c.species, years >= SPECIES_BY_ID[c.species].retire ? "elder" : "adult");
  const stop = commute ? JOB_STAND : STROLL_STAND;
  const { times, period, duration } = walkClock(path,speed,stop);
  const a = phaseAt(world.tick,c.id,period), b = a + elapsed;
  const home = 2 * duration + stop;
  // Forward, return (read the same path backwards), or a new outbound
  // walk after spending a moment at home. Standing still is not a visit.
  return (a <= duration && shaded(world.treeCover,path,times,a*speed,b*speed)) ||
    (b >= duration + stop && a <= home && shaded(world.treeCover,path,times,(home-b)*speed,(home-a)*speed)) ||
    (b >= period && shaded(world.treeCover,path,times,0,(b-period)*speed));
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
  const path = commute ? c.path : strollPath(world,c.home);
  if (!path) return speed;
  const { period } = walkClock(path,speed,commute ? JOB_STAND : STROLL_STAND);
  const t = phaseAt(world.tick,c.id,period);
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
