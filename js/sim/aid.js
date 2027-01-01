// The dispatch clock is measured in months. Only an actual collision
// triggers a route search. Saved travel times also drive the street view.
import { CIVIC } from "./world.js";
import { KNOBS } from "./rules.js";
import { aidRoutes, aidRouteOpen, AMBULANCE_RANGE } from "./aid-routes.js";
import { chance } from "./signals.js";
import { hallStock, hallCapacity } from "./meat.js";

export const RISK_REDUCTION=.80;
const TURNOUT=.55; // let the impact clear, then both crews leave together
const EPS=1e-9;
const duration=v=>v ? v.times.at(-1) : Infinity;

function finishLine(call) {
  const ambulance=duration(call.ambulance), cart=duration(call.cart);
  return ambulance<=cart+EPS ? "ambulance" : "cart";
}
const travel=call=>call.travel ?? Math.min(duration(call.ambulance),duration(call.cart));
const arrival=call=>Math.ceil(TURNOUT+travel(call)-EPS);

export function dispatchAid(w,scene,name) {
  if (!w.civic.includes(CIVIC.HOSPITAL)) return null;
  const hospitals=new Set(), markets=new Set();
  for (const other of w.aid.calls) {
    if (other.ambulance) hospitals.add(other.ambulance.station);
    if (other.cart) markets.add(other.cart.station);
  }
  const {tile,id,rail,fled}=scene;
  const {ambulance,cart}=aidRoutes(w,tile,hospitals,markets);
  if (!ambulance) return null;
  // Use an independent draw only for the share of otherwise fatal cases
  // that prompt treatment can save. A responder can never cost a life.
  const treatable=chance(id,tile,w.seedNum^w.tick^0x4bd3)<RISK_REDUCTION;
  const call={id,name,tile,rail,fled,wouldDie:scene.fatal,treatable,
    phase:"outbound",elapsed:0,winner:null,fatal:null,travel:null,
    ambulance:{...ambulance,kind:"ambulance"},cart:cart && {...cart,kind:"cart"}};
  w.patients.add(id);
  w.aid.dispatched++;
  w.aid.calls.push(call);
  return call;
}

// Elapsed travel time on the outward path. The loser turns round at
// the point actually reached, even if that lies halfway along an edge.
export function aidPosition(call,vehicle,fraction=0) {
  const age=call.elapsed+fraction;
  const limit=Math.min(travel(call),duration(vehicle));
  const homeward=age-arrival(call)-1;
  const time=Math.max(0,Math.min(limit,age-TURNOUT)-Math.max(0,homeward));
  const times=vehicle.times;
  let k=0;
  while (k+1<times.length && times[k+1]<=time+EPS) k++;
  const distance=k+1<times.length ? k+Math.max(0,time-times[k])/(times[k+1]-times[k]) : k;
  return {distance,turn:Math.min(1,Math.max(0,1+homeward*2)),
    arrived:age>=TURNOUT+limit-EPS,home:homeward>=limit-EPS};
}

export function aidReport(w) {
  const {calls,dispatched,first,saved,cartFirst}=w.aid;
  const report=calls.map(c=>{
    const vehicle=v=>v && {station:v.station,eta:c.phase==="outbound" ?
      Math.max(0,TURNOUT+duration(v)-c.elapsed) : 0};
    const {id,name,tile,rail,phase,winner,fatal}=c;
    return {id,name,tile,rail,phase,winner,fatal,ambulance:vehicle(c.ambulance),cart:vehicle(c.cart)};
  });
  return {calls:report,dispatched,first,saved,cartFirst};
}

