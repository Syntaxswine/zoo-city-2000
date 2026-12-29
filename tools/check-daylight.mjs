// node tools/check-daylight.mjs
import assert from "node:assert/strict";
import { CYCLE_SECONDS, createDaylight, skyAt } from "../js/daylight.js";
import { installCanvas, createCanvas } from "./headless-canvas.mjs";
import { art } from "../js/art/index.js";
import { createRenderer } from "../js/render.js";
import { createWorld, ROAD, ZONE } from "../js/sim/world.js";

assert.equal(CYCLE_SECONDS,600);
const clock = createDaylight();
assert.equal(clock.mode,"auto");
assert.equal(createDaylight({dusk:true}).sky.phase,"Night");
const counts={Day:0, Sunset:0, Night:0, Dawn:0};
for(let n=0;n<600;n++){
  const before=clock.sky;
  counts[before.phase]++;
  clock.advance(0);
  assert.equal(clock.sky,before);
  clock.advance(1);
  const after=clock.sky;
  assert.ok(Math.abs(before.night-after.night)<.021);
  for(const k of ["night","gold","blue"])assert.ok(after[k]>=0 && after[k]<=1);
}
assert.deepEqual(counts,{Day:225, Sunset:75, Night:225, Dawn:75});
assert.equal(clock.sky.phase,"Day");
clock.advance(237.5);
assert.equal(clock.sky.phase,"Sunset");
assert.equal(clock.sky.night,.5);
const paused=clock.sky;
for(const mode of ["night","day","auto"]){
  assert.equal(clock.next,mode);
  clock.setMode(mode);
  if(mode!=="auto"){
    clock.advance(220);
    assert.equal(clock.sky.night,Number(mode==="night"));
    assert.equal(createDaylight({lighting:mode}).mode,mode);
  }
}
assert.deepEqual(clock.sky,paused);
clock.advance(300);
assert.equal(clock.sky.night,.5);
assert.equal(clock.sky.phase,"Dawn");
clock.advance(300);
assert.deepEqual(clock.sky,paused);

installCanvas();
const world=createWorld({seed:"Clocktower",w:32,h:32});
world.terrain.fill(0);
for(let x=9;x<=21;x++)world.road[x+world.w*15]=ROAD.ROAD;
const i=14+14*world.w;
world.zone[i]=ZONE.C;
world.tier[i]=3;
world.staff[i]=18;
const canvas=createCanvas(340,240);
const ks=new Set();
const renderer=createRenderer(canvas,world,{...art,shadow:(s,opts)=>{
  if(opts.k!==undefined)ks.add(opts.k);
  return art.shadow(s,opts);
}});
const camera={x:0,y:452,zoom:2};
let lists=0;
const walkers={list(){lists++;return [];}};
function photo(sky){
  if(typeof sky==="number")renderer.setDusk(sky);
  else renderer.setSky(sky);
  const prev=lists;
  renderer.draw(camera,null,walkers,"off",0,null,0);
  assert.equal(lists,prev+1);
  return Buffer.from(canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data);
}
const day=photo(0), night=photo(1);
const dusk=skyAt(18.5*25), dawn=skyAt(6.5*25);
assert.ok(!day.equals(night));
assert.ok(day.equals(photo(skyAt(400))));
assert.ok(night.equals(photo(skyAt(100))));
const twilight=photo(dusk);
assert.ok(!twilight.equals(day)&&!twilight.equals(night)&&!twilight.equals(photo(dawn)));
assert.ok(twilight.equals(photo(dusk)));
const mid=photo({...dusk,gold:0,blue:0});
for(let i=0;i<mid.length;i++)
  assert.ok(Math.abs(mid[i]-(day[i]+night[i])/2)<=1);
const keys=[...ks];
for(let t=425;t<=500;t+=3)photo(skyAt(t));
assert.deepEqual([...ks],keys,"every fraction reused the two endpoint shadow sets");
assert.ok(night.equals(photo(skyAt(500))));
assert.ok(day.equals(photo(skyAt(200))));
assert.equal(world.tick,0);
console.log("Daylight passed. 600 seconds, both 75-second transitions, fixed modes, pause, distinct sky colours, exact endpoints and bounded shadow keys.");
