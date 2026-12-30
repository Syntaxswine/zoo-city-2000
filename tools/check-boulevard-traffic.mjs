// node tools/check-boulevard-traffic.mjs
import assert from "node:assert/strict";
import { createWorld, ROAD, TERRAIN, ZONE } from "../js/sim/world.js";
import { apply, undo } from "../js/sim/ops.js";
import { computeRoadDist } from "../js/sim/fields.js";
import { CLASS } from "../js/sim/wealth.js";
import { createStreetLife } from "../js/street-life.js";
import { boulevardMap } from "../js/boulevards.js";

function district(vertical=false, paired=true) {
  const w=createWorld({seed:"Canal Street",w:64,h:64});
  w.cash=20000; w.road.fill(0); w.terrain.fill(TERRAIN.GRASS);
  const at=(u,v=0)=>vertical ? (10+v)+w.w*u : u+w.w*(10+v);
  const second=[];
  for(let u=3;u<=45;u++) {
    w.road[at(u)]=ROAD.ROAD;
    second.push(at(u,1));
    if (paired) w.road[at(u,1)]=ROAD.ROAD;
  }
  function address(u,zone,tier=3) {
    const i=at(u,-1);
    w.zone[i]=zone;
    w.tier[i]=tier;
    if (zone===ZONE.R) { w.occupants[i]=2; w.klass[i]=CLASS.AFFLUENT; }
    else w.staff[i]=3;
    return i;
  }
  const shop=address(5,ZONE.C), mill=address(43,ZONE.I);
  const home=address(10,ZONE.R), job=address(36,ZONE.C,1);
  w.citizens.push({home,job});
  computeRoadDist(w);
  return {w,at,second,shop,mill,home,job,address};
}

function checkRoute(w,car) {
  const path=(car.run || car.round).route;
  for (let k=0;k<path.length;k++) {
    const i=path[k].i, j=path[(k+1)%path.length].i;
    assert.equal(Math.abs(i%w.w-j%w.w)+Math.abs(Math.floor(i/w.w)-Math.floor(j/w.w)),1);
    assert.ok(!w.flooded[i] && (w.road[i] || car.run?.drive?.lane.includes(i)));
  }
}

// Identical frontages and seed. On the wider road both round trips
// should finish sooner and use different lanes in each direction.
function time(vertical,paired) {
  const {w,at,shop,mill,home,job}=district(vertical,paired);
  const before=JSON.stringify(w), life=createStreetLife(w);
  const lanes=new Set(), done=new Map(), last=new Map();
  assert.equal(life.tripsAt(home)[0].destination,job);
  assert.equal(life.tripsAt(shop)[0].destination,mill);
  if (paired) {
    assert.equal(life.tripsAt(at(20)).length,2);
    assert.deepEqual(life.tripsAt(at(20)),life.tripsAt(at(20,1)));
  }
  for (const car of life.list()) checkRoute(w,car);
  for (let f=0;f<1700 && done.size<2;f++) {
    life.update(.04);
    if (!(f%75)) life.refresh();
    for (const car of life.list()) {
      const {tx,ty}=car.pose;
      assert.equal(Math.round(tx)+w.w*Math.round(ty),car.road.i);
      const prev=last.get(car.id);
      if (prev) assert.ok(Math.hypot(tx-prev.tx,ty-prev.ty)<.081);
      last.set(car.id,car.pose);
      if (car.road.i===at(20) || car.road.i===at(20,1)) {
        const position=Math.round(((vertical?tx:ty)-10)*100);
        lanes.add(position);
        if (paired) {
          const offset=car.run.freight ? 68 : 32;
          const positive=vertical ? car.pose.sin<0 : car.pose.cos>0;
          assert.equal(position,50+(positive ? offset : -offset),"against the centre line");
        }
      }
      if (car.hold && car.index===0 && !done.has(car.run.origin)) done.set(car.run.origin,f);
    }
  }
  assert.equal(done.size,2);
  assert.deepEqual(lanes,new Set(paired ? [-18,18,82,118] : [-18,18]));
  assert.equal(JSON.stringify(w),before);
  return [done.get(shop),done.get(home)];
}
for (const axis of [false,true]) {
  const normal=time(axis,false), express=time(axis,true);
  assert.ok(express.every((v,i)=>v<.96*normal[i]),"missed a real round-trip benefit");
}
function busyStreet(vertical,paired) {
  const {w,address,job,second}=district(vertical,paired);
  for(let u=13;u<=34;u+=3) w.citizens.push({home:address(u,ZONE.R),job});
  return {w,second,life:createStreetLife(w)};
}
assert.ok(busyStreet(false,true).life.list().length>busyStreet(false,false).life.list().length);

