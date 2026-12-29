// Garbage service is derived from the live road network. A depot gets a
// truck only when a driveable route to a tip exists. The same curbs used
// for the monthly accounts are the stops on its visible collection rounds.
import { KNOBS } from "./rules.js";
import { N4, CIVIC_SIDE, anchorOf, civicSideOf, footprintOf, inBounds } from "./world.js";
import { crossable } from "./reach.js";

// Distance to the nearest edge, even at a corner. The view uses this exact
// function for siting. A wall or a closed gate cannot hide a dump next door.
export function dumpLoss(dx, dy, side) {
  const d = Math.max(1, -dx, -dy, dx - side + 1, dy - side + 1);
  return Math.max(0, Math.round(KNOBS.LV_DUMP * (1 - (d - 1) / KNOBS.DUMP_RADIUS)));
}

export const driveable = (w, i) => !!w.road[i] && !w.burning[i] && !w.flooded[i] && !w.rubble[i];

// Walk the road graph out from one or more curbs. Rail, diagonal cuts,
// burning roads and flooded bridges never provide a shortcut.
function search(w, sources, limit, visit, link) {
  const dist = new Map(), q = [];
  for (const i of sources) {
    if (dist.has(i)) continue;
    dist.set(i, 0); q.push(i);
  }
  for (let k = 0; k < q.length; k++) {
    const i = q[k], d = dist.get(i);
    if (visit?.(i, d)) break;
    if (d >= limit) continue;
    const x = i % w.w, y = Math.floor(i / w.w);
    for (const [dx, dy] of N4) {
      const j = i + dx + dy * w.w;
      if (!inBounds(w, x + dx, y + dy) || dist.has(j) || !driveable(w, j) || !crossable(w, i, j)) continue;
      dist.set(j, d + 1); q.push(j);
      link?.(j, i);
    }
  }
  return dist;
}

// A truck is free to take the shortest road between successive stops,
// including on the long journey to and from the dump. No commute limit.
export function truckPath(w, from, to) {
  if (!driveable(w, from) || !driveable(w, to)) return [];
  const next = new Map();
  const dist = search(w, [to], Infinity, i => i === from, (j, i) => next.set(j, i));
  if (!dist.has(from)) return [];
  const path = [from];
  for (let i = from; i !== to; i = next.get(i)) path.push(next.get(i));
  return path;
}

function gateFor(gates, haul) {
  return gates.filter(i => haul.has(i)).sort((i, j) => haul.get(i) - haul.get(j) || i - j)[0];
}

// The placement preview reads the same nearest-gate table as an actual
// depot. Keep all preview data outside the world, even search scratch.
export function previewDepot(w, tx, ty) {
  const { haul } = w.infrastructure?.refuse || {};
  if (!haul?.size) return null;
  const side = CIVIC_SIDE.garbage, gates = [];
  for (let dx = 0; dx < side; dx++) for (let dy = 0; dy < side; dy++) {
    const x = tx + dx, y = ty + dy;
    for (const [u, v] of N4) {
      const a = y * w.w + x, j = a + u + v * w.w;
      if (inBounds(w, x + u, y + v) && haul.has(j) && crossable(w, a, j)) gates.push(j);
    }
  }
  const gate = gateFor(gates, haul);
  return gate == null ? null : search(w, [gate], KNOBS.GARBAGE_STEPS);
}

