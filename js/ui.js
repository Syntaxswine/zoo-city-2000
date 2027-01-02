import { POLICIES, policy, governanceUnlocked, governorOperational, governanceCosts, governanceOutcomes, governancePlan } from './sim/governance.js';
// ui.js — the field-guide panel. SPEC §11 (hover card, bars, tabs), §10.
//
// The overview and inspector sit alongside the map. The five detailed
// reports, tool modifiers, clock and dialog builders all read the same city.
// The card's WHY NOT line is `lotReport().score.reason` — the same
// `lotScore()` that decides growth, never a second implementation (§0.6).
// The News tab obeys the same law: it reads `newsRows(world)` (news.js), the
// feed the reader and the strip badge read, derived from the city's own event
// log — this panel keeps no second copy of it.
//
// A month can deliver four headlines and `flash()` used to overwrite itself,
// so three of them were never seen. `flashRun()` plays a month's run through
// one at a time and points at the reader for anything past FLASH_MAX.
//
//   createUI(app) → { refresh, onTick, setTool, setCost, flash, updateHover,
//                     showChoice, hideChoice, openNewCity, closeModals, modalOpen, setWorld }

import { campaignText, CHAPTERS, chapterOf, farmYield, activeInfrastructure, medicalLifespanModifier } from "./sim/progression.js";
import { CRISIS } from "./sim/charter.js";
import { createCharter } from "./city-charter.js";
// The chapter goals, written ONCE (progression.js CHAPTERS) and read here for the Rules tab and the new-city form.
const GOALS = CHAPTERS.filter((c) => c.target).map((c) => c.target.toLocaleString("en-US")).join(" → ");
import { ZONE, CIVIC, CIVIC_SIDE, KIND_OF_CIVIC, isRailYard, isParkingStrip, TERRAIN, SURFACE, DECORATION, ROAD, ZONE_NAME, anchorOf, civicAnchorOf, civicTiles, LARGE_SIDE, CLASSIC_SIDE } from "./sim/world.js";
import { canPaint } from "./sim/ops.js";
import { canExpand } from "./sim/expand.js";
import { dateOf, characterLine } from "./sim/tick.js";
import { eventTitle } from "./sim/events.js";
import { lotReport, REASON } from "./sim/lots.js";
import { exposure, asksAccess, nearReach, campusReach, allowsFootAccess, commuteTime, rides } from "./sim/fields.js";
import { crossingInfo, roadClosureAt, CLEARANCE_COST } from "./sim/crossings.js";
import { isRiskTaker, RISK_SHARE, RISK_CRIME_WEIGHT } from "./sim/risk.js";
import { elevatedAnchor, rampMask, groundApproach, underpassBlocked } from "./sim/elevated.js";
import { groundStationAt } from "./sim/ground-station.js";
import { stationPlazas } from "./sim/station-plazas.js";
import { isPavedGround } from "./sim/sidewalk.js";
import { aidReport, RISK_REDUCTION } from "./sim/aid.js";
import { AMBULANCE_RANGE } from "./sim/aid-routes.js";
import { viewTile } from "./iso/rotation.js";
import { toScreen, HALF_H } from "./iso/iso.js";
import { restoreCamera } from "./iso/zoom.js";
import { RULES, KNOBS } from "./sim/rules.js";
import { GREENERY, greeneryAt, inspectGreenery } from "./greenery.js";
import { beaverPondAt } from "./sim/beaver-dams.js";
import { STATIONS, responseScope, stationAt } from "./response-scope.js";
import { goodsNetwork, goodsScope, HUBS } from "./goods-scope.js";
import { goodsReport } from "./sim/goods.js";
import { roadTarget } from "./sim/outside.js";
import { RESPONSE_RANGE } from "./sim/response-routes.js";
import { responseETA } from "./sim/responses.js";
import { SIGHT, stopAt } from "./sim/traffic-stops.js";
import { TRAFFIC_FINE, PURSUIT_FINE } from "./sim/traffic-tickets.js";
import { boulevardMap, section, SIX } from "./boulevards.js";
import { parkCapacity, parkMood, parkRoster, activeVisit, visitStage, parkRoutes } from "./sim/parks.js";
import { passesTree, treeMood } from "./sim/walks.js";
import { taxTerm } from "./sim/demand.js";
import { paidVisits, yearlyFigures } from "./sim/budget.js";
import { yardPanel } from "./rail-panel.js";
import { createUtilityBoard, utilityState, utilityLegend, utilityGuide } from "./utility-panel.js";
import { greatWorkPanel, greatWorkCredit, workNotice, duration } from "./great-work-panel.js";
import { DEFAULT_BUDGET, WORK_STAGES, WORK_BUDGETS, capacityAt, greatWorkInfo } from "./sim/great-work.js";
import { freightDrive } from "./sim/rail-fleet.js";
import { lotSpaces, parkingGate, parkingStrip } from "./sim/parking.js";
import { SPECIES, SPECIES_BY_ID, admits } from "./sim/species.js";
// Each species' census bar is drawn in its COAT — the art's table, not the sim's.
import { coatMap } from "./art/citizens.js";
import { colourOf } from "./art/palette.js";
import { pluralSpecies } from "./sim/landmarks.js";
import { ageYears, isWorker } from "./sim/census.js";
import { BUILD_MENUS, BUILD_EDGE, TRUCK_EDGE, toolHelp, TOOL_BY_ID, SURFACE_TOOLS, PLAZA_TOOLS } from "./tools.js";
import { createAtlas } from "./atlas.js";
import { icon, createDrawers } from "./controls.js";
import { newsRows, monthFlashes, inNews } from "./news.js";
import { hallAnchor, hallStock, hallYear, hallCapacity, penCapacity } from "./sim/meat.js";
import { needOf } from "./sim/needs.js";
import { ACT, line as needLine } from "./sim/voice.js";
import { lifeLines, memorial } from "./sim/life.js";
import { temperOf, describeTemper, greatWorkThought } from "./sim/temper.js";
import { legacyOf, decodeLegacy } from "./sim/legacy.js";
import { starredNotices } from "./people.js";
import { buildingAge } from "./sim/building-age.js";
import { residentSprite } from "./art/residents.js";
import { paintPortrait, paintSprite } from "./render.js";
import { USE, USE_OPTIONS, USE_SPECIES, useName, useShortLabel } from "./sim/use.js";
import { CLASS_NAME, waitingLine, haveLine } from "./sim/wealth.js";

