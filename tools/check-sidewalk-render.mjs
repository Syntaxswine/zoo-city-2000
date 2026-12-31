// Geometry, drag previews and final pixels for a station plaza.
import assert from "node:assert/strict";
import { installCanvas, createCanvas } from "./headless-canvas.mjs";
import { art } from "../js/art/index.js";
import { sidewalkSprite } from "../js/art/sidewalk.js";
import { colourOf } from "../js/art/palette.js";
import { viewMask, viewTile } from "../js/iso/rotation.js";
import { toScreen, HALF_H } from "../js/iso/iso.js";
import { createWorld } from "../js/sim/world.js";
import { apply, undo } from "../js/sim/ops.js";
import { stateHash, rebuildDerived } from "../js/sim/save.js";
import { plazaTiles } from "../js/sim/sidewalk.js";
import { pathTile, pathPreview } from "../js/path-tiles.js";
import { createRenderer } from "../js/render.js";

installCanvas();
const w=createWorld({seed:"Promenade", w:64, h:64}), x=31, y=28, i=y*w.w+x;
w.road.fill(0);w.terrain.fill(0);w.rail.fill(0);
rebuildDerived(w);
const build=op=>{const result=apply(w,op);assert.ok(result.ok,result.reason)};
const paint=(kind,x0=x,y0=y,x1=x0,y1=y0)=>build({kind,x0,y0,x1,y1});
const north=i-w.w, east=i+1, south=i+w.w, west=i-1;
paint("concrete",x,y-1,x+1,y);
build({kind:"footpath",tiles:[i,east,south]});
build({kind:"road",tiles:[west]});

// The road and the dirt path lead to openings. Dragging up from the
// inside of a bend must remove the old edge under the fixed neighbour.
const brush={path:true,tiles:[north]}, draft=pathPreview(w,brush);
assert.ok(draft.adjacent.has(i));
const sprite=(tile,turns=0,preview)=>pathTile(w,tile,turns,preview).sprite;
const before=stateHash(w);
for(let t=0;t<4;t++) {
  const turn=n=>viewMask(n,t);
  assert.equal(sprite(i,t),sidewalkSprite(turn(2),turn(12),w.variant[i]));
  assert.equal(sprite(i,t,draft),sidewalkSprite(turn(3),turn(12),w.variant[i],turn(1)));
  assert.equal(sprite(south,t),art.pedestrianPath(turn(1),w.variant[south]));
}

const canvas=createCanvas(320,192), ctx=canvas.getContext("2d"), renderer=createRenderer(canvas,w,art);
function frame(turns=0,zoom=2,drag=null,night=false) {
  const [u,v]=toScreen(...viewTile(w,x,y,turns));
  renderer.setDusk(+night);
  renderer.draw({x:u,y:v+HALF_H,zoom,turns},drag?{drag}:null,null,"off",0);
  return Buffer.from(ctx.getImageData(160-32*zoom,96-16*zoom,64*zoom,32*zoom).data);
}
const initial=frame(), pending=frame(0,2,brush);
assert.ok(!initial.equals(pending));
assert.ok(frame().equals(initial));
assert.equal(stateHash(w),before);
build({kind:"footpath",tiles:brush.tiles});
renderer.invalidate();
const corner=frame();
// The rest of the rectangular crop includes the translucent ghost of
// the new northern tile. Compare only the original tile's diamond.
const fixed=art.hires(sprite(i),2);
for(let r=0;r<fixed.h;r++)for(let c=0;c<fixed.w;c++){
  if(fixed.rows[r][c]===".")continue;
  const off=(r*fixed.w+c)*4;
  assert.equal(corner.readUInt32LE(off),pending.readUInt32LE(off),"preview edge mismatch at "+[c,r]);
}
assert.ok(!frame(0,2,{surface:"dirt",tiles:[i]}).equals(corner));
assert.ok(!frame(0,2,null,true).equals(corner));
for(const zoom of [1,2,4])for(let t=0;t<4;t++){
  const base=sprite(i,t), stone=zoom===1?base:art.hires(base,zoom);
  const pixels=frame(t,zoom);
  for(let r=0;r<stone.h;r++)for(let c=0;c<stone.w;c++){
    const key=stone.rows[r][c];
    if(key===".")continue;
    const off=(r*stone.w+c)*4, [red,green,blue]=colourOf(key);
    assert.ok(pixels[off]===red && pixels[off+1]===green && pixels[off+2]===blue,
      "unexpected pavement at "+[zoom,t,c,r]);
  }
}
const next={path:true,tiles:[north+1]};
assert.ok(pathPreview(w,next).adjacent.has(i));
assert.notEqual(sprite(i),sprite(i,0,pathPreview(w,next)));
build({kind:"footpath",tiles:next.tiles});
assert.equal(sprite(i),sidewalkSprite(3,12,w.variant[i]));
assert.ok(undo(w).ok);
renderer.invalidate();assert.ok(frame().equals(corner));

// A station on either level can be reached via a paved opening.
build({kind:"rail",tiles:[north-1,north-2,north-3]});
build({kind:"station",tx:x-1,ty:y-1});
assert.equal(sprite(north),sidewalkSprite(4,8,w.variant[north]));
build({kind:"passengerStation",tx:38,ty:28});
paint("concrete",37,31);
build({kind:"footpath",tiles:[37+31*w.w]});
assert.equal(sprite(37+31*w.w),sidewalkSprite(0,2,w.variant[37+31*w.w]));
build({kind:"elevatedRail",tiles:[10,11,12,13,14].map(x=>x+12*w.w)});
build({kind:"elevatedStation",tx:12,ty:12});
build({kind:"footpath",tiles:plazaTiles(w,11,11,13,13)});
const centre=12+12*w.w;
assert.equal(sprite(centre),sidewalkSprite(15,0,w.variant[centre]));
assert.equal(pathTile(w,centre-w.w-1,0).lamp,null);

// The four outside corners are the only posts. Never wrap an edge
// around the map to join the other end of an adjacent row.
paint("concrete",0,0,3,3);
const square=plazaTiles(w,0,0,3,3);
build({kind:"footpath",tiles:square});
assert.equal(square.filter(j=>pathTile(w,j,0).lamp).length,4);
paint("concrete",63,0);
build({kind:"footpath",tiles:[63]});
assert.equal(sprite(63),sidewalkSprite(0,0,w.variant[63]));
assert.equal(sprite(64),sidewalkSprite(7,0,w.variant[64]));
console.log("Sidewalk previews, inner corners, roads, stations, lamps, all angles and three scales passed.");
