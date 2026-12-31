// Test actual frames as well as the transport margins which are drawn
// on top of the painted ground. Use an asymmetric site to catch rotation.
import assert from "node:assert/strict";
import { installCanvas, createCanvas } from "./headless-canvas.mjs";
import { createWorld } from "../js/sim/world.js";
import { apply } from "../js/sim/ops.js";
import { rebuildDerived, stateHash } from "../js/sim/save.js";
import { viewTile } from "../js/iso/rotation.js";
import { toScreen, HALF_H } from "../js/iso/iso.js";
import { createRenderer } from "../js/render.js";
import { art } from "../js/art/index.js";
import { colourOf, rampOf } from "../js/art/palette.js";
import { withoutGrass } from "../js/art/verges.js";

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
