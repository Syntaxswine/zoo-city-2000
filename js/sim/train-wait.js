// A commuter pauses on the approach to a boarding platform. The normal
// walking clock still pays for every step, including a station concourse.
// Like a red light, only this month's share of the pause goes into waits.
import { nearbyBenches } from "../plaza-layout.js";
import { RIDE, TILE } from "./fields.js";
import { KNOBS } from "./rules.js";
import { isPavedGround } from "./sidewalk.js";
import { MONTH, streetTime } from "./signals.js";
import { railNetwork } from "./rail-fleet.js";
import { departureTimes } from "./train-clock.js";
import { CIVIC_SIDE, DECORATION, YARD_LENGTH } from "./world.js";

// Leave enough time to reach the platform during the train's dwell.
const BOARDING = .35;
const CONCOURSE = (CIVIC_SIDE.passengerStation >> 1) + (YARD_LENGTH >> 1);

// A path is immutable. Index just the ends of each uninterrupted ride,
// once for both directions, even if its owner commutes for many years.
const rides = new WeakMap();
function legs(path) {
  let found = rides.get(path);
  if (found) return found;
  found = [];
  for (let k=1; k<path.length; k++) {
    if (!(path[k] & RIDE)) continue;
    const first=k-1;
    while (k<path.length && path[k] & RIDE) k++;
    if (k<path.length) found.push([first,k]);
  }
  rides.set(path,found);
  return found;
}

// Use the cached local seat search. Do not look through a road signal
// for a seat: its independent delay could make the passenger miss a call.
function waitingPlace(w, path, platform, d) {
  const station=path[platform];
  const reach=KNOBS.ROAD_REACH+(w.civic[station] ? CONCOURSE : w.groundStation?.[station] ? 1 : 0);
  let best=null;
  for (let steps=0; steps<=reach; steps++) {
    const k=platform-d*steps, tile=path[k];
    if (tile==null || tile & RIDE || w.road[tile] || w.burning[tile] || w.flooded[tile] || w.rubble[tile]) break;
    if (!w.footpath[tile] || !isPavedGround(w,tile)) continue;
    const away=nearbyBenches(w,tile)[0]?.steps ?? Infinity;
    if (away<(best?.away ?? Infinity)) best={k,tile,steps,away,station};
    if (!away) break;
  }
  return best;
}

// One network per planning batch, built only for passengers near a seat.
// Use the real track node at both ends. At a through station, a train
// going the other way is not a departure for this leg.
function callsFor(w,batch,path,leg,platform,other,d) {
  const target=path[other];
  if (w.rail[target]!==2 && w.elevated[target]!==2) return null;
  const graph=batch.services ??= railNetwork(w);
  const node=i=>w.elevated[i]===2 ? i+graph.tiles : i;
  const station=node(leg.station), net=graph.links[station];
  if (!net?.running?.length || graph.links[node(target)]!==net) return null;
  const next=path[platform+d] & TILE;
  if (!net.departures) {
    const {period,calls}=departureTimes(w,net);
    net.departures=new Map();
    for (const call of calls) {
      const key=call.station*graph.tiles+call.onward%graph.tiles;
      if (!net.departures.has(key))
        net.departures.set(key,{period,times:[],run:net.paths[call.run],index:call.index});
      net.departures.get(key).times.push(call.at);
    }
  }
  const service=net.departures.get(station*graph.tiles+next);
  if (!service) return null;
  // Two branches can share the first track. Check the alighting platform
  // at the actual leg length, without walking the rail graph per rider.
  const end=service.index+Math.abs(platform-other);
  const i=net.loop ? end%service.run.length : end;
  return service.run[i]===node(target) ? service : null;
}

export function boardingPlaces(w,batch,path) {
  if (!(batch.hasSeats ??= !!w.decoration?.includes(DECORATION.BENCH))) return null;
  const plans=batch.boardings ??= new WeakMap();
  if (plans.has(path)) return plans.get(path);
  let places=null;
  for (const [first,last] of legs(path)) {
    for (const d of [1,-1]) {
      const platform=d===1 ? first : last, other=d===1 ? last : first;
      const leg=waitingPlace(w,path,platform,d);
      if (!leg) continue;
      const service=callsFor(w,batch,path,leg,platform,other,d);
      if (!service) continue;
      const p=places ??= {out:[],back:[]};
      leg.service=service;
      if (d===1) p.out.push(leg);
      else p.back.unshift(leg);
    }
  }
  plans.set(path,places);
  return places;
}

// At a month boundary the saved phase is still at this exact tile.
// Recomputing the same absolute departure counts down the pause without
// a per-passenger train id, timer or random draw in the save.
export function trainStop(w,leg,at,speed,back) {
  const {station,tile,steps,service:{period,times}}=leg;
  const now=streetTime(w)+at, travel=steps/speed;
  const earliest=now+travel;
  let departure=Infinity;
  for (const first of times) {
    const turns=Math.max(0,Math.ceil((earliest-first-1e-7)/period));
    departure=Math.min(departure,first+turns*period);
  }
  const release=departure-travel-BOARDING, remaining=release-now;
  if (remaining<=1e-7) return null;
  return {at,end:Math.min(MONTH,at+remaining),tile,train:true,station,remaining,release,departure,back};
}
