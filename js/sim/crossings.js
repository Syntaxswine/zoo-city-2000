// At the close of each month settle only encounters on the road network.
// Neither the camera nor the number of sampled walkers can decide an injury.
import { CIVIC, ROAD } from "./world.js";
import { policy } from "./governance.js";
import { KNOBS } from "./rules.js";
import { isRiskTaker } from "./risk.js";
import { watchTraffic } from "./traffic-stops.js";
import { pursuitWindow, stopAtCrash } from "./pursuit-crashes.js";
import { responseProgress, routeOpen } from "./responses.js";
import { ageYears } from "./census.js";
import { removeCitizen, holdFuneral } from "./citizens.js";
import { openFile } from "./justice.js";
import { purchaseAccident, receiveAccident } from "./meat.js";
import { advanceAid, dispatchAid } from "./aid.js";
import { walkingPlan, routineWalks, benchBreaks } from "./walks.js";
import { pendingBreaks } from "./bench-breaks.js";
import { goodsRouteOpen } from "./goods.js";
import { onCrossing, pedestrianContact, roadClock, roadContacts } from "./junctions.js";
import { post } from "./budget.js";
import { boulevardMap, section } from "../boulevards.js";
import { motorGrid, motorTrips } from "../motor-trips.js";
import { bookVisitor } from "./parking.js";
import { atGrade, marked, driverRisk, impatient, gateAt, operatingTrack, trainArrivals, streetTime, walkLight, MONTH, chance } from "./signals.js";

import { CLEARANCE_TIME } from "./road-wrecks.js";
export { CLEARANCE_TIME };
export const CLEARANCE_COST=25;

// A late collision can still be clearing when the month turns. This is
// presentation state, like pedestrian incidents, never an injury queue.
export function activeTrainCrashes(w,fraction,visit) {
  function show(rows,clock) {
    for (const scene of rows) {
      const t=clock-scene.at;
      if (t>=-.71 && t<CLEARANCE_TIME && atGrade(w,scene.tile)) visit(scene,t);
    }
  }
  if (w.trainIncidents?.length) show(w.trainIncidents,(fraction+1)*MONTH);
  show(crossingPlan(w).trainCrashes,fraction*MONTH);
}

export function activeRoadCrashes(w,fraction,visit) {
  function show(rows,clock) {
    for (const scene of rows) {
      const t=clock-scene.at;
      if (t>=-(scene.kind && scene.kind!=="junction" ? MONTH : .71) && t<CLEARANCE_TIME && w.road[scene.tile]===ROAD.ROAD) visit(scene,t);
    }
  }
  if (w.roadIncidents?.length) show(w.roadIncidents,(fraction+1)*MONTH);
  show(crossingPlan(w).roadCrashes,fraction*MONTH);
}

// Inspection reads the same cached timetable as the painted street.
// Never announce a crash before the vehicles touch.
export function roadClosureAt(w,i,fraction) {
  if(w.road[i]!==ROAD.ROAD) return;
  let result;
  activeRoadCrashes(w,fraction,(hit,t)=>{
    if(t>=0 && hit.tile===i) result=hit.kind||"junction";
  });
  return result;
}

export function crossingInfo(w,i,fraction=0) {
  if (!w.road[i] && !w.rail[i]) return null;
  const rail=!!w.rail[i], activeRail=operatingTrack(w,i), traffic=w.traffic[i]||0;
  const incidents=w.safety?.spots?.[i]||0, protectedWay=marked(w,i);
  const trainCars=w.safety?.trainSpots?.[i]||0, level=atGrade(w,i);
  const carCrashes=w.safety?.carSpots?.[i]||0;
  const danger=carCrashes || activeRail && w.road[i] || trainCars || incidents>1 || traffic>=20 ? "High" :
    incidents || traffic>=8 || activeRail ? "Elevated" : "Low";
  return {marked:protectedWay,rail,activeRail,traffic,danger,incidents,trainCars,carCrashes,atGrade:level,
    gate:level && activeRail ? gateAt(w,i,fraction*MONTH) : 0};
}

