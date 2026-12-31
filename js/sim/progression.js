import { foodSupport } from './governance.js';
// Campaign state lives in flags, so saves, undo boundaries and replay share it.
import { CIVIC, TERRAIN, ZONE, civicTiles, anchorOf } from "./world.js";
import { served, doorSearch, motorDoorsOf } from "./fields.js";
import { driveable, refusePlan } from "./refuse.js";
import { forEachWithinAll, floodBudget } from "./reach.js";
import { KNOBS } from "./rules.js";

export const CHAPTERS = Object.freeze([
  { name: "The River Settlement", target: 100, story: "A road reaches the river. Lay out cottages and working farms; one farm feeds 25 villagers." },
  { name: "The Town", target: 400, story: "The settlement earns its name. Shops, workshops, police and cemeteries open; better tools and storage double each farm's harvest." },
  { name: "The City", target: 800, story: "Survival becomes civic life. Doctors’ offices, libraries, galleries, parks, zoos, pacification centres and high density are available. Irrigation doubles farm capacity." },
  { name: "The Sanitation Crisis", target: 1200, story: "Set a city dump away from homes. Connect it by road to neighborhood garbage depots. Trucks have six months before the backlog starts. Hospitals open and farm capacity doubles." },
  { name: "The Metropolis", target: null, story: "The river city has learned to care for itself. Mechanized farms support 400 villagers each. All tools are available, including the Great Work, a monument built by generations of residents." },
]);
// Anything absent here waits for the Metropolis (chapter 5). Trees, walls and Use are land tools, not civic
// progression, so they open with the road (hostile review 2026-09-13: the U key read "Unlocks in Chapter 5").
const UNLOCK = { parkingSpot: 2, parking: 2, publicParking: 2, parkingStrip: 2, well: 0, wind: 0, pump: 1, coal: 1, oil: 2, solar: 2, nuclear: 4,
  road: 0, footpath: 0, R: 0, market: 0, largeMarket: 4, farm: 0, fire: 0, inspect: 0, bulldoze: 0, tree: 0, bench: 0, flowers: 0, fountain: 0, grass: 0, dirt: 0, concrete: 0, wall: 0, use: 0,
  governor: 1, governance: 1, C: 1, I: 1, police: 1, interview: 1, collect: 1, cemetery: 1, doctor: 2, hospital: 3, library: 2, gallery: 2, park: 2, largePark: 2,
  zoo: 2, centre: 2, sanitation: 3, garbage: 3 };
export const chapterOf = w => w.flags?.campaign?.chapter ?? 4;
export const farmYield = w => KNOBS.FARM_CAPACITY[chapterOf(w)];
export function lockedReason(w, op) {
  if (!w.flags?.campaign) return "";
  if (["rate", "toggle", "cheat", "choice", "undo"].includes(op.kind)) return "";
  if (op.kind === "zone" && (op.density ?? 3) > 1) {
    const required = 2;
    if (chapterOf(w) < required) return `Heavy zoning unlocks in Chapter ${required + 1} · ${CHAPTERS[required].name}. Choose Light zoning.`;
  }
  // A HEAVY meat market waits for the Metropolis, as High meat did when it was a zone; a Light one is open from the start.
  if (op.kind === "market" && (op.density ?? 3) > 1 && chapterOf(w) < 4) return `A Heavy meat market unlocks in Chapter 5: ${CHAPTERS[4].name}. Use Light (H).`;
  const id = op.kind === "zone" ? ["", "R", "C", "I", "M"][op.zone] : op.kind;
  const required = UNLOCK[id] ?? 4;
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
  if (!p || p.chapter < 3) return;
  const s = computeInfrastructure(w);
  if (w.tick - p.entered < KNOBS.SANITATION_GRACE) return;
  // One stream of refuse, including any treatment arrears from an old
  // save. Spare capacity clears older refuse on operating rounds.
  const old = p.waste + p.sewage;
  const cleared = Math.min(old, Math.floor(s.refuse.spare * s.garbageShare));
  p.waste = Math.min(KNOBS.WASTE_MAX_MONTHS * Math.max(1, s.population), old - cleared + s.population - s.garbage);
  p.sewage = 0;
}

export function progressionTick(w) {
  const p = w.flags.campaign;
  if (!p) {
    // Free Play also needs up-to-date pickup routes after households move
    // or a flood closes a bridge between the field pass and the next draw.
    if (w.infrastructure?.total.garbage || w.infrastructure?.total.sanitation) computeInfrastructure(w);
    return [];
  }
  const s = computeInfrastructure(w), ch = CHAPTERS[p.chapter];
  if (!ch.target) return [];
  const clean = p.chapter !== 3 || (s.sanitationShare >= KNOBS.SANITATION_GOAL && s.garbageShare >= KNOBS.SANITATION_GOAL && p.waste + p.sewage <= s.population * KNOBS.WASTE_GOAL);
  // The farms must carry the chapter's TARGET, not the month's head-count: arrivals stop exactly at the food line,
  // so "food ≥ population" with four farms held only while the town sat at precisely 100 and any birth reset the
  // streak (22–38 months on the four farms the guide recommends; 10 with a fifth — hostile review 2026-09-13).
  const ready = s.population >= ch.target && s.farmFood >= ch.target && clean;
  p.stable = ready ? p.stable + 1 : 0;
  if (p.stable < KNOBS.CHAPTER_MONTHS) return [];
  p.chapter++; p.stable = 0; p.entered = w.tick + 1;
  return [`CHAPTER ${p.chapter + 1} — ${CHAPTERS[p.chapter].name.toUpperCase()}. ${CHAPTERS[p.chapter].story}`];
}

export function campaignText(w) {
  const p = w.flags.campaign;
  if (!p) return "Free Play — all tools available.";
  const s = computeInfrastructure(w), ch = CHAPTERS[p.chapter];
  let text = `Chapter ${p.chapter + 1}/5 · ${ch.name} · ${s.population}${ch.target ? ` / ${ch.target}` : ""} villagers · Food ${s.population} / ${s.food} supported · ${s.counts.farm}/${s.total.farm} working farms × ${farmYield(w)}${s.food > s.farmFood ? ` (+${s.food - s.farmFood} on aid)` : ""}`;
  if (ch.target) text += ` · Stable ${p.stable}/${KNOBS.CHAPTER_MONTHS} months`;
  if (p.chapter >= 3) text += ` · Dump ${s.counts.sanitation ? "open" : "needed"} · Pickups ${Math.round(s.garbageShare * 100)}% · Backlog ${Math.round(p.waste + p.sewage)} (goal ≤ ${Math.floor(s.population * KNOBS.WASTE_GOAL)})`;
  if (p.chapter === 3 && w.tick - p.entered < KNOBS.SANITATION_GRACE) text += ` · ${KNOBS.SANITATION_GRACE - (w.tick - p.entered)} months before waste accumulates`;
  return text;
}
