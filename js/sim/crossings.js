// At the close of each month settle only encounters on the road network.
// Neither the camera nor the number of sampled walkers can decide an injury.
import { absent, ROAD } from "./world.js";
import { KNOBS } from "./rules.js";
import { ageYears } from "./census.js";
import { SPECIES_BY_ID } from "./species.js";
import { removeCitizen, holdFuneral } from "./citizens.js";
import { openFile } from "./justice.js";
import { purchaseAccident, receiveAccident } from "./meat.js";
import { advanceAid, dispatchAid } from "./aid.js";
import { walkSpeed, walkingPlan, strollPath, JOB_STAND, STROLL_STAND } from "./walks.js";
import { goodsRouteOpen } from "./goods.js";
import { boulevardMap } from "../boulevards.js";
import { motorGrid, motorTrips } from "../motor-trips.js";
import { marked, driverRisk, impatient, gateAt, operatingTrack, streetTime, walkLight, MONTH, chance } from "./signals.js";

export function crossingInfo(w,i) {
  if (!w.road[i] && !w.rail[i]) return null;
  const rail=!!w.rail[i], activeRail=operatingTrack(w,i), traffic=w.traffic[i]||0;
  const incidents=w.safety?.spots?.[i]||0, protectedWay=marked(w,i);
  const danger=activeRail && w.road[i] || incidents>1 || traffic>=20 ? "High" :
    incidents || traffic>=8 || activeRail ? "Elevated" : "Low";
  return {marked:protectedWay,rail,activeRail,traffic,danger,incidents};
}

function motorPasses(w,points) {
  const passes=new Map();
  function record(i,car) {
    if (!points.has(i) || w.road[i]!==ROAD.ROAD || w.wall[i] || w.flooded[i] || w.burning[i]) return;
    if (!passes.has(i)) passes.set(i,[]);
    passes.get(i).push(car);
  }
  // Actual delivery runs have exact sub-month positions, including the
  // queue at a warehouse. A vehicle still parked cannot cause a crash.
  for (const r of w.goods.runs) {
    if (r.kind==="walk" || r.lag===1 || r.next<=r.progress) continue;
    for (let k=Math.ceil(r.progress);k<=r.next;k++) {
      const i=r.path[k];
      if (!points.has(i) || !goodsRouteOpen(w,r)) continue;
      const lag=r.lag||0;
      const at=MONTH*(lag+(1-lag)*(k-r.progress)/(r.next-r.progress));
      record(i,{at,origin:r.hub,from:r.path[k-1]??r.path[1],model:r.kind,scheduled:true});
    }
  }

  // Private cars and commercial lorries use the same motor origins,
  // legal exits, destinations and loading drives as street-life. Sample
  // the departures on a stable simulation clock, independent of frame rate.
  const {exits,step}=motorGrid(w);
  const {queue,plan}=motorTrips(w,exits,step,boulevardMap(w));
  const busy=new Set();
  for (let k=0;k<Math.min(queue.length,64);k++) {
    const source=queue[(k+w.tick)%queue.length];
    const trip=plan(source,busy);
    if (!trip) continue;
    busy.add(trip.stop);
    const {route,origin,freight}=trip;
    const speed=(freight?1.24:1.50)+.36*chance(origin,w.seedNum,53);
    const begin=chance(origin,w.seedNum,827)*route.length+streetTime(w)*speed;
    for (let s=Math.ceil(begin-.26*speed);s<begin+(MONTH+.26)*speed;s++) {
      const pos=(s+route.length)%route.length;
      const from=route[(pos+route.length-1)%route.length].i;
      record(route[pos].i,{at:(s-begin)/speed,origin,from,model:freight?"lorry":"saloon"});
    }
  }
  return passes;
}

function findDriver(w,car,victim) {
  if (!car) return 0;
  const privateCar=car.model==="saloon";
  for (const c of w.citizens) if (c!==victim && !c.dead && !c.onLeave &&
      (privateCar ? c.home : c.job)===car.origin &&
      ageYears(w,c)>=KNOBS.ADULT_AGE && !absent(w,c)) return c.id;
  return 0;
}

