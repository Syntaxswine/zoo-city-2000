// node tools/check-foundry.mjs
import assert from "node:assert/strict";
import { art, allSprites } from "../js/art/index.js";
import { RECIPES } from "../js/art/solid.js";
import { detailedRecipe } from "../js/art/architecture-detail.js";
import { renderRecipe } from "../js/art/buildings.js";
import { foundryDetail } from "../js/art/foundry-detail.js";
import { hasKey } from "../js/art/palette.js";
import { dumpFlues } from "../js/art/refuse.js";

// The registry, click areas and origin must be identical even for the
// variants where a smokestack alone determines the highest visible row.
function bounds(plan) {
  const boxes=[...plan.boxes,...plan.extent];
  return [Math.min(...boxes.map(b=>2*(b.a0-b.b1))),Math.max(...boxes.map(b=>2*(b.a1-b.b0))),
    Math.min(...boxes.map(b=>b.a0+b.b0-b.c1)),Math.max(...boxes.map(b=>b.a1+b.b1-b.c0))];
}
let count=0, tanks=0;
for (const {sprite} of allSprites()) {
  const raw=RECIPES.get(sprite);
  if (!raw?.boxes) continue;
  const before=raw.boxes.slice();
  const plan=foundryDetail(raw,4);
  assert.deepEqual(raw.boxes,before);
  if (plan===raw) continue;
  assert.equal(plan.footprint,raw.footprint);
  assert.equal(plan.hub,raw.hub);
  assert.equal(plan.stamps,raw.stamps);
  assert.deepEqual(bounds(plan),bounds(raw),sprite.name);
  count++;
  if (sprite.name.startsWith("C")) tanks++;
}
assert(count>70 && tanks>0);
for (let v=0;v<3;v++) {
  const raw=RECIPES.get(art.civic("sanitation",9,v));
  const plan=foundryDetail(raw,4);
  for (const [a,b,c] of dumpFlues(v)) {
    const ring=plan.boxes.find(o=>Math.abs(o.c1-c)<.001 && o.a0<a && o.a1>a && o.b0<b && o.b1>b);
    const top=ring.faces.trace(a-b,a+b-c);
    assert(Math.abs(top.depth-(a+b+2*c))<.001 && top.face===1 && top.key==="<");
  }
}

// Detailed light and depth remain continuous. At every opaque sample
// the inverse projection of that hit must stay inside the assigned part.
let pixels=0;
for (const s of [1,2,4]) for (const sp of [
  art.building(3,1,0), art.building(3,2,1), art.building(3,3,4),
  art.building(3,3,2,2), art.building(3,3,0,3), art.building(3,3,0,3,8),
  art.building(3,3,1,3,10,{lit:3,majority:2,wear:1})
]) {
  const base=RECIPES.get(sp);
  const plan=foundryDetail(s===1?base:detailedRecipe(base,s),s);
  const r=renderRecipe(plan,s,true), width=r.grid[0].length;
  let found=0;
  for (let i=0;i<r.surface.length;i++) {
    const meta=r.surface[i], b=plan.boxes[meta>>>10];
    if (!meta || !b?.faces.trace) continue;
    const x=i%width, y=Math.floor(i/width);
    const X=(x-r.ox)/(2*s), Y=(y-r.oy)/s;
    const c=(r.zbuf[i]-Y)/3, a=(Y+c+X)/2, d=(Y+c-X)/2;
    const within=(n,min,max)=>n>=min-.001 && n<=max+.001;
    assert(within(a,b.a0,b.a1) && within(d,b.b0,b.b1) && within(c,b.c0,b.c1),sp.name);
    assert(hasKey(r.grid[y][x]) && (meta&3) && ((meta>>>2)&255));
    found++;
  }
  assert(found>0,sp.name);
  pixels+=found;
}
console.log("Foundry detail passed for "+count+" plans and "+pixels+" curved or sloped pixels.");