// Resolve on the first arrival, including sub-month differences. Keep the
// vehicle occupied through a brief stop and the drive home. If an edit
// removes both routes, settle the original odds without a phantom pickup.
export function advanceAid(w,resolve) {
  const aid=w.aid;
  if (!aid.calls.length) return;
  const keep=[];
  w.patients.clear();
  for (const c of aid.calls) {
    c.elapsed++;
    const resident=w.byId.get(c.id);
    if (c.phase==="outbound" && (!resident || resident.dead)) {
      continue;
    }
    for (const key of ["ambulance","cart"]) {
      const v=c[key];
      if (v && (!aidRouteOpen(w,v) || (key==="cart" && c.phase==="outbound" &&
        hallStock(w,v.station)>=hallCapacity(w,v.station)))) c[key]=null;
    }
    const cancelled=!c.ambulance && !c.cart;
    if (c.phase==="outbound" && (cancelled || c.elapsed>=arrival(c))) {
      c.winner=cancelled ? null : finishLine(c);
      c.travel=cancelled ? 0 : duration(c[c.winner]);
      if (c.winner==="ambulance") aid.first++;
      if (c.winner==="cart") aid.cartFirst++;
      c.fatal=c.wouldDie && !(c.winner==="ambulance" && c.treatable);
      if (c.wouldDie && !c.fatal) aid.saved++;
      c.phase="scene";
      resolve(c,resident);
    } else if (c.phase==="scene") c.phase="return";
    const done=cancelled || (c.phase==="return" && c.elapsed>=arrival(c)+1+c.travel-EPS);
    if (!done) {
      keep.push(c);
      // Care needs a patient. One who has since left town or died in another
      // way is not "in care" for the length of the drive home.
      const patient=w.byId.get(c.id);
      if (inCare(c) && patient && !patient.dead) w.patients.add(c.id);
    }
  }
  aid.calls=keep;
}

function inCare(c) {
  return !c.fatal && (c.phase!=="return" || c.winner==="ambulance" && c.ambulance);
}

export function readAid(w,data) {
  if (data==null) return;
  const valid=x=>{if (!x) throw Error("Invalid ambulance dispatch");};
  const natural=x=>Number.isSafeInteger(x) && x>=0;
  const tile=i=>natural(i) && i<w.road.length;
  const used=new Set(), patients=new Set();
  for (const key of ["dispatched","first","saved","cartFirst"]) valid(natural(data[key]));
  valid(data.saved<=data.first && data.first+data.cartFirst<=data.dispatched &&
    Array.isArray(data.calls) && data.calls.length<=Math.min(data.dispatched,w.road.length));
  for (const c of data.calls) {
    valid(c && natural(c.id) && tile(c.tile) && typeof c.name==="string" &&
      ["outbound","scene","return"].includes(c.phase) && natural(c.elapsed) &&
      [c.rail,c.fled,c.wouldDie,c.treatable].every(b=>typeof b==="boolean"));
    valid(c.ambulance || c.cart);
    for (const kind of ["ambulance","cart"]) {
      const v=c[kind];
      if (v===null) continue;
      valid(v && v.kind===kind && tile(v.station) && !used.has(v.station));
      used.add(v.station);
      const {path,times}=v;
      valid(Array.isArray(path) && Array.isArray(times) && path.length===times.length &&
        path.length<=(kind==="ambulance"?AMBULANCE_RANGE:KNOBS.MEAT_ROAD)+1 &&
        path.at(-1)===c.tile && times[0]===0);
      for (let j=0;j<path.length;j++) {
        const i=path[j], prev=path[j-1];
        valid(tile(i) && Number.isFinite(times[j]) && (!j ||
          times[j]>times[j-1] && times[j]-times[j-1]<=2 &&
          Math.abs(i%w.w-prev%w.w)+Math.abs(Math.floor(i/w.w)-Math.floor(prev/w.w))===1));
      }
    }
    if (c.phase==="outbound") valid(c.winner===null && c.fatal===null && c.travel===null && c.elapsed<arrival(c));
    else valid(["ambulance","cart"].includes(c.winner) && typeof c.fatal==="boolean" &&
      Number.isFinite(c.travel) && c.travel>=0 && c.travel<=KNOBS.MEAT_ROAD*2 &&
      (c.phase==="scene" ? c.elapsed===arrival(c) : c.elapsed>arrival(c)));
    if (inCare(c)) {
      valid(!patients.has(c.id));
      patients.add(c.id);
    }
  }
  // Older saves can predate removeCitizen's cleanup. Validate every vehicle
  // first, then cancel only outbound trips whose patient has left. Crews at
  // the scene or returning still occupy their vehicles until they get home.
  const here=new Set(w.citizens.map(c=>c.id));
  w.aid=JSON.parse(JSON.stringify(data));
  w.aid.calls=w.aid.calls.filter(c=>c.phase!=="outbound" || here.has(c.id));
  w.patients=new Set([...patients].filter(id=>here.has(id)));
}
