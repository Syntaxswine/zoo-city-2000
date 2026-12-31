import { policy, foodRecipient, oversightFactor } from './governance.js';
// justice.js — crime and punishment. SPEC §9c. Pure; imports cleanly in Node.
//
// The owner (2026-09-02): predation as part of crime; grey-market meat
// halls; a pacification centre where troublesome predators are fixed (no
// offspring, no interest in prey); prey pacified if caught in a crime; a 5%
// chance the police arrest the wrong animal; "crime should be weighted by
// unemployment, no jobs means hungry wolves"; the wrong animal "random based
// on proximity"; "it should be possible for prey to murder too, but just much
// less likely"; a fixed wolf may keep the counter; "multiple offenses should
// send the citizen to the meat market … a better first stop for prey".
//
// In tick order: RELEASES (the cells → home with a record; the centre → home
// FIXED), the KILLING (any adult may kill a neighbour, weighted), BURGLARY
// (where crime is high — no station needed; a burglary is not caused by
// having police, and the file opens either way because the file is the
// STREET's memory of it), the INVESTIGATION (every open file rolls once a
// month; the town's FORCE and the cover at the scene are the probability, and
// with no station in town no roll is made at all; 5% wrongful, random by
// proximity), the SENTENCE (lighter crimes: Zoo prison; murder or second
// theft: pacification; third theft or theft after pacification: meat hall),
// EXONERATION when the real one is taken.
//
// Determinism: every draw is from world.rng in this order, and nothing draws
// where nothing can happen (no open file → no roll; no hot lot → no burglary;
// KILL_P × Σ weights is drawn once a month wherever an adult lives).
// Every line names the animals and uses no pronoun — the sim has no sex.

import { KNOBS } from "./rules.js";
import { isRiskTaker, RISK_CRIME_WEIGHT } from "./risk.js";
import { ZONE, CIVIC, inBounds, absent, anchorOf, isMarket } from "./world.js";
import { useName } from "./use.js";
import { DIET_OF, isPredatorOf } from "./species.js";
import { post } from "./budget.js";
import { removeCitizen, holdFuneral, releaseJob } from "./citizens.js";
import { ageYears, isWorker } from "./census.js";
import { served, exposure } from "./fields.js";
import { reachFrom } from "./reach.js";
import { KIND, remember } from "./life.js";
import { hallReach, routeToHall, receiveMeat, streetSale } from "./meat.js";
import { sellerOf, streetExposure } from "./street.js";
import { CLASS, classAt, classOfCitizen, estateName } from "./wealth.js";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthName = (tick) => MONTHS[((tick % 12) + 12) % 12];
const nameOf = (c) => `${c.name} ${c.surname} (${c.species})`;
const at = (world, i) => `(${i % world.w},${(i / world.w) | 0})`;
const cheb = (world, a, b) => Math.max(Math.abs((a % world.w) - (b % world.w)), Math.abs(((a / world.w) | 0) - ((b / world.w) | 0)));
/** "(18,4)" — or "(18,4), the Greyback estate" when a mansion stands there (SPEC §9f); the coordinates stay first for play.mjs --when. */
const addressOf = (world, i) => { const e = estateName(world, i); return e ? `${at(world, i)}, ${e}` : at(world, i); };
/** How long a file is WORKED: a file from an affluent address runs CASE_MONTHS_RICH; everyone else's CASE_MONTHS (SPEC §9f). */
const caseMonthsOf = (f) => ((f.victimClass || 0) === CLASS.AFFLUENT ? KNOBS.CASE_MONTHS_RICH : KNOBS.CASE_MONTHS);

// A pedestrian struck in a pursuit can survive. The same violent-offence
// laws apply, without recording a killing or a predation.
export const VEHICULAR_ASSAULT = "vehicular assault";

/** Open a file at an incident: a crime stain for FILE_MONTHS, an investigation for CASE_MONTHS. */
export function openFile(world, { tile, culpritId, victimId = 0, cause, line = "", crime = KNOBS.FILE_CRIME, radius = KNOBS.FILE_RADIUS, victimClass = 0 }) {
  // `victimClass` (SPEC §9f): the class the burgled HOME's address attains this month, or the class at a killing's victim's home —
  // 0 for a shop, a works, a hall, a trespass. It is what "priority policing" reads: the arrest roll (arrestChance) and the case
  // length (caseMonthsOf). The owner: "this applies just to the home".
  // Written only when it is not 0: the file is SAVED under events, and a town whose files carry no class must hash as it did.
  const f = { tile, radius, crime, opened: world.tick, until: world.tick + KNOBS.FILE_MONTHS, culpritId, victimId, ...(victimClass ? { victimClass } : {}), cause, line, closed: false };
  world.events.files.push(f);
  return f;
}

/** One weighted draw over `items` with precomputed `weights`; null if the total is 0 (no draw). */
function weightedPick(world, items, weights) {
  let total = 0;
  for (const x of weights) total += x;
  if (total <= 0) return null;
  let r = world.rng.next() * total;
  for (let k = 0; k < items.length; k++) {
    r -= weights[k];
    if (r <= 0 && weights[k] > 0) return items[k];
  }
  for (let k = items.length - 1; k >= 0; k--) if (weights[k] > 0) return items[k];
  return null;
}

