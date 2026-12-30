// node tools/check-rotation.mjs
import assert from "node:assert/strict";
import { viewTile, worldTile, viewMask, viewFacing, orientCamera } from "../js/iso/rotation.js";
import { HALF_H, toScreen } from "../js/iso/iso.js";
import { fitCamera, restoreCamera, zoomCamera } from "../js/iso/zoom.js";
import { createCity, createWorld, CIVIC, ROAD, TERRAIN } from "../js/sim/world.js";
import { stateHash } from "../js/sim/save.js";
import { art } from "../js/art/index.js";
import { createRenderer } from "../js/render.js";
import { createCanvas, installCanvas } from "./headless-canvas.mjs";
import { inspectGreenery } from "../js/greenery.js";
installCanvas();

const centre = (world, x, y, turns) => {
  const [u,v] = toScreen(...viewTile(world,x,y,turns));
  return { x:u, y:v+HALF_H };
};
const angles = [0,1,2,3];
for (const turns of angles) {
  assert.equal(viewFacing("se",turns),["se","sw","nw","ne"][turns]);
  assert.equal(viewMask(1,turns),1<<turns);
  for (let i = 0; i < 16; i++) assert.equal(viewMask(viewMask(i,turns),-turns),i);
  for (const side of [0,1,2,3,6,9]) {
    const w = { w:31,h:23 };
    const [x,y] = viewTile(w,5,7,turns,side);
    assert.deepEqual(worldTile(w,x,y,turns,side),[5,7]);
    for (let a=0;a<side;a++) for (let b=0;b<side;b++) {
      const [u,v] = viewTile(w,5+a,7+b,turns);
      assert(u>=x && v>=y && u<x+side && v<y+side);
    }
  }
}

for (const size of [64,128]) {
  const world = createCity({seed:"Fort Hill", size});
  const before = stateHash(world);
  const canvas = createCanvas(480,360), renderer = createRenderer(canvas,world,art);
  const cam = { ...centre(world,11.375,22.25,0), zoom:2, turns:0 };
  const start = { ...cam };
  for (const turns of [1,2,3,0]) {
    orientCamera(cam,world,turns);
    assert.deepEqual(cam,{ ...centre(world,11.375,22.25,turns), zoom:2, turns });
    const p = [11,22];
    assert.deepEqual(renderer.pick(240,180,cam),p,"stale picking before next frame");
    renderer.draw(cam,null,null,"off",0);
    const r = renderer.viewportTiles();
    assert(r.x0<=11 && r.x1>=11 && r.y0<=22 && r.y1>=22);
    const focus = renderer.tileToScreen(...p);
    assert.deepEqual(renderer.pick(...focus),p);
    zoomCamera(cam,1,480,360,...focus,world);
    assert.deepEqual(renderer.pick(...focus,cam),p);
    zoomCamera(cam,-1,480,360,...focus,world);
    fitCamera(cam,world,480,360);
    renderer.draw(cam,null,null,"off",0);
    const end=size-1;
    for (const pos of [[0,0],[end,0],[0,end],[end,end],[19,28]]) {
      const point=renderer.tileToScreen(...pos);
      assert(point[0]>0 && point[0]<480 && point[1]>0 && point[1]<360);
      assert.deepEqual(renderer.pick(...point),pos);
    }
    assert.equal(renderer.pick(0,0),null);
    restoreCamera(cam);
  }
  assert.deepEqual(cam,start);
  fitCamera(cam,world,480,360);
  orientCamera(cam,world,3);
  const large={ w:128,h:128 };
  orientCamera(cam,world,3,large);
  fitCamera(cam,large,480,360);
  restoreCamera(cam);
  assert.deepEqual(cam,{...centre(large,11.375,22.25,3), zoom:2, turns:3 });
  assert.equal(stateHash(world),before);
}

// A lopsided street scene exercises ground masks, a roof, a walker and
// a pinned park in a single frame. Every angle must be distinct and a
// full turn must reproduce the exact drawing without changing the city.
const world = createWorld({seed:"Lantern"});
world.terrain.fill(TERRAIN.GRASS);
const at = (x,y) => y*world.w+x;
for(let i=13;i<21;i++)world.road[at(i,20)]=ROAD.ROAD;
for(let i=18;i<24;i++)world.road[at(19,i)]=ROAD.ROAD;
world.terrain[at(17,18)]=TERRAIN.TREE;
world.civic[at(17,19)]=CIVIC.PARK;
world.civic[at(17,21)]=CIVIC.FARM;
world.civicSize[at(17,21)]=2;
for(const i of [1,world.w,world.w+1])world.civic[at(17,21)+i]=CIVIC.PART;
const canvas = createCanvas(372,264);
const renderer = createRenderer(canvas,world,art);
const person={ id: 321, species:"rabbit", age:"adult", facing:"se", frame:1, dist:.35, legs:[], tx:17.625, ty:20.5 };
const hover={ tx:17,ty:19,pinned:true,greenery:inspectGreenery(world,at(17,19)) };
const shots=[], before=stateHash(world);
const cam={...centre(world,17,20,0),zoom:2,turns:0};
for (const t of [0,1,2,3,0]) {
  orientCamera(cam,world,t);
  renderer.draw(cam,hover,{ list:()=>[person] },"off",0);
  const [x,y] = renderer.tileToScreen(person.tx-.5,person.ty-.5);
  assert.equal(renderer.pickWalker(x,y-4,[person]),person);
  const shot=Buffer.from(canvas.getContext("2d").getImageData(0,0,372,264).data);
  if (shots.length<4) assert(shots.every(p=>!p.equals(shot)));
  else assert(shots[0].equals(shot),"full rotation changed the picture");
  shots.push(shot);
}
assert.equal(stateHash(world),before);
assert.equal(person.facing,"se");
console.log("City rotation passed for all four views, both map sizes, camera anchors, masks, picking, parks, pedestrians and Fit.");
