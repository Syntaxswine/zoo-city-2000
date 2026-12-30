// A beat belongs to one real squad. Sightings use the same driver, road
// and sub-month clock as crossing incidents, even outside the viewport.
import { ROAD, absent } from "./world.js";
import { crossable } from "./reach.js";
import { driveable } from "./refuse.js";
import { marked, impatient, stopCars, streetTime, MONTH, chance, driverRisk } from "./signals.js";
import { isRiskTaker } from "./risk.js";
import { startChase, issueTicket, escapedDriver } from "./traffic-tickets.js";

export const SIGHT=3, RUN=11;
const clamp=x=>Math.min(1,Math.max(0,x));
const clear=(w,i)=>w.road[i]===ROAD.ROAD && !w.rail[i] && !w.wall[i] && driveable(w,i);
const inCar=(w,id)=>{ const c=w.byId.get(id); return c && !c.dead && !absent(w,c); };
const adjacent=(w,i,j)=>Math.abs(i%w.w-j%w.w)+Math.abs(Math.floor(i/w.w)-Math.floor(j/w.w))===1;
const link=(w,i,j)=>adjacent(w,i,j) && clear(w,j) && crossable(w,i,j);

export function stopAt(w,i,fraction=0) {
  return w.responses?.find(r=>{
    if (!r.stop) return false;
    if (r.stop.tile===i || r.target===i) return true;
    const {police,driver}=stopProgress(r,fraction);
    return r.path[Math.round(police)]===i || r.stop.path[Math.round(driver)]===i;
  });
}

// If there is no urgent call or burglary beat, spend a shift at a busy
// signal. Break ties by rotating among the local streets, never citywide.
export function trafficBeat(w,station,map,reserved) {
  if (!w.byId.size) return -1;
  let best=-1,score=0;
  for (const [i,d] of map.roads) {
    if (!clear(w,i) || reserved.has(i)) continue;
    if (marked(w,i)) continue;
    // Watch a junction from the kerb, never park on the crosswalk.
    const light=[i+1,i-1,i+w.w,i-w.w].find(j=>link(w,i,j) && marked(w,j));
    if (light==null && w.traffic[i]<5) continue;
    const n=(light!=null ? 20 : 0)+Math.min(22,Math.max(w.traffic[i],w.traffic[light]||0))+Math.min(d,6)
      +6*chance(station^w.seedNum,i,w.tick);
    if (n>score) {score=n; best=i;}
  }
  return best;
}

// The only witnesses are patrols near this particular road. A station's
// coverage circle does not grant sight around a bend or through a wall.
export function patrolView(w,officer,tile) {
  const x=tile%w.w-officer%w.w, y=Math.floor(tile/w.w)-Math.floor(officer/w.w);
  if (x && y || Math.abs(x+y)>SIGHT || !clear(w,officer)) return;
  const step=Math.sign(x)+w.w*Math.sign(y), across=[];
  for (let i=officer;i!==tile;i+=step) {
    if (!link(w,i,i+step)) return;
    across.push(i+step);
  }
  return across;
}

export function violation(w,tile,car) {
  if (!car.driverId || car.scheduled || car.at<0 || car.at>=MONTH || !clear(w,tile)) return;
  if (marked(w,tile)) {
    // Use the stop line, not the far side of an intersection whose
    // colour might have changed while an innocent driver was inside it.
    if (!marked(w,car.from) && stopCars(streetTime(w)+car.at-.85/car.speed) &&
        impatient(w,tile,car)) return "red";
    return;
  }
  // A dangerous swing into the opposing lane on a congested block.
  // Patience is rolled per driver and tile, not once per camera frame.
  if (driverRisk(w,tile)>.22 && impatient(w,tile,car) &&
      chance(car.driverId^w.seedNum,tile,w.tick^0x9e81)<.35) return "reckless";
}

// Continue down the actual trip. If it ends before there is room to stop,
// coast past the address on that street. Never turn onto a private drive,
// run onto the tracks, or choose an intersection as a ticketing spot.
function trail(w,trip,pos,reason) {
  const route=trip.route, tile=route[pos].i;
  if (trip.drive || route[pos].visit || route[pos].home) return;
  const path=[tile];
  for (let j=pos-1;j>=0 && path.length<4;j--) {
    if (!link(w,path[0],route[j].i)) break;
    path.unshift(route[j].i);
  }
  const cross=path.length-1;
  if (!cross) return;
  let onRoute=true;
  for (let j=1;j<=RUN+3;j++) {
    const i=path.at(-1), prev=path.at(-2);
    let next=route[pos+j]?.i;
    if (next===undefined || prev===next || route[pos+j-1]?.visit) onRoute=false;
    if (!onRoute) next=i+(i-prev);
    if (!link(w,i,next) || path.includes(next)) break;
    path.push(next);
  }
  if (path.length<=cross+2) return;
  if (reason==="reckless" && tile-path[cross-1]!==path[cross+1]-tile) return;
  return {path,cross};
}