// During a live widening, the old return path may still run head-on into
// an inside lane. Let it clear while the other approaches stay in use.
for (const axis of [false,true]) {
  const {w,second,life}=busyStreet(axis,false);
  for(let f=0;f<200;f++) life.update(.05);
  const previous=life.list().slice(), progress=new Map();
  assert.ok(apply(w,{kind:"road",tiles:second}).ok);
  life.refresh();
  for (let f=0;f<1800;f++) {
    life.update(.05);
    if (!(f%31)) life.refresh();
    for (const car of life.list()) {
      const prior=progress.get(car.id);
      if (!prior || prior.trip<car.trip) progress.set(car.id,{trip:car.trip,f});
      else assert.ok(f-prior.f<400,"blocked during widening");
      for (const other of life.list()) if (other.id<car.id)
        assert.ok(Math.hypot(car.pose.tx-other.pose.tx,car.pose.ty-other.pose.ty)>=.25);
    }
  }
  assert.ok(!life.list().some(c=>previous.includes(c)));
  assert.ok(life.list().some(c=>c.run.route.some(p=>p.inner)));
}

// Adding a parallel street never displaces vehicles in motion. After
// returning to the original door they can use the newly opened half.
{
  const {w,second}=district(false,false);
  const life=createStreetLife(w);
  life.update(3);
  const truck=life.list()[0], pos=truck.pose;
  assert.ok(apply(w,{kind:"road",tiles:second}).ok);
  life.refresh();
  assert.equal(life.list()[0],truck);
  assert.deepEqual(truck.pose,pos);
  for (let k=0;k<1300 && life.list().includes(truck);k++) life.update(.05);
  assert.ok(!life.list().includes(truck));
  life.update(2);
  assert.ok(life.list().some(c=>c.run.route.some(p=>second.includes(p.i))));
  assert.ok(undo(w).ok);
  life.refresh();
  for (const c of life.list()) checkRoute(w,c);
  assert.ok(!boulevardMap(w).some(Boolean));
}

for (const axis of [false,true]) {
  const {w,at}=district(axis);
  w.rail[at(22)]=w.rail[at(22,1)]=1;
  computeRoadDist(w);
  let blocked=true;
  const life=createStreetLife(w,i=>blocked && !!w.rail[i]);
  for (let k=0;k<400;k++) {
    life.update(.05);
    assert.ok(life.list().every(c=>!w.rail[c.road.i]));
  }
  assert.ok(life.list().every(c=>c.wait>1));
  blocked=false;
  const crossed=new Set();
  for (let k=0;k<400;k++) {
    life.update(.05);
    for (const car of life.list()) if (w.rail[car.road.i]) crossed.add(car.id);
  }
  assert.equal(crossed.size,2);
  w.flooded[at(17,1)]=1;
  life.refresh();
  for (const c of life.list()) checkRoute(w,c);
}

// A collector still visits both kerbs. Bins stand on the exterior
// pavement, clear of the shared carriageway between the two roads.
for (const axis of [false,true]) {
  const {w,at}=district(axis);
  const pickups=[at(15),at(25,1)];
  w.infrastructure={refuse:{depots:new Map([[10,{connected:true,gate:at(8,1),tip:at(29,1),pickups}]])}};
  const life=createStreetLife(w), items=[];
  life.append(items,{x0:0,y0:0,x1:63,y1:63},1,false,true,true);
  const bins=items.filter(i=>i.sprite.name.startsWith("kerb-bin")).map(i=>axis?i.tx:i.ty).sort((a,b)=>a-b);
  assert.deepEqual(bins,[9.61,11.39]);
  const visits=new Set();
  for (let f=0;f<1500;f++) {
    life.update(.05);
    if (!(f%75)) life.refresh();
    const truck=life.list().find(c=>c.round);
    if (truck.hold) visits.add(truck.road.i);
  }
  assert.deepEqual(visits,new Set([...pickups,at(29,1)]));
}

// A freight yard opens onto a boulevard. Keep both private gate edges
// while changing the public legs independently in opposite directions.
{
  const {w,at,shop}=district();
  const anchor=at(28,2);
  w.rail[at(27,5)]=1;
  assert.ok(apply(w,{kind:"freightYard",tx:28,ty:12}).ok);
  const life=createStreetLife(w), truck=life.list().find(c=>c.run.origin===shop);
  assert.equal(truck.run.destination,anchor);
  const {entry,exit,lane}=truck.run.drive;
  const route=truck.run.route.map(p=>p.i);
  assert.deepEqual(route.slice(route.indexOf(entry),route.indexOf(entry)+9),[entry,...lane,exit]);
  assert.ok(route.includes(at(18)) && route.includes(at(18,1)));
  let atDock=false, unloaded=false, home=false;
  for(let k=0;k<1600 && !home;k++) {
    life.update(.05);
    if(k%37===0) life.refresh();
    if(truck.hold && truck.road.i===lane[3]) atDock=true;
    if(atDock && truck.road.i===exit) unloaded=!truck.loaded;
    if(unloaded && truck.hold && truck.road.i===truck.run.gate) home=true;
  }
  assert.ok(atDock && unloaded && home);
}
console.log("Boulevard traffic passed. Four lanes, travel times, capacity, widening, undo, rail stops, flooding, refuse and freight gates.");