const plans=new WeakMap();
export function crossingPlan(w) {
  const old=plans.get(w);
  if (old && old.tick===w.tick && old.edits===w.log.length && old.state===w.infrastructure &&
      old.revision===w._roadRevision && old.goods===w.goods && old.safety===w.safety) return old;
  const waits={}, risks=[], crashes=[], points=new Set();
  const salt=w.tick^w.seedNum;
  for (const c of w.citizens) {
    if (c.dead || c.home<0 || c.onLeave || c.parkTrip || absent(w,c)) continue;
    const years=ageYears(w,c);
    if (years<KNOBS.ADULT_AGE) continue;
    const commute=!c.stale && c.path?.length>1;
    const path=commute ? c.path : strollPath(w,c.home);
    if (!path) continue;
    const age=years>=SPECIES_BY_ID[c.species].retire ? "elder":"adult";
    const speed=walkSpeed(c.species,age);
    const walk=walkingPlan(w,c.id,path,speed,commute ? JOB_STAND : STROLL_STAND);
    const debt=(w.safety.waits[c.id]||0)+walk.held;
    if (debt) waits[c.id]=debt;
    for (const entry of walk.entries||[]) {
      const {tile:i,at,jay}=entry;
      const rail=!!w.rail[i], busy=driverRisk(w,i);
      const roll=chance(c.id,i,salt^0x76ef);
      const risky=jay && (!marked(w,i) || !walkLight(streetTime(w)+at));
      if (rail) {
        // The crossing bell starts before the locomotive. A late dash
        // can beat the train; only physical overlap with rolling stock
        // counts. Station riders never produce walking entries here.
        if (!jay || !operatingTrack(w,i) || roll>=.14) continue;
        let hit;
        for (let t=at+.22/speed;t<=at+.76/speed;t+=.10) {
          if (gateAt(w,i,t)===2) { hit=t;break; }
        }
        if (hit!=null) risks.push({c,age,entry,at:hit,rail:true});
      } else if (roll<(risky ? .026+.040*busy : busy*.018)) {
        points.add(i);
        risks.push({c,age,entry,at:at+.45/speed,risky});
      }
    }
  }

  const passes=points.size ? motorPasses(w,points) : null;
  const drivers=new Set(), people=new Set(), locations=new Set();
  for (const {c,age,entry,at,rail=false,risky} of risks) {
    const {tile,from}=entry;
    if (people.has(c.id) || locations.has(tile)) continue;
    const car=!rail && passes.get(tile)?.find(v=>!drivers.has(v.origin) &&
      Math.abs(v.at-at)<.39 && (risky || impatient(w,tile,v.origin)));
    if (!rail && !car) continue;
    const rash=!!car && impatient(w,tile,car.origin);
    const fatal=chance(c.id,tile,salt^0xac37)<(rail ? .79 : rash ? .39 : .25);
    const fled=!rail && chance(c.id,tile,salt^0x9501)<(rash ? .84 : .55);
    const driver=fled ? findDriver(w,car,c) : 0;
    crashes.push({id:c.id,species:c.species,age,tile,from,at,rail,jay:rail || risky,
      fatal,fled,driver,rash,car:car||null});
    if (car) drivers.add(car.origin);
    locations.add(tile);
    people.add(c.id);
  }
  const result={tick:w.tick,edits:w.log.length,state:w.infrastructure,revision:w._roadRevision,
    goods:w.goods,safety:w.safety,crashes,waits};
  plans.set(w,result);
  return result;
}

// Keep one death, funeral and stock transaction per crash, whether the
// outcome is immediate or was deferred while an ambulance was on the road.
function settle(w,out,c,scene,assisted) {
  const {id,tile,rail,fatal,fled}=scene;
  if (!fatal) {
    c.moodPenalty=Math.min(c.moodPenaltyUntil>w.tick ? c.moodPenalty : 0,rail ? -18 : -12);
    c.moodPenaltyUntil=Math.max(c.moodPenaltyUntil||0,w.tick+4);
    return -1;
  }
  const body={id,name:c.name+" "+c.surname,species:c.species,age:ageYears(w,c),home:c.home};
  const friends=c.friends.slice(), family=w.hhById.get(c.household)?.members.slice()||[];
  removeCitizen(w,c,rail ? "train accident" : fled ? "hit-and-run" : "road accident");
  delete w.safety.waits[id];
  holdFuneral(w,friends,out);
  for (const member of family) {
    const relative=w.byId.get(member);
    if (relative) relative.grief=w.tick+12;
  }
  out.deaths++;
  w.safety.fatal++;
  let hall=-1;
  if (assisted) {
    if (scene.winner==="cart" && receiveAccident(w,scene.cart.station)) hall=scene.cart.station;
  } else if (chance(id,tile,w.seedNum^w.tick^0x68dc)<KNOBS.MEAT_BUY_P) {
    hall=purchaseAccident(w,tile,body);
  }
  if (hall>=0) w.safety.market++;
  return hall;
}

