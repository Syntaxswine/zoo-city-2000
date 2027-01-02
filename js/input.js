// input.js — mouse and keyboard → ops. SPEC §11.
//
//   1..0 the first ten palette positions · Z Zoo · V Pacify · P Police · F Fire · I Inspect · B Bulldoze
//   H density · U Use · Space pause · , . speed · Backspace/Ctrl+Z undo · Ctrl+S save · L load · O overlays
//   +/- zoom · WASD / arrows / drag-pan (middle or right button, or left with Inspect)
//   Esc: clears a drag or a pinned card; on a clean map, the title menu (title.js)
//
// Zones, ground, trees and bulldoze use a rectangle drag. Roads are an L-drag
// (horizontal leg then vertical, Shift = straight); park and zoo are a
// click-place with a ghost. The strip shows the live cost of the drag; a
// drag the treasury cannot pay draws the refused hatch and does nothing on
// release. Every mutation goes through `app.doOp(op)`, which is the one
// place that calls apply() + renderer.invalidate() + walkers.notify().

import { idx, CIVIC_SIDE, CIVIC_OF_KIND, isRailYard, marketKind, TERRAIN, SURFACE } from "./sim/world.js";
import { KNOBS } from "./sim/rules.js";
import { canSpend } from "./sim/budget.js";
import { DEFAULT_BUDGET } from "./sim/great-work.js";
import { lockedReason, chapterOf } from "./sim/progression.js";
import { costOf, canPaint, roadL } from "./sim/ops.js";
import { isPavedGround, plazaTiles } from "./sim/sidewalk.js";
import { freightDrive, yardLayout } from "./sim/rail-fleet.js";
import { elevatedAxis } from "./sim/elevated.js";
import { groundStationPlan } from "./sim/ground-station.js";
import { previewDepot } from "./sim/refuse.js";
import { lotSpaces, parkingGate, parkingStrip } from "./sim/parking.js";
import { previewBoulevards, previewCounts } from "./boulevards.js";
import { GREENERY, greeneryScope, inspectGreenery } from "./greenery.js";
import { RESPONSE_RANGE } from "./sim/response-routes.js";
import { responseScope, STATIONS } from "./response-scope.js";
import { goodsScope, HUBS } from "./goods-scope.js";
import { pinTarget } from "./follow.js";
import { TOOL_BY_ID, TOOL_BY_KEY, PLACE_TOOLS, GHOST_TOOLS, SURFACE_TOOLS, PLAZA_TOOLS, labelForOp, toolForOp, spriteForTool } from "./tools.js";
import { clampUse, useBrushLabel } from "./sim/use.js";
const PAN_SPEED = 700; // projection px per second
const isParking = kind => kind === "parking" || kind === "parkingSpot" || kind === "publicParking";
const stripTool = kind => kind==="parkingStrip" || kind==="residentStrip";
const emptyPlaza = "No clear paving. Drag over unused concrete (F9) or a rail slab.";

