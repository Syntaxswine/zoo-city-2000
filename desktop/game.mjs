import { TOOL_BY_ID, BUILD_MENUS, PLACE_TOOLS } from "../js/tools.js";
import { CIVIC, KIND_OF_CIVIC, TERRAIN, ZONE, civicAnchorOf, isRailYard } from "../js/sim/world.js";
import { KNOBS } from "../js/sim/rules.js";
import { dateOf } from "../js/sim/tick.js";
import { costOf, roadL } from "../js/sim/ops.js";
import { canSpend, yearlyFigures } from "../js/sim/budget.js";
import { campaignGoals, CHAPTERS, lockedReason } from "../js/sim/progression.js";
import { greatWorkInfo, WORK_BUDGETS, WORK_STAGES } from "../js/sim/great-work.js";
import { yardInfo, quoteOrder } from "../js/sim/rail-fleet.js";

export const money = amount => (amount < 0 ? "−" : "") + "$" + Math.abs(Math.round(amount)).toLocaleString("en-US");

export function menus(w) {
  return BUILD_MENUS.map(([,name,ids]) => ({
    name,
    tools: ids.flatMap(id => {
      const {op,label,hint} = TOOL_BY_ID[id];
      const zone = op.kind === "zone";
      const cost = KNOBS.COST[zone ? "zone" + id : id];
      return (zone ? [1,3] : [1]).map(density => ({
        id, density, label: label + (zone ? density === 1 ? " · Light" : " · Heavy" : ""),
        cost: cost ? money(cost) : "Free", hint, locked: lockedReason(w,{...op,density}) || ""
      }));
    })
  }));
}

export function operation(w, id, density, start, end, straight = false) {
  if (!start || !end || id === "inspect") return null;
  const [x0,y0] = start, [x1,y1] = end;
  const op = TOOL_BY_ID[id].op;
  if (PLACE_TOOLS.includes(id)) return {...op, tx:x1, ty:y1, ...(id === "market" && {density:1})};
  if (["road","rail","wall","footpath","elevatedRail","camera"].includes(id))
    return {...op, tiles:roadL(w,x0,y0,x1,y1,straight)};
  return {...op,x0,y0,x1,y1,density};
}

export function preview(w, tile, op, pin) {
  const [tx,ty] = pin || tile || [-1,-1];
  const hover = {tx,ty,pinned:!!pin};
  if (!op) return {hover};
  const plan = costOf(w,op);
  const reason = plan.reason || (!canSpend(w,plan.cost).ok ? "Insufficient funds" : "");
  const tiles = plan.tiles.map(t => t.i);
  hover.drag = {tiles: tiles.length ? tiles : [ty*w.w+tx], refused: !!reason || !tiles.length,
    path:op.kind === "footpath", elevated:op.kind === "elevatedRail"};
  return {hover, text:reason || (tiles.length ? money(plan.cost) + "   ·   " + tiles.length +
    (tiles.length === 1 ? " tile" : " tiles") : "No change")};
}

export function summary(w) {
  const campaign = w.flags.campaign;
  const chapter = campaign && CHAPTERS[campaign.chapter];
  const utility = k => w.utilities[k].supply + " of " + w.utilities[k].demand;
  const count = w.citizens.length;
  const notice = w.notices?.at(-1);
  const net = yearlyFigures(w).netYr;
  return {
    seed: String(w.seed), size:w.w, tick:w.tick, date:dateOf(w).label, cash:money(w.cash),
    residents:count.toLocaleString("en-US"), approval: count && w.last ? Math.round(w.last.census.approval) + "%" : "—",
    net: net == null ? "—" : money(net), power:utility("power"), water:utility("water"),
    demand:["R","C","I"].map(k=>Number(w.valves[k] || 0).toFixed(2)),
    rates:w.rates, choice:w.events.choice, afford: !(w.events.choice?.cost > w.cash),
    mode: !chapter ? "Free play" : campaign.victory ? "Charter complete" : "Chapter " + (campaign.chapter+1),
    headline: campaign?.victory ? "The Great Work stands" : chapter?.name || (count ? "City dispatch" : "First streets"),
    report: campaign?.victory ? "Your city has won the campaign. Play on for the next generation." :
      chapter ? chapter.story : notice || (count ? "Inspect a lot for details, or select a layer to see where services reach." :
        "Extend the starting road. Zone homes nearby, then add a farm, a well and a wind turbine."),
    goals: chapter && !campaign.victory ? campaignGoals(w).goals : [],
    news:w.notices?.slice(-8).reverse() || []
  };
}

export function inspect(w, tile) {
  if (!tile) return {name:"Explore the map", text:"Click a lot to pin it here. Drag to pan, or use the wheel to zoom.", actions:[]};
  const [x,y] = tile, i = y*w.w+x;
  const a = civicAnchorOf(w,i), kind = KIND_OF_CIVIC[w.civic[a]];
  const actions = [], lines = [];
  let name = TOOL_BY_ID[kind]?.label;
  if (w.civic[a] === CIVIC.MARKET && w.maxTier[a] === 3) name = TOOL_BY_ID.largeMarket.label;
  if (!name) name = w.elevated[i] ? "Elevated rail" : w.road[i] && w.rail[i] ? "Rail crossing" :
    w.road[i] ? "Road" : w.rail[i] ? "Rail" : w.footpath[i] ? "Walking path" :
    w.zone[i] ? ["","Residential","Commercial","Industrial","Meat market"][w.zone[i]] :
    w.terrain[i] === TERRAIN.TREE ? "Tree" : w.terrain[i] === TERRAIN.WATER ? "Water" :
    w.wall[i] ? "Wall" : ["Grass","Dirt","Concrete"][w.surface[i]];
  if (w.civic[a] === CIVIC.GREAT_WORK) {
    const site = greatWorkInfo(w);
    lines.push(WORK_STAGES[site.stage].name + " · " + Math.floor(100 * site.progress/site.total) + "%");
    if (site.next != null) {
      lines.push(site.workers + " builders · " + money(site.budget) + "/mo");
      if (site.reason) lines.push(site.reason);
      for (const budget of WORK_BUDGETS)
        actions.push({label:money(budget),op:{kind:"fundGreatWork",budget,paused:false}});
      actions.push({label: site.paused ? "Resume work" : "Suspend work", op:{kind:"fundGreatWork",paused:!site.paused}});
    }
  } else if (isRailYard(w.civic[a])) {
    const info = yardInfo(w,a);
    if (info?.reason) lines.push(info.reason);
    else if (info) {
      lines.push(info.fleet.length + " trains in service");
      for (let t=-1;t<info.fleet.length;t++) {
        const {cost,reason} = quoteOrder(info,t);
        if (!reason) actions.push({label:(t < 0 ? "Buy train " : "Car for #" + (t+1) + " ") + money(cost),
          op:{kind:"railOrder",yard:a,train:t}});
      }
    }
  } else if (w.zone[i] === ZONE.R) lines.push(w.occupants[i] + " residents");
  else if (w.staff[a < 0 ? i : a]) lines.push(w.staff[a < 0 ? i : a] + " workers");
  lines.push("Land value " + Math.round(w.lv[i]) + "   ·   Pollution " + Math.round(w.pol[i]));
  lines.push("Crime " + Math.round(w.crime[i]) + "   ·   Traffic " + Math.round(w.traffic[i]));
  return {name:name + "   ·   " + x + ", " + y, text:lines.join("\n"), actions};
}