/** Adults whose home is within reach of `tile` — the flood, so a walled compound is out of a killer's reach; with their distances. */
function adultsWithin(world, tile, radius, skip = null) {
  const reach = reachFrom(world, tile, radius);
  const cands = [];
  const dists = [];
  for (const c of world.citizens) {
    if (c.dead || c.home < 0 || c === skip || absent(world, c)) continue;
    if (ageYears(world, c) < KNOBS.ADULT_AGE) continue;
    const d = reach(c.home);
    if (d < 0) continue;
    cands.push(c);
    dists.push(d);
  }
  return { cands, dists };
}

// Only weight the person who commits an offence. Victims and bystanders
// in the wrongful-arrest pool use their own, independent rules.
function offenderWeight(world, c, base) {
  return base && isRiskTaker(world, c.id) ? base * RISK_CRIME_WEIGHT : base;
}

/** The thief for a heist or a burglary at `lot`: any adult within reach, weighted — never a species gate. */
export function thiefPool(world, lot) {
  const { cands } = adultsWithin(world, lot, KNOBS.BURGLARY_RADIUS);
  const weights = cands.map((c) => {
    if (c.fixed) return 0;
    let w = 1;
    if (c.job < 0 && isWorker(world, c)) w *= KNOBS.THIEF_UNEMP;
    if (world.crime[c.home] > KNOBS.CRIME_HIGH) w *= KNOBS.THIEF_HOME_CRIME;
    w *= KNOBS.THIEF_SPECIES[c.species] || 1;
    w *= Math.pow(KNOBS.RECORD_WEIGHT, Math.min(3, c.record || 0));
    return offenderWeight(world, c, w);
  });
  const chosen=weightedPick(world, cands, weights);
  return chosen && foodRecipient(world,chosen) && world.rng.chance(.5) ? null : chosen;
}

// ---------------------------------------------------------------------------
// The killing
// ---------------------------------------------------------------------------

function baseKillWeight(world, c) {
  if (c.dead || c.home < 0 || c.fixed || absent(world, c) || ageYears(world, c) < KNOBS.ADULT_AGE) return 0;
  let w = KNOBS.KILL_DIET[DIET_OF[c.species]] || 0;
  if (c.job < 0 && isWorker(world, c)) w *= KNOBS.KILL_HUNGRY * (foodRecipient(world,c)?.5:1);
  // The market influence is a service route, not the four-tile smell. Rail
  // on this H route is free; a cut line or a hall beyond the walking limit is
  // no market at all. Full hooks cannot buy another body.
  if (hallReach(world, c.home, KNOBS.MEAT_ROAD, { space: true })) w *= world.events.licence ? KNOBS.KILL_MARKET_LICENSED : KNOBS.KILL_MARKET;
  // … and a seller is a buyer: where the street trade's smell reaches a home, the pull is a market's (street.js). Never
  // halved — nobody licenses the kerb.
  else if (world.streetDread?.[c.home] > 0) w *= KNOBS.KILL_MARKET;
  if (c.job >= 0 && isMarket(world.civic[c.job])) w *= KNOBS.KILL_STAFF;
  w *= 0.5 + world.crime[c.home] / 100;
  return w;
}

/** Relative weight when choosing the offender for an attempted killing. */
export function killWeight(world, c) {
  return offenderWeight(world, c, baseKillWeight(world, c));
}