export function crossingMonth(w) {
  const {waits,crashes}=crossingPlan(w);
  w.safety={...w.safety,waits};
  w.incidents=crashes;
  const out={notices:[],deaths:0,funerals:0,meetings:[]};
  const address=i=>"("+i%w.w+", "+Math.floor(i/w.w)+")";
  function report(kind,scene,line) {
    out.notices.push(line);
    w.events.log.push({t:w.tick,id:kind,tile:scene.tile,line,links:[scene.id],who:[scene.id]});
  }
  advanceAid(w,(call,c)=>{
    const hall=settle(w,out,c,call,true);
    call.collected=hall>=0;
    const result=call.winner==="ambulance"
      ? (call.cart ? "The ambulance beat the cart" : "The ambulance arrived")
      : call.winner==="cart" ? "The meat cart arrived first" : "The road was cut off";
    let line="AMBULANCE — "+result+" at "+address(call.tile)+". "+call.name;
    if (call.fatal) line+=" died of the injuries.";
    else if (call.wouldDie) line+=" was saved by the crew.";
    else line+=" survived.";
    if (hall>=0) line+=" The cart collected the victim for the market at "+address(hall)+".";
    else if (call.winner==="cart") line+=" The cart went home empty.";
    report("ambulance",call,line);
  });
  for (const scene of crashes) {
    const {id,tile,rail,fatal,fled,driver,rash}=scene;
    const c=w.byId.get(id);
    if (!c || c.dead || w.patients.has(id)) continue;
    const s=w.safety, name=c.name+" "+c.surname;
    s[rail ? "rail":"road"]++;
    s.spots[tile]=(s.spots[tile]||0)+1;
    if (fled) s.fled++;
    const call=dispatchAid(w,scene,name);
    const heading=rail ? "LEVEL CROSSING" : fled ? "HIT AND RUN" : "ROAD ACCIDENT";
    let line=heading+" — "+name+(!call && fatal ? " was killed" : " was injured")+
      " at "+address(tile)+". ";
    if (rail) line+="A train was passing as the pedestrian slipped past the bell.";
    else {
      line+=rash ? "A driver forced a way through traffic." :
        marked(w,tile) ? "The pedestrian crossed against the light." : "The pedestrian crossed midblock.";
      line+=fled ? " The driver fled." : " The driver stopped.";
    }
    if (call) {
      line+=" An ambulance left the hospital at "+address(call.ambulance.station)+".";
      if (call.cart) line+=" A meat cart is racing it from "+address(call.cart.station)+".";
    } else {
      const hall=settle(w,out,c,scene,false);
      if (hall>=0) line+=" A cart from the meat market at "+address(hall)+" collected the victim.";
    }
    // Investigate at impact, even while the casualty's fate is undecided.
    if (fled && driver && w.byId.has(driver))
      openFile(w,{tile,culpritId:driver,victimId:id,cause:"hit-and-run",line});
    report("accident",scene,line);
  }
  return out;
}

// The clock and incident ledger are absent from pre-crossing saves.
export function readSafety(w,data) {
  if (data==null) return w.safety;
  const valid=(v)=>{if(!v) throw Error("Invalid street safety record");};
  const count=n=>Number.isSafeInteger(n) && n>=0;
  for (const name of ["road","rail","fled","fatal","market"]) valid(count(data[name]));
  valid(data.fled<=data.road && data.fatal<=data.road+data.rail && data.market<=data.fatal);
  for (const key of ["spots","waits"]) {
    const rows=data[key];
    valid(rows && typeof rows==="object" && !Array.isArray(rows));
    for (const [i,v] of Object.entries(rows)) {
      valid(count(+i) && String(+i)===i);
      valid(key==="spots" ? +i<w.w*w.h && count(v) : Number.isFinite(v) && v>=0);
    }
  }
  return {...data,spots:{...data.spots},waits:{...data.waits}};
}
