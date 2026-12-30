// node tools/check-rail-life.mjs
import assert from "node:assert/strict";
import { createWorld, ROAD, TERRAIN } from "../js/sim/world.js";
import { siteRoadDist } from "../js/sim/fields.js";
import { KNOBS } from "../js/sim/rules.js";
import { createRailLife } from "../js/rail-life.js";
import { trainSprite, trainTint, HEADINGS } from "../js/art/trains.js";
import { onRail } from "../js/art/rail.js";
import { RECIPES } from "../js/art/solid.js";
import { DECK_TOP } from "../js/art/roads.js";
import { art } from "../js/art/index.js";
import { createRenderer } from "../js/render.js";
import { installCanvas, createCanvas } from "./headless-canvas.mjs";

for (const axis of ["ew", "ns"]) for (let v=0;v<2;v++) {
  const sp=art.station(axis,v), plan=RECIPES.get(sp);
  assert.deepEqual(sp.footprint,[1,1]);
  assert(plan.boxes.every(b=>axis==="ew" ? b.b0>=11 : b.a0>=11),"keep the bed clear");
  for (const s of [1,2,4]) {
    const twin=s===1 ? sp : art.hires(sp,s);
    assert(twin.rows.some(row=>row.includes("-")),"pendant missing");
    assert(twin.rows.some(row=>row.includes("<")),"clock hands missing");
  }
}

for (const kind of ["engine","coach"]) for (const s of [1,2,4]) {
  const shapes = new Set();
  for (let h=0; h<HEADINGS; h++) {
    const sp = trainSprite(kind,h,s);
    assert.equal(sp, trainSprite(kind,h,s));
    assert.deepEqual(sp.anchor,trainSprite(kind,h).anchor.map(n=>n*s));
    shapes.add(sp.rows.join(""));
  }
  assert(shapes.size >= HEADINGS/2);
}
assert.equal(new Set(Array.from({length:8}, (_,i)=>trainSprite("engine",0,4,i).rows.join(""))).size,8);
assert.equal(trainTint(true)["="],"-");
assert.equal(trainTint(false),null);

// Three lines. The first has a junction, a crossing, a bridge and a
// change of direction. The second is a ring, the third just two platforms.
const city = createWorld({seed:"Night mail", w:32, h:32});
const at = (x,y) => y*city.w+x;
city.terrain.fill(TERRAIN.GRASS);
city.road.fill(0);
city.rail.fill(0); // This fixture builds a closed test line without the starter spur.
const main = [at(2,6),at(9,6),at(16,6),at(10,12),at(10,20),at(18,20)];
const loop = [at(21,3),at(26,8)];
const short = [at(23,17),at(24,17)];
const stations = [...main,...loop,...short];
for (let x=2;x<=16;x++) city.rail[at(x,6)]=1;
for (let y=6;y<=20;y++) city.rail[at(10,y)]=1;
for (let x=10;x<=18;x++) city.rail[at(x,20)]=1;
for (let x=21;x<=26;x++) city.rail[at(x,3)]=city.rail[at(x,8)]=1;
for (let y=3;y<=8;y++) city.rail[at(21,y)]=city.rail[at(26,y)]=1;
for (const i of stations) city.rail[i]=2;
for (let y=0;y<10;y++) city.road[at(6,y)]=ROAD.ROAD;
city.road[at(2,7)]=city.road[at(26,9)]=ROAD.ROAD;
city.terrain[at(12,6)]=city.terrain[at(13,6)]=TERRAIN.WATER;
city.wall[at(10,15)]=1;
city.rail[at(31,27)]=city.rail[at(0,28)]=2; // consecutive but not connected
city.rail[at(13,28)]=1;
const original=JSON.stringify(city), rail=createRailLife(city);
assert.equal(rail.info(at(13,28)).status,"track");
assert.equal(rail.info(at(31,27)).status,"isolated");
assert.equal(rail.info(at(0,28)).status,"isolated");
assert.equal(rail.info(at(0,0)),null);
assert.equal(rail.info(main[0]).stations,main.length);
assert.equal(rail.info(loop[0]).stations,loop.length);
assert.equal(rail.summary().trains,3);
assert.equal(rail.summary().stations,12);
assert.equal(rail.summary().activeStations,10);
const seen = new Uint8Array(city.w*city.h);
for (const i of stations) {
  assert.equal(rail.info(i).accessible,siteRoadDist(city,i,seen)<=KNOBS.ROAD_REACH);
  assert(rail.info(i).active && rail.info(i).station);
}

