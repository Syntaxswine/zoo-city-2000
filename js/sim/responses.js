// Emergency calls are city state. Dispatch and arrival never depend on
// frame rate, the current camera, or whether a vehicle is visible.
import { CIVIC, anchorOf, footprintOf } from "./world.js";
import { KNOBS } from "./rules.js";
import { SIGHT, RUN, advanceStop, chaseOpen, stopProgress, takeStop, trafficBeat } from "./traffic-stops.js";
import { driveable } from "./refuse.js";
import { crossable } from "./reach.js";
import { responseMap, responsePath, RESPONSE_RANGE } from "./response-routes.js";

// Routine patrols still move slowly enough to observe passing drivers.
const speed=r=>r.kind==="fire" ? KNOBS.FIRE_SPEED : r.patrol ? 4 : KNOBS.SQUAD_SPEED;
const type=kind=>kind==="fire" ? CIVIC.FIRE : CIVIC.POLICE;

export function responseETA(r) {
  if (r.stop && r.phase==="outbound") return r.stop.duration-r.stop.elapsed;
  if (r.phase==="scene") return 0;
  const remaining=r.phase==="return" ? r.progress : r.path.length-1-r.progress;
  return Math.max(1,Math.ceil(remaining/speed(r)));
}

// Share the exact clock between monthly resolution and interpolated travel.
export function responseProgress(r,fraction) {
  if (r.stop) return stopProgress(r,fraction).police;
  const delta=Math.min(1,Math.max(0,fraction))*speed(r);
  if (r.phase==="return") return Math.max(0,r.progress-delta);
  if (r.phase==="outbound") return Math.min(r.path.length-1,r.progress+delta);
  return r.progress;
}

export function routeOpen(w,r) {
  if (w.civic[r.station]!==type(r.kind) || !chaseOpen(w,r)) return false;
  const end=r.phase==="return" ? r.progress : r.path.length-1;
  for (let k=0;k<=end;k++) {
    const i=r.path[k];
    if (!driveable(w,i) || (k && !crossable(w,r.path[k-1],i))) return false;
  }
  return true;
}

function fileFor(w,r) {
  return w.events.files.find(f=>!f.closed && f.tile===r.target &&
    f.opened===r.opened && f.culpritId===r.culpritId);
}

// Complete the previous interval before fire spread and investigation.
// Returning vehicles keep their station busy until they are home again.
export function advanceResponses(w,sightings,notices=[]) {
  if (!w.responses.length) return;
  w.responses=w.responses.filter(r=>{
    if (w.civic[r.station]!==type(r.kind)) return false;
    if (r.stop) return routeOpen(w,r) && advanceStop(w,r,notices);
    const sighting=sightings?.get(r.station);
    if (sighting && r.patrol && routeOpen(w,r) && takeStop(w,r,sighting,notices)) return true;
    if (r.phase==="scene") {
      if (r.traffic && !r.watched && routeOpen(w,r)) {
        r.watched=true;
        return true;
      }
      r.phase="return";
      return routeOpen(w,r);
    }
    if (r.phase==="return") {
      if (!routeOpen(w,r)) return false;
      r.progress=responseProgress(r,1);
      return r.progress>0;
    }
    const file=r.kind==="police" && !r.patrol && fileFor(w,r);
    const stillNeeded=r.kind==="fire" ? w.burning[r.target] : r.traffic ? driveable(w,r.target) : r.patrol ? w.tier[r.target] : file;
    if (!stillNeeded) {
      r.phase="return";
      return r.progress>0 && routeOpen(w,r);
    }
    // A new closure can sever a dispatch. Keep only distance driven
    // on the shared prefix of the old and new routes.
    const map=responseMap(w,r.station);
    if (!routeOpen(w,r) || !map.doors.includes(r.path[0]) ||
        (map.curb.get(r.target) ?? r.target)!==r.path.at(-1)) {
      const route=responsePath(map,r.target);
      if (!route) return false;
      let same=0;
      while (same<route.length && route[same]===r.path[same]) same++;
      r.progress=Math.max(0,Math.min(r.progress,same-1));
      r.path=route;
      return true;
    }
    r.progress=responseProgress(r,1);
    if (r.progress===r.path.length-1) {
      r.phase="scene";
      if (file) file.squadArrived=w.tick;
    }
    return true;
  });
}

// Resolve a block as one call, before the damage routine splits its lots.
export function fireScenes(w) {
  const attended=new Set();
  for (const r of w.responses) if (r.kind==="fire" && r.phase==="scene") {
    for (const i of footprintOf(w,anchorOf(w,r.target))) attended.add(i);
  }
  return attended;
}

