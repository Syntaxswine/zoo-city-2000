// palette.js — the build palette. Browsing categories keeps the current tool.

import { lockedReason, chapterOf } from "./sim/progression.js";
import { BUILD_MENUS, TOOL_BY_ID, SURFACE_TOOLS, PLAZA_TOOLS } from "./tools.js";
import { KNOBS } from "./sim/rules.js";
import { AMBULANCE_RANGE } from "./sim/aid-routes.js";
import { hasPolice } from "./sim/police-actions.js";

import { remoteIcon } from "./remote-icons.js";
import { impactText } from "./utility-panel.js";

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
const footprint = {pond:"2×2", decoFountain:"3×3", parkingSpot:"1×1", parking:"3×3", parkingStrip:"1×3", residentStrip:"1×3", publicParking:"3×3", station:"1×3", market:"3×3 · Light", largeMarket:"9×9 · Heavy"};
const PURPOSE = {
  R: "Homes for villagers.", C: "Shops and commercial jobs.", I: "Industrial jobs; produces pollution.",
  market: `Holds ${KNOBS.MEAT_CAP} fresh cuts. The animal pen grows with trade. Creates jobs, spreads dread and attracts crime. A cart can race an ambulance.`,
  largeMarket: `Holds ${KNOBS.MEAT_CAP * KNOBS.LARGE_MARKET_SCALE} fresh cuts. The animal pen has ${KNOBS.LARGE_MARKET_SCALE}× the space at each stage. Creates jobs, spreads dread and attracts crime. A cart can race an ambulance.`,
  road: `Convert a footpath into a road for §${KNOBS.COST.road - KNOBS.COST.footpath}/tile. Drag to bend or hold Shift to draw straight. Span water for a bridge or cross rail at right angles.`,
  footpath: "Paved sidewalk on concrete and under elevated rail. Dirt path elsewhere. Links homes, shops, parks and platforms. Pedestrians only. No upkeep.",
  parkingSpot: "The car waits in its bay until assigned. No upkeep.",
  residentStrip: "Residents only. Affluence breaks equal-distance ties. No parking meters.",
  parking: `Starts with ${KNOBS.PARKING_SPACES} cars, or ${KNOBS.PARKING_LINKED_SPACES} when linked. Nearest home first. Affluence breaks ties. Visitors can use unassigned bays.`,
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
  if (tool.id==="plaza") return `§${KNOBS.COST.footpath}/tile`;
  const cost = KNOBS.COST[tool.op.kind === "zone" ? `zone${tool.id}` : tool.id];
  if (cost == null) return "Free";
  const perTile = ["zone", "road", "footpath", "rail", "elevatedRail", "wall", "tree", "camera", "bulldoze"].includes(tool.op.kind);
  return `§${cost.toLocaleString("en-US")}${perTile ? "/tile" : ""}`;
}