const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const money = (v) => `§${Math.round(v).toLocaleString()}`;
const f2 = (v) => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2);
const rideFactor = () => KNOBS.RIDE_SPEED.toFixed(1);
const pct = (v) => `${Math.round(v * 100)}%`;
// A collection rate just below the chapter target must not round up to it.
const coveragePct = (v) => `${Math.floor(v * 1000) / 10}%`;
const PLURAL = { mouse: "mice", fox: "foxes", tortoise: "tortoises" };
const plural = (n, s) => `${n} ${n === 1 ? s : PLURAL[s] || `${s}s`}`;
const meterTally = visits => `${plural(visits,"paid visit")} · ${money(visits*KNOBS.PARKING_FEE)}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const riskNote = "Risk-takers are more likely to jaywalk, run red lights, try to pass stopped cars or ignore a railway warning bell. As adults, they’re also more likely to commit an offence.";
function riskTag() {
  const tag = el("span", "risk-tag", "Risk-taker");
  tag.title = riskNote;
  return tag;
}

export function createUI(app) {
  const world = () => app.world;
  const dom = {
    strip: $("#strip"),
    tools: $("#tools"),
    usePicker: $("#usePicker"),
    cost: $("#cost"),
    clock: $("#clock"),
    flash: $("#flash"),
    bars: $("#bars"),
    stats: $("#stats"),
    banner: $("#banner"),
    card: $("#card"),
    tabs: $("#tabs"),
    tabBody: $("#tabBody"),
    choice: $("#choice"),
    newcity: $("#newcity"),
    panel: $("#panel"),
    help: $("#help"),
  };
  const overview = $("#overview");
  const charter = createCharter(app,el,{
    project:inspectGreatWork,tab:chooseTab,inspect:inspectAt,
    dismiss:()=>drawers?.dismiss(),reports:()=>drawers?.reports()
  });
  let dedicationPending = false;
  const atlas = $("#mini") && createAtlas(app);
  const utilities = createUtilityBoard(app, service => {
    drawers?.dismiss();
    if ($("#palette")?.hidden) $("#btnBuild").click();
    app.palette?.openUtilities(service);
  });
  if (overview) overview.insertBefore(utilities.overview,$("#atlas",overview));
  const status = $("#status");
  if (status) status.insertBefore(utilities.compact,$("#btnHelp",status));
  const dispatch = overview && aidPanel(true);
  if (dispatch) overview.insertBefore(dispatch.box, $("#atlas", overview));
  let project;
  const projectLink = el("button","work-notice");
  projectLink.type = "button";
  projectLink.title = "Visit The Great Work (!)";
  projectLink.append(el("b"),el("span"));
  projectLink.addEventListener("click",inspectGreatWork);
  if (overview) overview.insertBefore(projectLink,$("#atlas",overview));
  let incidentClocks = [];
  const expansion = $("#expansion");
  $("#expandMap")?.addEventListener("click", () => {
    if (app.expandMap()) $("#map").focus({ preventScroll: true });
  });
  const shortcuts = $("#shortcuts");
  let drawers;
  let tab = "overview";
  let brush = "R";
  let automaticCoverage = true;
  let inspectedScope = null, inspectedStation = null, inspectedGoods = null;
  const coverage = { farm: "Floodplain", doctor: "Doctors", hospital: "Hospitals", sanitation: "Dump", garbage: "Pickup" };
  const zoneLabels = { R: "Residential", C: "Commercial", I: "Industrial" };
  const layerLabels = {
    off: "Layers", lv: "Land value", pol: "Pollution", crime: "Crime", dread: "Dread",
    use: "Land use", access: "Roads & paths", score: "Lot score", watch: "Cameras",
    knowledge: "Knowledge", culture: "Culture", health: "Health", water: "Water", power: "Power"
  };
  const governanceDraft=new Map();
  let flashTimer = 0;
  let layerHint = false;
  let flashQ = [];      // the rest of this month's headlines, waiting their turn
  let newsStick = true; // the News tab follows the newest line unless you scroll up
  let newsJump = true;
  let lastHoverKey = "";

  // `world.last` is this month's census / demand / budget. The sim keeps it
  // current itself: tick() writes it, and refreshLast() (tick.js) rebuilds it
  // after a load / import and after a rate op — so the T terms, the income
  // lines and the header follow a stepper click at once, and a loaded city
  // reads complete. Only a brand-new map has no `last` before its first month.
  const neutralOf = (w) => (w.last ? w.last.demand.n : KNOBS.NEUTRAL_MAX);

  // The budget the panel prints is yearlyFigures() on the CURRENT state, not
  // `world.last.budget`: that one is booked at tick step 6, before step 7
  // expires events, so in the month a bear winter ends the header still
  // carried ×0.8 while the lines (scaled by the live event list) did not —
  // the play-tester saw UPKEEP 346 over lines summing to 432. One call, one
  // winter flag, and the rounded lines absorb their residual into the
  // largest so they sum to the header exactly. The strip's net/yr reads
  // the same figure.
  function liveBudget(w) {
    const fig = yearlyFigures(w);
    const winter = w.events.active.some((e) => e.id === "bearWinter");
    const k = winter ? 0.8 : 1;
    let tiers = 0;
    for (let i = 0; i < w.w * w.h; i++) tiers += w.tier[i];
    const raw = [
      ...Object.entries(fig.governance).map(([key,cost])=>[({estate:"Governor’s Mansion",oversight:"police accountability",cleaners:"building cleaners",foodAid:"food assistance",community:"community activities"})[key],cost]),
      ["doctors’ offices", KNOBS.UPKEEP_DOCTOR * fig.doctors], ["hospitals", KNOBS.UPKEEP_HOSPITAL * fig.hospitals],
      ["farms", KNOBS.UPKEEP_FARM * fig.farms], ["cemeteries", KNOBS.UPKEEP_CEMETERY * fig.cemeteries],
      ["dumps", KNOBS.UPKEEP_SANITATION * fig.sanitationWorks], ["garbage depots", KNOBS.UPKEEP_GARBAGE * fig.garbageDepots],
      ["delivery depots", KNOBS.UPKEEP_DELIVERY * fig.deliveryDepots], ["warehouses", KNOBS.UPKEEP_WAREHOUSE * fig.warehouses],
      ["water & power upkeep", fig.utilitiesYr], ["emergency water & power", fig.outagesYr],
      ["shared parking lots", KNOBS.UPKEEP_PARKING * fig.parkingLots],
      ["public parking lots", KNOBS.UPKEEP_PARKING * fig.publicParkingLots],
      ["ponds", KNOBS.UPKEEP_POND * (fig.ponds || 0)], ["Deco fountains", KNOBS.UPKEEP_DECO_FOUNTAIN * (fig.decoFountains || 0)],
      ["public parking strips", KNOBS.UPKEEP_PARKING_STRIP * fig.parkingStrips],
      ["resident parking strips", KNOBS.UPKEEP_PARKING_STRIP * (fig.residentStrips || 0)],
      ["animals", KNOBS.UPKEEP_CITIZEN * w.citizens.length], ["roads", KNOBS.UPKEEP_ROAD * fig.roads], ["bridges", KNOBS.UPKEEP_BRIDGE * fig.bridges],
      ["buildings", KNOBS.UPKEEP_TIER * tiers], ["parks", KNOBS.UPKEEP_PARK * fig.parks], ["large parks", KNOBS.UPKEEP_LARGE_PARK * fig.largeParks], ["zoos", KNOBS.UPKEEP_ZOO * fig.zoos],
      ["fire stations", KNOBS.UPKEEP_STATION * (fig.fireStations || 0)], ["police stations", KNOBS.UPKEEP_STATION * (fig.policeStations || 0)],
      ["pacification centres", KNOBS.UPKEEP_CENTRE * (fig.centres || 0)], ["licence inspectors", fig.licence ? KNOBS.UPKEEP_LICENCE * (fig.markets || 0) : 0],
      ["libraries", KNOBS.UPKEEP_LIBRARY * (fig.libraries || 0)], ["universities", KNOBS.UPKEEP_UNIVERSITY * (fig.universities || 0)],
      ["galleries", KNOBS.UPKEEP_GALLERY * (fig.galleries || 0)], ["amphitheaters", KNOBS.UPKEEP_AMPHITHEATER * (fig.amphitheaters || 0)],
      ["walls", KNOBS.UPKEEP_WALL * (fig.walls || 0)],
      ["rail", KNOBS.UPKEEP_RAIL * ((fig.rails || 0) - (fig.railBridges || 0))], ["rail bridges", KNOBS.UPKEEP_RAIL_BRIDGE * (fig.railBridges || 0)], ["stations", KNOBS.UPKEEP_STATION_RAIL * (fig.stations || 0)],
      // FLAT, and the only row here that is: the network is billed once while
      // any camera stands, so the first camera costs §2,000 and the fiftieth
      // costs §100. budget.js charges it the same way; the two must agree or
      // the reconciliation below silently hides the difference in "animals".
      ["camera network", fig.cams > 0 ? KNOBS.UPKEEP_CAM_NET : 0],
    ];
    const lines = raw.filter(([, v]) => v > 0).map(([name, v]) => [name, Math.round(v * k)]);
    const sum = lines.reduce((s, l) => s + l[1], fig.greatWorkYr || 0);
    if (lines.length && sum !== fig.upkeepYr) {
      let big = lines[0];
      for (const l of lines) if (l[1] > big[1]) big = l;
      big[1] += fig.upkeepYr - sum;
    }
    // The winter discount and its rounding apply only to ordinary upkeep.
    if (fig.greatWorkYr) lines.push(["The Great Work · annual estimate",fig.greatWorkYr]);
    return { fig, winter, lines, net: fig.netYr };
  }

  // ---- the tool strip -----------------------------------------------------------------------
  function buildStrip() {
    const maps = $("#mapTools") || dom.tools;
    dom.tools.innerHTML = "";
    dom.clock.innerHTML = "";
    maps.innerHTML = "";
    const control = (host, id, symbol, label, title, fn) => {
      const b = el("button", "tool");
      b.id = id;
      b.title = title;
      b.setAttribute("aria-label", title);
      b.append(icon(symbol), el("span", "label", label));
      if (fn) b.addEventListener("click", fn);
      host.append(b);
      return b;
    };
    const date = el("span", "date");
    date.id = "month";
    dom.clock.append(date);
    control(dom.clock, "btnPause", "pause", "Pause", "Pause (Space)", () => app.togglePause());
    control(dom.clock, "btnSlower", "slower", "", "Slower (,)", () => app.setSpeed(-1));
    const speed = el("b", "speed");
    speed.id = "speed";
    dom.clock.append(speed);
    control(dom.clock, "btnFaster", "faster", "", "Faster (.)", () => app.setSpeed(1));
    control(dom.tools, "btnNews", "news", "News", "Read city news (R)", () => app.news.toggle());
    control(dom.tools, "btnSave", "save", "Save", "Save a named copy (Ctrl+S)", () => app.save());
    control(dom.tools, "btnMenu", "menu", "Menu", "Menu (Esc) · Continue, new game, load, save and options", () => app.title.open());

    const build = control(maps, "btnBuild", "build", "Build", "Show or hide build tools");
    build.setAttribute("aria-controls", "palette");
    control(maps, "density", "density", "", "Toggle zoning density (H)", () => app.input.toggleDensity());
    const use = control(maps, "btnUse", "use", "", "Use zoning (U) · Choose who can live, work or walk here", () => app.input.setTool("use"));
    use.setAttribute("aria-controls", "usePicker");
    control(maps, "btnUndo", "undo", "Undo", "Undo the latest change this month (Ctrl+Z or Backspace)", () => app.undo());

    const layers = el("div", "layer-select");
    layers.append(icon("layers"));
    const select = el("select");
    select.id = "btnOverlay";
    select.title = "Choose a map layer or cycle with O";
    select.setAttribute("aria-label", "Map layer");
    for (const id of app.layers || Object.keys(layerLabels)) {
      const opt = el("option", "", layerLabels[id]);
      opt.value = id;
      select.append(opt);
    }
    const auto = el("option");
    auto.value = "auto";
    select.append(auto);
    select.addEventListener("change", () => {
      if (select.value === "auto") {
        automaticCoverage = true;
        app.overlays = "off";
        refresh();
      } else app.setOverlay(select.value);
      $("#map").focus();
    });
    layers.append(select);
    maps.append(layers);
    control(maps, "btnDusk", "daylight", "Auto", "Change lighting (/)", () => app.toggleDusk());
    const rotation = el("div", "rotation");
    rotation.setAttribute("role", "group");
    rotation.setAttribute("aria-label", "Map rotation");
    const left = control(rotation, "turnLeft", "rotateLeft", "", "Rotate left 90° · Shift+,", () => app.rotate(-1));
    control(rotation, "north", "compass", "", "Reset orientation", () => app.rotate(0));
    const right = control(rotation, "turnRight", "rotateRight", "", "Rotate right 90° · Shift+.", () => app.rotate(1));
    left.setAttribute("aria-keyshortcuts", "Shift+,");
    right.setAttribute("aria-keyshortcuts", "Shift+.");
    maps.append(rotation);
    control(maps, "btnZoomOut", "minus", "", "Zoom out (−)", () => app.zoomAt(-1));
    const zoom = control(maps, "zoom", "fit", "1×", "Fit whole city (Home)", () => app.toggleFit());
    zoom.setAttribute("aria-keyshortcuts", "Home");
    control(maps, "btnZoom", "plus", "", "Zoom in (+)", () => app.zoomAt(1));
    const reports = control(maps, "btnReports", "reports", "Reports", "Show or hide city reports");
    reports.setAttribute("aria-controls", "panel");
    if ($("#mapTools")) drawers = createDrawers(app);

    dom.help.innerHTML = "";
    function keys(heading, list) {
      const group = el("section");
      group.append(el("h3", "", heading));
      for (const item of list.split(" · ")) {
        const cut = item.indexOf(" ");
        const line = el("div", "binding");
        line.append(el("kbd", "", item.slice(0, cut)), el("span", "", item.slice(cut + 1)));
        group.append(line);
      }
      dom.help.append(group);
    }
    keys("City & map", "Esc Menu or clear selection · Ctrl+S Save · L Load · N New city · R news · Space Pause or resume · ,/. Slower or faster · +/− Zoom · Shift+,/. Rotate left or right · Compass Reset rotation · Home Fit whole city or return to previous view · WASD Pan or use arrow keys · Drag Pan with right button · O Cycle layers · / Lighting (Auto, Night, Day) · ? Keyboard shortcuts");
    keys("Building", toolHelp(["inspect","bulldoze"]) + " · H Switch zoning density or market size · U Use zoning · Shift Draw straight lines · Ctrl-drag Fill a paved plaza with Walking path (Cmd on Mac) · Ctrl+Z Undo this month · ⌫ Undo this month");
    for (const [,title,ids] of BUILD_MENUS) keys(title,toolHelp(ids));
    if (shortcuts) {
      const help = $("#btnHelp");
      help.prepend(icon("keys"));
      help.addEventListener("click", openHelp);
      $("#closeHelp").addEventListener("click", closeModals);
      shortcuts.addEventListener("click", e => { if (e.target === shortcuts) closeModals(); });
    }
  }

  function openHelp() {
    if (!shortcuts || modalOpen()) return;
    shortcuts.hidden = false;
    $("#closeHelp").focus();
  }

  function dismissTransient() {
    if (!dom.usePicker.hidden) {
      dom.usePicker.hidden = true;
      $("#btnUse").setAttribute("aria-expanded", "false");
      $("#map").focus();
      return true;
    }
    return drawers?.escape();
  }

  const useChecks = [];
  function syncUsePicker(mask) {
    for (const [box, bit] of useChecks) box.checked = (mask & bit) !== 0;
  }
  function buildUsePicker() {
    dom.usePicker.innerHTML = "";
    const head = el("div", "use-head");
    head.append(el("b", "", "Who may use it"));
    const mixed = el("button", "", "mixed / clear all");
    mixed.title = "Clear every check: mixed use admits everyone";
    mixed.addEventListener("click", () => app.input.setUse(USE.MIXED));
    const done = el("button", "", "done");
    done.addEventListener("click", () => { dom.usePicker.hidden = true; const b = $("#btnUse"); if (b) { b.setAttribute("aria-expanded", "false"); b.focus(); } });
    head.append(mixed, done);
    dom.usePicker.append(head, el("div", "use-note", "No boxes = mixed (everyone). Any animal matching at least one checked box may live, work or walk there."));
    const grid = el("div", "use-grid");
    const groups = el("div", "use-groups");
    grid.append(groups);
    for (const option of USE_OPTIONS) {
      const row = el("label");
      const box = el("input");
      box.type = "checkbox";
      box.value = String(option.bit);
      box.setAttribute("aria-label", `admit ${option.label}`);
      box.addEventListener("change", () => {
        let mask = 0;
        for (const [other, bit] of useChecks) if (other.checked) mask |= bit;
        app.input.setUse(mask);
      });
      useChecks.push([box, option.bit]);
      row.append(box, el("span", "", option.label));
      (option.bit <= USE.PREY ? groups : grid).append(row);
    }
    dom.usePicker.append(grid);
  }

  function setTool(id, density) {
    if (brush !== id) automaticCoverage = true;
    brush = id;
    if (KNOBS.UTILITIES[id]) flashLayer();
    if (app.palette) app.palette.setTool(id,density);
    const d = $("#density");
    const level = id === "largeMarket" ? "Heavy market" : id === "market" ? "Light market" : (density === 3 ? "Heavy zoning" : "Light zoning");
    d.lastElementChild.textContent = level;
    d.setAttribute("aria-pressed", String(density === 3));
    d.title = id === "largeMarket" ? "Switch to the 3×3 Light meat market (H)"
      : id === "market" ? "Switch to the 9×9 Grand meat market (H)" : level + " · Toggle with H";
    d.setAttribute("aria-label", d.title);
    const ub = $("#btnUse");
    ub.lastElementChild.textContent = "Use · " + useShortLabel(app.input ? app.input.state.use : 0);
    ub.classList.toggle("on", id === "use");
    ub.setAttribute("aria-pressed", String(id === "use"));
    const tool=TOOL_BY_ID[id];
    if ($("#brush")) $("#brush").textContent = tool?.op.kind==="zone"
      ? `${density===3 ? "Heavy" : "Light"} ${tool.label}` : tool?.label || "Use zoning";
    updateLayer();
    refreshBanner(world());
    if (dom.usePicker) {
      dom.usePicker.hidden = id !== "use";
      if (id === "use") syncUsePicker(app.input ? app.input.state.use : 0);
      if (ub) ub.setAttribute("aria-expanded", String(id === "use"));
    }
  }

  function setCost(text, refused = false) {
    const hint = {
      footpath: `${money(KNOBS.COST.footpath)}/tile · Shift for straight · Ctrl-drag on concrete for a plaza`,
      plaza: `${money(KNOBS.COST.footpath)}/tile · +${money(KNOBS.COST.bulldozeTree)}/tree · Dirt paths upgrade free · Extend station access`,
      parkingSpot: `1×1 · ${money(KNOBS.COST.parkingSpot)} · One car · Place beside a paved road.`,
      residentStrip: `1×3 · ${money(KNOBS.COST.residentStrip)} · ${KNOBS.PARKING_STRIP_SPACES} resident cars · Place along three paved road tiles.`,
      parking: `3×3 · ${money(KNOBS.COST.parking)} · ${KNOBS.PARKING_SPACES} cars · ${KNOBS.PARKING_LINKED_SPACES} per linked lot · Start on a paved road.`,
      parkingStrip: `1×3 · ${money(KNOBS.COST.parkingStrip)} · ${KNOBS.PARKING_STRIP_SPACES} visitor bays · Place along three paved road tiles.`,
      publicParking: `3×3 · ${money(KNOBS.COST.publicParking)} · ${KNOBS.PARKING_SPACES} visitor bays · ${KNOBS.PARKING_LINKED_SPACES} per linked lot · Start on a paved road.`,
      grass: "Free · Drag to restore grass. Trees stay in place.",
      dirt: "Free · Drag to paint dirt. Trees stay in place.",
      concrete: "Free · Paves footpaths. Keeps trees and blocks new planting.",
      tree: "Plant on grass or dirt beside a walking route to lift residents’ mood.",
      fire: `3×3 ${BUILD_EDGE} · One fire engine`,
      hospital: `3×3 ${BUILD_EDGE} · One ambulance · ${AMBULANCE_RANGE} road steps`,
      market: `3×3 ${BUILD_EDGE} · ${money(KNOBS.COST.market)} · Light · H for the Grand market`,
      largeMarket: `9×9 ${BUILD_EDGE} · ${money(KNOBS.COST.largeMarket)} · Heavy · H for the Light shop`,
      police: `3×3 ${BUILD_EDGE} · One police car`,
      greatWork: `13×13 ${BUILD_EDGE} · ${money(KNOBS.COST.greatWork)} · Up to ${money(DEFAULT_BUDGET)} a month`,
      station: `1×3 · ${money(KNOBS.COST.station)} · Click a stretch of three straight rail tiles.`,
      elevatedRail: `${money(KNOBS.COST.elevatedRail)}/tile · Drag over roads · Align ends with ground rail for a ramp`,
      elevatedStation: `${money(KNOBS.COST.elevatedStation)} · Centre on three straight elevated tracks · Keep stairs clear`,
      railYard: "Place over straight track or connect either end of the 7×9 yard.",
      freightYard: "Connect roads at both marks on the long side, tiles 3 and 7.",
      delivery: `3×3 ${TRUCK_EDGE} · One delivery van`,
      warehouse: `9×9 ${TRUCK_EDGE} · ${KNOBS.WAREHOUSE_TRUCKS} shipping trucks`,
      passengerStation: `Centre the stop on straight rail. Riders need a road or path within ${KNOBS.ROAD_REACH} tiles.`,
      park: `Land value +${KNOBS.LV_PARK} within ${KNOBS.LV_PARK_RADIUS} tiles. Room for one visitor.`,
      pond: TOOL_BY_ID.pond.hint, decoFountain: TOOL_BY_ID.decoFountain.hint,
      largePark: `Land value +${KNOBS.LV_LARGE_PARK} within ${KNOBS.LV_LARGE_PARK_RADIUS} tiles of any edge. Room for ${KNOBS.LARGE_PARK_GUESTS} visitors.`,
      R: "Drag near a road or footpath to zone homes.", C: "Drag near a road or footpath to zone shops.",
      I: "Drag near a road to zone industry.", use: "Drag over lots, roads, paths and rails to set access.",
      inspect: "Click to pin a lot or citizen. Drag to pan."
    };
    // The status bar already names the active brush. Keep the name on
    // previews of other tools, and let the price or instruction stand alone.
    const label = TOOL_BY_ID[brush]?.op.kind==="zone" ? $("#brush")?.textContent : TOOL_BY_ID[brush]?.label || "Use";
    if (PLAZA_TOOLS.includes(brush)) hint[brush] = `${money(KNOBS.COST[brush])} · Place on a clear outdoor sidewalk · No upkeep`;
    const facility = KNOBS.UTILITIES[brush];
    if (facility) hint[brush] = `${money(KNOBS.COST[brush])} · ${facility.side}×${facility.side} · +${facility.capacity.toLocaleString()} ${facility.service} tiles · §${facility.upkeep}/yr`;
    const prefix = label + (text?.startsWith(label + " · ") ? " · " : ": ");
    const detail = text?.startsWith(prefix) ? text.slice(prefix.length) : text;
    const message = detail && detail !== "point at the map for its cost"
      ? detail : hint[brush] || TOOL_BY_ID[brush]?.hint || "";
    dom.cost.textContent = message;
    dom.cost.title = message;
    dom.cost.classList.toggle("refused", !!refused);
  }

  // One message lives 2.6 s; a RUN of them gets 1.5 s each so a busy month
  // still fits under the player's attention. A user's own flash (a refused
  // op, a save) preempts the run — feedback on what you just did wins.
  const FLASH_ONE = 2600, FLASH_RUN = 1500, FLASH_MAX = 5;

  function show(msg, ms) {
    layerHint = false;
    if (app.title && app.title.isOpen()) { app.title.say(msg); flashQ = []; return; } // the painting covers #flash; the title re-flashes it on close
    dom.flash.textContent = msg;
    dom.flash.classList.add("on");
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      const next = flashQ.shift();
      if (next) { show(next[0], next[1]); return; }
      dom.flash.classList.remove("on");
    }, ms);
  }

  function flash(msg) { flashQ = []; show(msg, FLASH_ONE); }
  // A new utility legend replaces only layer hints. Leave reports of
  // failed purchases, saved games and queued monthly headlines in place.
  function flashLayer(message) {
    if (message) {
      flash(message);
      layerHint=true;
    } else if (layerHint) {
      clearTimeout(flashTimer);
      dom.flash.classList.remove("on");
      layerHint=false;
    }
  }

  /** A month's headlines, in order. Before this they overwrote each other. */
  function flashRun(list, overflow = "R opens the news") {
    if (!list.length) return;
    if (list.length === 1) { flash(list[0]); return; }
    const head = list.slice(0, FLASH_MAX);
    const rest = list.length - head.length;
    flashQ = [];
    for (let i = 1; i < head.length; i++) flashQ.push([`${head[i]}  (${i + 1}/${list.length})`, FLASH_RUN]);
    if (rest) flashQ.push([`+${rest} more this month — ${overflow}`, FLASH_RUN]);
    show(`${head[0]}  (1/${list.length})`, FLASH_RUN);
  }

  function updateLayer() {
    const select = $("#btnOverlay");
    const scope = !app.camera.fit && (brush === "inspect" ? inspectedScope : brush);
    const green = GREENERY[scope], station = STATIONS[scope];
    const routes = HUBS[scope]?.label || (brush === "inspect" &&
      (scope === "freightYard" ? "Export route" : scope === "shipment" ? "Deliveries" : null));
    const service = KNOBS.UTILITIES[brush]?.service;
    const label = green?.label || station?.label || routes || coverage[brush] || (service && cap(service) + " sites") ||
      (scope === "well" ? "Well reach" : null);
    const automatic = label && automaticCoverage && app.overlays !== "health" && (brush !== "inspect" || app.overlays === "off");
    utilities.update(automatic ? service : app.overlays);
    const auto = select.lastElementChild;
    auto.hidden = !label;
    auto.textContent = label || "Tool coverage";
    select.firstElementChild.textContent = app.overlays === "off" && !automatic ? "Layers" : "Layers off";
    select.value = automatic ? "auto" : app.overlays;
    select.parentElement.classList.toggle("active", !!automatic || app.overlays !== "off");
    select.title = automatic && green ? "Teal marks land-value reach. Choose Layers off to hide it."
      : automatic && station ? "Teal shows driving range. The outline marks local prevention. Choose Layers off to hide both."
      : automatic && routes ? "Show goods routes. Choose Layers off to hide them."
      : automatic ? `${label} highlighted while building. Choose another map layer here.` : "Choose a map layer or cycle with O";
  }

  function refreshLighting() {
    const button = $("#btnDusk");
    const { mode, sky, next } = app.light;
    const symbol = { Day:"daylight", Dawn:"dawn", Sunset:"sunset", Night:"dusk" }[sky.phase];
    const label = mode === "auto" ? "Auto" : sky.phase;
    const current = mode === "auto" ? "Automatic lighting · " + sky.phase + " · 10 min cycle" : "Fixed " + mode;
    const target = { auto:"automatic lighting", night:"night", day:"daylight" }[next];
    if (button.dataset.phase !== sky.phase || button.dataset.mode !== mode) {
      button.replaceChildren(icon(symbol), el("span", "label", label));
      button.dataset.phase = sky.phase;
      button.dataset.mode = mode;
    }
    button.classList.toggle("on", mode === "night");
    button.title = current + " · Switch to " + target + " (/)";
    button.setAttribute("aria-label",button.title);
    button.setAttribute("aria-keyshortcuts","/");
  }

  function refreshClock() {
    $("#month").textContent = dateOf(world()).label;
    $("#speed").textContent = app.speed + "×";
    const pause = $("#btnPause");
    const name = app.paused ? "Resume" : "Pause";
    pause.classList.toggle("on", app.paused);
    if (pause.lastElementChild.textContent !== name) {
      pause.replaceChildren(icon(app.paused ? "play" : "pause"), el("span", "label", name));
    }
    pause.title = name + " (Space)";
    pause.setAttribute("aria-label", pause.title);
    $("#btnSlower").disabled = app.speed <= 1;
    $("#btnFaster").disabled = app.speed >= 10;
    refreshLighting();
    updateLayer();
    const fit = !!app.camera.fit, scale = app.camera.zoom;
    const zoom = $("#zoom");
    const label = fit ? "Fit" : scale === .5 ? "½×" : scale === .25 ? "¼×" : scale + "×";
    zoom.lastElementChild.textContent = label;
    zoom.title = fit ? "Return to previous view (Home)" : "Fit whole city (Home)";
    zoom.setAttribute("aria-label", label + " · " + zoom.title);
    zoom.setAttribute("aria-pressed", String(fit));
    zoom.classList.toggle("on", fit);
    $("#stage")?.classList.toggle("fitted", fit);
    $("#btnZoom").disabled = app.camera.zoom >= 4;
    $("#btnZoomOut").disabled = fit;
    const north = $("#north"), angle = (app.camera.turns || 0) * 90;
    north.firstElementChild.style.transform = "rotate(" + angle + "deg)";
    north.title = (angle ? angle + "° clockwise" : "Original orientation") + " · Reset map rotation";
    north.setAttribute("aria-label", north.title);
  }

  // The unread count rides on the button, and the button goes ink-filled while
  // any stands — the same "this is on" the pause / overlay / zoom buttons use.
  function refreshNews() {
    const b = $("#btnNews");
    if (!b || !app.news) return;
    // The badge counts the NEWS; the crime and the weddings keep their own counts (news.js), so neither a policed
    // town's blotter nor its weddings can hold the button lit.
    const n = app.news.unread(), c = app.news.unread("crime"), wd = app.news.unread("weddings");
    b.lastElementChild.textContent = n ? `news ${n}` : "news";
    b.classList.toggle("on", n > 0);
    b.setAttribute("aria-label", n ? `News, ${n} unread (R)` : "News (R)");
    b.dataset.count = n ? n > 99 ? "99+" : String(n) : "";
    const apart = `${c ? ` · crime ${c} unread` : ""}${wd ? ` · weddings ${wd} unread` : ""}${c && wd ? ", each in its own section" : c || wd ? ", in its own section" : ""}`;
    b.title = n ? `R: ${n} unread${apart} — every dispatch this city ever made, oldest first; ← → step one at a time` : `R: the news${apart} — every dispatch this city ever made, oldest first; ← → step one at a time`;
  }

  // ---- demand bars ------------------------------------------------------------------------------
  function buildBars() {
    dom.bars.innerHTML = "";
    for (const z of ["R", "C", "I"]) {
      const col = el("div", "bar");
      col.dataset.zone = z;
      const track = el("div", "track");
      track.append(el("div", "zero"), el("div", "fill"), el("div", "tax"), el("div", "cap"));
      col.append(el("span", "lab", zoneLabels[z]), track, el("b", "amount"));
      dom.bars.append(col);
    }
  }
  function refreshBars() {
    const w = world();
    const last = w.last;
    const n = neutralOf(w);
    for (const col of dom.bars.children) {
      const z = col.dataset.zone;
      const v = w.valves[z];
      const fill = $(".fill", col);
      const h = Math.abs(v) * 50;
      fill.style.width = `${h}%`;
      fill.style.left = v >= 0 ? "50%" : `${50 - h}%`;
      fill.classList.toggle("neg", v < 0);
      $(".amount", col).textContent = v === 0 ? "0.00" : f2(v);
      const tax = $(".tax", col);
      const T = last ? last.demand.T[z] : taxTerm(w.rates[z], n);
      tax.style.left = `${50 + Math.max(-1, Math.min(1, T * 4)) * 50}%`;
      tax.title = `tax term ${f2(T)} (rate ${w.rates[z]}% vs neutral ${n.toFixed(1)}%)`;
      const capTick = $(".cap", col);
      if (z === "R" && last) {
        const lim = Math.max(-1, Math.min(1, 1 - last.census.P / last.demand.cap));
        capTick.style.display = "";
        capTick.style.left = `${50 + lim * 50}%`;
        capTick.title = `cap: V_R ≤ 1 − P/Cap = ${lim.toFixed(2)} (Cap ${Math.round(last.demand.cap)})`;
      } else capTick.style.display = "none";
      col.title = `${zoneLabels[z]} demand ${f2(v)} · ${tax.title}${z === "R" && last ? " · " + capTick.title : ""}`;
      if (z === "I" && goodsReport(w).demand) col.title += ` · Exports ${f2(goodsReport(w).demand)}`;
    }
  }

  // Leave the buttons in place between ticks: a click or keyboard focus
  // must not be lost just because the date changed.
  function buildStats() {
    dom.stats.innerHTML = "";
    for (const [key, label, report] of [
      ["cash", "Treasury", "budget"], ["net", "Net / year", "budget"],
      ["people", "Residents", "census"], ["approval", "Approval", "census"],
      ["index", "Zoo City index", "census"],
    ]) {
      const button = el("button", "stat");
      button.id = "stat-" + key;
      button.append(icon(key), el("span", "", label), el("b"));
      button.addEventListener("click", () => chooseTab(report));
      dom.stats.append(button);
    }
    const cheat = el("button", "cheat", `+${money(KNOBS.CHEAT_CASH)}`);
    cheat.title = "Add cash to the treasury and record it in the ledger";
    cheat.addEventListener("click", () => app.cheat());
    dom.stats.insertBefore(cheat, $("#stat-net"));
  }

  function refreshStats() {
    const w = world();
    const c = w.last?.census;
    const P = c ? c.P : w.citizens.length;
    const net = liveBudget(w).net;
    function set(key, value, title, bad = false) {
      const stat = $("#stat-" + key);
      stat.lastElementChild.textContent = value;
      stat.classList.toggle("bad", bad);
      stat.title = title;
    }
    set("cash", money(w.cash), w.ledger.cheat ? `${money(w.ledger.cheat)} came from cheats` : "Treasury · Open budget", w.cash < 0);
    set("net", (net < 0 ? "−" : "+") + money(Math.abs(net)), "Annual income less upkeep at current rates", net < 0);
    set("people", P.toLocaleString(), "Residents · Open census");
    set("approval", c && P ? Math.round(c.approval) + "%" : "—", "Average mood · Open census");
    set("index", c && c.friendships ? pct(c.H) : "—", c ? hTitle(c) : "Share of friendships across species");
    $(".cheat", dom.stats).hidden = !app.prefs?.get().cheat;

    dom.banner.title = w.flags.campaign && w.infrastructure ? campaignText(w) : "";
    refreshBanner(w);
    if (overview) refreshOverview(w, c, P);
  }

  function refreshBanner(w) {
    const alerts = [];
    if (w.flags.receivership) alerts.push("Receivership · Building is frozen until the treasury reaches zero.");
    if (app.overlays === "health") {
      const counts = w.infrastructure?.counts;
      const total = (counts?.doctor || 0) + (counts?.hospital || 0);
      alerts.push(`Health · ${total} operating · Teal +2% · Blue +3% · ${total ? "Untinted homes have a normal lifespan" : "Red homes −3% citywide"}`);
    }
    const green = !app.camera.fit && GREENERY[brush];
    const station = !app.camera.fit && (brush === "inspect" ? app.overlays === "off" && STATIONS[inspectedScope] : STATIONS[brush]);
    const focusGoods = brush === "inspect" && app.overlays === "off" ? inspectedGoods : null;
    const hub = HUBS[focusGoods?.kind || brush];
    const showGoods = !app.camera.fit && (hub || focusGoods?.rail || focusGoods?.runs.length);
    const auto = automaticCoverage && app.overlays !== "health";
    const works = auto && KNOBS.UTILITIES[brush];
    const otherKey = auto && (brush === "sanitation" || brush === "garbage" || !!green || !!station || !!showGoods);
    const service = works?.service || (!otherKey && !(auto && coverage[brush]) &&
      ["power","water"].includes(app.overlays) && app.overlays);
    const gardenKind = brush === "inspect" ? inspectedScope : brush;
    const showGarden = GREENERY[gardenKind]?.guests && (brush !== "inspect" || app.overlays === "off");
    const waterReach = auto && !app.camera.fit && (showGarden || (brush === "inspect" && app.overlays === "off"
      ? inspectedScope === "well" || inspectedScope === "fountain" : brush === "well" || brush === "fountain"));
    const showKey = otherKey || !!service || waterReach;
    if (w.flags.campaign && !showKey && w.infrastructure) {
      const chapter = CHAPTERS[chapterOf(w)];
      const P = w.infrastructure.population;
      const target = chapter.target;
      const label = w.flags.campaign.victory ? "Campaign won" : chapter.name;
      alerts.push(`${label} · ${P.toLocaleString()}${target ? " / " + target.toLocaleString() : ""} residents · Food for ${w.infrastructure.food}`);
    }
    dom.banner.textContent = alerts.join(" · ");
    if (showKey) {
      const key = el("div", "service-key");
      if (service) utilityLegend(key,service,works);
      else if (showGoods) {
        if (hub) {
          if (!focusGoods && goodsReport(w).hubs.size) key.append(el("span", "reach", "Existing"));
          if (focusGoods && !focusGoods.roads.size) key.append(el("b", "", "No open road"));
          else key.append(el("span", "proposed", `${hub.range} road steps`),
            el("span", "supplier", "Suppliers"), el("span", "shop", "Shops"));
        }
        if (focusGoods?.rail || focusGoods?.runs.length)
          key.append(el("span", "dispatch", focusGoods.rail ? (focusGoods.runs.length ? "Outside rail & deliveries" : "Outside rail") : "Active deliveries"));
      } else if (station) {
        const focus = brush === "inspect" && inspectedStation;
        if (!focus && w.responseSites?.some(i => KIND_OF_CIVIC[w.civic[i]] === brush))
          key.append(el("span", "reach", "Existing reach"));
        if (focus && !focus.roads.size) key.append(el("b", "", "No open road for dispatch"));
        else key.append(el("span", focus ? "approach" : "proposed", `${focus ? "" : "Preview · "}${RESPONSE_RANGE} road steps`),
          el("span", "frontage", "Reachable land"));
        if (!focus || focus.prevention.size) key.append(el("span", "prevention", `${station.effect} · ${station.radius} tiles`));
        if (focus?.path) key.append(el("span", "dispatch", "Active route"));
      } else if (showGarden) {
        const garden = GREENERY[gardenKind];
        key.append(el("span", "proposed", `Land +${garden.bonus} · ${garden.radius} tiles`),
          el("span", "delivery", `Site · ${garden.guests} visitors`));
      } else if (green) {
        const local = brush === "tree" || PLAZA_TOOLS.includes(brush);
        const reach = local ? "1 tile, including diagonals" : `${green.radius} tiles from the park`;
        const benefit = local ? `Walkers +${KNOBS.TREE_MOOD} mood · Land +${green.bonus}` : `Land +${green.bonus} · ${brush === "park" ? "1 visitor" : KNOBS.LARGE_PARK_GUESTS + " visitors"}`;
        key.append(el("span", "proposed", `${benefit} · ${reach}`), el("span", "delivery", "Site"));
      } else if (brush === "sanitation") {
        key.append(el("span", "loss", `Red · land value falls up to ${KNOBS.LV_DUMP} points within ${KNOBS.DUMP_RADIUS} tiles`));
      } else if (brush === "garbage") {
        key.append(el("span", "reach", "Teal · pickup area"), el("span", "miss", "Amber · missed homes"));
        if (w.infrastructure?.counts.sanitation) {
          key.append(el("span", "proposed", "Bright teal · preview"), el("span", "delivery", "Gold · route to dump"));
        } else key.append(el("b", "", "Trucks need an open dump."));
      }
      if (waterReach) {
        if (brush === "inspect" && inspectedScope === "fountain")
          key.append(el("span", "proposed", "Walkers and land · 1 tile"));
        key.append(el("span", "local-water", `Nearby water · ${KNOBS.WATER_NEAR_HOME} tiles`));
      }
      dom.banner.append(key);
    }
    dom.banner.classList.toggle("on", !!alerts.length || showKey);
    dom.banner.classList.toggle("warning", !!w.flags.receivership);
  }

  // Use the displayed case, not its position in the list. An accident can
  // clear or a save can change between pointerdown and click.
  function showAccident(panel) {
    const w = world();
    if (panel.city !== w || !panel.call) return;
    const call = aidReport(w).calls.find(c => c.id === panel.call.id && c.tile === panel.call.tile);
    if (!call) return;
    inspectAt(w, call.tile);
    drawers?.dismiss();
    $("#map").focus({ preventScroll: true });
  }

  function inspectAt(w, tile) {
    const { input, camera } = app;
    input.resetGesture();
    input.unpin();
    input.state.pinned = tile;
    input.setTool("inspect");
    const [x, y] = viewTile(w, tile % w.w, Math.floor(tile / w.w), camera.turns);
    const [sx, sy] = toScreen(x, y);
    restoreCamera(camera);
    camera.x = sx;
    camera.y = sy + HALF_H;
    camera.zoom = Math.max(1, camera.zoom);
    input.syncCamera();
    refresh();
    updateHover(input.hoverInfo());
  }

  function inspectGreatWork() {
    const w=world();
    if (!w.greatWork) return;
    const mid=CIVIC_SIDE.greatWork >> 1;
    inspectAt(w,w.greatWork.site+mid*(w.w+1));
    drawers?.reports();
    dom.card.scrollTop=0;
    project?.focus();
  }

  function aidPanel(summary) {
    const box = el("div", "aid");
    const title = el("div", "aid-title");
    const name = el("b");
    const status = el("div", "aid-status");
    const detail = el("div", "aid-detail");
    const jump = el("button", "aid-jump", "Show scene");
    const panel = { box, name, status, detail, jump };
    jump.type = "button";
    jump.addEventListener("click", () => showAccident(panel));
    title.append(name, jump);
    if (summary) {
      box.id = "accident";
      box.hidden = true;
      status.setAttribute("role", "status");
      const next = panel.next = el("button", "aid-next");
      next.type = "button";
      next.addEventListener("click", () => refreshAccidents(world(), true));
      title.append(next);
    }
    box.append(title, status, detail);
    return panel;
  }

  // Only the clocks change between ticks. Never infer the outcome from
  // the ETA or rebuild a focused button as tenths of a second pass.
  function updateAidClock(panel) {
    const call = panel.call;
    if (call?.phase !== "outbound") return;
    const elapsed = (app.acc || 0) * app.speed;
    const eta = vehicle => {
      const seconds = vehicle.eta * KNOBS.MONTH_SECONDS - elapsed;
      return seconds < .05 ? "arriving" : seconds.toFixed(1) + "s";
    };
    const times = [];
    if (call.ambulance) times.push("Ambulance " + eta(call.ambulance));
    if (call.cart) times.push("Cart " + eta(call.cart));
    const label = times.length ? times.join(" · ") + " at 1×" : "Awaiting dispatch";
    if (panel.detail.textContent !== label) panel.detail.textContent = label;
  }

  function updateAidPanel(panel, w, call, station = null) {
    const { box, name, status, detail, jump } = panel;
    const { ambulance, cart, winner } = call;
    panel.city = w;
    panel.call = call;
    const place = call.rail ? "Rail accident" : "Road accident";
    const coords = `(${call.tile % w.w}, ${Math.floor(call.tile / w.w)})`;
    name.textContent = `${place} · ${call.name}`;
    jump.textContent = station === call.tile ? "Centre" : "Show scene";
    jump.setAttribute("aria-label", `Show scene for ${call.name} at ${coords}`);
    jump.title = `Inspect ${place.toLowerCase()} at ${coords}`;
    const racing = call.phase === "outbound";
    box.classList.toggle("urgent", racing);
    box.classList.toggle("fatal", !racing && call.fatal === true);
    let message;
    if (racing) {
      const lead = !cart ? "Ambulance only" : !ambulance ? "Market cart only"
        : Math.abs(ambulance.eta - cart.eta) <= 1e-9 ? "Even" : ambulance.eta < cart.eta ? "Ambulance leads" : "Market cart leads";
      message = "En route · " + lead;
      updateAidClock(panel);
    } else {
      const first = winner === "ambulance" ? "Ambulance first" : winner === "cart" ? "Market cart first" : "No arrival";
      const lost = station != null && (station === ambulance?.station && winner === "cart" ||
        station === cart?.station && winner === "ambulance");
      const phase = call.phase === "return" || lost ? "Returning"
        : winner === "ambulance" && !call.fatal ? "Treating" : "Clearing scene";
      message = `${phase} · ${first}`;
      detail.textContent = call.fatal == null ? "Outcome pending" : call.fatal ? "Patient died" : "Patient survived";
    }
    if (status.textContent !== message) status.textContent = message;
  }

  function refreshAccidents(w, next = false) {
    const { calls } = aidReport(w);
    const old = dispatch.city === w && dispatch.call;
    const current = old ? calls.findIndex(c => c.id === old.id && c.tile === old.tile) : -1;
    const focus = document.activeElement;
    if (!calls.length && (focus === dispatch.jump || focus === dispatch.next))
      $("#goStart")?.focus({ preventScroll: true });
    else if (calls.length === 1 && focus === dispatch.next) dispatch.jump.focus({ preventScroll: true });
    dispatch.box.hidden = !calls.length;
    if (!calls.length) {
      dispatch.call = dispatch.city = null;
      return;
    }
    const outbound = calls.findIndex(c => c.phase === "outbound");
    const newCall = current >= 0 && !dispatch.manual && calls[current].phase !== "outbound" && outbound >= 0;
    const index = next ? (current + 1) % calls.length : current >= 0 && !newCall ? current : Math.max(0, outbound);
    dispatch.manual = next || (current >= 0 && calls.length > 1 && dispatch.manual);
    updateAidPanel(dispatch, w, calls[index]);
    dispatch.next.hidden = calls.length < 2;
    dispatch.next.textContent = `${index+1}/${calls.length} ›`;
    dispatch.next.setAttribute("aria-label", `Next accident. Showing ${index+1} of ${calls.length}.`);
  }

  function incidentPanel(w, call, site, pinned) {
    const panel = aidPanel(false);
    updateAidPanel(panel, w, call, site);
    panel.jump.hidden = !pinned;
    if (call.phase === "outbound") incidentClocks.push(panel);
    return panel.box;
  }

  function refreshOverview(w, c, population) {
    refreshAccidents(w);
    workNotice(w,projectLink);
    const campaign = w.flags.campaign;
    const name = $("#cityName");
    name.textContent = app.cityName;
    name.title = app.cityName;
    const mode = campaign?.victory ? "Campaign won" : campaign ? `Chapter ${campaign.chapter + 1} of ${CHAPTERS.length}` : "Free play";
    $("#mode").textContent = `${mode} · ${w.w} × ${w.h}`;
    if (expansion) expansion.hidden = !canExpand(w);
    const brief = $("#brief");
    brief.innerHTML = "";
    const line = (host, label, value) => {
      const row = el("div", "reading");
      row.append(el("span", "", label), el("b", "", value));
      host.append(row);
    };
    charter.refresh();
    if (campaign && w.infrastructure) {
      const s=w.infrastructure;
      brief.append(el("h3","","City services"));
      line(brief,"Working farms",s.counts.farm+" / "+s.total.farm);
      line(brief,"Food capacity",s.food.toLocaleString());
      if (s.food>s.farmFood) line(brief,"Included food aid",s.food-s.farmFood);
      if (campaign.chapter>=CRISIS) {
        line(brief,"Garbage pickup",coveragePct(s.garbageShare));
        line(brief,"Waste backlog",Math.round(campaign.waste+campaign.sewage).toLocaleString());
      }
    }
    if (!population) {
      brief.append(el("h3", "", "Your first neighbourhood"));
      const steps = el("ol");
      steps.append(el("li", "", "Extend the starting road across open land."));
      steps.append(el("li", "", `Zone homes within ${KNOBS.ROAD_REACH} tiles of a road or footpath.`));
      steps.append(el("li", "", campaign && !campaign.chapter ? "Add farms for food and jobs." : "Zone shops and industry for jobs."));
      brief.append(steps);
    } else if (c) {
      brief.append(el("h3", "", "City life"));
      line(brief, "Workers / jobs", c.W.toLocaleString() + " / " + c.J.toLocaleString());
      line(brief, "Looking for work", c.U.toLocaleString());
      line(brief, "Vacant homes", c.vacantR.toLocaleString());
      line(brief, "Population capacity", Math.round(w.last.demand.cap).toLocaleString());
      if (hSmall(c)) line(brief, "Zoo City index", hIndex(c));
      const goods = goodsReport(w);
      if (goods.shops.size) line(brief, "Shops stocked for a month", `${goods.supplied} / ${goods.shops.size}`);
      if (goods.demand) line(brief, "Export demand · Industry", f2(goods.demand));
    const accidents = w.safety.road + w.safety.rail + (w.safety.trainCars || 0) + (w.safety.carCrashes || 0);
      if (accidents) line(brief, "Accidents since founding", accidents.toLocaleString());
    }
    atlas?.paint();
  }

  // The Zoo City index is a share of friendships; census.js fades it in over
  // the first H_FLOOR of them (one cross-species pair is not an index). Say
  // so beside the number while the sample is still small.
  const hSmall = (c) => c.friendships > 0 && c.friendships < KNOBS.H_FLOOR;
  const hIndex = (c) => (hSmall(c) ? `${pct(c.H)} (${c.friendships} of ${KNOBS.H_FLOOR})` : pct(c.H));
  const hRaw = (c) => (c.friendships ? c.H / Math.min(1, c.friendships / KNOBS.H_FLOOR) : 0);
  const hTitle = (c) => `cross-species share of ${plural(c.friendships, "friendship")}${hSmall(c) ? ` — fading in until ${KNOBS.H_FLOOR}; the raw share is ${pct(hRaw(c))}` : ""}`;

  // ---- hover card --------------------------------------------------------------------------------------
  const TIER_NAME = { 1: ["cottage", "shop", "shed"], 2: ["two-storey", "store", "factory"], 3: ["apartment", "tower", "works"] };
  // The blocks (SPEC §3b): one building on 2×2 or 3×3 tiles, named by zone and side.
  const BLOCK_NAME = { 2: ["terrace court", "arcade", "mill"], 3: ["the towers", "emporium", "foundry"] };
  function personLink(c, label = `${c.name} ${c.surname}`) {
    const b = el("button", "personlink", label);
    b.type = "button";
    b.title = `Inspect ${label}`;
    b.addEventListener("click", () => {
      if (app.input?.pinCitizen(c.id)) updateHover(app.input.hoverInfo());
    });
    return b;
  }

  function householdPeople(h, w) {
    const box = el("div", "household");
    box.append(el("span", "dim", `${h.surname}: `));
    h.members.forEach((c, k) => {
      if (k) box.append(document.createTextNode(" · "));
      box.append(personLink(c, `${c.name} (${c.species})`));
    });
    const needs = h.members.map((c) => needOf(w, c)).filter((n) => n.code !== "CONTENT");
    if (needs.length) {
      const count = new Map();
      for (const n of needs) count.set(n.code, (count.get(n.code) || 0) + 1);
      const code = [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
      box.append(el("span", "want", `  wants ${code} — ${ACT[code]}`));
    }
    return box;
  }

  function wasteAdvice(s) {
    if (!s.total.sanitation) return "Build a dump beside a road away from homes.";
    if (!s.counts.sanitation) return "Restore the dump’s road and clear any fire, flooding or rubble.";
    if (!s.total.garbage) return "Add a garbage depot near homes and connect it to the dump by road.";
    if (!s.counts.garbage) return "Inspect the depots and restore road access at each site.";
    for (const depot of s.refuse.depots.values()) if (depot.connected) return "";
    return "Connect a garbage depot to the dump by road.";
  }

  function serviceStatus(title, detail, warning = false) {
    const box = el("div", warning ? "service-state warn" : "service-state");
    box.append(el("b", "", title), el("div", "", detail));
    return box;
  }

  function greeneryStatus(scope, lines, sitter) {
    const { kind, bonus, radius, values, sources } = scope;
    if (PLAZA_TOOLS.includes(kind)) {
      lines.push(serviceStatus(`Walkers +${KNOBS.TREE_MOOD} mood · Nearby land +${bonus}`,
        "Walk here or one tile away, even diagonally. Trees and decorations refresh the same mood bonus."));
      if (kind==="bench" && !sitter) lines.push(el("div","dim","Walkers may stop to rest or read. Waiting passengers can use a seat within three sidewalk steps."));
      if (kind==="fountain") lines.push(el("div","dim",`Counts as nearby water for beavers and pigs living within ${KNOBS.WATER_NEAR_HOME} tiles. Adds no water to the city supply.`));
      return;
    }
    if (kind === "tree") {
      lines.push(serviceStatus(`Passersby · +${KNOBS.TREE_MOOD} mood`,
        `Walking on a teal tile refills Scenic walk. The bonus fades over ${KNOBS.TREE_MONTHS} months.`));
      lines.push(serviceStatus(`Land value bonus +${bonus} · 1 tile away`,
        `Reaches ${plural(values.size, "tile")}, including diagonals. Trees, water and plaza decorations add up to +${8 * bonus} per tile.`));
      lines.push(el("div", "dim", `Reduces emissions on this tile by ${-KNOBS.EMIT_TREE}. Zoning here clears the tree for §${KNOBS.COST.bulldozeTree}.`));
      return;
    }
    const large = kind === "largePark";
    const side = Math.sqrt(sources.size);
    const w = world(), park = civicAnchorOf(w,sources.values().next().value);
    const trips = parkRoster(w).get(park) || [];
    const here = trips.filter(({v})=>v.arrive<=w.tick && w.tick<v.leave);
    const coming = trips.filter(({v})=>w.tick<v.arrive).length;
    const capacity = parkCapacity(w,park);
    const guests = serviceStatus(`Visitors ${here.length} / ${capacity}${here.length===capacity ? " · Full" : ""}${coming ? " · "+coming+" on the way" : ""}`,
      `Rest for ${plural(KNOBS.PARK_STAY,"month")} to earn +${KNOBS.PARK_MOOD} mood. Fades over ${KNOBS.PARK_MONTHS} months.`);
    if (here.length) {
      const names = el("div", "park-guests");
      for (const {c} of here) names.append(personLink(c));
      guests.append(names);
    }
    lines.push(guests);
    const garden = GREENERY[kind];
    if (garden?.guests) {
      lines.push(serviceStatus(`Nearby water · ${KNOBS.WATER_NEAR_HOME} tiles from the edge`,
        "Beavers and pigs in the blue outline have water nearby. The city supply stays the same."));
      lines.push(serviceStatus(`Land value +${bonus} · ${radius} tiles`, "Shares its bonus with large parks and other water gardens."));
      lines.push(el("div","dim",`${side}×${side} · ${money(garden.upkeep)}/year` + (kind==="decoFountain" ? " · Three bronze pigs lit at night" : "")));
      return;
    }
    lines.push(serviceStatus(`Land value bonus +${bonus} · ${radius} tiles`,
      `Reaches ${plural(values.size - sources.size, "tile")} outside this ${side}×${side} park. Diagonals count. Walls can shorten reach.`));
    lines.push(el("div", "", `+${large ? KNOBS.CAP_LARGE_PARK : KNOBS.CAP_PARK} base city capacity`));
    if (!large) lines.push(el("div", "", "Emissions −12 here, −8 one tile away, −4 two tiles away."));
    lines.push(el("div", "dim", `Each park size adds land value once per tile. A road or path within ${KNOBS.ROAD_REACH} steps helps visitors reach the park.`));
  }

  function wasteSite(w, rep, site, lines) {
    const s = w.infrastructure;
    const dump = rep.civic === CIVIC.SANITATION;
    const anchor = rep.ty * w.w + rep.tx;
    const xy = i => `(${i % w.w}, ${Math.floor(i / w.w)})`;
    if (!site?.active) {
      const tiles = civicTiles(w, anchor);
      const issue = tiles.some(i => w.burning[i]) ? "Fire on the site."
        : tiles.some(i => w.flooded[i]) ? "Floodwater covers part of the site."
        : tiles.some(i => w.rubble[i]) ? "Rubble blocks the site."
        : "The site needs a clear road touching one edge. Check for flooding or breaks.";
      lines.push(serviceStatus(dump ? "Dump closed" : "Depot closed", issue, true));
    } else if (dump) {
      const summary = site.depots
        ? `${plural(site.depots, "connected depot")} · ${plural(site.residents, "resident")} served`
        : "Connect a garbage depot by road to start collecting waste.";
      lines.push(serviceStatus("Citywide disposal available", summary));
    } else if (!site.connected) {
      const advice = !s.counts.sanitation ? wasteAdvice(s) : "Join this depot’s road to the dump.";
      lines.push(serviceStatus("No route to a dump", advice, true));
    } else {
      const title = site.stops ? `Truck route · ${plural(site.stops, "stop")}` : "Truck scouting · no pickups";
      lines.push(serviceStatus(title, `${site.residents} / ${KNOBS.INFRA_CAPACITY} residents · Dump ${xy(site.dump)}`));
    }
    const annual = dump ? KNOBS.UPKEEP_SANITATION : KNOBS.UPKEEP_GARBAGE;
    lines.push(el("div", "", `${rep.side}×${rep.side} · ${money(annual)}/year · ${rep.staff} / ${rep.jobs} jobs filled`));
    if (dump) {
      if (rep.side < CIVIC_SIDE.sanitation) lines.push(el("div", "", "This older dump still handles citywide disposal. A replacement needs a 9×9 site."));
      lines.push(el("div", "dim", `Land value drops by up to ${KNOBS.LV_DUMP} beside the dump. The effect fades over ${KNOBS.DUMP_RADIUS} tiles and persists while closed.`));
    } else {
      lines.push(el("div", "dim", `One truck can serve up to ${KNOBS.INFRA_CAPACITY} residents within ${KNOBS.GARBAGE_STEPS} road steps of the depot. The trip to the dump has no distance limit.`));
    }
  }

  function railStatus(w, i, lines, pinned, upper = false) {
    const rail = app.renderer?.rail;
    const route = rail?.info(i, upper);
    if (!route) return;
    const label = upper ? "Elevated" : w.elevated[i] || elevatedAnchor(w, i) >= 0 ? "Ground" : "Steam service";
    const walk = route.station && !route.accessible;
    const access = `Give riders a clear walk to a road or footpath within ${KNOBS.ROAD_REACH} tiles${upper || groundStationAt(w,i) ? " of the station edge" : ""}.`;
    if (route.status === "closed") {
      lines.push(serviceStatus(`${label} · Closed`, w.flooded[i] ? "Flooding has cut the line here." : "Fire has cut the line here.", true));
    } else if (!route.active) {
      const action = route.stations ? "Connect a second station to this line."
        : upper ? "Add two elevated stations (*) or connect to an existing line by ramp."
        : "Add two stops using Ground station (8) or Passenger station.";
      lines.push(serviceStatus(`${label} · No steam train`, action + (walk ? " " + access : ""), true));
    } else {
      const service = `${label} · Line ${route.line} · ${plural(route.trains,"train")}`;
      const doors = `Walking access at ${route.served} of ${plural(route.stations, "station")}.${route.served < 2 ? " Link both ends to roads or paths." : ""}`;
      const box = serviceStatus(service, walk ? access : doors, walk || route.served < 2);
      const fleet = el("div", "rail-link");
      fleet.append(el("span", "", plural(route.cars, "passenger car")));
      if (pinned && rail.yards) {
        let site;
        for (const [anchor, yard] of rail.yards()) {
          if (!yard.closed && yard.net?.line === route.line) { site = anchor; break; }
        }
        if (site != null) {
          const manage = el("button", "rail-manage", "Manage trains");
          manage.type = "button";
          manage.setAttribute("aria-label", `Manage trains on line ${route.line} at the rail yard`);
          manage.addEventListener("click", () => {
            if (world() !== w || !isRailYard(w.civic[site])) return;
            inspectAt(w, site);
            const buy = $(".rail-buy", dom.card);
            (buy?.disabled ? $("#clearPin") : buy)?.focus({ preventScroll: true });
          });
          fleet.append(manage);
        } else fleet.append(el("span", "dim", "Connect a rail yard to buy trains."));
      }
      box.append(fleet);
      lines.push(box);
    }
  }

  function addTrafficPerson(w, panel, id, role = "driver") {
    if (!(id > 0)) return;
    const person = w.byId.get(id);
    // Only a recorded collision can link to the archive. Old route
    // assignments should never imply that a former resident is driving.
    const kept = !person && role !== "driver" ? legacyOf(w,id) : null;
    if (!person && !kept) return;
    const other = role === "car" || role === "pedestrian";
    const label = { driver:"Driver", fleeing:"Fleeing driver", car:"Other driver", pedestrian:"Pedestrian" }[role];
    const row = el("div", "route-driver"), link = personLink(person || kept,kept?.name);
    link.classList.add("traffic-person",other ? "impact-link" : "driver-link");
    link.dataset.trafficId = String(id);
    row.append(el("span","dim",label),link);
    if (!other && isRiskTaker(w,id)) row.append(riskTag());
    panel.append(row);
  }

  // Follow the original offence until a collision establishes a new scene.
  function trafficPanel(w, run, from, pinned, roadTile) {
    const { driverId, tile, reason, phase, fled } = run.stop;
    const impact = phase === "crash" && run.stop.impact;
    const pedestrian = impact && impact.kind === "pedestrian";
    const xy = i => `(${i % w.w}, ${Math.floor(i / w.w)})`;
    const fine = money(fled ? PURSUIT_FINE : TRAFFIC_FINE);
    const heading = impact ? "Pursuit crash"
      : phase === "chase" ? "Police pursuit"
      : phase === "escape" ? "Driver escaped"
      : phase === "ticket" ? (fled ? `Caught · ${fine} fine` : `Ticket issued · ${fine}`)
      : "Traffic stop · Pulling over";
    const box = el("div","service-state traffic-stop");
    box.classList.toggle("warn",phase === "chase" || phase === "escape" || !!impact);
    const top = el("div","stop-title");
    top.append(el("b","",heading));
    if (pinned) {
      const toStation = from === "road" && (!impact || roadTile === run.target);
      const dest = toStation ? run.station : impact ? run.target : tile;
      const jump = el("button","stop-jump",toStation ? "Station" : impact ? "Show crash" : "Show road");
      jump.type = "button";
      jump.title = (toStation ? "Police station" : impact ? "Crash" : "Traffic violation") + " at " + xy(dest);
      jump.addEventListener("click", () => {
        if (world() !== w) return;
        const active = w.responses.find(r => r.station === run.station &&
          r.stop?.driverId === driverId && r.stop.tile === tile);
        if (!active) return;
        inspectAt(w,!toStation && active.stop.phase === "crash" ? active.target : dest);
        $("#clearPin")?.focus({preventScroll:true});
      });
      top.append(jump);
    }
    box.append(top);
    if (impact) {
      const scene = pedestrian ? "Pedestrian hit" : "Car collision";
      const outcome = pedestrian ? "Violent charge filed" : money(PURSUIT_FINE) + " fine";
      box.append(el("div","",`${scene} at ${xy(run.target)}`),el("div","","Fleeing driver caught · " + outcome));
      // The road and patient cards already have the full dispatch panel.
      // Elsewhere show only a confirmed outcome, never the fatality roll.
      if (pedestrian && from !== "other" && roadTile !== run.target) {
        const call = aidReport(w).calls.find(c => c.id === impact.id && c.tile === run.target);
        if (call) box.append(el("div","dim",call.fatal == null ? "Help en route" : call.fatal ? "Patient died" : "Patient survived"));
      }
    } else {
      const violation = reason === "red" ? "Ran a red light" : "Reckless driving";
      let detail = `${violation} at ${xy(tile)}`;
      if (phase === "escape") detail += " · Evasion case opened";
      if ((phase === "chase" || phase === "pulling") && run.target !== tile)
        detail += " · Heading to " + xy(run.target);
      box.append(el("div","",detail));
    }
    if (pinned && from !== "driver") addTrafficPerson(w,box,driverId,impact ? "fleeing" : "driver");
    if (pinned && impact && from !== "other") addTrafficPerson(w,box,impact.id,impact.kind);
    return box;
  }

  function stationStatus(w, scope, rep, head, lines, pinned) {
    const { kind, roads, prevention, run } = scope;
    const { vehicle, effect, radius } = STATIONS[kind];
    const reach = `${plural(roads.size, "road tile")} within ${RESPONSE_RANGE} steps`;
    let state = "On standby", detail = reach;
    if (run?.stop) {
      lines.push(trafficPanel(w,run,"station",pinned));
    } else if (run) {
      const xy = `(${run.target % w.w}, ${Math.floor(run.target / w.w)})`;
      const returning = run.phase === "return";
      if (returning) {
        state = "Returning";
        detail = "From " + xy;
      } else if (run.patrol) {
        state = run.traffic ? "Traffic patrol" : "High-crime patrol";
        detail = (run.phase === "outbound" ? "Heading to " : "Watching ") + xy;
      } else {
        state = run.phase === "outbound" ? "En route" : kind === "fire" ? "Fighting fire" : "Investigating";
        detail = (kind === "fire" ? "Fire at " : "Incident at ") + xy;
      }
      if (run.phase !== "scene") {
        const eta = responseETA(run);
        detail += ` · ${plural(eta, "month")} to ${returning ? "station" : run.patrol ? "patrol stop" : "scene"}`;
      }
    } else if (!roads.size) {
      state = "Unavailable";
      detail = "Restore an open road at a station door to dispatch vehicles.";
    }
    head.append(el("span", "", `  jobs ${rep.staff}/${rep.jobs}`));
    if (!run?.stop) lines.push(serviceStatus(`${vehicle} · ${state}`, detail, !run && !roads.size));
    if (run) lines.push(el("div", "", reach));
    const local = prevention.size ? `${effect} reaches ${radius} tiles from the station` +
      (kind === "police" ? `, strongest within ${KNOBS.POLICE_NEAR}.` : ".") : `${effect} needs road access.`;
    lines.push(el("div", prevention.size ? "" : "warn", local),
      el("div", "dim", `${money(KNOBS.UPKEEP_STATION)}/year · One ${vehicle.toLowerCase()} per station`));
  }

  function goodsStatus(w, site, rep, head, lines, scope) {
    const goods = goodsReport(w), hub = goods.hubs.get(site);
    const shop = goods.shops.get(site), source = goods.sources.get(site), yard = goods.yards.get(site);
    const count = (shop || source || yard) && goodsNetwork(w).stops.get(site);
    const coverage = count ? `${plural(count, "fleet")} in range` : "No fleet in range";
    if (hub) {
      const large = hub.kind === "warehouse";
      const vehicle = large ? "Trucks" : "Van";
      head.append(el("span", "", `  jobs ${rep.staff}/${rep.jobs}`));
      const status = !hub.open ? "Closed · Check for damage or flooding" : !hub.doors ? "Restore road access"
        : `${vehicle} assigned · ${hub.active} / ${hub.fleet}`;
      const reach = `${hub.range} road steps · ${plural(hub.suppliers, "supplier")} · ${plural(hub.shops, "shop")}`;
      lines.push(serviceStatus(status, reach, !hub.open || !hub.doors));
      if (large) lines.push(el("div", "", `Stock ${hub.stock}/${hub.capacity} · ${hub.incoming} incoming`));
      if (hub.open && hub.doors) {
        if (!hub.suppliers && !hub.stock) lines.push(el("div", "warn", "Connect a farm or factory within range."));
        const exits = [scope?.railExit && "rail yard", scope?.road && "outside road"].filter(Boolean);
        lines.push(el("div", "", exits.length ? "Export access · " + exits.join(" & ")
          : large ? "For exports, connect the outside road or a commercial rail yard." : "For exports, connect a commercial rail yard."));
      }
      lines.push(el("div", "dim", `${money(HUBS[hub.kind].upkeep)}/year · ${large ? KNOBS.WAREHOUSE_LOAD : KNOBS.DELIVERY_LOAD} goods per trip`));
    } else if (shop) {
      const low = shop.stock < shop.monthly;
      const state = !shop.open ? "Closed" : shop.shortage ? "Supply shortage" : low ? "Low stock" : "In stock";
      lines.push(serviceStatus(`${state} · ${shop.stock}/${shop.capacity} goods`,
        `Needs ${shop.monthly}/month · ${shop.incoming} incoming · ${coverage}`, !shop.open || !!shop.shortage || low));
      if (shop.shortage) lines.push(el("div", "warn", `${plural(shop.shortage, "month")} short · 35% less job tax${shop.shortage >= 2 ? " · Growth score −0.22" : ""}`));
      if (shop.open && low && !shop.incoming) lines.push(el("div", "", count
        ? "Check suppliers and traffic on this shop’s delivery roads."
        : "Connect this shop and a supplier to the same depot or warehouse."));
    } else if (source) {
      lines.push(serviceStatus(`Goods · ${source.stock}/${source.capacity} ready`, source.open
        ? `Produces ${source.production}/month · ${coverage}${count ? "" : " · On foot up to " + KNOBS.WALK_GOODS + " tiles"}`
        : "Production stopped · Check for damage or flooding.", !source.open));
      if (source.stock === source.capacity) lines.push(el("div", "warn", count
        ? "Storage full. Check local demand and export routes." : "Storage full. Connect a delivery depot or warehouse."));
    } else if (yard) {
      const connected = yard.connected && yard.gates;
      const status = !yard.connected ? "Connect track to Outside rail on the minimap."
        : !yard.gates ? "Outside rail connected. Open both truck gates."
        : `${yard.exported} goods exported last month · Industry ${f2(KNOBS.RAIL_MARKET)} citywide`;
      lines.push(serviceStatus(connected ? "Export market open" : "Export route closed", status, !connected));
      if (connected) lines.push(el("div", count ? "dim" : "warn", count ? coverage : "Connect a warehouse or delivery depot to both gates."));
    }
    if (site === w.outside) {
      lines.push(serviceStatus("Outside rail", w.rail[site]
        ? "Connect this line to a commercial rail yard with two road gates."
        : "Rebuild track here for rail exports.", !w.rail[site]));
    }
    if (site === roadTarget(w)) {
      lines.push(serviceStatus("Outside road", w.road[site]
        ? "Warehouse trucks ship surplus goods here." : "Rebuild this road for warehouse exports.", !w.road[site]));
    }
    if (!scope?.runs.length) return;
    const { runs } = scope;
    const queued = runs.filter(r => r.lag === 1).length;
    const delayed = runs.filter(r => r.delay > 0 && r.lag !== 1).length;
    const purpose = { supply: "Shop", shop: "Shop", collect: "Warehouse", rail: "Rail export", road: "Road export", works:"Building materials" };
    const xy = j => `(${j % w.w}, ${Math.floor(j / w.w)})`;
    const first = runs[0], stop = first.stops?.find(s => s.target === site);
    const route = first.delivered ? "Returning to " + xy(first.hub)
      : `${purpose[first.mode]} · ${xy(first.source)} → ${xy(stop ? site : first.target)}`;
    const active = runs.length === 1 ? (first.kind === "warehouse" ? "Truck" : "Van") : `${runs.length} vehicles`;
    const amount = runs.reduce((total, r) => total + (r.delivered ? 0 : r.amount +
      (r.stops || []).reduce((a, s) => a + (s.done ? 0 : s.amount), 0)), 0);
    const detail = runs.length === 1 ? route : `${runs.filter(r => r.delivered).length} returning · ${delayed} delayed`;
    const cargo = amount ? `${amount} goods assigned` : "Returning empty";
    lines.push(serviceStatus(`${active} · ${cargo}`,
      detail + (queued ? ` · ${queued} waiting at depot` : "") + (delayed && runs.length === 1 ? " · Traffic delay" : ""), !!delayed || !!queued));
  }

  function marketStatus(w, rep, hall, head, lines) {
    const form = rep.maxTier === 1 ? "Light" : rep.side === CIVIC_SIDE.largeMarket ? "Heavy" : "Heavy (legacy shop)";
    const stage = rep.tier ? `Stage ${rep.tier}/${KNOBS.MARKET_TOP[rep.maxTier]} · ${rep.staff}/${rep.jobs} jobs` : "Bare site";
    head.append(el("div", "market-stage", `${form} · ${stage}`));
    if (policy(w, "meatTrade") === "prohibited") head.append(el("div", "warn", "Closed by Governance"));
    if (!rep.tier) return;

    // The two inventories have different units and capacities. Read both at
    // the anchor, even when the player is pointing at a far corner.
    const pen = w.citizens.filter(c => !c.dead && c.pen && hallAnchor(w, c.heldAt) === hall).sort((a, b) => a.id - b.id);
    const stock = el("div", "market-stock");
    function meter(label, count, limit, partial) {
      const state = !limit ? "Closed" : !count ? "Empty" : count >= limit ? "Full" : partial;
      const cell = el("div");
      const value = el("div", "market-count");
      value.append(el("strong", "", `${count} / ${limit}`), el("span", "", state));
      const bar = el("div", "market-track");
      const fill = el("div");
      fill.style.width = (limit ? Math.min(100, 100 * count / limit) : 0) + "%";
      bar.append(fill);
      cell.append(el("div", "", label), value, bar);
      stock.append(cell);
    }
    const cuts = hallStock(w, hall);
    meter("Fresh cuts", cuts, hallCapacity(w, hall), "On hand");
    meter("Animal pen", pen.length, penCapacity(w, hall), "In pen");
    head.append(stock);
    if (!cuts && pen.length) {
      const next = Math.min(...pen.map(c => c.held));
      head.append(el("div", "dim", `Next cuts from the pen expected ${dateOf(w, next).label}.`));
    }

    const flow = hallYear(w, hall);
    lines.push(el("div", "dim", `This year · ${flow.eaten || 0} sold · ${flow.bought || 0} bought dead · ${flow.killed || 0} killings · ${flow.convicted || 0} convicted · ${flow.slaughtered || 0} from the pen`));
    if (!pen.length) return;
    const list = el("details", "market-pen");
    list.append(el("summary", "", `Animals in the pen (${pen.length})`));
    for (const c of pen) list.append(el("div", "", `${c.name} ${c.surname}, ${ageYears(w, c)} — bought ${dateOf(w, c.penSince).label}, for market ${dateOf(w, c.held).label}`));
    lines.push(list);
  }

  function crossingStatus(w, i, lines, crossing) {
    if (w.footpath[i]) {
      const upgrade = w.decoration[i] ? `Bulldoze (${money(KNOBS.COST.bulldoze)}) to remove just the decoration.`
        : underpassBlocked(w,i) ? "Keep the station stairs clear of roads."
        : `Convert to Road (5) for ${money(KNOBS.COST.road - KNOBS.COST.footpath)}.`;
      lines.push(serviceStatus("Pedestrians only",
        `Commuter traffic ${w.traffic[i]} · No upkeep. ${upgrade}`));
      return;
    }
    if (!w.road[i] && !w.rail[i]) return;
    const info = crossing || crossingInfo(w, i);
    if (!info) return;
    const label = info.rail ? (info.activeRail ? "Active rail" : "Rail track")
      : info.marked ? "Marked crossing" : "Unmarked road";
    const band = el("div", "crossing " + info.danger.toLowerCase());
    band.append(el("b", "", label), el("span", "", info.danger + " risk"));
    if (info.incidents) band.append(el("span", "", plural(info.incidents, "pedestrian accident") + " here"));
    if (info.closure) {
      const message = info.closure==="rear-end" ? "Rear-end collision · Lane blocked" :
        info.closure==="sideswipe" ? "Sideswipe · Both directions blocked" : "Collision · Junction blocked";
      lines.push(serviceStatus(message,"Crews are clearing the wreck. Traffic will resume when the road reopens."));
    }
    if (info.carCrashes) band.append(el("span", "", plural(info.carCrashes, "vehicle collision") + " here"));
    lines.push(band);
    if (info.atGrade) {
      const state = ["Gates open", "Stop · Train approaching", "Stop · Train passing"][info.gate];
      const crashes = plural(info.trainCars, "vehicle collision");
      lines.push(el("div", info.gate ? "warn" : "dim", `${state} · ${crashes} here`));
      if (info.trainCars) lines.push(el("div", "dim", "Take trains above the road with Elevated rail (^) to avoid collisions."));
    }
    else if (info.rail && info.activeRail) lines.push(el("div", "dim", "Pedestrians can be struck on active tracks."));
    else if (info.marked) lines.push(el("div", "dim", "The green light is for pedestrians. Crossing while it’s dark is dangerous."));
    else if (info.danger !== "Low") lines.push(el("div", "dim", "A separate footpath can keep walkers away from traffic."));
  }

  function parkingLink(w, tile, label) {
    const link = el("button","parking-jump",`${label} (${tile % w.w}, ${Math.floor(tile/w.w)}) ›`);
    link.type = "button";
    link.addEventListener("click",()=>{ if (world() === w) inspectAt(w,tile); });
    return link;
  }

  function parkingStatus(w, site, p, lines, pinned) {
    const {entry,spot,strip,publicOnly,parked,reserved,away,visitors,arriving,home,waiting=0} = p;
    const capacity = spot ? 1 : strip ? KNOBS.PARKING_STRIP_SPACES : lotSpaces(entry);
    // A driver who is away still owns the space. Parked residents are
    // included in reserved, so only visiting cars count separately.
    const free = capacity - (publicOnly ? parked : reserved + visitors) - arriving;
    const state = !entry ? "Closed" : spot ? (home < 0 ? "Awaiting a home" : away ? "Resident away" : "Reserved")
      : waiting ? `${waiting} awaiting homes` : parked >= capacity ? "Full" : !publicOnly && free<=0 ? "All reserved" : `${free} free`;
    const title = `${parked} of ${capacity} parked · ${state}`;
    const box = el("div", !entry || (!spot && free<=0) ? "service-state warn" : "service-state");
    box.append(el("b","",title));
    if (entry) {
      if (spot) {
        if (home>=0) box.append(parkingLink(w,home,"Assigned home"));
      } else {
        const spaces = el("div","parking-bays");
        spaces.setAttribute("aria-hidden","true");
        for (let k=0;k<capacity;k++) spaces.append(el("i",k<parked-waiting ? "taken" : k<parked ? "waiting" : k<capacity-free+waiting ? "reserved" : ""));
        box.append(spaces);
        if (publicOnly) box.append(el("div","",`Visitors only · ${arriving} approaching`));
        else box.append(el("div","",`Residents · ${reserved} reserved · ${away} away`),
          ...(reserved ? [el("div","",`High-density homes · ${p.highDensity} of ${reserved} reservations`)] : []),
          ...(strip ? [] : [el("div","",`Visitors · ${visitors} parked · ${arriving} approaching`)]));
      }
      const xy = i => `(${i % w.w}, ${Math.floor(i/w.w)})`;
      const count=entry.court?.group.lots ?? 1;
      const gates=entry.court?.group.entrances;
      const frontage = strip ? `Road ${xy(entry.gates[0])}–${xy(entry.gates[2])}`
        : gates?.length>1 ? `${gates.length} street entrances`
        : (count>1 ? "Shared entrance " : "Entrance ") + xy(entry.gate);
      const price = strip ? KNOBS.UPKEEP_PARKING_STRIP : KNOBS.UPKEEP_PARKING;
      box.append(el("div","dim",`${frontage} · ${spot ? "No upkeep" : money(price)+"/year"}`));
      if (gates?.length>1) {
        if (count>1) box.append(el("div","",`${count} connected lots · ${count*capacity} bays total`));
        if (pinned) {
          const links=el("div","parking-homes");
          for (const {gate} of gates) links.append(parkingLink(w,gate,"Entrance"));
          if (gates.length>4) {
            const list=el("details","");
            list.append(el("summary","","Show entrances"),links);
            box.append(list);
          } else box.append(links);
        }
      } else if (count>1) {
        box.append(el("div","",`${count} lots share this entrance · ${count*capacity} bays total`));
        if (pinned && entry.court.parent) box.append(parkingLink(w,entry.gate,"Show entrance"));
      }
      if (pinned && !spot && p.homes?.length) {
        const links=el("div","parking-homes");
        for (const i of p.homes) links.append(parkingLink(w,i,"Home"));
        box.append(links);
      }
    } else {
      const tiles = civicTiles(w,site);
      if (publicOnly) box.append(el("div","",`Visitors only · ${arriving} approaching`));
      const problem = tiles.some(i=>w.flooded[i]) ? "Floodwater covers the site."
        : tiles.some(i=>w.burning[i]) ? "Fire on the site." : tiles.some(i=>w.rubble[i]) ? "Rubble blocks the site."
        : strip ? "Restore three clear paved road tiles along the long edge."
        : spot ? "Needs a clear paved road beside the spot." : "Restore a clear paved road along any edge or reconnect to an open 3×3 lot.";
      box.append(el("div","warn",problem));
    }
    if (publicOnly) {
      const on = policy(w,"parkingMeters"), visits = paidVisits(w,site);
      const link = el("button","parking-jump",on ? `Metered · ${money(KNOBS.PARKING_FEE)} per visit ›` : "Free parking · Set meter policy ›");
      link.type = "button";
      link.title = "Open Parking meters in Governance";
      link.addEventListener("click",()=>{
        chooseTab("governance");
        const card = $("#parkingMetersPolicy",dom.tabBody);
        card.open = true;
        $("summary",card).focus({preventScroll:true});
        card.scrollIntoView({block:"nearest"});
      });
      box.append(link);
      if (on || visits) box.append(el("div","",`Last 12 months · ${meterTally(visits)}`));
    }
    const purpose = publicOnly ? `Cars can stop within ${KNOBS.PARKING_WALK} road steps of their destination. Homes cannot reserve these bays.`
      : `Nearest occupied homes of any income within ${KNOBS.PARKING_WALK} connected road steps. Affluence breaks ties.`
        + (spot || strip ? " Residents only." : " Visitors can use unassigned bays.");
    lines.push(box,el("div","dim",purpose));
  }

  function cardForTile(i, pinned, trips, station, crossing, traffic, parking, homeParking, sitter) {
    const w = world();
    // All three tiles lead to the same boarding point and doors. Keep
    // the clicked tile for incident reports and the layer directly above.
    const platform = w.rail[i] ? groundStationAt(w,i) : null;
    const railTile = platform?.center ?? i;
    const rep = lotReport(w, railTile);
    const utility = KNOBS.UTILITIES[KIND_OF_CIVIC[rep.civic]];
    const railSite = isRailYard(rep.civic);
    const boulevard = w.road[i] === ROAD.ROAD && boulevardMap(w)[i];
    const tx = rep.tx, ty = rep.ty;
    const camp = w.campers.find(cp => cp.kind !== "scout" && cp.tile === i);
    if (camp) {
      const family = camp.householdId ? w.hhById.get(camp.householdId) : null;
      const residents = el("div", "household");
      if (family) for (const id of family.members) { const c = w.byId.get(id); if (c) { residents.append(personLink(c)); residents.append(document.createTextNode(" · ")); } }
      return [residents, el("div", "head", "(" + tx + "," + ty + ") Occupied campsite"), el("div", "", camp.name + (family ? " · " + family.members.length + " residents" : "")), el("div", "warn", "Construction blocked while occupied."), el("div", "dim", family ? "Waiting for positive housing demand and a suitable home; this household gets priority over new arrivals." : "A visitor waiting for housing.")];
    }
    const lines = [];
    const head = el("div", "head");
    const ground = w.surface[i] === SURFACE.DIRT ? "Dirt" : w.surface[i] === SURFACE.CONCRETE ? "Concrete" : "Grass";
    const greenery = inspectGreenery(w, i);
    const decor = w.decoration[i] && TOOL_BY_ID[greenery?.kind];
    let what;
    if (boulevard) what = w.cam[i] ? "Boulevard · Camera" : "Boulevard";
    else if (w.cam[i]) what = "Camera";
    else if (w.wall[i]) what = w.road[i] !== ROAD.NONE || w.rail[i] ? "Tunnel" : "Wall";
    else if (railSite || HUBS[KIND_OF_CIVIC[rep.civic]]) what = TOOL_BY_ID[KIND_OF_CIVIC[rep.civic]].label;
    else if (platform) what = `Ground station · ${platform.width}×${platform.height}`;
    else if (w.rail[i] === 2) what = "Ground station · 1×1";
    else if (w.rail[i]) what = w.road[i] !== ROAD.NONE ? "Level crossing" : "Rail"; // the head names BOTH layers, the way a road under a wall reads "Tunnel"
    else if (w.road[i] === ROAD.BRIDGE) what = "Bridge";
    else if (w.road[i] === ROAD.ROAD) what = "Road";
    else if (w.footpath[i]) what = decor ? decor.label+" · Paved sidewalk" : isPavedGround(w,i) ? "Paved sidewalk" : "Dirt footpath";
    else if (parking) what = parking.spot ? "Parking spot" : parking.strip ? (parking.publicOnly ? "Public parking strip" : "Resident parking strip")
      : parking.publicOnly ? "Public parking lot" : "Shared parking lot";
    else if (utility) what = utility.label;
    else if (greenery && GREENERY[greenery.kind]?.guests) what = TOOL_BY_ID[greenery.kind].label;
    else if (rep.civic === CIVIC.PARK) what = "Park";
    else if (rep.civic === CIVIC.LARGE_PARK || rep.civic === CIVIC.LARGE_PARK_PART) what = "Large park";
    else if (rep.civic === CIVIC.ZOO) what = "Zoo (prison)";
    else if (rep.civic === CIVIC.FIRE) what = "Fire station";
    else if (rep.civic === CIVIC.POLICE) what = "Police station";
    else if (rep.civic === CIVIC.CENTRE) what = "Pacification centre";
    else if (rep.civic === CIVIC.LIBRARY) what = "Library";
    else if (rep.civic === CIVIC.UNIVERSITY) what = "University";
    else if (rep.civic === CIVIC.GALLERY) what = "Gallery";
    else if (rep.civic === CIVIC.FARM) what = `Farm · supports ${farmYield(w)} villagers when road-served and not flooded`;
    else if (rep.civic === CIVIC.DOCTOR) what = `Doctor’s office · preventive care within ${KNOBS.DOCTOR_RADIUS} tiles · 4 jobs`;
    else if (rep.civic === CIVIC.GOVERNOR) what = "Governor’s Mansion · 3×3 public estate · 12 jobs · Governance";
    else if (rep.civic === CIVIC.HOSPITAL) what = "Hospital · preventive care over the nearest half of the map · 16 jobs";
    else if (rep.civic === CIVIC.CEMETERY) what = "Cemetery · citywide memorial archive";
    else if (rep.civic === CIVIC.SANITATION) what = "Dump";
    else if (rep.civic === CIVIC.GARBAGE) what = "Garbage depot";
    else if (rep.civic === CIVIC.AMPHITHEATER) what = "Amphitheater";
    else if (rep.civic === CIVIC.MARKET) {
      const name = rep.side === CIVIC_SIDE.largeMarket ? TOOL_BY_ID.largeMarket.label : TOOL_BY_ID.market.label;
      what = `${name} · ${rep.side}×${rep.side}`;
    }
    else if (rep.mansion) what = "Mansion"; // wealth and class (SPEC §9f)
    else if (rep.zone !== ZONE.NONE) what = `${ZONE_NAME[rep.zone]} ${rep.maxTier === 1 ? "Low" : "High"}`;
    else if (w.terrain[i] === TERRAIN.WATER) what = beaverPondAt(w,i) ? "Beaver pond · Gnawley dam" : "Water";
    else if (w.terrain[i] === TERRAIN.TREE) what = ground==="Grass" ? "Tree" : "Tree · "+ground;
    else what = ground;
    const centre = elevatedAnchor(w, i);
    const upper = centre >= 0 || w.elevated[i];
    const ramp = upper && centre < 0 && rampMask(w, i);
    const upperName = centre >= 0 ? "Elevated station · 3×3" : ramp ? "Elevated rail · Ramp" : "Elevated rail";
    head.append(el("b", "", upper ? upperName : what), el("span", "coords", rep.part ? ` ${rep.at.tx}, ${rep.at.ty}` : ` ${tx}, ${ty}`));
    if (sitter) {
      const occupied = el("div","doing");
      const action = sitter.reading.resting ? "Resting here" : "Reading here";
      occupied.append(document.createTextNode(action+" · "),personLink(w.byId.get(sitter.citizen)));
      lines.push(occupied);
    }
    if (upper) {
      if (w.rail[i] || w.road[i] || w.footpath[i]) head.append(el("div","dim","Below · "+what));
      else if (!ramp && isPavedGround(w,i)) head.append(el("div","dim","Below · Concrete slab for sidewalks"));
      railStatus(w, centre >= 0 ? centre : i, lines, pinned, true);
      if (ramp) lines.push(el("div","dim","Ramp to ground rail · Keep this tile clear."));
    } else if (w.rail[i] && groundApproach(w, i)) head.append(el("div", "dim", "Ramp to elevated rail"));
    const waste = rep.civic === CIVIC.SANITATION || rep.civic === CIVIC.GARBAGE;
    const site = ty * w.w + tx;
    const canWalk = allowsFootAccess(w, site);
    const pathDoor = canWalk && rep.doors.some(j => w.footpath[j]);
    const s = w.infrastructure;
    const gate = waste && s?.refuse && (rep.civic === CIVIC.SANITATION ? s.refuse.dumps : s.refuse.depots).get(site);
    if (pinned && (centre >= 0 || w.rail[railTile] === 2 || rep.civic === CIVIC.PASSENGER_STATION)) {
      const stop = centre >= 0 ? centre : rep.civic === CIVIC.PASSENGER_STATION
        ? civicTiles(w,site).find(t => w.rail[t] === 2) : railTile;
      const n = stationPlazas(w).tiles(stop).length;
      if (n) lines.push(el("div","dim",`Station plaza · ${n} paved tile${n === 1 ? "" : "s"}. Riders count their walk to the nearest connected edge.`));
    }
    if (w.footpath[i]) {
      if (pinned && centre < 0 && isPavedGround(w,i)) {
        const stops = stationPlazas(w).stations(i);
        if (stops.length) lines.push(el("div","dim",`Station entrance · This plaza connects to ${stops.length} station${stops.length === 1 ? "" : "s"}.`));
      }
      if (pinned && !decor && canPaint(w,i)) lines.push(el("div","dim",isPavedGround(w,i)
        ? "Add a bench, flower bed or fountain from Parks & parking. Grass or Dirt restores a dirt path."
        : "Paint Concrete (F9) for a free paved sidewalk."));
    } else if (w.terrain[i]===TERRAIN.TREE && w.surface[i]===SURFACE.CONCRETE) {
      lines.push(el("div","dim","Exposed soil surrounds the trunk. New trees need grass or dirt."));
    } else if (!upper && w.surface[i] !== SURFACE.GRASS && w.terrain[i] !== TERRAIN.TREE) {
      if (canPaint(w,i)) {
        lines.push(el("div","dim",w.surface[i] === SURFACE.CONCRETE
          ? "Use Walking path (%) for a sidewalk. Paint grass or dirt before planting trees."
          : "You can plant trees or build here. Use Grass to restore the ground."));
      } else if (pinned && ground!==what) lines.push(el("div","dim","Ground underneath · "+ground));
    }
    if (parking) parkingStatus(w,site,parking,lines,pinned);
    if (homeParking != null) {
      if (homeParking >= 0) lines.push(parkingLink(w,homeParking,w.civic[homeParking]===CIVIC.PARKING ? "Reserved at shared lot"
        : w.civic[homeParking]===CIVIC.RESIDENT_STRIP ? "Reserved at resident strip" : "Reserved parking spot"));
      else lines.push(el("div","dim",`No reserved parking. Place a resident spot, strip or lot within ${KNOBS.PARKING_WALK} road steps.`));
    }
    const service = utilityState(w,i);
    if (service) lines.push(service);
    if (station) stationStatus(w, station, rep, head, lines, pinned);
    else if (traffic) lines.push(trafficPanel(w,traffic,"road",pinned,i));
    if (w.road[i] || w.rail[i] || rep.civic === CIVIC.HOSPITAL || rep.civic === CIVIC.MARKET) {
      for (const call of aidReport(w).calls) {
        if (call.tile === i || call.ambulance?.station === site || call.cart?.station === site)
          lines.push(incidentPanel(w, call, site, pinned));
      }
    }
    if (!railSite && !platform) crossingStatus(w, i, lines, crossing);
    goodsStatus(w, site, rep, head, lines, inspectedGoods);
    if (boulevard) {
      const six = boulevard & SIX;
      const traffic = section(w, i, boulevard).reduce((total, tile) => total + w.traffic[tile], 0);
      lines.push(serviceStatus(six ? "6 lanes · Three each way" : "4 lanes · Two each way",
        `Commuter traffic ${traffic.toLocaleString()} across ${six ? "all three" : "both"} tiles. Cars and trucks travel faster on clear stretches.`));
    }
    if (greenery) greeneryStatus(greenery, lines, sitter);
    else if ((w.road[i] || w.footpath[i]) && (w.treeCover[i] || w.plazaCover[i])) {
      const nearby = [w.treeCover[i] && plural(w.treeCover[i],"tree"),w.plazaCover[i] && plural(w.plazaCover[i],"decoration")].filter(Boolean);
      lines.push(serviceStatus(`${nearby.join(" and ")} beside this ${w.footpath[i] ? "path" : "road"}`,
        `Walking here refreshes Scenic walk for up to +${KNOBS.TREE_MOOD} mood.`));
    }
    if (waste && s?.refuse) wasteSite(w, rep, gate, lines);
    const drive = rep.civic === CIVIC.FREIGHT_YARD ? freightDrive(w,site) : null;
    if (railSite) lines.push(yardPanel(app,i,pinned,el,money,plural,()=>updateHover(app.input.hoverInfo()),drive,trips?.[0]));
    else if (w.rail[i]) railStatus(w, railTile, lines, pinned);
    if (platform) lines.push(el("div","dim",`Board at the centre · ${money(KNOBS.UPKEEP_STATION_RAIL)}/year. Bulldoze any tile to remove the stop and keep the rails.`));
    if (!drive && trips?.length) {
      // tripsAt lists routes using this street. Show a single named route
      // when possible, without implying the vehicle is on this tile now.
      const onRoad = pinned && w.road[i];
      const run = (onRoad && trips.find(t => traffic ? t.driverId === traffic.stop.driverId
        : t.driverId > 0 && w.byId.has(t.driverId))) || trips[0];
      const xy = j => `(${j % w.w}, ${Math.floor(j / w.w)})`;
      const title = run.freight ? "Commercial truck" : "Household car";
      const line = w.road[i] ? `${xy(run.origin)} ↔ ${xy(run.destination)}`
        : `${run.drive ? "Yard" : "To"} ${xy(run.destination)} · ${plural(run.route.length, "step")} round trip`;
      let route;
      if (w.road[i] && trips.length > 1) {
        const trucks=trips.filter(t=>t.freight).length;
        const counts=[trucks && plural(trucks,"truck"),trips.length>trucks && plural(trips.length-trucks,"car")];
        route = serviceStatus(`Active routes · ${counts.filter(Boolean).join(" · ")}`,`${run.purpose} · ${line}`);
      } else route = serviceStatus(`${title} · ${run.purpose}`,line);
      if (onRoad && !traffic) addTrafficPerson(w,route,run.driverId);
      lines.push(route);
    }
    const loss = s?.refuse?.penalty[site];
    if (loss && !waste) lines.push(el("div", "warn", `Nearby dump · −${loss} land value here`));
    if (rep.zone === ZONE.R && rep.tier && s?.refuse && (s.total.garbage || s.total.sanitation || w.flags.campaign?.chapter >= CRISIS)) {
      const home = s.refuse.homes.get(site);
      const residents = home?.residents ?? rep.households.reduce((n, h) => n + h.members.length, 0);
      if (residents) {
        const pickedUp = home?.served === residents;
        const advice = pickedUp
          ? `Depot (${home.depot % w.w}, ${Math.floor(home.depot / w.w)}) · ${pct(KNOBS.SANITATION_MESS_CUT)} less household mess`
          : wasteAdvice(s) || (s.covers.garbage[site]
            ? "Nearby trucks are full. Add another depot on this road network."
            : `Link this home’s street to a depot within ${KNOBS.GARBAGE_STEPS} road steps.`);
        lines.push(serviceStatus(`Garbage pickup · ${home?.served || 0} / ${plural(residents, "resident")}`, advice, !pickedUp));
      }
    }
    if (rep.zone !== ZONE.NONE) {
      const t = rep.tier;
      // LAZY, and it must stay lazy: on a zoned but EMPTY lot `t` is 0 and
      // TIER_NAME has no row 0, so building the string eagerly throws. It sat
      // inside the ternary below until the blocks commit hoisted it out to a
      // const, and from that day hovering a lot you had just zoned threw
      // inside the rAF frame — which never rescheduled, so the whole game
      // froze. See the handoff's trap table.
      const name = () => (rep.mansion ? `3×3 mansion${rep.estateName ? ` — ${rep.estateName}` : ""}` : rep.landmark ? `3×3 ${rep.landmark.name}` : rep.side > 1 ? `${rep.side}×${rep.side} ${BLOCK_NAME[rep.side][rep.zone - 1]}` : rep.shop ? `tier 1 ${rep.shop.name}` : `tier ${t} ${TIER_NAME[t][rep.zone - 1]}`);
      head.append(el("span", "dim", t ? `  ${name()}` : "  zoned, empty"));
      if (t) {
        const occ = rep.zone === ZONE.R ? `occ ${rep.occupants}/${rep.capacity}` : `jobs ${rep.staff}/${rep.jobs}`;
        head.append(el("span", "", `  ${occ}`));
      }
      if (rep.part) lines.push(el("div", "dim", `part of the block at (${tx},${ty}) — one building on ${rep.side * rep.side} tiles; its animals are counted there`));
      // A shop of the pool (SPEC §12.2d): its kind by the tile, its keepers by whoever works there now.
      if (rep.shop) lines.push(el("div", "dim", `${rep.shop.title}${rep.shop.keeper ? ` (${rep.shop.keeper})` : ""} — ${rep.shop.blurb}`));
      if (rep.mark) lines.push(el("div", "dim", rep.mark.line));
      if(t && w.since?.[rep.ty*w.w+rep.tx]) {
        const age=buildingAge(w,rep.ty*w.w+rep.tx);
        lines.push(el("div","dim",`${Math.floor(age/12)} years since construction or expansion${age>=300?" · ivy and patched roof":age>=180?" · ivy":""}`));
      }
      // A landmark (SPEC §3c): the block the species made, named when it rose and kept until it comes apart.
      if (rep.landmark) lines.push(el("div", "dim", `a landmark — the block the ${rep.landmark.species.map(pluralSpecies).join(" and ")} made: ${rep.landmark.blurb}`));
      // WEALTH AND CLASS (SPEC §9f): what this address affords this month — its points, what they are made of, what drags on
      // them — and what the next class wants, in the same words as the Census. The class is the ADDRESS's (the owner: "based on
      // the opportunities near you"), so every household here shares it.
      if (rep.klass) {
        const k = rep.klass;
        if (rep.mansion) lines.push(el("div", "dim", `a mansion: one household, up to ${KNOBS.MANSION_CAP}, on nine tiles · class here ${CLASS_NAME[k.cls]} · R tax ×${KNOBS.TAX_CLASS[k.cls]} · ${haveLine(k)}${k.cls < 2 ? ` · the street has come down since it rose — ${CLASS_NAME[k.next]} needs ${waitingLine(k)}` : ""}`));
        else if (k.cls === 2 && t === 0) lines.push(el("div", "", `class here: affluent · R tax ×${KNOBS.TAX_CLASS[2]} · ${haveLine(k)} — a mansion may rise on the 3×3 of housing anchored here`));
        else lines.push(el("div", "dim", `class here: ${CLASS_NAME[k.cls]} · R tax ×${KNOBS.TAX_CLASS[k.cls]} · ${haveLine(k)}${k.next != null ? ` — ${CLASS_NAME[k.next]} needs ${waitingLine(k)}` : " — a mansion may rise on a 3×3 of housing anchored here"}`));
      }
    }
    if (rep.civic === CIVIC.DOCTOR || rep.civic === CIVIC.HOSPITAL) {
      const hospital = rep.civic === CIVIC.HOSPITAL;
      const kind = hospital ? "hospital" : "doctor";
      const operating = activeInfrastructure(w, rep.ty * w.w + rep.tx);
      head.append(el("span", "", `  jobs ${rep.staff}/${rep.jobs}`));
      if (hospital && !aidReport(w).calls.some(call => call.ambulance?.station === site)) {
        lines.push(serviceStatus(operating ? "Ambulance · On standby" : "Ambulance · Unavailable",
          `One crew · Up to ${AMBULANCE_RANGE} connected road steps`, !operating));
      }
      lines.push(el("div", "", `§${KNOBS.COST[kind].toLocaleString("en-US")} to build · §${hospital ? KNOBS.UPKEEP_HOSPITAL : KNOBS.UPKEEP_DOCTOR}/yr · ${hospital ? "3×3" : "2×2"}`));
      lines.push(el("div", "", hospital ? `Preventive care · Nearest ${Math.ceil(w.w * w.h * KNOBS.KNOW_UNI_SHARE)} tiles` : `Reach: ${KNOBS.DOCTOR_RADIUS} tiles from the footprint.`));
      lines.push(el("div", "dim", `Covered homes receive +${(hospital ? KNOBS.HOSPITAL_CARE : KNOBS.DOCTOR_CARE) * 100}% natural lifespan. Overlapping services do not stack. Any operating medical facility removes the citywide −${KNOBS.NO_MEDICAL_PENALTY * 100}% lifespan penalty.`));
      lines.push(el("div", operating ? "dim" : "warn", operating ? "In service" : "NOT IN SERVICE — needs road access and a dry, unburned footprint."));
    }
    if (rep.civic === CIVIC.CEMETERY) {
      const search = el("input"); search.type = "search";
      search.placeholder = "Search remembered citizens";
      search.setAttribute("aria-label", "Search the citywide memorial archive");
      const results = el("div", "memorial-archive");
      const records = (w.legacy || []).map(decodeLegacy).filter(Boolean).reverse();
      const render = () => {
        results.innerHTML = "";
        const query = search.value.trim().toLowerCase();
        const matches = records.filter(r => [r.name, r.species, r.cause].join(" ").toLowerCase().includes(query));
        results.append(el("p", "dim", matches.length ? `Showing ${Math.min(200, matches.length)} of ${matches.length} records. Search to narrow the archive.` : "No matching records. Citizens are remembered here after death or departure."));
        for (const rec of matches.slice(0, 200)) {
          const row = el("div", "memorial");
          row.append(personLink(rec, rec.name), el("span", "dim", ` · ${rec.species}, ${rec.age} · ${rec.cause} · ${dateOf(w, rec.end).label}`));
          results.append(row);
        }
      };
      search.addEventListener("input", render); render();
      lines.push(search, results);
    }
    // Knowledge and culture (SPEC §9e): the building says what it costs, what it reaches on THIS map, and why it is silent.
    if (rep.civic === CIVIC.LIBRARY || rep.civic === CIVIC.UNIVERSITY || rep.civic === CIVIC.GALLERY || rep.civic === CIVIC.AMPHITHEATER) {
      const reach = campusReach(w, rep.ty * w.w + rep.tx);
      const kindName = { [CIVIC.LIBRARY]: "library", [CIVIC.UNIVERSITY]: "university", [CIVIC.GALLERY]: "gallery", [CIVIC.AMPHITHEATER]: "amphitheater" }[rep.civic];
      const upkeep = { library: KNOBS.UPKEEP_LIBRARY, university: KNOBS.UPKEEP_UNIVERSITY, gallery: KNOBS.UPKEEP_GALLERY, amphitheater: KNOBS.UPKEEP_AMPHITHEATER }[kindName];
      head.append(el("span", "", `  jobs ${rep.staff}/${rep.jobs}`));
      lines.push(el("div", "", `§${KNOBS.COST[kindName].toLocaleString("en-US")} to build · §${upkeep.toLocaleString("en-US")}/yr · ${reach.side}×${reach.side}`));
      const gives = reach.kind === "knowledge" ? `knowledge ${KNOBS.KNOWLEDGE[reach.cls]}` : `culture +${KNOBS.CULTURE_MOOD[reach.cls]} mood and +${KNOBS.LV_CULTURE[reach.cls]} land value`;
      lines.push(el("div", "", reach.budget
        ? `reach: the nearest ${reach.budget.toLocaleString("en-US")} tiles of the map (${reach.kind === "knowledge" ? "half" : "an eighth"}) — ${reach.covered.toLocaleString("en-US")} covered now · ${gives}`
        : `reach: ${reach.radius} tiles from every tile of the building — ${reach.covered} covered now · ${gives}`));
      lines.push(el("div", reach.operating ? "dim" : "warn", reach.operating ? "in service" : `NOT IN SERVICE — ${reach.why}`));
    }
    // A home says which building reaches it and with what (SPEC §9e): the strongest, never a sum.
    if (rep.zone === ZONE.R && rep.tier > 0) {
      const home = rep.ty * w.w + rep.tx;
      const cover = w.infrastructure?.covers;
      const medical = medicalLifespanModifier(w, home);
      lines.push(el("div", medical < 0 ? "warn" : "dim", medical < 0
        ? `No operating medical facilities anywhere in the city: −${KNOBS.NO_MEDICAL_PENALTY * 100}% natural lifespan for everyone.`
        : medical > 0 ? `Medical care: ${cover.hospital[home] ? "hospital" : "doctor’s office"} — +${medical * 100}% natural lifespan while this home is covered.`
        : "Outside medical coverage: normal natural lifespan. An operating facility elsewhere prevents the citywide penalty."));
      const ki = rep.ty * w.w + rep.tx;
      const kn = w.knowledge[ki], cu = w.culture[ki];
      if (kn || cu) lines.push(el("div", "dim", [kn ? `${kn === 2 ? "University" : "Library"}: ${KNOBS.KNOWLEDGE[kn]} knowledge` : null, cu ? `${cu === 2 ? "Amphitheater" : "Gallery"}: +${KNOBS.CULTURE_MOOD[cu]} culture, +${KNOBS.LV_CULTURE[cu]} land value` : null].filter(Boolean).join(" · ")));
    }
    if (rep.civic === CIVIC.CENTRE || rep.civic === CIVIC.ZOO) {
      const held = w.citizens.filter((c) => c.heldAt === rep.ty * w.w + rep.tx && (c.held || 0) > w.tick);
      head.append(el("span", "", `  beds ${held.length}/${rep.civic === CIVIC.ZOO ? KNOBS.ZOO_BEDS : KNOBS.CENTRE_BEDS} · jobs ${rep.staff}/${rep.jobs}`));
      for (const c of held) lines.push(el("div", "", `held: ${c.name} ${c.surname} (${c.species}), home in ${c.held - w.tick} month${c.held - w.tick === 1 ? "" : "s"}${c.wrongful ? " — the wrong animal" : ""}`));
      lines.push(el("div", "dim", rep.civic === CIVIC.ZOO ? "Prison for lighter crimes. Release leaves fertility unchanged." : "Pacification for murder or a second theft. They come home calm and childless."));
    }
    if (rep.civic === CIVIC.MARKET) marketStatus(w, rep, site, head, lines);
    lines.unshift(head);

    if (rep.zone !== ZONE.NONE || rep.civic === CIVIC.MARKET) {
      const s = rep.score;
      const arrow = s.grow ? "▲" : s.decay ? "▼" : "•";
      const p = s.p ? ` p ${(s.p * 100).toFixed(1)}%/mo` : "";
      // Round the total (the number the rule compares) and let the local part
      // absorb the last cent, so the printed parts always sum to the printed total.
      const tot = Math.round(s.score * 100) / 100;
      const vs = Math.round(s.parts.valve * 100) / 100;
      const ls = Math.round((tot - vs) * 100) / 100;
      const parts = s.access ? `V_${rep.civic === CIVIC.MARKET ? "M" : ZONE_NAME[rep.zone]} ${f2(vs)} + local ${f2(ls)} = ${f2(tot)}` : canWalk ? "no walking access → score −1" : "no road access → score −1";
      lines.push(el("div", "", `${arrow} ${s.reason} (${parts}${p})`));
      if (s.customers) lines.push(el("div", "dim", `customer support: ${s.customers.local.toFixed(1)} nearby + ${s.customers.rail.toFixed(1)} by rail (weighted for journey time)`));
      // The block it could join (SPEC §3b): what it is waiting for, from the same window the rule reads.
      if (s.window && s.reason !== REASON.MERGING) lines.push(el("div", "dim", `a ${s.window.side}×${s.window.side} block forms here when its ${s.window.side * s.window.side} lots are ${Math.round(KNOBS.FILL_TO_GROW * 100)}% full together — now ${Math.round(s.window.fill * 100)}%${s.score > KNOBS.GROW_THRESH ? "" : " — and demand is positive"}`));
      else if (s.merge) lines.push(el("div", "dim", `joining ${s.merge.side * s.merge.side} lots into one ${s.merge.side}×${s.merge.side} building holding ×${KNOBS.BIG_BONUS} what they hold`));
    }
    // Road access, in the words the rule uses (SPEC 6c). Shown for anything
    // the rule is ASKED about - a lot, a zoo, the centre, a station, a
    // platform - and never for plain ground, where the question is idle.
    if (!parking && !utility && !waste && !railSite && asksAccess(w, railTile)) {
      const xy = (t) => `(${t % w.w},${(t / w.w) | 0})`;
      if (rep.served) {
        const doors = rep.doors.slice(0, 4).map(xy).join(" ");
        const access = pathDoor ? (rep.doors.some(j => w.road[j]) ? "road & footpath" : "footpath") : "road";
        lines.push(el("div", "", platform
          ? `Nearest ${access} · ${plural(rep.siteDist,"tile")} to the platform · ${plural(rep.doors.length,"entrance")} ${doors}${rep.doors.length>4 ? " …" : ""}`
          : rep.siteDist === 0
          ? `road access: on the road · ${rep.doors.length === 1 ? "its tile" : `${rep.doors.length} road tiles`} ${doors}`
          : `${access} access: ${rep.siteDist} tile${rep.siteDist === 1 ? "" : "s"} · ${rep.doors.length === 1 ? "door" : `${rep.doors.length} doors, every side counts:`} ${doors}${rep.doors.length > 4 ? " …" : ""}`));
      } else if (rep.nearest && rep.nearest.doors.length) {
        // Parallel to the served line above, and NOT another "no road within
        // 3": the score line has already said that, and what the reader wants
        // next is how far and which way.
        const entrance = rep.nearest.doors[0];
        const type = w.footpath[entrance] ? "footpath" : "road";
        lines.push(el("div", "warn", `${type} access: none — the nearest ${type} is ${rep.nearest.d} tiles away at ${xy(entrance)}, ${rep.nearest.d - KNOBS.ROAD_REACH} too far`));
      } else if (canWalk && w.walkDist[site] < rep.roadDist) {
        lines.push(el("div", "warn", `A footpath is ${plural(w.walkDist[site], "tile")} away. Clear a walking route to the platform.`));
      } else if (rep.roadDist <= KNOBS.ROAD_REACH) {
        // NO DOOR, AND YET A ROAD IS RIGHT THERE, close enough that the raw
        // field on the env line below prints it. ONLY A PLATFORM can be here:
        // `computeRoadDist` and the bare-wall door search are the same BFS over
        // the same passability, run in opposite directions, so for any other
        // site `!served` implies `roadDist > ROAD_REACH` and this branch is
        // unreachable. (I once "corrected" that to say a walled lot reaches it
        // too; a sixth review brute-forced 354,843 asking sites across 4,000
        // random maps - 2,989 platforms here, and nothing else, ever.) The card
        // used to fall through to the horizon line and print "no road within 8
        // tiles in any direction" a line above "road 2", in the same card.
        lines.push(el("div", "warn", `road access: none — a road is ${rep.roadDist} tile${rep.roadDist === 1 ? "" : "s"} away, but nothing can walk to it: the ground between is water, a wall or a building`));
      } else {
        // AND THE HORIZON LINE IS ABOUT WALKING TOO. `nearestRoad` carries the
        // site's own rule, so what it did not find in N tiles is not "no road"
        // - it is no road anything could walk to. The raw field is clamped at
        // ROAD_REACH + 1, so a more distant road that nothing can
        // reach lands HERE rather than in the branch above, and the flat
        // sentence was false for it.
        lines.push(el("div", "warn", `road access: none — no road within ${(rep.nearest ? rep.nearest.d : nearReach() + 1) - 1} tiles that anything could walk to`));
      }
    }
    const env = el("div", "environment");
    // Passenger hall entrances and truck gates may be far from the anchor.
    const roadDist = railSite || station || platform ? rep.siteDist : rep.roadDist;
    const access = utility ? ["Size", `${utility.side}×${utility.side}`]
      : parking ? ["Gate", parking.entry ? "Open" : "Closed"]
      : waste ? ["Gate", gate?.active ? "Open" : "Closed"]
      : drive ? ["Gates", `${Number(drive.entryOpen)+Number(drive.exitOpen)}/2`]
      : pathDoor && !w.footpath[i] ? ["walk", rep.siteDist]
      : ["road", roadDist > KNOBS.ROAD_REACH ? "—" : roadDist];
    for (const [label, value] of [["Land value", rep.lv], ["Pollution", rep.pol], ["Crime", rep.crime], access]) {
      const measure = el("span");
      measure.append(label + " ", el("b", "", value));
      env.append(measure);
    }
    lines.push(env);
    const local = [w.road[i] && !boulevard && `Commuter traffic ${rep.traffic}`, rep.dread && `Dread ${rep.dread}`, rep.fireCov && "Fire cover", rep.policeCov && `Police cover −${rep.policeCov}`].filter(Boolean);
    if (local.length) lines.push(el("div", "dim", local.join(" · ")));
    if (w.use[i] && (rep.zone !== ZONE.NONE || w.road[i] !== ROAD.NONE || w.footpath[i] || w.rail[i])) {
      const code = w.use[i];
      const open = SPECIES.filter((s) => admits(code, s.id)).map((s) => s.id);
      lines.push(el("div", "warn", `use: ${useName(code)} — admits ${open.join(", ")}; every animal matching any checked box may live, work and walk here, and the rest are stopped under police cover`));
    }
    if (platform) {
      if (!rep.served) lines.push(el("div","warn","Until there is a walking route, nobody can board."));
      else lines.push(el("div","dim",`From either end, riders walk one more tile to board. A train travels at ${rideFactor()}× walking speed.`));
    } else if (!railSite && w.rail[railTile] === 2) {
      // A platform is served like a lot: riders reach it from ANY of its doors,
      // and the forecourt between costs them a walk a tile (SPEC 6c, 7.9).
      //
      // THE FORECOURT IS ONE TILE SHORTER THAN THE DISTANCE. At d = 1 the door
      // is next door and nothing is crossed; at d = 3 two tiles are. That is
      // the chain `computeStationDoors` lays into the path and the tile count
      // the suite reports, and the card used to print the distance instead -
      // an off-by-one in the reader's favour that nothing pinned.
      const court = rep.siteDist - 1;
      // And when it is NOT served, this line says the CONSEQUENCE only: the
      // access line above has already given the distance and the direction,
      // Avoid repeating the same access warning.
      lines.push(el("div", rep.served ? "dim" : "warn", rep.served
        ? `For a connected trip, riders board from ${rep.doors.length === 1 ? (pathDoor ? "the footpath at" : "the road at") : `${rep.doors.length} sides,`} ${rep.doors.slice(0, 4).map((t) => `(${t % w.w},${(t / w.w) | 0})`).join(" ")}${court > 0 ? `, crossing ${court} tile${court === 1 ? "" : "s"} of forecourt on foot` : ""}. Only the walk to and from the train counts. Hall carts ride for free. Rail leaves property distances unchanged.`
        : "Without a link to a road or footpath, this is a station nobody can board."));
    } else if (!railSite && w.rail[i] && !w.road[i]) lines.push(el("div", "dim", "Only the walk to and from a train counts toward a commute. Hall carts ride free. Rail leaves property distances unchanged."));
    if (w.cam[i]) lines.push(el("div", "dim", `a camera: it watches this street for ${KNOBS.CAM_REACH} blocks and the lots the street serves. It solves crimes — it does not prevent them, and it needs a police station to do anything at all`));
    if (w.camCov[i]) lines.push(el("div", "dim", `watched: ${w.camCov[i]}/${KNOBS.CAM_EFFECT}${w.policeCov[i] ? ` · police cover ${w.policeCov[i]}/${KNOBS.POLICE_EFFECT}` : " · no police cover, so the pictures go nowhere"}`));
    if (w.wall[i]) lines.push(el("div", "dim", w.road[i] !== ROAD.NONE ? "a tunnel: the road runs through the wall; smells, dread and cover pass along it and nowhere else" : "a wall: smells, dread, cover and land-value halos go round it, and a killer's reach stops at it; a road through it is a tunnel"));
    if (rep.dread) lines.push(el("div", "dim", `dread ${rep.dread}: herbivores −${Math.min(KNOBS.DREAD_MOOD_CAP, Math.round(KNOBS.DREAD_MOOD_HERB * rep.dread))} mood and −${Math.round(KNOBS.DREAD_HOME_HERB * rep.dread)} on the home score; LV −${Math.round(KNOBS.LV_DREAD * rep.dread)}; carnivores do not mind`));
    for (const f of w.events.files) {
      if (f.tile !== i || f.until <= w.tick) continue;
      const culprit = w.byId ? w.byId.get(f.culpritId) : null;
      lines.push(el("div", f.closed ? "dim" : "warn", `a ${f.cause} here, ${w.tick - f.opened} month${w.tick - f.opened === 1 ? "" : "s"} ago — crime +${f.crime} within ${f.radius} for ${f.until - w.tick} more${f.closed ? "" : `; the file is open${culprit ? ` on ${culprit.name} ${culprit.surname} (${culprit.species})` : ""}`}`));
    }
    if (rep.households.length) {
      for (const h of rep.households) lines.push(householdPeople(h, w));
      const jobless = rep.households.flatMap((h) => h.members).filter((c) => isWorker(w, c) && c.job < 0);
      if (jobless.length) lines.push(el("div", "warn", `${jobless.length} looking for work: ${jobless.slice(0, 4).map((c) => c.name).join(", ")}${jobless.length > 4 ? "…" : ""}`));
    }
    if (rep.workers.length) {
      const names = rep.workers.slice(0, 5).map((c) => `${c.name} ${c.surname} (${c.species}${c.fixed ? ", fixed" : ""})`).join(", ");
      lines.push(el("div", "", `workers: ${names}${rep.workers.length > 5 ? ` +${rep.workers.length - 5}` : ""}`));
    }
    if (rep.zone !== ZONE.NONE || rep.civic === CIVIC.MARKET) {
      const s = rep.score;
      const why = whyNot(w, rep);
      const wn = el("div", "why");
      wn.append(el("b", "", "WHY NOT: "), why);
      if (!s.grow && s.reason !== REASON.STABLE && s.reason !== REASON.GROWING) wn.classList.add("warn");
      if (rep.civic !== CIVIC.MARKET || why !== "—")
        lines.splice(lines[1]?.classList?.contains("aid") ? 2 : 1, 0, wn);
    }
    const plaque = w.events.centenaries.find((c) => c.tile === i);
    if (plaque) lines.push(el("div", "dim", `plaque: ${plaque.name}, one hundred years. LV +${plaque.bonus} within ${plaque.radius}.`));
    if (w.burning[i]) lines.push(el("div", "warn", "ON FIRE — bulldoze a firebreak."));
    if (w.rubble[i]) lines.push(el("div", "warn", `rubble — the site clears itself in ${w.rubble[i]} month${w.rubble[i] === 1 ? "" : "s"} and rebuilds on its own; the zoning is kept. Bulldoze (§2) if you cannot wait.`));
    if (w.flooded[i]) lines.push(el("div", "warn", `flooded, ${w.flooded[i]} more month${w.flooded[i] === 1 ? "" : "s"}.`));
    // THE STREET TRADE (sim/street.js): a seller's pitch this month, and the smell it leaves — which frightens herbivores
    // and which land value never reads.
    { const seller = w.street?.sellers.find((s) => s.pitch === i); const sc = seller && w.byId?.get(seller.id);
      if (sc) lines.push(el("div", "warn", `a street seller: ${sc.name} ${sc.surname} (${sc.species}) — meat off the kerb; no market reaches these streets`)); }
    if (w.streetDread?.[i]) lines.push(el("div", "dim", `the street trade's smell ${w.streetDread[i]} — herbivores fear it; land value does not see it`));
    return lines;
  }

  /** The WHY NOT line, from the reason code the rule returned. */
  function whyNot(w, rep) {
    const s = rep.score;
    const n = neutralOf(w);
    const z = rep.civic === CIVIC.MARKET ? "M" : ZONE_NAME[rep.zone];
    switch (s.reason) {
      case REASON.GROWING: case REASON.STABLE: case REASON.MERGING: return "—";
      case REASON.PART: return `part of the block at (${rep.tx},${rep.ty})`;
      case REASON.NO_ROAD: return `no ${allowsFootAccess(w, rep.ty*w.w + rep.tx) ? "road or footpath" : "road"} within ${KNOBS.ROAD_REACH} tiles`;
      case REASON.SMOG: return `smog ${rep.pol} > ${KNOBS.SMOG_REFUSE}`;
      case REASON.NO_DEMAND: case REASON.EMPTY: case REASON.MARKET_SITE: {
        const v = s.parts.valve;
        const rate = w.rates[z] ?? w.rates.C; // a meat hall rides the C rate
        return `demand ${f2(v)}${rate > n ? ` (${z} ${rate}% vs neutral ${n.toFixed(1)}%)` : s.parts.local < 0 ? ` (local ${f2(s.parts.local)})` : ""}`;
      }
      case REASON.LV_CAP: return `LV ${rep.lv} < ${rep.tier === 1 ? KNOBS.LV_TIER[0] : KNOBS.LV_TIER[1]} — parks and trees raise it`;
      case REASON.DENSITY_CAP: return "density brush: Low";
      case REASON.LIGHT_MARKET: return "Light shops stop at stage 4. The 9×9 Grand meat market can reach stage 6.";
      case REASON.PROHIBITED: return "the meat trade is prohibited — Governance";
      case REASON.MARKET_FULL: return `the town would not keep another stage: ${rep.jobs} meat jobs here, and the meat valve is ${f2(s.parts.valve)}`;
      case REASON.WAITING_FILL: return `waiting to fill up (${Math.round(s.fill * 100)}% of ${rep.capacity})`;
      case REASON.CAPPED: return "capacity reached — build a park or a Large Park, or mix the species";
      case REASON.DECAYING: return `score ${f2(s.score)} < −0.15 — decaying`;
      default: return s.reason;
    }
  }

  const parkTask = { going:"walking to the park", entering:"finding a spot in the park",
    resting:"relaxing in the park", leaving:"leaving the park", returning:"walking home from the park" };

  function doingOf(wk) {
    if (wk?.kind === "park") return parkTask[visitStage(wk.visit,world().tick)];
    if (!wk) return "between walks";
    return wk.riding ? "on the train"
      : wk.kind === "predation" ? (wk.carry ? `${wk.leg < wk.legs.length - 1 ? "taking" : "walking home from the hall with"} a heavy sack — ${wk.preyName} did not come home` : `calling on ${wk.preyName}`)
        : { commuter: "commuting", stroller: "out for a stroll", arrival: "just arrived — walking home", meeting: "meeting a new friend", cart: wk.leg ? "bringing the hall cart home" : "taking the hall cart to a door", penned: "standing in the market pen", seller: "selling meat off the kerb — no market reaches these streets", departure: "leaving town for the edge road" }[wk.kind] || wk.kind;
  }

  function pauseActivity(wk) {
    if (!wk || wk.done) return "";
    if (!wk.reading) return wk.trainWait ? "Waiting for the train" : "";
    const action = wk.reading.resting ? "Resting" : "Reading the paper";
    return action + (wk.trainWait ? " while waiting for the train" : " on a bench");
  }

  // Use the same face and wardrobe as the street even between walks. The
  // inspection card owns just its canvas. The sprite cache lives in the art.
  function residentPortrait(w, c, years) {
    const frame = el("div", "resident-photo");
    frame.setAttribute("role", "img");
    frame.setAttribute("aria-label", `Portrait of ${c.name} ${c.surname}, ${c.species}`);
    const canvas = el("canvas", "portrait");
    const sprite = residentSprite(w, {
      citizen: c.id, id: c.id, species: c.species, look: app.art.look(c.id),
      age: years, facing: "se", frame: 0, hat: !!c.centenary,
    }, 4, "still");
    paintSprite(canvas, sprite);
    frame.append(canvas);
    return frame;
  }

  // The archive remembers the resident's identity, but no longer has
  // their household's wardrobe. Keep the original face stamp for records.
  function archivePortrait(record) {
    const { id, species, age } = record;
    const canvas = el("canvas", "portrait");
    paintPortrait(canvas, app.art.portrait(species, { age, ...app.art.look(id), expression: "low" }), 2);
    canvas.setAttribute?.("aria-label", `${species} portrait`);
    return canvas;
  }

  function memoryMeter(label, symbol, caption, value, full, hint, resting = false) {
    const box = el("div", symbol === "tree" ? "tree-meter" : "tree-meter park-meter");
    const text = el("div", "tree-caption");
    text.append(icon(symbol), el("b", "", label), el("span", "", caption));
    const meter = el("div", "tree-track");
    meter.setAttribute("role", "meter");
    meter.setAttribute("aria-label", label);
    meter.setAttribute("aria-valuemin", "0");
    meter.setAttribute("aria-valuemax", full);
    meter.setAttribute("aria-valuenow", value);
    meter.setAttribute("aria-valuetext", caption);
    for (let m = 0; m < full; m++) meter.append(el("span", m < value ? (resting ? "resting" : "filled") : ""));
    box.title = hint;
    box.append(text, meter);
    return box;
  }

  function treeMeter(months, justSeen) {
    const full = KNOBS.TREE_MONTHS, age = full - months;
    const when = justSeen ? "Just now" : age === 0 ? "This month" : plural(age,"month") + " ago";
    return memoryMeter("Scenic walk", "tree", months ? `${when} · +${treeMood(months)} mood` : "No recent sighting",
      months, full, `Walking past a tree, bench, flower bed or fountain refills all ${full} segments. One fades each month. Mood updates at month's end.`);
  }

  function parkMeter(w,c) {
    const v = activeVisit(w,c), stage = v && visitStage(v,w.tick);
    const months = c.parkMonths || 0, full = KNOBS.PARK_MONTHS;
    const hint = `Rest inside a park for ${KNOBS.PARK_STAY} months to gain +${KNOBS.PARK_MOOD} mood. The memory fades over ${full} months.`;
    if (stage === "resting") {
      const done = w.tick-v.arrive-1;
      return memoryMeter("Park visit","bench",`Resting · month ${done+1} of ${KNOBS.PARK_STAY}`,done,KNOBS.PARK_STAY,hint,true);
    }
    const when = months === full ? "Just visited" : plural(full-months,"month") + " ago";
    const caption = months ? `${when} · +${parkMood(months)} mood`
      : stage === "going" ? "On the way" : stage === "entering" ? "Arriving"
      : stage === "returning" ? "Heading home" : !parkRoutes(w,c.home).length ? "No walking route" : "No recent visit";
    return memoryMeter("Park visit","bench",caption,months,full,hint);
  }

  function cardForCitizen(id, wk, pinned, target, justSeen, traffic) {
    const w = world();
    const lines = [];
    const c = w.byId?.get(id);
    const kept = c ? null : legacyOf(w, id);
    const risk = isRiskTaker(w,id);
    const credit = greatWorkCredit(w,id,el,inspectGreatWork);
    const head = el("div", "head");
    head.classList.add("personhead");
    if (c) {
      const y = ageYears(w, c);
      const sp = SPECIES_BY_ID[c.species];
      const stage = y >= sp.retire ? " · Retired" : y < KNOBS.ADULT_AGE ? " · Cub" : "";
      head.classList.add("resident");
      const title = el("div", "personname");
      const traits = el("div","resident-traits");
      traits.append(el("span","resident-species",cap(c.species) + stage));
      if (risk) traits.append(riskTag());
      title.append(traits,
        el("b", "", `${c.name} ${c.surname}`),
        el("div", "resident-facts", `Age ${y} · Mood ${Math.round(c.mood)}/100`));
      if (app.starIds) title.append(personActions(id));
      head.append(residentPortrait(w, c, y), title);
      lines.push(head);
      const pause = pauseActivity(wk);
      if (pause) lines.push(el("div","doing",pause));
      if (traffic) lines.push(trafficPanel(w,traffic,traffic.stop.driverId === id ? "driver" : "other",pinned));
      if (c.tickets) lines.push(el("div","dim","Lifetime traffic tickets · " + c.tickets.toLocaleString()));
      if (w.patients?.has(id)) {
        const call = aidReport(w).calls.find(c => c.id === id);
        if (call) lines.push(incidentPanel(w, call, null, pinned));
      }
      const thought = greatWorkThought(w,c);
      if (credit) {
        if (thought) credit.append(el("div","doing",`“${thought}.”`));
        lines.push(credit);
      }
      lines.push(treeMeter(justSeen ? KNOBS.TREE_MONTHS : c.treeMonths || 0, justSeen));
      lines.push(parkMeter(w,c));
      const need = needOf(w, c);
      const want = el("div", "want");
      const quote = el("div", "resident-quote");
      quote.append(el("span", "", `“${needLine(w, c, need)}”`), el("b", "", need.code));
      want.append(quote, el("div", "dim", cap(need.act)));
      lines.push(want);
      const homeS = c.home >= 0 ? `(${c.home % w.w},${(c.home / w.w) | 0})` : "none";
      const jobS = c.job >= 0 ? `(${c.job % w.w},${(c.job / w.w) | 0})` : isWorker(w, c) ? `none${c.jobless ? ` — ${c.jobless} months looking` : ""}` : "—";
      const hh = w.hhById?.get(c.household);
      if (hh) {
        const household = [`${hh.surname} household`];
        if (hh.companions) household.push("companions");
        if (c.home >= 0) household.push(CLASS_NAME[w.klass[anchorOf(w, c.home)]]);
        lines.push(el("div", "", household.join(" · ")));
      }
      lines.push(el("div", "", `Home ${homeS} · Job ${jobS}`));
      if (c.job >= 0 && c.path) {
        const mode = c.path.mode === "car" ? "Car" : rides(c.path) ? "Train" : "On foot";
        lines.push(el("div", "dim", `Commute · ${mode} · ${plural(commuteTime(c.path), "walking step")}`));
      }
      const status = [];
      const camp = w.campers.find(cp => cp.householdId === c.household);
      if (camp) status.push("camping at (" + camp.tile % w.w + "," + Math.floor(camp.tile / w.w) + ") — waiting for housing and economic recovery");
      if (c.pen) status.push(`in the market pen until ${dateOf(w, c.held).label}`);
      else if ((c.held || 0) > w.tick) status.push(`${w.civic[c.heldAt] === CIVIC.ZOO ? "in the Zoo prison" : c.heldAt >= 0 ? "at the Pacification Centre" : "in legacy cells"} until ${dateOf(w, c.held).label}`);
      if (c.fixed) status.push(`fixed${c.wrongful ? " — the wrong animal" : ""}${c.exonerated ? ", exonerated" : ""}`);
      if (c.record) status.push(`record ${c.record}`);
      if (c.burgled) status.push("burgled");
      if (status.length) lines.push(el("div", "warn", cap(status.join(" · "))));
      const visit = activeVisit(w,c);
      const place = visit ? null : target?.state === "home" ? "at home" : target?.line;
      const task = visit ? parkTask[visitStage(visit,w.tick)] : wk && doingOf(wk);
      const activity = pause ? [] : [cap(place || task || "between walks")];
      if (!pause && place && task && task !== place) activity.push(task);
      if (c.centenary) activity.push("wears the centenary hat");
      if (activity.length) lines.push(el("div", "doing", activity.join(" · ")));
      lines.push(el("div", "", cap(describeTemper(temperOf(c)))));
      if (risk && pinned) lines.push(el("div","risk-note",riskNote));
      if (!credit && thought) lines.push(el("div","doing",`“${thought}.”`));
      const x = exposure(w, c);
      if (x.e) lines.push(el("div", "warn", `trespass: ${x.e} forbidden tile${x.e === 1 ? "" : "s"} on the commute — ${x.p ? `${Math.round(x.p * 100)}% a month under this cover` : "no police cover, no stop"}`));
      const friends = c.friends.map((f) => w.byId.get(f)).filter(Boolean);
      const friendLine = el("div", "friends");
      friendLine.append(el("span", "dim", friends.length ? "friends: " : "no friends yet"));
      friends.forEach((f, k) => { if (k) friendLine.append(document.createTextNode(" · ")); friendLine.append(personLink(f)); });
      lines.push(friendLine);
      const biography = lifeLines(w, c);
      if (biography.length) {
        const life = el("div", "life");
        life.append(el("b", "", "life"));
        const earlier = biography.slice(0, -4), recent = biography.slice(-4);
        if (earlier.length) {
          const details = el("details", "");
          details.append(el("summary", "dim", `${earlier.length} earlier`));
          for (const text of earlier) details.append(el("div", "dim", text));
          life.append(details);
        }
        for (const text of recent) life.append(el("div", "dim", text));
        lines.push(life);
      }
    } else if (kept) {
      const title = el("div", "personname");
      if (risk) title.append(riskTag());
      title.append(el("b", "", kept.name), el("span", "dim", `  ${kept.species}, ${kept.age} · permanent civic record`));
      head.append(archivePortrait(kept), title);
      lines.push(head);
      if (traffic) lines.push(trafficPanel(w,traffic,traffic.stop.driverId === id ? "driver" : "other",pinned));
      if (app.starIds) lines.push(personActions(id, false));
      lines.push(el("div", "epitaph", target?.line || "This citizen has left the living city."));
      if (risk && pinned) lines.push(el("div","risk-note",riskNote));
      if (credit) lines.push(credit);
      const bornYear = 2000 + Math.floor(kept.born / 12), endYear = 2000 + Math.floor(kept.end / 12);
      lines.push(el("div", "dim", `born ${bornYear} · record ended ${endYear} · origin ${kept.origin >= 0 ? `(${kept.origin % w.w},${(kept.origin / w.w) | 0})` : "unknown"} · last home ${kept.home >= 0 ? `(${kept.home % w.w},${(kept.home / w.w) | 0})` : "unknown"} · household ${kept.household}`));
      const distinctions = [[kept.native, "native"], [kept.fixed, "fixed"], [kept.centenary, "centenarian"], [kept.recorded, "recorded offence"], [kept.wrongful, "wrongfully arrested"], [kept.exonerated, "exonerated"]].filter(([yes]) => yes).map(([, text]) => text);
      if (distinctions.length) lines.push(el("div", "dim", `distinctions: ${distinctions.join(" · ")}`));
    }
    return lines;
  }

  function personActions(id,living=true) {
    const row=el("div","btnrow"),star=el("button","",app.starIds().includes(id)?"★ Starred":"☆ Star");
    star.setAttribute("aria-pressed",String(app.starIds().includes(id)));
    star.addEventListener("click",()=>{app.toggleStar(id);updateHover(app.input.hoverInfo());});row.append(star);
    if(living){
      const following=app.following===id,button=el("button","",following?"Stop following":"Follow");
      button.addEventListener("click",()=>{if(following)app.stopFollowing();else app.followCitizen(id);updateHover(app.input.hoverInfo());});row.append(button);
    }
    return row;
  }

  function cardForWalker(wk) {
    const head = el("div", "head");
    head.append(el("b", "", wk.name || cap(wk.species)), el("span", "dim", `  ${wk.species}`));
    const doing = { departure: "leaving town for the edge road", camper: "camping — waiting for a home", scout: "a scout: this species would come if the town suited it" }[wk.kind] || wk.kind;
    return [head, el("div", "dim", doing)];
  }

  function updateHover(info) {
    if (dispatch) updateAidClock(dispatch);
    for (const panel of incidentClocks) updateAidClock(panel);
    const key = !info ? "" : info.citizen != null ? `c${info.citizen}` : info.walker ? `w${info.walker.id}` : `t${info.tile}`;
    const w = world();
    const goods = goodsScope(w, info?.tile, null, info?.pinned);
    const feature = stationAt(w, info?.tile) || greeneryAt(w, info?.tile) ||
      (w.civic[info?.tile] === CIVIC.WELL && w.utilities?.sites.get(info.tile)?.active ? "well" : null) ||
      (goods?.roads || goods?.rail || goods?.runs.length ? goods.kind : null);
    const station = STATIONS[feature] ? responseScope(w, info.tile) : null;
    const run = station?.run;
    if (feature !== inspectedScope || station !== inspectedStation || goods !== inspectedGoods) {
      inspectedScope = feature;
      inspectedStation = station;
      inspectedGoods = goods;
      lastHoverKey = "";
      if (brush === "inspect") {
        updateLayer();
        refreshBanner(w);
      }
    }
    // A delivery can depart or park between ticks, including on a pinned road.
    const tile = info?.tile;
    const crossing = tile != null && (w.rail[tile] || info.pinned) && w.road[tile]
      ? crossingInfo(w, tile, (app.acc || 0) * app.speed / KNOBS.MONTH_SECONDS) : null;
    if (crossing && info.pinned)
      crossing.closure=roadClosureAt(w,tile,(app.acc || 0)*(app.speed || 1)/KNOBS.MONTH_SECONDS);
    const site = tile == null ? -1 : w.civic[tile] ? civicAnchorOf(w,tile) : anchorOf(w,tile);
    // A car can turn in or leave between ticks. Sample only the inspected
    // lot, and rebuild the card only if the counts or entrance have changed.
    const spot = site >= 0 && w.civic[site] === CIVIC.PARKING_SPOT;
    const strip = site >= 0 && isParkingStrip(w.civic[site]);
    const publicOnly = site>=0 && (w.civic[site]===CIVIC.PARKING_STRIP || w.civic[site]===CIVIC.PUBLIC_PARKING);
    const hasParking = spot || strip || publicOnly || (site>=0 && w.civic[site]===CIVIC.PARKING);
    const cachedEntry = hasParking && !strip ? app.renderer?.parkingEntry?.(site) : undefined;
    const parking = hasParking
      ? {spot,strip,publicOnly,entry:strip ? parkingStrip(w,site,w.civicSize[site])
          : cachedEntry===undefined ? parkingGate(w,site,spot ? 1 : 3) : cachedEntry,
        parked:0,arriving:0,home:-1,reserved:0,highDensity:0,away:0,visitors:0,
        ...app.renderer?.parkingAt?.(site)} : null;
    const homeParking = site>=0 && w.zone[site]===ZONE.R && w.occupants[site]
      ? app.renderer?.parkingSpotFor?.(site) : null;
    const occupancy = parking ? [parking.entry?.gate,parking.entry?.court?.group.lots,
      parking.entry?.court?.group.gateKey,parking.parked,parking.arriving,parking.home,
      parking.reserved,parking.highDensity,parking.away,parking.visitors,parking.waiting,parking.homes].join("/") : homeParking ?? "";
    const trips = site >= 0 && !parking ? app.renderer?.tripsAt?.(site) : null;
    const routes = trips?.map(t => [t.origin, t.destination, t.purpose, t.route.length, t.driverId].join("/")).join(",");
    // Show the exact crossing in the inspected walk before the next
    // monthly settlement. Reading the inspector never changes the city.
    const person = info?.citizen != null && w.byId.get(info.citizen);
    const justSeen = !!person && passesTree(w, person, (app.acc || 0) * app.speed);
    // A bench can change occupants or activities within a month. Page
    // turns leave the card in place so the resident link keeps focus.
    const sitter = info?.pinned && tile!=null && w.decoration[tile]===DECORATION.BENCH
      ? app.walkers?.list().find(wk=>wk.reading?.i===tile && !wk.done && w.byId.has(wk.citizen)) : null;
    const traffic = run?.stop ? run : info?.citizen != null ? w.responses?.find(r => r.stop?.driverId === info.citizen ||
      (r.stop?.phase === "crash" && r.stop.impact?.id === info.citizen))
      : info?.pinned && tile != null && w.road[tile] ? stopAt(w,tile,(app.acc || 0) * (app.speed || 1) / KNOBS.MONTH_SECONDS) : null;
    const stop = traffic?.stop;
    const dispatchKey = stop ? [traffic.station,traffic.target,stop.tile,stop.driverId,stop.reason,stop.phase,stop.fled,
      stop.impact?.kind,stop.impact?.id].join("/")
      : run ? `${run.phase}/${run.target}/${responseETA(run)}/${!!run.patrol}/${!!run.traffic}` : "";
    const walk = pauseActivity(info?.walker) || info?.target?.line || info?.walker?.kind || "";
    const stamp = `${key}|${w.tick}|${w.cash}|${info && info.pinned ? 1 : 0}|${routes}|${justSeen}|${dispatchKey}|${crossing?.gate}|${crossing?.closure}|${occupancy}|${walk}|${sitter?.citizen}|${!!sitter?.reading.resting}`;
    if (stamp === lastHoverKey) return;
    lastHoverKey = stamp;
    const pinned = !!info?.pinned;
    const samePin = pinned && dom.card.dataset.pin === key;
    if (pinned && !samePin) drawers?.reports();
    const scroll = samePin ? dom.card.scrollTop : 0;
    if (samePin && document.activeElement?.tagName === "INPUT" && dom.card.contains(document.activeElement)) return;
    // Keep focus on the pinned action through monthly updates.
    const actionSelector = document.activeElement?.classList?.contains("aid-jump") ? ".aid-jump"
      : document.activeElement?.classList?.contains("parking-jump") ? ".parking-jump"
      : document.activeElement?.classList?.contains("stop-jump") ? ".stop-jump"
      : document.activeElement?.classList?.contains("work-return") ? ".work-return"
      : document.activeElement?.classList?.contains("rail-manage") ? ".rail-manage"
      : document.activeElement?.parentElement?.classList?.contains("market-pen") ? "summary"
      : info?.citizen != null ? ".btnrow button" : ".rail-panel button";
    const activeAction = samePin
      ? Array.from(dom.card.querySelectorAll(actionSelector)).indexOf(document.activeElement) : -1;
    const focusedPerson = samePin && document.activeElement?.dataset?.trafficId;
    const expanded = samePin && $("details", dom.card)?.open;
    dom.card.dataset.pin = pinned ? key : "";
    const monument = tile != null && w.greatWork && civicAnchorOf(w,tile)===w.greatWork.site;
    const inspection = $("#inspection");
    if (inspection) {
      inspection.classList.toggle("pinned", pinned);
      inspection.classList.toggle("monument",!!monument);
      $("h3", inspection).textContent = pinned ? "Pinned" : "Inspector";
      $("#clearPin").hidden = !pinned;
    }
    incidentClocks = [];
    if (monument) {
      if (!project?.valid()) project = greatWorkPanel(app,el,personLink,()=>{
        lastHoverKey="";
        updateHover(app.input.hoverInfo());
      });
      project.refresh(pinned);
      const site = $(".work-site",project.root);
      $(".utility-state",site)?.remove();
      const service = utilityState(w,tile);
      if (service) site.append(service);
      if (dom.card.firstElementChild !== project.root) dom.card.replaceChildren(project.root);
      dom.card.scrollTop=scroll;
      return;
    }
    if (!w.greatWork) project=null;
    dom.card.innerHTML = "";
    if (!info) {
      dom.card.append(el("div", "dim", "Hover for details. Use Inspect (I) to pin a lot or citizen."));
      return;
    }
    const lines = info.citizen != null ? cardForCitizen(info.citizen, info.walker, info.pinned, info.target, justSeen, traffic)
      : info.walker ? cardForWalker(info.walker) : cardForTile(info.tile, info.pinned, trips, station, crossing, traffic, parking, homeParking, sitter);
    for (const l of lines) dom.card.append(l);
    if (expanded && $("details", dom.card)) $("details", dom.card).open = true;
    if (activeAction >= 0) dom.card.querySelectorAll(actionSelector)[activeAction]?.focus({ preventScroll: true });
    if (focusedPerson) for (const link of dom.card.querySelectorAll(".traffic-person"))
      if (link.dataset.trafficId === focusedPerson) link.focus({ preventScroll: true });
    dom.card.scrollTop = scroll;
  }

  // ---- tabs ---------------------------------------------------------------------------------------------------
  function buildTabs() {
    dom.tabs.innerHTML = "";
    for (const [id, label] of [["overview", "Overview"], ["budget", "Budget"], ["census", "Census"], ["governance", "Governance"], ["news", "News"], ["rules", "Rules"]]) {
      const b = el("button", "tab", label);
      b.dataset.tab = id;
      b.setAttribute("aria-controls", id === "overview" ? "overview" : "tabBody");
      b.addEventListener("click", () => chooseTab(id));
      dom.tabs.append(b);
    }
  }

  function chooseTab(id) {
    drawers?.reports();
    tab = id;
    newsJump = true;
    renderTab();
  }

  function renderTab() {
    for (const b of dom.tabs.children) {
      b.classList.toggle("on", b.dataset.tab === tab);
      b.setAttribute("aria-pressed", String(b.dataset.tab === tab));
    }
    const body = dom.tabBody;
    body.hidden = tab === "overview";
    if (overview) overview.hidden = !body.hidden;
    if (body.hidden) { body.dataset.tab = tab; return; }
    const same = body.dataset.tab === tab;
    const scroll = same ? body.scrollTop : 0;
    const active = document.activeElement;
    const focused = same && active && body.contains(active);
    if (focused && (active.tagName === "SELECT" || active.tagName === "INPUT")) return;
    const controls = "button,summary,select,input";
    const focusIndex = focused ? [...body.querySelectorAll(controls)].indexOf(active) : -1;
    const opened = same ? [...body.querySelectorAll("details")].map(d => d.open) : [];
    body.dataset.tab = tab;
    // The feed runs oldest-first, so "follow the news" means the BOTTOM. Read
    // the scroll before the wipe: a player who scrolled up to read an old
    // month must not be yanked back down by the next tick.
    if (tab === "news" && !newsJump) newsStick = body.scrollTop + body.clientHeight >= body.scrollHeight - 24;
    body.innerHTML = "";
    const w = world();
    if (tab === "rules") renderRules(body, w);
    else if (tab === "budget") renderBudget(body, w);
    else if (tab === "census") renderCensus(body, w);
    else if (tab === "governance") renderGovernance(body, w);
    else renderNews(body, w);
    if (opened.length) [...body.querySelectorAll("details")].forEach((d, i) => { d.open = !!opened[i]; });
    if (focusIndex !== -1) body.querySelectorAll(controls)[focusIndex]?.focus({ preventScroll: true });
    body.scrollTop = tab === "news" && (newsJump || newsStick) ? body.scrollHeight : scroll;
    newsJump = false;
  }

  function renderGovernance(body,w){
    const running=governorOperational(w),costs=governanceCosts(w),out=governanceOutcomes(w);
    body.append(el('h2','','Governance'));
    if (!running) body.append(el("p", "warn", governanceUnlocked(w)
      ? "Restore the Governor’s Mansion and its road access to change policy. Existing laws and programmes remain in force."
      : `To change policy, build the Governor’s Mansion ${BUILD_EDGE}. Find it in Culture from Chapter 2. The 3×3 estate costs §3,000 plus §360 a year.`));
    const report = el("details", "governance-outcomes guide");
    report.append(el("summary", "", "Life under these laws"));
    const table=el('table','ledger');table.setAttribute('aria-label','Governance outcomes');
    const row=(label,value)=>{const tr=el('tr');tr.append(el('td','',label),el('td','num',String(value)));table.append(tr);};
    row('Residents receiving food aid',out.foodSupport);
    if(w.flags.campaign)row('Residents short of food capacity',out.foodShortfall);
    row('Wrongful convictions',out.wrongful);
    row('Residents pacified',out.pacified);
    row('Residents sold by sentence',out.sold);
    row('Cross-species friendships',out.cross+' / '+out.friendships);
    report.append(table, el("p", "dim", "Convictions and sentences cover the city’s history. Food aid and friendships show the current month."));
    body.append(report);
    const programmes = Object.values(costs).reduce((a,b) => a+b, 0) - costs.estate;
    body.append(el("p", "dim", `Annual costs include ${money(costs.estate)} for the mansion and ${money(programmes)} for programmes. Budget lists inspector costs.`));
    body.append(el("p", "", "Changes affect future decisions. Existing convictions and permanent pacification remain in force."));
    for (const p of POLICIES) {
      const card = el("details", "governance-policy guide");
      const current = p.options.find(([v]) => v === policy(w,p.key));
      const heading = el("summary");
      heading.append(p.name);
      heading.append(el("span", "policy-value", current?.[1]));
      card.append(heading, el("p", "dim", p.description));
      if (p.key==="parkingMeters") {
        card.id = "parkingMetersPolicy";
        const visits = w.meterVisits.at(-1)?.length || 0;
        card.append(el("p","",`Last month · ${meterTally(visits)}`));
      }
      const select=el('select','');select.setAttribute('aria-label',p.name);select.dataset.policy=p.key;
      p.options.forEach(([value,label],i)=>{const option=el('option','',label);option.value=String(i);option.selected=(governanceDraft.has(p.key)?governanceDraft.get(p.key):policy(w,p.key))===value;select.append(option);});
      const button=el('button','','Enact'),hint=el('div','dim');
      const update=()=>{
        const value=p.options[Number(select.value)][0],plan=governancePlan(w,p.key,value);
        button.disabled=!!plan.reason;
        hint.textContent=plan.reason || (plan.cost ? money(plan.cost)+' now.' :
          p.key==='parkingMeters' ? 'No enactment fee. Public parking upkeep stays the same.' : 'No enactment fee. Recurring costs apply while funded.');
      };
      select.disabled=!running||(p.key==='scrubbers'&&policy(w,'scrubbers'));select.addEventListener('change',()=>{governanceDraft.set(p.key,p.options[Number(select.value)][0]);update();});
      button.addEventListener('click',()=>{const value=p.options[Number(select.value)][0];governanceDraft.delete(p.key);app.doOp({kind:'governance',key:p.key,value});});
      update();card.append(select,button,hint);body.append(card);
    }
  }

  function renderRules(body, w) {
    body.append(el("h2", "", "City rules"));
    const guide = el("details", "guide");
    guide.append(el("summary", "", "City services & government"));
    guide.append(el("p", "dim", `Build the Governor’s Mansion ${BUILD_EDGE} to change policies in Governance. The estate needs a 3×3 site and costs §3,000 plus §360 per year. It opens in Chapter 2.`));
    if (w.flags.campaign) {
      const chapter = el("section", "campaign-guide");
      chapter.append(el("b", "", `Chapter ${chapterOf(w) + 1} · ${CHAPTERS[chapterOf(w)].name}`));
      chapter.append(el("p", "", CHAPTERS[chapterOf(w)].story));
      chapter.append(el("p", "", `Open the City Charter in Overview to see all seven chapters. Reach ${GOALS} residents. Meet the listed goals for three consecutive months, then six in the Metropolis. Earned tools stay unlocked. The Great Work’s final stone wins the campaign. Play can continue indefinitely.`));
      chapter.append(el("p", "", "Each chapter offers optional Civic assignments. Choose Show me how for a guided example in your city. Earlier work counts, and you can return to unfinished assignments even after victory."));
      chapter.append(el("p", "", `A 2×2 farm provides 12 jobs. It costs §100 plus tree clearing and §20 a year in upkeep. Place it ${BUILD_EDGE}. At least one tile must be within three tiles of the river. Tall grass marks the floodplain on open ground. Select Farm to highlight the full floodplain. Isolated ponds do not count. Flooded or unserved farms stop producing. Automatic improvements raise capacity from 25 to 50, 100, 150, 200 and finally 400 residents per farm. Food assistance does not count toward charter goals. Food shortages pause births and new arrivals and lower mood.`));
      chapter.append(el("p", "", `Doctors’ offices unlock in Chapter 3. Each 2×2 office costs §600, employs four people and covers ${KNOBS.DOCTOR_RADIUS} tiles from its edge for §180 a year. Hospitals unlock in Chapter 4: 3×3, §4,000, §1,200/year and 16 jobs, covering the nearest half of the map like universities. Both need roads and stop operating when flooded or burning. Homes within doctor coverage receive +2% natural lifespan; hospital coverage gives +3%. Overlapping services do not stack. With no operating medical facilities anywhere, everyone receives −3% natural lifespan, including before medical tools unlock. One operating facility removes that penalty citywide. Effects follow current home coverage and facility operation; they do not accumulate. Selecting either tool shows its coverage.`));
      chapter.append(el("p", "", "Cemetery: 6×6, one per city, §300, §60/year, no workers or road required. Inspect a cemetery to search the permanent citywide archive and open remembered citizens’ records."));
      guide.append(chapter);
    }
    body.append(guide,utilityGuide());
    const risk = el("details", "guide");
    risk.append(el("summary", "", "Risk-takers · Streets & public safety"),
      el("p", "", `Each resident has a ${pct(RISK_SHARE)} chance of being a risk-taker, independent of temperament. Look for the gold tag on resident cards and in the starred list in Census.`),
      el("p", "", riskNote),
      el("p", "", `When choosing an offender from eligible adults, the game gives a risk-taker ${RISK_CRIME_WEIGHT}× their usual weight. It tracks actual offences separately.`),
      el("p", "", "Pin a road to inspect a driver on an active route when a name is available."));
    body.append(risk);
    const patrol = el("details","guide");
    patrol.append(el("summary","","Traffic patrols & pursuits"),
      el("p","","Between calls, each station’s police car patrols busy junctions or high-crime areas."),
      el("p","",`Officers can spot a driver running a red light or driving recklessly up to ${SIGHT} tiles away along a straight, open road. Bends and barriers block their view.`),
      el("p","",`Most drivers pull over and pay ${money(TRAFFIC_FINE)}. Risk-takers may flee if there’s enough open road ahead. A getaway opens an evasion case.`),
      el("p","",`A crash ends the chase and police catch the fleeing driver. The usual pursuit fine is ${money(PURSUIT_FINE)}, charged once even in a car collision. The city pays ${money(CLEARANCE_COST)} to clear a car wreck.`),
      el("p","","A driver who hits a pedestrian faces the same violent charge and sentencing rules as a predator killing, even if the pedestrian survives. There’s no additional ticket. Ambulances and market carts respond under the usual accident rules."),
      el("p","","Pin the station, driver or road at the incident to follow a stop. Traffic tickets appear separately from a resident’s criminal record. Census totals include tickets issued after a pursuit."));
    body.append(patrol);
    const ground = el("details","guide");
    ground.append(el("summary","","Ground · grass, dirt & concrete"),
      el("p","","Click or drag over open land and footpaths. All three brushes are free and have no upkeep. The preview counts only tiles that change. Streets, zones, buildings and water stay untouched."),
      el("p","","In Land & zoning, Grass (F7) restores natural ground and Dirt (F8) paints bare earth. Both keep trees. Use Walking path in Roads & transport for pedestrian access."),
      el("p","","Concrete (F9) keeps existing trees and leaves exposed soil around each trunk. To add a tree, paint open ground with Grass or Dirt, plant the tree, then repaint with Concrete. Use Road for traffic."),
      el("p","","Paint Concrete over an ordinary footpath to make a paved sidewalk. Grass and Dirt restore the dirt path. Beneath elevated rail the slab stays paved."),
      el("p","","You can build over any surface. Bulldozing a building leaves the ground underneath. Use Grass to remove the finish."));
    body.append(ground);
    const greenery = el("details", "guide");
    greenery.append(el("summary", "", "Trees, walks & park benefits"),
      el("p", "", `Pin a resident to see their Scenic walk bar. Walking past a tree or plaza decoration refills it, even on a diagonal. The bonus starts at +${KNOBS.TREE_MOOD} mood and fades over ${KNOBS.TREE_MONTHS} months. Another sighting refreshes it. Train rides do not count.`),
      el("p", "", "Select or inspect a tree, park or plaza decoration to see its reach in teal. Gold outlines the site. Choose Layers off to hide the boundary."),
      el("p", "", "The outline shows where the direct bonus applies. Total land value also depends on other local conditions. While paused, totals may take until next month to update."),
      el("p", "", `Each adjacent tree, water tile or plaza decoration adds +${KNOBS.LV_NATURE} land value, up to +${8 * KNOBS.LV_NATURE}. Trees also remove up to ${-KNOBS.EMIT_TREE} pollution on their own tiles.`),
      el("p", "", `Small parks add +${KNOBS.LV_PARK} within ${KNOBS.LV_PARK_RADIUS} tiles. Large parks add +${KNOBS.LV_LARGE_PARK} within ${KNOBS.LV_LARGE_PARK_RADIUS} tiles of any part of the park. Each size counts once per tile. Land value tops out at 100.`),
      el("p", "", `Place a 2×2 Pond for ${KNOBS.POND_GUESTS} visitors or a 3×3 Deco fountain for ${KNOBS.DECO_FOUNTAIN_GUESTS} on clear land. Both share the large park land bonus. The blue line marks nearby water within ${KNOBS.WATER_NEAR_HOME} tiles. Neither adds utility supply or city capacity. Give visitors a road or walking path to the edge.`),
      el("p", "", "A diagonal counts as one step. Park value and pollution effects go around walls and along tunnels. Small parks reduce emissions by 12 on site, 8 one step away and 4 two steps away."),
      el("p", "", `Visitors can walk up to ${KNOBS.PARK_WALK} steps, including up to three across open ground near the gate. Small parks hold one guest, large parks hold ${KNOBS.LARGE_PARK_GUESTS}. A place is reserved from entry to exit. Inspect a park to see who is there.`),
      el("p", "", `After ${KNOBS.PARK_STAY} months of rest, the visitor gains +${KNOBS.PARK_MOOD} mood. The bonus fades over ${KNOBS.PARK_MONTHS} months. Inspect a resident to see their visit.`),
      el("p", "", `Within ${KNOBS.CLASS_PARK_RADIUS} tiles, either park or water garden meets the modest housing park requirement. Affluent homes need a large park. These checks ignore walls.`));
    body.append(greenery);
    const work = el("details","guide");
    const finish = WORK_STAGES.at(-1), high = WORK_BUDGETS.at(-1);
    work.append(el("summary","","The Great Work (! or Shift+1)"),
      el("p","",`Choose The Great Work in Culture and reserve a 13×13 site ${BUILD_EDGE}. One per city, available from Chapter 6 and in Free Play. The ${money(KNOBS.COST.greatWork)} foundation includes 60 crates.`),
      el("p","",`${w.flags.campaign ? "The Charter offers unemployed residents two-year construction terms before ordinary hiring. Pausing or running out of funds or supplies releases them." : "Residents still looking for work after ordinary hiring can join the crew."} Each paid month adds one worker-month of progress. Each worker costs §1 per month. A crate covers four worker-months. After the starting stock, crates cost §2 when opened.`),
      el("p","",`A full crew with steady supplies can finish in about ${duration(finish.threshold,capacityAt(DEFAULT_BUDGET))} at the ${money(DEFAULT_BUDGET)} monthly limit, or ${duration(finish.threshold,capacityAt(high))} at ${money(high)}. Inspect to change the limit. Pausing releases the crew and protects all progress for §1 a month.`),
      el("p","",`Link a depot or warehouse by road. Producers within ${KNOBS.WALK_GOODS} steps can also send goods on foot. Shops get priority. Pin the site to follow active deliveries.`),
      el("p","",`Each opening adds room for ${KNOBS.LARGE_PARK_GUESTS} visitors. The finished monument grants +${finish.mood} citywide mood and +${finish.cap.toLocaleString()} population capacity. Visit Milestones for opening dates and Dedications for the builders’ stories.`));
    body.append(work);
    const works = el("details", "guide");
    works.append(el("summary", "", "Roads, parking, paths, waste & rail"),
      el("h3", "", "Roads and boulevards (5)"),
      el("p", "", "Lay straight roads side by side for at least 3 tiles. Two roads form a 4-lane boulevard. A third widens it to 6 lanes, three each way. Rail can cross all lanes at right angles. Build either the road or the railway first."),
      el("p", "", `The price strip counts new sections of each width. You pay ${money(KNOBS.COST.road)} per new road tile plus any clearing, or ${money(KNOBS.COST.road - KNOBS.COST.footpath)} to convert a footpath to a road. Upkeep per road tile and walking times stay the same.`),
      el("p", "", "Vehicles travel faster on clear stretches. Cars can pass on the inside while trucks keep to the outside. Inspect any tile for combined commuter traffic and active routes."),
      el("h3", "", "Walking path (% or Shift+5)"),
      el("p", "", `Drag a path for ${money(KNOBS.COST.footpath)} per new tile, plus any tree clearing. Shift keeps it straight. Concrete and the slab under elevated rail give you paved sidewalks. Other ground gives you dirt paths. Both are for pedestrians only and have no upkeep.`),
      el("p", "", `Homes, shops and passenger platforms can use a road or path within ${KNOBS.ROAD_REACH} tiles. Residents can commute up to ${KNOBS.COMMUTE_MAX} walking steps. A shorter trip earns a mood bonus based on the species. Residents can also carry goods and visit parks on foot. Factories, civic services and vehicles need roads. Paths cannot bridge water, tunnel through walls or cross ground rail.`),
      el("h3", "", "Pedestrian plazas"),
      el("p", "", `Choose Plaza (Page Down) in Roads & transport or Parks & parking. Click a tile or drag a rectangle. Each new paved path costs ${money(KNOBS.COST.footpath)}. Clearing a tree adds ${money(KNOBS.COST.bulldozeTree)}. Upgrading dirt paths is free. One undo restores the whole area, including trees.`),
      el("p", "", `A road up to ${KNOBS.ROAD_REACH} tiles from the nearest edge can serve buildings across parking or a plaza. You can also place a building beside a paved sidewalk or parking space before connecting the street. Truck gates need direct road access. Adjoining 3×3 parking lots can share an entrance.`),
      el("p", "", "To keep trees, paint Concrete (F9) or use the slab under elevated rail. Select Walking path, then Ctrl-drag a rectangle (Cmd-drag on Mac). This plaza skips trees, roads, plots and existing paths. A regular Walking path line through a tree clears it for the usual fee."),
      el("p", "", "A paved plaza touching a station extends its entrance to the nearest connected edge. Join paths side to side. Diagonal corners do not connect."),
      el("p", "", `Parks & parking offers a Bench (${money(KNOBS.COST.bench)}), Flower bed (${money(KNOBS.COST.flowers)}) and Fountain (${money(KNOBS.COST.fountain)}). Place one per outdoor paved sidewalk tile. Pedestrians can still walk through. There is no upkeep.`),
      el("p", "", `A fountain also meets the nearby water preference of beavers and pigs within ${KNOBS.WATER_NEAR_HOME} tiles. The blue outline marks this area. Homes still need water service from a well or pump.`),
      el("p", "", "On longer walks, residents may stop at a bench to rest or read the paper. Place benches within three connected sidewalk steps of a station entrance for waiting passengers. Pin an occupied bench to see who’s sitting there."),
      el("p", "", `Walking on or beside a decoration refreshes the same +${KNOBS.TREE_MOOD} mood bonus as trees. It fades over ${KNOBS.TREE_MONTHS} months. Each decoration adds +${KNOBS.LV_NATURE} land value to adjacent tiles.`),
      el("p", "", `Bulldoze once (${money(KNOBS.COST.bulldoze)}) to remove the decoration and keep the sidewalk. You can then repaint the tile or convert it to a road.`),
      el("h3", "", `Resident spot (${TOOL_BY_ID.parkingSpot.key}), strip (Page Up) & lot (${TOOL_BY_ID.parking.key})`),
      el("p", "", `Find parking in Chapter 3 under Parks & parking. Cars appear immediately and go to the nearest occupied homes within ${KNOBS.PARKING_WALK} connected road steps. Each address gets at most one car. Affluence breaks ties. If still tied, spots favour low density and strips and lots favour high density. Cars without a home wait in their bays.`),
      el("p", "", `A 1×1 spot costs ${money(KNOBS.COST.parkingSpot)} and comes with one car and no upkeep. Place it beside a paved road clear of walls, bridges and rail crossings. A 1×3 resident strip comes with ${KNOBS.PARKING_STRIP_SPACES} cars for ${money(KNOBS.COST.residentStrip)} plus ${money(KNOBS.UPKEEP_PARKING_STRIP)} a year. Place its long side along a paved road.`),
      el("p", "", `A 3×3 resident lot comes with ${KNOBS.PARKING_SPACES} cars for ${money(KNOBS.COST.parking)} plus ${money(KNOBS.UPKEEP_PARKING)} a year. Drivers keep their bays while away. Visitors can use unassigned bays.`),
      el("p", "", `Touch any part of an edge to a paved street. Each separate stretch of road gets an entrance. Join resident or public lots along shared edges to let drivers use all the entrances. Linked lots each hold ${KNOBS.PARKING_LINKED_SPACES} cars in two rows of five. The yellow divider marks a two-way driveway. Diagonal corners alone do not connect. Walking distance starts at the street entrance. If every route to a road closes, the lots reopen when you restore access.`),
      el("h3", "", `Public strip (${TOOL_BY_ID.parkingStrip.key}) & public lot (${TOOL_BY_ID.publicParking.key})`),
      el("p", "", `A 1×3 strip turns to follow three clear paved road tiles. It has ${KNOBS.PARKING_STRIP_SPACES} visitor bays for ${money(KNOBS.COST.parkingStrip)} plus ${money(KNOBS.UPKEEP_PARKING_STRIP)} a year. A 3×3 public lot offers ${KNOBS.PARKING_SPACES} visitor bays for ${money(KNOBS.COST.publicParking)} plus ${money(KNOBS.UPKEEP_PARKING)} a year.`),
      el("p", "", `Homes cannot reserve public bays. A car trip needs reachable parking at both ends. Residents walk to the car and from a visitor bay within ${KNOBS.PARKING_WALK} connected road steps of their destination. A kerb does not count as a space. Freight vehicles skip parking.`),
      el("p", "", `Parking starts free. Under Governance, enact Parking meters to collect ${money(KNOBS.PARKING_FEE)} per visit at public lots and strips. Pin either to see its receipts for the past 12 months or open Budget for the city total.`),
      el("h3", "", "Crossing safety"),
      el("p", "", "At marked crossings, a green light tells pedestrians when to cross. Pedestrians can still cross against the light or midblock. Heavy traffic, erratic drivers and active tracks put walkers at risk. Lay footpaths to give them a route away from vehicles."),
      el("p", "", `At a level crossing, gates close for passing trains. An impatient driver can run a gate and collide with a train, blocking the road briefly. Clearance costs ${money(CLEARANCE_COST)}. Elevated rail carries trains over traffic without gates.`),
      el("p", "", "Inspect a crossing to see gate signals and local accidents. Census counts train–vehicle collisions separately from pedestrian accidents."),
      el("h3", "", "Meat markets"),
      el("p", "", `The Light meat market (4) costs ${money(KNOBS.COST.market)}. This 3×3 shop opens as trade grows and reaches stage 4. Place either market ${BUILD_EDGE}. Press H to switch sizes before building.`),
      el("p", "", `The Heavy option is the 9×9 Grand meat market (&). It costs ${money(KNOBS.COST.largeMarket)} and holds ${KNOBS.MEAT_CAP * KNOBS.LARGE_MARKET_SCALE} fresh cuts. Available in free play or from Chapter 5, it opens at stage 4 and grows to stage 6.`),
      el("p", "", "Inspect a market to see fresh cuts for sale and animals in the pens. Empty Hooks appears once when both run out. If only the counter is empty, check when the next cuts are due from the pen."),
      el("h3", "", "Ambulance calls"),
      el("p", "", `Each operating hospital dispatches one ambulance up to ${AMBULANCE_RANGE} steps along open roads. Shorter routes and lighter traffic help crews reach a patient sooner. Preventive care covers a separate area.`),
      el("p", "", `An open meat market with room can send a cart to the same scene. If the ambulance arrives first or ties, the patient’s risk of death falls by ${pct(RISK_REDUCTION)}. If the cart arrives first, the usual risk applies. The cart can collect the patient only after a death.`),
      el("p", "", "Choose Show scene in Overview or pin a responding hospital or market. Arrival times show seconds at normal speed. Census counts a life saved only when treatment prevented a death."),
      el("h3", "", "Fire and police stations (F and P)"),
      el("p", "", `Place a 3×3 station within ${KNOBS.ROAD_REACH} tiles of a road. Each has one fire engine or police car. Teal roads show the ${RESPONSE_RANGE}-step driving range from station doors. Pale teal marks land served by those roads. Inspect a station to follow its vehicle’s route in gold.`),
      el("p", "", `The outline marks local prevention. Fire risk falls within ${KNOBS.FIRE_RADIUS} tiles of a fire station. Police deter crime within ${KNOBS.POLICE_RADIUS} tiles, most strongly within ${KNOBS.POLICE_NEAR}. Walls block this coverage unless a tunnel lets it through.`),
      el("p", "", "Fire crews stop a blaze from spreading when they arrive. Police on scene guard against burglary and improve the chance of an arrest on an open case. Between calls, police can patrol busy junctions or high-crime areas."),
      el("p", "dim", "Stations can dispatch with vacant jobs. A vehicle returns to the station before taking another call."),
      el("h3", "", "Dump (J)"),
      el("p", "", `One 9×9 dump handles disposal for the whole city. Place it against a road away from homes. The red area shows where land value falls, by up to ${KNOBS.LV_DUMP} points over ${KNOBS.DUMP_RADIUS} tiles. The loss continues while the dump is closed.`),
      el("p", "dim", `${money(KNOBS.COST.sanitation)} to build · ${money(KNOBS.UPKEEP_SANITATION)}/year · 8 jobs`),
      el("h3", "", "Garbage depot (Q)"),
      el("p", "", `Place a 2×2 depot against a road near homes. Connect it to the dump by road, at any distance. Both sites need a dry, clear footprint and a usable road touching an edge.`),
      el("p", "", `One truck per depot collects from up to ${KNOBS.INFRA_CAPACITY} residents within ${KNOBS.GARBAGE_STEPS} road steps of its gate. Pickup cuts household mess by ${pct(KNOBS.SANITATION_MESS_CUT)}.`),
      el("p", "", "Teal shows current pickup areas. Preview a depot to see its reach in bright teal and its road to the dump in gold. Inspect amber homes to check for gaps or full trucks."),
      el("p", "dim", `${money(KNOBS.COST.garbage)} to build · ${money(KNOBS.UPKEEP_GARBAGE)}/year · 8 jobs`));
    if (w.flags.campaign) {
      works.append(el("h3", "", "Chapter 5 sanitation goal"),
        el("p", "", `Waste starts after ${KNOBS.SANITATION_GRACE} months. Each missed resident adds one unit a month. Spare capacity on collection routes clears the backlog, which raises pollution. Keep the dump open, reach ${pct(KNOBS.SANITATION_GOAL)} pickup coverage and reduce the backlog to at most ${pct(KNOBS.WASTE_GOAL)} of population.`));
    }
    works.append(el("h3", "", "Deliveries & exports"),
      el("p", "", `Farms and factories supply shops. Porters can carry small orders up to ${KNOBS.WALK_GOODS} tiles. For longer trips, put suppliers and shops within reach of one depot or warehouse on a continuous road.`),
      el("p", "", `Delivery depot ({) · 3×3 office and parking · ${money(KNOBS.COST.delivery)} · ${money(KNOBS.UPKEEP_DELIVERY)}/year. One van collects and delivers up to ${KNOBS.DELIVERY_LOAD} goods within ${KNOBS.DELIVERY_RANGE} road steps.`),
      el("p", "", `Warehouse (}) · 9×9 · ${money(KNOBS.COST.warehouse)} · ${money(KNOBS.UPKEEP_WAREHOUSE)}/year. Stores ${KNOBS.WAREHOUSE_STOCK} goods and sends ${KNOBS.WAREHOUSE_TRUCKS} trucks up to ${KNOBS.WAREHOUSE_RANGE} road steps, carrying ${KNOBS.WAREHOUSE_LOAD} each.`),
      el("p", "", "Pin a depot, warehouse, business or road to see active routes in gold. Congestion slows deliveries. A shortage cuts that shop’s job tax by 35%. After two missed months, its growth score also falls by 0.22."),
      el("p", "", `Shops get first priority. Both fleets export surplus through a commercial rail yard. Warehouse trucks also use the outside road. Use the buttons below the minimap to find both exits. A pale sign means a missing link. One working rail export yard adds ${f2(KNOBS.RAIL_MARKET)} industrial demand. Actual shipments add more.`));
    works.append(el("h3", "", "Choosing a commute"),
      el("p", "", "Residents compare the walking needed for each trip. Only the walk to and from a train or car counts. For trains, measure to the nearest connected plaza edge. For cars, link resident parking to a visitor bay near the job by road. Inspect a worker to see the chosen route and walking steps."),
      el("h3", "", "Steam trains (7 and 8)"),
      el("p", "", `Lay rail with 7. Select Ground station (8) and click a stretch of three straight rail tiles. The 1×3 platform follows the track and shifts inward at line ends. Each stop costs ${money(KNOBS.COST.station)} plus ${money(KNOBS.UPKEEP_STATION_RAIL)} a year.`),
      el("p", "", `A steam train starts automatically between two connected stops. Give riders a clear walk to a road or footpath within ${KNOBS.ROAD_REACH} tiles of any platform edge. Riders board at the centre. Inspect any tile to check service. Bulldoze any platform tile to remove the stop and leave the rails.`));
    works.append(el("h3", "", "Elevated rail (^) and station (*)"),
      el("p", "", `Drag elevated rail (Shift+6) for ${money(KNOBS.COST.elevatedRail)} a tile, above roads, footpaths, water or plain track. A railway passing underneath stays separate. For an automatic ramp, meet two straight ends on clear land, one elevated and one at ground level.`),
      el("p", "", `For a ${money(KNOBS.COST.elevatedStation)} passenger stop, select Elevated station (Shift+8). Click the middle of three straight elevated tracks. The 3×3 station needs land and space for two opposite corner stairs. The concrete slab allows a street, footpath or plain rail through the middle, even after you build the station.`),
      el("p", "", `Place a road or footpath within ${KNOBS.ROAD_REACH} tiles of the platform edge. Connect two stops to start service. The minimap shows raised track in teal and its stations in gold.`),
      el("p", "", "Bulldoze removes the elevated station first, leaving the track. Remove the upper track before clearing anything below."));
    works.append(el("h3", "", "Rail yards and passenger stations"),
      el("p", "", `Each 7×9 site costs ${money(KNOBS.COST.railYard)}. Rail yard and Commercial rail yard offer the same fleet controls. Passenger station adds a central stop where riders can board and alight. Give them a clear walk to a road or footpath within ${KNOBS.ROAD_REACH} tiles of any edge.`),
      el("p", "", "Build on open ground or over straight track. The site aligns with nearby rails. For through service, connect the middle of both short ends."),
      el("p", "", "At a Commercial rail yard, lay plain road beside tiles 3 and 7 on the highlighted long side. Connect both gates to the delivery network. Keep bridges, crossings and tunnels clear of both gates. Connect the track to Outside rail. Inspect the yard for gate coordinates and export status."),
      el("p", "", `Pin a yard or choose Manage trains from a connected line. Buy train adds a locomotive with one car for ${money(KNOBS.COST.train)}. Add car couples one car to the chosen train for ${money(KNOBS.COST.railCar)}.`),
      el("p", "", `A line can schedule up to ${KNOBS.MAX_TRAINS} trains with up to ${KNOBS.MAX_COACHES} cars each. Short lines alternate departures. Longer straight runs let trains travel together. The yard stores surplus cars until they fit. Demolishing a yard removes its purchases.`));
    body.append(works);
    body.append(el("p", "note", "Expand a topic for the rules and this month’s figures."));
    const groups = new Map();
    for (const r of RULES) {
      // A few old rule IDs occur twice. Group by subject and keep both rows.
      const subject = r.title.startsWith("Wealth") ? "Homes & growth"
        : r.title.startsWith("The killing") ? "Justice & public safety"
        : ({ T: "Taxes & spending", B: "Taxes & spending", D: "Demand & capacity",
          W: "Movement & access", U: "Movement & access", R: "Movement & access",
          X: "Movement & access", K: "Environment & services", F: "Environment & services",
          G: "Homes & growth", C: "Residents & families", P: "Justice & public safety",
          S: "Justice & public safety", M: "Meat markets" })[r.id[0]] || "Other rules";
      if (!groups.has(subject)) {
        const details = el("details", "guide");
        const list = el("ol", "rules");
        details.append(el("summary", "", subject), list);
        groups.set(subject, list);
        body.append(details);
      }
      const li = el("li");
      li.append(el("b", "", r.title), el("div", "formula", r.formula));
      const live = w.last ? r.live(w) : "";
      if (live) li.append(el("div", "live", live));
      groups.get(subject).append(li);
    }
    if (!w.last) body.append(el("p", "note", "Live numbers appear after the first month."));
  }

  function renderBudget(body, w) {
    const last = w.last; // refreshLast() re-derives this on every rate op, so the steppers read live
    const n = neutralOf(w);
    body.append(el("h2", "", "Tax rates"));
    const rates = el("div", "rates");
    for (const z of ["R", "C", "I"]) {
      const row = el("div", "rate");
      const zone = el("span", "lab");
      zone.append(zoneLabels[z]);
      row.append(zone);
      const minus = el("button", "", "−");
      const val = el("span", "val", `${w.rates[z]}%`);
      const plus = el("button", "", "+");
      minus.setAttribute("aria-label", "Lower " + zoneLabels[z].toLowerCase() + " tax");
      plus.setAttribute("aria-label", "Raise " + zoneLabels[z].toLowerCase() + " tax");
      minus.disabled = w.rates[z] <= 0;
      plus.disabled = w.rates[z] >= 20;
      minus.addEventListener("click", () => app.doOp({ kind: "rate", zone: z, value: w.rates[z] - 1 }));
      plus.addEventListener("click", () => app.doOp({ kind: "rate", zone: z, value: w.rates[z] + 1 }));
      const T = last ? last.demand.T[z] : taxTerm(w.rates[z], n);
      const hint = el("span", "impact", f2(T));
      hint.title = "Tax effect on demand next month";
      row.append(minus, val, plus, hint);
      if (w.rates[z] > n) {
        row.firstElementChild.append(el("small", "pressure", w.rates[z] > n + 3 ? "Revolt risk" : "Above neutral"));
      }
      rates.append(row);
    }
    body.append(rates);
    body.append(el("p", "note", `Neutral rate ${n.toFixed(1)}%. The last column shows the tax effect on demand.`), el("h3", "", "Annual budget"));
    const { fig, winter, lines, net } = liveBudget(w);
    const summary = el("div", "totals");
    const metered = policy(w,"parkingMeters");
    for (const [label, value] of [["Taxes", fig.incomeYr], ["Market share", fig.cutYr || 0], ["Parking meters", fig.meterYr], ["Upkeep", fig.upkeepYr], ["Net income", net]]) {
      if (label === "Market share" && !value) continue;
      if (label === "Parking meters" && !metered) continue;
      const row = el("div", "reading");
      const amount = (value < 0 ? "−" : "") + money(Math.abs(value));
      row.append(el("span", "", label), el("b", value < 0 ? "bad" : "", amount));
      summary.append(row);
    }
    body.append(summary);
    const costs = el("details", "guide");
    costs.append(el("summary", "", "Income & upkeep breakdown"));
    const cInc = w.rates.C * (fig.fc - fig.missedSales) * KNOBS.TAX_C_PER_JOB;
    const iInc = w.rates.I * fig.fi * KNOBS.TAX_I_PER_JOB;
    const mInc = fig.licence ? w.rates.C * (fig.fm || 0) * KNOBS.TAX_C_PER_JOB : 0;
    const rInc = Math.max(0, fig.incomeYr - cInc - iInc - mInc);
    const table = el("table", "ledger");
    const tr = (k, v, cls) => { const r = el("tr", cls); r.append(el("td", "", k), el("td", "num", v)); table.append(r); };
    tr("Tax income / year", money(fig.incomeYr), "h");
    tr(`R: ${w.rates.R}% × Σ(0.5 + LV/100)`, money(rInc));
    if (fig.taxByClass && (fig.taxByClass[1] || fig.taxByClass[2])) { // wealth and class (SPEC §9f): the progressive tax — the share the modest and the affluent carry
      tr(`— of which the modest, ×${KNOBS.TAX_CLASS[1]}`, money(fig.taxByClass[1]));
      tr(`— and the affluent, ×${KNOBS.TAX_CLASS[2]}`, money(fig.taxByClass[2]));
    }
    tr(`C: ${w.rates.C}% × 1.5 × ${fig.fc} jobs${fig.missedSales ? " less " + money(w.rates.C * fig.missedSales * KNOBS.TAX_C_PER_JOB) + " in lost sales" : ""}`, money(cInc));
    tr(`I: ${w.rates.I}% × 2.0 × ${fig.fi} jobs`, money(iInc));
    if (fig.fm || fig.markets) tr(fig.licence ? `M (licensed): ${w.rates.C}% × 1.5 × ${fig.fm} jobs` : `M cut (grey, untaxed): §${KNOBS.CUT_PER_JOB} × ${fig.fm} jobs`, money(fig.licence ? mInc : fig.cutYr || 0));
    if (metered) tr(`Parking meters · ${plural(paidVisits(w),"visit")} × ${money(KNOBS.PARKING_FEE)}`, money(fig.meterYr));
    tr(`Upkeep / year${winter ? " (bear winter −20%)" : ""}`, money(fig.upkeepYr), "h");
    for (const [k, v] of lines) tr(k, money(v));
    costs.append(table, el("p", "note", "Each month the city books one twelfth of ordinary annual costs and income at that month’s rates."));
    if (metered) costs.append(el("p","note","The meter estimate uses the last 12 months of receipts at existing public lots and strips. The city collects the fees at month’s end."));
    if (w.greatWork) {
      const project = greatWorkInfo(w);
      const detail = project.next == null ? "Completed" : project.paused ? "Site protection · §1/month" : `Limit ${money(project.budget)}/month`;
      costs.append(el("p","note",`The Great Work · ${detail}. Last month ${money(project.monthly)}. The annual estimate includes construction at its current pace. Only actual monthly costs are charged.`));
    }
    body.append(costs);
    const history = el("details", "guide");
    history.append(el("summary", "", "Ledger since founding"));
    const led = el("table", "ledger");
    const lr = (k, v) => { const r = el("tr"); r.append(el("td", "", k), el("td", "num", v)); led.append(r); };
    const hr = el("tr", "h"); hr.append(el("td", "", "Treasury"), el("td", "num", money(w.cash))); led.append(hr);
    for (const [k, v] of Object.entries(w.ledger)) lr(k === "assignments" ? "Civic assignments" : k === "charter" ? "City Charter grants" : k === "clearance" ? "crash clearance" : k === "greatWork" ? "The Great Work" : k === "parkingMeters" ? "Parking meters" : k, (v < 0 ? "−" : "+") + money(Math.abs(v)).slice(1));
    history.append(led);
    body.append(history);
    if (w.ledger.cheat) history.append(el("div", "dim", `cheat: ${money(w.ledger.cheat)} of the treasury came from the GIVE ME CASH button (Options); every press is in the input log.`));
    body.append(el("p", "note", `Below −${money(Math.abs(KNOBS.RECEIVERSHIP))}, the county raises taxes and freezes construction until the treasury recovers to zero.`));
  }

  function renderCensus(body, w) {
    body.append(el("h2", "", "Census"));
    if(app.starIds){
      body.append(el("h3","","Starred residents"));
      const ids=app.starIds();
      if(!ids.length)body.append(el("p","dim","Star a citizen from their Inspect card to keep them here."));
      for(const id of ids){
        const c=w.byId.get(id),kept=c?null:legacyOf(w,id),row=el("div","household");
        row.append(el("b","",c?`${c.name} ${c.surname}`:kept?.name||`Citizen ${id} — not in this save`));
        if ((c || kept) && isRiskTaker(w,id)) row.append(riskTag());
        const find=el("button","","Find");find.disabled=!c&&!kept;
        find.addEventListener("click",()=>app.pinCitizen(id));row.append(find,personActions(id,!!c));body.append(row);
      }
    }
    const fig = w.last;
    const c = fig && fig.census;
    if (!c) { body.append(el("p", "note", "The first census is taken at the end of the first month.")); return; }
    const d = dateOf(w);
    body.append(el("div", "line", `${d.label} — ${characterLine(c)}`));
    const grid = el("table", "ledger");
    const tr = (k, v) => { const r = el("tr"); r.append(el("td", "", k), el("td", "num", v)); grid.append(r); };
    const heading = text => {
      const r = el("tr", "h"), cell = el("td", "", text);
      cell.colSpan = 2;
      r.append(cell);
      grid.append(r);
    };
    heading("Residents & work");
    tr("Population", c.P.toLocaleString());
    tr("workers / jobs", `${c.W} / ${c.J}`);
    tr("unemployed", `${c.U} (${c.W ? Math.round((100 * c.U) / c.W) : 0}%)`);
    tr("friendships", `${c.friendships}`);
    heading("Neighbourhoods & services");
    tr("Crime (mean / max)", `${Math.round(c.meanCrime)} / ${c.maxCrime}`);
    tr("emergency services", `${c.fireStations} fire · ${c.policeStations} police${c.centres ? ` · ${c.centres} pacification` : ""}`);
    const s = w.infrastructure;
    if (s?.refuse && (s.total.sanitation || s.total.garbage || w.flags.campaign?.chapter >= CRISIS)) {
      const connected = [...s.refuse.depots.values()].filter(depot => depot.connected).length;
      tr("dumps open", `${s.counts.sanitation} / ${s.total.sanitation}`);
      tr("depots linked to a dump", `${connected} / ${s.total.garbage}`);
      tr("residents with pickup", s.population ? `${s.garbage} / ${s.population} · ${coveragePct(s.garbageShare)}` : "—");
    }
    // Knowledge and culture (SPEC §9e): the buildings, the knowledge index K and what it buys, who is under culture.
    if (c.libraries || c.universities || c.galleries || c.amphitheaters || c.knowledgeNoRoad || c.cultureNoRoad) {
      tr("knowledge · culture buildings", `${c.libraries} librar${c.libraries === 1 ? "y" : "ies"} · ${c.universities} universit${c.universities === 1 ? "y" : "ies"} · ${c.galleries} galler${c.galleries === 1 ? "y" : "ies"} · ${c.amphitheaters} amphitheater${c.amphitheaters === 1 ? "" : "s"}${(c.knowledgeNoRoad || 0) + (c.cultureNoRoad || 0) ? ` · ${(c.knowledgeNoRoad || 0) + (c.cultureNoRoad || 0)} without a road` : ""}`);
      tr("knowledge access K → capacity", `${(c.K || 0).toFixed(2)} → +${Math.round(KNOBS.CAP_KNOWLEDGE * (c.K || 0))} before the H multiplier`);
      tr("under culture · mean bonus", `${Math.round(100 * (c.cultureShare || 0))}% · +${(c.cultureMean || 0).toFixed(1)} mood`);
    }
    // Wealth and class (SPEC §9f): animals by the class at home, the R tax share each class carries, the affluent addresses, the mansions.
    if (c.byClass) {
      tr("class at home (poverty · modest · affluent)", `${c.byClass[0]} · ${c.byClass[1]} · ${c.byClass[2]}`);
      if (c.byClass[1] || c.byClass[2]) tr(`R tax share by class (×${KNOBS.TAX_CLASS.join(" / ")})`, c.taxShareByClass.map((s) => `${Math.round(100 * s)}%`).join(" · "));
      if (c.affluentLots || c.mansions) tr("affluent addresses · mansions", `${c.affluentLots || 0} · ${c.mansions || 0}`);
    }
    if (w.greatWork) {
      const info=greatWorkInfo(w);
      heading("The Great Work");
      tr("sections open",`${info.stage} / ${WORK_STAGES.length-1}`);
      if (info.next != null) tr("crew / funded places",`${info.workers} / ${info.capacity}`);
      tr("worker-months",`${info.progress.toLocaleString()} / ${info.total.toLocaleString()}`);
      tr("builders credited",Object.keys(info.roll).length.toLocaleString());
      if (info.stage) tr("mood · city capacity",`+${info.mood} · +${info.cap.toLocaleString()}`);
    }
    if (c.walls) tr("walls · tunnels", `${c.walls} · ${c.tunnels}`);
    if (c.railTiles || c.stations) {
      tr("rail · stations · riders", `${c.railTiles} · ${c.stations} · ${c.riders}`);
      const rail = app.renderer?.rail?.summary();
      if (rail) {
        tr("steam trains", rail.trains);
        tr("passenger cars", rail.cars);
        tr("stations with walking access", `${rail.served} / ${rail.stations}`);
      }
    }
    if (c.commuteN) tr("mean commute (walking steps)", c.meanCommute.toFixed(1));
    if (c.streetSellers || c.markets) heading("Meat trade");
    if (c.streetSellers) tr("the street trade", `${c.streetSellers} seller${c.streetSellers === 1 ? "" : "s"} off the kerb · ${c.streetUnserved} carnivores no market reaches`);
    if (c.markets) {
      tr("meat markets", `${c.markets} (${c.Jm} jobs) · ${c.herbNear} herbivores within the smell`);
      tr("fresh cuts on hand · sold this year", `${c.meatOnHand || 0} · ${c.meatSold || 0}`);
      tr("sources this year", `${c.meatBought || 0} dead · ${c.meatKilled || 0} killings · ${c.meatConvicted || 0} convicted · ${c.meatSlaughtered || 0} pen`);
      if (c.penned) tr("in market pens", `${c.penned}`);
    }
    { const j = w.events.justice || {}; const open = (w.events.files || []).filter((f) => !f.closed).length;
      if (c.usePred || c.usePrey) tr("use tile selections (predator · prey)", `${c.usePred} · ${c.usePrey}`);
      { const rows = USE_SPECIES.filter((id) => c.useSpecies?.[id]).map((id) => `${id} ${c.useSpecies[id]}`);
        if (rows.length) tr("species checkbox selections", rows.join(" · ")); }
      if (fig.zonedOut) tr("zoned out last month", `${fig.zonedOut}`);
      if (j.trespass) tr("trespass stops since founding", `${j.trespass}`);
      if (w.events.killings || j.takenIn || j.cells || j.sold) {
        tr("killings since founding", `${w.events.killings}`);
        tr("files open / gone cold", `${open} / ${j.cold || 0}`);
        tr("pacified (wrongful · exonerated)", `${j.pacified || 0} (${j.wrongful || 0} · ${j.exonerated || 0})`);
        tr("held · cells · sold at the hall", `${c.held} · ${j.cells || 0} · ${j.sold || 0}`);
        tr("litters lost last month", `${fig.littersLost || 0}`);
      } }
    const goods = goodsReport(w);
    if (goods.hubs.size || goods.shops.size || goods.sources.size || goods.yards.size) {
      heading("Goods & trade");
      tr("shops with a month’s supply", `${goods.supplied} / ${goods.shops.size}`);
      tr("shop inventory", goods.goods.toLocaleString());
      tr("deliveries last month", `${goods.delivered} goods · ${goods.walked} on foot`);
      const fleet = [...goods.hubs.values()];
      const total = key => fleet.reduce((n, h) => n + h[key], 0);
      tr("vehicles out / fleet", `${total("active")} / ${total("fleet")} · ${goods.delayed} delayed`);
      tr("exports last month", `${goods.railExports} rail · ${goods.exported - goods.railExports} road`);
      tr("industrial demand from trade", f2(goods.demand));
    }
    const safety = w.safety;
    const stops = w.events.trafficStops;
    if (stops || c.policeStations) {
      heading("Traffic enforcement · since founding");
      tr("tickets issued", (stops?.tickets || 0).toLocaleString());
      tr("pursuits started", (stops?.chases || 0).toLocaleString());
      tr("drivers caught / escaped", `${(stops?.caught || 0).toLocaleString()} / ${(stops?.escaped || 0).toLocaleString()}`);
    }
    if (stops || c.policeStations || safety.trainCars || safety.carCrashes || c.railTiles || w.ledger.clearance) {
      heading("Crashes · since founding");
      tr("road vehicle collisions", (safety.carCrashes || 0).toLocaleString());
      const cars = stops?.carCrashes || 0, pedestrians = stops?.pedestrianHits || 0;
      tr("pursuit crashes", (cars + pedestrians).toLocaleString());
      tr("— car collisions / pedestrians hit", `${cars.toLocaleString()} / ${pedestrians.toLocaleString()}`);
      if (safety.trainCars || c.railTiles) tr("train–vehicle collisions", (safety.trainCars || 0).toLocaleString());
      if (w.ledger.clearance) tr("crash clearance", money(-w.ledger.clearance));
    }
    heading("Pedestrian safety · since founding");
    tr("road accidents", safety.road.toLocaleString());
    tr("rail accidents", safety.rail.toLocaleString());
    tr("hit-and-runs", safety.fled.toLocaleString());
    tr("fatalities", safety.fatal.toLocaleString());
    if (safety.market) tr("victims collected by meat markets", safety.market.toLocaleString());
    const aid = aidReport(w);
    tr("ambulances dispatched", aid.dispatched.toLocaleString());
    tr("ambulance first, including solo calls", aid.first.toLocaleString());
    tr("market cart first", aid.cartFirst.toLocaleString());
    tr("lives saved by treatment", aid.saved.toLocaleString());
    heading("Quality of life");
    tr("Zoo City index (cross-species share)", hIndex(c));
    if (c.fixed) tr("— of which by pacification", pct(c.hKnife));
    if (hSmall(c)) { const r = el("tr"); const td = el("td", "dim", `fading in over the first ${KNOBS.H_FLOOR} friendships — raw share ${pct(hRaw(c))}`); td.colSpan = 2; r.append(td); grid.append(r); }
    tr("approval (mean mood)", `${Math.round(c.approval)}`);
    tr("native-born", pct(c.native));
    tr("vacant homes", `${c.vacantR}`);
    tr("capacity", `${Math.round(fig.demand.cap)}${fig.demand.capped ? " — REACHED" : ""}`);
    tr("mean LV / Pol", `${c.meanLV.toFixed(0)} / ${c.meanPol.toFixed(0)}`);
    if (w.campers.length) tr("occupied tents", `${w.campers.filter((x) => x.kind === "camper").length}`);
    body.append(grid);
    const remembered = memorial(w);
    if (remembered.length) {
      body.append(el("h3", "", "recent memorial"));
      for (const rec of remembered) {
        const row = el("div", "memorial");
        row.append(personLink(rec, rec.name), el("span", "dim", ` · ${rec.species}, ${rec.age} · ${rec.cause} · ${dateOf(w, rec.tick).label}`));
        body.append(row);
      }
    }
    body.append(el("h3", "", "species"));
    const hist = el("div", "hist");
    const maxShare = Math.max(0.01, ...SPECIES.map((s) => c.shares[s.id]));
    for (const s of SPECIES) {
      const row = el("div", "hrow");
      row.append(el("span", "lab", s.id));
      const bar = el("div", "hbar");
      const fill = el("div", "hfill");
      fill.style.width = `${(100 * c.shares[s.id]) / maxShare}%`;
      // The colour the coat lays on the body's shaded rung: fourteen coats, so
      // fourteen bars. (It was a CSS class per RAMP — three colours for
      // fourteen species, and the hawk's `earth` had no class at all.)
      fill.style.background = "#" + colourOf(coatMap(s.id, false, 0).x).map((v) => v.toString(16).padStart(2, "0")).join("");
      bar.append(fill);
      row.append(bar, el("span", "num", `${c.counts[s.id]}`));
      row.title = `${s.id}: ${pct(c.shares[s.id])} · arrival weight ${w.lastWeights ? w.lastWeights[s.id].toFixed(2) : "—"}`;
      hist.append(row);
    }
    body.append(hist);
    const ms = KNOBS.MILESTONES.slice(0, w.flags.milestone).map((m) => `${m[1]} (${m[0]})`);
    body.append(el("div", "dim", ms.length ? `milestones: ${ms.join(" · ")}` : `next milestone: ${KNOBS.MILESTONES[0][1]} at ${KNOBS.MILESTONES[0][0]}`));
    if (w.events.centenaries.length) body.append(el("div", "dim", `plaques: ${w.events.centenaries.map((x) => x.name).join(", ")}`));
    if (w.events.active.length) body.append(el("div", "dim", `in effect: ${w.events.active.map((e) => `${eventTitle(e.id)} (until ${dateOf(w, e.until).label})`).join(", ")}`));
    if (w.history.length > 1) {
      body.append(el("h3", "", "yearly report"));
      const t = el("table", "ledger small");
      const hr = el("tr", "h");
      for (const h of ["year", "P", "U", "cash", "appr", "H"]) hr.append(el("td", h === "year" ? "" : "num", h));
      t.append(hr);
      for (const h of w.history.slice(-12)) {
        const r = el("tr");
        r.append(el("td", "", `${dateOf(w, h.tick).year}`), el("td", "num", `${h.P}`), el("td", "num", `${h.U}`), el("td", "num", money(h.cash)), el("td", "num", `${h.approval}`), el("td", "num", pct(h.H)));
        t.append(r);
      }
      body.append(t);
    }
  }

  // The tab is the glance; `R` opens the reader. Both read the same feed, and
  // both run OLDEST FIRST — the order the owner asked to read them in.
  function renderNews(body, w) {
    const reader = el("button", "primary", "Open newspaper");
    reader.addEventListener("click", () => app.news.toggle());
    body.append(el("h2", "", "City news"), reader);
    const all = newsRows(w);
    if (!all.length) { body.append(el("p", "note", "Events and advisor lines land here as the months pass. R opens the reader.")); return; }
    // The glance is the NEWS; the crime and the weddings are sections of their own, counted here and read in the reader.
    const rows = all.filter(inNews), crime = all.filter((r) => r.crime).length, weddings = all.filter((r) => r.wedding).length;
    const ul = el("ul", "log");
    for (const l of rows.slice(-120)) {
      const li = el("li");
      li.append(el("span", "dim", `${l.label} `), l.text);
      if (l.bad) li.classList.add("bad");
      else if (l.good) li.classList.add("good");
      ul.append(li);
    }
    body.append(ul);
    body.append(el("p", "note", rows.length > 120 ? `the last 120 of ${rows.length} — R opens the reader, from the founding` : "R opens the reader: ← → step one dispatch at a time"));
    if (crime) body.append(el("p", "note", `${crime} crime dispatch${crime === 1 ? "" : "es"} — killings, burglaries, arrests, the street trade — in their own section: R opens the reader, then crime`));
    if (weddings) body.append(el("p", "note", `${weddings} wedding${weddings === 1 ? "" : "s"} — who married whom — in their own section: R opens the reader, then weddings`));
  }

  function onTick(notices,won=false) {
    // Not one flash per notice clobbering the last: the whole month's run, in
    // order. Nothing is dropped either way — every line is already in the
    // city's own event log, which is what the News tab and the reader read.
    const personal=starredNotices(world(),app.starIds?.()||[]);
    // The month's crime pops up once at most, after the news, so the blotter cannot push the rest off the map (news.js).
    if (notices.some(line=>line.startsWith("CHAPTER "))) {
      // A busy news month can have dozens of stories. Give the new
      // chapter its own illustrated dispatch, with a link to the goals.
      flash("City Charter");
      charter.announce(dom.flash);
    } else flashRun([...personal, ...monthFlashes(notices)],personal.length?"Inspect starred lives; R opens city news":"R opens the news");
    refresh();
    if (won) {
      if (world().events.choice) dedicationPending=true;
      else charter.edition();
    }
  }

  function refresh() {
    app.palette?.refresh();
    refreshClock();
    refreshBars();
    refreshStats();
    refreshNews();
    // Roads, buildings and routes can change beneath a stationary preview.
    const pointer = app.input?.state;
    if (pointer?.mouse?.inside && (SURFACE_TOOLS.includes(brush) || brush === "plaza" || brush === "residentStrip" || brush === "parkingStrip" || brush === "publicParking" || brush === "parking" || brush === "parkingSpot" || brush === "garbage" || brush === "greatWork" || brush === "station" || brush === "elevatedRail" || brush === "elevatedStation" || GREENERY[brush] || STATIONS[brush] || HUBS[brush] || KNOBS.UTILITIES[brush] || brush === "footpath" || (brush === "road" && pointer.drag))) app.input.refreshCost();
    renderTab();
    lastHoverKey = "";
  }

  // ---- the CHOICE card ------------------------------------------------------------------------------------------------
  function showChoice() {
    const ch = world().events.choice;
    if (!ch) { hideChoice(); return; }
    dom.choice.innerHTML = "";
    const box = el("div", "modalbox");
    box.append(el("h2", "", ch.title), el("p", "", ch.text));
    const row = el("div", "btnrow");
    const yes = el("button", "primary", ch.accept || "Accept");
    const no = el("button", "", ch.decline || "Decline");
    if (ch.cost && world().cash < ch.cost) { yes.disabled = true; yes.title = "cannot afford"; }
    yes.addEventListener("click", () => { const r = app.doOp({ kind: "choice", accept: true }); flash(r.reason || "Accepted."); hideChoice(); app.resume(); });
    no.addEventListener("click", () => { const r = app.doOp({ kind: "choice", accept: false }); flash(r.reason || "Declined."); hideChoice(); app.resume(); });
    row.append(yes, no);
    box.append(row, el("p", "note", "The sim is paused while the offer stands."));
    dom.choice.append(box);
    dom.choice.hidden = false;
  }
  function hideChoice() {
    dom.choice.hidden = true;
    if (dedicationPending) {
      dedicationPending=false;
      charter.edition();
    }
  }

  // ---- the new-city dialog -----------------------------------------------------------------------------------------------
  const WORDS = ["burrow", "hollow", "thicket", "mill", "ford", "warren", "reed", "quarry", "orchard", "gully", "heath", "hearth", "fen", "hedge", "loam", "shingle"];
  function diceSeed() {
    const a = WORDS[Math.floor(performance.now() * 7) % WORDS.length];
    const b = WORDS[(Date.now() + Math.floor(performance.now())) % WORDS.length];
    return `${a}-${b}-${(Date.now() % 997).toString(36)}`;
  }

  // These dialog pieces are builders the title screen (title.js) mounts on
  // its own card: the found form and the one named-saves panel. Checkbox ids
  // are per instance — the N dialog and the title can both
  // be in the DOM.
  let uid = 0;

  /** Seed, dice, no-disasters, FOUND THE CITY. Returns the seed input (for focus); `done()` runs after founding. */
  function foundForm(box, done, back = null) {
    const row = el("div", "row");
    const label = el("label", "", "City seed");
    const seed = el("input");
    label.htmlFor = seed.id = `seed${++uid}`;
    row.append(label);
    seed.type = "text";
    seed.value = diceSeed();
    seed.spellcheck = false;
    const dice = el("button", "dice", "⚄");
    dice.title = "Choose a random seed";
    dice.setAttribute("aria-label", dice.title);
    dice.addEventListener("click", () => { seed.value = diceSeed(); });
    row.append(seed, dice);
    box.append(row);
    const sizes = el("div", "row map-size");
    const sizeLabel = el("label", "", "Map size");
    const size = el("select");
    sizeLabel.htmlFor = size.id = `mapSize${++uid}`;
    for (const [side, name] of [[LARGE_SIDE, "Large"], [CLASSIC_SIDE, "Classic"]]) {
      const option = el("option", "", `${name} · ${side} × ${side}`);
      option.value = String(side);
      size.append(option);
    }
    sizes.append(sizeLabel, size);
    box.append(sizes);
    const row2 = el("div", "row");
    const nd = el("input");
    nd.type = "checkbox";
    nd.id = `noDisasters${++uid}`;
    const ndl = el("label", "", " Disable disasters for this city");
    ndl.htmlFor = nd.id;
    row2.append(nd, ndl);
    box.append(row2);
    const modes = el("fieldset", "city-modes");
    modes.append(el("legend", "", "Game mode"));
    const modeName = 'cityMode' + (++uid);
    const addMode = (value, label, description, checked) => {
      const option = el("label", "city-mode");
      const input = el("input"); input.type = "radio"; input.name = modeName; input.value = value; input.checked = checked;
      const copy = el("span"); copy.append(el("strong", "", label), el("span", "note", description));
      option.append(input, copy); modes.append(option); return input;
    };
    addMode("free", "Free Play", "All tools available. No chapter or food requirements.", true);
    const campaign = addMode("campaign", "Campaign", "Follow the City Charter through seven chapters. Finish the Great Work to win, then keep building.", false);
    box.append(modes);
    const campaignNote = el("p", "note", `Population goals · ${GOALS}. Start with four riverbank farms, homes, wells and wind power.`);
    campaignNote.hidden = true;
    modes.addEventListener("change", () => { campaignNote.hidden = !campaign.checked; });
    box.append(campaignNote);
    const go = el("button", "primary", "FOUND THE CITY");
    go.addEventListener("click", () => { app.newCity({ seed: seed.value.trim() || "zoo", noDisasters: nd.checked, campaign: campaign.checked, size: Number(size.value) }); done(); });
    seed.addEventListener("keydown", (e) => { if (e.key === "Enter") go.click(); });
    const goRow = el("div", "btnrow found-actions");
    goRow.append(go);
    if(back){const b=el("button","found-back","back");b.addEventListener("click",back);goRow.append(b);}
    box.append(goRow);
    return seed;
  }

  const formatBytes = (n) => n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(2)} MB`;

  /** Every named slot, newest first. `again()` rebuilds after a write/delete. */
  function savesList(box, done, again, exportJson) {
    const list = el("div", "saves");
    const saves = app.slots();
    if (!saves.length) list.append(el("div", "dim", "none yet — SAVE writes a named copy of the current city"));
    for (const s of saves) {
      const r = el("div", "save");
      r.append(el("b", "", s.name), el("span", "dim", `${s.city} · ${s.date} · ${s.pop} animals · ${formatBytes(s.bytes)}${s.kind === "auto" ? " · automatic" : ""}`));
      const load = el("button", "", "load");
      load.title = `load “${s.name}” from ${s.city}`;
      load.addEventListener("click", () => { if (app.loadSlot(s.city, s.id)) done(); });
      r.append(load);
      if (s.kind === "manual") {
        const over = el("button", "", "overwrite");
        over.disabled = !app.entered || s.city !== app.cityName;
        over.title = over.disabled ? "load this city before overwriting its slot" : `replace “${s.name}” with the city now in play`;
        over.addEventListener("click", () => {
          if (!confirm(`Overwrite “${s.name}” with ${dateOf(app.world).label}?`)) return;
          const result = app.saveAs(s.name, s.id);
          if (!result.ok) { exportJson(result.json, `Overwrite failed: ${result.reason}. Copy the city JSON below.`); return; }
          again();
          if (app.title?.isOpen()) app.title.say(`Overwrote “${s.name}” at ${dateOf(app.world).label}.`);
          else flash(`Overwrote “${s.name}” at ${dateOf(app.world).label}.`);
        });
        r.append(over);
      }
      const del = el("button", "", "delete");
      del.addEventListener("click", () => {
        if (!confirm(`Delete only “${s.name}” from “${s.city}”?`)) return;
        const result = app.deleteSlot(s.city, s.id);
        if (!result.ok) { flash(`Delete failed: ${result.reason}`); return; }
        again();
      });
      const ex = el("button", "", "export");
      ex.addEventListener("click", () => exportJson(app.slotText(s.city, s.id), `Exporting “${s.name}” — copy the city JSON below.`));
      r.append(del, ex);
      list.append(r);
    }
    box.append(list);
    return list;
  }

  /** Export the current city as text / import one. `done()` after an import. */
  function portBox(box, done, initialText = "") {
    const ta = el("textarea");
    ta.rows = 4;
    ta.spellcheck = false;
    ta.setAttribute("aria-label", "City data in JSON format");
    ta.placeholder = "Paste a city’s JSON here to import it.";
    ta.value = initialText;
    const br = el("div", "btnrow");
    const ex = el("button", "", "Export current");
    ex.disabled = !app.entered;
    ex.addEventListener("click", () => { ta.value = app.exportText(); ta.select(); });
    const im = el("button", "", "Import");
    im.addEventListener("click", () => { try { app.importText(ta.value); done(); } catch (e) { flash(`Import failed: ${e.message}`); } });
    br.append(ex, im);
    box.append(ta, br);
    return ta;
  }

  /** SAVE and LOAD both open this panel; `focus` chooses the useful first control. */
  function savesPanel(box, done, again, focus = "list") {
    let ta = null;
    const exportJson = (json, message) => {
      ta.value = json || "";
      ta.focus();
      ta.select();
      if (app.title?.isOpen()) app.title.say(message);
      else flash(message);
    };
    let name = null;
    if (app.entered) {
      box.append(el("h2", "", "Save this city"));
      const row = el("div", "row");
      const label = el("label", "", "Name");
      name = el("input");
      label.htmlFor = name.id = `saveName${++uid}`;
      row.append(label);
      name.type = "text";
      name.value = `${app.cityName} — ${dateOf(app.world).label}`;
      name.spellcheck = false;
      const go = el("button", "primary", "SAVE AS");
      const write = () => {
        const result = app.saveAs(name.value);
        if (!result.ok) { exportJson(result.json, `Save failed: ${result.reason}. Copy the city JSON below.`); return; }
        const savedName = name.value.trim();
        again();
        if (app.title?.isOpen()) app.title.say(`Saved “${savedName}” at ${dateOf(app.world).label}.`);
        else flash(`Saved “${savedName}” at ${dateOf(app.world).label}.`);
      };
      go.addEventListener("click", write);
      name.addEventListener("keydown", (e) => { if (e.key === "Enter") write(); });
      row.append(name, go);
      box.append(row);
    }
    box.append(el("h2", "", "Named saves"));
    if (app.storageWarning) box.append(el("p", "note", app.storageWarning));
    savesList(box, done, again, exportJson);
    const usage = app.storageUsage();
    const free = Math.max(0, usage.limit - usage.used);
    const sampleBytes = app.entered ? new TextEncoder().encode(app.exportText({ compact: true })).length : 0;
    const room = sampleBytes ? ` · roughly ${Math.floor(free / sampleBytes)} more saves this size` : "";
    box.append(el("p", "note", `Used ${formatBytes(usage.used)} of about ${formatBytes(usage.limit)} · about ${formatBytes(free)} free${room}. Autosave keeps exactly one slot per city.`));
    if (app.unsavedExport) box.append(el("p", "note", "The last save was refused by browser storage. Its complete city JSON is preserved below — copy it before leaving this page."));
    box.append(el("h2", "", "Export / import"));
    ta = portBox(box, done, app.unsavedExport || "");
    if (focus === "name" && name) { name.focus(); name.select(); }
    else if (focus === "list") (box.querySelector(".saves button") || ta).focus();
    return name || ta;
  }

  function openNewCity() {
    dom.newcity.innerHTML = "";
    const box = el("div", "modalbox wide");
    box.append(el("h2", "", "A new city"));
    const seed = foundForm(box, closeModals);
    savesPanel(box, closeModals, openNewCity);
    const close = el("button", "", "close");
    close.addEventListener("click", closeModals);
    const closeRow = el("div", "btnrow");
    closeRow.append(close);
    box.append(closeRow);
    dom.newcity.append(box);
    dom.newcity.hidden = false;
    seed.focus();
    seed.select();
  }
  function closeModals() { charter.close(); if (shortcuts) shortcuts.hidden = true; dom.newcity.hidden = true; if (app.news) app.news.close(); }
  // The title screen counts: the clock stops under it (main.js) and Esc is its own (input.js).
  // So does the news reader: months must not pass while you are reading them.
  const modalOpen = () => charter.isOpen() || !!(shortcuts && !shortcuts.hidden) || !dom.newcity.hidden || !dom.choice.hidden || !!(app.title && app.title.isOpen()) || !!(app.news && app.news.isOpen());

  function setWorld() {
    if (dom.flash.querySelector(".charter-dispatch")) {
      clearTimeout(flashTimer);
      dom.flash.replaceChildren();
      dom.flash.classList.remove("on");
    }
    dedicationPending=false;
    charter.reset();
    charter.close();
    project = null;
    inspectedScope = null;
    inspectedStation = null;
    incidentClocks = [];
    // A loaded city brings its own event log and yearly reports with it, and
    // newsRows() reads them where they lie — the panel keeps no second copy,
    // so a live session and the same city reloaded read the same document.
    if (app.news) app.news.invalidate();
    newsJump = true;
    lastHoverKey = "";
    governanceDraft.clear();
    tab = "overview";
    if (overview) overview.scrollTop = 0;
    if (expansion) expansion.open = false;
    dom.card.dataset.pin = "";
    automaticCoverage = true;
    drawers?.dismiss();
    setCost("");
    refresh();
    showChoice();
  }

  buildStrip();
  buildStats();
  buildUsePicker();
  buildBars();
  buildTabs();
  setTool("R", 3);
  refresh();
  updateHover(null);
  hideChoice();
  closeModals();

  return {
    refresh, refreshLighting, onTick, setTool, setCost, flash, flashLayer, updateHover, showChoice, hideChoice, openNewCity,
    closeModals, modalOpen, setWorld, foundForm, savesPanel, savesList, portBox, openHelp,
    inspectGreatWork, dismissTransient, dismissDrawers: () => drawers?.dismiss(),
    positionAtlas() { atlas?.position(); charter.position(); },
    overrideCoverage() { automaticCoverage = false; },
    get coverageTool() {
      if (!automaticCoverage || (app.overlays === "health" && KNOBS.UTILITIES[brush])) return null;
      return app.camera.fit && (GREENERY[brush] || STATIONS[brush] || HUBS[brush]) ? null : brush;
    },
    get tab() { return tab; },
  };
}
