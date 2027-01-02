// Test actual frames as well as the transport margins which are drawn
// on top of the painted ground. Use an asymmetric site to catch rotation.
import assert from "node:assert/strict";
import { installCanvas, createCanvas } from "./headless-canvas.mjs";
import { createWorld, ROAD, SURFACE, TERRAIN } from "../js/sim/world.js";
import { apply } from "../js/sim/ops.js";
import { rebuildDerived, stateHash } from "../js/sim/save.js";
import { viewTile } from "../js/iso/rotation.js";
import { toScreen, HALF_H } from "../js/iso/iso.js";
import { createRenderer } from "../js/render.js";
import { art } from "../js/art/index.js";
import { colourOf, rampOf } from "../js/art/palette.js";
import { withoutGrass } from "../js/art/verges.js";
import { treeConcrete } from "../js/art/terrain.js";

installCanvas();
const w=createWorld({seed:"Foundry square"});
w.road.fill(0); w.rail.fill(0); w.terrain.fill(0);
rebuildDerived(w);
const x=29, y=32, i=x+y*w.w;
const canvas=createCanvas(320,192);
const renderer=createRenderer(canvas,w,art);
const ctx=canvas.getContext("2d");
function frame(turns=0,zoom=2,hover=null,night=0) {
  const [u,v]=toScreen(...viewTile(w,x,y,turns));
  renderer.setDusk(night);
  renderer.draw({x:u,y:v+HALF_H,zoom,turns},hover,null,"off",0);
  return Buffer.from(ctx.getImageData(160-32*zoom,96-16*zoom,64*zoom,32*zoom).data);
}
const diamond=(kind,scale)=>{
  const sprite=art.ground(kind,w.variant[i]);
  return scale===1 ? sprite : art.hires(sprite,scale);
};
const paint=kind=>{
  const r=apply(w,{kind,x0:x,y0:y,x1:x,y1:y});
  assert.ok(r.ok,r.reason);
  assert.equal(r.cost,0);
  renderer.invalidate();
};
const original=frame();
for (const kind of ["dirt","concrete"]) {
  const prior=frame(), hash=stateHash(w);
  assert.ok(!frame(0,2,{drag:{tiles:[i],surface:kind}}).equals(prior));
  assert.ok(frame().equals(prior));
  assert.equal(stateHash(w),hash);
  paint(kind);
  for (const zoom of [1,2,4]) {
    const sprite=diamond(kind,zoom);
    for (let turns=0;turns<4;turns++) {
      const pixels=frame(turns,zoom);
      for(let r=0;r<sprite.h;r++) for(let c=0;c<sprite.w;c++) {
        const key=sprite.rows[r][c];
        if(key===".") continue;
        const off=(r*sprite.w+c)*4;
        const [red,green,blue]=colourOf(key);
        assert.ok(pixels[off]===red && pixels[off+1]===green && pixels[off+2]===blue &&
          pixels[off+3]===255,`${kind} ${zoom}× rotation ${turns}, pixel ${c},${r}`);
      }
    }
  }
  assert.ok(!frame(0,2,null,1).equals(frame()),"Night lighting skipped the surface");
}