function motorPasses(w,points,watch,pursuit,moving) {
  const {occupied,tiles}=pursuit;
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
      record(i,{at,origin:r.hub,from:r.path[k-1]??r.path[1],model:r.kind,scheduled:true,pace:(r.next-r.progress)/(MONTH*(1-lag))});
    }
  }

  // Private cars and commercial lorries use the same motor origins,
  // legal exits, destinations and loading drives as street-life. Sample
  // the departures on a stable simulation clock, independent of frame rate.
  const {exits,step}=motorGrid(w);
  const {queue,plan}=motorTrips(w,exits,step,boulevardMap(w));
  const busy=new Set(), visitorBays=new Map();
  for (let k=0;k<Math.min(queue.length,64);k++) {
    const source=queue[(k+w.tick)%queue.length];
    const trip=plan(source,busy,false,visitorBays);
    if (!trip || occupied.has(trip.driverId)) continue;
    busy.add(trip.stop);
    if (trip.parking) bookVisitor(visitorBays,trip.parking);
    const {route,origin,freight}=trip;
    const speed=(freight?1.24:1.50)+.36*chance(origin,w.seedNum,53);
    const phase=chance(origin,w.seedNum,827)*route.length;
    const begin=phase+streetTime(w)*speed;
    moving.push({trip,speed,begin});
    if (!watch && !points.size) continue;
    for (let s=Math.ceil(begin-.26*speed);s<begin+(MONTH+.26)*speed;s++) {
      const pos=(s+route.length)%route.length;
      const from=route[(pos+route.length-1)%route.length].i;
      const leg=route[pos];
      if (!watch && !points.has(leg.i)) continue;
      const car={at:(s-begin)/speed,origin,driverId:trip.driverId,from,model:freight?"lorry":"saloon"};
      if (watch && car.driverId && !w.rail[leg.i]) watch.see(trip,pos,{...car,speed});
      if (!points.has(leg.i)) continue;
      if (tiles.has(leg.i) && !trip.drive && !leg.visit && !leg.home &&
          Math.abs(from%w.w-leg.i%w.w)+Math.abs(Math.floor(from/w.w)-Math.floor(leg.i/w.w))===1)
        car.speed=speed;
      if (w.rail[leg.i]) {
        // Only an ordinary through trip can run a railway gate. Private
        // drives and scheduled service vehicles keep their real itinerary.
        if (trip.drive || route[(pos+1)%route.length].i-leg.i!==leg.i-from) continue;
        car.speed=speed;
        car.inner=!!leg.inner;
      }
      record(leg.i,car);
    }
  }
  return passes;
}

function railEncounters(w,arrivals,passes,drivers,locations) {
  const crashes=[];
  for (const {tile,at,heading} of arrivals) {
    const cars=passes.get(tile);
    if (!cars?.length || !heading) continue;
    const group=section(w,tile,boulevardMap(w)[tile]).filter(i=>atGrade(w,i));
    if (group.some(i=>locations.has(i))) continue;
    for (const car of cars) {
      // A warning alone is safe. At first physical contact the car's
      // centre has to be within one bonnet length of the rail, travelling
      // across it. Keep the household and goods demand samples separate.
      if (car.scheduled || drivers.has(car.origin) || Math.abs(tile-car.from)===Math.abs(heading) ||
          Math.abs(car.at-at)*car.speed>.28) continue;
      const pressure=driverRisk(w,tile), rush=impatient(w,tile,car);
      const risk=isRiskTaker(w,car.driverId) ? .12+.34*pressure :
        rush ? .06+.29*pressure : .005+.009*pressure;
      if (chance(car.origin^w.seedNum,tile,w.tick^0x51a7)>=risk) continue;
      crashes.push({tile,at,heading,group,car});
      drivers.add(car.origin);
      for (const i of group) locations.add(i);
      break;
    }
  }
  return crashes;
}

