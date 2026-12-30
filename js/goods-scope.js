// The display and price strip share the simulation's road search. Keep
// proposals separate from the current selection so moving the mouse over
// another lot cannot evict a pinned depot's catchment.
import { CIVIC_SIDE, KIND_OF_CIVIC, ZONE, anchorOf, civicAnchorOf, siteTiles } from "./sim/world.js";
import { KNOBS } from "./sim/rules.js";
import { goodsReport, goodsRouteOpen } from "./sim/goods.js";
import { goodsMap } from "./sim/goods-routes.js";
import { outsidePath, roadExit } from "./sim/outside.js";

export const HUBS = Object.freeze({
  delivery: { label: "Van routes", range: KNOBS.DELIVERY_RANGE, upkeep: KNOBS.UPKEEP_DELIVERY },
  warehouse: { label: "Truck routes", range: KNOBS.WAREHOUSE_RANGE, upkeep: KNOBS.UPKEEP_WAREHOUSE },
});

// Reuse the same reach when displaying the existing network and when
// checking whether a particular shop, supplier or yard is on a route.
const networks = new WeakMap();
export function goodsNetwork(w) {
  const report = goodsReport(w);
  if (!networks.has(report)) {
    const roads = new Set(), stops = new Map();
    for (const [site, hub] of report.hubs) {
      if (!hub.open || !hub.doors) continue;
      const map = goodsMap(w, site, hub.range);
      for (const i of map.roads.keys()) roads.add(i);
      for (const i of map.lots.keys()) {
        if (report.shops.has(i) || report.sources.has(i) || report.yards.has(i))
          stops.set(i, (stops.get(i) || 0) + 1);
      }
    }
    networks.set(report, { roads, stops });
  }
  return networks.get(report);
}

const recent = new WeakMap();
export function goodsScope(w, tile, proposal = null, pinned = false) {
  if (tile == null) return null;
  const site = proposal ? tile : w.civic[tile] ? civicAnchorOf(w, tile) : anchorOf(w, tile);
  const kind = proposal || KIND_OF_CIVIC[w.civic[site]];
  const hub = HUBS[kind], yard = kind === "freightYard";
  // Lots get a route when pinned, leaving ordinary inspection uncluttered.
  if (!hub && !yard && !(pinned && (w.road[site] || kind === "farm" || kind === "greatWork" ||
      (w.tier[site] && (w.zone[site] === ZONE.C || w.zone[site] === ZONE.I))))) return null;
  const report = goodsReport(w);
  const slot = proposal ? "preview" : "inspection";
  const cache = recent.get(w) || {};
  const old = cache[slot];
  if (old?.report === report && old.site === site && old.kind === kind) return old.scope;

  const runs = [];
  if (!proposal) {
    for (const r of w.goods.runs) {
      if (r.kind === "walk" && !(kind === "greatWork" && r.mode === "works")) continue;
      const matches = r.hub === site || r.source === site || r.target === site ||
        r.stops?.some(s => s.target === site) || (w.road[site] && r.path.includes(site));
      if (matches && goodsRouteOpen(w, r)) runs.push(r);
    }
  }
  let scope = null;
  if (hub) {
    const open = proposal || report.hubs.get(site)?.open;
    const { roads, lots, gates } = open ? goodsMap(w, site, hub.range, proposal ? CIVIC_SIDE[kind] : 0)
      : { roads: new Map(), lots: new Map(), gates: new Map() };
    const suppliers = new Set(), shops = new Set();
    let sourceCount = 0, shopCount = 0;
    for (const i of lots.keys()) {
      if (report.sources.has(i)) {
        sourceCount++;
        for (const tile of siteTiles(w, i)) suppliers.add(tile);
      } else if (report.shops.has(i)) {
        shopCount++;
        for (const tile of siteTiles(w, i)) shops.add(tile);
      }
    }
    const railExit = [...gates.keys()].some(i => report.yards.get(i)?.connected);
    const road = kind === "warehouse" && roads.has(roadExit(w));
    scope = { kind, site, proposed: !!proposal, roads, suppliers, shops, sourceCount, shopCount, runs, railExit, road };
  } else if (yard) {
    scope = { kind, site, runs, rail: outsidePath(w, site) };
  } else if (runs.length) scope = { kind: "shipment", site, runs };
  cache[slot] = { report, site, kind, scope };
  recent.set(w, cache);
  return scope;
}
