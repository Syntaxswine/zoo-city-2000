import assert from "node:assert/strict";
import { driveway } from "./parking-fixture.mjs";
import { avenue } from "./crossing-town.mjs";
import { tick } from "../js/sim/tick.js";
import { rebuildDerived, save, load, stateHash, fromPlain, toPlain } from "../js/sim/save.js";
import { crossingPlan, crossingInfo, activeTrainCrashes, CLEARANCE_COST, CLEARANCE_TIME } from "../js/sim/crossings.js";
import { gateAt, streetTime, trainArrivals, MONTH } from "../js/sim/signals.js";
import { createStreetLife } from "../js/street-life.js";
import { createRailLife } from "../js/rail-life.js";
import { expandedCity } from "../js/sim/expand.js";
import { boulevardMap } from "../js/boulevards.js";
import { accidentScenes } from "../js/street-crossings.js";
import { railImpact } from "../js/art/rail-impact.js";
import { motorGrid } from "../js/motor-trips.js";
import { viewTile } from "../js/iso/rotation.js";
import { apply, undo, roadL } from "../js/sim/ops.js";
import { createWorld, ZONE } from "../js/sim/world.js";
import { CLASS } from "../js/sim/wealth.js";

// Fox Street has a real employment roster. Month 120 is a lorry strike in
// isolation, late enough for the wreck to remain visible across a tick.
function fixture() {
  const result=avenue();
  result.w.tick=120;
  return result;
}
{
  const {w,at}=fixture(), tile=at(25), before=stateHash(w);
  const plan=crossingPlan(w), scene=plan.trainCrashes[0];
  assert.equal(plan.trainCrashes.length,1);
  assert.equal(plan.crashes.length,0);
  assert.equal(scene.tile,tile);
  assert.equal(scene.car.model,"lorry");
  assert.ok(!scene.car.scheduled && Math.abs(scene.car.at-scene.at)*scene.car.speed<.28);
  assert.equal(gateAt(w,tile,scene.at-.125),1);
  assert.equal(crossingInfo(w,tile,scene.at/MONTH).gate,2);
  const line=createRailLife(w);
  line.update(0,streetTime(w)+scene.at);
  assert.ok(line.crossing(tile));
  assert.ok(line.list().some(tr=>[0,tr.cars].some(j=>Math.abs(tr.pose(j).ty-30)<.44)));
  assert.equal(stateHash(w),before,"a prediction cannot charge the city");
  const copy=load(save(w));
  assert.deepEqual(crossingPlan(copy).trainCrashes,plan.trainCrashes);

  for (const scale of [1,2,4]) {
    for (let f=0;f<16;f++) {
      const sprite=railImpact(f,scale);
      assert.equal(sprite,railImpact(f,scale));
      assert.ok(sprite.rows.some(row=>/[^.]/.test(row)));
    }
    for (let turns=0;turns<4;turns++) {
      const shot=t=>{
        const items=[], range={x0:0,y0:0,x1:w.w,y1:w.h};
        const visitors=accidentScenes(items,w,range,turns,scale,(scene.at+t)/MONTH,true);
        assert.equal(visitors.size,0);
        return items;
      };
      const car=items=>items.find(i=>i.sprite.name.startsWith("motor-lorry-"));
      const a=shot(0), b=shot(.18), p=a.find(i=>i.sprite.name.startsWith("rail-impact-"));
      assert.deepEqual([p.tx,p.ty],viewTile(w,25,30,turns));
      assert.notEqual(car(a).sprite.name,car(b).sprite.name,"a struck vehicle spins away");
      assert.ok(car(b).liftY>0 && b.some(i=>i.sprite.name.startsWith("steam/")));
      assert.equal(shot(-.8).length,0);
    }
  }
  assert.equal(stateHash(w),before);
  const {notices}=tick(w);
  tick(copy);
  assert.equal(stateHash(w),stateHash(copy),"the offscreen result agrees after a reload");
  assert.equal(notices.filter(line=>line.includes("struck a lorry")).length,1);
  assert.equal(w.events.log.filter(e=>e.id==="trainCollision" && e.tile===tile).length,1);
  assert.equal(w.safety.trainCars,1);
  assert.equal(w.ledger.clearance,-CLEARANCE_COST);
  const info=crossingInfo(w,tile);
  assert.equal(info.trainCars,1);
  assert.equal(info.incidents,0);
  assert.equal(w.safety.rail+w.safety.road+w.safety.fatal,0);
  const visible=f=>{
    const rows=[];
    activeTrainCrashes(w,f,(s,t)=>rows.push([s.tile,t]));
    return rows;
  };
  assert.deepEqual(visible(0),[[tile,MONTH-scene.at]]);
  assert.deepEqual(visible((scene.at+CLEARANCE_TIME+.01)/MONTH-1),[]);
  const restored=load(save(w));
  assert.equal(stateHash(restored),stateHash(w));
  const region=expandedCity(restored), wideTile=30*region.w+25;
  assert.equal(region.safety.trainSpots[wideTile],1);
  assert.equal(region.events.log.find(e=>e.id==="trainCollision").tile,wideTile);
  const data=toPlain(w);
  data.safety.trainCars++;
  assert.throws(()=>fromPlain(data),/street safety/);
  delete data.safety.trainSpots;
  delete data.safety.trainCars;
  assert.equal(fromPlain(data).safety.trainCars,0);
}
{
  const {w,at}=fixture();
  assert.ok(crossingPlan(w).trainCrashes.length);
  assert.ok(apply(w,{kind:"bulldoze",x0:25,x1:25,y0:30,y1:30}).ok);
  assert.equal(crossingInfo(w,at(25)).atGrade,false);
  assert.equal(crossingPlan(w).trainCrashes.length,0);
  assert.ok(undo(w).ok);
  assert.equal(crossingPlan(w).trainCrashes.length,1);
  w.flooded[at(25)]=2;
  w.roadsDirty=true;
  rebuildDerived(w);
  assert.equal(crossingPlan(w).trainCrashes.length,0);
}

