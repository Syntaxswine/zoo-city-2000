// City capacity is measured in building tiles. The layer and inspector use
// the actual assignments, including partially supplied multi-tile buildings.
import { KNOBS } from "./sim/rules.js";
import { civicAnchorOf, siteTiles } from "./sim/world.js";
import { remoteIcon } from "./remote-icons.js";

const LABEL = { water: "Water", power: "Power" };
const number = n => n.toLocaleString("en-US");
const signed = n => n < 0 ? "−" + Math.abs(n) : n ? "+" + n : "0";
const node = (tag, cls, value) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (value != null) e.textContent = value;
  return e;
};
export const UTILITY_TOOLS = Object.keys(KNOBS.UTILITIES);
export const impactText = ({value,pollution}) => `Land ${signed(value)} · Pollution ${signed(pollution)}`;

export function createUtilityBoard(app, openBuild) {
  const overview = node("div","utility-board");
  const pair = node("div","utility-pair");
  const compact = node("div","utility-dock");
  const remedy = node("button","utility-build");
  remedy.type = "button";
  remedy.setAttribute("aria-controls","palette");
  const action = node("b"), expense = node("span");
  remedy.append(action,expense);
  remedy.addEventListener("click",()=>openBuild(app.world.utilities.water.shortage ? "water" : "power"));
  overview.append(pair,remedy);
  let current;
  function meter(service, small) {
    const label = LABEL[service];
    const button = node("button","utility-meter utility-" + service);
    button.type = "button";
    const icon = node("span","utility-icon");
    icon.setAttribute("aria-hidden","true");
    icon.innerHTML = remoteIcon(service + "Service");
    const value = node("b"), amount = node("span"), note = node("span","utility-margin");
    value.append(amount);
    if (!small) value.append(node("small",""," tiles"));
    const bar = node("span","utility-track"), fill = node("i");
    bar.append(fill);
    button.append(icon,node("span","utility-name",label),value);
    if (!small) button.append(note,bar);
    button.addEventListener("click",()=>{
      app.setOverlay(current === service ? "off" : service);
      app.ui.dismissDrawers();
    });
    (small ? compact : pair).append(button);
    return () => {
      const {supply=0,demand=0,shortage=0} = app.world.utilities?.[service] || {};
      const active = current === service;
      const margin = shortage ? number(shortage) + " short" : supply > demand
        ? number(supply-demand) + " spare" : demand ? "Balanced" : "No demand";
      amount.textContent = `${number(supply)} of ${number(demand)}`;
      button.classList.toggle("dense",amount.textContent.length>=13 || supply>=10000 || demand>=10000);
      note.textContent = margin;
      fill.style.width = (demand ? Math.min(1,supply/demand)*100 : supply ? 100 : 0) + "%";
      button.classList.toggle("shortage",!!shortage);
      button.setAttribute("aria-pressed",String(active));
      button.title = `${label} · ${number(supply)} tiles of supply for ${number(demand)} needed · ${margin}. ${active ? "Hide" : "Show"} ${service} layer.`;
      button.setAttribute("aria-label",button.title);
    };
  }
  const meters = Object.keys(LABEL).flatMap(service=>[meter(service,false),meter(service,true)]);
  function update(layer) {
    current = layer;
    for (const refresh of meters) refresh();
    const w = app.world;
    const water = w.utilities?.water.shortage || 0, power = w.utilities?.power.shortage || 0;
    remedy.hidden = !water && !power;
    if (remedy.hidden) return;
    const k = w.events.active.some(e=>e.id==="bearWinter") ? 0.8 : 1;
    const cost = KNOBS.OUTAGE_COST.water*water + KNOBS.OUTAGE_COST.power*power;
    expense.textContent = `Emergency §${number(Math.round(k*cost))}/yr`;
    action.textContent = (water && power ? "Add utilities" : water ? "Add water" : "Add power") + " ›";
    remedy.title = "Open Water & power to reduce emergency supply costs";
  }
  return { overview,compact,update };
}

