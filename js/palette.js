// palette.js — the build palette. Its open section is local to this view.

import { lockedReason, chapterOf } from "./sim/progression.js";
import { TOOLS, TOOL_BY_ID, SURFACE_TOOLS, PLAZA_TOOLS } from "./tools.js";
import { KNOBS } from "./sim/rules.js";
import { AMBULANCE_RANGE } from "./sim/aid-routes.js";
import { hasPolice } from "./sim/police-actions.js";

import { remoteIcon } from "./remote-icons.js";
import { UTILITY_TOOLS, impactText } from "./utility-panel.js";

// Keep the name, key, operation and shortcut order in tools.js. Here we only
// decide where to display each tool, including the two permanent controls.
const GROUPS = [
  ["land", "Land & zoning", "Zones, streets & parking", ["R", "C", "I", "road", "footpath", "parkingSpot", "parking", "parkingStrip", "publicParking", "farm", "market", "largeMarket"]],
  ["ground", "Ground", "Grass, dirt & concrete", SURFACE_TOOLS],
  ["utilities", "Water & power", "Wells, pumps & generation", UTILITY_TOOLS],
  ["works", "Public works", "Rail, deliveries, waste & walls", ["rail", "station", "elevatedRail", "elevatedStation", "railYard", "freightYard", "passengerStation", "delivery", "warehouse", "wall", "sanitation", "garbage"]],
  ["parks", "Parks & culture", "Plazas, parks, learning & art", ["tree", ...PLAZA_TOOLS, "park", "largePark", "library", "university", "gallery", "amphitheater", "greatWork"]],
  ["civic", "Civic services", "Governor, health & cemetery", ["governor", "doctor", "hospital", "cemetery"]],
  ["safety", "Public safety", "Fire, police & justice", ["fire", "police", "camera", "zoo", "centre"]],
];

function el(tag, cls, text) {
  const node = document.createElement(tag);
  node.className = cls;
  if (text) node.textContent = text;
  return node;
}

function toolButton(id, label) {
  const button = el("button", "palette-tool");
  button.type = "button";
  const icon = el("span", "palette-icon");
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = remoteIcon(id);
  button.append(icon, el("span", "palette-label", label));
  return button;
}

