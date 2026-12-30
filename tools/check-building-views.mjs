// node tools/check-building-views.mjs
// Verify the geometry, not just that four thumbnails hash differently.
import assert from "node:assert/strict";
import { art, allSprites } from "../js/art/index.js";
import { buildingView } from "../js/art/building-view.js";
import { box, flatSkin, RECIPES, render } from "../js/art/solid.js";
import { renderRecipe } from "../js/art/buildings.js";
import { canPaint, paintedPlan, paintArchitecture } from "../js/art/paint.js";
import { shadowBoxes } from "../js/art/shadow.js";
import { windpump } from "../js/art/farm.js";
import { defineSprite } from "../js/art/format.js";
import { duskTable } from "../js/art/dusk.js";

const point = ([a,b,c],side,t) => {
  let [width,height]=Array.isArray(side) ? side : [side,side];
  for (let j=0; j<t; j++) {
    [a,b]=[height-b,a];
    [width,height]=[height,width];
  }
  return [a,b,c];
};
const near = (a,b,where) => assert.ok(Math.abs(a-b)<1e-6,where);
function prism(p,q,n,t,where) {
  const [a,b] = point([p.a0,p.b0],n,t);
  const [x,y] = point([p.a1,p.b1],n,t);
  near(q.a0,Math.min(a,x),where);
  near(q.a1,Math.max(a,x),where);
  near(q.b0,Math.min(b,y),where);
  near(q.b1,Math.max(b,y),where);
  assert.equal(q.c0,p.c0);
  assert.equal(q.c1,p.c1);
}

const sources = allSprites().map(({sprite})=>sprite).filter(canPaint);
assert.ok(sources.length>=350);
const occupied = {lit:3,majority:4,seed:217,frontage:2,wear:1};
for (const zone of ["R","C","I"]) for (const tier of [1,2,3])
  sources.push(art.building(zone,tier,2,1,0,occupied));
sources.push(art.mansion(1,occupied),art.building("R",2,0,2,0,occupied));
let views = 0;
for (const sprite of sources) {
  const original = RECIPES.get(sprite), before = original.boxes.slice();
  const n = Array.isArray(original.hub) ? original.hub.map(v=>2*v) : original.hub*2;
  assert.equal(buildingView(sprite,0),sprite);
  assert.equal(buildingView(sprite,4),sprite);
  for (const t of [1,2,3]) {
    const view = buildingView(sprite,t), plan = RECIPES.get(view);
    assert.equal(view,buildingView(sprite,t-4));
    assert.equal(buildingView(view,4-t),sprite);
    assert.equal(buildingView(view,1),buildingView(sprite,t+1));
    assert.equal(canPaint(view),true);
    assert.deepEqual(view.footprint,t%2 ? [...sprite.footprint].reverse() : sprite.footprint);
    assert.deepEqual(view.tags,sprite.tags);
    assert.deepEqual(plan.hub,t%2 && Array.isArray(original.hub) ? [...original.hub].reverse() : original.hub);
    assert.equal(plan.boxes.length,before.length);
    assert.ok(view.rows.some(row=>/[^.]/.test(row)),view.name);
    before.forEach((p,i)=>prism(p,plan.boxes[i],n,t,view.name));
    assert.equal(plan.stamps.length,original.stamps.length);
    plan.stamps.forEach(([part,...at],i)=>{
      const [s,a,b,c=0] = original.stamps[i];
      assert.equal(part,s);
      const moved = point([a,b,c],n,t);
      at.forEach((coordinate,j)=>near(coordinate,moved[j],view.name));
    });
    const base = paintedPlan(original,1);
    const painted = paintedPlan(plan,1);
    base.boxes.forEach((p,i)=>prism(p,painted.boxes[i],n,t,view.name));
    const [width,height]=view.footprint.map(v=>16*v);
    for (const p of painted.boxes) {
      assert.ok(p.a0>=-1e-6 && p.b0>=-1e-6 && p.a1<=width+1e-6 && p.b1<=height+1e-6 &&
        p.a0<=p.a1 && p.b0<=p.b1 && p.c0>=0 && p.c0<=p.c1,view.name);
    }
    views++;
  }
  assert.deepEqual(original.boxes,before);
}

