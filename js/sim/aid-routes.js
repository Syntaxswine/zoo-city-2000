// Dispatch only on an incident. Compare elapsed game months, independent
// of the camera and the animation clock. No simulation scratch is written.
import { CIVIC, N4, civicTiles, inBounds } from "./world.js";
import { KNOBS } from "./rules.js";
import { motorDoorsOf } from "./fields.js";
import { driveable } from "./refuse.js";
import { computeOcclusion, crossable } from "./reach.js";
import { isHall, hallStock, hallCapacity } from "./meat.js";
import { boulevardMap, section } from "../boulevards.js";

export const AMBULANCE_RANGE=KNOBS.AMBULANCE_RANGE;
const EPS=1e-10;

// A market may fill up after dispatch. Room is checked when offering the
// call, never here. A cart already carrying its load still has a home.
export function aidStationOpen(w,{kind,station}) {
  if (!Number.isInteger(station)) return false;
  const active=kind==="ambulance" ? w.civic[station]===CIVIC.HOSPITAL : kind==="cart" && isHall(w,station);
  if (!active) return false;
  return civicTiles(w,station).every(i=>!w.burning[i] && !w.flooded[i] && !w.rubble[i]);
}

function streets(w) {
  if (!w.wallsDirty && !w.roadsDirty) return w;
  const view=Object.create(w);
  view.occl=new Uint8Array(w.road.length);
  computeOcclusion(view);
  return view;
}

export function aidRouteOpen(w,vehicle) {
  const {station,path}=vehicle;
  if (!path?.length || !aidStationOpen(w,vehicle)) return false;
  const view=streets(w);
  for (let k=0;k<path.length;k++) {
    const i=path[k], j=path[k-1];
    if (!Number.isInteger(i) || !driveable(view,i)) return false;
    if (k && (Math.abs(i%w.w-j%w.w)+Math.abs(Math.floor(i/w.w)-Math.floor(j/w.w))!==1 ||
        !crossable(view,j,i))) return false;
  }
  return motorDoorsOf(view,station,new Uint8Array(w.road.length)).includes(path[0]);
}

// Existing motorists and deliveries share the width of a boulevard.
// Closed lanes do not increase its capacity. A siren cuts the traffic
// delay to one quarter, but never permits crossing a blocked street.
function travelClock(w) {
  const loads=new Map();
  for (const r of w.goods.runs) if (r.kind!=="walk" && r.lag!==1) {
    const i=r.path[Math.floor(r.progress)];
    loads.set(i,(loads.get(i)||0)+(r.kind==="warehouse" ? 4 : 2));
  }
  const wide=boulevardMap(w);
  return (i,ambulance)=>{
    let lanes=1, volume=0;
    if (wide[i]) {
      lanes=0;
      for (const j of section(w,i,wide[i])) if (driveable(w,j)) {
        lanes++;
        volume+=w.traffic[j]+(loads.get(j)||0);
      }
    } else volume=w.traffic[i]+(loads.get(i)||0);
    const congestion=Math.min(3,volume/(KNOBS.GOODS_CONGESTION*lanes));
    const speed=(ambulance ? 4 : 2.5)*(1+.15*(lanes-1));
    return (1+congestion*(ambulance ? .25 : 1))/speed;
  };
}

function candidates(w,kind,busy,seen) {
  const sites=w.civic, code=kind==="ambulance" ? CIVIC.HOSPITAL : CIVIC.MARKET;
  const doors=new Map();
  for (let station=sites.indexOf(code);station>=0;station=sites.indexOf(code,station+1)) {
    if (busy.has(station) || !aidStationOpen(w,{kind,station})) continue;
    if (kind==="cart" && hallStock(w,station)>=hallCapacity(w,station)) continue;
    // One shared curb represents the lowest numbered available anchor.
    for (const i of motorDoorsOf(w,station,seen))
      if (!doors.has(i) && driveable(w,i)) doors.set(i,station);
  }
  return doors;
}

// Work backwards from the casualty, one road step per layer. A longer
// route to a junction matters only if it improves the time. The shorter
// alternative has already advanced to its next layer, so a fast detour
// that exceeds the service radius cannot erase an in-range route.
function quickest(w,tile,doors,ambulance,cost) {
  if (!doors.size) return null;
  const limit=ambulance ? AMBULANCE_RANGE : KNOBS.MEAT_ROAD;
  const best=new Float64Array(w.road.length).fill(Infinity);
  best[tile]=0;
  let frontier=new Map([[tile,{i:tile,time:0,next:null}]]);
  let winner=null, arrival=Infinity, station=-1, distance=Infinity;
  for (let d=0;d<=limit && frontier.size;d++) {
    const next=new Map();
    for (const route of frontier.values()) {
      const {i,time}=route, source=doors.get(i);
      if (source!==undefined) {
        // Tied crews favour fewer steps, then station and door in map order.
        const tied=Math.abs(time-arrival)<=EPS;
        const earlier=source<station || (source===station && i<winner.i);
        if (time<arrival-EPS || (tied && (d<distance || (d===distance && earlier)))) {
          winner=route;
          arrival=time;
          distance=d;
          station=source;
        }
        continue; // any farther station on this route would take longer
      }
      if (d===limit) continue;
      // The forward trip pays for the street it enters, i, not j.
      const elapsed=time+cost(i,ambulance);
      if (elapsed>arrival+EPS) continue;
      const x=i%w.w, y=Math.floor(i/w.w);
      for (const [dx,dy] of N4) {
        if (!inBounds(w,x+dx,y+dy)) continue;
        const j=i+dx+dy*w.w;
        if (elapsed>=best[j]-EPS || !driveable(w,j) || !crossable(w,i,j)) continue;
        best[j]=elapsed;
        next.set(j,{i:j,time:elapsed,next:route});
      }
    }
    frontier=next;
  }
  if (!winner) return null;
  const path=[], times=[];
  for (let r=winner;r;r=r.next) {
    path.push(r.i);
    times.push(arrival-r.time);
  }
  return {station,path,times};
}

export function aidRoutes(world,tile,busyHospitals=new Set(),busyMarkets=new Set()) {
  const result={ambulance:null,cart:null};
  if (!Number.isInteger(tile) || !driveable(world,tile)) return result;
  const w=streets(world), seen=new Uint8Array(w.road.length);
  const hospitals=candidates(w,"ambulance",busyHospitals,seen);
  const markets=candidates(w,"cart",busyMarkets,seen);
  if (!hospitals.size && !markets.size) return result;
  const cost=travelClock(w);
  result.ambulance=quickest(w,tile,hospitals,true,cost);
  result.cart=quickest(w,tile,markets,false,cost);
  return result;
}
