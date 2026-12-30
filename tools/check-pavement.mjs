// node tools/check-pavement.mjs
import assert from "node:assert/strict";
import { art, allSprites } from "../js/art/index.js";
import { RECIPES } from "../js/art/solid.js";
import { residentSprite } from "../js/art/residents.js";
import { keyOf, pavementTips, sortKey, walkerZ } from "../js/iso/painter.js";
import { createRenderer } from "../js/render.js";
import { apply } from "../js/sim/ops.js";
import { viewTile } from "../js/iso/rotation.js";
import { createWorld, CIVIC, ROAD, TERRAIN } from "../js/sim/world.js";
import { auditDepth, probeSolid } from "./depthaudit.mjs";
import { createCanvas, installCanvas } from "./headless-canvas.mjs";

// World coordinates are measured from the tile's north corner. The renderer
// subtracts a half-tile from both axes once, even at zoom 3 and 4.
const person = {id:321, species:"rabbit", age:"adult", facing:"nw", frame:1, dist:.35, legs:[]};
const footKey = (x, y, tips) => keyOf({ tx:x-.5, ty:y-.5, walker:person, kind:"walker" }, tips);
const sides = [1,2,3,6,9];
const solids = [];
for (const side of sides) {
  const solid = await probeSolid(side,48);
  solids.push(solid);
  const lot = {sprite:solid, tx:6, ty:6, kind:"building"};
  const block = keyOf(lot), tips = pavementTips([lot]);
  for (const lane of [-.445,-.4,-.355,.355,.4,.445]) {
    for (let k=0; k<side*64; k++) {
      const t=6+k/64, front=6+side+.5+lane, rear=6-.5+lane;
      assert(footKey(t,front,tips)>block && footKey(front,t,tips)>block, "front "+side);
      assert(footKey(t,rear,tips)<block && footKey(rear,t,tips)<block, "rear "+side);
    }
  }
}

// The actor guard must leave the existing vehicle, lamp, train and static
// proof items alone. Explicit depths and key overrides still win.
for (const tx of [5,6.51,7.775,7.95]) {
  const item={tx,ty:8.625,kind:"walker"};
  assert.equal(keyOf(item),sortKey(tx,item.ty,walkerZ(tx,item.ty)));
  assert.equal(keyOf({...item,walker:person},pavementTips([])),keyOf(item));
  assert.equal(keyOf({...item,z:999,walker:person}),sortKey(tx,item.ty,999));
  assert.equal(keyOf({...item,keyAt:[3,5],walker:person}),sortKey(3,5,walkerZ(tx,item.ty)));
}
// A second pair of feet can be nearer on the adjacent tile. Crossing
// the seam must not invert the residents' relative order.
const corners=pavementTips([{sprite:solids[1],tx:8,ty:8,kind:"building"}]);
assert(footKey(9.99,8.12,corners)>footKey(10.02,8.06,corners));

// Sample dressed silhouettes at the larger of the two street ratios,
// matching headless-canvas's nearest-neighbour sample and snapped origin.
function resident(species, facing, id) {
  const figure = {...person, id, species, facing, carry:species==="wolf" ? "sack" : undefined};
  const sp=residentSprite({},figure,1,"walk2"), ratio=.75;
  const w=Math.round(sp.w*ratio), h=Math.round(sp.h*ratio);
  const rows=Array.from({length:h},(_,y)=>Array.from({length:w},
    (_,x)=>sp.rows[Math.floor(y/ratio)][Math.floor(x/ratio)]).join(""));
  return { name:sp.name, w,h,rows,anchor:sp.anchor.map(v=>-Math.round(-ratio*v)) };
}
const figures=["nw","ne","se","sw"].map((f,i)=>resident(["rabbit","bear","hawk","wolf"][i],f,321+i));
solids.push(art.camera(0),art.camera(1));
for (const {sprite} of allSprites()) if (sprite.footprint[0]>1 && RECIPES.has(sprite)) solids.push(sprite);
let pixels=0;
const bad=[];
for (const sprite of solids) {
  const result=auditDepth(sprite,figures,{pavement:true});
  if (result.bad) bad.push([sprite.name,result.bad,result.maxDiff,result.worst]);
  pixels += result.overlaps;
}
assert.deepEqual(bad.slice(0,5),[]);
assert(pixels>100000);