// Keep the timetable and the destinations. Change only the traffic
// count, roster or track level, then compare deterministic encounter rates.
{
  const {w,at}=avenue(), tile=at(25);
  const quiet=load(save(w)), upper=load(save(w)), idle=load(save(w));
  const affluent=load(save(w)), service=load(save(w));
  quiet.traffic.fill(0);
  upper.elevated.set(upper.rail);
  upper.rail.fill(0);
  idle.rail[at(25,41)]=1;
  for (const city of [upper,idle]) {
    city.roadsDirty=true;
    rebuildDerived(city);
  }
  const viaduct=createRailLife(upper);
  assert.ok(viaduct.summary().trains>0);
  assert.equal(crossingInfo(upper,tile).atGrade,false);
  assert.equal(crossingInfo(idle,tile).activeRail,false);
  // Give residents on the west bank visitor parking by the eastern shops.
  const visit=apply(affluent,{kind:"parkingStrip",tx:35,ty:31});
  assert.ok(visit.ok,visit.reason);
  for (const c of affluent.citizens) affluent.klass[c.home]=CLASS.AFFLUENT;
  for (let x=14;x<=19;x++) driveway(affluent,at(x,31));
  for (let x=7;x<=9;x++) driveway(affluent,at(x,31));
  service.klass.fill(0);
  for (let i=0;i<service.zone.length;i++) if (service.zone[i]===ZONE.C) service.tier[i]=1;
  const path=roadL(service,24,30,26,30);
  service.goods.runs=[{kind:"van",hub:-1,delivered:true,progress:0,next:2,path}];
  let heavy=0, low=0, saloons=0;
  // Check both directions over many train and passenger trip phases.
  for (let month=0;month<1000;month++) {
    w.tick=month;
    const arrivals=trainArrivals(w);
    if (!arrivals.length) continue;
    const count=city=>{
      city.tick=month;
      return crossingPlan(city).trainCrashes.length;
    };
    heavy+=count(w);
    low+=count(quiet);
    assert.equal(count(service),0,"scheduled vehicles are excluded");
    assert.equal(count(idle),0);
    assert.equal(count(upper),0);
    viaduct.update(0,streetTime(w)+arrivals[0].at);
    assert.ok(!viaduct.crossing(tile));
    affluent.tick=month;
    saloons+=crossingPlan(affluent).trainCrashes.filter(s=>s.car.model==="saloon").length;
  }
  assert.ok(heavy>low && saloons>0);
}

function wideTown(width,vertical) {
  const w=createWorld({seed:"North Street"});
  w.terrain.fill(0); w.road.fill(0); w.rail.fill(0);
  const at=(x,y=30)=>vertical ? x*w.w+y : y*w.w+x;
  for (let x=3;x<=56;x++) for (let y=30;y<30+width;y++) w.road[at(x,y)]=1;
  for (let y=10;y<=50;y++) w.rail[at(25,y)]=1;
  w.rail[at(25,19)]=w.rail[at(25,41)]=2;
  w.roadsDirty=true; rebuildDerived(w);
  for (const x of [7,11,15,19,32,36,40,44]) {
    const i=at(x,x%3 ? 29 : 30+width);
    w.zone[i]=x<25 ? ZONE.I : ZONE.C;
    w.tier[i]=w.maxTier[i]=3; w.staff[i]=8;
  }
  const row=Array.from({length:width},(_,j)=>at(25,30+j));
  for (const i of row) w.traffic[i]=45;
  return {w,at,row};
}

// All strips close together. Only those underneath rolling stock have
// gate state 2. Ordinary traffic must queue, then make forward progress.
let grouped=0;
for (const width of [2,3]) for (const vertical of [false,true]) {
  const {w,row}=wideTown(width,vertical), {exits}=motorGrid(w);
  const rail=createRailLife(w), street=createStreetLife(w,rail.crossing);
  for (const i of row) {
    assert.ok(boulevardMap(w)[i]);
    assert.deepEqual(exits.get(i),vertical ? [1,3] : [0,2]);
  }
  let stopped=0, crossed=0, partial=0;
  for (let k=0;k<1200;k++) {
    const now=k/30, month=Math.floor(now/MONTH);
    if (w.tick!==month) {
      w.trainIncidents=crossingPlan(w).trainCrashes;
      w.tick=month;
    }
    rail.update(1/30,now);
    street.update(1/30,[],now);
    const shut=row.some(i=>rail.crossing(i));
    if (shut) assert.ok(row.every(i=>rail.crossing(i)));
    const gates=row.map(i=>gateAt(w,i,now%MONTH));
    if (gates.includes(2) && gates.includes(1)) partial++;
    for (const c of street.list()) {
      if (w.rail[c.road.i]) {
        crossed++;
        assert.equal(c.road.turn,0);
        assert.notEqual(gateAt(w,c.road.i,now%MONTH),2);
      }
      if (c.wait && shut) stopped++;
    }
  }
  assert.ok(stopped && crossed && partial);
  assert.equal(w.safety.trainCars,0);
  for (let k=0;k<400;k++,w.tick++) {
    if (!trainArrivals(w).length) continue;
    for (const scene of crossingPlan(w).trainCrashes) {
      grouped++;
      assert.deepEqual(scene.group,row);
      assert.equal(gateAt(w,scene.tile,scene.at),2);
    }
  }
}
assert.ok(grouped>0);
console.log("Rail collisions passed. Physical train timing, wide gates, impatient drivers, clearance, service exclusions, elevated trains, replay and expansion.");
