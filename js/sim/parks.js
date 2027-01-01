// Park visits run on the city clock. A reservation contains just the home,
// park, entrance tile, departure month, walking time one way and place.
// Reconstruct paths and occupancy from the map, even when nobody is watching.
import { KNOBS } from "./rules.js";
import { CIVIC, TERRAIN, absent, anchorOf, civicAnchorOf, civicSideOf, footprintOf, isWalkway } from "./world.js";
import { doorSearch, passable } from "./fields.js";
import { crossable } from "./reach.js";

export const parkCapacity = (world,i) => world.civic[i] === CIVIC.PARK ? KNOBS.PARK_GUESTS
  : world.civic[i] === CIVIC.LARGE_PARK ? KNOBS.LARGE_PARK_GUESTS
  : world.civic[i] === CIVIC.POND ? KNOBS.POND_GUESTS
  : world.civic[i] === CIVIC.DECO_FOUNTAIN ? KNOBS.DECO_FOUNTAIN_GUESTS
  : world.greatWork?.site===i ? KNOBS.LARGE_PARK_GUESTS*world.greatWork.stage : 0;
export const parkMood = months => Math.ceil((months || 0) * KNOBS.PARK_MOOD / KNOBS.PARK_MONTHS);
export const stayLength = () => KNOBS.PARK_STAY + 2; // walk in, linger, walk out

// A single reverse flood serves the whole town. Keep the nearest few
// choices so a visitor can use a second park when the first one is full.
// Routes use streets, with a short walk across open ground at the park.
const networks = new WeakMap();
const CHOICES = 3;
function network(world) {
  const { w, h, civic, terrain, rail, wall, tier } = world;
  let net = networks.get(world);
  const sections=world.greatWork?.stage||0;
  if (net && net.sections===sections && net.tick === world.tick && net.revision === world._roadRevision && net.edits === world.log.length && net.epoch === world._commercialEpoch) return net;
  const previous = net;
  net = { sections, tick: world.tick, revision: world._roadRevision, edits: world.log.length, epoch: world._commercialEpoch, homes:new Map(),
    sellers:new Set((world.street?.sellers || []).map(s=>s.id)) };
  networks.set(world,net);
  if (!sections && !civic.includes(CIVIC.PARK) && !civic.includes(CIVIC.LARGE_PARK) &&
      !civic.includes(CIVIC.POND) && !civic.includes(CIVIC.DECO_FOUNTAIN)) return net;
  const n = w*h;
  // Recycle the flood buffers. Every pointer read below was written by
  // this flood, so only the ownership sentinel needs clearing.
  const { next, owner, steps, queue, seen } = previous?.owner?.length === n*CHOICES ? previous : {
    next:new Int32Array(n*CHOICES), owner:new Int32Array(n*CHOICES),
    steps:new Uint8Array(n*CHOICES), queue:new Int32Array(n*CHOICES), seen:new Uint8Array(n),
  };
  owner.fill(-1);
  let tail = 0;
  function put(i,park,from,d) {
    for (let j=i*CHOICES; j<(i+1)*CHOICES; j++) {
      if (owner[j] === park) return;
      if (owner[j] >= 0) continue;
      owner[j]=park; next[j]=from; steps[j]=d; queue[tail++]=j;
      return;
    }
  }
  for (let i=0; i<n; i++) {
    if (!civic[i]) continue;
    const a = civicAnchorOf(world,i);
    if (parkCapacity(world,a)) put(i,a,-1,0);
  }
  function extend(i,from,d) {
    if (civic[i] || tier[i]) return;
    // The last step reaches the street (or an adjacent resident's door).
    if (!isWalkway(world, i) && (d >= KNOBS.ROAD_REACH || terrain[i] === TERRAIN.WATER || wall[i] || rail[i])) return;
    if (!crossable(world,Math.floor(from/CHOICES),i)) return;
    put(i,owner[from],from,d);
  }
  for (let k=0; k<tail; k++) {
    const s = queue[k], i = Math.floor(s/CHOICES), d = steps[s]+1;
    if (d > KNOBS.PARK_WALK) break;
    if (i>=w) extend(i-w,s,d);
    if (i%w<w-1) extend(i+1,s,d);
    if (i<n-w) extend(i+w,s,d);
    if (i%w) extend(i-1,s,d);
  }
  return Object.assign(net,{owner,next,steps,queue,seen});
}

// One route per destination for every household at this address. A park
// next door needs no road. Otherwise use an actual door of a deep lot.
export function parkRoutes(world,home) {
  if (home < 0) return [];
  const net = network(world);
  if (!net.owner) return [];
  if (net.homes.has(home)) return net.homes.get(home);
  const { owner, next, steps } = net, {w,h} = world, picks = new Map();
  function consider(i,origin) {
    if (!crossable(world,origin,i)) return;
    for (let j=i*CHOICES; j<(i+1)*CHOICES && owner[j]>=0; j++) {
      const a = owner[j], old = picks.get(a);
      if (!old || steps[j] < steps[old.j]) picks.set(a,{j,origin});
    }
  }
  for (const i of footprintOf(world, anchorOf(world,home))) {
    if (i>=w) consider(i-w,i);
    if (i%w<w-1) consider(i+1,i);
    if (i<w*(h-1)) consider(i+w,i);
    if (i%w) consider(i-1,i);
  }
  if (!picks.size) {
    const {doors} = doorSearch(world,home,net.seen,{passable,way:isWalkway});
    for (const door of doors) consider(door,home);
  }
  const result = [];
  for (const [park, {j,origin}] of picks) {
    const path = [];
    if (!steps[j]) path.push(origin); // shared property line
    for (let k=j; k>=0; k=next[k]) path.push(Math.floor(k/CHOICES));
    result.push({park, path, entry:path[path.length-1], side:civicSideOf(world,park)});
  }
  result.sort((a,b)=>a.path.length-b.path.length || a.park-b.park);
  net.homes.set(home,result);
  return result;
}