const plans=new WeakMap();
export function crossingPlan(w) {
  const old=plans.get(w);
  if (old && old.tick===w.tick && old.edits===w.log.length && old.state===w.infrastructure &&
      old.revision===w._roadRevision && old.plaza===w._plazaRevision && old.goods===w.goods && old.safety===w.safety && old.fleet===w.responses) return old;
  const waits={}, risks=[], crashes=[], points=new Set(), feet=new Map();
  const pursuit=pursuitWindow(w,routeOpen);
  for (const tile of pursuit.tiles.keys()) points.add(tile);
  const salt=w.tick^w.seedNum;
  for (const {c,path,speed,age,stop} of routineWalks(w)) {
    const walk=walkingPlan(w,c.id,path,speed,stop);
    const debt=(w.safety.waits[c.id]||0)+walk.held;
    if (debt) waits[c.id]=debt;
    const prior=onCrossing(w,c.id,walk);
    for (const entry of prior ? [prior,...(walk.entries||[])] : walk.entries||[]) {
      const {tile:i,at,jay}=entry;
      if (pursuit.occupied.has(c.id)) continue;
      if (pursuit.tiles.size && at>=0) pursuit.walker(c,age,entry,speed);
      const rail=!!w.rail[i];
      const risky=jay && (!marked(w,i) || !walkLight(streetTime(w)+at));
      if (rail) {
        // The crossing bell starts before the locomotive. A late dash
        // can beat the train; only physical overlap with rolling stock
        // counts. Station riders never produce walking entries here.
        if (!jay || !operatingTrack(w,i) || chance(c.id,i,salt^0x76ef)>=.14) continue;
        let hit;
        for (let t=at+.22/speed;t<=at+.76/speed;t+=.10) {
          if (gateAt(w,i,t)===2) { hit=t;break; }
        }
        if (hit!=null) risks.push({c,age,entry,at:hit,rail:true});
      } else {
        const foot={c,age,entry,speed,risky,cut:jay && !marked(w,i)};
        if (!feet.has(i)) feet.set(i,[]);
        feet.get(i).push(foot);
        if (w.goods.runs.length) points.add(i);
        risks.push(foot);
      }
    }
  }

  const arrivals=trainArrivals(w);
  for (const a of arrivals) points.add(a.tile);
  const patrols=w.responses.filter(r=>r.kind==="police" && r.patrol && !r.stop && !r.offDuty && routeOpen(w,r));
  const watch=patrols.length ? watchTraffic(w,patrols,responseProgress) : null;
  const meters=policy(w,"parkingMeters") &&
    (w.civic.includes(CIVIC.PARKING_STRIP) || w.civic.includes(CIVIC.PUBLIC_PARKING)) ? [] : null;
  const moving=[];
  const passes=motorPasses(w,points,watch,pursuit,moving);
  // Commit the earliest pair, then recompute following traffic. A queue
  // can prevent a later impact or delay a metered arrival past month end.
  const roadCrashes=[], drivers=new Set(), people=new Set(), locations=new Set();
  let junctions,trainCrashes;
  for (;;) {
    crashes.length=0;
    if(meters) meters.length=0;
    people.clear(); drivers.clear(); locations.clear();
    for(const hit of roadCrashes) {
      locations.add(hit.tile);
      drivers.add(hit.car.origin);
      drivers.add(hit.other.origin);
    }
    junctions=roadClock(w,moving,feet,meters,roadCrashes);
    for (const foot of risks) {
      const {c,age,entry,rail=false,risky}=foot;
      const {tile,from}=entry;
      if (people.has(c.id) || locations.has(tile)) continue;
      const contact=rail ? foot : pedestrianContact(foot,passes.get(tile),junctions.passes.get(tile),drivers);
      if (!contact) continue;
      const {at,car}=contact;
      const rash=!!car && impatient(w,tile,car);
      const fatal=chance(c.id,tile,salt^0xac37)<(rail ? .79 : rash ? .39 : .25);
      const flight=isRiskTaker(w,car?.driverId) ? (rash ? .94 : .82) : (rash ? .84 : .55);
      const fled=!rail && chance(c.id,tile,salt^0x9501)<flight;
      // Keep an anonymous trip anonymous. Never implicate an unrelated
      // neighbour or co-worker after an incident.
      const driver=fled ? car.driverId || 0 : 0;
      crashes.push({id:c.id,species:c.species,age,tile,from,at,rail,jay:rail || risky,
        fatal,fled,driver,rash,car:car||null});
      if (car) drivers.add(car.origin);
      locations.add(tile);
      people.add(c.id);
    }
    trainCrashes=railEncounters(w,arrivals,passes,drivers,locations);
    const next=roadContacts(junctions,drivers,locations)[0];
    if(!next) break;
    roadCrashes.push(next);
  }
  // Reserve both drivers during a two-car incident. Police may neither
  // intercept one of those trips nor record the same impact twice.
  const vehicles=roadCrashes.length ? [...trainCrashes,...roadCrashes.flatMap(({tile,at,car,other})=>
    [{tile,at,car},{tile,at,car:other}])] : trainCrashes;
  const collisions=pursuit.match(passes,crashes,vehicles,locations);
  const sightings=watch?.choose(crashes,vehicles,collisions);
  const meterVisits=[];
  if (meters?.length) {
    // Drivers intercepted or wrecked en route never reach the meter.
    const interruptions=[...crashes,...vehicles,...collisions.values(),...(sightings?.values() || [])];
    for (const visit of meters) {
      if (!interruptions.some(e=>(e.car || e.stop)?.origin===visit.origin && e.at<=visit.at))
        meterVisits.push(visit.site);
    }
  }
  const result={tick:w.tick,edits:w.log.length,state:w.infrastructure,revision:w._roadRevision,plaza:w._plazaRevision,
    goods:w.goods,safety:w.safety,crashes,waits,rests:pendingBreaks(w,benchBreaks(w)),trainCrashes,fleet:w.responses,
    collisions,sightings,meterVisits,junctions,roadCrashes};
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
  // removeCitizen clears the victim from the wait and rest ledgers, as it does for every other way of leaving.
  removeCitizen(w,c,rail ? "train accident" : fled ? "hit-and-run" : "road accident");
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
  const {waits,rests,crashes,trainCrashes,roadCrashes,junctions,sightings,collisions,meterVisits}=crossingPlan(w);
  w.safety={...w.safety,waits};
  if (rests) w.safety.rests=rests;
  else delete w.safety.rests;
  w.incidents=crashes;
  w.trainIncidents=trainCrashes;
  w.roadIncidents=roadCrashes;
  w.motorPositions=junctions.saved;
  const out={notices:[],deaths:0,funerals:0,meetings:[],sightings,meterVisits};
  const address=i=>"("+i%w.w+", "+Math.floor(i/w.w)+")";
  function report(kind,scene,line) {
    out.notices.push(line);
    w.events.log.push({t:w.tick,id:kind,tile:scene.tile,line,links:[scene.id],who:[scene.id]});
  }
  // File the charge before the ambulance, death or a household move can
  // change the victim's address. The ordinary injury path handles care.
  for (const r of w.responses) {
    const hit=collisions.get(r.station);
    if (hit && stopAtCrash(w,r,hit,out.notices) && hit.car) post(w,"clearance",-CLEARANCE_COST);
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
    if (scene.pursuit) line+="A fleeing driver lost control during a police pursuit.";
    else if (rail) line+="A train was passing as the pedestrian slipped past the bell.";
    else {
      line+=rash ? "A driver forced a way through traffic." :
        !marked(w,tile) ? "The pedestrian crossed midblock." : scene.jay ? "The pedestrian crossed against the light." : "The driver failed to yield at a crossing.";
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
  for (const {tile,kind,car,other} of roadCrashes) {
    const s=w.safety;
    s.carCrashes=(s.carCrashes||0)+1;
    const spots=s.carSpots??={};
    spots[tile]=(spots[tile]||0)+1;
    post(w,"clearance",-CLEARANCE_COST);
    const cause=kind==="rear-end" ? "rear-ended a stopped" :
      kind==="sideswipe" ? "sideswiped a stopped" : "collided with a";
    const line="ROAD COLLISION — A "+car.model+" "+cause+" "+other.model+" at "+address(tile)+
      ". Road blocked during clearance (§"+CLEARANCE_COST+").";
    out.notices.push(line);
    w.events.log.push({t:w.tick,id:"carCollision",tile,line});
  }
  for (const {tile,car} of trainCrashes) {
    const s=w.safety;
    s.trainCars++;
    s.trainSpots[tile]=(s.trainSpots[tile]||0)+1;
    post(w,"clearance",-CLEARANCE_COST);
    const line="LEVEL CROSSING — A train struck a "+car.model+" at "+address(tile)+
      " after the driver ran the gate. Crews cleared the road for §"+CLEARANCE_COST+".";
    out.notices.push(line);
    w.events.log.push({t:w.tick,id:"trainCollision",tile,line});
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
  const trainCars=data.trainCars===undefined ? 0 : data.trainCars;
  const trainSpots=data.trainSpots===undefined ? {} : data.trainSpots;
  const carSpots=data.carSpots===undefined ? {} : data.carSpots;
  const carCrashes=data.carCrashes===undefined ? 0 : data.carCrashes;
  valid(count(trainCars) && count(carCrashes));
  for (const key of ["spots","waits","trainSpots","carSpots"]) {
    const rows=key==="trainSpots" ? trainSpots : key==="carSpots" ? carSpots : data[key];
    valid(rows && typeof rows==="object" && !Array.isArray(rows));
    for (const [i,v] of Object.entries(rows)) {
      valid(count(+i) && String(+i)===i);
      valid(key!=="waits" ? +i<w.w*w.h && count(v) : Number.isFinite(v) && v>=0);
    }
  }
  if (data.rests!==undefined) {
    valid(data.rests && typeof data.rests==="object" && !Array.isArray(data.rests));
    const seats=new Set();
    for (const [key,r] of Object.entries(data.rests)) {
      valid(r && count(r.id) && String(r.id)===key && data.waits[key]>0);
      valid([r.seat,r.tile,r.from,r.to,r.k].every(i=>count(i) && i<w.w*w.h));
      valid(typeof r.back==="boolean" && typeof r.resting==="boolean" && !seats.has(r.seat));
      valid(Number.isFinite(r.startAt) && r.startAt>=0 && Number.isFinite(r.release) &&
        r.release>r.startAt && r.release-r.startAt<=16);
      seats.add(r.seat);
    }
  }
  valid(Object.values(trainSpots).reduce((n,x)=>n+x,0)===trainCars);
  valid(Object.values(carSpots).reduce((n,x)=>n+x,0)===carCrashes);
  return {...data,...(carCrashes ? {carSpots:{...carSpots}} : {}),spots:{...data.spots},waits:{...data.waits},trainCars,trainSpots:{...trainSpots}};
}