function kill(world, killer, victim, notices) {
  const ev = world.events;
  const tick = world.tick;
  const victimHome = victim.home;
  const mourners = victim.friends.slice();
  const hh = world.hhById.get(victim.household);
  const family = hh ? hh.members.filter((id) => id !== victim.id) : [];
  const victimClass = classOfCitizen(world, victim); // the class at the victim's home, before removeCitizen scrubs it (SPEC §9f)
  const market = hallReach(world, killer.home, KNOBS.MEAT_ROAD, { space: true });
  const selectedHall = market?.hall ?? -1;
  // The sim publishes the exact selected two-layer path before deleting the
  // victim. The walker consumes it verbatim, including RIDE tags; it never
  // recomputes a road-only fiction for a free-rail route.
  const sackRoute = selectedHall >= 0 ? routeToHall(world, victimHome, selectedHall, KNOBS.MEAT_ROAD) : null;
  // A hall cannot buy a body its promised sack walker cannot physically
  // reach. KILL_MARKET still describes the killer's market influence, but
  // stock, cash and the transient trip all use the same victim-to-hall route.
  const hall = sackRoute ? selectedHall : -1;
  // No hall will take it — but a seller will, where the street trade reaches the killer (street.js): sold off the kerb
  // the same month, killed and eaten, no stock and no cut.
  const kerb = hall < 0 && (!!sellerOf(world, killer.id) || world.streetDread?.[killer.home] > 0);
  const homeRoute = hall >= 0 ? market : null;
  (world.predations || (world.predations = [])).push({
    killer: killer.id, killerHome: killer.home, victimHome, hall,
    marketPath: market ? Array.from(market.path) : null,
    sackPath: sackRoute ? Array.from(sackRoute.path) : null,
    homePath: homeRoute ? Array.from(homeRoute.path) : null,
    victim: { id: victim.id, species: victim.species, age: ageYears(world, victim), name: nameOf(victim) },
  });
  remember(world, killer, KIND.KILLED, victim.id);
  removeCitizen(world, victim, "killed");
  holdFuneral(world, mourners, null);
  for (const id of family) { const o = world.byId.get(id); if (o) o.grief = tick + 12; }
  ev.active.push({ id: "fear", until: tick + KNOBS.FEAR_MONTHS, moodBySpecies: { [victim.species]: -KNOBS.FEAR_MOOD } });
  if (hall >= 0 && receiveMeat(world, hall, "killed", 1)) post(world, "cut", KNOBS.MEAT_PRICE);
  else if (kerb) streetSale(world);
  post(world, "inquest", -Math.min(KNOBS.INQUEST, Math.max(0, world.cash)));
  ev.killings++;
  const jobless = killer.job < 0 && isWorker(world, killer);
  const since = jobless ? `, out of work since ${monthName(tick - Math.min(tick, killer.jobless || 0))}` : "";
  const bought = hall >= 0 ? `; the meat hall at ${at(world, hall)} had ${victim.species} on Tuesday` : kerb ? `; there was ${victim.species} off the kerb by Tuesday` : "";
  const wake = mourners.length >= 3 ? ` ${mourners.length} friends held a wake.` : "";
  const line = `KILLING — ${nameOf(victim)} did not come home to ${addressOf(world, victimHome)}. ${nameOf(killer)} of ${at(world, killer.home)}${since} was seen on the street${bought}.${wake}`;
  openFile(world, { tile: victimHome, culpritId: killer.id, victimId: victim.id, cause: "killing", line, victimClass });
  ev.log.push({ t: tick, id: "killing", line, links: [victim.id, killer.id] });
  notices.push(line);
}

/** Base rate for this month. KILL_P = 1/killTotal forces one attempt. */
export function killTotal(world) {
  let total = 0;
  for (const c of world.citizens) total += baseKillWeight(world, c);
  return total;
}

export function killingTick(world, cen, notices) {
  const cs = world.citizens;
  if (!cs.length) return;
  const ws = new Float64Array(cs.length);
  // Preserve the attempt rate even if a whole district takes risks.
  // Calculate expensive market access just once per eligible resident.
  let rate = 0, total = 0;
  for (let k = 0; k < cs.length; k++) {
    const base = baseKillWeight(world, cs[k]);
    rate += base;
    ws[k] = offenderWeight(world, cs[k], base);
    total += ws[k];
  }
  if (rate <= 0) return;
  const k = Math.floor(KNOBS.KILL_P * rate + world.rng.next());
  for (let j = 0; j < k; j++) {
    let r = world.rng.next() * total;
    let killer = null;
    for (let i = 0; i < cs.length; i++) { r -= ws[i]; if (r <= 0 && ws[i] > 0) { killer = cs[i]; break; } }
    if (!killer || killer.dead) continue;
    const cands = [];
    const vw = [];
    const reach = reachFrom(world, killer.home, KNOBS.KILL_RADIUS); // a wall between them is out of reach
    // THE HAZARD WALKS (street.js): a seller works its pitch, so prey whose walk passes within a tile of it are within
    // its reach wherever they live.
    const pitch = sellerOf(world, killer.id)?.pitch ?? -1;
    let pitchNear = null;
    if (pitch >= 0) {
      pitchNear = new Uint8Array(world.w * world.h);
      const px = pitch % world.w, py = (pitch / world.w) | 0;
      for (let y = Math.max(0, py - 1); y <= Math.min(world.h - 1, py + 1); y++) for (let x = Math.max(0, px - 1); x <= Math.min(world.w - 1, px + 1); x++) pitchNear[y * world.w + x] = 1;
    }
    for (const v of cs) {
      if (v.dead || v.home < 0 || v === killer || v.household === killer.household || absent(world, v)) continue;
      if (ageYears(world, v) < KNOBS.ADULT_AGE) continue;
      if (reach(v.home) < 0 && !(pitchNear && streetExposure(world, v, pitchNear))) continue;
      let wt = isPredatorOf(killer.species, v.species) ? 1 : KNOBS.KILL_OTHER;
      // Exposure on the way: a walk past a pitch this month raises the weight, ×(1 + tiles near it, capped).
      const exposed = streetExposure(world, v);
      if (exposed) wt *= 1 + exposed;
      let bridged = v.friends.includes(killer.id);
      if (!bridged) for (const f of v.friends) { const o = world.byId.get(f); if (o && o.species === killer.species) { bridged = true; break; } }
      if (bridged) wt *= KNOBS.KILL_BRIDGE;
      cands.push(v);
      vw.push(wt);
    }
    const victim = weightedPick(world, cands, vw);
    if (!victim) continue;
    kill(world, killer, victim, notices);
  }
}