export function dispatchResponses(w) {
  const sites=w.responseSites;
  if (!sites?.length) return;
  const busy=new Set(w.responses.map(r=>r.station));
  const reserved={fire:new Set(),police:new Set()};
  for (const r of w.responses) if (r.phase!=="return") reserved[r.kind].add(anchorOf(w,r.target));
  const maps=new Map();
  function access(station) {
    if (!maps.has(station)) maps.set(station,responseMap(w,station));
    return maps.get(station);
  }
  function send(station,kind,target,extra) {
    const path=responsePath(access(station),target);
    w.responses.push({kind,station,target,path,progress:0,phase:"outbound",...extra});
    busy.add(station);
    reserved[kind].add(anchorOf(w,target));
  }
  // Oldest calls first. Shortest reachable route wins, ties in tile order.
  function call(kind,target,extra) {
    if (reserved[kind].has(anchorOf(w,target))) return;
    let best=-1, distance=Infinity;
    for (const station of sites) {
      if (busy.has(station) || w.civic[station]!==type(kind)) continue;
      const map=access(station), d=map.lots.get(target) ?? map.roads.get(target);
      if (d<distance) { best=station; distance=d; }
    }
    if (best>=0) send(best,kind,target,extra);
  }
  if (sites.some(i=>w.civic[i]===CIVIC.FIRE && !busy.has(i))) {
    // New fires last two months. An older blaze has only one left.
    for (const time of [1,2]) for (let i=w.burning.indexOf(time);i>=0;i=w.burning.indexOf(time,i+1))
      call("fire",anchorOf(w,i));
  }
  for (const f of w.events.files) if (!f.closed && f.squadArrived==null)
    call("police",f.tile,{opened:f.opened,culpritId:f.culpritId});

  // With no outstanding call in range, visit a real high-crime address.
  // Stagger patrol searches across stations and avoid duplicate beats.
  for (const station of sites) {
    if (busy.has(station) || w.civic[station]!==CIVIC.POLICE || (w.tick+station)%4) continue;
    let target=-1, peak=KNOBS.CRIME_HIGH;
    for (const [i] of access(station).lots) {
      if (w.tier[i] && !w.burning[i] && !w.rubble[i] && w.crime[i]>peak && !reserved.police.has(anchorOf(w,i))) {
        target=i;
        peak=w.crime[i];
      }
    }
    if (target>=0) send(station,"police",target,{patrol:true});
    else {
      const beat=trafficBeat(w,station,access(station),reserved.police);
      if (beat>=0) send(station,"police",beat,{patrol:true,traffic:true});
    }
  }
}

// Only durable route data belongs in saves. Never trust an imported
// index, disconnected path or duplicate dispatch for the same station.
export function readResponses(w,entries) {
  if (entries==null) return [];
  const sites=new Set(), tile=i=>Number.isInteger(i) && i>=0 && i<w.w*w.h;
  if (!Array.isArray(entries) || entries.length>w.w*w.h) throw Error("Invalid emergency fleet");
  const drivers=new Set();
  const chain=(path,max)=>Array.isArray(path) && path.length>0 && path.length<=max &&
    path.every((i,k)=>tile(i) && (!k || Math.abs(i%w.w-path[k-1]%w.w)+
      Math.abs(Math.floor(i/w.w)-Math.floor(path[k-1]/w.w))===1));
  return entries.map(r=>{
    if (!r || !["fire","police"].includes(r.kind) || !tile(r.target) ||
        !tile(r.station) || sites.has(r.station) || !["outbound","scene","return"].includes(r.phase) ||
        r.traffic && (r.kind!=="police" || !r.patrol) ||
        !chain(r.path,RESPONSE_RANGE+1+(r.stop || r.traffic && r.phase==="return" ? SIGHT+RUN : 0)) ||
        !Number.isInteger(r.progress) || r.progress<0 || r.progress>=r.path.length)
      throw Error("Invalid emergency route");
    sites.add(r.station);
    if (r.stop!=null) {
      const s=r.stop, integer=(v,min,max)=>Number.isInteger(v) && v>=min && v<=max;
      const moving=s.phase==="chase" || s.phase==="pulling";
      const gap=s.slipped ? 3 : 1, hit=s.impact;
      if (s.phase==="crash") {
        if (!hit || !s.fled || s.slipped || !["car","pedestrian"].includes(hit.kind) ||
            !integer(hit.id,hit.kind==="car"?0:1,Number.MAX_SAFE_INTEGER) ||
            hit.id===s.driverId || drivers.has(hit.id) || !integer(hit.tick,0,w.tick) ||
            !Number.isFinite(hit.at) || hit.at<0 || hit.at>=KNOBS.MONTH_SECONDS ||
            !Number.isFinite(hit.police) || hit.police<s.start || hit.police>r.progress ||
            (hit.kind==="car" && (!tile(hit.origin) || !chain([hit.from,r.target],2) ||
              !["saloon","lorry"].includes(hit.model)))) throw Error("Invalid pursuit crash");
        if (hit.id) drivers.add(hit.id);
      } else if (hit!=null) throw Error("Unexpected pursuit crash");
      if (!r.traffic || !integer(s.driverId,1,Number.MAX_SAFE_INTEGER) || drivers.has(s.driverId) ||
          !tile(s.origin) || !["saloon","lorry"].includes(s.model) || !["red","reckless"].includes(s.reason) ||
          typeof s.fled!=="boolean" || typeof s.slipped!=="boolean" || (s.slipped && !s.fled) ||
          r.phase!==(moving?"outbound":"scene") ||
          s.phase!==(moving ? s.fled?"chase":"pulling" : hit?"crash":s.slipped?"escape":"ticket") ||
          !integer(s.duration,1,6) || !integer(s.elapsed,0,moving?s.duration-1:hit?1:s.slipped?0:2) ||
          !integer(s.start,0,Math.min(RESPONSE_RANGE,r.progress)) || !Number.isFinite(s.head) ||
          s.head<0 || s.head>3 || !chain(s.path,RUN+7) || !integer(s.cross,1,3) ||
          !integer(s.end,s.cross+Math.max(2,gap),Math.min(s.cross+RUN,s.path.length-1)) ||
          s.end-s.cross<=s.head || s.path[s.cross]!==s.tile || s.path[s.end]!==r.target ||
          r.path.at(-1)!==s.path[s.end-gap] || Math.round(stopProgress(r,0).police)!==r.progress)
        throw Error("Invalid traffic stop");
      drivers.add(s.driverId);
      return {...r,path:r.path.slice(),stop:{...s,path:s.path.slice(),...(hit ? {impact:{...hit}} : {})}};
    }
    return {...r,path:r.path.slice()};
  });
}
