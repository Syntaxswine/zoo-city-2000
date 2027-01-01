import { foodSupport } from './governance.js';
// Campaign state lives in flags, so saves, undo boundaries and replay share it.
import { CIVIC, TERRAIN, ZONE, civicTiles, anchorOf, marketKind } from "./world.js";
import { served, doorSearch, motorDoorsOf } from "./fields.js";
import { driveable, refusePlan } from "./refuse.js";
import { forEachWithinAll, floodBudget } from "./reach.js";
import { KNOBS } from "./rules.js";

import { CHAPTERS, CRISIS, FINAL, FREIGHT_GOAL, dedication } from "./charter.js";
import { CHAPTER_AWARD } from "./civic-assignments.js";
import { payAssignment } from "./civic-progress.js";
import { post } from "./budget.js";
import { railNetwork } from "./rail-fleet.js";
import { WORK_STAGES } from "./great-work.js";

export { CHAPTERS };
const UNLOCK = new Map(CHAPTERS.flatMap((c,i)=>c.tools.map(kind=>[kind,i])));
for (const [kind,source] of Object.entries({governance:"governor",interview:"police",collect:"police",
  railOrder:"railYard",fundGreatWork:"greatWork"})) UNLOCK.set(kind,UNLOCK.get(source));
export const chapterOf = w => w.flags?.campaign?.chapter ?? FINAL;
export const farmYield = w => KNOBS.FARM_CAPACITY[chapterOf(w)];
export function lockedReason(w, op) {
  if (!w.flags?.campaign) return "";
  if (["rate", "toggle", "cheat", "choice", "undo"].includes(op.kind)) return "";
  if (op.kind === "zone" && (op.density ?? 3) > 1) {
    const required = 2;
    if (chapterOf(w) < required) return `Heavy zoning unlocks in Chapter ${required + 1} · ${CHAPTERS[required].name}. Choose Light zoning.`;
  }
  const id = op.kind === "zone" ? ["", "R", "C", "I", "M"][op.zone] : marketKind(op.kind, op.density);
  const required = UNLOCK.get(id) ?? 0;
  return chapterOf(w) < required ? `Unlocks in Chapter ${required + 1}: ${CHAPTERS[required].name}.` : "";
}

// Floodplain is land within three tiles of edge-connected water, excluding
// isolated ponds. Rebuilt from terrain: a save needs no second river bitmap.
export function floodplain(w) {
  const n = w.w * w.h, water = new Uint8Array(n), mask = new Uint8Array(n), q = [];
  const push = i => { if (!water[i] && w.terrain[i] === TERRAIN.WATER) { water[i] = 1; q.push(i); } };
  for (let x = 0; x < w.w; x++) { push(x); push((w.h - 1) * w.w + x); }
  for (let y = 0; y < w.h; y++) { push(y * w.w); push(y * w.w + w.w - 1); }
  for (let k = 0; k < q.length; k++) {
    const i = q[k], x = i % w.w, y = Math.floor(i / w.w);
    if (x) push(i - 1); if (x + 1 < w.w) push(i + 1);
    if (y) push(i - w.w); if (y + 1 < w.h) push(i + w.w);
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      if (x + dx >= 0 && x + dx < w.w && y + dy >= 0 && y + dy < w.h) {
        const j = i + dx + dy * w.w;
        if (w.terrain[j] !== TERRAIN.WATER) mask[j] = 1;
      }
    }
  }
  return mask;
}

export function activeInfrastructure(w, i) {
  return served(w, i) && civicTiles(w, i).every(j => !w.burning[j] && !w.rubble[j] && !w.flooded[j]);
}

const INFRASTRUCTURE = {
  [CIVIC.DOCTOR]: "doctor", [CIVIC.HOSPITAL]: "hospital", [CIVIC.FARM]: "farm",
  [CIVIC.SANITATION]: "sanitation", [CIVIC.GARBAGE]: "garbage",
};

