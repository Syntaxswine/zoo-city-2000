// node tools/check-rotated-traffic.mjs
import assert from "node:assert/strict";
import { driveway, drivers, visitorStrip } from "./parking-fixture.mjs";
import { keyOf } from "../js/iso/painter.js";
import { art } from "../js/art/index.js";
import { HEADINGS as CAR } from "../js/art/motorcars.js";
import { HEADINGS as TRAIN } from "../js/art/trains.js";
import { createWorld, ROAD, TERRAIN, ZONE } from "../js/sim/world.js";
import { CLASS } from "../js/sim/wealth.js";
import { createStreetLife } from "../js/street-life.js";
import { createRailLife } from "../js/rail-life.js";

// A rectangular district with busy roads, a delivery route, both station
// axes, a crossing, a tunnel and two bridges. An unobserved copy of the
// same timetable and traffic provides a check against camera side effects.
const city = createWorld({seed:"jay", w:32, h:24});
const at = (x,y) => x + y*city.w;
city.terrain.fill(TERRAIN.GRASS);
city.road.fill(0);
for (let x=4;x<=13;x++) for (let y=4;y<=13;y++)
  if (!(x%2) || !(y%2)) city.road[at(x,y)] = ROAD.ROAD;
const depots = new Map();
for (let i=0;i<4;i++) depots.set(i, {
  connected:true, gate:at(4+(5*i)%9,4), tip:at(13,4), pickups:[at(7,4),at(4,13),at(11,4)]
});
const dump = at(15,12);
city.infrastructure = { refuse:{depots, dumps:new Map([[dump,{ residents:19 }]])} };
function site(x,y,zone) {
  const i = at(x,y);
  city.zone[i] = zone;
  city.tier[i] = 3;
  if (zone===ZONE.R) {
    city.klass[i] = CLASS.AFFLUENT;
    city.occupants[i] = 1;
  } else city.staff[i] = 1;
  return i;
}
for (const [x,y,a,b] of [[6,3,8,14],[10,3,6,14],[3,10,14,6],[3,6,14,10],[12,14,8,3],[14,8,3,12]])
  city.citizens.push({home:site(x,y,ZONE.R),job:site(a,b,ZONE.I)});
site(4,14,ZONE.C);
site(12,3,ZONE.C);
for (const [x,y] of [[5,3],[11,3],[3,11],[3,5],[11,14],[14,9]]) driveway(city,at(x,y));
drivers(city);
visitorStrip(city,at(14,11),true);
visitorStrip(city,at(3,7),true);
city.terrain[at(9,4)] = TERRAIN.WATER;
city.road[at(9,4)] = ROAD.BRIDGE;
for (let x=18;x<=26;x++) city.rail[at(x,4)]=1;
for (let y=4;y<=20;y++) city.rail[at(26,y)]=1;
for (let x=24;x<=30;x++) city.road[at(x,9)]=ROAD.ROAD;
city.rail[at(18,4)] = city.rail[at(26,20)] = city.rail[at(26,13)] = 2;
city.terrain[at(23,4)] = TERRAIN.WATER;
city.wall[at(26,6)] = 1;
const rail = createRailLife(city);
const street = createStreetLife(city,rail.crossing);
const referenceRail = createRailLife(city);
const referenceStreet = createStreetLife(city,referenceRail.crossing);
const snapshot = JSON.stringify(city);
const cityBounds = {x0:0,x1:31,y0:0,y1:23};
const factory = at(14,6);
const stacks = [
  [art.building(ZONE.I,2,0),factory],
  [art.building(ZONE.I,3,0,2),factory],
  [art.building(ZONE.I,3,0,3),factory],
  [art.civic("sanitation",9,city.variant[dump]),dump]
];