// ---------------------------------------------------------------------------
// Burglary — prey have to be able to be caught in a crime
// ---------------------------------------------------------------------------

export function burglaryTick(world, cen, notices) {
  // A burglary is not caused by having police. Until session 8 this returned
  // early when the town had no station ("nobody to file it"), so the FIRST
  // station a mayor built did not reduce crime, it invented it: serviceprobe
  // measured 6 files in forty years at zero stations against 116 at one, and
  // 8.3% of lots hot against 18.6%. The crime happens either way now; what a
  // station buys is somebody looking for who did it.
  const n = world.w * world.h;
  const hot = [];
  for (let i = 0; i < n; i++) if (world.tier[i] > 0 && !world.rubble[i] && !world.burning[i] && world.crime[i] > KNOBS.CRIME_HIGH) hot.push(i);
  if (!hot.length) return;
  const p = Math.min(KNOBS.BURGLARY_MAX, KNOBS.BURGLARY_P * hot.length);
  if (!world.rng.chance(p)) return;
  const lot = world.rng.pick(hot);
  // A squad at the chosen address deters the attempt. Picking first
  // avoids redirecting it to an unguarded neighbour and only checks
  // the fleet on months when a burglary would actually occur.
  const address = anchorOf(world,lot);
  if (world.responses.some(r=>r.kind==="police" && r.phase==="scene" && anchorOf(world,r.target)===address)) return;
  const thief = thiefPool(world, lot);
  if (!thief) return;
  const market = isMarket(world.civic[lot]);
  const tier = market ? KNOBS.MARKET_TIER[world.tier[lot]] : world.tier[lot]; // a market is robbed like the storeys it stands for
  const loss = KNOBS.BURGLARY_LOSS * tier;
  post(world, "theft", -Math.min(loss, Math.max(0, world.cash)));
  const z = world.zone[lot];
  // The victim's CLASS (SPEC §9f): the class of a burgled HOME's address this month — a shop, a works or a hall has no class (the
  // owner's scope is the home; shops have no owners yet). An affluent address's file is worked longer and harder, and the line says so.
  const victimClass = z === ZONE.R ? classAt(world, lot) : 0;
  const where = z === ZONE.R ? `broke into the house at ${addressOf(world, lot)}` : z === ZONE.C ? `walked out of the shop at ${at(world, lot)} with §${loss} of stock` : market ? `left the meat market at ${at(world, lot)} with §${loss} of stock` : `took §${loss} of copper off the works at ${at(world, lot)}`;
  // The file opens either way: it is the STREET's memory of the burglary, not
  // the paperwork's, and a street does not forget faster for want of a desk
  // sergeant. Whether anyone WORKS it is filesTick's question.
  const filed = victimClass === CLASS.AFFLUENT ? `A file is open for ${KNOBS.CASE_MONTHS_RICH} months; a theft from the affluent takes priority.` : "A file is open for six months.";
  const line = `BURGLARY — ${nameOf(thief)} ${where}. ${cen.policeStations ? filed : "There is no station in town; the street remembers it and nobody comes looking."}`;
  openFile(world, { tile: lot, culpritId: thief.id, cause: "burglary", line, victimClass });
  markBurgled(world, lot);
  world.events.log.push({ t: world.tick, id: "burglary", line, links: [thief.id] });
  notices.push(line);
}

/**
 * Everyone who lives at the address that was broken into is a victim, for good.
 *
 * Until now a burglary had no victim at all: it moved the treasury and named a
 * thief, and the animals whose door was forced were not told. The flag is
 * permanent and SAVED rather than read back off the life ring, because
 * `remember` keeps the first two events and a rolling last ten (life.js
 * LIFE_MAX) — a burglary at thirty is evicted by an ordinary life and the
 * victim would quietly stop being one.
 *
 * Scope is the ADDRESS, not the block. Marking every adult on the burgled
 * BLOCK reaches 44-53% of the town's living adults, which is most of it. This
 * rule — everyone living at the lot that was broken into — reaches
 * 9.5-12.5% (measured on THIS rule, 3 seeds x 30y with stations: 135/1364,
 * 158/1261, 125/1322). The proposal quoted 5.3-6.5%, but that was a different
 * rule: ONE household per burglary, picked from the block by (tick + lot) % n.
 * A tier-3 lot holds several households and all of them had their door forced,
 * so picking one of them by arithmetic is a fiction; the address is the fact.
 * Nobody is skipped for
 * being in the cells — a house is burgled whether or not its animals are home.
 * A shop, works or hall has nobody living there and marks nobody, so this asks
 * who lives here rather than checking the zone.
 */
function markBurgled(world, lot) {
  lot = anchorOf(world, lot);
  for (const c of world.citizens) {
    if (c.dead || c.home !== lot || c.burgled) continue;
    if (ageYears(world, c) < KNOBS.ADULT_AGE) continue;
    c.burgled = true;
    remember(world, c, KIND.BURGLED, lot);
  }
}

// ---------------------------------------------------------------------------
// The file, the arrest, the wrongful 5%, the sentence
// ---------------------------------------------------------------------------

