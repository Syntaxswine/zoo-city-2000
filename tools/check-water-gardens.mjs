import assert from "node:assert/strict";
import { createWorld, TERRAIN, ZONE, ROAD, civicAnchorOf, civicSideOf, rebuildTreeCover } from "../js/sim/world.js";
import { apply, undo, costOf } from "../js/sim/ops.js";
import { computeFields, computeLandValue } from "../js/sim/fields.js";
import { createHousehold, placeHousehold, homeTerms } from "../js/sim/citizens.js";
import { yearlyFigures } from "../js/sim/budget.js";
import { load, save } from "../js/sim/save.js";
import { parkCapacity, parkRoutes, parkRoster, finishParkMonth } from "../js/sim/parks.js";
import { planWalks } from "../js/sim/walks.js";
import { greeneryScope, inspectGreenery } from "../js/greenery.js";
import { createWalkers } from "../js/walkers.js";
import { art } from "../js/art/index.js";
import { buildingView } from "../js/art/building-view.js";
import { paintArchitecture } from "../js/art/paint.js";
import { animateGarden, waterGarden, FOUNTAIN_TERRACES } from "../js/art/water-gardens.js";
import { FOUNTAIN_PIGS, hoofprints } from "../js/art/fountain-pigs.js";
import { needOf } from "../js/sim/needs.js";
import { needFixture } from "./need-fixtures.mjs";

const at=(x,y)=>64*y+x;
const site=at(12,11);
function town() {
  const w=createWorld({seed:"Moonlight Gardens",w:64,h:64});
  w.terrain.fill(TERRAIN.GRASS);
  rebuildTreeCover(w);
  w.road.fill(0);
  w.rail.fill(0);
  w.roadsDirty=true;
  w.cash=50000;
  computeFields(w);
  return w;
}
const water=(w,x,y,species="beaver")=>homeTerms(w,species,at(x,y)).find(t=>t.code==="WATER").value;

// One pig per water level, with clear water around all four hooves.
const summit=FOUNTAIN_TERRACES.length-1;
const castings=Object.entries(FOUNTAIN_PIGS);
assert.equal(castings.length,3);
assert.ok(FOUNTAIN_PIGS[summit]);
assert.equal(new Set(castings.map(([i])=>FOUNTAIN_TERRACES[i][0])).size,3);
for(const [level,cast] of castings){
  const feet=hoofprints(cast);
  assert.equal(feet.length,4);
  for(const [x,y] of feet){
    const gap=([u,v,r])=>Math.hypot(x-u,y-v)-r;
    const margin=3*cast.scale;
    assert.ok(FOUNTAIN_TERRACES[level][1].some(circle=>gap(circle)<-margin),"hoof ripples inside the pool");
    assert.ok(FOUNTAIN_TERRACES.slice(+level+1).every(([,bed])=>bed.every(circle=>gap(circle)>margin)),
      "higher terraces clear all four hooves");
  }
}

