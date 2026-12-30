// A station has two distinct areas. Its vehicle follows the road network,
// while local prevention spreads from the entire footprint around walls.
import { CIVIC_SIDE, KIND_OF_CIVIC, civicAnchorOf, civicTiles, isStation } from "./sim/world.js";
import { served } from "./sim/fields.js";
import { KNOBS } from "./sim/rules.js";
import { responseMap } from "./sim/response-routes.js";
import { localReach } from "./greenery.js";

export const STATIONS = Object.freeze({
  fire: { label: "Fire reach", vehicle: "Fire engine", effect: "Fire prevention", radius: KNOBS.FIRE_RADIUS },
  police: { label: "Police reach", vehicle: "Police car", effect: "Crime deterrence", radius: KNOBS.POLICE_RADIUS },
});

export function stationAt(w, tile) {
  if (tile == null || !w.civic[tile]) return null;
  const code = w.civic[civicAnchorOf(w, tile)];
  return isStation(code) ? KIND_OF_CIVIC[code] : null;
}

// Keep just the last proposal and last inspected station per world. A
// pinned card and its overlay can share the same map across render frames.
const recent = new WeakMap();
export function responseScope(w, tile, proposal = null) {
  const kind = proposal || stationAt(w, tile);
  if (!STATIONS[kind]) return null;
  const proposed = !!proposal;
  const site = proposed ? tile : civicAnchorOf(w, tile);
  const run = proposed ? null : w.responses?.find(r => r.station === site) || null;
  const path = run?.path || null;
  const cache = recent.get(w) || {};
  const slot = proposed ? "preview" : "inspection";
  const old = cache[slot];
  // The routing cache also detects same-month changes to local roads,
  // floodwaters and frontages. Reuse the outline only for the same map.
  const map = responseMap(w, site);
  if (old?.map === map && old.scope.kind === kind &&
      old.scope.run === run && old.scope.path === path) return old.scope;
  const prevention = new Set();
  // costOf accepts a new station only beside a road. For an existing
  // station use the exact access check from computeCoverage, including
  // older one-tile stations and streets that have since been removed.
  if (proposed || served(w, site)) {
    const side = CIVIC_SIDE[kind];
    const tiles = proposed ? Array.from({ length: side * side }, (_, n) =>
      site + n % side + Math.floor(n / side) * w.w) : civicTiles(w, site);
    localReach(w, tiles, STATIONS[kind].radius, i => prevention.add(i));
  }
  const scope = { kind, site, proposed, roads: map.roads, lots: map.lots, prevention, run, path };
  cache[slot] = { map, scope };
  recent.set(w, cache);
  return scope;
}