export function computeInfrastructure(w) {
  const n = w.w * w.h;
  const covers = { doctor: new Uint8Array(n), hospital: new Uint8Array(n), sanitation: new Uint8Array(n), garbage: new Uint8Array(n) };
  const counts = { doctor: 0, hospital: 0, farm: 0, sanitation: 0, garbage: 0 };
  const total = { ...counts };
  const dumps = [], depots = [];
  let seen;
  for (let i = 0; i < n; i++) {
    const kind = INFRASTRUCTURE[w.civic[i]];
    if (!kind) continue;
    total[kind]++;
    if (kind === "sanitation" || kind === "garbage") {
      const open = civicTiles(w, i).every(j => !w.burning[j] && !w.rubble[j] && !w.flooded[j]);
      const gates = open ? doorSearch(w, i, seen ??= new Uint8Array(n), { reach: 1 }).doors.filter(j => driveable(w, j)) : [];
      (kind === "sanitation" ? dumps : depots).push([i, gates]);
      if (gates.length) counts[kind]++;
      continue;
    }
    if (!activeInfrastructure(w, i)) continue;
    counts[kind]++;
    const paint = j => { covers[kind][j] = 1; };
    if (kind === "hospital") floodBudget(w, civicTiles(w, i), Math.ceil(n * KNOBS.KNOW_UNI_SHARE), paint);
    else if (kind === "doctor") forEachWithinAll(w, civicTiles(w, i), KNOBS.DOCTOR_RADIUS, paint);
  }
  let population = 0, housed = 0;
  for (const c of w.citizens) {
    if (c.dead) continue;
    population++;
    if (c.home < 0) continue;
    housed++;
  }
  const refuse = refusePlan(w, dumps, depots, covers, motorDoorsOf);
  const sanitation = counts.sanitation ? population : 0, garbage = refuse.served;
  // `farmFood` is what the fields grow; `food` adds Food assistance, which feeds mouths (arrivals, births, the
  // FOOD mood) but never passes a chapter — a town of paupers on aid with no farms is not a settlement that
  // "feeds 100 villagers" (hostile review 2026-09-13: the gate was passable with zero farms for §12 a head).
  const farmFood = counts.farm * farmYield(w);
  w.infrastructure = { counts, total, covers, population, housed, sanitation, garbage, refuse,
    sanitationShare: population ? sanitation / population : 1,
    garbageShare: population ? garbage / population : 1,
    farmFood, food: farmFood + foodSupport(w) };
  return w.infrastructure;
}

/**
 * FOOD ASSISTANCE COUNTS THE POOR, AND WHO IS POOR IS THE CLASS LAYER - which
 * is derived from the fields, and the fields pass is what calls the count
 * above. So the count above reads the class as it stood BEFORE this pass: last
 * month's in a tick, an empty layer on load (where every resident then counted
 * as poor: a hungry campaign town, loaded, said it had food for everyone -
 * the panel, the law report's shortfall and the FOOD hurt on every Inspect
 * card - until the first edit or month; review 2027-01-01). Whoever derives
 * the class calls this next. It assigns the one figure and keeps the object,
 * because four caches key on its identity (crossings, goods, signals, walks).
 */
export function recountFood(w) {
  const s = w.infrastructure;
  if (s) s.food = s.farmFood + foodSupport(w);
}

// Current home coverage determines care; one operating facility removes the
// citywide penalty even for residents outside its reach or without a home.
export function medicalLifespanModifier(w, home = -1) {
  const s = w.infrastructure;
  if (!s || s.counts.doctor + s.counts.hospital === 0) return -KNOBS.NO_MEDICAL_PENALTY;
  if (home < 0) return 0;
  const i = anchorOf(w, home);
  return s.covers.hospital[i] ? KNOBS.HOSPITAL_CARE : s.covers.doctor[i] ? KNOBS.DOCTOR_CARE : 0;
}

export function sanitationTick(w) {
  const p = w.flags.campaign;
  if (!p || p.chapter < CRISIS) return;
  const s = computeInfrastructure(w);
  if (graceLeft(w)>0) return;
  // One stream of refuse, including any treatment arrears from an old
  // save. Spare capacity clears older refuse on operating rounds.
  const old = p.waste + p.sewage;
  const cleared = Math.min(old, Math.floor(s.refuse.spare * s.garbageShare));
  p.waste = Math.min(KNOBS.WASTE_MAX_MONTHS * Math.max(1, s.population), old - cleared + s.population - s.garbage);
  p.sewage = 0;
}

