// A witnessed traffic stop belongs to the patrol's named driver. A
// change of household or a new employee must never transfer the charge.
import { absent } from "./world.js";
import { ageYears } from "./census.js";
import { KNOBS } from "./rules.js";
import { post } from "./budget.js";
import { openFile } from "./justice.js";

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
const offence = (w, stop) => `${stop.reason === "red" ? "running a red light" : "reckless driving"} at (${stop.tile % w.w},${Math.floor(stop.tile / w.w)})`;

function announce(w, notices, c, tile, id, line) {
  w.events.log.push({ t: w.tick, id, tile, line, links: [c.id] });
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
export function issueTicket(w, r, notices) {
  const stop = r?.stop, c = driver(w,stop);
  if (!c) return false;
  const stats = totals(w);
  const amount = stop.fled ? PURSUIT_FINE : TRAFFIC_FINE;
  post(w, "fines", amount);
  stats.tickets++;
  if (stop.fled) stats.caught++;
  c.tickets = (c.tickets || 0) + 1;
  const action = stop.fled ? "was caught and fined" : "paid";
  announce(w, notices, c, stop.tile, "trafficTicket",
    `TICKET — ${name(c)} ${action} §${amount} for ${offence(w,stop)}${stop.fled ? " and fleeing police" : ""}.`);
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
  const { tickets, chases, caught, escaped } = data;
  if (![tickets,chases,caught,escaped].every(n => Number.isSafeInteger(n) && n >= 0) ||
      caught > tickets || caught + escaped > chases) throw Error("Invalid traffic stops");
  return { tickets, chases, caught, escaped };
}
