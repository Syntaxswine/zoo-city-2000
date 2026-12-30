// node tools/check-great-work-art.mjs
// Add --close-up to exercise the full 4× painter, as on a finished site.
import assert from "node:assert/strict";
import { greatWork, greatWorkDetails } from "../js/art/great-work.js";
import { buildingView } from "../js/art/building-view.js";
import { RECIPES } from "../js/art/solid.js";
import { ink } from "../js/art/format.js";
import { hires } from "../js/art/hires.js";
import { shadow } from "../js/art/shadow.js";
import { paintArchitecture, canPaint } from "../js/art/paint.js";
import { duskTable } from "../js/art/dusk.js";

const seen=new Set();
const at=(part,x,y)=>x>=part.a0 && x<=part.a1 && y>=part.b0 && y<=part.b1;
function bounds(sprite){
  const plan=RECIPES.get(sprite);
  assert.equal(plan.hub,104);
  assert.deepEqual(sprite.footprint,[13,13]);
  assert.equal(sprite.anchor[0],417);
  assert.ok(ink(sprite.rows)>125000);
  assert.ok(canPaint(sprite));
  for(const p of plan.boxes){
    assert.ok(p.a0>=0&&p.a1<=208&&p.b0>=0&&p.b1<=208&&p.c0>=0,sprite.name);
    assert.ok(p.a0<p.a1&&p.b0<p.b1&&p.c0<p.c1,sprite.name);
  }
  assert.ok(shadow(sprite,{painted:true}));
}

for(let n=0;n<=6;n++){
  const sp=greatWork(n), details=greatWorkDetails(n);
  assert.equal(sp,greatWork(n));
  assert.equal(sp.name,"great-work-"+n);
  assert.equal(sp.tags.includes("great-work"),true);
  bounds(sp);
  const sheet=sp.rows.join("");
  assert.ok(!seen.has(sheet),"construction phase repeated");
  seen.add(sheet);
  const boxes=RECIPES.get(sp).boxes;
  // A real scaffold platform or landing under every crew member, and
  // enough headroom for a 16-pixel worker and cap.
  assert.equal(Boolean(details.workers.length),n<6);
  for(const [x,y,z] of details.workers){
    assert.ok(boxes.some(b=>at(b,x,y)&&Math.abs(z-b.c1)<.01&&b.faces.top),sp.name+" missing landing");
    assert.ok(!boxes.some(b=>at(b,x,y)&&z+.1<b.c1&&b.c0<z+16),sp.name+" blocked landing");
  }
  assert.equal(Boolean(details.water),n>=3);
  if(n>=3){
    const {x,y,width,top,bottom,pool}=details.water;
    const fall=boxes.find(p=>p.a1===x&&p.b0===y-width/2&&p.b1===y+width/2&&p.c0===bottom&&p.c1===top);
    assert.ok(fall,sp.name+" cascade geometry");
    assert.ok(boxes.some(b=>at(b,...pool)&&b.c1===pool[2]&&b.faces.top?.(pool[0]-b.a0,pool[1]-b.b0)));
  }
  // The two approaches and all four street-side walks remain public
  // throughout the occupation of the site.
  if(n)for (const [x,y,z] of [[207,104,2],[11,104,2],[9.6,80,1],[69,9.6,1],
    [198.4,145,1],[75,198.4,1]]){
    assert.ok(boxes.some(b=>at(b,x,y)&&Math.abs(b.c1-z)<.01),sp.name+" missing entry");
  }
}

const finished=greatWork(), quarterTurns=new Set();
for(let t=0;t<4;t++){
  const view=buildingView(finished,t);
  bounds(view);
  quarterTurns.add(ink(view.rows));
  assert.equal(buildingView(view,4-t),finished);
  // Project the same point at the centre of the boar through a ray
  // parallel to the camera. This excludes a billboard or a missing rear.
  const statue=RECIPES.get(view).boxes.at(-1);
  const a=(statue.a0+statue.a1)/2,b=(statue.b0+statue.b1)/2;
  const hit=statue.faces.trace(a-b,a+b-196,0,0);
  assert.ok(hit&&hit.depth>a+b+392&&hit.light>0,"unlit sculpture");
}
assert.equal(quarterTurns.size,4);
assert.equal(finished,greatWork(6));
for(const [stage,t] of [[0,2],[5,1],[6,0]]){
  const sprite=buildingView(greatWork(stage),t);
  const day=paintArchitecture(sprite,1,null);
  const night=paintArchitecture(sprite,1,duskTable(1,true),1);
  assert.deepEqual(day.anchor,night.anchor);
  assert.ok(day.data.some((n,i)=>n!==night.data[i]));
  assert.ok(sprite.rows.some(r=>r.includes("-")),"no lighting "+sprite.name);
}
for(const s of [2,4]){
  const high=hires(finished,s);
  assert.equal(high,hires(finished,s));
  assert.equal(high.w,832*s+3);
  assert.ok(ink(high.rows)>125000*s*s);
  if(process.argv.includes("--close-up")){
    const day=paintArchitecture(finished,s,null);
    assert.deepEqual(day.anchor,high.anchor);
    assert.equal(day.w,high.w);
    assert.equal(day.h,high.h);
  }
}
console.log("Great Work art passed. Seven stages, crew landings, water, both stairways, rotated sculpture, dusk and 1/2/4× detail.");
