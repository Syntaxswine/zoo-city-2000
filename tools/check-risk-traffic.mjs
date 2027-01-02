// A real commuter and a real shop lorry meet on the same street. The
// first case passes a loading truck, the second a queue at a red light.
import assert from "node:assert/strict";
import { driveway } from "./parking-fixture.mjs";
import { createWorld, ROAD, ZONE } from "../js/sim/world.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { CLASS } from "../js/sim/wealth.js";
import { load, save, rebuildDerived, stateHash } from "../js/sim/save.js";
import { expandedCity } from "../js/sim/expand.js";
import { isRiskTaker } from "../js/sim/risk.js";
import { crossingChoice, impatient, marked, stopCars, MONTH } from "../js/sim/signals.js";
import { crossingPlan } from "../js/sim/crossings.js";
import { apply } from "../js/sim/ops.js";
import { createStreetLife } from "../js/street-life.js";
import { tryPass } from "../js/overtaking.js";
import { sample } from "./crossing-town.mjs";

const at=(x,y=30)=>64*y+x;
function district(light=true,vertical=false) {
  const w=createWorld({seed:"King Street 3",w:64,h:64});
  const tile=(x,y=30)=>vertical ? at(y,x) : at(x,y);
  w.terrain.fill(0);
  w.rail.fill(0);
  w.road.fill(0);
  for (let x=2;x<56;x++) w.road[tile(x)]=ROAD.ROAD;
  if (light) for (let y=20;y<=40;y++) w.road[tile(21,y)]=ROAD.ROAD;
  function zone(x,y,z) {
    const i=tile(x,y);
    w.zone[i]=z;
    w.tier[i]=2;
    w.maxTier[i]=3;
    w.since[i]=1;
    return i;
  }
  const home=zone(9,31,ZONE.R), shop=zone(12,29,ZONE.C);
  const mill=zone(light?30:21,29,ZONE.I), office=zone(43,29,ZONE.I);
  for (const [k,job] of [office,shop,mill].entries()) {
    const hh=createHousehold(w,"rabbit",1);
    placeHousehold(w,hh,k ? zone(13+k,31,ZONE.R) : home);
    const c=w.byId.get(hh.members[0]);
    c.job=job;
    c.born=-265;
  }
  w.roadsDirty=true;
  rebuildDerived(w);
  const parking=apply(w,{kind:"publicParking",tx:vertical?31:42,ty:vertical?42:31});
  assert.ok(parking.ok,parking.reason);
  driveway(w,tile(11,29));
  w.klass[home]=CLASS.AFFLUENT;
  return {w,home,shop,office,mill};
}

{
  const {w,home}=district(), junction=at(21);
  assert.ok(marked(w,junction));
  const copy=load(save(w)), region=expandedCity(w);
  const groups=[{n:0,jay:0,rail:0,block:0},{n:0,jay:0,rail:0,block:0}];
  const rail=at(15);
  w.rail[rail]=1;
  const before=stateHash(w);
  for(let id=1;id<=10000;id++){
    const bold=isRiskTaker(w,id), g=groups[+bold];
    assert.equal(isRiskTaker(copy,id),bold);
    assert.equal(isRiskTaker(region,id),bold);
    g.n++;
    if (crossingChoice(w,id,junction)===2) g.jay++;
    if (crossingChoice(w,id,at(11))===2) g.block++;
    if (crossingChoice(w,id,rail)===2) g.rail++;
  }
  const [regular,bold]=groups;
  assert.ok(bold.n>1350 && bold.n<1650);
  for (const k of ["jay","rail","block"]) {
    assert.ok(bold[k]/bold.n>3*regular[k]/regular.n);
    assert.ok(bold[k]<bold.n/2 && regular[k]>0);
  }
  assert.equal(stateHash(w),before);
  assert.equal(isRiskTaker(w,0),false);
  assert.equal(isRiskTaker(w,1),true);
  const calm=w.citizens.find(c=>!isRiskTaker(w,c.id));
  const counts=[0,0];
  w.traffic[junction]=8;
  for (let t=0;t<2000;t++) [calm.id,1].forEach((driverId,k)=>{
    const trip={driverId,origin:home};
    counts[k]+=+impatient(w,junction,trip,t);
    assert.equal(impatient(w,junction,{...trip,scheduled:true},t),false);
  });
  assert.ok(counts[0]>0 && counts[1]>counts[0]*1.6 && counts[1]<1900);
  console.log("Street decisions per cohort",groups,"red light choices",counts);
}

