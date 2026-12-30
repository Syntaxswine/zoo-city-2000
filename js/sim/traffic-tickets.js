// A witnessed traffic stop belongs to the patrol's named driver. A
// change of household or a new employee must never transfer the charge.
import { absent } from "./world.js";
import { ageYears } from "./census.js";
import { KNOBS } from "./rules.js";
import { post } from "./budget.js";
import { openFile, VEHICULAR_ASSAULT } from "./justice.js";
import { classOfCitizen } from "./wealth.js";

export const TRAFFIC_FINE = 5;
export const PURSUIT_FINE = 20;

function driver(w, stop) {
  if (!stop || !Number.isSafeInteger(stop.driverId) || stop.driverId <= 0 ||
      !Number.isInteger(stop.tile) || stop.tile < 0 || stop.tile >= w.road.length ||
      (stop.reason !== "red" && stop.reason !== "reckless")) return null;
  const c = w.byId.get(stop.driverId);
  return c && !c.dead && !absent(w,c) && ageYears(w,c) >= KNOBS.ADULT_AGE ? c : null;
}

const totals = w => w.events.trafficStops ??= { tickets: 0, chases: 0, caught: 0, escaped: 0 };
const name = c => `${c.name} ${c.surname} (${c.species})`;
const at = (w, tile) => `(${tile % w.w},${Math.floor(tile / w.w)})`;
const offence = (w, stop) => `${stop.reason === "red" ? "running a red light" : "reckless driving"} at ${at(w,stop.tile)}`;

function announce(w, notices, c, tile, id, line, other = null) {
  w.events.log.push({ t: w.tick, id, tile, line, links: other ? [c.id,other.id] : [c.id] });
  notices.push(line);
}

export function startChase(w, r, notices) {
  const stop = r?.stop, c = driver(w,stop);
  if (!c) return false;
  totals(w).chases++;
  announce(w, notices, c, stop.tile, "trafficChase",
    `PURSUIT — ${name(c)} failed to stop after ${offence(w,stop)}. A patrol car gave chase.`);
  return true;
}

// The chase fine replaces the ordinary fine. Tickets are civil payments
// and never enter the criminal record or the sentencing calculation.
function bookTicket(w, c, fled) {
  const stats = totals(w);
  const amount = fled ? PURSUIT_FINE : TRAFFIC_FINE;
  post(w, "fines", amount);
  stats.tickets++;
  if (fled) stats.caught++;
  c.tickets = (c.tickets || 0) + 1;
  return amount;
}

export function issueTicket(w, r, notices) {
  const stop = r?.stop, c = driver(w,stop);
  if (!c) return false;
  const amount = bookTicket(w,c,stop.fled);
  const action = stop.fled ? "was caught and fined" : "paid";
  announce(w, notices, c, stop.tile, "trafficTicket",
    `TICKET — ${name(c)} ${action} §${amount} for ${offence(w,stop)}${stop.fled ? " and fleeing police" : ""}.`);
  return true;
}

// Resolve the pursuit once at the point of impact, before medical aid
// can move the pedestrian or change the class recorded at that address.
export function recordPursuitCrash(w, r, notices) {
  const stop = r?.stop, c = driver(w,stop), impact = stop?.impact;
  if (!c || !stop.fled || stop.phase !== "crash" || !impact ||
      !Number.isInteger(r.target) || r.target < 0 || r.target >= w.road.length) return false;
  const tile = r.target, other = w.byId.get(impact.id);
  if (impact.id !== 0 && (!other || other === c || other.dead)) return false;
  if (impact.kind === "car") {
    const amount = bookTicket(w,c,true);
    const stats = totals(w);
    stats.carCrashes = (stats.carCrashes || 0) + 1;
    const vehicle = other ? `a vehicle driven by ${name(other)}` : "another vehicle";
    announce(w, notices, c, tile, "trafficTicket",
      `TICKET — ${name(c)} was fined §${amount} after crashing into ${vehicle} at ${at(w,tile)} during a police chase.`, other);
    return true;
  }
  if (impact.kind !== "pedestrian" || !other) return false;
  const stats = totals(w);
  stats.caught++;
  stats.pedestrianHits = (stats.pedestrianHits || 0) + 1;
  const line = `PURSUIT — ${name(c)} hit pedestrian ${name(other)} at ${at(w,tile)} while fleeing police. Police charged the driver with vehicular assault. The city applies the same sentence as for murder.`;
  const file = openFile(w, { tile, culpritId: c.id, victimId: other.id, cause: VEHICULAR_ASSAULT,
    victimClass: classOfCitizen(w,other), line });
  // The chasing squad witnessed the offence. Its arrest bonus belongs
  // to the first investigation roll, which cannot happen until next month.
  file.squadArrived = w.tick + 1;
  announce(w, notices, c, tile, "trafficChase", line, other);
  return true;
}

export function escapedDriver(w, r, notices) {
  const stop = r?.stop, c = driver(w,stop);
  if (!c) return false;
  const line = `EVASION — ${name(c)} outran the patrol after ${offence(w,stop)}. Police opened an evasion case.`;
  openFile(w, { tile: stop.tile, culpritId: c.id, cause: "evasion", line });
  totals(w).escaped++;
  announce(w, notices, c, stop.tile, "trafficEscape", line);
  return true;
}

// A chase may still be in progress, or the driver may have left town.
export function readTrafficStops(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw Error("Invalid traffic stops");
  const { tickets, chases, caught, escaped, carCrashes = 0, pedestrianHits = 0 } = data;
  if (![tickets,chases,caught,escaped,carCrashes,pedestrianHits].every(n => Number.isSafeInteger(n) && n >= 0) ||
      carCrashes + pedestrianHits > caught || caught - pedestrianHits > tickets ||
      caught + escaped > chases) throw Error("Invalid traffic stops");
  const stats = { tickets, chases, caught, escaped };
  // Keep optional counters absent on old saves and retain their order
  // in stateHash whether a pedestrian or a vehicle was struck first.
  for (const key of Object.keys(data)) if (key === "carCrashes" || key === "pedestrianHits") stats[key] = data[key];
  return stats;
}