// The view can keep a truck in flight across monthly refreshes. Only the
// plan, never the truck's animation clock, decides who has a collection.
export function refusePlan(w, dumpSites, depotSites, covers, doorsOf) {
  const dumps = new Map(), depots = new Map(), homes = new Map();
  const penalty = new Uint8Array(w.w * w.h);
  const plan = { dumps, depots, homes, penalty, served: 0, spare: 0 };
  const tips = new Map(), reach = new Map();
  for (const [a, gates] of dumpSites) {
    dumps.set(a, { active: !!gates.length, depots: 0, residents: 0 });
    for (const gate of gates) tips.set(gate, a);
    const x = a % w.w, y = Math.floor(a / w.w), side = civicSideOf(w, a);
    const r = KNOBS.DUMP_RADIUS;
    for (let dy = -r; dy < side + r; dy++) for (let dx = -r; dx < side + r; dx++) {
      if (!inBounds(w, x + dx, y + dy)) continue;
      const i = a + dx + dy * w.w;
      // Old towns can contain several treatment works. Don't stack losses.
      penalty[i] = Math.max(penalty[i], dumpLoss(dx, dy, side));
    }
  }
  if (tips.size) covers.sanitation.fill(1);
  if (!tips.size && !depotSites.length) return plan;

  // One reverse search gives every road its closest delivery gate. Keep
  // the gates distinct so disconnected roads either side never connect
  // through a depot, even in towns with several legacy works.
  const nearest = new Map([...tips.keys()].map(i => [i, i]));
  const haul = search(w, tips.keys(), Infinity, null, (j, i) => nearest.set(j, nearest.get(i)));
  plan.haul = haul;
  plan.nearest = nearest;
  if (!depotSites.length) return plan;
  for (const [a, gates] of depotSites) {
    const gate = gateFor(gates, haul);
    const tip = nearest.get(gate), dump = tips.get(tip) ?? -1;
    const depot = { anchor: a, active: !!gates.length, connected: dump >= 0, gate, tip, dump,
      residents: 0, stops: 0, pickups: [], patrol: gate };
    depots.set(a, depot);
    if (!depot.connected) continue;
    dumps.get(dump).depots++;
    search(w, [gate], KNOBS.GARBAGE_STEPS, (i, d) => {
      covers.garbage[i] = 1;
      if (!reach.has(i)) reach.set(i, []);
      reach.get(i).push({ depot, curb: i, distance: d });
      if (!w.wall[i] && !w.rail[i]) depot.patrol = i;
    });
  }
  for (const c of w.citizens) {
    if (c.dead || c.home < 0) continue;
    const a = anchorOf(w, c.home);
    if (!homes.has(a)) homes.set(a, { residents: 0, served: 0, depot: -1 });
    homes.get(a).residents++;
  }

  if (!reach.size) return plan;

  // Give addresses with only one possible truck priority. Among equally
  // constrained homes, nearest first, then stable map order. A second
  // depot can take overflow but can never lend capacity across a river.
  const addresses = [];
  for (const [a, home] of homes) {
    const choices = new Map();
    for (const curb of doorsOf(w, a)) for (const offer of reach.get(curb) || []) {
      const prev = choices.get(offer.depot);
      if (!prev || offer.distance < prev.distance) choices.set(offer.depot, offer);
    }
    if (!choices.size) continue;
    const options = [...choices.values()].sort((u, v) => u.distance - v.distance || u.depot.anchor - v.depot.anchor);
    addresses.push({ a, home, options });
    for (const i of footprintOf(w, a)) covers.garbage[i] = 1;
  }
  addresses.sort((u, v) => u.options.length - v.options.length || u.options[0].distance - v.options[0].distance || u.a - v.a);
  for (const { home, options } of addresses) {
    for (const { depot, curb } of options) {
      const take = Math.min(home.residents - home.served, KNOBS.INFRA_CAPACITY - depot.residents);
      if (!take) continue;
      if (home.depot < 0) home.depot = depot.anchor;
      home.served += take;
      depot.residents += take;
      dumps.get(depot.dump).residents += take;
      plan.served += take;
      depot.pickups.push(curb);
      if (home.served === home.residents) break;
    }
  }
  for (const depot of depots.values()) {
    depot.pickups = [...new Set(depot.pickups)];
    depot.stops = depot.pickups.length;
    if (depot.stops) plan.spare += KNOBS.INFRA_CAPACITY - depot.residents;
  }
  return plan;
}
