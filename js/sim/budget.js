import { governanceCosts, policy } from './governance.js';
// budget.js — the ONLY place cash changes. SPEC §0.3, §8.
//
// `post(world, kind, amount)` rounds to whole §, adds to cash and to the
// per-kind ledger. `check.mjs` asserts cash === START_CASH + Σ ledger and
// greps js/ for any other `cash +=` / `cash -=` / `cash =`. The Options
// cheat is no exception: its GIVE ME CASH button is an op (ops.js) that
// posts under "cheat", so the ledger always says how much came that way.

import { KNOBS } from "./rules.js";
import { ZONE, CIVIC, ROAD, TERRAIN, isStation, isPart, isMarket } from "./world.js";
import { classOfCitizen } from "./wealth.js";

export function post(world, kind, amount) {
  const a = Math.round(amount);
  if (!Number.isFinite(a)) throw new Error(`budget.post(${kind}): not a number`);
  world.cash += a;
  world.ledger[kind] = (world.ledger[kind] || 0) + a;
  return a;
}

// Use a full year of receipts for the estimate. One busy month shouldn't
// multiply the takings by twelve. Demolished public parking leaves the forecast.
export function paidVisits(world, site) {
  let visits=0;
  for (const month of world.meterVisits) for (const i of month) {
    const active=world.civic[i]===CIVIC.PARKING_STRIP || world.civic[i]===CIVIC.PUBLIC_PARKING;
    if (site===undefined ? active : i===site) visits++;
  }
  return visits;
}