/** The wrong animal: any adult within WRONGFUL_RADIUS of the file, weighted by closeness — no species weight at all. */
function pickWrongful(world, f, culprit) {
  const { cands, dists } = adultsWithin(world, f.tile, KNOBS.WRONGFUL_RADIUS, culprit);
  const weights = dists.map((d) => 1 / (1 + d));
  const chosen=weightedPick(world, cands, weights);
  return chosen && foodRecipient(world,chosen) && world.rng.chance(.5) ? null : chosen;
}

/** Beds taken at a centre — counted, never stored. */
export function bedsAt(world, i) {
  let n = 0;
  for (const c of world.citizens) if (!c.dead && c.heldAt === i && (c.held || 0) > world.tick) n++;
  return n;
}

/** The nearest matching custody building with road access and a free bed, or −1. */
function custodyWithBed(world, from, kind) {
  const n = world.w * world.h;
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < n; i++) {
    if (world.civic[i] !== kind || !served(world, i)) continue;
    if (bedsAt(world, i) >= (kind === CIVIC.ZOO ? KNOBS.ZOO_BEDS : KNOBS.CENTRE_BEDS)) continue;
    const d = from >= 0 ? cheb(world, from, i) : 0;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

/** The camera nearest this scene, or -1: the one the IDENTIFIED line names. Deterministic, no draw — the first at the smallest Chebyshev distance. */
function nearestCamera(world, tile) {
  const reach = KNOBS.CAM_REACH + KNOBS.ROAD_REACH;
  const tx = tile % world.w;
  const ty = (tile / world.w) | 0;
  for (let r = 0; r <= reach; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const xx = tx + dx;
      const yy = ty + dy;
      if (!inBounds(world, xx, yy)) continue;
      const j = yy * world.w + xx;
      if (world.cam[j]) return j;
    }
  }
  return -1;
}

/** The wrongful arrest still standing for this file, if there is one: same culprit, same scene, same cause, not yet put right. */
function standingWrongful(world, f) {
  for (const a of world.events.arrests) {
    if (a.wrongful && !a.exonerated && a.culpritId === f.culpritId && a.tile === f.tile && a.cause === f.cause) return a;
  }
  return null;
}

function exonerate(world, culprit, notices) {
  const ev = world.events;
  for (const a of ev.arrests) {
    if (!a.wrongful || a.exonerated || a.culpritId !== culprit.id) continue;
    a.exonerated = true;
    ev.justice.exonerated++;
    post(world, "compensation", -Math.min(KNOBS.COMPENSATION, Math.max(0, world.cash)));
    ev.active.push({ id: "namedMood", until: world.tick + KNOBS.NAMED_MONTHS, moodBoost: -KNOBS.NAMED_MOOD });
    const wronged = world.byId.get(a.citizenId);
    if (wronged) {
      wronged.exonerated = true;
      wronged.record = Math.max(0, (wronged.record || 0) - 1);
      if (["burglary", "theft"].includes(a.cause)) wronged.thefts = Math.max(0, (wronged.thefts || 0) - 1);
      // Only this conviction can release its custody, never a later sentence or pen.
      const latest = ev.arrests.findLast(row => row.citizenId === wronged.id);
      if (!wronged.pen && (wronged.held || 0) > world.tick && latest === a) { wronged.held = 0; wronged.heldAt = -1; }
      remember(world, wronged, KIND.EXONERATED, a.cause);
    }
    const first = a.name.split(" ")[0];
    const tail = wronged ? ((wronged.held || 0) > world.tick ? "The wrongful conviction is cleared; a separate sentence remains in force." : wronged.fixed ? `There is no way to unfix ${first}.` : `${first} is free; the wrongful conviction is cleared.`) : `${first} was sold; there is no way to unsell anyone.`;
    const line = `EXONERATED — ${a.name} was the wrong animal; ${nameOf(culprit)} was taken in today for the same ${a.cause}. The city pays §${KNOBS.COMPENSATION}. ${tail}`;
    ev.log.push({ t: world.tick, id: "exonerated", line, links: [...new Set([a.citizenId, culprit.id])] });
    notices.push(line);
  }
}

/**
 * Resolve the sentence and available destination without modifying the city. The sentence
 * table: lighter crimes → zoo prison; murder / second theft → centre;
 * third theft or theft after pacification → meat hall. No destination
 * with capacity leaves the case open, without recording a conviction.
 */