// Match the reported scene at both close zooms. Four renders isolate
// the exact intersection of opaque resident ink and solid artwork.
// At the near corner expect the resident's pixel. Behind the farmhouse
// expect the building's pixel. A camera stands beside the near corner.
installCanvas();
const w=createWorld({seed:"farm corner",w:24,h:24}), farm=8*w.w+8;
w.road.fill(0);
w.terrain.fill(TERRAIN.GRASS);
w.civic.fill(CIVIC.NONE);
for (let k=-4;k<5;k++) for (const edge of [-1,2]) {
  w.road[farm+edge*w.w+k]=w.road[farm+k*w.w+edge]=ROAD.ROAD;
}
w.cam[farm+2*w.w-1]=1;
w.variant[farm]=1;
const screen=createCanvas(244,174), renderer=createRenderer(screen,w,art);
renderer.setShadows(false);
let overlap=0;
for (const zoom of [3,4]) for (const back of [false,true]) for (const vertical of [false,true]) {
  const t=back ? 8.62 : 8.25, lane=back ? 7.925 : 10.075;
  const tx=vertical ? lane : t, ty=vertical ? t : lane;
  const camera={x:(tx-ty)*32,y:(tx+ty)*16-6,zoom};
  const walker={...person,tx,ty,facing:vertical ? "sw" : "nw"};
  function picture(solid, actor) {
    w.civic[farm]=solid ? CIVIC.FARM : CIVIC.NONE;
    w.civicSize[farm]=solid ? 2 : 0;
    for (const i of [1,w.w,w.w+1]) w.civic[farm+i]=solid ? CIVIC.PART : CIVIC.NONE;
    renderer.invalidate();
    renderer.draw(camera,null,actor?{list:()=>[walker]}:null,"off",0);
    return new Uint32Array(screen.getContext("2d").getImageData(0,0,screen.width,screen.height).data.buffer);
  }
  const empty=picture(false,false), bare=picture(true,false);
  const actor=picture(false,true), actual=picture(true,true);
  let shared=0;
  for (let i=0;i<empty.length;i++) {
    if (bare[i]===empty[i] || actor[i]===empty[i] || actor[i]===bare[i]) continue;
    shared++;
    assert.equal(actual[i], back ? bare[i] : actor[i], "wrong layer at zoom "+zoom);
  }
  assert(shared>0,"empty overlap at "+JSON.stringify({zoom,back,vertical}));
  overlap+=shared;
}
// The long rear kerb of a 7×9 building continues two tiles past the
// diagonal of the short side. Its near and far pavements stay distinct.
for (const [width,height] of [[7,9],[9,7]]) {
  const lot={tx:6,ty:6,kind:"building",footprint:[width,height]};
  const tips=pavementTips([lot]), block=keyOf(lot);
  for (let d=0;d<9;d+=1/32) {
    const key=s=>width===7 ? footKey(s,6+d,tips) : footKey(6+d,s,tips);
    assert(key(5.945)<block && key(13.055)>block);
  }
}

// A commuter is indoors from the marquee to the platform. Neither
// the roof nor the clock should acquire a figure or a click target.
for (const across of [false,true]) {
  const city=createWorld({seed:"Station roof",w:24,h:24});
  city.terrain.fill(TERRAIN.GRASS);
  city.road.fill(0);
  const cx=8+(across?4:3), cy=8+(across?3:4);
  city.rail[cy*city.w+cx+(across?1:city.w)]=1;
  assert(apply(city,{kind:"passengerStation",tx:8,ty:8}).ok);
  const draw=createRenderer(screen,city,art);
  const indoors=[-3,-2,-1,0,1,2,3].map(k=>({...person,tx:cx+.5+(across?0:k),ty:cy+.5+(across?k:0)}));
  for (const turns of [0,1,2,3]) {
    const [x,y]=viewTile(city,cx,cy,turns);
    const camera={x:(x-y)*32,y:(x+y)*16,zoom:2,turns};
    const frame=list=>{
      draw.draw(camera,null,{list:()=>list},"off",0);
      return screen.getContext("2d").getImageData(0,0,screen.width,screen.height).data;
    };
    assert.deepEqual(frame(indoors),frame([]));
    const point=draw.tileToScreen(cx,cy);
    assert.equal(draw.pickWalker(...point,indoors),null);
  }
}
console.log("Pavement depth passed for "+solids.length+" solids, "+pixels+" ray samples and "+overlap+" close-up pixels.");