function available(w,c) {
  return c.home >= 0 && !c.dead && !c.onLeave && !absent(w,c) && !network(w).sellers.has(c.id) &&
    !(c.species === "bear" && w.events.active.some(e=>e.id==="bearWinter"));
}

export function activeVisit(world,c) {
  if (!c?.parkTrip || !available(world,c)) return null;
  const [home,park,entry,start,walk,slot] = c.parkTrip;
  if (home !== c.home || slot >= parkCapacity(world,park)) return null;
  const arrive = start+walk, leave = arrive+stayLength(), end = leave+walk;
  if (world.tick < start || world.tick >= end) return null;
  const route = parkRoutes(world,home).find(p=>p.park===park && p.entry===entry);
  if (!route) return null;
  return { ...route, start, walk, slot, arrive, leave, end, reward:leave-1 };
}

export function visitStage(trip,month) {
  if (month < trip.arrive) return "going";
  if (month < trip.arrive+1) return "entering";
  if (month < trip.reward) return "resting";
  if (month < trip.leave) return "leaving";
  return "returning";
}

// Settle the elapsed month before awarding mood. Remaining on the
// sidewalk, a cancelled outing or passing through a park earns nothing.
export function finishParkMonth(w) {
  for (const c of w.citizens) {
    if (c.parkMonths > 0) c.parkMonths--;
    if (!c.parkTrip) continue;
    const v = activeVisit(w,c);
    if (!v || w.tick+1 >= v.end) c.parkTrip = null;
    else if (w.tick+1 === v.reward) c.parkMonths = KNOBS.PARK_MONTHS;
  }
}

// Interval reservations refer to time INSIDE the gate. Outgoing and
// returning legs do not occupy a place. Rebuild the little books at
// month boundaries from saved journeys, and rotate first pick each month.
export function scheduleParks(w, departureSpeed) {
  const n = w.citizens.length;
  if (!n) return;
  const books = new Map();
  function reserve(park,arrive,slot) {
    let book = books.get(park);
    if (!book) {
      book = Array.from({length:parkCapacity(w,park)},()=>[]);
      books.set(park,book);
    }
    // Don't dispatch a parade of distant walkers to the same bench.
    // An earlier gap still fits if a local visit can finish in time.
    const free = times => !times.some(t=>Math.abs(t-arrive)<stayLength() ||
      (slot == null && t>w.tick && t<arrive));
    if (slot == null) slot = book.findIndex(free);
    if (slot < 0 || !free(book[slot])) return -1;
    book[slot].push(arrive);
    return slot;
  }
  for (const c of w.citizens) {
    if (!c.parkTrip) continue;
    const v = activeVisit(w,c);
    if (!v || (v.leave > w.tick && reserve(v.park,v.arrive,v.slot)<0)) c.parkTrip=null;
  }
  if (!network(w).owner) return;
  const first = (w.tick * 7919) % n;
  const candidates = [];
  for (let k=0; k<n; k++) {
    const c = w.citizens[(first+k)%n];
    if (c.parkTrip || c.parkMonths > 0 || !available(w,c)) continue;
    const routes = parkRoutes(w,c.home);
    if (!routes.length) continue;
    // Prefer neighbours. Within a six-step band give residents in
    // low spirits first choice, rotating peers as the months pass.
    const band = 2*Math.floor((routes[0].path.length-2)/6) + (c.mood < KNOBS.LEAVE_MOOD_LOW ? 0 : 1);
    (candidates[band] ??= []).push(c);
  }
  for (const band of candidates) for (const c of band || []) {
    const speed = departureSpeed(w,c);
    if (!speed) continue;
    for (const r of parkRoutes(w,c.home)) {
      const walk = Math.ceil((r.path.length-1.5)/(speed * KNOBS.MONTH_SECONDS));
      const slot = reserve(r.park,w.tick+walk);
      if (slot < 0) continue;
      c.parkTrip = [c.home,r.park,r.entry,w.tick,walk,slot];
      break;
    }
  }
}

// Distance along the approach, in tile lengths. The halfway mark
// between the last street tile and the entrance is the park boundary.
export function approach(v,month) {
  const d = v.path.length-1.5;
  const t = month < v.arrive ? month-v.start : v.end-month;
  return Math.min(1,Math.max(0,t/v.walk))*d;
}

// Cache the roster across repaints. Never count camera sprites for
// occupancy, and never scan the population once per park or per frame.
const rosters = new WeakMap();
export function parkRoster(w) {
  const net = network(w);
  if (rosters.has(net)) return rosters.get(net);
  const trips = new Map();
  if (net.owner) for (const c of w.citizens) {
    if (!c.parkTrip) continue;
    const v = activeVisit(w,c);
    if (!v) continue;
    let list = trips.get(v.park);
    if (!list) trips.set(v.park,list=[]);
    list.push({c,v});
  }
  rosters.set(net,trips);
  return trips;
}