export function sentenceFor(world, f, c, opts = {}) {
  const theft = f.cause === "burglary" || f.cause === "theft";
  const thefts = (c.thefts || 0) + (theft ? 1 : 0);
  const murder = f.cause === "killing" || f.cause === "murder" || f.cause === VEHICULAR_ASSAULT;
  // THE OWNER'S STEP (SPEC §9f): "any theft from the ultrawealthy gets … one step harsher punishment" — "yes harsher punishment".
  // One step up the table for a theft from an affluent address — a first theft goes to the centre, a second to the hall — and
  // murder of the affluent, already the centre, becomes the hall. The counter records what happened (thefts); the step is on the SENTENCE.
  const harsher = !policy(world,'equalTreatment') && (f.victimClass || 0) === CLASS.AFFLUENT && (theft || murder);
  const steps = thefts;
  const key=(theft&&steps>=3)||(theft&&c.fixed)?'persistentSentence':murder?'violentSentence':theft&&steps===2?'repeatSentence':'minorSentence';
  let sentence=opts.sentence||policy(world,key);
  if(!opts.sentence&&harsher)sentence=['zoo','centre','hall'][Math.min(2,['zoo','centre','hall'].indexOf(sentence)+1)];
  if(sentence==='hall'&&policy(world,'meatTrade')==='prohibited')sentence='zoo';
  const market = sentence === "hall" ? hallReach(world, c.home, KNOBS.MEAT_ROAD, { space: true }) : null;
  const destination = sentence === "hall" ? market?.hall ?? -1 : custodyWithBed(world, c.home, sentence === "zoo" ? CIVIC.ZOO : CIVIC.CENTRE);
  return { theft, thefts, murder, harsher, sentence, destination };
}

/** Convict `c` for file `f`, preserving custody, family, ledger and case consequences. */
export function arrest(world, f, c, wrongful, notices, opts = {}) {
  const ev = world.events;
  const tick = world.tick;
  const { theft, thefts, murder, harsher, sentence, destination } = sentenceFor(world, f, c, opts);
  if (destination < 0) {
    // A missing/full building never becomes an invisible prison or a different sentence.
    // Keep the case open; the ordinary case clock and future arrests still apply.
    const waiting = sentence === "hall" ? "a reachable meat hall with capacity" : sentence === "centre" ? "a pacification centre with a free bed" : "a zoo prison with a free bed";
    if (f.waitingFor !== sentence) {
      f.waitingFor = sentence;
      const line = `CASE WAITING — ${nameOf(c)}'s ${f.cause} case needs ${waiting}.`;
      ev.log.push({ t: tick, id: "arrest", line, links: [c.id] });
      notices.push(line);
    }
    return null;
  }
  if (!wrongful) f.closed = true;
  delete f.waitingFor;
  const culprit = world.byId.get(f.culpritId);
  c.record = (c.record || 0) + 1;
  if (theft) c.thefts = thefts;
  remember(world, c, KIND.ARRESTED, f.cause);
  const minor = f.cause === "trespass" || f.cause === "street trade"; // a seller stopped at the kerb is sentenced as a trespasser (street.js)
  if (wrongful) { c.wrongful = true; c.wrongedBy = f.culpritId; ev.justice.wrongful++; }
  ev.arrests.push({ tick, tile: f.tile, citizenId: c.id, name: nameOf(c), culpritId: f.culpritId, culpritName: culprit ? nameOf(culprit) : "", wrongful, cause: f.cause, exonerated: false, hard: !!opts.minor && !minor });
  if (ev.arrests.length > 200) ev.arrests.splice(0, ev.arrests.length - 200);
  if (!wrongful) exonerate(world, c, notices);
  const why = opts.ordered ? "by the mayor's collection order" : `for the ${f.cause} at ${addressOf(world, f.tile)}`;
  const still = wrongful && culprit && !culprit.dead ? ` ${nameOf(culprit)} is still at ${at(world, culprit.home)}.` : "";
  const tail = wrongful ? ` ${c.name} was at home on Tuesday; it was the wrong animal.${still}` : "";
  const home = c.home;
  let line;
  releaseJob(world, c);
  if (sentence === "hall") {
    const hh = world.hhById.get(c.household);
    const family = hh ? hh.members.filter(id => id !== c.id) : [];
    removeCitizen(world, c, "sold");
    for (const id of family) { const o = world.byId.get(id); if (o) o.grief = tick + 12; }
    post(world, "cut", KNOBS.SOLD_PRICE);
    receiveMeat(world, destination, "convicted", 1);
    ev.justice.sold++;
    const because = opts.ordered ? "The collection sentence was the meat hall." :
      world.events.governance ? "The city’s sentencing law permits sale for this offence." :
      f.cause === VEHICULAR_ASSAULT ? "The affluent pedestrian’s case carried a harsher sentence." :
      murder ? "Murder of the affluent." : thefts >= 3 ? "Third theft." :
      c.fixed ? "An offence after pacification." : "A second theft from the affluent.";
    line = `SOLD — ${nameOf(c)} was convicted ${why} and sold at the meat hall at ${at(world, destination)}. ${because}${tail}`;
  } else {
    const months = sentence === "centre" ? KNOBS.PACIFY_MONTHS : minor ? KNOBS.TRESPASS_MONTHS : KNOBS.CELLS_MONTHS;
    c.held = tick + months;
    c.heldAt = destination;
    if (sentence === "centre") {
      ev.justice.takenIn++;
      line = `TAKEN IN — ${nameOf(c)} went from ${at(world, home)} to the Pacification Centre at ${at(world, destination)} ${why}. ${months} months.${harsher && theft && thefts === 1 ? " A first theft from the affluent: one step harsher." : ""}${tail}`;
    } else {
      ev.justice.cells++;
      if (f.cause === "trespass") ev.justice.trespass++;
      else if (f.cause === "street trade") ev.justice.street = (ev.justice.street || 0) + 1;
      line = `CELLS — ${nameOf(c)} is in the Zoo prison at ${at(world, destination)} until ${monthName(tick + months)} ${why}.${tail}`;
    }
  }
  const links = [...new Set([c.id, wrongful ? culprit?.id : null].filter(Number.isInteger))];
  ev.log.push({ t: tick, id: "arrest", line, links });
  notices.push(line);
  return line;
}