const slab=frame();
for (const kind of ["road","rail","footpath"]) {
  const tiles=[i-1,i,i+1];
  assert.ok(apply(w,{kind,tiles}).ok);
  renderer.invalidate();
  assert.ok(!frame().equals(slab),kind+" is missing");
  assert.ok(apply(w,{kind:"bulldoze",x0:x-1,y0:y,x1:x+1,y1:y}).ok);
  renderer.invalidate();
  assert.ok(frame().equals(slab),kind+" changed the concrete");
}
paint("grass");
assert.ok(frame().equals(original),"Grass must restore the original meadow");
// Compare actual ground pixels below the trunk, outside the crown.
// The final tree well and its preview must agree in all four views.
renderer.setShadows(false);
renderer.setMist(false);
assert.ok(apply(w,{kind:"tree",x0:x,y0:y,x1:x,y1:y}).ok);
renderer.invalidate();
const before=stateHash(w), preview=frame(0,2,{drag:{tiles:[i],surface:"concrete"}});
assert.equal(stateHash(w),before);
paint("concrete");
const one=treeConcrete(w.variant[i]);
for (const zoom of [1,2,4]) {
  const sprite=zoom===1 ? one : art.hires(one,zoom);
  for (let turns=0;turns<4;turns++) {
    const pixels=frame(turns,zoom);
    let soil=0;
    for(let r=17*zoom;r<20*zoom;r++) for(let c=25*zoom;c<39*zoom;c++) {
      const key=sprite.rows[r][c];
      if (rampOf(key)?.name!=="earth") continue;
      const off=(r*sprite.w+c)*4;
      const [red,green,blue]=colourOf(key);
      if (pixels[off]!==red || pixels[off+1]!==green || pixels[off+2]!==blue) continue;
      soil++;
      if (zoom===2 && !turns) for (let ch=0;ch<3;ch++)
        assert.ok(Math.abs(preview[off+ch]-pixels[off+ch])<35);
    }
    assert.ok(soil>=12*zoom*zoom,"Missing tree well at "+zoom+"×, rotation "+turns);
  }
}
// A Plaza quote replaces the trunk as well as the tree well. Plain concrete,
// a rejected quote and a cancelled drag all keep the tree visible.
const draft={tiles:[i],surface:"concrete",path:true};
function crown(turns,drag) {
  frame(turns,2,drag ? {drag} : null);
  return Buffer.from(ctx.getImageData(130,8,60,48).data);
}
const proposed=[];
for(let t=0;t<4;t++) {
  const standing=crown(t);
  assert.ok(crown(t,{...draft,path:false}).equals(standing));
  proposed[t]=crown(t,draft);
  assert.ok(!proposed[t].equals(standing));
  assert.ok(crown(t,{...draft,refused:true}).equals(standing));
  assert.ok(crown(t).equals(standing));
}
assert.ok(apply(w,{kind:"bulldoze",x0:x,y0:y,x1:x,y1:y}).ok);
renderer.invalidate();
for(let t=0;t<4;t++) assert.ok(crown(t).equals(proposed[t]));
assert.ok(frame().equals(slab),"Removing the tree must leave unbroken concrete");
for (const source of [art.rail(10), art.road(5,false), art.crossing(5,10,false)]) {
  const layer=withoutGrass(source);
  assert.equal(layer,withoutGrass(source));
  for (const s of [1,2,4]) {
    const full=s===1?source:art.hires(source,s);
    const cut=s===1?layer:art.hires(layer,s);
    for (let r=0;r<full.h;r++) for(let c=0;c<full.w;c++) {
      const key=full.rows[r][c];
      assert.equal(cut.rows[r][c],rampOf(key)?.name==="grass"?".":key);
    }
  }
}
console.log("Painted land renders at all four angles and three scales. Lighting, previews, transport verges and restoration passed.");

// Connect a channel to the map edge outside the camera. The same patch
// of meadow turns to tall grass only if the Farm tool considers it fertile.
const bank=createWorld({seed:"Willow"});
bank.road.fill(0); bank.rail.fill(0); bank.terrain.fill(TERRAIN.GRASS);
rebuildDerived(bank);
renderer.setWorld(bank);
function patch(distance,connected) {
  bank.terrain.fill(TERRAIN.GRASS);
  const first=(y+distance)*bank.w;
  bank.terrain.fill(TERRAIN.WATER,first+(connected ? 0 : 1),first+bank.w-1);
  renderer.invalidate();
  frame();
  return Buffer.from(ctx.getImageData(144,88,32,16).data);
}
for(const d of [1,2,3,4]) assert.equal(patch(d,true).equals(patch(d,false)),d>3,"Floodplain at "+d);
for(const [layer,value] of [["surface",SURFACE.DIRT],["surface",SURFACE.CONCRETE],
    ["road",ROAD.ROAD],["rail",1],["footpath",1]]) {
  bank[layer][i]=value;
  assert.ok(patch(2,true).equals(patch(2,false)),"Tall grass intrudes on "+layer);
  bank[layer][i]=0;
}

// Toggle only the provenance of a 2×2 piece of water. Its appearance
// changes at each angle, and on the reduced survey as well as up close.
patch(2,true);
for(const j of [i,i+1,i+bank.w,i+bank.w+1]) bank.terrain[j]=TERRAIN.WATER;
const pond=(present,turns,zoom,light=0)=>{
  bank.events.beaverDams=present ? [{x,y,face:0}] : [];
  renderer.invalidate();
  return frame(turns,zoom,null,light);
};
for (let turns=0;turns<4;turns++) for(const zoom of [.25,.5,1,2,4]) {
  const bare=pond(false,turns,zoom);
  assert.ok(!pond(true,turns,zoom).equals(bare),"Missing dam at "+zoom+"×, turn "+turns);
}
const hash=stateHash(bank), day=pond(true,0,2);
assert.ok(!day.equals(pond(true,0,2,1)));
assert.ok(day.equals(pond(true,0,2)),"Pond changed on repaint");
assert.equal(stateHash(bank),hash);
console.log("Wetlands passed. River reach, painted and built ground, pond views, lighting and read-only rendering.");