for (const [kind,side,cost,annual,capacity] of [["pond",2,400,60,2],["decoFountain",3,1200,180,5]]) {
  const w=town(), op={kind,tx:12,ty:11};
  const x=12+side-1,y=11+side-1,corner=at(x,y);
  for(const tx of [65-side, -1, null, 1.5])assert.ok(costOf(w,{...op,tx}).reason);
  for (const field of ["road","footpath","rail","burning","flooded","rubble"]) {
    w[field][corner]=1;
    assert.equal(costOf(w,op).tiles.length,0,field);
    w[field][corner]=0;
  }
  const before=yearlyFigures(w),base=w.lv.slice(),plan=costOf(w,op);
  const preview=greeneryScope(w,kind,plan.tiles.map(t=>t.i));
  assert.equal(plan.cost,cost);
  assert.equal(plan.tiles.length,side**2);
  assert.equal(preview.values.size,(side+10)**2);
  assert.equal(preview.bonus,6);
  assert.ok(apply(w,op).ok);
  assert.equal(w.cash,50000-cost);
  computeFields(w);
  assert.equal(w.utilities.water.supply,0);
  assert.equal(w.utilities.water.demand,0);
  assert.equal(yearlyFigures(w).upkeepYr-before.upkeepYr,annual);
  for (const i of preview.sources) {
    assert.equal(civicAnchorOf(w,i),site);
    assert.equal(civicSideOf(w,i),side);
    assert.deepEqual(inspectGreenery(w,i),preview);
  }
  for(let i=0;i<w.lv.length;i++)assert.equal(w.lv[i]-base[i],preview.values.get(i)||0);
  for(const species of ["pig","beaver"]) {
    for(const [a,b] of [[x+6,y+6],[6,5],[x+6,5],[6,y+6]])assert.equal(water(w,a,b,species),15);
    assert.equal(water(w,x+7,y,species),0);
    const {world:dry,citizen}=needFixture(species);
    const shortage=dry.utilities.water.shortage;
    assert.equal(needOf(dry,citizen).code,"WATER");
    assert.ok(apply(dry,{kind,tx:0,ty:0}).ok);
    assert.equal(needOf(dry,citizen).code,"CONTENT");
    assert.equal(dry.utilities.water.shortage,shortage);
    assert.ok(undo(dry).ok);
    assert.equal(needOf(dry,citizen).code,"WATER");
  }
  const copy=load(save(w));
  assert.deepEqual(inspectGreenery(copy,corner),preview);
  assert.equal(water(copy,x+6,y+6),15);
  assert.ok(apply(w,{kind:"bulldoze",x0:x,y0:y,x1:x,y1:y}).ok);
  assert.equal(water(w,x,y),0);
  assert.equal(parkCapacity(w,site),0);
  assert.ok(undo(w).ok);
  assert.equal(water(w,x,y),15);
  assert.equal(parkCapacity(w,site),capacity);

  // Guests book real park visits. Keep their feet on the outside walk.
  const town2=town(),home=at(8,11);
  for(let i=5;i<=24;i++)town2.road[at(i,10)]=ROAD.ROAD;
  assert.ok(apply(town2,op).ok);
  town2.zone[home]=ZONE.R;
  town2.tier[home]=town2.maxTier[home]=3;
  placeHousehold(town2,createHousehold(town2,"rabbit",20),home);
  for(const c of town2.citizens)c.born=-100;
  assert.ok(parkRoutes(town2,home).some(r=>r.park===site));
  const actors=createWalkers(town2);
  let peak=0;
  for(let month=0;month<22;month++){
    planWalks(town2);
    const guests=(parkRoster(town2).get(site)||[]).filter(({v})=>v.arrive<=town2.tick&&town2.tick<v.leave);
    assert.ok(guests.length<=capacity);
    peak=Math.max(peak,guests.length);
    actors.notify();
    for(const t of [0,.58,1.35]){
      actors.update(0,null,t);
      const inside=actors.list().filter(w=>w.parkInside);
      assert.equal(inside.length,guests.length);
      for(const w of inside){
        const x=w.tx-12,y=w.ty-11;
        assert.ok(Math.min(x,y,side-x,side-y)<.17,"keep the centre clear");
      }
    }
    finishParkMonth(town2);
    town2.tick++;
  }
  assert.equal(peak,capacity);
  assert.ok(town2.citizens.some(c=>c.parkMonths>0));

  const baseArt=art.civic(kind,side);
  for(let turn=0;turn<4;turn++){
    const sprite=buildingView(baseArt,turn);
    assert.deepEqual(sprite.footprint,[side,side]);
    const day=paintArchitecture(sprite,2,null,0),night=paintArchitecture(sprite,2,null,1);
    assert.deepEqual(day.anchor,sprite.anchor.map(v=>v*2));
    assert.equal(day.w*day.h*4,night.data.length);
    assert.notDeepEqual(day.data,night.data);
    const lights=night.data.filter((v,i)=>i%4===0&&v>220&&night.data[i+1]>140);
    assert.ok(lights.length>(side===2?5:160),"warm light sources");
    if(kind==="decoFountain")assert.ok(night.data.some((v,i)=>i%4===0&&v>220&&v>day.data[i]+40));
    const moving=kind==="pond"?sprite:waterGarden(kind,turn,"basins");
    if(kind==="decoFountain"){
      const plate=paintArchitecture(moving,2,null,0);
      const top=Math.floor(plate.data.findIndex((v,i)=>i%4===3&&v>100)/(plate.w*4));
      // Sample the bronze torso and the open water between its legs.
      for(const [level,{x,y,scale}] of castings){
        const [u,v]=[[x,y],[-y,x],[-x,-y],[y,-x]][turn];
        const px=plate.anchor[0]+2*u;
        const pool=plate.anchor[1]+v-2*FOUNTAIN_TERRACES[level][0];
        const py=pool-Math.round(2*11.3*scale);
        let metal=0,water=0;
        for(let j=-6;j<=6;j++)for(let i=-6;i<=6;i++){
          const k=4*((py+j)*plate.w+px+i),c=plate.data;
          if(c[k+3]>128&&c[k]>c[k+2]+16&&c[k+1]>c[k+2]+8)metal++;
          const w=4*((pool+j)*plate.w+px+i);
          if(c[w+3]>128&&c[w+1]>c[w]+22&&c[w+2]>c[w]+15)water++;
        }
        assert.ok(metal>10,`cast bronze visible on terrace ${level} in view ${turn}`);
        assert.ok(water>80,`open water under pig on terrace ${level} in view ${turn}`);
      }
      const {x,y}=FOUNTAIN_PIGS[summit];
      const spring=plate.anchor[1]+[y,x,-y,-x][turn]-2*FOUNTAIN_TERRACES[summit][0];
      assert.ok(top>0&&top<spring-48,"bronze pigs stand above the pool with clearance");
      let green=0;
      for(let k=0;k<spring*plate.w*4;k+=4) {
        const c=plate.data;
        if(c[k+3]>128&&c[k+1]>c[k]*1.28&&c[k+2]>c[k]*1.14)green++;
      }
      assert.ok(green>300,"verdigris remains visible on the summit pig");
      assert.deepEqual(plate.anchor,paintArchitecture(waterGarden(kind,turn,"walk"),2,null,0).anchor);
    }
    function frame(t,z){
      const marks=[];
      const ctx={globalAlpha:1,save(){},restore(){},setTransform(){},beginPath(){},stroke(){},
        ellipse(...args){marks.push(args)},fillRect(...args){marks.push(args)}};
      animateGarden(ctx,moving,0,0,{z,tx:0,ty:0},t,1);
      assert.ok(marks.flat().every(Number.isFinite));
      return marks;
    }
    assert.deepEqual(frame(0,.5),[],"no animated detail at survey scale");
    assert.deepEqual(frame(.25,4),frame(.25,4),"a frozen clock keeps the water still");
    assert.notDeepEqual(frame(.25,4),frame(.61,4),"shimmer and ripples move at street level");
  }
}
const overlap=town(), middle=at(15,14), initial=overlap.lv[middle];
for (const [kind,tx,ty] of [["pond",12,11],["decoFountain",17,11],["largePark",12,16]]) {
  assert.ok(apply(overlap,{kind,tx,ty}).ok);
  computeLandValue(overlap);
  assert.equal(overlap.lv[middle]-initial,6,"large park coverage counted once");
}
console.log("Water gardens passed. Footprints, costs, visits, water preference, land value, save, undo and lighting in four views.");