/** Yearly income and upkeep from the current state (integers). */
export function yearlyFigures(world) {
  const { citizens, rates } = world;
  let baseR = 0;
  // WEALTH (SPEC §9f): the R base by the household's class, × TAX_CLASS [1, 2, 5] — a few animals paying a large share, and the
  // Budget and Census tabs print the share. A town with no class multiplies every animal by 1 and books what it always did.
  const baseByClass = [0, 0, 0];
  for (const c of citizens) {
    if (c.home < 0) continue;
    const k = classOfCitizen(world, c);
    const base = (0.5 + world.lv[c.home] / 100) * KNOBS.TAX_CLASS[k];
    baseR += base;
    baseByClass[k] += base;
  }
  const taxByClass = baseByClass.map((b) => Math.round(rates.R * b * KNOBS.TAX_R_PER_CITIZEN));
  let fc = 0, missedSales = 0;
  let fi = 0;
  let fm = 0;
  for (const c of citizens) {
    if (c.job < 0 || c.job === world.greatWork?.site) continue;
    const z = world.zone[c.job];
    if (z === ZONE.I) fi++;
    else if (isMarket(world.civic[c.job])) { if(policy(world,'meatTrade')!=='prohibited')fm++; }
    else {
      fc++;
      if (z === ZONE.C && world.goods.inventory[c.job]?.shortage > 0) missedSales += .35;
    }
  }
  // Bear winter: bears out of the workforce still counted as filled jobs? No —
  // a bear on leave holds no job for those months (citizens.js clears it).
  // Meat halls: grey means untaxed — an unlicensed hall pays the mayor a flat
  // cut per filled job (ledger "cut"); the licence puts the jobs on the books.
  const licence = !!world.events.licence;
  const incomeYr = rates.R * baseR * KNOBS.TAX_R_PER_CITIZEN + rates.C * (fc - missedSales) * KNOBS.TAX_C_PER_JOB + rates.I * fi * KNOBS.TAX_I_PER_JOB + (licence ? rates.C * fm * KNOBS.TAX_C_PER_JOB : 0);
  const cutYr = licence ? 0 : KNOBS.CUT_PER_JOB * fm;

  let roads = 0;
  let bridges = 0;
  let tiers = 0;
  let parks = 0;
  let largeParks = 0, ponds = 0, decoFountains = 0, zoos = 0;
  let fireStations = 0;
  let policeStations = 0;
  let centres = 0;
  let markets = 0;
  let walls = 0;
  let rails = 0, railBridges = 0;
  let stations = 0;
  let cams = 0;
  let doctors = 0, hospitals = 0;
  let farms = 0, cemeteries = 0, sanitationWorks = 0, garbageDepots = 0, parkingLots = 0, publicParkingLots = 0, parkingStrips = 0, residentStrips = 0, deliveryDepots = 0, warehouses = 0;
  let libraries = 0, universities = 0, galleries = 0, amphitheaters = 0; // knowledge and culture (SPEC §9e): billed whether or not a road reaches them, like every civic
  const n = world.w * world.h;
  for (let i = 0; i < n; i++) {
    if (world.wall[i]) walls++;
    if (world.cam[i]) cams++;
    if (world.elevated[i]===1) rails++;
    else if (world.elevated[i]===2) stations++;
    if (world.rail[i] === 1) { rails++; if(world.terrain[i] === TERRAIN.WATER) railBridges++; }
    else if (world.rail[i] === 2) stations++;
    if (world.road[i] === ROAD.ROAD) roads++;
    else if (world.road[i] === ROAD.BRIDGE) bridges++;
    tiers += world.tier[i];
    if (isMarket(world.civic[i]) && world.tier[i] > 0) markets++; // the licence inspects a market above its bare site
    if (world.civic[i] === CIVIC.DOCTOR) doctors++;
    if (world.civic[i] === CIVIC.HOSPITAL) hospitals++;
    if (world.civic[i] === CIVIC.FARM) farms++;
    if (world.civic[i] === CIVIC.CEMETERY) cemeteries++;
    if (world.civic[i] === CIVIC.SANITATION) sanitationWorks++;
    if (world.civic[i] === CIVIC.GARBAGE) garbageDepots++;
    if (world.civic[i] === CIVIC.PARKING) parkingLots++;
    if (world.civic[i] === CIVIC.PUBLIC_PARKING) publicParkingLots++;
    if (world.civic[i] === CIVIC.PARKING_STRIP) parkingStrips++;
    if (world.civic[i] === CIVIC.RESIDENT_STRIP) residentStrips++;
    if (world.civic[i] === CIVIC.DELIVERY) deliveryDepots++;
    if (world.civic[i] === CIVIC.WAREHOUSE) warehouses++;
    if (world.civic[i] === CIVIC.PARK) parks++;
    else if (world.civic[i] === CIVIC.LARGE_PARK) largeParks++;
    else if (world.civic[i] === CIVIC.POND) ponds++;
    else if (world.civic[i] === CIVIC.DECO_FOUNTAIN) decoFountains++;
    else if (world.civic[i] === CIVIC.ZOO) zoos++;
    else if (world.civic[i] === CIVIC.FIRE) fireStations++;
    else if (world.civic[i] === CIVIC.POLICE) policeStations++;
    else if (world.civic[i] === CIVIC.CENTRE) centres++;
    else if (world.civic[i] === CIVIC.LIBRARY) libraries++;
    else if (world.civic[i] === CIVIC.UNIVERSITY) universities++;
    else if (world.civic[i] === CIVIC.GALLERY) galleries++;
    else if (world.civic[i] === CIVIC.AMPHITHEATER) amphitheaters++;
  }
  let upkeepYr = KNOBS.UPKEEP_CITIZEN * citizens.length + KNOBS.UPKEEP_ROAD * roads + KNOBS.UPKEEP_BRIDGE * bridges + KNOBS.UPKEEP_TIER * tiers + KNOBS.UPKEEP_PARK * parks + KNOBS.UPKEEP_LARGE_PARK * largeParks + KNOBS.UPKEEP_ZOO * zoos + KNOBS.UPKEEP_STATION * (fireStations + policeStations) + KNOBS.UPKEEP_CENTRE * centres + KNOBS.UPKEEP_WALL * walls + KNOBS.UPKEEP_RAIL * (rails - railBridges) + KNOBS.UPKEEP_RAIL_BRIDGE * railBridges + KNOBS.UPKEEP_STATION_RAIL * stations + (licence ? KNOBS.UPKEEP_LICENCE * markets : 0) + (cams > 0 ? KNOBS.UPKEEP_CAM_NET : 0)
    + KNOBS.UPKEEP_LIBRARY * libraries + KNOBS.UPKEEP_UNIVERSITY * universities + KNOBS.UPKEEP_GALLERY * galleries + KNOBS.UPKEEP_AMPHITHEATER * amphitheaters;
  upkeepYr += ponds * KNOBS.UPKEEP_POND + decoFountains * KNOBS.UPKEEP_DECO_FOUNTAIN;
  upkeepYr += doctors * KNOBS.UPKEEP_DOCTOR + hospitals * KNOBS.UPKEEP_HOSPITAL;
  upkeepYr += farms * KNOBS.UPKEEP_FARM + cemeteries * KNOBS.UPKEEP_CEMETERY + sanitationWorks * KNOBS.UPKEEP_SANITATION + garbageDepots * KNOBS.UPKEEP_GARBAGE;
  upkeepYr += (parkingLots + publicParkingLots) * KNOBS.UPKEEP_PARKING + (parkingStrips + residentStrips) * KNOBS.UPKEEP_PARKING_STRIP;
  upkeepYr += deliveryDepots * KNOBS.UPKEEP_DELIVERY + warehouses * KNOBS.UPKEEP_WAREHOUSE;
  const utilitiesYr = world.utilities?.upkeep || 0;
  const outagesYr = world.utilities ? KNOBS.OUTAGE_COST.water * world.utilities.water.shortage +
    KNOBS.OUTAGE_COST.power * world.utilities.power.shortage : 0;
  upkeepYr += utilitiesYr + outagesYr;
  const governance = governanceCosts(world);
  upkeepYr += Object.values(governance).reduce((a,b)=>a+b,0);
  const winter = world.events.active.find((e) => e.id === "bearWinter");
  if (winter) upkeepYr *= 0.8;
  // The crew has already been paid this month. Include its annualised
  // cost in the forecast, outside winter discounts and ordinary upkeep.
  const project = world.greatWork;
  const greatWorkYr = !project || project.stage === 6 ? 0 : 12 * (project.paused ? 1 : project.wages + project.supplies);
  upkeepYr += greatWorkYr;
  const meterYr = (parkingStrips || publicParkingLots) && policy(world,"parkingMeters") ? paidVisits(world)*KNOBS.PARKING_FEE : 0;
  const netYr = Math.round(incomeYr) + Math.round(cutYr) + meterYr - Math.round(upkeepYr);
  return { netYr, meterYr, greatWorkYr, utilitiesYr, outagesYr, governance, doctors, hospitals, farms, cemeteries, sanitationWorks, garbageDepots, parkingLots, publicParkingLots, parkingStrips, residentStrips, deliveryDepots, warehouses, missedSales, incomeYr: Math.round(incomeYr), upkeepYr: Math.round(upkeepYr), cutYr: Math.round(cutYr), taxByClass, fc, fi, fm, roads, bridges, parks, largeParks, ponds, decoFountains, zoos, fireStations, policeStations, centres, markets, walls, rails, railBridges, stations, cams, licence, libraries, universities, galleries, amphitheaters };
}

