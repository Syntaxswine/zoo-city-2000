// node tools/check-freight-drive.mjs
import assert from "node:assert/strict";
import { driveway, visitorStrip, drivers } from "./parking-fixture.mjs";
import { createWorld, ROAD, TERRAIN, ZONE } from "../js/sim/world.js";
import { CLASS } from "../js/sim/wealth.js";
import { apply } from "../js/sim/ops.js";
import { freightDrive } from "../js/sim/rail-fleet.js";
import { createStreetLife } from "../js/street-life.js";
import { viewTile } from "../js/iso/rotation.js";
import { Z_BUILDING } from "../js/iso/painter.js";

const bounds={x0:0,x1:63,y0:0,y1:63};
for (const across of [false,true]) for (const origin of [-2,2,6]) {
  const w=createWorld({w:64,h:64,seed:"Warehouse"});
  w.road.fill(0);
  w.terrain.fill(TERRAIN.GRASS);
  w.cash=25000;
  const at=(x,y)=>14+(across ? 8-y : x)+64*(14+(across ? x : y));
  const anchor=14+64*14;
  w.rail[at(3,-1)]=1;
  assert.ok(apply(w,{kind:"freightYard",tx:14,ty:14}).ok);
  for(let k=-4;k<=12;k++) w.road[at(-1,k)]=ROAD.ROAD;
  const shop=at(-2,origin), mill=at(-2,11);
  w.zone[shop]=ZONE.C;
  w.staff[shop]=w.tier[shop]=3;
  const before=JSON.stringify(w);
  const drive=freightDrive(w,anchor);
  const {entry,exit,lane}=drive;
  const street=createStreetLife(w);
  const car=street.list()[0];
  assert.ok(drive.open && car?.run.drive);
  assert.equal(car.model,"lorry");
  assert.equal(car.run.origin,shop);
  assert.equal(car.run.destination,anchor);
  assert.equal(car.run.purpose,"Rail delivery");
  assert.ok(car.loaded);

  const order=[], seenDepth=new Set();
  let held=0, delivered=false, home=false, prev=car.pose;
  for (let f=0;f<1200 && !home;f++) {
    street.update(.04);
    if (!(f%11)) street.refresh();
    assert.equal(street.list()[0],car,"a refresh removed an active trip");
    assert.ok(Math.hypot(prev.tx-car.pose.tx,prev.ty-car.pose.ty)<.07);
    prev=car.pose;
    const i=car.road.i;
    if (order.at(-1)!==i) order.push(i);
    if (i===lane[3] && car.hold) {
      held++;
      assert.equal(car.t,.5);
      delivered ||= !car.loaded;
    }
    if (delivered && !car.index && car.hold) {
      home=true;
      assert.equal(i,at(-1,origin));
      assert.ok(!car.loaded);
    }
    if (f%3) continue;
    for (let turns=0;turns<4;turns++) {
      const items=[];
      street.append(items,bounds,1,true,true,false,turns);
      const lorry=items.at(-1);
      if (lane.includes(i)) assert.ok(street.passing(anchor));
      if (!street.passing(anchor)) continue;
      seenDepth.add(i);
      const width=across ? 9 : 7, height=across ? 7 : 9;
      const front=((turns+Number(across))&3)>=2;
      assert.deepEqual(lorry.keyAt,viewTile(w,14,14,turns,width,height));
      assert.deepEqual(lorry.footprint,turns%2 ? [height,width] : [width,height]);
      assert.equal(lorry.z>Z_BUILDING+3,front);
      assert.ok(items.every(item=>item.z===lorry.z));
    }
  }
  assert.ok(home && held>=32);
  const begin=order.indexOf(entry);
  assert.deepEqual(order.slice(begin,begin+9),[entry,...lane,exit]);
  for (const i of [entry,...lane,exit]) assert.ok(seenDepth.has(i),"missed gate or lane");
  assert.ok(lane.every(i=>!w.road[i]));
  assert.equal(JSON.stringify(w),before);
  const hidden=[];
  street.append(hidden,bounds,1,false,false,true);
  assert.ok(!hidden.length && !street.passing(anchor));
  assert.equal(street.tripsAt(anchor)[0],car.run);

  // Removing either mouth, closing a part of the yard, or breaking
  // the public return path prevents the route even with a clear entry.
  for (const [field,i,value] of [["road",entry,0],["road",exit,0],["flooded",lane[1],1],
    ["burning",anchor,1],["rail",exit,1],["road",at(-1,4),0]]) {
    const old=w[field][i]; w[field][i]=value;
    street.refresh();
    assert.equal(street.list().length,0);
    w[field][i]=old;
    street.refresh();
    assert.ok(street.list()[0].run.drive);
  }
  w.tier[shop]=1;
  street.refresh();
  assert.equal(street.list().length,0);
  w.tier[shop]=3;
  w.zone[mill]=ZONE.I;
  w.staff[mill]=w.tier[mill]=3;
  const mixed=createStreetLife(w), runs=[];
  for (let f=0;f<2000;f++) {
    mixed.update(.05);
    const run=mixed.list()[0]?.run;
    if (!run) continue;
    if (!run.drive) assert.ok(run.route.every(p=>w.road[p.i]));
    if (runs.at(-1)!==run.destination) runs.push(run.destination);
    if (runs.length===3) break;
  }
  assert.deepEqual(runs,[anchor,mill,anchor]);

  // A commuter travelling across both mouths stays in the public lane.
  const house=at(-2,9), job=at(-2,0);
  w.zone[house]=ZONE.R; w.occupants[house]=w.tier[house]=1; w.klass[house]=CLASS.AFFLUENT;
  w.zone[job]=ZONE.I; w.staff[job]=w.tier[job]=3;
  w.citizens.push({home:house,job});
  driveway(w,at(0,9));
  drivers(w);
  visitorStrip(w,at(...(across?[0,-1]:[0,-3])),!across);
  const rush=createStreetLife(w);
  let pickups=0, passed=false;
  for(let f=0;f<1400;f++) {
    rush.update(.05);
    if (!(f%23)) rush.refresh();
    const cars=rush.list();
    for (const c of cars) {
      if (!c.run.drive) assert.ok(w.road[c.road.i]);
      if (c.run.drive && c.road.i===lane[3] && c.hold) pickups++;
      if (!c.run.freight && c.road.i===entry) passed=true;
      for (const o of cars) if (c.id<o.id) assert.ok(Math.hypot(c.pose.tx-o.pose.tx,c.pose.ty-o.pose.ty)>=.25);
    }
  }
  assert.ok(pickups && passed);
}
console.log("Freight drives passed. Both orientations, four views, both gate curbs, dock unloading, return, closure and supplier trips.");