export function graceLeft(w) {
  const p=w.flags.campaign;
  if (!p || p.chapter<CRISIS) return 0;
  const start=p.chapter===CRISIS ? p.entered : p.dates[CRISIS];
  return start==null ? 0 : Math.max(0,KNOBS.SANITATION_GRACE-(w.tick-start));
}

function linkedStops(w) {
  if (!w._hasStationDoors) return 0;
  let best=0;
  for (const line of railNetwork(w).lines) {
    const accessible=line.stations.filter(i=>w._stationDoors[i%w.rail.length]?.length);
    best=Math.max(best,accessible.length);
  }
  return best;
}

const byTruck=t=>Math.max(0,(t.delivered||0)-(t.walked||0));
const finished=w=>w.greatWork?.stage===WORK_STAGES.length-1;

// Both the simulation and the Charter read these tests. Looking at the
// Charter must never pay an award or count a shipment twice.
export function campaignGoals(w,chapter=w.flags.campaign.chapter) {
  const p=w.flags.campaign, ch=CHAPTERS[chapter], s=w.infrastructure;
  const goals=[];
  const add=(label,value,target,hint,unit="",max=false)=>{
    goals.push({label,value,target,hint,unit,max,met:max ? value<=target : value>=target && (unit!=="tiles" || target>0)});
  };
  const flag=(label,ok,hint)=>add(label,ok?1:0,1,hint,"flag");
  if (ch.target) {
    add("Residents",s.population,ch.target,chapter===0 ? "Zone light homes near the farms and the road." :
      "Add homes near jobs. Check demand, vacant homes and food capacity.");
    add("Farm capacity",s.farmFood,ch.target,
      "Place "+Math.ceil(ch.target/KNOBS.FARM_CAPACITY[chapter])+" working farms by roads on the riverbank. Each feeds "+KNOBS.FARM_CAPACITY[chapter]+".");
  }
  let bonus=false;
  const percent=(n,d)=>d ? Math.floor(1000*n/d)/10 : 0;
  if (chapter===0 || chapter===5) {
    add("Residents housed",percent(s.housed,s.population),90,"Zone homes near the road to house at least 90% of residents.","%");
    for (const key of ["water","power"]) {
      const service=w.utilities[key];
      add(key==="water"?"Water supply":"Power supply",service.supply,service.demand,
        key==="water" ? (chapter ? "Add wells or a pump." : "Each well supplies "+KNOBS.UTILITIES.well.capacity+" developed tiles.") :
          (chapter ? "Add generating capacity." : "Each wind turbine supplies "+KNOBS.UTILITIES.wind.capacity+" developed tiles."),"tiles");
    }
    bonus=s.counts.farm>=5;
  }
  if (chapter===1) {
    let shops=0,factories=0;
    for (const c of w.citizens) if (!c.dead && c.job>=0) {
      if (w.zone[c.job]===ZONE.C) shops++;
      if (w.zone[c.job]===ZONE.I) factories++;
    }
    add("Shop workers",shops,12,"Zone commercial lots near homes and keep shops supplied.");
    add("Factory workers",factories,20,"Zone industry along a road workers can reach.");
    bonus=byTruck(w.goods.totals)>0;
  }
  if (chapter===2) {
    flag("Medical care",s.counts.doctor,`Build a doctor’s office within ${KNOBS.ROAD_REACH} tiles of a road.`);
    let library=false;
    for (let i=w.civic.indexOf(CIVIC.LIBRARY);i>=0;i=w.civic.indexOf(CIVIC.LIBRARY,i+1))
      if (activeInfrastructure(w,i)) { library=true; break; }
    flag("Open library",library,"Give a library a clear route to the street.");
    add("Stops on one line",linkedStops(w),2,"Connect two stations by rail. Give both access to a road or footpath.");
    bonus=w.last?.census?.riders>0;
  }
  if (chapter===3) {
    let shops=0,supplied=0;
    for (const entry of Object.values(w.goods.inventory)) if (entry.type==="shop") {
      shops++;
      if (!entry.shortage) supplied++;
    }
    add("Goods hauled",p.freight,FREIGHT_GOAL,"Use a depot or warehouse. Truck deliveries and exports count from this chapter onward.");
    add("Shops supplied",percent(supplied,shops),60,
      "Meet monthly demand at 60% of shops. Keep suppliers and shops on connected routes.","%");
    bonus=w.goods.totals.railExports>0;
  }
  if (chapter===CRISIS) {
    flag("City dump",s.counts.sanitation,"Place a dump beside a road away from homes.");
    add("Garbage pickup",percent(s.garbage,s.population),100*KNOBS.SANITATION_GOAL,
      "Connect depots to the dump and keep homes within "+KNOBS.GARBAGE_STEPS+" road steps.","%");
    add("Waste backlog",p.waste+p.sewage,Math.floor(s.population*KNOBS.WASTE_GOAL),
      "Leave spare capacity on active pickup routes to clear old waste.","",true);
    bonus=s.counts.hospital>0;
  }
  if (chapter===5) {
    add("Garbage pickup",percent(s.garbage,s.population),85,"Keep 85% of residents on collection routes.","%");
    add("Treasury",w.cash,0,"Restore a non-negative treasury. Review taxes and upkeep in Budget.","cash");
    flag("Great Work site",w.greatWork,`Place the Great Work on a 13×13 site within ${KNOBS.ROAD_REACH} tiles of a road. The foundation costs §2,500.`);
    bonus=w.last?.census?.approval>=75;
  }
  return {goals,bonus};
}