function trace(light,fps=24,vertical=false) {
  const {w,home,shop,office}=district(light,vertical);
  const junction=vertical ? at(30,21) : at(21);
  const forward=p=>vertical ? p.ty : p.tx;
  const right=p=>vertical ? 30-p.tx : p.ty-30;
  const street=createStreetLife(w);
  const car=street.list().find(c=>c.run.origin===home);
  const truck=street.list().find(c=>c.run.origin===shop);
  assert.equal(car.run.driverId,1);
  assert.equal(car.run.destination,office);
  assert.equal(truck.run.driverId,2);
  let changed=false, ahead=false, cut=false, wake=false, stopped=false, waited=false;
  const path=[];
  for (let frame=0;frame<fps*12.5;frame++) {
    const now=frame/fps;
    const last=car.pose;
    if (Math.floor(now/MONTH)!==w.tick) {
      w.tick++;
      street.refresh();
    }
    street.update(1/fps,[],now);
    assert.ok(street.list().includes(car) && street.list().includes(truck));
    assert.ok(Math.hypot(car.pose.tx-last.tx,car.pose.ty-last.ty)<=2.02/fps);
    const distance=Math.hypot(car.pose.tx-truck.pose.tx,car.pose.ty-truck.pose.ty);
    assert.ok(distance>.28,"cars kept apart");
    if (truck.atLight) {
      stopped=true;
      waited ||= car.wait>1;
    }
    if (car.pass) {
      const items=[];
      street.append(items,{x0:0,x1:64,y0:0,y1:64},1,false,false);
      wake ||= items.some(item=>item.sprite.name.startsWith("risk-wake-"));
      changed ||= right(car.pose)<-.15 && Math.abs(forward(car.pose)-forward(truck.pose))<.3;
      if (stopCars(now) && car.rush>0 && car.road.i===junction) cut=true;
    }
    if (changed && !car.pass && forward(car.pose)>forward(truck.pose)+.7 &&
        Math.abs(right(car.pose)-.18)<.001) ahead=true;
    path.push([car.pose.tx,car.pose.ty,truck.pose.tx]);
  }
  assert.equal(stopped,light);
  if (vertical && light) {
    // The same driver waits behind the lorry at this particular light.
    assert.ok(waited && !changed && !wake && !cut);
    assert.ok(forward(car.pose)>21 && forward(car.pose)<forward(truck.pose));
  } else {
    assert.ok(changed && ahead && wake,"a complete pull-out, pass and merge");
    assert.equal(cut,light);
    assert.ok(truck.trip>=9 && car.trip>=16);
  }
  assert.equal(w.safety.road,0);
  return path;
}
assert.deepEqual(trace(true),trace(true));
trace(false);
trace(true,60);
trace(false,24,true);
trace(true,24,true);

{
  const {w,home}=district();
  const street=createStreetLife(w);
  const car=street.list().find(c=>c.run.origin===home);
  const leader=street.list().find(c=>c!==car);
  // Freeze the physical approach before the lane change for clearance tests.
  for(let frame=0;frame<200;frame++){
    w.tick=Math.floor(frame/24/MONTH);
    street.update(1/24,[],frame/24);
    if(car.pass)break;
  }
  assert.ok(car.pass);
  const lead={...leader,passedBy:null}, wide=new Uint8Array(w.w*w.h);
  const pass=(extra=[],priority=[],driverId=1)=>{
    const c={...car,pass:null,triedAt:-1,run:{...car.run,driverId}};
    return tryPass(w,c,lead,[c,lead,...extra],[1,w.w,-1,-w.w],wide,priority);
  };
  assert.ok(pass());
  assert.ok(!pass([],[],w.citizens.find(c=>!isRiskTaker(w,c.id)).id));
  assert.ok(!pass([{pose:{tx:24,ty:29.82,cos:-1,sin:0}}]),"oncoming traffic");
  assert.ok(!pass([],[{tx:22,ty:30}]),"emergency priority");
  w.rail[at(20)]=1;
  assert.ok(!pass(),"no passing across tracks");
  w.rail[at(20)]=0;
  w.byId.get(1).held=w.tick+2;
  street.refresh();
  assert.ok(!street.list().some(c=>c.run?.driverId===1),"driver in custody");
}
{
  const {w}=sample(4), before=stateHash(w);
  const scene=crossingPlan(w).crashes.find(c=>c.fled);
  assert.ok(scene.driver && scene.driver!==scene.id);
  assert.equal(scene.driver,scene.car.driverId);
  assert.equal(w.byId.get(scene.driver).job,scene.car.origin);
  assert.deepEqual(crossingPlan(load(save(w))).crashes,crossingPlan(w).crashes);
  assert.equal(stateHash(w),before);
}
console.log("Risk-taking passed. Stable identity, walking, driver assignment, lights, passing, yielding and crash attribution.");