// A deliberately asymmetric roof pattern, one corner post and a wall
// inscription. The top pattern moves with the roof, while the newly
// camera-left surface always receives the brighter of the two wall keys.
const panel = {...flatSkin("?","&","^"),top:(u,v)=>u<2&&v>3?"8":"?"};
const boxes = [box(2,11,3,9,0,6,panel),box(4,5,5,6,6,26,flatSkin("$","#","@"))];
const sample = defineSprite({name:"sample",...render(boxes)});
RECIPES.set(sample,{name:sample.name,hub:8,boxes,extent:[],stamps:[],footprint:[1,1]});
for (let t=0;t<4;t++) {
  const s = buildingView(sample,t), r = RECIPES.get(s);
  const p = r.boxes[0];
  const [a,b] = point([3,7,6],16,t);
  assert.equal(p.faces.top(a-p.a0,b-p.b0),"8");
  assert.equal(p.faces.side(3,3),"&");
  assert.equal(p.faces.end(3,3),"^");
  const mask = shadowBoxes(r,.55);
  // The cast runs towards +a in every view. Only its origin moves.
  near(mask[1].a1,r.boxes[1].a1+.55*26,s.name);
  near(mask[1].b1,r.boxes[1].b1,s.name);
}
const tree = art.tree("round");
assert.equal(buildingView(tree,1),tree);
assert.equal(buildingView(null,1),null);

const farm = art.civic("farm",2,1);
const {garden,fan} = windpump(farm,1);
for (const t of [1,2,3]) {
  const moving = windpump(buildingView(farm,t),1);
  assert.equal(moving.garden,buildingView(garden,t));
  assert.equal(moving.fan,buildingView(fan,t));
  const rotor = RECIPES.get(moving.fan).boxes[0];
  prism(RECIPES.get(fan).boxes[0],rotor,32,t,moving.fan.name);
}

const examples = [art.building("R",2,3,1,0,occupied),art.building("C",3,4,1,0,occupied),
  art.building("I",3,1,2),art.civic("market",3,6),art.civic("governor",3,2),
  farm,art.station("ns",1),art.civic("university",3,1)];
for (const sprite of examples) {
  const seen = new Set();
  for (let t=0;t<4;t++) {
    const v = buildingView(sprite,t), plan = RECIPES.get(v);
    const scale = t%2 ? 4 : 2;
    const hi = art.hires(v,scale);
    assert.equal(hi,art.hires(v,scale));
    assert.deepEqual(hi.footprint,v.footprint);
    assert.ok(hi.rows.some(row=>/[^.]/.test(row)));
    const painted = paintedPlan(plan,scale);
    const r = renderRecipe(painted,scale,true);
    const dusk = t%2;
    const img = paintArchitecture(v,scale,duskTable(dusk),dusk);
    assert.deepEqual(img.anchor,r.anchor);
    assert.equal(img.data.length,img.w*img.h*4);
    assert.ok(img.data.some((v,i)=>i%4===3 && v===255));
    assert.ok(r.zbuf.every(z=>z===-Infinity || Number.isFinite(z)));
    seen.add(v.rows.join(""));
    const projected = render(shadowBoxes(paintedPlan(plan,1)),{hub:plan.hub});
    const mask = art.shadow(v,{painted:true});
    assert.deepEqual(mask.rows,projected.rows);
    assert.deepEqual(mask.anchor,projected.anchor);
    assert.equal(art.shadow(v,{painted:true}),mask);
  }
  assert.equal(seen.size,4,sprite.name);
}
console.log("Checked "+views+" rotated plans and "+examples.length*4+" close-up, shadow and painted views.");
