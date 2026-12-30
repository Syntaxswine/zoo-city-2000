// node tools/check-utility-art.mjs [--close-up]
import assert from "node:assert/strict";
import { art } from "../js/art/index.js";
import { buildingView } from "../js/art/building-view.js";
import { RECIPES } from "../js/art/solid.js";
import { T,ink } from "../js/art/format.js";
import { paintArchitecture,canPaint } from "../js/art/paint.js";
import { duskTable } from "../js/art/dusk.js";
import { utilityFlues,windGenerator } from "../js/art/utilities.js";

const sites={well:1,pump:3,coal:5,oil:4,wind:2,nuclear:7,solar:4};
const allCloseUps=process.argv.includes("--close-up");
let painted=0;
for(const [kind,side] of Object.entries(sites)){
  const base=art.civic(kind,side,0),n=side*16;
  assert.equal(art.civic(kind,side,7),base);
  assert.equal(base.name,`civic-${kind}-${side}x${side}`);
  const flues=utilityFlues(kind);
  assert.equal(flues.length,({coal:3,oil:1,nuclear:2})[kind]||0);
  const views=new Set();
  for(let t=0;t<4;t++){
    const view=buildingView(base,t),plan=RECIPES.get(view);
    assert.equal(buildingView(view,4-t),base);
    assert.equal(plan.hub,n/2);
    assert.deepEqual(view.footprint,[side,side]);
    assert.equal(view.anchor[0],2*n+1);
    assert.ok(canPaint(view));
    assert.ok(ink(view.rows)>3.98*n*n);
    assert.ok(art.shadow(view,{painted:true}));
    views.add(view.rows.join(""));
    for(const b of plan.boxes){
      assert.ok(b.a0>=0 && b.a1<=n && b.b0>=0 && b.b1<=n && b.c0>=0,kind+" bounds");
      assert.ok(b.a0<b.a1 && b.b0<b.b1 && b.c0<b.c1,kind+" positive dimensions");
    }
    for(const [a,b,z] of flues){
      const [x,y]=[[a,b],[n-b,a],[n-a,n-b],[b,n-a]][t];
      assert.ok(plan.boxes.some(p=>Math.abs(p.c1-z)<.01 && p.faces.trace &&
        Math.abs((p.a0+p.a1)/2-x)<.01 && Math.abs((p.b0+p.b1)/2-y)<.01),kind+" stack");
    }
    // Always exercise all three scales per site. Optionally run the
    // complete matrix, including both lighting conditions for all angles.
    for(const scale of allCloseUps?[1,2,4]:[[1,4],[2],[1],[1]][t]){
      const detail=scale===1 ? view : art.hires(view,scale);
      assert.equal(detail.anchor[0],2*n*scale+1);
      assert.ok(ink(detail.rows)>3.98*n*n*scale*scale);
      const day=paintArchitecture(view,scale,null,0);
      assert.deepEqual(day.anchor,detail.anchor);
      assert.equal(day.data.length,day.w*day.h*4);
      const night=paintArchitecture(view,scale,duskTable(1,true),1);
      assert.equal(day.data.length,night.data.length);
      assert.ok(day.data.some((v,i)=>v!==night.data[i]),kind+" lighting");
      painted+=2;
    }
  }
  assert.equal(views.size,4,kind+" rotates in plan");
}

const wind=art.civic("wind",2);
for(let t=0;t<4;t++){
  const base=buildingView(wind,t),{tower,rotor,behind}=windGenerator(wind,0,t);
  // Verify that switching movement on reveals exactly the same rig at
  // frame zero, including the correct overlap on both rear elevations.
  const sample=(part,x,y)=>part.rows[y+part.anchor[1]]?.[x+part.anchor[0]] || T;
  for(let j=0;j<base.h;j++)for(let i=0;i<base.w;i++){
    const x=i-base.anchor[0],y=j-base.anchor[1];
    const near=sample(behind?tower:rotor,x,y);
    const far=sample(behind?rotor:tower,x,y);
    assert.equal(near===T?far:near,base.rows[j][i]);
  }
  const frames=new Set();
  for(let i=0;i<24;i++){
    const pose=windGenerator(wind,i/16,t);
    assert.equal(pose.tower,tower);
    assert.equal(pose.rotor,windGenerator(wind,(i+24)/16,t).rotor);
    assert.ok(ink(pose.rotor.rows)>195);
    frames.add(pose.rotor.rows.join(""));
  }
  assert.equal(frames.size,24);
}
console.log("Utility art passed on 7 sites, 28 views,",painted,"paint passes and 96 rotor frames.");
