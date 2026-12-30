// node tools/check-elevated-art.mjs
import assert from "node:assert/strict";
import { ELEVATED_HEIGHT, elevatedStation, elevatedTrack } from "../js/art/elevated.js";
import { RECIPES } from "../js/art/solid.js";
import { railKey } from "../js/art/track-bed.js";
import { hires } from "../js/art/hires.js";
import { shadow } from "../js/art/shadow.js";
import { ink } from "../js/art/format.js";
import { paintArchitecture } from "../js/art/paint.js";
import { duskTable } from "../js/art/dusk.js";

const Z=ELEVATED_HEIGHT;
assert.equal(Z,24);
const scales=[1,2,4];
const detail=(sp,s)=>s===1 ? sp:hires(sp,s);
function checkSite(sp,n,clear=0) {
  const plan=RECIPES.get(sp);
  assert.deepEqual(sp.footprint,[n,n]);
  assert.equal(plan.hub,8*n);
  assert.ok(ink(sp.rows)>0);
  for(const b of plan.boxes) {
    assert.ok(b.a0>=0 && b.b0>=0 && b.c0>=0 && b.a1<=16*n && b.b1<=16*n,sp.name);
    assert.ok(b.c1>b.c0 && b.a1>b.a0 && b.b1>b.b0,sp.name+" inverted solid");
    if (!clear || b.c0>=18) continue;
    // Both road and train envelopes beneath a crossing must stay open.
    const low=8*n-clear, high=8*n+clear;
    assert.ok(b.a1<=low || b.a0>=high,sp.name+" blocked north-south");
    assert.ok(b.b1<=low || b.b0>=high,sp.name+" blocked east-west");
  }
  assert.ok(shadow(sp,{painted:true}));
}

const dirs=[1,2,4,8];
const points=(d,u,v)=>d===1 ? [u,v] : d===2 ? [16-v,u] : d===4 ? [u,16-v] : [v,u];
const variants=new Set();
for(let m=0;m<16;m++) {
  const plain=elevatedTrack(m);
  variants.add(plain.rows.join(""));
  assert.equal(plain,elevatedTrack(m));
  checkSite(plain,1);
  const crossing=elevatedTrack(m,15);
  checkSite(crossing,1,5);
  const rail=RECIPES.get(crossing).boxes[0].faces.trace;
  // Both polished running edges must line up with the existing rail
  // profile at each connector. The deck cannot round the rail heights.
  for(const d of dirs) for (const u of [6,10]) {
    const [a,b]=points(d,u,.25);
    const hit=rail(a-b,a+b-Z,0,0);
    if (m&d) {
      assert.equal(hit?.depth,a+b+2*Z,plain.name+" rail height");
      assert.equal(hit.key,railKey(m,a,b,0,0),plain.name+" rail gauge");
    } else assert.ok(!hit || hit.depth!==a+b+2*Z,plain.name+" stray arm");
  }
  for(const s of scales) for(const sp of [plain,crossing]) {
    const view=detail(sp,s);
    assert.ok(ink(view.rows)>0 && view.tags.includes("rail"));
  }
}
assert.equal(variants.size,16);

for(const d of dirs) {
  const mask=d&5 ? 5:10, sp=elevatedTrack(mask,0,d);
  checkSite(sp,1);
  const ramp=RECIPES.get(sp).boxes[0].faces.trace;
  for(let v=0;v<=16;v+=.5) for (const u of [6,8,10]) {
    const [a,b]=points(d,u,v), z=Z*v/16;
    const hit=ramp(a-b,a+b-z,0,0);
    assert.ok(hit && Math.abs(hit.depth-a-b-2*z)<1e-6,sp.name+" slope at "+v);
    assert.equal(hit.key,railKey(mask,a,b,0,0));
  }
  for(const s of scales) assert.ok(ink(detail(sp,s).rows));
}

for(const axis of ["ns","ew"]) {
  const station=elevatedStation(axis), wing=elevatedStation(axis,true);
  checkSite(station,3,8);
  checkSite(wing,3,8);
  const ns=axis==="ns", boxes=RECIPES.get(station).boxes;
  const track=boxes.find(p=>p.c1===Z && (ns ? p.b1-p.b0 : p.a1-p.a0)===48);
  for(const x of [22,26]) {
    const key=ns ? track.faces.top(x-track.a0,12,0,0) : track.faces.top(12,x-track.b0,0,0);
    assert.equal(key,railKey(ns?5:10,ns?x-16:12,ns?12:x-16,0,0));
  }
  // Each of the two flights in a corner stair has actual treads.
  for(const [x,y] of (ns ? [[4,1.2],[44,46.8]] : [[46.8,4],[1.2,44]])) {
    const stair=boxes.filter(p=>ns ? p.a0<x && p.a1>x && Math.abs(p.b0-y)<16
      :p.b0<y && p.b1>y && Math.abs(p.a0-x)<16);
    assert.ok(stair.some(p=>p.c0===0 && p.c1<1));
    assert.ok(new Set(stair.filter(p=>p.c1<=25.2).map(p=>p.c1)).size>=16);
  }
  for(const scale of scales) {
    const front=detail(wing,scale), full=detail(station,scale);
    const dx=full.anchor[0]-front.anchor[0],dy=full.anchor[1]-front.anchor[1];
    // Repeating the foreground in the absence of a train must leave the
    // indexed artwork exactly as it was, including the low ironwork.
    for(let i=0;i<front.h;i++) for(let j=0;j<front.w;j++) {
      const key=front.rows[i][j];
      if (key!==".") assert.equal(full.rows[i+dy]?.[j+dx],key,front.name);
    }
    const day=paintArchitecture(station,scale,null,0);
    const night=paintArchitecture(station,scale,duskTable(1,true),1);
    assert.deepEqual(day.anchor,night.anchor);
    assert.ok(day.data.some((v,i)=>v!==night.data[i]));
    assert.ok(full.rows.join("").includes("-"),"unlit platform");
  }
}
console.log("Elevated art passed. 16 masks, clear underpasses, four sloped decks and two stations at all scales.");
