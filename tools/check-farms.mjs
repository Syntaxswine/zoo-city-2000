// node tools/check-farms.mjs
import assert from "node:assert/strict";
import { art } from "../js/art/index.js";
import { RECIPES } from "../js/art/solid.js";
import { renderRecipe } from "../js/art/buildings.js";
import { FIXED, duskTable } from "../js/art/dusk.js";
import { paintArchitecture, paintedPlan } from "../js/art/paint.js";
import { windpump } from "../js/art/farm.js";
import { installCanvas, createCanvas } from "./headless-canvas.mjs";
import { createWorld, TERRAIN } from "../js/sim/world.js";
import { apply } from "../js/sim/ops.js";
import { save, load, stateHash } from "../js/sim/save.js";
import { computeFields } from "../js/sim/fields.js";
import { createRenderer } from "../js/render.js";

const lum = (rgba,j) => .2126*rgba[j]+.7152*rgba[j+1]+.0722*rgba[j+2];
const fixed = new Set(FIXED.filter(k => k !== "-"));
for (let v=0;v<3;v++) {
  const farm = art.civic("farm",2,v);
  assert.deepEqual(farm.footprint,[2,2]);
  assert.deepEqual(farm.anchor,[65,v ? 76 : 53]);
  assert.equal(art.civic("farm",2,v+3),farm);
  for (const scale of [1,2,4]) {
    const plan = paintedPlan(RECIPES.get(farm),scale);
    const {grid,zbuf,oy} = renderRecipe(plan,scale);
    const day = paintArchitecture(farm,scale,null);
    const night = paintArchitecture(farm,scale,duskTable(1),1);
    assert.deepEqual(day.anchor,night.anchor);
    let sun=0, moon=0, ground=0, glass=0;
    for (let i=0;i<zbuf.length;i++) {
      const j=4*i;
      assert.equal(day.data[j+3],night.data[j+3]);
      if (!day.data[j+3]) continue;
      const y=Math.floor(i/day.w), key=grid[y][i%day.w];
      assert(!fixed.has(key), "farm used a light-independent accent");
      if (key === "-") {
        glass++;
        assert(lum(night.data,j)>lum(day.data,j));
        continue;
      }
      // A little spill near the window is fine. The rest of the lot
      // should never have the brightness of the old painted crop stripes.
      assert(lum(night.data,j)<120, farm.name+" glows at "+scale+"x");
      const height=(zbuf[i]-(y-oy)/scale)/3;
      if (height<4.5) {
        sun+=lum(day.data,j);
        moon+=lum(night.data,j);
        ground++;
      }
    }
    assert(ground>2000*scale*scale);
    assert(glass>0 && glass<10*scale*scale, "keep a single lit window");
    assert(moon<sun*.55 && moon>sun*.28,"field should be dark but legible");
  }
}

// Reuse a small cycle of vanes. The yard is drawn only once per scale.
const market = art.civic("farm",2,1);
const start = windpump(market,0);
const fans = new Set();
for (let f=0;f<24;f++) {
  const {garden,fan} = windpump(market,f/16);
  assert.equal(garden,start.garden);
  assert.equal(fan,windpump(market,f/16+1.5).fan);
  fans.add(fan.rows.join(""));
}
assert.equal(fans.size,24);

// Real river lots, save/load and the same pause-aware street view as play.
installCanvas();
const motion = {matches:false};
globalThis.matchMedia = () => motion;
const world = createWorld({seed:"windbreak",campaign:true});
world.terrain.fill(TERRAIN.GRASS);
world.road.fill(0);
for (let x=0;x<world.w;x++) world.terrain[13*world.w+x]=TERRAIN.WATER;
world.roadsDirty=true;
assert(apply(world,{kind:"road",tiles:Array.from({length:world.w},(_,x)=>17*world.w+x)}).ok);
computeFields(world);
for (let v=0;v<3;v++) {
  assert(apply(world,{kind:"farm",tx:12+3*v,ty:15}).ok);
  world.variant[15*world.w+12+3*v]=v;
}
const city = load(save(world)), hash=stateHash(city);
assert.equal(city.infrastructure.food,75);
const canvas=createCanvas(340,208), renderer=createRenderer(canvas,city,art);
renderer.resize();
renderer.setMist(false);
function frame(dt) {
  renderer.draw({x:0,y:16*32-20,zoom:4},null,null,"off",0,"inspect",dt);
  return Buffer.from(canvas.getContext("2d").getImageData(0,0,340,208).data);
}
for (const light of [0,1]) {
  renderer.setDusk(light);
  const first=frame(0);
  assert(first.equals(frame(0)));
  assert(!first.equals(frame(.1)), "windpump stayed still");
  motion.matches=true;
  assert(frame(0).equals(frame(.2)), "windpump ignored reduced motion");
  motion.matches=false;
}
assert.equal(stateHash(city),hash);
console.log("Farms passed. Three river layouts, night lighting, window isolation, rotating vanes, pause, reduced motion and saves.");
