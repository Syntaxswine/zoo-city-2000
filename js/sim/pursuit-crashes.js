// Compare moving chases with the same crossing clock used by walkers
// and motor trips. A driver has one loss-of-control threshold per chase,
// so a crowded pavement or a slow camera cannot multiply the odds.
import { absent } from "./world.js";
import { isRiskTaker } from "./risk.js";
import { chance, driverRisk, MONTH } from "./signals.js";
import { recordPursuitCrash } from "./traffic-tickets.js";
import { stopProgress } from "./traffic-stops.js";

export function pursuitWindow(w,open) {
  const tiles=new Map(), occupied=new Set(), blocked=new Set(), candidates=[];
  for (const r of w.responses) {
    const s=r.stop;
    if (!s) continue;
    occupied.add(s.driverId);
    if (s.impact) {
      blocked.add(r.target);
      if (s.impact.id) occupied.add(s.impact.id);
    }
    if (s.phase!=="chase" || !s.fled || !isRiskTaker(w,s.driverId) || !open(w,r)) continue;
    const roll=chance(w.seedNum^s.driverId,s.tile,(w.tick-s.elapsed)^0x73ad);
    // Inverse of stopProgress. An escaping car runs at a steady pace.
    // A car being caught is braking and has a quadratic distance curve.
    const start=s.cross+s.head;
    for (let k=Math.max(s.cross+2,Math.floor(start)+1);k<s.end;k++) {
      const tile=s.path[k], prev=s.path[k-1];
      const bend=tile-prev!==s.path[k+1]-tile;
      if (roll>=.24+.11*driverRisk(w,tile)+(bend ? .06 : 0)) continue;
      const p=(k-start)/(s.end-start);
      const at=MONTH*(s.duration*(s.slipped?p:1-Math.sqrt(1-p))-s.elapsed);
      if (at<0 || at>=MONTH) continue;
      if (!tiles.has(tile)) tiles.set(tile,[]);
      tiles.get(tile).push({station:r.station,tile,k,at,headingX:(tile-prev)%w.w,headingY:Math.trunc((tile-prev)/w.w)});
    }
  }
  function walker(c,age,entry,speed) {
    const row=tiles.get(entry.tile);
    if (!row || occupied.has(c.id)) return;
    // Only actual entries into the carriageway, never a person in a
    // queue. The centre of the crossing lies half a step past the kerb.
    for (const hit of row) {
      const d=(hit.at-entry.at)*speed;
      if (d<.12 || d>.86) continue;
      candidates.push({...hit,kind:"pedestrian",id:c.id,from:entry.from,
        species:c.species,age,jay:entry.jay});
    }
  }
  function match(passes,crashes,trainCrashes,locations) {
    const results=new Map();
    if (!tiles.size) return results;
    const origins=new Set();
    for (const scene of [...crashes,...trainCrashes]) {
      if (scene.id) occupied.add(scene.id);
      if (scene.car) {
        occupied.add(scene.car.driverId);
        origins.add(scene.car.origin);
      }
    }
    for (const [tile,row] of tiles) for (const car of passes.get(tile)||[]) {
      if (!car.speed || car.scheduled) continue;
      for (const hit of row) {
        if (Math.abs(car.at-hit.at)*car.speed>.44) continue;
        candidates.push({...hit,kind:"car",id:car.driverId||0,car});
      }
    }
    for (const hit of candidates.sort((a,b)=>a.at-b.at || a.station-b.station || a.id-b.id)) {
      const {station,tile,id,car}=hit;
      if (results.has(station) || blocked.has(tile) || locations.has(tile) ||
          (car && origins.has(car.origin)) || (id && occupied.has(id))) continue;
      if (id) {
        const other=w.byId.get(id);
        if (!other || other.dead || absent(w,other)) continue;
        occupied.add(id);
      }
      results.set(station,hit);
      locations.add(tile);
      if (car) origins.add(car.origin);
      else {
        const fatal=chance(id,tile,w.seedNum^w.tick^0xac37)<.39;
        crashes.push({...hit,rail:false,rash:true,fled:false,fatal,pursuit:true});
      }
    }
    return results;
  }
  return {tiles,occupied,walker,match};
}

// Stop one tile behind the wreck. A chase predicted to end in a getaway
// can terminate beyond the original squad route, so rebuild its tail
// from the road actually taken, even around bends.
export function impactResponse(w,r,hit) {
  const s=r.stop, {k,at,id,kind,tile,car}=hit;
  const prefix=r.path.length-1-s.end+(s.slipped?3:1)+s.cross+1;
  const path=r.path.slice(0,prefix).concat(s.path.slice(s.cross+1,k));
  const police=Math.min(path.length-1,stopProgress(r,at/MONTH).police);
  const impact={kind,id,at,tick:w.tick,police};
  if (car) Object.assign(impact,{origin:car.origin,from:car.from,model:car.model});
  const stop={...s,impact,end:k,elapsed:0,phase:"crash",slipped:false};
  return {...r,stop,path,progress:path.length-1,target:tile,phase:"scene"};
}

export function stopAtCrash(w,r,hit,notices) {
  const scene=impactResponse(w,r,hit);
  if (!recordPursuitCrash(w,scene,notices)) return false;
  Object.assign(r,scene);
  return true;
}