// Record an observation, not an arrest. The route is first displayed on
// approach and committed at the next tick if the street is still open.
export function watchTraffic(w,patrols,progress) {
  const events=[];
  function see(trip,pos,car) {
    const tile=trip.route[pos].i, reason=violation(w,tile,car);
    if (!reason) return;
    for (const r of patrols) {
      const k=Math.round(progress(r,car.at/MONTH)), observer=r.path[k];
      const across=patrolView(w,observer,tile);
      if (!across) continue;
      const way=trail(w,trip,pos,reason);
      if (!way) continue;
      const {path,cross}=way;
      // A squad facing an approaching motorist turns in behind them
      // after they pass. It mustn't drive head on into the driver.
      if (across.length && path[cross+1]===across.at(-2)) continue;
      if (across.length===1 && observer===path[cross+1]) continue;
      const {driverId,origin,speed,model,at}=car;
      const head=(MONTH-at)*speed;
      const bolt=isRiskTaker(w,driverId) && chance(driverId^w.seedNum,tile,w.tick^0x63b2)<.30;
      let end=-1;
      for (let p=cross+2;p<path.length && p<=cross+RUN;p++) {
        if (p-cross<head+.7 || marked(w,path[p]) || marked(w,path[p-1]) ||
            path[p]-path[p-1]!==path[p-1]-path[p-2]) continue;
        end=p;
        if (!bolt && p-cross>=head+1.6) break;
      }
      if (end<0) continue;
      const distance=end-cross, fled=bolt && distance-head>=3;
      // A long clear run and an initial lead favour a getaway. A short
      // block or a queue gives a pursuing squad a chance to close the gap.
      const pace=(3.4+1.6*chance(origin,tile,w.tick^0x3031))*(1-.28*driverRisk(w,tile));
      const lead=across.length+head;
      const slipped=fled && distance>=7 && lead-(distance-head)*(4.65/pace-1)>1.35;
      const gap=slipped ? 3 : 1;
      const duration=fled ? Math.max(2,Math.ceil((distance-head)/pace)) :
        Math.max(1,Math.ceil((across.length+distance-gap)/4));
      const pursuit=r.path.slice(0,k+1).concat(across,path.slice(cross+1,end-gap+1));
      const stop={driverId,origin,model,tile,reason,fled,slipped,phase:fled?"chase":"pulling",
        path:path.slice(0,end+4),cross,end,head,elapsed:0,duration,start:k};
      events.push({station:r.station,at,speed,lead,path:pursuit,target:path[end],stop});
    }
  }
  function choose(crashes,trainCrashes,collisions=new Map()) {
    const picked=new Map(), drivers=new Set(), origins=new Set(), scenes=new Set();
    for (const r of w.responses) if (r.stop) {
      drivers.add(r.stop.driverId); origins.add(r.stop.origin); scenes.add(r.target);
      if (r.stop.impact?.id) drivers.add(r.stop.impact.id);
    }
    for (const hit of collisions.values()) {
      if (hit.id) drivers.add(hit.id);
      if (hit.car) origins.add(hit.car.origin);
      scenes.add(hit.tile);
    }
    for (const c of [...crashes,...trainCrashes]) {
      if (c.id) drivers.add(c.id);
      if (c.car) {drivers.add(c.car.driverId);origins.add(c.car.origin);}
      scenes.add(c.tile);
    }
    for (const e of events.sort((a,b)=>a.at-b.at || a.lead-b.lead || a.station-b.station)) {
      const s=e.stop;
      if (picked.has(e.station) || drivers.has(s.driverId) || origins.has(s.origin) ||
          scenes.has(s.tile) || scenes.has(e.target)) continue;
      picked.set(e.station,e);
      drivers.add(s.driverId); origins.add(s.origin);
      scenes.add(s.tile); scenes.add(e.target);
    }
    return picked;
  }
  return {see,choose};
}

// Piecewise trajectories in road steps, shared by save boundaries,
// inspector positions and the renderer. The squad brakes a car length
// behind the offender. Both are stationary while the officer writes.
export function stopProgress(r,fraction) {
  const s=r.stop, parked=s.phase==="ticket" || s.phase==="escape" || s.phase==="crash";
  const u=parked ? 1 : clamp((s.elapsed+fraction)/s.duration);
  const p=s.slipped ? u : u*(2-u);
  const driver=s.cross+s.head+(s.end-s.cross-s.head)*p;
  const last=r.path.length-1, offset=last-s.end+(s.slipped?3:1);
  const pursuit=s.slipped ? u : u+u*u*(1-u);
  const police=Math.max(s.start, Math.min(s.start+(last-s.start)*pursuit,offset+driver-.96));
  return {driver,police,t:(s.elapsed+fraction)*MONTH};
}

export function chaseOpen(w,r) {
  const s=r.stop;
  if (!s) return true;
  if (s.phase!=="crash" && !inCar(w,s.driverId)) return false;
  for (let j=s.cross;j<=s.end;j++) if (!clear(w,s.path[j]) ||
    (j>s.cross && !crossable(w,s.path[j-1],s.path[j]))) return false;
  return true;
}

export function takeStop(w,r,e,notices) {
  const next={...r,traffic:true,path:e.path,progress:e.stop.start,phase:"outbound",target:e.target,
    stop:{...e.stop,path:e.stop.path.slice()}};
  if (!chaseOpen(w,next) || (next.stop.fled && !startChase(w,next,notices))) return false;
  Object.assign(r,next);
  return true;
}

export function advanceStop(w,r,notices) {
  const s=r.stop;
  if (!chaseOpen(w,r)) return false;
  // crossingMonth has just committed this wreck on the same tick.
  if (s.impact?.tick===w.tick) return true;
  s.elapsed++;
  if (s.phase==="ticket" || s.phase==="escape" || s.phase==="crash") {
    if (s.elapsed>=(s.phase==="ticket"?3:s.phase==="crash"?2:1)) {
      r.phase="return";
      r.offDuty=true;
      delete r.stop;
    }
    return true;
  }
  r.progress=Math.round(stopProgress(r,0).police);
  if (s.elapsed<s.duration) return true;
  r.progress=r.path.length-1;
  r.phase="scene";
  s.elapsed=0;
  s.phase=s.slipped ? "escape":"ticket";
  return s.slipped ? escapedDriver(w,r,notices) : issueTicket(w,r,notices);
}