/** The monthly slice: post tax and upkeep, apply receivership rules. */
export function budgetTick(world, visits=[]) {
  // Only the monthly settlement touches cash. Forecasts, camera movement
  // and repeated reads of the crossing plan cannot collect a second time.
  if (visits.length || world.meterVisits.length) {
    world.meterVisits.push(visits.slice());
    if (world.meterVisits.length>KNOBS.TICKS_PER_YEAR) world.meterVisits.shift();
    while (world.meterVisits[0]?.length===0) world.meterVisits.shift();
    if (visits.length) post(world,"parkingMeters",visits.length*KNOBS.PARKING_FEE);
  }
  const fig = yearlyFigures(world);
  post(world, "tax", fig.incomeYr / 12);
  if (fig.cutYr) post(world, "cut", fig.cutYr / 12);
  post(world, "upkeep", -(fig.upkeepYr - fig.greatWorkYr) / 12);
  const notices = [];
  if (!world.flags.receivership && world.cash < KNOBS.RECEIVERSHIP) {
    world.flags.receivership = true;
    world.flags.ownRates = { ...world.rates };
    notices.push("RECEIVERSHIP: the county has taken the books. Rates are forced up and building is frozen until the treasury is back above zero.");
  }
  if (world.flags.receivership) {
    // THIS MONTH's demand (world.now, set by the tick after step 3), never the
    // panel's. `world.last` is rebuilt on load from the END of the saved month,
    // where a running city's still holds the census its last month took at step
    // 2, so the county set one rate in an unbroken run and another after a
    // reload: n = 9 - P/1600 and the forced rate is ceil(n + 2), so the two
    // parted in the month the population crossed 1,600, 3,200 or 4,800 (11
    // against 10 at P 1,600, and a different city from there). tick.js says the
    // same of every rule inside the tick; lots.marketWouldHold reads it this way.
    const src = world.now || world.last;
    const n = src ? src.demand.n : 8;
    const forced = Math.min(20, Math.ceil(n + 2));
    world.rates.R = Math.max(world.rates.R, forced);
    world.rates.C = Math.max(world.rates.C, forced);
    world.rates.I = Math.max(world.rates.I, forced);
    if (world.cash >= 0) notices.push(exitReceivership(world));
  }
  return { fig, notices };
}

/**
 * Hand the books back with the mayor's own rates, so the exit is an exit and
 * not a permanent over-tax (measured: a scripted mayor left at n+2 lost 28%
 * of the town over the next eight years). The budget tick calls it at
 * cash ≥ 0; so does a cheat op that clears the debt, so the freeze lifts
 * the moment the money lands rather than at the month's end.
 */
export function exitReceivership(world) {
  world.flags.receivership = false;
  if (world.flags.ownRates) { world.rates = { ...world.flags.ownRates }; delete world.flags.ownRates; }
  return "The county hands the books back at your old rates. You may build again.";
}

/** Can the treasury pay for this? Receivership freezes building. */
export function canSpend(world, cost) {
  if (world.flags.receivership) return { ok: false, reason: "receivership" };
  if (cost > 0 && world.cash < cost) return { ok: false, reason: "insufficient funds" };
  return { ok: true };
}
