// node tools/check-paint.mjs — the city renderer's full-colour architecture.
import assert from "node:assert/strict";
import { installCanvas, createCanvas } from "./headless-canvas.mjs";
import { allSprites, art } from "../js/art/index.js";
import { RECIPES, TO_X, TO_Y, render } from "../js/art/solid.js";
import { shadowBoxes } from "../js/art/shadow.js";
import { canPaint, paintArchitecture, paintedPlan } from "../js/art/paint.js";
import { renderRecipe } from "../js/art/buildings.js";
import { duskTable } from "../js/art/dusk.js";
import { createRenderer } from "../js/render.js";
import { createWorld, ZONE, ROAD } from "../js/sim/world.js";
import { colourOf } from "../js/art/palette.js";

const sprites = new Set(allSprites().map(o=>o.sprite).filter(canPaint));
assert.ok(sprites.size>=350);
assert.ok(!canPaint(art.tree("round")));
for (const z of [ZONE.R,ZONE.C,ZONE.I]) for (const t of [1,2,3]) {
  for (let i=0; i<6; i++) for (const frontage of [0,1,2]) {
    sprites.add(art.building(z,t,i,1,0,{frontage,lit:3,wear:2,seed:i*17,majority:i+1}));
  }
}

let plans=0, solids=0;
const crowns=new Set();
for (const sprite of sprites) {
  const source=RECIPES.get(sprite);
  const [w,h]=sprite.footprint;
  const originalCount=source.boxes.length;
  for(const scale of [1,2,4]){
    const scene=paintedPlan(source,scale);
    assert.equal(scene.hub,source.hub,sprite.name);
    assert.deepEqual(scene.footprint,sprite.footprint,sprite.name);
    let top=0;
    for(const b of scene.boxes){
      const {a0,a1,b0,b1,c0,c1}=b;
      assert.ok(0<=a0 && a0<=a1 && a1<=16*w+1e-6 &&
        0<=b0 && b0<=b1 && b1<=16*h+1e-6 && c0>=0 && c0<=c1 && c1<=120,
        sprite.name+" at "+scale+"× "+[a0,a1,b0,b1,c0,c1]);
      top=Math.max(top,c1);
      solids++;
    }
    if (sprite.name.startsWith("C3-tower-")) crowns.add(Math.round(top));
    assert.equal(source.boxes.length,originalCount);
    plans++;
  }
}
assert.ok(crowns.size>=5 && Math.max(...crowns)>90);
function image(sprite,scale,dusk=0){
  return paintArchitecture(sprite,scale,duskTable(dusk),dusk);
}
const occupied={lit:3,frontage:2,majority:2,seed:93,wear:1};
const tower=art.building(ZONE.C,3,2,1,0,occupied);
const empty=art.building(ZONE.C,3,2,1,0,{...occupied,lit:0});
function litPixels({data}) {
  let n=0;
  for(let i=0;i<data.length;i+=4)if(data[i]>178&&data[i+1]>106&&data[i+2]<150)n++;
  return n;
}
assert.ok(litPixels(image(tower,4,1))>litPixels(image(empty,4,1))+50);
assert.notEqual(art.shadow(tower),art.shadow(tower,{painted:true}));
assert.equal(art.shadow(tower,{painted:true}),art.shadow(tower,{painted:true}));

// Including very long shadows: check the row spans exactly against the
// general 3D rasteriser, with the same origin and all clear pixels intact.
for(const sprite of [tower,art.building(1,2,0),art.civic("governor",3,2)]) {
  const plan=paintedPlan(RECIPES.get(sprite),1);
  for (const scale of [1,2,4]) for(const k of [0,.55,.86]){
    const actual=art.shadow(sprite,{k,scale,painted:true});
    const expected=render(shadowBoxes(plan,k),{hub:plan.hub,scale});
    assert.deepEqual(actual.anchor,expected.anchor);
    assert.ok(actual.rows.every((row,i)=>row===expected.rows[i])&&actual.h===expected.rows.length,sprite.name);
  }
}

const landmarks=["governor","library","university","fire","police"].flatMap(kind=>
  [0,1,2].map(v=>art.civic(kind,kind==="library"?2:3,v)));
for(const kind of ["fire","police"])landmarks.push(art.civic(kind,2,0));
for(const sprite of [tower,art.building(1,2,1),art.building(2,2,0),art.building(3,3,2),...landmarks]){
  for(const scale of [1,2,4]){
    const src=RECIPES.get(sprite), plan=paintedPlan(src,scale);
    const {ox,oy,anchor}=renderRecipe(plan,scale);
    const day=image(sprite,scale), night=image(sprite,scale,1);
    assert.deepEqual(day.anchor,anchor);
    assert.deepEqual(night.anchor,anchor);
    assert.deepEqual(anchor,[ox+TO_X(src.hub,src.hub)*scale,oy+TO_Y(src.hub,src.hub,0)*scale]);
    const colours=new Set();
    for(let j=0;j<day.data.length;j+=4){
      const a=day.data[j+3];
      assert.equal(a,night.data[j+3]);
      if(a)colours.add((day.data[j]<<16)|(day.data[j+1]<<8)|day.data[j+2]);
    }
    assert.ok(colours.size>100,sprite.name);
    assert.ok(!Buffer.from(day.data).equals(Buffer.from(night.data)));
  }
}
assert.deepEqual(image(tower,2),image(tower,2));

installCanvas();
const world=createWorld({seed:"Paint test",w:32,h:32});
world.terrain.fill(0);
const canvas=createCanvas(454,254);
const r=createRenderer(canvas,world,art);
r.resize();
const frame=(overlay="off",time=0,tool=null)=>{
  r.draw({x:0,y:480,zoom:2},null,null,overlay,0,tool,time);
  return Buffer.from(canvas.getContext("2d").getImageData(0,0,454,254).data);
};
const paused=frame();
assert.ok(paused.equals(frame()));
assert.ok(!paused.equals(frame("off",1)));
const layer=frame("traffic"), coverage=frame("off",0,"garbage");
r.setMist(false);
assert.ok(!paused.equals(frame()));
assert.ok(frame().equals(frame("off",1)));
assert.ok(layer.equals(frame("traffic")));
assert.ok(coverage.equals(frame("off",0,"garbage")));

// Switching between the street, a planning layer and a static export
// must not leak a cached weathered road into the map (or vice versa).
for (let n=10;n<=20;n++){
  world.rail[15*world.w+n]=1;
  world.road[n*world.w+15]=ROAD.ROAD;
}
r.setWorld(world);
const plain=frame("off",null);
const live=frame("off",0);
assert.ok(!plain.equals(live));
assert.ok(frame("traffic",0).equals(frame("traffic",null)));
assert.ok(live.equals(frame("off",0)));
assert.ok(plain.equals(frame("off",null)));
const crossing=art.hires(art.crossing(5,10,false),2);
const [cx,cy]=r.tileToScreen(15,15);
for(let y=0;y<crossing.h;y++)for(let x=0;x<crossing.w;x++){
  const key=crossing.rows[y][x];
  if (key===".")continue;
  const j=4*((cy+y-crossing.anchor[1])*454+cx+x-crossing.anchor[0]);
  assert.ok(colourOf(key).every((v,c)=>plain[j+c]===v),"crossing at "+x+","+y);
}
console.log("Paint passed on",plans,"plans,",solids,"solids,",crowns.size,
  "tower heights, occupied windows, anchors, day and dusk, pause and map layers.");