export function toolTooltip(world, tool, density) {
  if (tool.id === "greatWork" && world.greatWork)
    return "The Great Work · Hotkey !\nVisit the monument to see progress, funding and dedications.";
  let price = basePrice(tool);
  if (tool.id === "road") price += ` · Bridges §${KNOBS.COST.bridge}/tile`;
  if (tool.id === "rail") price += `; rail bridges §${KNOBS.COST.railBridge}/tile`;
  if (tool.id === "bulldoze") price += `; trees §${KNOBS.COST.bulldozeTree}/tile; occupied demolition cannot be undone`;
  else if (tool.id === "plaza") price += " · Pedestrians only · No upkeep";
  else if (tool.id === "footpath") price += ` · §${KNOBS.COST.bulldozeTree} extra per tree cleared`;
  else if (PLAZA_TOOLS.includes(tool.id)) price += ` · 1×1 · No upkeep\nUp to +${KNOBS.TREE_MOOD} mood for walkers, shared with trees. +${KNOBS.LV_NATURE} land value next door.`;
  else if (price !== "Free" && tool.id !== "tree") price += "; clearing costs extra where needed";
  if (tool.id === "pond" || tool.id === "decoFountain") price += `\nLand +${KNOBS.LV_LARGE_PARK} within ${KNOBS.LV_LARGE_PARK_RADIUS} tiles, shared with large parks. No water supply.`;
  const needs = tool.op.kind === "zone" ? ` Needs a ${tool.id === "I" ? "road" : "road or footpath"} within ${KNOBS.ROAD_REACH} tiles. Buildings grow when demand permits.` : "";
  const locked = lockedReason(world, { ...tool.op, density: density ?? 1 });
  const spec = KNOBS.UTILITIES[tool.id];
  if (SURFACE_TOOLS.includes(tool.id)) price += " · No upkeep. Click or drag a rectangle over open land or ordinary footpaths.";
  if (spec) price += `\n${impactText(spec)}${spec.radius ? " within "+spec.radius+" tiles" : ""}. No roads, pipes or wires needed.`;
  const name = density
    ? `${tool.label} · ${density===3 ? "Heavy (high density)" : "Light (low density)"}\n${tool.key} selects this zone. H switches density.`
    : `${tool.label} · Hotkey ${tool.key}`;
  return `${name}\n${price}\n${tool.hint}${needs}${PURPOSE[tool.id] ? `\n${PURPOSE[tool.id]}` : ""}${locked ? `\n🔒 ${locked}` : ""}`;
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
  const heading = el("h2", "palette-heading", "Toolbox");
  host.append(heading, quick, supply, groups);
  const picked = () => host.dispatchEvent?.(new CustomEvent("tool-picked", { bubbles: true }));

  // Keep one lookup per tool for keyboard and focus navigation. A zone
  // has two buttons. Tree and Plaza each appear in two menus.
  const buttons = new Map(), sharedDefaults = new Map(), controls = [];
  const restore = () => app.input.refreshCost();

  function makeButton(id, group, density) {
    const tool=TOOL_BY_ID[id];
    const level=density===3 ? "Heavy" : "Light";
    const preview = () => {
      const p = app.input.previewTool(id,density);
      app.ui.setCost(p.text, p.refused);
    };
    let hovered = false, focused = false;
    const button = density ? toolButton(id+"-"+level.toLowerCase(),level) : toolButton(id,tool.label);
    button.dataset.tool = tool.id;
    button.setAttribute("aria-describedby", "cost");
    button.setAttribute("aria-pressed", "false");
    const price = el("span", "palette-price");
    button.append(price);
    if (density) {
      button.dataset.density=String(density);
    } else {
      button.setAttribute("aria-keyshortcuts", tool.key);
      button.append(el("kbd", "palette-key", ({PageUp:"PgUp",PageDown:"PgDn"})[tool.key] || tool.key));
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
      const reason = lockedReason(app.world, { ...tool.op, density: density ?? 1 });
      if (reason) { app.ui.flash(reason); return; }
      app.input.setTool(id,density);
      preview();
      picked();
    });
    button.addEventListener("pointerenter", () => { hovered = true; preview(); });
    button.addEventListener("pointerleave", () => { hovered = false; if (!focused) restore(); });
    button.addEventListener("focus", () => { focused = true; preview(); });
    button.addEventListener("blur", () => { focused = false; if (!hovered) restore(); });
    controls.push({tool,group,density,button,price});
    if (!buttons.has(id)) buttons.set(id, button);
    else if (!density) sharedDefaults.set(id, buttons.get(id));
    return button;
  }
  quick.append(makeButton("inspect"), makeButton("bulldoze"));

  function zoneRow(id,group) {
    const tool=TOOL_BY_ID[id], row=el("div","palette-zone");
    row.setAttribute("role","group");
    row.setAttribute("aria-label",tool.label);
    row.setAttribute("aria-keyshortcuts",tool.key);
    const heading=el("div","zone-heading");
    heading.append(el("b","",tool.label),el("span","",basePrice(tool)),el("kbd","palette-key",tool.key));
    row.append(heading,makeButton(id,group,1),makeButton(id,group,3));
    return row;
  }

  // A category takes over the column. Its button becomes the way back,
  // keeping keyboard focus and the next Tab on the first tool.
  let selected, selectedGroup, selectedDensity;
  let open = null;
  const sections = new Map();
  for (const [id, title, ids] of BUILD_MENUS) {
    const section = el("div", "palette-section");
    const toggle = el("button", "palette-toggle");
    toggle.type = "button";
    toggle.dataset.group = id;
    const note = el("span", "palette-summary");
    const icon = el("span","menu-icon");
    icon.setAttribute("aria-hidden","true");
    icon.innerHTML = remoteIcon("menu-"+id);
    const back = el("span", "palette-back", "All tools");
    toggle.append(icon,el("span", "palette-name", title),note,back);
    const list = el("div", "palette-list");
    list.id = `tools-${id}`;
    list.setAttribute("role","group");
    list.setAttribute("aria-label",title);
    toggle.setAttribute("aria-controls", list.id);
    toggle.addEventListener("click", () => {
      if (open === id) { showAll(); return; }
      if (ids.includes(selected)) selectedGroup=id;
      showCategory(id);
    });
    for (const toolId of ids) {
      list.append(TOOL_BY_ID[toolId].op.kind==="zone" ? zoneRow(toolId,id) : makeButton(toolId,id));
    }
    section.append(toggle, list);
    groups.append(section);
    sections.set(id, { section, toggle, back, note, list, ids });
  }

  function showCategory(id) {
    const changed = open !== id;
    open = id;
    updateGroups();
    if (changed && open) sections.get(open).list.scrollTop = 0;
  }

  function showAll() {
    const from = sections.get(open);
    showCategory(null);
    if (from) from.toggle.scrollIntoView?.({block:"nearest"});
  }

  host.addEventListener("keydown", e => {
    if (e.key !== "Escape" || !open) return;
    e.stopPropagation();
    e.preventDefault();
    const {toggle} = sections.get(open);
    showAll();
    toggle.focus({preventScroll:true});
  });

  function updateGroups() {
    heading.hidden = quick.hidden = !!open;
    for (const [id, { section, toggle, back, note, list }] of sections) {
      section.hidden = !!open && open !== id;
      list.hidden = open !== id;
      back.hidden = list.hidden;
      toggle.setAttribute("aria-expanded", String(!list.hidden));
      section.classList.toggle("expanded",!list.hidden);
      const active = list.hidden && id===selectedGroup;
      toggle.classList.toggle("has-tool", active);
      const level=selectedDensity===3 ? "Heavy" : "Light";
      note.textContent = active ? TOOL_BY_ID[selected].label + (selectedDensity ? " · "+level : "") : "";
    }
    // Target the visible copy of a shared tool, falling back to its first menu.
    for (const [id, button] of sharedDefaults) buttons.set(id, button);
    for (const {tool, group, button, density} of controls) {
      const match=group===selectedGroup && density===selectedDensity;
      const active=tool.id===selected && match;
      button.classList.toggle("on",active);
      button.setAttribute("aria-pressed",String(active));
      if (active || (group===open && sharedDefaults.has(tool.id))) buttons.set(tool.id,button);
    }
    utilitySummary();
  }

  function utilitySummary() {
    const { toggle,note } = sections.get("utilities");
    const u = app.world.utilities;
    supply.hidden = !u || (!!open && open !== "utilities");
    if (!u) {
      if (!toggle.classList.contains("has-tool")) note.textContent="";
      note.classList.toggle("shortage",false);
      return;
    }
    for (const [meter,label,network] of [[water,"Water",u.water],[power,"Power",u.power]]) {
      meter.textContent = `${label} ${network.supply} of ${network.demand}`;
      meter.classList.toggle("bad",!!network.shortage);
    }
    if (toggle.classList.contains("has-tool")) {
      note.classList.remove("shortage");
      return;
    }
    const short = [u.water.shortage && "Water", u.power.shortage && "Power"].filter(Boolean);
    note.textContent = short.length ? short.join(" & ") + " shortage" : "";
    note.classList.toggle("shortage", !!short.length);
  }

  function openUtilities(service) {
    showCategory("utilities");
    const id = sections.get(open).ids.find(kind => KNOBS.UTILITIES[kind].service === service &&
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
  sections.get("infrastructure").list.append(police);
  let previousChapter, previousWork;
  const refresh = () => {
    police.hidden = !hasPolice(app.world);
    utilitySummary();
    const chapter = chapterOf(app.world);
    const founded = !!app.world.greatWork;
    if (chapter === previousChapter && previousWork === founded) return;
    previousChapter = chapter;
    previousWork = founded;
    for (const {tool, button, price, density} of controls) {
      const reason = lockedReason(app.world, { ...tool.op, density: density ?? 1 });
      // Keep locked controls focusable so their names and unlock requirements remain readable.
      button.setAttribute("aria-disabled", String(!!reason));
      button.classList.toggle("locked", !!reason);
      button.title = toolTooltip(app.world, tool, density);
      button.setAttribute("aria-label", button.title);
      const unlock = reason.match(/Chapter \d+/);
      const spec = KNOBS.UTILITIES[tool.id];
      const size = spec ? ` · ${spec.side}×${spec.side}` : footprint[tool.id] ? ` · ${footprint[tool.id]}` : "";
      price.textContent = tool.id === "greatWork" && founded ? "Visit site" : unlock ? unlock[0] : density ? "" : basePrice(tool) + size;
    }
    // A saved game can replace a free-play city with a locked tool selected.
    if ((chapter < 2 && app.input.density > 1) || buttons.get(app.input.tool)?.classList.contains("locked")) app.input.setTool("R");
  };

  function setTool(id,density=app.input.density ?? 1, reveal=true) {
    selected = id;
    selectedDensity = TOOL_BY_ID[id]?.op.kind==="zone" ? density : undefined;
    selectedGroup = sections.get(open)?.ids.includes(id) ? open : BUILD_MENUS.find(menu=>menu[2].includes(id))?.[0];
    showCategory(reveal ? selectedGroup ?? null : null);
    if (reveal) buttons.get(id)?.scrollIntoView?.({ block: "nearest" });
  }

  setTool(app.input.tool,app.input.density,false);
  refresh();
  return { setTool, buttons, refresh, openUtilities, showAll };
}