/**
 * The probability this month's roll on file `f` is made against — ONE function,
 * so the suite pins the number and not a copy of the formula. 0 with no force
 * in town (no roll is made at all). The class at the victim's address adds
 * ARREST_PRIORITY (SPEC §9f): the owner's "priority policing", as probability.
 */
export function arrestChance(world, cen, f, culprit) {
  const force = Math.min(1, cen.policeStations / KNOBS.ARREST_FORCE_N);
  if (force <= 0) return 0;
  const cov = world.camCov[f.tile] / KNOBS.CAM_EFFECT;
  const p = KNOBS.ARREST_BASE + KNOBS.ARREST_FORCE * force + KNOBS.ARREST_COVER * world.policeCov[f.tile] / KNOBS.POLICE_EFFECT + KNOBS.CAM_ARREST * cov + KNOBS.ARREST_PRIOR * (culprit.record || 0)
    + KNOBS.ARREST_PRIORITY[f.victimClass || 0] + (f.squadArrived===world.tick ? KNOBS.SQUAD_ARREST : 0);
  return Math.min(0.95, p);
}

export function filesTick(world, cen, notices) {
  const ev = world.events;
  const tick = world.tick;
  for (const f of ev.files) {
    if (f.closed) continue;
    const culprit = world.byId.get(f.culpritId);
    if (!culprit || culprit.dead) { f.closed = true; continue; }
    const caseMonths = caseMonthsOf(f); // an estate's file does not go cold while a cottage's does (SPEC §9f)
    if (tick >= f.opened + caseMonths) {
      f.closed = true;
      ev.justice.cold++;
      // A killing or vehicular assault going cold is a headline. A
      // burglary going cold is the record, not the news: it printed nothing at
      // all until session 8, so a mayor watched 101 of 116 files die in silence
      // and concluded, correctly, that nothing was being done. The line does
      // not start with a flashing prefix, so it lands in the reader and not
      // over the map.
      // "closed without an arrest" was true only while a wrongful arrest closed
      // the file. Now that one does not, a file can go cold with somebody
      // already serving its sentence, and the line has to say so. Derived from
      // the arrest record rather than flagged on the file, so it cannot go stale.
      const wrong = standingWrongful(world, f);
      const headline = f.cause === "killing" || f.cause === VEHICULAR_ASSAULT;
      const line = wrong
        ? (headline
          ? `COLD — the file on the ${f.cause} at ${at(world, f.tile)} closed after ${caseMonths} months. ${wrong.name} was wrongly convicted for it. ${nameOf(culprit)} is still at ${at(world, culprit.home)}.`
          : `The file on the ${f.cause} at ${at(world, f.tile)} closed after ${caseMonths} months. ${wrong.name} was wrongly convicted for it and ${nameOf(culprit)} was never charged.`)
        : (headline
          ? `COLD — the file on the ${f.cause} at ${at(world, f.tile)} closed without an arrest. ${nameOf(culprit)} is still at ${at(world, culprit.home)}.`
          : `The file on the ${f.cause} at ${at(world, f.tile)} closed after ${caseMonths} months. ${nameOf(culprit)} was never charged.`);
      ev.log.push({ t: tick, id: "cold", line, links: [culprit.id] });
      notices.push(line);
      continue;
    }
    if (tick <= f.opened || absent(world, culprit)) continue;
    // No station in town, nobody works it: the file lies open, stains the
    // street for FILE_MONTHS and goes cold. Every other town has a FORCE, and
    // the force works the case wherever it happened — reading only the scene's
    // cover made the cover term almost always zero, because a burglary picks a
    // lot with crime above CRIME_HIGH and crime is high exactly where the
    // police are not (97.4% of scenes dark at one station, 44.8% at four).
    const force = Math.min(1, cen.policeStations / KNOBS.ARREST_FORCE_N);
    if (force <= 0) continue;
    // THE CAMERA'S WHOLE EFFECT IS THIS ONE TERM, and it is here and nowhere
    // else. It is not in computeCrime, in land value, in the burglary rate, in
    // the killing weight or in a hall's dread — a camera SOLVES and never
    // deters, which is the owner's ruling and, as it happens, what the
    // evidence on real ALPR says. The `force` gate above is untouched: with no
    // station there is no roll at all, so a network without a police force
    // does exactly nothing, however much of the town it covers.
    const cov = world.camCov[f.tile] / KNOBS.CAM_EFFECT;
    // … plus the victim's class (SPEC §9f): arrestChance is the ONE formula the roll is made against.
    const p = arrestChance(world, cen, f, culprit);
    if (!world.rng.chance(p)) continue;
    // The same single draw it always was — the knob moves the threshold, not
    // the number of times the die is thrown.
    let wrongful = world.rng.chance((KNOBS.WRONGFUL_P + KNOBS.CAM_WRONGFUL * cov) * oversightFactor(world));
    let target = culprit;
    if (wrongful) {
      const t = pickWrongful(world, f, culprit);
      if (t) target = t;
      else wrongful = false;
    }
    if (cov > 0) {
      const eye = nearestCamera(world, f.tile);
      const months = tick - f.opened;
      // It does not say "closed": a wrongful arrest leaves the file open, and
      // the town does not know which kind it has just made.
      const line = `IDENTIFIED — the camera${eye >= 0 ? ` at ${at(world, eye)}` : ""} puts ${nameOf(target)} at the ${f.cause} at ${at(world, f.tile)}, ${months} month${months === 1 ? "" : "s"} after it happened.`;
      ev.log.push({ t: tick, id: "identified", line, links: [target.id] });
      notices.push(line);
    }
    arrest(world, f, target, wrongful, notices);
  }
  ev.files = ev.files.filter((f) => f.until > tick);
}

