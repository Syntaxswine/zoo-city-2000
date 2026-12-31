// node tools/check-strip.mjs
import assert from "node:assert/strict";
import { createWorld, ROAD, ZONE, CIVIC, civicTiles, civicAnchorOf } from "../js/sim/world.js";
import { apply, undo, costOf } from "../js/sim/ops.js";
import { computeRoadDist } from "../js/sim/fields.js";
import { CLASS } from "../js/sim/wealth.js";
import { expandedCity } from "../js/sim/expand.js";
import { load, save, rebuildDerived } from "../js/sim/save.js";
import { yearlyFigures } from "../js/sim/budget.js";
import { computeUtilities } from "../js/sim/utilities.js";
import { createStreetLife } from "../js/street-life.js";
import { parkedPose, visitorLoads } from "../js/parking-motion.js";
import { parkingStrip } from "../js/sim/parking.js";

const at=(x,y=30)=>x+64*y;
function town(facing=0,width=1) {
  const w=createWorld({seed:"Visitor Row",w:64,h:64});
  w.road.fill(0); w.terrain.fill(0); w.rail.fill(0);
  w.cash=40000;
  const vertical=!!(facing&1), sign=facing===1||facing===2 ? 1 : -1;
  const pt=(along,lateral=0)=>vertical ? at(30+lateral*sign,along) : at(along,30+lateral*sign);
  for (let x=1;x<63;x++) for(let k=0;k<width;k++) w.road[pt(x,-k)]=ROAD.ROAD;
  w.roadsDirty=true;
  rebuildDerived(w);
  const build=(kind,i)=>({kind,tx:i%64,ty:Math.floor(i/64)});
  const strip=pt(31,1), op=build("parkingStrip",strip);
  const homes=(count=5,start=9)=>{
    for (let k=0;k<count;k++) {
      const place=apply(w,build("parkingSpot",pt(start+k,1)));
      assert.ok(place.ok,place.reason);
    }
    computeRoadDist(w);
    for (let k=0;k<count;k++) {
      const home=pt(start+k,-width), job=pt(30+k,-width);
      w.zone[home]=ZONE.R; w.tier[home]=1; w.occupants[home]=2; w.klass[home]=CLASS.AFFLUENT;
      w.zone[job]=ZONE.C; w.tier[job]=1; w.staff[job]=2;
      w.citizens.push({home,job,id:k+1,born:-360,species:"fox",friends:[]});
    }
  };
  return {w,pt,op,strip,homes};
}

for (let facing=0;facing<4;facing++) {
  const {w,pt,op,strip}=town(facing);
  const before=yearlyFigures(w), cash=w.cash;
  const layout=costOf(w,op);
  assert.equal(layout.strip.facing,facing);
  assert.equal(layout.tiles.length,3);
  const expected=[strip,pt(32,1),pt(33,1)];
  assert.deepEqual(layout.tiles.map(t=>t.i),expected);
  assert.equal(apply(w,op).ok,true);
  assert.equal(w.cash,cash-75);
  assert.equal(yearlyFigures(w).upkeepYr,before.upkeepYr+12);
  assert.equal(yearlyFigures(w).parkingStrips,1);
  assert.equal(apply(w,op).ok,false);
  const {water,power}=computeUtilities(w);
  assert.equal(water.demand+power.demand,0);
  assert.equal(createStreetLife(w).list().length,0);

  for (const compact of [false,true]) {
    const loaded=load(save(w,{compact}));
    assert.equal(loaded.civic[strip],CIVIC.PARKING_STRIP);
    assert.deepEqual(civicTiles(loaded,strip),expected);
    assert.equal(parkingStrip(loaded,strip,loaded.civicSize[strip]).facing,facing);
    const far=expected.at(-1),x=far%64,y=Math.floor(far/64);
    assert.equal(civicAnchorOf(loaded,far),strip);
    assert.ok(apply(loaded,{kind:"bulldoze",x0:x,x1:x,y0:y,y1:y}).ok);
    assert.ok(expected.every(i=>!loaded.civic[i]));
    assert.equal(yearlyFigures(loaded).parkingStrips,0);
    assert.ok(undo(loaded).ok);
    assert.deepEqual(loaded.civic,w.civic);
    assert.deepEqual(loaded.civicSize,w.civicSize);
  }
  const expanded=expandedCity(w), shifted=expected.map(i=>Math.floor(i/64)*128+i%64);
  assert.deepEqual(civicTiles(expanded,shifted[2]),shifted);
  assert.ok(undo(w).ok);
  assert.equal(w.cash,cash);
  assert.equal(w.civic[strip],0);
}

// A city paused after planning its kerb stops should use a newly built
// strip as soon as the same five residents leave their home spaces.
{
  const {w,strip,op,homes}=town();
  homes();
  const life=createStreetLife(w);
  assert.equal(life.list().length,5);
  assert.ok(life.list().every(c=>!c.run.parking));
  assert.ok(apply(w,op).ok);
  life.refresh();
  life.update(0);
  assert.equal(life.parkingAt(strip).arriving,5);
  assert.equal(life.parkingAt(strip).reserved,0);
  assert.equal(life.list().length,5);
}

// On each side of a street, enter and reverse out of all five spaces.
// Two surplus drivers have to use the kerb until visitors depart.
for (let facing=0;facing<4;facing++) for (const width of [1,2,3]) {
  const {w,strip,op,homes}=town(facing,width);
  assert.ok(apply(w,op).ok);
  homes(7);
  const life=createStreetLife(w);
  const parked=new Set(),returned=new Set(),bays=new Set();
  const before=save(w);
  assert.equal(life.parkingAt(strip).arriving,5);
  assert.equal(life.list().filter(c=>!c.run.parking).length,2);
  for (let n=0;n<2100;n++) {
    if (n%60===0) life.refresh();
    life.update(.05);
    const status=life.parkingAt(strip);
    assert.equal(status.reserved,0);
    assert.ok(status.visitors+status.arriving<=5);
    assert.equal(status.visitors+status.arriving,visitorLoads(life.list()).get(strip)||0);
    const occupied=new Set();
    for (const c of life.list()) {
      assert.ok(c.wait<15,"queue stuck on "+width+" road tiles, facing "+facing);
      if (!(c.hold>0)) continue;
      if (!c.index && parked.has(c.id)) returned.add(c.id);
      const slot=c.road.parking;
      if (!slot?.strip) continue;
      const p=parkedPose(slot,w.w);
      assert.ok(Math.hypot(c.pose.tx-p.tx,c.pose.ty-p.ty)<1e-6);
      assert.equal(occupied.has(slot.bay),false);
      occupied.add(slot.bay);
      parked.add(c.id);
      bays.add(slot.bay);
    }
  }
  assert.equal(bays.size,5);
  assert.ok(returned.size>=5);
  assert.equal(save(w)===before,true,"drawing and parking changed the simulation");
}
console.log("Public parking passed. Both axes, costs, utilities, save/load, expansion, pause, occupied bays, kerb overflow and returns.");
