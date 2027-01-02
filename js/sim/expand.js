// Expansion is an explicit fork of a saved city. The old square occupies
// (0,0)..(63,63) so existing addresses, news lines and camera points still
// describe the same places. Only the row stride of stored tile IDs changes.
import { CLASSIC_SIDE, LARGE_SIDE, createWorld } from "./world.js";
import { TILE_ARRAYS, toPlain, fromPlain } from "./save.js";
import { KIND } from "./life.js";
import { remapLegacy } from "./legacy.js";

const ADDRESSES = new Set([KIND.BORN, KIND.ARRIVED, KIND.MOVED, KIND.HIRED,
  KIND.LOST_JOB, KIND.LEFT_HOME, KIND.ZONED_OUT, KIND.BURGLED]);

export function canExpand(world) {
  return world.w === CLASSIC_SIDE && world.h === CLASSIC_SIDE;
}

export function expandedCity(source) {
  if (!canExpand(source)) throw new Error("Only a classic map can be expanded");
  const { w, h, seed } = source;
  const tile = i => Number.isInteger(i) && i >= 0 && i < w * h ? Math.floor(i / w) * LARGE_SIDE + i % w : i;
  const region = createWorld({ seed, w: LARGE_SIDE, h: LARGE_SIDE, extendFrom: source });
  const data = toPlain(source);
  data.w = data.h = LARGE_SIDE;
  data.outside=region.outside;
  if (data.meterVisits) data.meterVisits=data.meterVisits.map(month=>month.map(tile));
  if (data.safety) for (const key of ["spots","trainSpots","carSpots"])
    if (data.safety[key]) data.safety[key]=Object.fromEntries(Object.entries(data.safety[key]).map(([i,n])=>[tile(+i),n]));
  for(const row of data.roadWrecks||[]) {
    row[0]=tile(row[0]);
    for(const car of row.slice(3)) {car[0]=tile(car[0]);car[2]=tile(car[2]);}
  }
  if (data.motorPositions) data.motorPositions=Object.fromEntries(Object.entries(data.motorPositions).map(([key,pos])=>{
    const [origin,driver,mid,len]=key.split("-").map(Number);
    return [[tile(origin),driver,tile(mid),len].join("-"),pos];
  }));
  for (const rest of Object.values(data.safety?.rests || {}))
    for (const key of ["tile","seat","from","to"]) rest[key]=tile(rest[key]);
  for (const entry of data.events.log) if (entry.id==="accident" || entry.id==="ambulance" || entry.id==="trainCollision" || entry.id==="carCollision" || entry.id==="greatWork" ||
      ["trafficChase","trafficTicket","trafficEscape"].includes(entry.id)) entry.tile=tile(entry.tile);
  for (const call of data.aid?.calls || []) {
    call.tile=tile(call.tile);
    for (const vehicle of [call.ambulance,call.cart]) if (vehicle) {
      vehicle.station=tile(vehicle.station);
      vehicle.path=vehicle.path.map(tile);
    }
  }
  if (data.greatWork) data.greatWork.site=tile(data.greatWork.site);
  if (data.goods) {
    const move = rows => Object.fromEntries(Object.entries(rows).map(([i,o])=>[tile(Number(i)),o]));
    data.goods.inventory=move(data.goods.inventory);
    if (data.goods.totals.yards) data.goods.totals.yards=move(data.goods.totals.yards);
    for (const r of data.goods.runs) {
      r.source=tile(r.source);
      r.target=tile(r.target);
      r.hub=tile(r.hub);
      r.path=r.path.map(tile);
      for (const stop of r.stops||[]) stop.target=tile(stop.target);
    }
  }
  for (const key of TILE_ARRAYS) {
    if (!data[key]) continue;
    const layer = region[key];
    for (let y = 0; y < h; y++) layer.set(source[key].subarray(y * w, (y + 1) * w), y * LARGE_SIDE);
    data[key] = Array.from(layer);
  }

  if (data.railYards) data.railYards=Object.fromEntries(
    Object.entries(data.railYards).map(([i,cars])=>[tile(Number(i)),cars]));
  // Most residents inherit their household's address in storage. Avoid
  // creating an explicit home for those citizens or for children in care.
  for (const family of data.households) family.home = tile(family.home);
  for (const person of data.citizens) {
    if (person.parkTrip) for (let i = 0; i < 3; i++) person.parkTrip[i] = tile(person.parkTrip[i]);
    for (const key of ["home", "job", "heldAt"]) if (key in person) person[key] = tile(person[key]);
    for (const event of person.life || []) if (ADDRESSES.has(event[1])) event[2] = tile(event[2]);
  }
  if (data.legacy) data.legacy = data.legacy.map(row => remapLegacy(row, tile));
  for (const r of data.responses || []) {
    r.station=tile(r.station);
    r.target=tile(r.target);
    r.path=r.path.map(tile);
    if (r.stop) {
      r.stop.path=r.stop.path.map(tile);
      r.stop.tile=tile(r.stop.tile);
      r.stop.origin=tile(r.stop.origin);
      if (r.stop.impact?.kind==="car") {
        r.stop.impact.from=tile(r.stop.impact.from);
        r.stop.impact.origin=tile(r.stop.impact.origin);
      }
    }
  }
  for (const group of [data.campers, data.events.files, data.events.arrests, data.events.centenaries])
    for (const entry of group || []) if ("tile" in entry) entry.tile = tile(entry.tile);

  for (const key of ["halls", "demand", "dry"]) {
    const entries = data.meatStats?.[key];
    if (entries) data.meatStats[key] = Object.fromEntries(
      Object.entries(entries).map(([i, value]) => [tile(Number(i)), value]));
  }
  // Historical inputs belong to the size at which they were performed.
  // Replay the old seed and original operations up to this exact boundary.
  data.log.push({ t: source.tick, op: { kind: "expand", from: source.w, size: LARGE_SIDE } });
  // Normal load reconstructs station doors, commutes, coverage, etc. at
  // the new stride without advancing a month or drawing from either RNG.
  return fromPlain(data);
}