// ---------------------------------------------------------------------------
// Custody expires
// ---------------------------------------------------------------------------

export function custodyTick(world, notices) {
  const ev = world.events;
  const tick = world.tick;
  for (const c of world.citizens) {
    // Pens mature in meat.penMaturityTick before justice. Keep this guard so
    // a direct custody tick can never turn a penned cub into an ordinary
    // released inmate at the exact expiry month.
    if (c.dead || c.pen || !c.held || c.held > tick) continue;
    const fromCentre = c.heldAt >= 0 && world.civic[c.heldAt] === CIVIC.CENTRE;
    c.held = 0;
    c.heldAt = -1;
    let line;
    if (fromCentre) {
      c.fixed = true;
      remember(world, c, KIND.FIXED);
      ev.justice.pacified++;
      const hh = world.hhById.get(c.household);
      if (hh) for (const id of hh.members) { const o = world.byId.get(id); if (o && o !== c) { o.moodPenalty = -KNOBS.RETURN_MOOD; o.moodPenaltyUntil = tick + KNOBS.RETURN_MONTHS; } }
      line = `HOME — ${nameOf(c)} is back at ${at(world, c.home)} from the centre, fixed. There will be no more ${c.surname} litters from that house.`;
    } else {
      line = `RELEASED — ${nameOf(c)} is home at ${at(world, c.home)} with a record.`;
    }
    ev.log.push({ t: tick, id: fromCentre ? "home" : "released", line, links: [c.id] });
    notices.push(line);
  }
}

/** One month of crime and punishment, after the events roll and before compact. */
/**
 * Trespass (SPEC §9c; the owner: "citizens could get arrested for being in
 * the wrong section if the road is not zoned for multi use"): each month,
 * every adult with exposure — forbidden walking tiles on the commute, or a
 * forbidding home or job — is stopped with probability p (fields.exposure:
 * no police cover, no arrest). The stop is on the spot: a file opened and
 * closed in the same call, never wrongful. Draws only where p > 0.
 */
export function trespassTick(world, cen, notices) {
  for (const c of world.citizens) {
    if (c.dead || c.home < 0 || absent(world, c)) continue;
    if (ageYears(world, c) < KNOBS.ADULT_AGE) continue;
    const x = exposure(world, c);
    if (x.p <= 0) continue;
    if (!world.rng.chance(x.p)) continue;
    const f = openFile(world, { tile: x.tile, culpritId: c.id, cause: "trespass", crime: KNOBS.TRESPASS_CRIME, radius: 1 });
    arrest(world, f, c, false, notices, { minor: true });
  }
}

/**
 * THE STREET TRADE's stop (street.js): a seller at a pitch the police cover, taken like a trespasser — the file opened
 * and closed on the spot, a month in the Zoo prison, the record up. A month on the kerb is STREET_STOP_E tiles of
 * trespass exposure. No cover, no stop: as for trespass, nobody is looking.
 */
export function streetStopTick(world, cen, notices) {
  for (const s of world.street?.sellers || []) {
    const c = world.byId.get(s.id);
    if (!c || c.dead || c.home < 0 || absent(world, c)) continue;
    const cov = world.policeCov[s.pitch];
    if (!cov) continue;
    const p = Math.min(KNOBS.TRESPASS_MAX, KNOBS.TRESPASS_P * KNOBS.STREET_STOP_E * cov / KNOBS.POLICE_EFFECT);
    if (!world.rng.chance(p)) continue;
    const f = openFile(world, { tile: s.pitch, culpritId: c.id, cause: "street trade", crime: KNOBS.TRESPASS_CRIME, radius: 1 });
    arrest(world, f, c, false, notices, { minor: true });
  }
}

export function justiceTick(world, cen) {
  const notices = [];
  custodyTick(world, notices);
  killingTick(world, cen, notices);
  burglaryTick(world, cen, notices);
  trespassTick(world, cen, notices);
  streetStopTick(world, cen, notices);
  filesTick(world, cen, notices);
  return notices;
}