function point(x,y,turns,side=1) {
  // Apply one quarter turn repeatedly, swapping the width and height.
  let {w,h} = city;
  while (turns-- > 0) [x,y,w,h] = [h-y-side,x,h,w];
  return [x,y];
}
const near = (a,b) => assert(Math.abs(a-b)<1e-10, a+" != "+b);
const seen = new Set();
function compare(items, rotated, turns) {
  assert.equal(rotated.length,items.length, "world-space culling changed");
  for (let i=0;i<items.length;i++) {
    const a=items[i], b=rotated[i], [x,y]=point(a.tx,a.ty,turns);
    near(b.tx,x); near(b.ty,y);
    for (const k of ["liftY","alpha","ambientScale","tint"]) assert.equal(b[k],a[k]);
    if (a.keyAt) {
      const [side,depth=side]=a.footprint ?? [1];
      const [u,v] = a.keyAt, corner=point(u+side-1,v+depth-1,turns);
      assert.deepEqual(b.keyAt,point(u,v,turns).map((p,k)=>Math.min(p,corner[k])));
      if (a.sprite.tags.includes("train")) {
        const wall = city.wall[at(u,v)];
        const behind = wall || (u===26 ? turns<2 : turns===0 || turns===3);
        assert.equal(keyOf(b)<keyOf({tx:b.keyAt[0],ty:b.keyAt[1]}),!!behind,"wrong side of platform");
        if (!wall && Math.hypot(a.tx-u,a.ty-v)>.51) seen.add("overhang");
        seen.add(wall ? "tunnel" : u===26 ? "ns" : "ew");
      } else seen.add("flue"+side);
    }
    const match = /^(motor-[a-z-]+|train-[a-z-]+)-(\d+)(-\d+(?:-\d+)?)$/.exec(a.sprite.name);
    if (match) {
      const [,type,heading,suffix]=match;
      const count = type.startsWith("motor-") ? CAR : TRAIN;
      const aim = (Number(heading) + turns*count/4) % count;
      assert.equal(b.sprite.name,type+"-"+aim+suffix);
      seen.add(type);
      if (a.liftY>0) seen.add(type.split("-")[0]+"-bridge");
      if (heading%(count/4)) seen.add(type.split("-")[0]+"-bend");
    } else {
      assert.equal(b.sprite,a.sprite);
      if (a.sprite.name.startsWith("kerb-bin")) seen.add("bin");
      if (a.sprite.tags.includes("steam")) seen.add("steam");
    }
  }
}
function draw(frame,turns) {
  const items=[], signals=[];
  const scale = !(frame%25) ? 4 : !(frame%5) ? 2 : 1;
  const night = frame%2===0, clipped = frame%11===0;
  street.append(items,clipped ? {x0:3,x1:10,y0:2,y1:8} : cityBounds,scale,night,true,frame%13===0,turns);
  rail.append(items,clipped ? {x0:24,x1:30,y0:12,y1:21} : cityBounds,scale,night,true,turns);
  if (!(frame%17)) for (const [sprite,i] of stacks) {
    street.steam(items,sprite,i,i%city.w,Math.floor(i/city.w),scale,turns);
  }
  street.signals((pose,lift,age,onset)=>signals.push({pose,lift,age,onset}),turns);
  return {items,signals};
}

// Follow a full refuse round through traffic from the six driveways.
for (let f=0;f<2100;f++) {
  for (const actor of [rail,street,referenceRail,referenceStreet]) actor.update(.04);
  const original = draw(f);
  for (const turns of [1,2,3,0]) {
    const {items,signals} = draw(f,turns);
    compare(original.items,items,turns);
    assert.equal(signals.length,original.signals.length);
    for (let i=0;i<signals.length;i++) {
      const a=original.signals[i], b=signals[i];
      const [x,y] = point(a.pose.tx,a.pose.ty,turns);
      near(b.pose.tx,x); near(b.pose.ty,y);
      const angle=a.pose.angle+turns*Math.PI/2;
      near(b.pose.angle,angle);
      near(b.pose.sin,Math.sin(angle)); near(b.pose.cos,Math.cos(angle));
      for (const k of ["lift","age","onset"]) assert.equal(b[k],a[k]);
      if (a.onset) seen.add("horn");
    }
  }
  assert.equal(rail.crossing(at(26,9)),referenceRail.crossing(at(26,9)));
  if (rail.crossing(at(26,9))) seen.add("crossing");
  if (f%25===0) {
    const trips = life => life.list().map(c=>[c.id,c.road.i,c.trip,c.pose,c.loaded,c.wait]);
    assert.deepEqual(trips(street),trips(referenceStreet));
    const local = life => life.list().map(tr=>[tr.at,tr.next,tr.pose(false),tr.pose(true),tr.steam]);
    assert.deepEqual(local(rail),local(referenceRail));
  }
}
for (const feature of ["motor-saloon","motor-lorry","motor-tipper-full","motor-tipper-tip","motor-bridge",
  "motor-bend","motor-shadow","motor-lights","train-coach","train-engine","train-shadow","train-bridge",
  "train-bend","steam","tunnel","ns","ew","overhang","crossing","horn","bin","flue1","flue2","flue3","flue9"]) {
  assert(seen.has(feature),"did not exercise "+feature);
}
assert.equal(JSON.stringify(city),snapshot);
console.log("Rotated traffic passed. Four views, three raster sizes, road and rail traffic, depth, smoke, horns and route isolation.");