export function utilityLegend(key,service,spec) {
  key.append(node("span",service === "water" ? "reach" : "dispatch",LABEL[service]+" supplied"),
    node("span","utility-miss","Missing"),node("span","prevention","Source"));
  if (spec?.radius) key.append(node("span",spec.value<0 ? "utility-loss" : "utility-gain",
    `${impactText(spec)} · ${spec.radius} tiles`));
}

export function utilityState(w,i) {
  const u = w.utilities;
  if (!u) return null;
  const site = w.civic[i] && u.sites.get(civicAnchorOf(w,i));
  const value = u.impact[i], pollution = u.pollution[i];
  if (!site && !u.need[i] && !value && !pollution) return null;
  const box = node("div","utility-state");
  if (site) {
    const spec = KNOBS.UTILITIES[site.kind];
    const tiles = site.active ? [] : siteTiles(w,i);
    const issue = tiles.some(j=>w.flooded[j]) ? "flooded" : tiles.some(j=>w.burning[j]) ? "fire" : "rubble";
    box.classList.add("service-state");
    if (!site.active) box.classList.add("warn");
    box.append(node("b","",LABEL[site.service]+" · "+(site.active ? "Online" : "Offline · "+issue)),
      node("div","",`Serving ${number(site.used)} of ${number(site.capacity)} tiles · §${number(site.upkeep)}/yr`),
      node("div","dim",site.active ? (spec.radius ? `${impactText(spec)} · Up to ${spec.radius} tiles`
        : "No effect on land value or pollution.") : "Output and local effects suspended. Upkeep continues."));
    if (site.active && site.service === "water") box.append(node("div","dim",site.kind === "pump"
      ? "Counts as nearby water at every supplied home."
      : `Counts as nearby water within ${KNOBS.WATER_NEAR_HOME} tiles.`));
    return box;
  }
  if (u.need[i]) {
    const tiles = siteTiles(w,i);
    const state = k => LABEL[k] + (u[k].served[i] ? " on" : " out");
    const coverage = k => `${LABEL[k]} ${tiles.reduce((n,j)=>n+u[k].served[j],0)}/${tiles.length}`;
    const missing = !u.water.served[i] || !u.power.served[i];
    box.append(node("b",missing ? "bad" : "","This tile · "+state("water")+" · "+state("power")));
    if (tiles.length>1) box.append(node("div","","Site · "+coverage("water")+" · "+coverage("power")));
    if (missing) box.append(node("div","warn","Expand capacity in Water & power."));
  }
  if (value || pollution) box.append(node("div","dim","Utilities · "+impactText({value,pollution})));
  return box;
}

export function utilityGuide() {
  const guide = node("details","guide");
  guide.append(node("summary","","Water & power"),
    node("p","","Meters show supply out of demand in tiles. Select one to map service. Build on open land anywhere. The closest buildings get service first, with no roads, pipes or wires required."),
    node("p","",`A working pump counts as nearby water for beavers and pigs in every supplied home. A working well, either fountain, a river or a pond within ${KNOBS.WATER_NEAR_HOME} tiles also meets their preference. Only wells and pumps add to the water supply.`),
    node("p","","Each developed residential, commercial, industrial or civic tile needs both services, including every tile of farms, markets, rail yards and The Great Work. Empty zones, streets, ordinary tracks, parks, utilities and parking areas need neither."),
    node("p","",`Emergency provision costs §${KNOBS.OUTAGE_COST.water} per tile without water and §${KNOBS.OUTAGE_COST.power} per tile without power each year. Electric lighting goes dark without power. City services keep working.`));
  for (const kind of UTILITY_TOOLS) {
    const spec = KNOBS.UTILITIES[kind];
    const row = node("div","utility-comparison");
    row.append(node("b","",`${spec.label} · ${spec.side}×${spec.side} · §${number(KNOBS.COST[kind])}`),
      node("div","",`${number(spec.capacity)} ${spec.service} tiles · §${number(spec.upkeep)}/year`),
      node("div","dim",impactText(spec)+(spec.radius ? ` · ${spec.radius} tiles` : "")));
    guide.append(row);
  }
  guide.append(node("p","","Land value and pollution effects peak next door and fade with distance. Only the strongest bonus, penalty and pollution plume apply where utilities overlap. Fire, flooding or rubble on any part shuts down the site and its local effects. Upkeep continues."));
  return guide;
}