const fleetPrices = `One engine and car cost §${KNOBS.COST.train}. Each extra car costs §${KNOBS.COST.railCar}.`;
const footprint = {parkingSpot:"1×1", parking:"3×3", parkingStrip:"1×3", publicParking:"3×3", station:"1×3"};
const PURPOSE = {
  R: "Homes for villagers.", C: "Shops and commercial jobs.", I: "Industrial jobs; produces pollution.",
  market: `Holds ${KNOBS.MEAT_CAP} fresh cuts. The animal pen grows with trade. Creates jobs, spreads dread and attracts crime. A cart can race an ambulance.`,
  largeMarket: `Holds ${KNOBS.MEAT_CAP * KNOBS.LARGE_MARKET_SCALE} fresh cuts. The animal pen has ${KNOBS.LARGE_MARKET_SCALE}× the space at each stage. Creates jobs, spreads dread and attracts crime. A cart can race an ambulance.`,
  road: `Convert a footpath into a road for §${KNOBS.COST.road - KNOBS.COST.footpath}/tile. Drag to bend or hold Shift to draw straight. Span water for a bridge or cross rail at right angles.`,
  footpath: "Paved sidewalk on concrete and under elevated rail. Dirt path elsewhere. Links homes, shops, parks and platforms. Pedestrians only. No upkeep.",
  parkingSpot: "Residents only. No upkeep.",
  parking: `Affluent homes within ${KNOBS.PARKING_HOME} road steps can reserve spaces. High-density homes get first choice. Visitors use spare spaces for free.`,
  parkingStrip: `Visitors only, within ${KNOBS.PARKING_WALK} road steps of their destination. Parking meters can earn §${KNOBS.PARKING_FEE} per visit.`,
  publicParking: `Visitors only. No home reservations. Parking meters can earn §${KNOBS.PARKING_FEE} per visit.`,
  wall: "Blocks passage and service coverage except through road or rail tunnels.",
  rail: "Cross water for a bridge or meet roads of any width at right angles for a level crossing. Elevated rail avoids road collisions.",
  elevatedRail: "Holds trains above traffic without stopping vehicles below. Shift keeps the track straight.",
  elevatedStation: `Passengers use a road or footpath within ${KNOBS.ROAD_REACH} tiles of any edge. Connect two stops to start service.`,
  railYard: fleetPrices,
  freightYard: `Link both road gates and run track to the outside rail marker to export surplus goods. ${fleetPrices}`,
  delivery: `Place between suppliers and shops. One van carries ${KNOBS.DELIVERY_LOAD} goods. §${KNOBS.UPKEEP_DELIVERY}/year.`,
  warehouse: `Stores ${KNOBS.WAREHOUSE_STOCK} goods. Each truck carries ${KNOBS.WAREHOUSE_LOAD}. Ships surplus via the outside road or a commercial rail yard. §${KNOBS.UPKEEP_WAREHOUSE}/year.`,
  passengerStation: fleetPrices,
  station: `Connect two stops to start service. Riders need a road or footpath within ${KNOBS.ROAD_REACH} tiles of any platform edge. One stop costs §${KNOBS.UPKEEP_STATION_RAIL}/year.`,
  tree: `Plant beside a walk. Passersby gain up to +${KNOBS.TREE_MOOD} mood. All eight neighbors get +${KNOBS.LV_NATURE} land value. Emissions fall by ${-KNOBS.EMIT_TREE} here.`,
  park: `Room for one visitor. A stay earns +${KNOBS.PARK_MOOD} mood. Land value +${KNOBS.LV_PARK} within ${KNOBS.LV_PARK_RADIUS} tiles.`,
  largePark: `Room for ${KNOBS.LARGE_PARK_GUESTS} visitors. A stay earns +${KNOBS.PARK_MOOD} mood. Land value +${KNOBS.LV_LARGE_PARK} within ${KNOBS.LV_LARGE_PARK_RADIUS} tiles of its edge.`,
  greatWork: "Hires residents looking for work. Open sections welcome visitors and improve mood and population capacity across the city. Inspect to manage monthly funding.",
  zoo: "Holds sentenced citizens in prison.", centre: "Treats sentenced citizens, permanently preventing their reproduction and killings.",
  police: "Reduces nearby crime and enables citywide investigations.", fire: "Reduces fire risk, limits spread and can save burning buildings.",
  farm: "Must lie within three tiles of edge-connected river water; ponds do not qualify. Flooding or lost road access stops food production.",
  doctor: "Covered homes receive +2% natural lifespan. Any operating medical facility removes the citywide −3% lifespan penalty. Needs road access and a dry, unburned footprint to operate.",
  hospital: `One ambulance travels up to ${AMBULANCE_RANGE} road steps. Covered homes receive +3% natural lifespan. Care does not stack. Removes the citywide −3% penalty. Needs road access and a dry, unburned footprint.`,
  sanitation: `One dump handles disposal citywide. Nearby land loses up to ${KNOBS.LV_DUMP} value within ${KNOBS.DUMP_RADIUS} tiles, even when the dump closes.`,
  garbage: `Each truck collects from up to ${KNOBS.INFRA_CAPACITY} residents within ${KNOBS.GARBAGE_STEPS} road steps. The road to the dump can be any length.`,
};

function basePrice(tool) {
  if (SURFACE_TOOLS.includes(tool.id)) return "Free";
  const cost = KNOBS.COST[tool.op.kind === "zone" ? `zone${tool.id}` : tool.id];
  if (cost == null) return "Free";
  const perTile = ["zone", "road", "footpath", "rail", "elevatedRail", "wall", "tree", "camera", "bulldoze"].includes(tool.op.kind);
  return `§${cost.toLocaleString("en-US")}${perTile ? "/tile" : ""}`;
}

export function toolTooltip(world, tool) {
  if (tool.id === "greatWork" && world.greatWork)
    return "The Great Work · Hotkey !\nVisit the monument to see progress, funding and dedications.";
  let price = basePrice(tool);
  if (tool.id === "road") price += ` · Bridges §${KNOBS.COST.bridge}/tile`;
  if (tool.id === "rail") price += `; rail bridges §${KNOBS.COST.railBridge}/tile`;
  if (tool.id === "bulldoze") price += `; trees §${KNOBS.COST.bulldozeTree}/tile; occupied demolition cannot be undone`;
  else if (tool.id === "footpath") price += ` · §${KNOBS.COST.bulldozeTree} extra per tree cleared`;
  else if (PLAZA_TOOLS.includes(tool.id)) price += ` · 1×1 · No upkeep\nUp to +${KNOBS.TREE_MOOD} mood for walkers, shared with trees. +${KNOBS.LV_NATURE} land value next door.`;
  else if (price !== "Free" && tool.id !== "tree") price += "; clearing costs extra where needed";
  const needs = tool.op.kind === "zone" ? ` Needs a ${tool.id === "I" ? "road" : "road or footpath"} within ${KNOBS.ROAD_REACH} tiles. Buildings grow when demand permits.` : "";
  const locked = lockedReason(world, { ...tool.op, density: 1 });
  const spec = KNOBS.UTILITIES[tool.id];
  if (SURFACE_TOOLS.includes(tool.id)) price += " · No upkeep. Click or drag a rectangle over open land or ordinary footpaths.";
  if (spec) price += `\n${impactText(spec)}${spec.radius ? " within "+spec.radius+" tiles" : ""}. No roads, pipes or wires needed.`;
  return `${tool.label} · Hotkey ${tool.key}\n${price}\n${tool.hint}${needs}${PURPOSE[tool.id] ? `\n${PURPOSE[tool.id]}` : ""}${locked ? `\n🔒 ${locked}` : ""}`;
}

