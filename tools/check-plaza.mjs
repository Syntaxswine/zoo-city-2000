import assert from "node:assert/strict";
import { createWorld, DECORATION, SURFACE, TERRAIN, LARGE_SIDE, rebuildTreeCover } from "../js/sim/world.js";
import { apply, canPaint, costOf, replay, undo } from "../js/sim/ops.js";
import { yearlyFigures } from "../js/sim/budget.js";
import { expandedCity } from "../js/sim/expand.js";
import { save, load, stateHash } from "../js/sim/save.js";
import { computeLandValue } from "../js/sim/fields.js";
import { KNOBS } from "../js/sim/rules.js";
import { passesTree, treeMood, treeMonth } from "../js/sim/walks.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { nearbyBenches, plazaLayout } from "../js/plaza-layout.js";

const rect=(kind,x0,y0,x1=x0,y1=y0)=>({kind,x0,y0,x1,y1});
const build=(w,op)=>{
  const result=apply(w,op);
  assert.ok(result.ok,op.kind+" "+result.reason);
  return result.cost;
};
function fresh() {
  const w=createWorld({seed:"Piazza",campaign:true});
  w.terrain.fill(TERRAIN.GRASS);
  w.road.fill(0); w.rail.fill(0); w.outside=-1;
  rebuildTreeCover(w);
  return w;
}
for (const [kind,code,cost] of [["bench",1,12],["flowers",2,8],["fountain",3,40]]) {
  const w=fresh(), tx=10, ty=14, i=tx+w.w*ty, op={kind,tx,ty};
  assert.equal(DECORATION[kind.toUpperCase()],code);
  assert.ok(!apply(w,op).ok);
  build(w,{kind:"footpath",tiles:[i]});
  assert.ok(!apply(w,op).ok,"dirt");
  build(w,rect("concrete",tx,ty,tx+1));
  for (const x of [tx+1,-1,w.w,tx+.2,undefined]) assert.ok(!apply(w,{...op,tx:x}).ok);
  for (const layer of ["flooded","burning","rubble","elevated"]) {
    w[layer][i]=1;
    assert.ok(!apply(w,op).ok,layer);
    w[layer][i]=0;
  }
  computeLandValue(w);
  const before=w.lv.slice(), cash=w.cash, upkeep=yearlyFigures(w).upkeepYr;
  assert.equal(costOf(w,op).cost,cost);
  assert.equal(build(w,op),cost);
  assert.equal(w.cash,cash-cost);
  assert.equal(w.decoration[i],code);
  assert.equal(w.footpath[i],1);
  assert.equal(yearlyFigures(w).upkeepYr,upkeep);
  assert.equal(w.treeCover.some(Boolean),false);
  for (let j=0;j<w.lv.length;j++) {
    const d=Math.max(Math.abs(j%w.w-tx),Math.abs(Math.floor(j/w.w)-ty));
    assert.equal(w.plazaCover[j],Number(d<=1));
    assert.equal(w.lv[j]-before[j],d===1 ? KNOBS.LV_NATURE : 0);
  }
  for (const conflict of [op,{kind:"road",tiles:[i]},{kind:"elevatedRail",tiles:[i]},rect("dirt",tx,ty)])
    assert.ok(!apply(w,conflict).ok);
  assert.ok(undo(w).ok);
  assert.equal(w.cash,cash);
  assert.deepEqual(w.lv,before);
  assert.equal(w.plazaCover.some(Boolean),false);
  build(w,op);
  const clear=rect("bulldoze",tx,ty);
  assert.equal(build(w,clear),2);
  assert.equal(w.decoration[i],0);
  assert.equal(w.footpath[i],1);
  assert.deepEqual(w.lv,before);
  assert.ok(undo(w).ok);
  assert.equal(w.decoration[i],code);
  assert.equal(w.plazaCover[i],1);
  build(w,clear);
  build(w,clear);
  assert.equal(w.footpath[i],0);
  assert.equal(w.surface[i],SURFACE.CONCRETE);
}

// Borrow the same non-stacking memory as a tree, including on the path itself.
{
  const w=fresh(), i=10+10*w.w;
  const path=Uint16Array.from({length:12},(_,k)=>i+k);
  build(w,rect("concrete",10,10,21,10));
  build(w,{kind:"footpath",tiles:path});
  const family=createHousehold(w,"rabbit",1);
  placeHousehold(w,family,i+w.w);
  const c=w.citizens[0];
  c.path=path; c.job=i+11+w.w; c.born=-240;
  assert.ok(!passesTree(w,c));
  for (const [k,kind] of ["bench","flowers","fountain"].entries()) build(w,{kind,tx:15+k,ty:10});
  assert.equal(w.plazaCover[i+6],3);
  for (;w.tick<25 && !passesTree(w,c);w.tick++) {}
  assert.ok(w.tick<25);
  treeMonth(w);
  assert.equal(treeMood(c.treeMonths),3);
  assert.equal(nearbyBenches(w,i+8)[0].steps,3);
  assert.equal(nearbyBenches(w,i+9).length,0);
  build(w,rect("dirt",14,10));
  assert.equal(nearbyBenches(w,i+3).length,0);
  assert.ok(undo(w).ok);
  assert.equal(nearbyBenches(w,i+3).length,1);
}

// A city with no furniture still writes the old save. Real edits can
// be replayed, expanded and round-tripped in either format.
{
  const seed="Portico",w=createWorld({seed});
  assert.ok(!("decoration" in JSON.parse(save(w))));
  assert.equal(load(save(w)).decoration.some(Boolean),false);
  const i=w.terrain.findIndex((t,i)=>i>=w.w && i%w.w<w.w-3 && [0,1,2].every(d=>canPaint(w,i+d)));
  assert.ok(i>=0);
  const x=i%w.w,ty=Math.floor(i/w.w);
  build(w,rect("concrete",x,ty,x+2));
  build(w,{kind:"footpath",tiles:[i,i+1,i+2]});
  for (const [k,kind] of ["bench","flowers","fountain"].entries()) build(w,{kind,tx:x+k,ty});
  const copy=createWorld({seed});
  for (const entry of w.log) assert.ok(replay(copy,entry).ok);
  assert.equal(stateHash(copy),stateHash(w));
  const city=expandedCity(w), j=x+ty*LARGE_SIDE;
  assert.deepEqual([...city.decoration.slice(j,j+3)],[1,2,3]);
  for (const compact of [false,true]) {
    const loaded=load(save(city,{compact}));
    assert.equal(stateHash(loaded),stateHash(city));
    assert.equal(loaded.plazaCover[j+1],3);
    assert.ok(plazaLayout(loaded).benches.has(j));
  }
  for (const v of [-1,1.5,4,257,null]) {
    const bad=JSON.parse(save(w));bad.decoration[i]=v;
    assert.throws(()=>load(JSON.stringify(bad)),/Invalid decoration/);
  }
  const bad=JSON.parse(save(w));
  bad.surface[i]=SURFACE.DIRT;
  assert.throws(()=>load(JSON.stringify(bad)),/Invalid decoration/);
}
console.log("Plaza placement, costs, access, removal, land value, mood, saves, expansion and replay passed.");
