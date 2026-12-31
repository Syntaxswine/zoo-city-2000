// node tools/check-parking-art.mjs
import assert from "node:assert/strict";
import { art } from "../js/art/index.js";
import { buildingView } from "../js/art/building-view.js";
import { motorcar } from "../js/art/motorcars.js";
import { parkingFront } from "../js/art/parking.js";
import { RECIPES } from "../js/art/solid.js";
import { T,ink } from "../js/art/format.js";
import { paintArchitecture } from "../js/art/paint.js";
import { duskTable } from "../js/art/dusk.js";

const publicBays=[.41,1,1.59,2.18].flatMap(y=>[[.6,y,16],[2.4,y,0]]);
const homeBay=[[.5,.5,24]];

function clear(plan,x0,y0,x1,y1){
  assert.ok(!plan.boxes.some(p=>p.c1>.4 && p.a1>x0 && p.a0<x1 && p.b1>y0 && p.b0<y1),
    plan.name+" obstructed in "+[x0,y0,x1,y1]);
}

function checkCars(site,bays,turn,scale){
  const n=site.footprint[0], occupied=new Set();
  for(let [x,y,heading] of bays){
    for(let i=0;i<turn;i++) [x,y]=[n-y,x];
    const car=motorcar("saloon",(heading+8*turn)%32,scale);
    const a=site.anchor[0]+Math.round(32*(x-y)*scale)-car.anchor[0];
    const b=site.anchor[1]+Math.round((16*(x+y-n)-.4)*scale)-car.anchor[1];
    for(let j=0;j<car.h;j++)for(let i=0;i<car.w;i++){
      if(car.rows[j][i]===T)continue;
      const key=(b+j)*site.w+a+i;
      assert.notEqual(site.rows[b+j]?.[a+i],"9",site.name+" P hidden by car");
      assert.ok(!occupied.has(key),site.name+" car silhouettes overlap");
      occupied.add(key);
    }
  }
  return occupied;
}

function checkForeground(site,front,occupied,t,scale){
  assert.deepEqual(front.anchor,site.anchor);
  assert.equal(front.w,site.w);
  assert.equal(front.h,site.h);
  let letters=0,restored=0,signInFront=0;
  for(let y=0;y<site.h;y++)for(let x=0;x<site.w;x++){
    const pixel=site.rows[y][x],cover=front.rows[y][x];
    if(pixel==="9")letters++;
    if(cover===T)continue;
    // The redraw should leave an empty court unaltered. With a full
    // house it should put the near meters back in front of the cars.
    assert.equal(cover,pixel,"foreground paints over other fittings");
    if(occupied.has(y*site.w+x))restored++;
    if(cover==="9")signInFront++;
  }
  assert.ok(letters>80*scale*scale,"illuminated PUBLIC and P");
  assert.equal(signInFront,t===0||t===3?letters:0);
  assert.ok(restored>0,"fittings behind a parked saloon");
}

for(const [kind,side,bays] of [["parking",3,publicBays],["publicParking",3,publicBays],["parkingSpot",1,homeBay]]){
  const base=art.civic(kind,side,0),plan=RECIPES.get(base);
  assert.equal(art.civic(kind,side,7),base);
  assert.ok(base.tags.includes("parking"),"ghost gate facing");
  assert.equal(base.name,`civic-${kind}-${side}x${side}`);
  assert.equal(plan.hub,8*side);
  assert.deepEqual(base.footprint,[side,side]);
  assert.equal(plan.stamps.length,0);
  // Full-length saloon, allowing a little clearance at the bumper.
  for(const [x,y] of bays){
    const dx=side===3 ? 4.9 : 2.3,dy=side===3 ? 2.3 : 4.9;
    clear(plan,16*x-dx,16*y-dy,16*x+dx,16*y+dy);
  }
  if(side===3){
    clear(plan,16.4,2,31.6,48);
    for(let row=0;row<=4;row++){
      for(const x of [6,13,35,42]){
        assert.ok("Sv3".includes(plan.boxes[0].faces.top(x,1.84+9.44*row)),"bay paint");
      }
    }
  }else clear(plan,4,3,12,16);

  const views=new Set();
  for(let t=0;t<4;t++){
    const sp=buildingView(base,t);
    const front=parkingFront(base,t);
    if(kind==="publicParking"){
      assert.ok(front);
      assert.equal(front,parkingFront(base,t+4));
      assert.notEqual(front,parkingFront(art.civic("parkingStrip",3),t));
      assert.notDeepEqual(sp.rows,buildingView(art.civic("parking",3),t).rows);
    }else assert.equal(front,null);
    assert.equal(buildingView(sp,4-t),base);
    assert.ok(art.shadow(sp,{painted:true}));
    views.add(sp.rows.join(""));
    for(const p of RECIPES.get(sp).boxes){
      assert.ok(p.a0>=0&&p.b0>=0&&p.a1<=16*side&&p.b1<=16*side&&p.c0>=0,sp.name+" bounds");
      assert.ok(p.a0<p.a1&&p.b0<p.b1&&p.c0<p.c1,sp.name+" positive dimensions");
    }
    for(const scale of [1,2,4]){
      const sheet=scale===1?sp:art.hires(sp,scale);
      assert.ok(ink(sheet.rows)>1000*side**2*scale**2);
      assert.ok(sheet.rows.some(r=>r.includes("9")),sp.name+" readable letter");
      const occupied=checkCars(sheet,bays,t,scale);
      if(front)checkForeground(sheet,scale===1?front:art.hires(front,scale),occupied,t,scale);
      const day=paintArchitecture(sp,scale,null,0);
      const night=paintArchitecture(sp,scale,duskTable(1,true),1);
      if(front){
        const overlay=paintArchitecture(front,scale,duskTable(1,true),1);
        assert.deepEqual(overlay.anchor,night.anchor);
        assert.equal(overlay.data.length,night.data.length);
      }
      assert.deepEqual(day.anchor,sheet.anchor);
      assert.deepEqual(night.anchor,sheet.anchor);
      assert.equal(day.data.length,night.data.length);
      assert.ok(day.data.some((v,i)=>v!==night.data[i]));
      let glow=0;
      for(let i=0;i<night.data.length;i+=4){
        if(night.data[i]>184 && night.data[i+1]>91 && night.data[i+2]<124)glow++;
      }
      assert.ok(glow>3*scale**2,"night lighting");
    }
  }
  assert.equal(views.size,4);
}
console.log("Parking art passed for both eight-bay lots and one home drive, four angles, three scales, day and night.");
