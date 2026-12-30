// node tools/check-boulevards.mjs
import assert from "node:assert/strict";
import { createWorld, ROAD, TERRAIN } from "../js/sim/world.js";
import { apply, costOf, replay, undo } from "../js/sim/ops.js";
import { load, save } from "../js/sim/save.js";
import { KNOBS } from "../js/sim/rules.js";
import { boulevardMap, boulevardShape, partner, previewBoulevards, previewLayout } from "../js/boulevards.js";
import { boulevardRim, boulevardSprite } from "../js/art/boulevard.js";
import { streetFitting } from "../js/art/streetlights.js";
import { hires } from "../js/art/hires.js";
import { viewMask } from "../js/iso/rotation.js";

function city() {
  const w=createWorld({seed:"Hudson Avenue",w:64,h:64});
  w.road.fill(0);
  w.terrain.fill(TERRAIN.GRASS);
  w.cash=50000;
  return w;
}

for (const ns of [false,true]) {
  const w=city(), at=(u,v)=>ns ? v+64*u : u+64*v;
  const road=(a,b,y)=>({kind:"road",tiles:Array.from({length:b-a+1},(_,n)=>at(a+n,y))});
  const first=ns ? 2 : 4, second=ns ? 8 : 1, axis=ns ? 5 : 10;
  const count=()=>boulevardMap(w).filter(Boolean).length;
  // Build in instalments. The final tile should widen the whole overlap,
  // charge for one tile and leave the world unchanged until release.
  assert.ok(apply(w,road(4,17,13)).ok && apply(w,road(6,7,14)).ok);
  assert.equal(count(),0);
  const before=save(w), op=road(8,8,14), plan=costOf(w,op);
  assert.equal(plan.cost,KNOBS.COST.road);
  const changes=previewBoulevards(w,plan.tiles);
  assert.equal(changes.size,6);
  assert.equal(previewBoulevards(w,plan.tiles),changes);
  assert.equal(save(w),before);
  assert.equal(count(),0);
  assert.ok(apply(w,op).ok);
  assert.deepEqual(boulevardMap(w),previewLayout(changes).wide);
  const tail=road(9,15,14);
  const preview=previewLayout(previewBoulevards(w,costOf(w,tail).tiles));
  assert.ok(preview.patches.has(at(8,13)));
  assert.ok(apply(w,tail).ok);
  assert.equal(count(),20);
  const map=boulevardMap(w);
  assert.equal(map,boulevardMap(w));
  for (let u=6;u<=15;u++) {
    const i=at(u,13), j=at(u,14);
    assert.equal(map[i],first);
    assert.equal(map[j],second);
    assert.equal(partner(w,i,first),j);
    assert.equal(partner(w,j,second),i);
    const shape=boulevardShape(w,map,i,axis|first,axis|second);
    assert.equal(shape.cross,false);
    assert.equal(shape.through,u===6 ? (ns ? 4 : 2) : u===15 ? (ns ? 1 : 8) : axis);
    // A street or delivery gate on either side opens the entire junction.
    assert.ok(boulevardShape(w,map,i,axis|first,15).cross);
    assert.ok(boulevardShape(w,map,j,15,axis|first).cross);
    for (const k of [i,j]) {
      const x=k%64,y=k>>6;
      const post=streetFitting(x,y,15,2,true,map[k]);
      assert.ok(post.lights && ((ns ? post.tx-x : post.ty-y)*(k===i ? -1 : 1))>.34);
    }
  }
  const json=save(w);
  assert.ok(!json.includes("_roadRevision") && !json.includes("boulevard"));
  assert.deepEqual(boulevardMap(load(json)),map);
  const copy=city();
  for (const entry of w.log) assert.ok(replay(copy,entry).ok);
  assert.deepEqual(boulevardMap(copy),map);
  const cut=at(8,14), x=cut%64,y=cut>>6;
  assert.ok(apply(w,{kind:"bulldoze",x0:x,x1:x,y0:y,y1:y}).ok);
  assert.equal(count(),14); // two-tile remnant returns to ordinary streets
  assert.ok(undo(w).ok);
  assert.deepEqual(boulevardMap(w),map);
  for (const block of ["bridge","rail","wall"]) {
    const town=city();
    for (const v of [13,14]) for (const i of road(5,15,v).tiles) town.road[i]=ROAD.ROAD;
    const i=at(10,13);
    if (block==="bridge") { town.road[i]=ROAD.BRIDGE; town.terrain[i]=TERRAIN.WATER; }
    else town[block][i]=1;
    assert.equal(boulevardMap(town)[i],0);
    assert.equal(boulevardMap(town)[at(10,14)],0);
    assert.equal(boulevardMap(town).filter(Boolean).length,20);
  }
  // Edge runs, three or four abreast, and no pairing across a row break.
  for (const width of [2,3,4]) {
    const town=city();
    for (let v=0;v<width;v++) for (let u=0;u<16;u++) town.road[at(u,v)]=ROAD.ROAD;
    for (let u=0;u<16;u++) town.road[at(u,63)]=ROAD.ROAD;
    const m=boulevardMap(town);
    assert.equal(m.filter(Boolean).length,32*Math.floor(width/2));
    m.forEach((side,i)=>{if(side) assert.equal(partner(town,partner(town,i,side),m[partner(town,i,side)]),i);});
  }
}