export function createInput(canvas, app) {
  const state = {
    tool: "R",
    density: app.world?.flags.campaign ? 1 : 3, // 3 Heavy, 1 Light
    use: 0, // 16-bit checkbox union; zero is mixed (stable bits in sim/use.js)
    hover: null, // [tx, ty] | null
    lastHover: null, // last map tile, retained only for palette cost previews
    pinned: null, // tile index | null
    pinnedCitizen: null, // stable citizen id; never a short-lived walker object
    drag: null, // { ax, ay, bx, by, shift, plaza }
    pan: null, // { sx, sy, cx, cy }
    mouse: { x: 0, y: 0, inside: false },
    cost: null, // { op, cost, tiles, refused }
  };
  const held = new Set();

  const world = () => app.world;

  function syncThoughts(tile = state.hover) {
    const inspecting = state.tool === "inspect";
    app.walkers.setCursor(inspecting && state.mouse.inside ? tile : null, inspecting ? state.pinnedCitizen : null);
  }
  function repickAfterCameraMove() {
    const tile = state.mouse.inside ? app.renderer.pick(state.mouse.x, state.mouse.y, app.camera) : null;
    const changed = !tile !== !state.hover || (tile && state.hover && (tile[0] !== state.hover[0] || tile[1] !== state.hover[1]));
    state.hover = tile;
    if (tile) state.lastHover = tile;
    syncThoughts();
    if (changed && state.tool !== "inspect") refreshCost();
  }
  function clearPins() {
    app.stopFollowing?.();
    state.pinned = null;
    state.pinnedCitizen = null;
    syncThoughts();
  }
  // A market tool selects its own size even after zoning at another density.
  function brushDensity(id, requested) {
    if (id === "market") return 1;
    if (id === "largeMarket") return 3;
    if (TOOL_BY_ID[id]?.op.kind === "zone" && (requested === 1 || requested === 3)) return requested;
    return chapterOf(world()) < 2 ? 1 : state.density;
  }
  function setTool(id, density) {
    id = marketKind(id, density);
    if (id === "greatWork" && app.world.greatWork) {
      app.ui.inspectGreatWork();
      return;
    }
    const next = brushDensity(id, density);
    const reason = lockedReason(app.world, { ...(TOOL_BY_ID[id]?.op || { kind: id }), density: next });
    if (reason) { app.ui.flash(reason); return; }
    if (id !== "inspect") app.stopFollowing?.();
    if (id !== "use" && !TOOL_BY_ID[id]) throw new Error(`input: unknown tool '${id}'`);
    state.tool = id;
    state.density = next;
    state.drag = null;
    state.cost = null;
    app.ui.setTool(id, state.density);
    app.ui.setCost("");
    syncThoughts(id === "inspect" && state.mouse.inside ? state.hover : null);
    if (state.mouse.inside && state.hover && id !== "inspect") refreshCost();
    else if (id !== "use") {
      const preview = previewTool(id);
      if (preview.text) app.ui.setCost(preview.text, preview.refused);
    }
  }

  function setUse(mask) {
    state.use = clampUse(mask);
    if (state.tool !== "use") setTool("use");
    else app.ui.setTool("use", state.density);
    app.ui.flash(`Use brush: ${useBrushLabel(state.use)}.`);
    refreshCost(); // a checkbox changed while a rectangle may already be down
  }

  function screenXY(e) {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  // ---- ops from the current drag ------------------------------------------------------
  function dragOp() {
    const d = state.drag;
    if (!d) return null;
    const w = world();
    const spec = TOOL_BY_ID[state.tool]?.op;
    switch (spec?.kind || state.tool) {
      case "zone":
        return { kind: "zone", zone: spec.zone, x0: d.ax, y0: d.ay, x1: d.bx, y1: d.by, density: state.density };
      case "tree": case "bulldoze": case "plaza": case "grass": case "dirt": case "concrete":
        return { kind: spec.kind, x0: d.ax, y0: d.ay, x1: d.bx, y1: d.by };
      case "use":
        return { kind: "use", use: state.use, x0: d.ax, y0: d.ay, x1: d.bx, y1: d.by };
      case "road": case "footpath": case "wall": case "rail": case "elevatedRail": case "camera":
        if (d.plaza) return {kind:"footpath",tiles:plazaTiles(w,d.ax,d.ay,d.bx,d.by)};
        return { kind: spec.kind, tiles: roadL(w, d.ax, d.ay, d.bx, d.by, d.shift) };
      default:
        return null;
    }
  }

  const placeOp = (kind, tx, ty) => (kind === "market" ? { kind, tx, ty, density: 1 } : { kind, tx, ty });

  function clickOp(tx, ty) {
    if (PLACE_TOOLS.includes(state.tool)) return placeOp(TOOL_BY_ID[state.tool].op.kind, tx, ty);
    return null;
  }

  /**
   * The op a HOVER should be costed as — which is not the same question as
   * what a click would do. A drag tool that draws a GHOST needs a plan under
   * the cursor as well, or `ok` is false on every tile and the ghost renders
   * refused-red even on ground that would take it. Flat drags (road, wall,
   * rail) still get nothing, exactly as before, because they have no ghost.
   */
  function hoverOp(tx, ty) {
    const id = state.tool;
    const priced = TOOL_BY_ID[id]?.op.kind === "zone" || id === "footpath" || id === "plaza" || id === "elevatedRail" || GHOST_TOOLS.includes(id);
    return priced ? previewOp(id, tx, ty) : clickOp(tx, ty);
  }

  function previewOp(id, tx, ty, density = state.density) {
    const tool = TOOL_BY_ID[id];
    if (!tool || tool.op.kind === "inspect") return null;
    const kind = tool.op.kind;
    if (PLACE_TOOLS.includes(id)) return placeOp(kind, tx, ty);
    if (kind === "zone") return { kind, zone: tool.op.zone, x0: tx, y0: ty, x1: tx, y1: ty, density };
    if (["road", "footpath", "wall", "rail", "elevatedRail", "camera"].includes(kind)) return { kind, tiles: [idx(world(), tx, ty)] };
    return { kind, x0: tx, y0: ty, x1: tx, y1: ty };
  }

  function affordable(cost) {
    return canSpend(world(),cost).ok;
  }

  function boulevardLabel(changes) {
    if (!changes?.size) return "";
    const { four, six } = previewCounts(changes);
    if (four && six) return ` · New boulevard sections · ${four} × 4-lane · ${six} × 6-lane`;
    const count = four || six;
    return ` · ${count} new ${six ? 6 : 4}-lane boulevard section${count === 1 ? "" : "s"}`;
  }

  function removesGreatWork(op, plan) {
    const work = world().greatWork;
    return op.kind === "bulldoze" && work && plan.tiles.some(t => t.i === work.site);
  }

  function previewPlan(op) {
    const w = world(), plan = costOf(w,op);
    if (op.kind==="station" && !plan.station)
      return {...plan,station:groundStationPlan(w,idx(w,op.tx,op.ty))};
    if (op.kind==="road" && op.tiles.length===1 && w.decoration[op.tiles[0]])
      return {...plan,reason:"Bulldoze the decoration first. The path stays."};
    if (!plan.reason && !plan.tiles.length && op.x0!=null && op.x0===op.x1 && op.y0===op.y1) {
      const i = idx(w,op.x0,op.y0);
      if (SURFACE_TOOLS.includes(op.kind) && w.decoration[i])
        return {...plan,reason:"Bulldoze the decoration before repainting."};
      if (SURFACE_TOOLS.includes(op.kind) && !canPaint(w,i))
        return {...plan,reason:isPavedGround(w,i) && (w.elevated[i] || elevatedAnchor(w,i)>=0)
          ? "The slab under elevated rail stays paved." : "Paint open land or ordinary footpaths."};
      if (op.kind==="tree" && w.surface[i]===SURFACE.CONCRETE && canPaint(w,i)) {
        if (w.terrain[i]===TERRAIN.TREE) return {...plan,reason:"A tree already grows here in exposed soil."};
        if (w.footpath[i]) return {...plan,reason:"Remove the path and paint grass or dirt before planting."};
        return {...plan,reason:"Repaint concrete with grass or dirt before planting."};
      }
    }
    return plan;
  }

  function zoneLabel(op, plan) {
    const tool = toolForOp(op);
    const name = `${op.density === 1 ? "Light" : "Heavy"} ${tool.label}`;
    const n = plan.tiles?.length;
    if (n) return `${name} · ${n} tile${n === 1 ? "" : "s"} · §${plan.cost.toLocaleString()}`;
    const price = `§${KNOBS.COST["zone" + tool.id]}/tile`;
    return `${name} · ${price} · ${plan.reason || (plan.tiles ? "No change" : "Drag to zone")}`;
  }

  function costLabel(op, plan, boulevards, entry, drag) {
    const label = quoteLabel(op,plan,boulevards,entry,drag);
    if (!plan.frontage) return label;
    const edge = plan.frontage==="plaza" ? "Paved plaza" : "Parking";
    const warning = plan.needsGate ? " · Trucks need a road along one edge"
      : plan.needsRoad ? " · Road needed for service" : "";
    return label+" · "+edge+warning;
  }

  function quoteLabel(op, plan, boulevards, entry, drag) {
    if (op.kind === "zone") return zoneLabel(op, plan);
    const n = plan.tiles.length;
    const name = op.kind === "use" ? `Use ${useBrushLabel(op.use).split(" — ")[0]}` : labelForOp(op);
    if (op.kind==="station") {
      const {width,height,center} = plan.station;
      const price = `${name}: ${width}×${height} · §${KNOBS.COST.station}`;
      if (plan.reason) return `${price} · ${plan.reason==="blocked" ? "Choose three straight rail tiles." : plan.reason}`;
      const w = world();
      const at = center!==idx(w,op.tx,op.ty) ? ` · Centre (${center%w.w}, ${Math.floor(center/w.w)})` : "";
      return `${price}${at} · Road or footpath within ${KNOBS.ROAD_REACH} tiles`;
    }
    if (PLAZA_TOOLS.includes(op.kind)) {
      const price = KNOBS.COST[op.kind];
      const effect = `Walkers +${KNOBS.TREE_MOOD} mood · Nearby land +${KNOBS.LV_NATURE} · No upkeep`;
      return `${name}: §${price} · ${plan.reason || effect}`;
    }
    if (op.kind==="footpath" && drag?.plaza && !op.tiles.length) return `Plaza: ${emptyPlaza}`;
    if (op.kind==="footpath" && op.tiles.length===1 && world().footpath[op.tiles[0]])
      return (isPavedGround(world(),op.tiles[0]) ? "Paved sidewalk" : "Dirt footpath")+" · Already here";
    if (plan.reason) return `${name}: ${plan.reason}`; // the old reasons ARE the word "blocked"; a rule with something to say (the level crossing, SPEC §7.9) says it here
    if (op.kind==="plaza") {
      const skipped=(Math.abs(op.x1-op.x0)+1)*(Math.abs(op.y1-op.y0)+1)-n;
      const w=world();
      let upgrades=0, trees=0;
      for (const {i} of plan.tiles) {
        if (w.footpath[i]) upgrades++;
        if (w.terrain[i]===TERRAIN.TREE) trees++;
      }
      const price=plan.cost ? "§"+plan.cost.toLocaleString() : "Free upgrade";
      const free=upgrades && upgrades<n ? " · "+upgrades+" paved free" : "";
      const clearing=trees ? ` · Clears ${trees} tree${trees===1?"":"s"}` : "";
      return `Plaza · ${n} tile${n===1?"":"s"} · ${price}${clearing}${free}${skipped ? " · "+skipped+" skipped" : ""}`;
    }
    if (SURFACE_TOOLS.includes(op.kind)) {
      const area = (Math.abs(op.x1-op.x0)+1)*(Math.abs(op.y1-op.y0)+1);
      if (!n) return `${name}: ${area===1 ? "Already "+op.kind+" · No change" : "No open tiles to change"}`;
      const w = world();
      let trees=0, paths=0;
      for (const {i} of plan.tiles) {
        if (w.terrain[i]===TERRAIN.TREE) trees++;
        if (w.footpath[i] && isPavedGround(w,i)!==(op.kind==="concrete")) paths++;
      }
      const repaint = paths ? ` · ${paths} ${op.kind==="concrete" ? "paved sidewalk" : "dirt path"}${paths===1 ? "" : "s"}` : "";
      const impact = trees ? ` · Keeps ${trees} tree${trees===1 ? "" : "s"}` : "";
      const skipped = area>n ? ` · ${area-n} skipped` : "";
      const charge = plan.cost ? `§${plan.cost.toLocaleString()}` : "Free";
      return `${name}: ${n} tile${n===1 ? "" : "s"} · ${charge}${impact}${repaint}${skipped}`;
    }
    if (!n && op.kind === "tree") return `${name}: New trees need open grass or dirt.`;
    if (!n) return `${name}: nothing to do`;
    if (op.kind==="bulldoze" && plan.tiles.every(t=>world().decoration[t.i]))
      return `${name}: Remove ${n} decoration${n===1 ? "" : "s"} · §${plan.cost} · Sidewalk stays`;
    if (op.kind === "greatWork")
      return `${name}: 13×13 · §${plan.cost.toLocaleString()} · Up to §${DEFAULT_BUDGET}/month · Six sections`;
    if (removesGreatWork(op, plan))
      return `${name}: Removes The Great Work and its dedications · §${plan.cost.toLocaleString()}`;
    if (op.kind === "elevatedStation")
      return `${name}: 3×3 · §${plan.cost.toLocaleString()} · Road or footpath within ${KNOBS.ROAD_REACH} tiles`;
    if (stripTool(op.kind)) {
      const {width,height} = plan.strip;
      return `${name}: ${width}×${height} · §${plan.cost.toLocaleString()} · ${KNOBS.PARKING_STRIP_SPACES} ${op.kind==="residentStrip" ? "resident cars" : "visitor bays"} · ${KNOBS.PARKING_WALK} road steps`;
    }
    if (isParking(op.kind)) {
      const w = world(), side = CIVIC_SIDE[op.kind];
      if (entry === undefined) entry = parkingGate(w,idx(w,op.tx,op.ty),side);
      const total=entry?.court?.group.entrances.length;
      const gate = total>1 ? `${total} street entrances` : entry
        ? `${entry.court?.parent ? "Shared entrance" : "Entrance"} (${entry.gate % w.w}, ${Math.floor(entry.gate / w.w)})` : "Paved road needed along an edge";
      const purpose = side===1 ? `1 car · Nearest home within ${KNOBS.PARKING_WALK} road steps`
        : op.kind==="publicParking" ? `${lotSpaces(entry)} visitor bays` : `${lotSpaces(entry)} shared spaces`;
      return `${name}: ${side}×${side} · §${plan.cost.toLocaleString()} · ${purpose} · ${gate}`;
    }
    if (op.kind === "elevatedRail") {
      const skipped = op.tiles.length - n;
      return `${name}: ${n} tile${n === 1 ? "" : "s"} · §${plan.cost.toLocaleString()}${skipped ? ` · ${skipped} skipped` : ""}`;
    }
    if (op.kind === "market" || op.kind === "largeMarket") {
      const side = CIVIC_SIDE[op.kind];
      const form = op.kind === "largeMarket" ? `Heavy · ${KNOBS.LARGE_MARKET_SCALE}× storage and pen space` : "Light";
      return `${name}: ${side}×${side} · §${plan.cost.toLocaleString()} · ${form}`;
    }
    const utility = KNOBS.UTILITIES[op.kind];
    if (utility) {
      const { service, capacity, side } = utility;
      const { supply = 0, demand = 0 } = world().utilities?.[service] || {};
      return `${name} · ${side}×${side} · §${plan.cost.toLocaleString()} · ${service === "water" ? "Water" : "Power"} after building  ${(capacity + supply).toLocaleString()} of ${demand.toLocaleString()}`;
    }
    if (HUBS[op.kind]) {
      const w = world(), side = CIVIC_SIDE[op.kind];
      const { roads, sourceCount, shopCount, railExit, road } = goodsScope(w, idx(w, op.tx, op.ty), op.kind);
      const reach = roads.size ? `${sourceCount} supplier${sourceCount === 1 ? "" : "s"} · ${shopCount} shop${shopCount === 1 ? "" : "s"}` : "No open road";
      const exits = railExit ? (road ? " · Rail & road" : " · Rail export") : road ? " · Road export" : "";
      return `${name}: ${side}×${side} · §${plan.cost.toLocaleString()} · ${reach}${exits}`;
    }
    if (STATIONS[op.kind]) {
      const w = world(), side = CIVIC_SIDE[op.kind];
      const { roads } = responseScope(w, idx(w, op.tx, op.ty), op.kind);
      const reach = roads.size ? `${roads.size} road tile${roads.size === 1 ? "" : "s"} within ${RESPONSE_RANGE} steps` : "No open road for dispatch";
      return `${name}: ${side}×${side} · §${plan.cost.toLocaleString()} · ${reach}`;
    }
    if (GREENERY[op.kind]) {
      const { bonus, radius } = GREENERY[op.kind];
      const size = CIVIC_SIDE[op.kind];
      if (op.kind==="tree") {
        const skipped = (Math.abs(op.x1-op.x0)+1)*(Math.abs(op.y1-op.y0)+1)-n;
        if (skipped>0) return `${name}: ${n} new tree${n===1 ? "" : "s"} · §${plan.cost.toLocaleString()} · ${skipped} skipped`;
      }
      const count = size ? `${size}×${size} · ` : n > 1 ? `×${n} · ` : "";
      const cleared = size ? plan.tiles.filter(tile => world().terrain[tile.i] === TERRAIN.TREE).length : 0;
      const reach = size ? `+${bonus} land value within ${radius} tiles` : `+${bonus} land value per adjacent tree`;
      return `${name}: ${count}§${plan.cost.toLocaleString()} · ${reach}${cleared ? ` · clears ${cleared} tree${cleared === 1 ? "" : "s"}` : ""}`;
    }
    if (isRailYard(CIVIC_OF_KIND[op.kind])) {
      const {width, height, links} = plan.yard;
      const track = links.length === 2 ? "Through line" : links.length ? "One end connected" : "Connect track at either end";
      const price = `${name}: ${width}×${height} · §${plan.cost.toLocaleString()}`;
      if (op.kind === "freightYard") {
        const w = world();
        const gates = freightDrive(w, idx(w, op.tx, op.ty), width);
        const road = gates.entry < 0 || gates.exit < 0 ? "Gates off map · Move inland"
          : gates.entryOpen && gates.exitOpen ? "Both truck gates connected"
          : gates.entryOpen ? "Road to marked exit on long side"
          : gates.exitOpen ? "Road to marked entry on long side"
          : "Road to both marks on long side";
        return `${price} · ${road} · ${track}`;
      }
      const access = op.kind === "passengerStation" ? ` · Road or path within ${KNOBS.ROAD_REACH} tiles for riders` : "";
      return `${price} · ${track}${access}`;
    }
    if (op.kind === "sanitation" || op.kind === "garbage") {
      // The plan contains every tile of a single building.
      const side = CIVIC_SIDE[op.kind];
      const cost = `${name}: ${side}×${side} · §${plan.cost.toLocaleString()}`;
      if (op.kind === "sanitation") return cost;
      // A disconnected depot can be built ahead of the connecting road.
      const w = world();
      const route = !w.infrastructure?.total.sanitation ? "Needs a dump"
        : !w.infrastructure.counts.sanitation ? "Dump closed"
        : previewDepot(w, op.tx, op.ty) ? "Road to dump available" : "No road route to dump";
      return `${cost} · ${route}`;
    }
    if (op.kind==="bulldoze" && plan.tiles.every(t=>t.what==="ground station")) {
      const count = n/3;
      return `${name}: ${count===1 ? "Ground station" : count+" ground stations"} · Track stays · §${plan.cost.toLocaleString()}`;
    }
    if (op.kind === "bulldoze" && plan.tiles.every(t => t.what === "elevated station" || t.what === "elevated rail")) {
      const station = plan.tiles.some(t => t.what === "elevated station");
      const track = plan.tiles.some(t => t.what === "elevated rail");
      const layer = !station ? "Elevated rail" : track ? "Elevated stations and rail" : "Elevated station · Track stays";
      return `${name}: ${layer} · §${plan.cost.toLocaleString()} · Ground stays`;
    }
    // costOf() counts the empty zoned lots a road paves over (`replaced`, no
    // refund) and the built lots a bulldoze empties of animals (`evicts`, not undoable).
    const repl = plan.replaced ? ` · replaces ${plan.replaced} zoned lot${plan.replaced === 1 ? "" : "s"}` : "";
    if (op.kind === "footpath") {
      const plaza = drag?.plaza;
      const area = plaza ? (Math.abs(drag.bx-drag.ax)+1)*(Math.abs(drag.by-drag.ay)+1) : op.tiles.length;
      const skipped = area - n;
      const w = world();
      let paved=plaza ? n : 0, trees=0;
      if (!plaza) for (const {i} of plan.tiles) {
        if (isPavedGround(w,i)) paved++;
        if (w.terrain[i]===TERRAIN.TREE) trees++;
      }
      const type = plaza ? "Pedestrian plaza" : paved===n ? "Paved sidewalk" : paved ? name : "Dirt footpath";
      const mix = paved && paved<n ? ` · ${paved} paved · ${n-paved} dirt` : "";
      const clearing = trees ? ` · clears ${trees} tree${trees === 1 ? "" : "s"}` : "";
      const hint = !drag && paved ? " · Ctrl-drag for a plaza" : "";
      return `${type}: ${n} tile${n === 1 ? "" : "s"} · §${plan.cost.toLocaleString()}${mix}${skipped ? " · " + skipped + " skipped" : ""}${clearing}${repl}${hint}`;
    }
    const bridges = plan.tiles.filter((t) => t.what === "bridge" || t.what === "rail bridge").length;
    const tunnels = plan.tiles.filter((t) => t.what === "tunnel").length;
    const crossings = plan.tiles.filter((t) => t.what === "crossing").length;
    const extra = bridges ? ` (${bridges} bridge)` : tunnels ? ` (${tunnels} tunnel${tunnels === 1 ? "" : "s"})` : crossings ? ` (${crossings} level crossing${crossings === 1 ? "" : "s"})` : "";
    const ev = plan.evicts ? ` · turns out ${plan.evicts} lot${plan.evicts === 1 ? "" : "s"} (no undo)` : "";
    const fleet = op.kind === "bulldoze" && plan.tiles.some(t => world().railYards[t.i])
      ? " · removes the yard’s purchased trains and cars" : "";
    const paved = op.kind === "road" && plan.tiles.filter(t => world().footpath[t.i]).length;
    const upgrade = paved ? ` · Converts ${paved} path tile${paved === 1 ? "" : "s"}` : "";
    return `${name} ×${n}${extra} = §${plan.cost.toLocaleString()}${upgrade}${boulevardLabel(boulevards)}${repl}${ev}${fleet}`;
  }

  function refreshCost() {
    if (app.camera.fit) return;
    const op = state.drag ? dragOp() : state.hover && hoverOp(state.hover[0], state.hover[1]);
    if (!op) { state.cost = null; app.ui.setCost(""); return; }
    const plan = previewPlan(op);
    const refused = !!plan.reason || (plan.tiles.length > 0 && !affordable(plan.cost));
    state.cost = { op, cost: plan.cost, tiles: plan.tiles.map((t) => t.i), refused, reason: plan.reason };
    // The price and the painted ghost share one preview of the buildable tiles.
    if (op.kind === "road") state.cost.boulevards = previewBoulevards(world(), plan.tiles);
    if (op.kind === "station") state.cost.station = plan.station;
    // One frontage check for the price and ghost, even on a corner site.
    if (isParking(op.kind)) state.cost.entry = plan.entry ?? null;
    if (stripTool(op.kind)) state.cost.strip = plan.strip || parkingStrip(world(),idx(world(),op.tx,op.ty));
    const label = costLabel(op, plan, state.cost.boulevards, state.cost.entry, state.drag);
    app.ui.setCost(refused && !plan.reason ? `${label} — ${world().flags.receivership ? "receivership" : "cannot afford"}` : label, refused);
  }

  function previewTool(id, density) {
    id = marketKind(id, density);
    const tool = TOOL_BY_ID[id];
    if (!tool) return { text: "", refused: false };
    if (id === "greatWork" && world().greatWork)
      return { text: "The Great Work: Visit the site to check progress, funding and dedications.", refused: false };
    if (tool.op.kind === "inspect") return { text: `${tool.label}: ${tool.hint}`, refused: false };
    const tile = state.hover || state.lastHover;
    const next = brushDensity(id, density);
    if (!tile && tool.op.kind === "zone") {
      const op = { ...tool.op, density: next };
      const reason = lockedReason(world(), op);
      return { text: zoneLabel(op, { reason }), refused: !!reason };
    }
    if (!tile && SURFACE_TOOLS.includes(id)) {
      return {text: `${tool.label}: Free · ${tool.hint}`, refused:false};
    }
    if (!tile && PLAZA_TOOLS.includes(id))
      return {text: `${tool.label}: §${KNOBS.COST[id]} · ${tool.hint}`, refused:false};
    if (!tile && (id==="footpath" || id==="plaza")) return {text: `${tool.label} · §${KNOBS.COST.footpath}/tile · ${tool.hint}`, refused:false};
    if (!tile && (isParking(id) || stripTool(id) || id === "market" || id === "largeMarket" || id === "station" || id === "elevatedStation" || id === "elevatedRail" || id === "greatWork")) {
      const reason = lockedReason(world(), { kind: id, density: next });
      const price = `§${KNOBS.COST[id]}${id === "elevatedRail" ? "/tile" : ""}`;
      return { text: `${tool.label}: ${reason || `${price} · ${tool.hint}`}`, refused: !!reason };
    }
    if (!tile) return { text: `${tool.label}: point at the map for its cost`, refused: false };
    const op = previewOp(id, tile[0], tile[1], next);
    const plan = previewPlan(op);
    const refused = !!plan.reason || (plan.tiles.length > 0 && !affordable(plan.cost));
    // Even a single new tile can complete a three-tile stretch.
    const changes = id === "road" && plan.tiles.length ? previewBoulevards(world(), plan.tiles) : null;
    const label = costLabel(op, plan, changes);
    const text = refused && !plan.reason ? `${label} — ${world().flags.receivership ? "receivership" : "cannot afford"}`
      : id === "road" && !refused && !changes?.size ? `${label} · ${tool.hint}` : label;
    return { text, refused };
  }

  // ---- pointer -------------------------------------------------------------------------------
  function onDown(e) {
    canvas.focus();
    const [sx, sy] = screenXY(e);
    state.mouse = { x: sx, y: sy, inside: true };
    const tile = app.renderer.pick(sx, sy, app.camera);
    if (app.camera.fit) {
      // Even with a bulldozer selected, a tap here only navigates.
      if (e.button === 0 && tile) app.visitTile(...tile);
      e.preventDefault();
      return;
    }
    state.hover = tile;
    if (tile) state.lastHover = tile;
    syncThoughts(tile); // touch can begin here without a preceding pointermove
    const panButton = e.button === 1 || e.button === 2 || (e.button === 0 && state.tool === "inspect");
    if (panButton) {
      state.pan = { sx, sy, cx: app.camera.x, cy: app.camera.y, moved: false };
      if (e.button === 0 && tile) {
        // Inspect: a click pins; a drag pans (decided on up).
        state.pan.pinTile = tile;
        state.pan.pinWalker = app.renderer.pickWalker(sx, sy, app.walkers.list());
      }
      canvas.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }
    if (e.button !== 0 || !tile) return;
    const [tx, ty] = tile;
    const op = clickOp(tx, ty);
    if (op) {
      if (op.kind==="station" && (state.cost?.op.tx!==tx || state.cost.op.ty!==ty)) refreshCost();
      const plan = costOf(world(), op);
      if (plan.reason) { app.ui.flash(`${labelForOp(op)}: ${plan.reason}`); return; }
      if (!affordable(plan.cost)) { app.ui.flash(world().flags.receivership ? "Receivership: building is frozen" : `§${plan.cost.toLocaleString()} — cannot afford`); return; }
      const built = app.doOp(op);
      if (built?.ok && op.kind === "greatWork") {
        app.ui.inspectGreatWork();
        return;
      }
      if (built?.ok && isRailYard(CIVIC_OF_KIND[op.kind])) {
        setTool("inspect");
        state.pinnedCitizen = null;
        state.pinned = idx(world(), tx, ty);
      }
      refreshCost();
      return;
    }
    // Select the fill when starting the drag. Releasing Ctrl before the
    // pointer mustn't turn the plaza into a path across neighbouring lots.
    state.drag = { ax: tx, ay: ty, bx: tx, by: ty, shift: e.shiftKey,
      plaza: state.tool==="footpath" && (e.ctrlKey || e.metaKey) };
    canvas.setPointerCapture(e.pointerId);
    refreshCost();
    e.preventDefault();
  }

  function onMove(e) {
    const [sx, sy] = screenXY(e);
    state.mouse = { x: sx, y: sy, inside: true };
    if (state.pan) {
      app.stopFollowing?.();
      const z = app.camera.zoom;
      app.camera.x = state.pan.cx - (sx - state.pan.sx) / z;
      app.camera.y = state.pan.cy - (sy - state.pan.sy) / z;
      if (Math.abs(sx - state.pan.sx) + Math.abs(sy - state.pan.sy) > 4) state.pan.moved = true;
      repickAfterCameraMove();
      return;
    }
    const tile = app.renderer.pick(sx, sy, app.camera);
    const changed = !tile !== !state.hover || (tile && state.hover && (tile[0] !== state.hover[0] || tile[1] !== state.hover[1]));
    state.hover = tile;
    if (tile) state.lastHover = tile;
    syncThoughts(tile);
    if (state.drag) {
      if ((state.tool==="plaza" || SURFACE_TOOLS.includes(state.tool)) && tile && state.drag.bx===tile[0] && state.drag.by===tile[1]) return;
      // The pointer can move many times inside a single tile. A linear preview
      // changes only at a tile boundary, on Shift, or when the city refreshes.
      if ((state.tool === "road" || state.tool === "footpath" || state.tool === "elevatedRail") && tile && state.drag.bx === tile[0] && state.drag.by === tile[1] &&
          state.drag.shift === e.shiftKey) return;
      state.drag.shift = e.shiftKey;
      if (tile) { state.drag.bx = tile[0]; state.drag.by = tile[1]; }
      else {
        // Off the map: clamp to the edge so a drag to the border still works.
        const w = world();
        state.drag.bx = Math.max(0, Math.min(w.w - 1, state.drag.bx));
        state.drag.by = Math.max(0, Math.min(w.h - 1, state.drag.by));
      }
      refreshCost();
    } else if (changed || GHOST_TOOLS.includes(state.tool) && (!state.cost || state.tool !== "station" && state.tool !== "elevatedStation" && state.tool !== "greatWork")) refreshCost();
  }

  function onUp(e) {
    if (state.pan) {
      const p = state.pan;
      state.pan = null;
      if (!p.moved && p.pinTile) {
        app.stopFollowing?.();
        // Inspect click: pin (or unpin) the card.
        if (p.pinWalker?.citizen != null && pinTarget(world(), app.walkers.list(), p.pinWalker.citizen)) {
          state.pinnedCitizen = p.pinWalker.citizen;
          state.pinned = null;
        }
        else {
          const i = idx(world(), p.pinTile[0], p.pinTile[1]);
          state.pinned = state.pinned === i ? null : i;
          state.pinnedCitizen = null;
        }
        syncThoughts();
      }
      return;
    }
    if (!state.drag) return;
    const op = dragOp();
    if (state.drag.plaza && !op.tiles.length) app.ui.flash(emptyPlaza);
    state.drag = null;
    if (!op) return;
    const plan = costOf(world(), op);
    if (plan.reason || !plan.tiles.length) { refreshCost(); return; }
    if (!affordable(plan.cost)) {
      app.ui.flash(world().flags.receivership ? "Receivership: building is frozen" : `§${plan.cost.toLocaleString()} — cannot afford`);
      refreshCost();
      return;
    }
    if (removesGreatWork(op, plan) && !confirm(
      "Demolish The Great Work? The city will lose all construction progress, open sections, benefits and crew dedications.\n\nCancel to keep the monument. You can pause funding in its inspector instead."
    )) {
      refreshCost();
      return;
    }
    app.doOp(op);
    refreshCost();
  }

  function onLeave() {
    state.mouse.inside = false;
    syncThoughts(null); // a pinned citizen still speaks beside its walker while the pointer is over the card
    if (!state.drag) { state.hover = null; app.ui.setCost(""); state.cost = null; }
  }

  function onWheel(e) {
    e.preventDefault();
    const [sx, sy] = screenXY(e);
    app.zoomAt(e.deltaY < 0 ? 1 : -1, sx, sy);
    repickAfterCameraMove();
  }

  // ---- keyboard -------------------------------------------------------------------------------
  const editing = (e) => {
    const t = e.target;
    if (!t) return false;
    if (t.isContentEditable || t.tagName === "TEXTAREA" || t.tagName === "SELECT") return true;
    if (t.tagName !== "INPUT") return false;
    return !["checkbox", "radio", "button", "submit", "reset"].includes(String(t.type || "text").toLowerCase());
  };
  const activating = (e) => e.target && (["BUTTON", "A", "SUMMARY"].includes(e.target.tagName)
    || (e.target.tagName === "INPUT" && ["checkbox", "radio", "button", "submit", "reset"].includes(String(e.target.type || "").toLowerCase())));
  const PAN_KEYS = { KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0], ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0] };
  function command(k, e) {
    const tool = TOOL_BY_KEY[String(k).toUpperCase()];
    if (tool) { setTool(tool.id); return; }
    switch (k) {
      case "h": case "H": {
        if (state.tool === "market" || state.tool === "largeMarket") {
          setTool(state.tool === "market" ? "largeMarket" : "market");
          break;
        }
        const density = state.density === 3 ? 1 : 3;
        const reason = lockedReason(world(), { ...TOOL_BY_ID.R.op, density });
        if (reason) { app.ui.flash(reason); break; }
        state.density = density;
        app.ui.setTool(state.tool, state.density);
        app.ui.flash(density === 3 ? "Heavy zoning · Up to tier 3" : "Light zoning · Tier 1 only");
        refreshCost(); // an in-flight zone drag now has a different operation
        break;
      }
      case " ": app.togglePause(); break;
      case ",": app.setSpeed(-1); break;
      case ".": app.setSpeed(1); break;
      case "Backspace": app.undo(); break;
      case "u": case "U": setTool("use"); break;
      case "l": case "L": app.load(); break;
      case "o": case "O": app.cycleOverlay(); break;
      // Every letter is a tool or a command already; the evening gets the
      // slash, and takes the browser's quick-find with it below.
      case "/": app.toggleDusk(); break;
      case "r": case "R": app.news.toggle(); break;
      case "+": case "=": app.zoomAt(1); repickAfterCameraMove(); break;
      case "Home": app.toggleFit(); break;
      case "<": app.rotate(-1); break;
      case ">": app.rotate(1); break;
      case "-": case "_": app.zoomAt(-1); repickAfterCameraMove(); break;
      case "?": app.ui.openHelp(); break;
      case "n": case "N": app.ui.openNewCity(); break;
      case "Escape":
        // Two-step: a drag or a pinned card is cleared first; a clean map opens the title menu.
        if (state.drag || state.pinned != null || state.pinnedCitizen != null) { state.drag = null; clearPins(); state.cost = null; app.ui.setCost(""); }
        else app.title.open();
        break;
      default:
        break;
    }
  }

  function onKey(e) {
    if (e.key === "Escape") {
      // The title menu first (a panel goes back, the menu closes), then the news
      // reader, then the new-city dialog.
      if (app.title && app.title.isOpen()) { app.title.back(); e.preventDefault(); return; }
      if (app.news && app.news.isOpen()) { app.news.close(); e.preventDefault(); return; }
      if (app.ui.modalOpen()) { app.ui.closeModals(); e.preventDefault(); return; }
      if (app.ui.dismissTransient?.()) { e.preventDefault(); return; }
    }
    // Space by its code too: a synthetic KeyboardEvent can carry key "" with code "Space".
    const key = e.code === "Space" ? " " : e.key;
    if (editing(e)) {
      // Ctrl+S inside the save-name field must neither open the browser's Save
      // Page dialog nor rebuild the panel and erase the name being edited.
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyS") e.preventDefault();
      return;
    }
    // A reader owns its keyboard. In particular Ctrl+S cannot stack a second
    // title/save modal over it. A button inside the reader keeps native
    // Space/Enter activation; a top-strip button left focused behind the
    // reader does not get a phantom click on keyup.
    if (app.news && app.news.isOpen()) {
      const readerControl = activating(e) && e.target.closest?.("#news");
      if (key === "Tab" || (readerControl && (key === " " || key === "Enter"))) return;
      held.clear();
      if (app.news.key(e) || activating(e) || key === "Backspace" || e.ctrlKey || e.metaKey) e.preventDefault();
      return;
    }
    // Space/Enter natively activate a focused button or link. Backspace has
    // no native job there and must not navigate. Every other shortcut,
    // especially WASD and palette keys, remains global after a palette click.
    if (activating(e) && (key === " " || key === "Enter" || key === "Backspace")) {
      if (key === "Backspace") e.preventDefault();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === "KeyS") {
      e.preventDefault();
      if (!e.repeat && (!app.ui.modalOpen() || (app.title && app.title.isOpen()))) app.save();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === "KeyZ") {
      e.preventDefault();
      if (!e.repeat && !app.ui.modalOpen()) app.undo();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (app.ui.modalOpen()) { if (key === "Backspace") e.preventDefault(); return; }
    if (key === " " || key === "Backspace" || key === "PageUp" || key === "PageDown" || key === "Home" || key === "End" || key === "Insert" || (/^F\d+$/.test(key) && TOOL_BY_KEY[key]) || PAN_KEYS[e.code] || /^[nN+=\-_/]$/.test(key)) e.preventDefault();
    if (e.shiftKey && (e.code === "Comma" || e.code === "Period")) {
      e.preventDefault();
      if (!e.repeat) app.rotate(e.code === "Comma" ? -1 : 1);
      return;
    }
    if (PAN_KEYS[e.code]) {
      held.add(e.code);
      return;
    }
    if (e.repeat) return;
    // Some keyboards report the shifted digit itself.
    command(e.shiftKey && key === "5" ? "%" : e.shiftKey && key === "7" ? "&" : key, e);
  }
  function onKeyUp(e) {
    held.delete(e.code);
  }
  // Arrow keys must not scroll the page; WASD pan while held.
  function update(dt) {
    // A modal can open from a mouse click while a pan key is already held, so
    // keydown never gets a chance to clear it. Never move the hidden map.
    if ((app.news && app.news.isOpen()) || app.ui.modalOpen() || (app.title && app.title.isOpen())) {
      held.clear();
      return;
    }
    let dx = 0, dy = 0;
    for (const code of held) {
      const v = PAN_KEYS[code];
      if (v) { dx += v[0]; dy += v[1]; }
    }
    if (dx || dy) {
      app.stopFollowing?.();
      if (app.camera.fit) app.zoomAt(1);
      const s = (PAN_SPEED * dt) / app.camera.zoom;
      app.camera.x += dx * s;
      app.camera.y += dy * s;
      repickAfterCameraMove();
    }
  }

  // ---- what the renderer and the card need --------------------------------------------------
  let inspection = null;
  function greeneryForHover(w, hover) {
    if (app.ui.coverageTool !== state.tool || app.overlays === "health") return null;
    if (state.tool === "inspect") {
      if ((app.overlays && app.overlays !== "off") || hover.tx < 0 || state.pinnedCitizen != null) return null;
      const tile = idx(w, hover.tx, hover.ty);
      if (inspection?.world !== w || inspection.tile !== tile || inspection.tick !== w.tick || inspection.plaza !== w._plazaRevision ||
          inspection.cash !== w.cash || inspection.network !== w.infrastructure || w.wallsDirty) {
        inspection = { world: w, tile, tick: w.tick, cash: w.cash, plaza:w._plazaRevision, network: w.infrastructure, scope: inspectGreenery(w, tile) };
      }
      return inspection.scope;
    }
    const plan = state.cost;
    if (!GREENERY[state.tool] || !plan || plan.refused || !plan.tiles.length || (!state.drag && !state.mouse.inside)) return null;
    return plan.greenery ||= greeneryScope(w, state.tool, plan.tiles);
  }

  function responseForHover(w, hover) {
    if (app.ui.coverageTool !== state.tool || app.overlays === "health") return null;
    if (state.tool === "inspect") {
      if ((app.overlays && app.overlays !== "off") || hover.tx < 0 || state.pinnedCitizen != null) return null;
      return responseScope(w, idx(w, hover.tx, hover.ty));
    }
    const ghost = hover.ghost;
    if (!STATIONS[state.tool] || !ghost?.ok) return null;
    return responseScope(w, idx(w, ghost.tx, ghost.ty), state.tool);
  }

  function hoverForRenderer() {
    if (app.camera.fit) return null;
    const w = world();
    const h = { tx: -1, ty: -1, pinned: false, pinnedCitizen: state.pinnedCitizen, drag: null, ghost: null };
    if (state.pinned != null) { h.tx = state.pinned % w.w; h.ty = (state.pinned / w.w) | 0; h.pinned = true; }
    else if (state.hover) { h.tx = state.hover[0]; h.ty = state.hover[1]; }
    if (state.tool==="plaza" || SURFACE_TOOLS.includes(state.tool)) {
      const plan = state.cost;
      if (plan && (state.drag || state.mouse.inside)) {
        const {op,refused} = plan;
        // A blocked click gets a red diamond. Unchanged ground stays clear,
        // and a drag paints only the exact squares in the priced plan.
        const blocked = refused && !plan.tiles.length && op.x0===op.x1 && op.y0===op.y1;
        h.drag = {surface:state.tool==="plaza" ? "concrete" : state.tool,refused,tiles:blocked ? [idx(w,op.x0,op.y0)] : plan.tiles};
        if (state.tool==="plaza") h.drag.path=true;
      }
      return h;
    }
    if ((state.drag || (state.tool === "elevatedRail" || state.tool === "footpath") && state.mouse.inside) && state.cost) {
      h.drag = { tiles: state.cost.tiles, refused: state.cost.refused };
      if (state.cost.boulevards) h.drag.boulevards = state.cost.boulevards;
      if (state.tool==="footpath") h.drag.path=true;
      if (state.tool==="elevatedRail") h.drag.elevated=true;
    }
    const greenery = greeneryForHover(w, h);
    if (greenery) h.greenery = greenery;
    if (!state.drag && state.hover && GHOST_TOOLS.includes(state.tool) && state.mouse.inside) {
      const [tx, ty] = state.hover;
      // The footprint the ghost paints is the ONE table ops.js builds by (CIVIC_SIDE): a list here that stopped at the centre
      // drew a 1×1 diamond under a 2×2 Library and a 3×3 University (session 17, found in session 18).
      const size = CIVIC_SIDE[state.tool] || 1;
      const ok = !!state.cost && !state.cost.refused && state.cost.tiles.length > 0;
      if (PLAZA_TOOLS.includes(state.tool)) {
        h.ghost = {tx,ty,w:1,h:1,ok,kind:state.tool,plaza:true,sprite:app.art.decoration(state.tool)};
        return h;
      }
      // Snap the cursor to the platform's middle, leaving the original
      // pointer coordinates intact for the operation and the next pick.
      if (state.tool==="station") {
        const {center,axis,width,height} = state.cost?.station || groundStationPlan(w,idx(w,tx,ty));
        h.tx = center % w.w;
        h.ty = Math.floor(center / w.w);
        // A refused preview at x=0 can start one tile off the map. Derive
        // both coordinates here to avoid wrapping onto the previous row.
        h.ghost = {tx:h.tx-(width-1)/2,ty:h.ty-(height-1)/2,w:width,h:height,ok,
          groundStation:true,axis,sprite:app.art.groundStation(axis,w.variant[center])};
        return h;
      }
      // An elevated platform is placed on its middle rail. The renderer
      // needs the north corner, even for refused previews at the map edge.
      if (state.tool === "elevatedStation") {
        const axis = elevatedAxis(w,idx(w,tx,ty)) || "ns";
        h.ghost = { tx:tx-1, ty:ty-1, w:3, h:3, ok, elevated:true, axis, sprite:app.art.elevatedStation(axis) };
        return h;
      }
      if (stripTool(state.tool)) {
        const strip = state.cost?.strip;
        h.ghost = { tx, ty, w:strip?.width ?? 3, h:strip?.height ?? 1, facing:strip?.facing ?? 0,
          strip, ok, sprite:app.art.civic(state.tool,3) };
        return h;
      }
      // The camera gets the ghost DIAMOND and the cost, and no translucent
      // standing sprite: the owner looked at both and the diamond reads fine
      // on a street, where a 5-px mast at 0.55 alpha over asphalt does not.
      const sprite = state.tool === "camera" ? null
        : state.tool === "tree" ? app.art.tree("round")
        : state.tool === "market" || state.tool === "largeMarket" || state.tool === "greatWork" ? spriteForTool(app.art, state.tool)
        : app.art.civic(state.tool, size);
      const yard = isRailYard(CIVIC_OF_KIND[state.tool]) ? yardLayout(w,idx(w,tx,ty)) : null;
      h.ghost = { tx, ty, w: yard?.width || size, h: yard?.height || size, ok, sprite, yard };
      if (isParking(state.tool)) {
        h.ghost.kind=state.tool;
        h.ghost.entry=state.cost?.entry;
        h.ghost.facing=h.ghost.entry?.facing ?? 0;
      }
    }
    const response = responseForHover(w, h);
    if (response) h.response = response;
    if (app.ui.coverageTool === state.tool && app.overlays !== "health") {
      const proposed = HUBS[state.tool] && h.ghost?.ok;
      const inspect = state.tool === "inspect" && (!app.overlays || app.overlays === "off") &&
        h.tx >= 0 && state.pinnedCitizen == null;
      const goods = proposed ? goodsScope(w, idx(w, h.ghost.tx, h.ghost.ty), state.tool)
        : inspect && goodsScope(w, idx(w, h.tx, h.ty), null, h.pinned);
      if (goods) h.goods = goods;
    }
    return h;
  }

  /** For the hover card: the pinned or hovered thing. */
  function hoverInfo() {
    const w = world();
    if (state.pinnedCitizen != null) {
      const target = pinTarget(w, app.walkers.list(), state.pinnedCitizen);
      if (target) return { citizen: state.pinnedCitizen, walker: target.walker, target, pinned: true };
      clearPins(); // invalid imported/corrupt id only; ending a walk is not an unpin
    }
    if (state.pinned != null) return { tile: state.pinned, pinned: true };
    if (!state.mouse.inside || state.drag) return state.hover ? { tile: idx(w, state.hover[0], state.hover[1]), pinned: false } : null;
    const wk = app.renderer.pickWalker(state.mouse.x, state.mouse.y, app.walkers.list());
    if (wk?.citizen != null) {
      const target = pinTarget(w, app.walkers.list(), wk.citizen);
      if (target) return { citizen: wk.citizen, walker: wk, target, pinned: false };
    }
    if (wk) return { walker: wk, pinned: false };
    if (!state.hover) return null;
    return { tile: idx(w, state.hover[0], state.hover[1]), pinned: false };
  }

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  // Pointer events handle the whole drag. Cancel native scrolling here so a
  // quick stroke cannot consume the next toolbar tap as a stop-scroll gesture.
  canvas.addEventListener("touchmove", (e) => {
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  canvas.addEventListener("pointercancel", () => {
    // A cancelled touch must never commit a half-drawn road or demolition.
    state.drag = state.pan = null;
    onLeave();
  });
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", () => held.clear());

  return {
    state,
    setTool,
    setUse,
    update,
    syncCamera: repickAfterCameraMove,
    hover: hoverForRenderer,
    hoverInfo,
    refreshCost,
    previewTool,
    resetGesture() {
      state.pan = state.drag = state.cost = null;
      app.ui.setCost("");
    },
    resetForCity({ keepTool = false } = {}) {
      inspection = null;
      // Keep the previous city's bulldozer, species mask and partial drag
      // from carrying over to a freshly founded or loaded city.
      state.drag = state.pan = state.hover = state.lastHover = null;
      state.mouse.inside = false;
      if (!keepTool) {
        state.use = 0;
        state.density = chapterOf(app.world) < 2 ? 1 : 3;
      }
      clearPins();
      setTool(keepTool ? state.tool : "R");
    },
    toggleDensity() { command("H", { preventDefault() {} }); },
    pinCitizen(id) {
      if (app.following !== Number(id)) app.stopFollowing?.();
      const target = pinTarget(world(), app.walkers.list(), id);
      if (!target) return false;
      state.pinnedCitizen = Number(id);
      state.pinned = null;
      setTool("inspect");
      syncThoughts();
      return true;
    },
    get tool() { return state.tool; },
    get density() { return state.density; },
    unpin() { clearPins(); },
  };
}