export function createPalette(app) {
  const host = document.getElementById("palette");
  if (!host) throw new Error("palette: #palette is missing");
  host.innerHTML = "";
  const quick = el("div", "palette-quick");
  const groups = el("div", "palette-groups");
  // On phones the open toolbox covers the map status bar.
  const supply = el("div","palette-utilities");
  const water = el("b"), power = el("b");
  supply.append(water,power);
  host.append(el("h2", "palette-heading", "Toolbox"), quick, supply, groups);
  const picked = () => host.dispatchEvent?.(new CustomEvent("tool-picked", { bubbles: true }));

  const buttons = new Map();
  const prices = new Map();
  const preview = (tool) => {
    const p = app.input.previewTool(tool.id);
    app.ui.setCost(p.text, p.refused);
  };
  const restore = () => app.input.refreshCost();

  for (const tool of TOOLS) {
    let hovered = false, focused = false;
    const button = toolButton(tool.id, tool.label);
    button.dataset.tool = tool.id;
    button.setAttribute("aria-describedby", "cost");
    button.setAttribute("aria-keyshortcuts", tool.key);
    button.setAttribute("aria-pressed", "false");
    const price = el("span", "palette-price", basePrice(tool));
    prices.set(tool.id, price);
    button.append(price, el("kbd", "palette-key", tool.key));
    if (SURFACE_TOOLS.includes(tool.id)) {
      const note = {grass:"Restores grass · Keeps trees", dirt:"Bare earth · Keeps trees", concrete:"Keeps trees · No new planting"};
      button.append(el("span","surface-note",note[tool.id]));
    }
    const spec = KNOBS.UTILITIES[tool.id];
    if (spec) {
      const comparison = el("span","utility-spec");
      comparison.append(el("span","",`${spec.capacity.toLocaleString("en-US")} ${spec.service} tiles · §${spec.upkeep}/yr`),
        el("span","",impactText(spec)));
      button.append(comparison);
    }

    button.addEventListener("click", () => {
      if (tool.id === "greatWork" && app.world.greatWork) {
        picked();
        app.ui.inspectGreatWork();
        return;
      }
      // A locked button SAYS why (the keyboard path always did; the click was silent — hostile review 2026-09-13).
      const reason = lockedReason(app.world, { ...tool.op, density: app.input.density ?? 1 });
      if (reason) { app.ui.flash(reason); return; }
      app.input.setTool(tool.id);
      preview(tool);
      picked();
    });
    button.addEventListener("pointerenter", () => { hovered = true; preview(tool); });
    button.addEventListener("pointerleave", () => { hovered = false; if (!focused) restore(); });
    button.addEventListener("focus", () => { focused = true; preview(tool); });
    button.addEventListener("blur", () => { focused = false; if (!hovered) restore(); });
    buttons.set(tool.id, button);
  }
  quick.append(buttons.get("inspect"), buttons.get("bulldoze"));

  // Each heading remains reachable while another group is open. Keep the
  // current tool named in its collapsed heading while browsing elsewhere.
  let selected = app.input.tool;
  let open = "land";
  const sections = new Map();
  for (const [id, title, summary, ids] of GROUPS) {
    const section = el("div", "palette-section");
    const toggle = el("button", "palette-toggle");
    toggle.type = "button";
    toggle.dataset.group = id;
    const note = el("span", "palette-summary", summary);
    toggle.append(el("span", "palette-name", title), note);
    const list = el("div", "palette-list");
    list.id = `tools-${id}`;
    toggle.setAttribute("aria-controls", list.id);
    toggle.addEventListener("click", () => {
      open = open === id ? null : id;
      updateGroups();
      section.scrollIntoView?.({ block: "nearest" });
    });
    for (const toolId of ids) list.append(buttons.get(toolId));
    section.append(toggle, list);
    groups.append(section);
    sections.set(id, { toggle, note, summary, list, ids });
  }
  function updateGroups() {
    for (const [id, { toggle, note, summary, list, ids }] of sections) {
      list.hidden = open !== id;
      toggle.setAttribute("aria-expanded", String(!list.hidden));
      const active = list.hidden && ids.includes(selected);
      toggle.classList.toggle("has-tool", active);
      note.textContent = active ? `Using ${TOOL_BY_ID[selected].label}` : summary;
    }
    utilitySummary();
  }

  function utilitySummary() {
    const { toggle,note,summary } = sections.get("utilities");
    const u = app.world.utilities;
    supply.hidden = !u;
    if (!u) return;
    for (const [meter,label,network] of [[water,"Water",u.water],[power,"Power",u.power]]) {
      meter.textContent = `${label} ${network.supply} of ${network.demand}`;
      meter.classList.toggle("bad",!!network.shortage);
    }
    if (toggle.classList.contains("has-tool")) {
      note.classList.remove("shortage");
      return;
    }
    const short = [u.water.shortage && "Water", u.power.shortage && "Power"].filter(Boolean);
    note.textContent = short.length ? short.join(" & ") + " shortage" : summary;
    note.classList.toggle("shortage", !!short.length);
  }

  function openUtilities(service) {
    open = "utilities";
    updateGroups();
    const id = UTILITY_TOOLS.find(kind => KNOBS.UTILITIES[kind].service === service &&
      !buttons.get(kind).classList.contains("locked"));
    const first = buttons.get(id);
    if (!first) return;
    first.scrollIntoView?.({block:"nearest"});
    first.focus({preventScroll:true});
  }

  const police = el("div", "police-actions");
  const actions = el("div", "palette-quick");
  for (const [kind, label, description] of [
    ["interview", "Interview", "Interrogate the selected citizen: 90% catch chance for an unresolved crime; 5% wrongful collection for an innocent citizen (2.5% with funded accountability). Once per month."],
    ["collect", "Collect", "Collect the selected citizen. After founding the Governor’s Mansion, collections follow Governance sentencing laws. Before then: 60% normal, 20% harsher, 10% lighter, 10% meat market. No undo."],
  ]) {
    const button = toolButton(kind, label);
    button.dataset.action = kind;
    button.title = `${label} · Hotkey: none\nFree · Requires a police station and a selected citizen.\n${description}`;
    button.setAttribute("aria-label", button.title);
    button.addEventListener("click", () => {
      if (app.ui.modalOpen()) return;
      const citizenId = app.input.state.pinnedCitizen;
      if (citizenId == null) {
        app.input.setTool("inspect");
        app.ui.flash("Click a citizen to select them, then press Interview or Collect.");
      } else {
        app.doOp({ kind, citizenId });
      }
      picked();
    });
    actions.append(button);
  }
  police.append(el("h3", "palette-name", "Police actions"), actions, el("p", "note", "Inspect a citizen first. Collect cannot be undone."));
  sections.get("safety").list.append(police);
  let previousChapter, previousWork;
  const refresh = () => {
    police.hidden = !hasPolice(app.world);
    utilitySummary();
    const chapter = chapterOf(app.world);
    const founded = !!app.world.greatWork;
    if (chapter === previousChapter && previousWork === founded) return;
    previousChapter = chapter;
    previousWork = founded;
    for (const tool of TOOLS) {
      const button = buttons.get(tool.id);
      const reason = lockedReason(app.world, { ...tool.op, density: 1 });
      // Keep locked controls focusable so their names and unlock requirements remain readable.
      button.setAttribute("aria-disabled", String(!!reason));
      button.classList.toggle("locked", !!reason);
      button.title = toolTooltip(app.world, tool);
      button.setAttribute("aria-label", button.title);
      const unlock = reason.match(/Chapter \d+/);
      const spec = KNOBS.UTILITIES[tool.id];
      const size = spec ? ` · ${spec.side}×${spec.side}` : footprint[tool.id] ? ` · ${footprint[tool.id]}` : "";
      prices.get(tool.id).textContent = tool.id === "greatWork" && founded ? "Visit site" : unlock ? unlock[0] : basePrice(tool) + size;
    }
    // A saved game can replace a free-play city with a locked tool selected.
    if ((chapter < 2 && app.input.density > 1) || buttons.get(app.input.tool)?.classList.contains("locked")) app.input.setTool("R");
  };

  function setTool(id) {
    selected = id;
    for (const [key, { ids }] of sections) if (ids.includes(id)) open = key;
    updateGroups();
    for (const [toolId, button] of buttons) {
      const active = toolId === id;
      button.classList.toggle("on", active);
      button.setAttribute("aria-pressed", String(active));
    }
    buttons.get(id)?.scrollIntoView?.({ block: "nearest" });
  }

  setTool(app.input.tool);
  refresh();
  return { setTool, buttons, refresh, openUtilities };
}