const range={x0:0,x1:31,y0:0,y1:31};
const frame = () => {
  const items=[];
  rail.append(items,range,2,true,true);
  return items.map(it=>[it.sprite.name,it.tx,it.ty,it.liftY,it.alpha]);
};
rail.update(.23);
const still=frame();
assert(still.some(([name])=>name.startsWith("steam")));
rail.update(0); rail.refresh();
assert.deepEqual(frame(),still,"pause and unrelated redraw preserve smoke and position");
const hidden=[];
rail.append(hidden,{x0:28,x1:31,y0:28,y1:31},4,true,false);
assert.equal(hidden.length,0);

const last = new Map(), arrivals = new Set();
let bridge=false, tunnel=false, closed=false, clear=false, corners=false;
for (let tick=0;tick<5400;tick++) {
  rail.update(1/60);
  if (tick%100===0) rail.refresh();
  if (rail.crossing(at(6,6))) closed=true;
  else clear=true;
  for (const [index,tr] of rail.list().entries()) {
    if (tr.at != null) arrivals.add(tr.at);
    assert(stations.includes(tr.next));
    const a=tr.pose(false), b=tr.pose(true);
    const gap=Math.hypot(a.tx-b.tx,a.ty-b.ty);
    assert(gap>.55 && gap<.82,"coupling split or stacked");
    for (const [part,p] of [a,b].entries()) {
      const x=Math.round(p.tx), y=Math.round(p.ty);
      assert.equal(p.i,at(x,y));
      const mask=[[x,y-1],[x+1,y],[x,y+1],[x-1,y]].reduce(
        (m,[u,v],d)=>m|(city.rail[at(u,v)]?1<<d:0),0);
      assert(onRail(mask,8+(p.tx-x)*16,8+(p.ty-y)*16),"wheel left track");
      const key=2*index+part, prev=last.get(key);
      if (prev) {
        assert(Math.hypot(p.tx-prev.tx,p.ty-prev.ty)<.056,"jump on turn or reversal");
        const dh=Math.abs(p.heading-prev.heading);
        assert(Math.min(dh,HEADINGS-dh)<3,"heading jumped");
      }
      last.set(key,p);
      if (p.heading%8) corners=true;
      if (p.i===at(6,6)) assert(rail.crossing(p.i));
      if (city.wall[p.i]) tunnel=true;
      if (city.terrain[p.i]===TERRAIN.WATER && p.liftY===DECK_TOP) bridge=true;
    }
  }
}
assert.deepEqual(arrivals,new Set(stations));
assert(bridge && tunnel && closed && clear && corners);
assert.equal(JSON.stringify(city),original,"animation wrote to world or simulation scratch");
const ring=rail.list()[rail.info(loop[0]).line-1];
city.flooded[at(23,17)]=1;
city.rail[at(10,10)]=0;
rail.refresh();
assert.equal(rail.info(at(23,17)).status,"closed");
assert.equal(rail.info(at(24,17)).status,"isolated");
assert.equal(rail.info(main[0]).stations,3);
assert(rail.list().includes(ring),"unrelated edit reset a train");
assert.equal(rail.summary().trains,3);
city.rail.fill(0);
rail.refresh();
assert.equal(rail.list().length,0);
assert(!rail.crossing(at(6,6)));

// The actual canvas stays still on pause, and analytical layers retain
// their exact static image without the ambient layer.
installCanvas();
const motion={matches:false};
globalThis.matchMedia=()=>motion;
const w=createWorld({seed:"Goods yard",w:24,h:24});
w.road.fill(0); w.terrain.fill(0);
w.rail.fill(0);
w.rail.fill(1,7*24+3,7*24+14);
w.rail[7*24+3]=w.rail[7*24+13]=2;
const canvas=createCanvas(480,320), renderer=createRenderer(canvas,w,art);
const picture=(dt,mode="off")=>{
  renderer.draw({x:-64,y:208,zoom:2},null,null,mode,0,null,dt);
  return Buffer.from(canvas.getContext("2d").getImageData(0,0,480,320).data);
};
const day=picture(0);
assert(!day.equals(picture(null)) && !day.equals(picture(2.3)));
assert(picture(0).equals(picture(0)));
motion.matches=true;
assert(picture(0).equals(picture(2)));
motion.matches=false;
assert(picture(null,"crime").equals(picture(.3,"crime")));
console.log("Rail life passed. Branches, stops, loops, bridges, crossing gates, edits, access, 32 headings, pause and save isolation.");