// Two crossing boulevards get four exterior corners and no pinch in
// the approaches. A T has the same mouth on its connected side.
for (const tee of [false,true]) {
  const w=city(), at=(x,y)=>x+64*y;
  for (let x=2;x<=32;x++) for (let y=12;y<=13;y++) w.road[at(x,y)]=ROAD.ROAD;
  for (let x=14;x<=15;x++) for (let y=3;y<=(tee ? 12 : 20);y++) w.road[at(x,y)]=ROAD.ROAD;
  const m=boulevardMap(w);
  for (let x=14;x<=15;x++) {
    const side=x===14 ? 2 : 8;
    assert.equal(boulevardShape(w,m,at(x,11),5|side,15).through,5);
    for (let y=12;y<=13;y++) {
      const arm=tee && y===13 ? 11 : 15;
      const {branch,through,cross}=boulevardShape(w,m,at(x,y),arm,15);
      assert.ok(cross && through===10 && branch===side);
      if (arm!==15) continue;
      const lamp=streetFitting(x,y,arm,2,true,m[at(x,y)],branch);
      assert.ok(Math.abs(lamp.tx-14.5)>.8 && Math.abs(lamp.ty-12.5)>.8);
    }
  }
}

// No centre kerbs on either half under rotation. Every resolution comes
// from the ground recipe so the two tiles register exactly at all zooms.
for (let turn=0;turn<4;turn++) {
  const rot=n=>viewMask(n,turn);
  const road=boulevardSprite(rot(4),rot(14),rot(10));
  const junction=boulevardSprite(rot(4),rot(15),rot(10),true);
  const rim=boulevardRim(rot(1));
  for (const scale of [1,2,4]) {
    const close=s=>scale===1 ? s : hires(s,scale);
    const s=close(road);
    assert.deepEqual([s.w,s.h],[64*scale,32*scale]);
    assert.ok(/[\[\]]/.test(s.rows.join("")));
    assert.ok(!/[\[\]]/.test(close(junction).rows.join("")));
    assert.ok(close(rim).rows.some(row=>row.includes("(")));
    let seam=0;
    for (let y=0;y<s.h;y++) for(let x=0;x<s.w;x++) {
      const a=(y+.5-s.h/2+(x+.5-s.w/2)/2)/(scale*2);
      const b=(y+.5-s.h/2-(x+.5-s.w/2)/2)/(scale*2);
      if (Math.abs(a)>=8 || Math.abs(b)>=8 || [b,-a,-b,a][turn]<6) continue;
      assert.ok(!".PQRS".includes(s.rows[y][x]));
      seam++;
    }
    assert.ok(seam>0);
  }
}
console.log("Boulevards passed for drag pricing, edits, saves, junctions, obstructions, lighting and rotated close-ups.");
