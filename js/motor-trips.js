// Street trips read this month's lots and commuters. Neither route searches
// nor vehicle movement write to the world or draw from its random stream.
import { CIVIC, ROAD, ZONE, isPart, siteTiles } from "./sim/world.js";
import { CLASS } from "./sim/wealth.js";
import { doorsOf, rides } from "./sim/fields.js";
import { hash01 } from "./sim/rng.js";

const outings = new Set([CIVIC.PARK, CIVIC.LARGE_PARK, CIVIC.LIBRARY, CIVIC.UNIVERSITY,
  CIVIC.GALLERY, CIVIC.AMPHITHEATER, CIVIC.DOCTOR, CIVIC.HOSPITAL]);

function address(w, i) {
  const z = w.zone[i], civic = w.civic[i];
  if (z === ZONE.R && w.tier[i] && w.occupants[i]) return "home";
  if (z === ZONE.C && w.tier[i] && w.staff[i]) return "shop";
  if (w.staff[i] && ((z === ZONE.I && w.tier[i]) || civic === CIVIC.FARM)) return "supplier";
  if (civic === CIVIC.MARKET && w.tier[i] && w.staff[i]) return "shop";
  if (outings.has(civic) || w.rail[i] === 2) return "outing";
  if (civic && w.staff[i]) return "work";
}

// Lower ranks win. A shop without an industrial supplier can still bring in
// stock from the edge of town, or send an order to a local customer.
function purpose(source, dest) {
  if (source.freight) {
    if (dest.type === "supplier") return [0, "Stock pickup"];
    if (dest.type === "edge") return [1, "Imports"];
    if (dest.type === "home" || dest.type === "shop") return [2, "Delivery"];
  } else {
    if (source.jobs.has(dest.i)) return [0, "Work"];
    if (dest.type === "shop") return [1, "Shopping"];
    if (dest.type === "outing") return [2, "Outing"];
    if (dest.type === "home") return [3, "Visit"];
    if (dest.type === "edge") return [4, "Out of town"];
  }
}

export function motorTrips(w, exits, step) {
  const n = w.w * w.h, seen = new Uint8Array(n);
  const sites = new Map(), stops = new Map(), sources = new Map();
  const curb = i => exits.has(i) && !w.rail[i] && !w.wall[i] && w.road[i] === ROAD.ROAD;
  function add(site) {
    sites.set(site.i, site);
    for (const i of site.doors) {
      if (!stops.has(i)) stops.set(i, []);
      stops.get(i).push(site);
    }
  }
  for (let i = 0; i < n; i++) {
    if (w.road[i]) {
      if (curb(i) && (i < w.w || i >= n - w.w || i % w.w === 0 || i % w.w === w.w - 1))
        add({ i, type:"edge", doors:[i] });
      continue;
    }
    if (isPart(w, i) || w.civic[i] === CIVIC.PART || w.civic[i] === CIVIC.LARGE_PARK_PART) continue;
    const type = address(w, i);
    if (!type || siteTiles(w, i).some(j => w.flooded[j] || w.burning[j] || w.rubble[j])) continue;
    const doors = doorsOf(w, i, seen).filter(curb);
    if (!doors.length) continue;
    const site = { i, type, doors };
    add(site);
    const freight = w.zone[i] === ZONE.C && w.maxTier[i] === 3 && w.tier[i] >= 2;
    if (freight || (type === "home" && w.klass[i] === CLASS.AFFLUENT))
      sources.set(i, { ...site, freight, jobs:new Set() });
  }
  for (const c of w.citizens) {
    if (!c || c.dead || c.job < 0) continue;
    const source = sources.get(c.home);
    if (source && !rides(c.path)) source.jobs.add(c.job);
  }

  // Shuffle addresses once per layout, then alternate freight and passenger
  // requests so neither is crowded out by a long row of the other.
  const order = [...sources.values()].sort((a,b) => hash01(a.i, 95, w.seedNum) - hash01(b.i, 95, w.seedNum));
  const shops = order.filter(s => s.freight), homes = order.filter(s => !s.freight);
  const queue = [];
  for (let k = 0; k < Math.max(shops.length, homes.length); k++) {
    if (shops[k]) queue.push(shops[k]);
    if (homes[k]) queue.push(homes[k]);
  }

  // Multi-door shortest paths over the exact directed exits the cars use.
  // Skip journeys short enough to share a doorstep or walk next door.
  const prev = new Int32Array(n);
  function plan(source, busy = new Set()) {
    prev.fill(-1);
    const q = [...source.doors];
    for (const i of q) prev[i] = i;
    let best, rank = Infinity;
    for (let k = 0; k < q.length; k++) {
      const i = q[k];
      if (prev[prev[i]] !== prev[i]) {
        for (const dest of stops.get(i) || []) {
          if (dest.i === source.i) continue;
          const offer = purpose(source, dest);
          if (!offer) continue;
          const score = offer[0] + (busy.has(i) ? .5 : 0);
          if (score >= rank) continue;
          rank = score;
          best = { i, dest, label:offer[1], priority:offer[0] };
        }
        if (!rank) break;
      }
      for (const d of exits.get(i)) {
        const j = i + step[d];
        if (prev[j] < 0) { prev[j] = i; q.push(j); }
      }
    }
    if (!best) return null;
    const { i:stop, dest, label, priority } = best;
    const path = [stop];
    while (prev[path.at(-1)] !== path.at(-1)) path.push(prev[path.at(-1)]);
    path.reverse();
    const route = path.concat(path.slice(1,-1).reverse()).map(i => ({ i }));
    route[0].home = true;
    route[path.length - 1].visit = true;
    return { origin:source.i, destination:dest.i, freight:source.freight, purpose:label, priority,
      collect:source.freight && (dest.type === "supplier" || dest.type === "edge"),
      gate:path[0], stop, route };
  }

  function current(run) {
    const from = sources.get(run.origin), to = sites.get(run.destination);
    return from?.freight === run.freight && from.doors.includes(run.gate) && to?.doors.includes(run.stop)
      && purpose(from, to)?.[1] === run.purpose;
  }
  // A new factory can replace imports, or a new job can replace an
  // errand. Finish the old trip before accepting the better one.
  function upgrade(run) {
    return run.priority > 0 && plan(sources.get(run.origin))?.priority < run.priority;
  }
  return { queue, plan, current, upgrade };
}