export function progressionTick(w) {
  const p=w.flags.campaign;
  if (!p) {
    if (w.infrastructure?.total.garbage || w.infrastructure?.total.sanitation) computeInfrastructure(w);
    return [];
  }
  const s=computeInfrastructure(w);
  if (p.victory) return [];
  p.peak=Math.max(p.peak,s.population);
  p.births+=w.last?.births||0;
  p.deaths+=w.last?.deaths||0;
  // A city that finishes the whole monument while still trying to hold
  // its Metropolis targets earns the dedication on that very month too.
  if (finished(w)) {
    if (p.chapter!==FINAL) {
      p.chapter=FINAL;
      p.entered=w.tick;
      p.dates[FINAL]=w.tick;
      p.stable=0;
    }
    p.victory=dedication(w,s.population);
    return ["CAMPAIGN WON — The Great Work is complete. "+p.victory.builders+" builders are on the roll of honour. The city lives on."];
  }
  if (p.chapter===FINAL) return [];
  if (p.chapter===3) {
    const t=w.goods.totals;
    p.freight=Math.min(FREIGHT_GOAL,p.freight+byTruck(t)+(t.railExports||0)+(t.roadExports||0));
  }
  const ch=CHAPTERS[p.chapter], {goals,bonus}=campaignGoals(w), notices=[];
  if (bonus) {
    const message=payAssignment(w,CHAPTER_AWARD[p.chapter]);
    if (message) notices.push(message);
  }
  p.stable=goals.every(g=>g.met) ? p.stable+1 : 0;
  if (p.stable<ch.months) return notices;
  post(w,"charter",ch.grant);
  p.chapter++;
  p.stable=0;
  p.entered=w.tick+1;
  p.dates.push(p.entered);
  s.food+=s.counts.farm*farmYield(w)-s.farmFood;
  s.farmFood=s.counts.farm*farmYield(w);
  const next=CHAPTERS[p.chapter];
  notices.unshift("CHAPTER "+(p.chapter+1)+" — "+next.name.toUpperCase()+". §"+ch.grant+" charter grant. "+next.story);
  return notices;
}

export function campaignText(w) {
  const p=w.flags.campaign;
  if (!p) return "Free Play — all tools available.";
  const s=w.infrastructure, ch=CHAPTERS[p.chapter];
  const title=p.victory ? "Campaign won" : "Chapter "+(p.chapter+1)+"/"+CHAPTERS.length+" · "+ch.name;
  return title+" · Food for "+s.food+" · "+s.counts.farm+"/"+s.total.farm+" working farms × "+farmYield(w)+
    (s.food>s.farmFood ? " (+"+(s.food-s.farmFood)+" on aid)" : "")+
    (ch.target ? " · Held "+p.stable+"/"+ch.months+" months" : "");
}
