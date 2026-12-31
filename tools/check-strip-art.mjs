// node tools/check-strip-art.mjs
import assert from "node:assert/strict";
import { art } from "../js/art/index.js";
import { buildingView } from "../js/art/building-view.js";
import { motorcar } from "../js/art/motorcars.js";
import { parkingFront } from "../js/art/parking.js";
import { RECIPES } from "../js/art/solid.js";
import { T,ink } from "../js/art/format.js";
import { paintArchitecture } from "../js/art/paint.js";
import { duskTable } from "../js/art/dusk.js";

const base=art.civic("parkingStrip",3);
assert.equal(base.name,"civic-parkingStrip-3x1");
assert.equal(art.civic("parkingStrip",3,6),base);
assert.ok(base.tags.includes("parking"));
assert.deepEqual(RECIPES.get(base).stamps,[]);
assert.equal(parkingFront(art.civic("parking",3),2),null);
assert.equal(parkingFront(art.civic("parkingSpot",1),3),null);

const slots=Array.from({length:5},(_,i)=>16*(.34+.58*i));
function point(t,x,y){
  return [[x,y],[16-y,x],[48-x,16-y],[y,48-x]][t];
}

// Overlay the actual facing saloons, just as the live road layer does.
// No car should cover another car or obscure the illuminated P.
function composite(sheet,front,t,scale){
  const [w,h]=sheet.footprint,occupied=new Set();
  const car=motorcar("saloon",(24+t*8)%32,scale);
  for(const x of slots){
    const [u,v]=point(t,x,8);
    const a=u-w*8,b=v-h*8;
    const dx=sheet.anchor[0]+Math.round(2*(a-b)*scale)-car.anchor[0];
    const dy=sheet.anchor[1]+Math.round((a+b-.4)*scale)-car.anchor[1];
    for(let y=0;y<car.h;y++)for(let x=0;x<car.w;x++){
      if(car.rows[y][x]===T)continue;
      const i=x+dx,j=y+dy,p=j*sheet.w+i;
      assert.notEqual(sheet.rows[j]?.[i],"9","sign obstructed");
      assert.ok(!occupied.has(p),"overlapping saloons");
      occupied.add(p);
    }
  }
  // The near fittings repaint the existing ironwork. On an empty strip
  // they should reproduce the original indexed pixels exactly.
  let signs=0,restored=0;
  front.rows.forEach((row,y)=>{
    for(let x=0;x<row.length;x++){
      if(row[x]===T)continue;
      assert.equal(row[x],sheet.rows[y][x]);
      if(row[x]==="9")signs++;
      if(occupied.has(y*sheet.w+x))restored++;
    }
  });
  assert.equal(signs>0,t>=2);
  if(scale>1)assert.ok(restored>0,"near fittings must cover the car");
}

const pictures=new Set();
for(let t=0;t<4;t++){
  const view=buildingView(base,t),plan=RECIPES.get(view);
  const front=parkingFront(base,t);
  assert.equal(parkingFront(base,t+4),front);
  assert.deepEqual(front.footprint,view.footprint);
  const [w,h]=t&1 ? [1,3]:[3,1];
  assert.deepEqual(view.footprint,[w,h]);
  assert.deepEqual(plan.hub,[8*w,8*h]);
  assert.equal(buildingView(view,4-t),base);
  assert.ok(art.shadow(view,{painted:true}));
  pictures.add(view.rows.join(""));
  const [floor,...fittings]=plan.boxes;
  assert.equal(floor.a1,16*w);
  assert.equal(floor.b1,16*h);
  assert.equal(floor.c1,.4);
  for(const p of fittings){
    assert.ok(p.a0>=0&&p.b0>=0&&p.a1<=w*16&&p.b1<=h*16&&p.c0>=.4);
    assert.ok(p.a1>p.a0&&p.b1>p.b0&&p.c1>p.c0);
  }
  for(const x of slots){
    // Include the complete drive-in from the public road. The end of
    // the bumper reaches 4.86 plan units beyond each parked centre.
    const [x0,y0]=point(t,x-2.3,3.1),[x1,y1]=point(t,x+2.3,16);
    assert.ok(!fittings.some(p=>p.a1>Math.min(x0,x1)&&p.a0<Math.max(x0,x1)&&
      p.b1>Math.min(y0,y1)&&p.b0<Math.max(y0,y1)),view.name+" blocked bay");
    const [u,v]=point(t,x,2.44);
    assert.ok(fittings.some(p=>p.a0<u&&p.a1>u&&p.b0<v&&p.b1>v&&p.c1<2),"missing stop");
    for(const sign of [-1,1]){
      const [a,b]=point(t,x+sign*4.64,8);
      assert.ok("vS3".includes(floor.faces.top(a,b)),"missing bay line");
    }
  }
  for(const scale of [1,2,4]){
    const sheet=scale===1 ? view : art.hires(view,scale);
    assert.ok(ink(sheet.rows)>=3020*scale*scale);
    assert.ok(sheet.rows.some(r=>r.includes("9")));
    const near=scale===1?front:art.hires(front,scale);
    assert.deepEqual(near.anchor,sheet.anchor);
    assert.equal(near.w,sheet.w);
    assert.equal(near.h,sheet.h);
    composite(sheet,near,t,scale);
    const day=paintArchitecture(view,scale,null,0);
    const night=paintArchitecture(view,scale,duskTable(1,true),1);
    const overlay=paintArchitecture(front,scale,duskTable(1,true),1);
    assert.deepEqual(overlay.anchor,night.anchor);
    assert.equal(overlay.data.length,night.data.length);
    assert.deepEqual(day.anchor,sheet.anchor);
    assert.deepEqual(night.anchor,sheet.anchor);
    assert.equal(day.data.length,night.data.length);
    assert.ok(day.data.some((v,i)=>night.data[i]!==v));
    let glow=0;
    for(let i=0;i<night.data.length;i+=4)
      if(night.data[i]>184&&night.data[i+1]>91&&night.data[i+2]<124)glow++;
    assert.ok(glow>5*scale**2,"night lamps");
  }
}
assert.equal(pictures.size,4);
console.log("Metered strip passed. Five saloons, four orientations, three scales, daylight and dusk.");
