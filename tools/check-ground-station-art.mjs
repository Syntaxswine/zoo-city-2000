// node tools/check-ground-station-art.mjs
import assert from "node:assert/strict";
import { art } from "../js/art/index.js";
import { buildingView } from "../js/art/building-view.js";
import { duskTable } from "../js/art/dusk.js";
import { ink,T } from "../js/art/format.js";
import { paintArchitecture } from "../js/art/paint.js";
import { RECIPES } from "../js/art/solid.js";
import { trainSprite } from "../js/art/trains.js";

// The rail bed comes from the live track, not the standing sprite.
// One slab runs the entire length, with space along the boarding edge.
function checkPlan(view,ns,near){
  const plan=RECIPES.get(view);
  assert.deepEqual(view.footprint,ns?[1,3]:[3,1]);
  assert.deepEqual(plan.hub,view.footprint.map(n=>n*8));
  assert.equal(plan.stamps.length,0);
  assert.ok(view.tags.includes("station")&&view.tags.includes("building"));
  const slab=plan.boxes[0];
  assert.equal(slab.c1,1.6);
  assert.equal(slab.c0,0);
  for(const p of plan.boxes){
    const [u0,u1,v0,v1]=ns?[p.a0,p.a1,p.b0,p.b1]:[p.b0,p.b1,p.a0,p.a1];
    const clearance=near?u0-8:8-u1;
    assert.ok(u0>=0&&u1<=16&&v0>=0&&v1<=48,"outside station footprint");
    assert.ok(p.c0>=0&&p.c1>p.c0&&u1>u0&&v1>v0);
    assert.ok(clearance>=3.199,"obstructed rail bed");
    if(p===slab){
      assert.equal(v0,0);
      assert.equal(v1,48);
      assert.ok(Math.abs(u1-u0-4.8)<1e-6);
    }else if(p.c0<5.4)assert.ok(clearance>=4.2,"blocked platform edge");
  }
}

// Project the actual locomotive and two coaches on the station's axis.
// A near platform must leave plenty of train visible above the shelter
// and below its eaves. In far views the train draws in front instead.
function checkTrain(view,s,ns,near){
  let covered=0,total=0;
  for(const j of [-1,0,1]){
    const car=trainSprite(j===1?"engine":"coach",ns?8:0,s);
    const dx=view.anchor[0]+(ns?-26:26)*j*s-car.anchor[0];
    const dy=view.anchor[1]+13*j*s-car.anchor[1];
    for(let y=0;y<car.h;y++)for(let x=0;x<car.w;x++){
      if(car.rows[y][x]===T)continue;
      total++;
      if((view.rows[y+dy]?.[x+dx]??T)!==T)covered++;
    }
  }
  assert.ok(covered>.2*total,"misaligned train");
  if(near)assert.ok(covered<.6*total,"hidden train");
}

const night=duskTable(1,true);
let count=0;
assert.equal(art.groundStation().name,"ground-station-ns-1x3");
for(const axis of ["ns","ew"]){
  const ns=axis==="ns";
  const variants=new Set();
  for(let v=0;v<2;v++){
    const legacy=art.station(axis,v);
    assert.equal(legacy.name,"station-"+axis+(v?"-pavilion":""));
    assert.deepEqual(legacy.footprint,[1,1]);
    const base=art.groundStation(axis,v);
    assert.equal(base,art.groundStation(axis,v+254));
    assert.equal(base.name,"ground-station-"+axis+(ns?"-1x3":"-3x1")+(v?"-wine":""));
    variants.add(base.rows.join(""));
    const angles=new Set();
    for(let t=0;t<4;t++){
      const view=buildingView(base,t);
      const vertical=t%2===0?ns:!ns;
      const near=ns?t<2:t===0||t===3;
      checkPlan(view,vertical,near);
      assert.equal(buildingView(view,4-t),base);
      assert.ok(art.shadow(view,{painted:true}));
      angles.add(view.rows.join(""));
      for(const s of [1,2,4]){
        const tile=s===1?view:art.hires(view,s);
        assert.deepEqual(tile.footprint,view.footprint);
        assert.ok(ink(tile.rows)>1800*s*s);
        checkTrain(tile,s,vertical,near);
        const day=paintArchitecture(view,s,null,0);
        const dark=paintArchitecture(view,s,night,1);
        assert.deepEqual(day.anchor,tile.anchor);
        assert.deepEqual(dark.anchor,tile.anchor);
        assert.equal(day.data.length,dark.data.length);
        let glow=0;
        for(let i=0;i<dark.data.length;i+=4){
          if(dark.data[i]>173&&dark.data[i+1]>98&&dark.data[i+2]<122)glow++;
        }
        assert.ok(glow>12*s*s,"unlit platform");
        assert.ok(day.data.some((v,j)=>v!==dark.data[j]));
        count++;
      }
    }
    assert.equal(angles.size,4);
  }
  assert.equal(variants.size,2);
}
console.log("Ground station art passed.",count,"views beside trains by day and night, plus legacy stops.");
