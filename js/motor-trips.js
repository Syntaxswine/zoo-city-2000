// Street trips read this month's lots and commuters. Neither route searches
// nor vehicle movement write to the world or draw from its random stream.
import { CIVIC, ROAD, ZONE, isPart, siteTiles } from "./sim/world.js";
import { CLASS } from "./sim/wealth.js";
import { doorsOf, rides } from "./sim/fields.js";
import { hash01 } from "./sim/rng.js";
import { freightDrive } from "./sim/rail-fleet.js";
import { partner } from "./boulevards.js";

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

export function motorTrips(w, exits, step, wide = new Uint8Array(w.w*w.h)) {
  const n = w.w * w.h, seen = new Uint8Array(n);
  const sites = new Map(), stops = new Map(), sources = new Map();
  const yards = new Map();
  const curb = i => exits.has(i) && !w.rail[i] && !w.wall[i] && w.road[i] === ROAD.ROAD;
  function add(site) {
    sites.set(site.i, site);
    for (const i of site.doors) {
      if (!stops.has(i)) stops.set(i, []);
      stops.get(i).push(site);
    }
  }
  for (let i = 0; i < n; i++) {
    if (w.civic[i] === CIVIC.FREIGHT_YARD) {
      const drive = freightDrive(w, i);
      if (drive?.open && exits.has(drive.entry) && exits.has(drive.exit)) yards.set(i, drive);
      continue;
    }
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

  const prev = new Int32Array(n);
  // Multi-door shortest paths over the exact public exits the cars use.
  function search(starts, visit) {
    prev.fill(-1);
    const q = [...starts];
    for (const i of q) prev[i] = i;
    for (const i of q) {
      const result = visit(i);
      if (result) return result;
      for (const d of exits.get(i)) {
        const j = i + step[d];
        if (prev[j] !== -1) continue;
        prev[j] = i;
        q.push(j);
      }
    }
  }
  function trace(end) {
    const path = [end];
    while (prev[path.at(-1)] !== path.at(-1)) path.push(prev[path.at(-1)]);
    return path;
  }
  // Retain both ends of each straight, including the exact curb chosen by
  // the public route search. Both lanes run in the same direction on
  // the right-hand half of the boulevard, including on the return leg.
  // A move between halves is a real edge with two turns, never a diagonal.
  function lanes(path) {
    const out = [];
    for (let a=0; a<path.length;) {
      const first = path[a], side = wide[first];
      if (!side) { out.push(first); a++; continue; }
      let b = a;
      while (b+1 < path.length) {
        const i = path[b], j = path[b+1];
        if (!wide[j] || (wide[i] !== wide[j] && partner(w,i,wide[i]) !== j)) break;
        b++;
      }
      const last = path[b], eastWest = side & 5;
      const span = eastWest ? last%w.w - first%w.w : Math.floor(last/w.w) - Math.floor(first/w.w);
      if (!span) {
        for (let k=a;k<=b;k++) out.push(path[k]);
      } else {
        const d = (eastWest ? 0 : 1) + (span < 0 ? 2 : 0);
        const preferred = 1 << d;
        let i = side === preferred ? first : partner(w,first,side);
        if (i !== first) out.push(first);
        out.push(i);
        for (let k=0;k<Math.abs(span);k++) { i += step[d]; out.push(i); }
        if (i !== last) out.push(last);
      }
      a = b + 1;
    }
    return out;
  }
  const visitTile = i => wide[i] ? {i, side:wide[i]} : {i};

  // Cars use the inside lane on a long straight. Keep two tiles at each
  // end to merge progressively and always reach a corner in the outer lane.
  function innerLane(route) {
    let start = 1;
    while (start < route.length-1) {
      const delta = route[start].i - route[start-1].i, side = 1 << step.indexOf(delta);
      let end = start;
      while (end < route.length-1 && route[end].side === side && !route[end].visit &&
             route[end+1].i - route[end].i === delta) end++;
      // Leave a full straight tile clear beside each turn. A short
      // doorstep run can stay outside instead of merging twice.
      if (end-start >= 7) for (let k=start+1;k<end-1;k++)
        route[k].inner = {from:k-start-1, to:end-2-k};
      start = end+1;
    }
  }

  // Keep every collection stop and the patrol turnaround. Route only
  // the stretches of public road between them, just like a shop run.
  function collection(round) {
    if (!round || !round.route.some(p=>wide[p.i])) return round;
    const path = round.route, route = [path[0]];
    let leg = [path[0].i];
    for (let k=1;k<=path.length;k++) {
      const stop = path[k%path.length];
      leg.push(stop.i);
      if (k < path.length && !stop.pickup && !stop.unload && path[k-1].i !== path[(k+1)%path.length].i) continue;
      const road = lanes(leg);
      for (let j=1;j<road.length-1;j++) route.push({i:road[j]});
      if (k < path.length) route.push(stop);
      leg = [stop.i];
    }
    return {...round, route};
  }
  // Reserve one nearby shop per yard. Both public legs must reach the
  // SAME doorstep. Never connect the two road networks via a private lane.
  let available = shops.length;
  for (const [site, drive] of yards) {
    if (!available) break;
    const { entry, exit, lane } = drive;
    const pick = search([entry], i => {
      for (const dest of stops.get(i) || []) {
        const source = sources.get(dest.i);
        if (source?.freight && !source.delivery) return { source, gate:i };
      }
    });
    if (!pick) continue;
    const { source, gate } = pick, outward = lanes(trace(gate));
    if (!search([exit], i => i === gate)) continue;
    available--;
    const home = lanes(trace(gate).reverse());
    // Omit the final doorstep. The motion controller wraps to route[0].
    const route = outward.concat(lane, home.slice(0,-1)).map(visitTile);
    const dock = outward.length + (lane.length >> 1);
    route[0].home = true;
    route[dock].visit = true;
    const privateWay = new Map([entry,...lane].map((i,k) => [i, lane[k] ?? exit]));
    source.delivery = { origin:source.i, destination:site, gate, route, stop:route[dock].i,
      drive, privateWay, freight:true, collect:false, priority:0, purpose:"Rail delivery" };
  }

  // Skip journeys short enough to share a doorstep or walk next door.
  function ordinary(source, busy) {
    let best, rank = Infinity;
    search(source.doors, i => {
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
        return !rank;
      }
    });
    if (!best) return null;
    const { i:stop, dest, label, priority } = best;
    const back = trace(stop);
    const path = lanes(back.slice().reverse());
    const route = path.concat(lanes(back).slice(1,-1)).map(visitTile);
    route[0].home = true;
    route[path.length - 1].visit = true;
    if (!source.freight) innerLane(route);
    return { origin:source.i, destination:dest.i, freight:source.freight, purpose:label, priority,
      collect:source.freight && (dest.type === "supplier" || dest.type === "edge"),
      gate:path[0], stop, route };
  }

  function plan(source, busy = new Set(), afterDelivery = false) {
    const delivery = source.delivery;
    if (!delivery || busy.has(delivery.stop)) return ordinary(source, busy);
    // A sole shop can keep collecting stock from its local supplier.
    if (afterDelivery) {
      const supply = ordinary(source, busy);
      if (supply?.purpose === "Stock pickup") return supply;
    }
    return delivery;
  }
  function current(run) {
    const from = sources.get(run.origin), to = sites.get(run.destination);
    if (run.drive) {
      const drive = yards.get(run.destination);
      return from?.freight && from.doors.includes(run.gate) && drive &&
        drive.entry === run.drive.entry && drive.exit === run.drive.exit;
    }
    return from?.freight === run.freight && from.doors.includes(run.gate) && to?.doors.includes(run.stop)
      && purpose(from, to)?.[1] === run.purpose;
  }
  // A new factory can replace imports, or a new job can replace an
  // errand. Finish the old trip before accepting the better one.
  function upgrade(run) {
    const source = sources.get(run.origin);
    // Finish any trip already under way before changing its lane plan.
    if (run.route.some(p => (p.side || 0) !== wide[p.i])) return true;
    if (run.drive) return !!source.delivery && ordinary(source, new Set())?.purpose === "Stock pickup";
    return !!source.delivery || (run.priority > 0 && plan(source)?.priority < run.priority);
  }
  return { queue, plan, current, upgrade, collection };
}
