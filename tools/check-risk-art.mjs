// node tools/check-risk-art.mjs
import assert from "node:assert/strict";
import { appendRiskWake } from "../js/art/risky-driving.js";
import { HEADINGS, motorcar, carPaint } from "../js/art/motorcars.js";
import { ink, rasterize } from "../js/art/format.js";
import { duskTable } from "../js/art/dusk.js";
import { keyOf, paintScene } from "../js/iso/painter.js";

const seen=new Set(), nightTint=duskTable(1);
function draw(car, heading, age, night=false) {
  const items=[];
  appendRiskWake(items,car,heading,age,night);
  assert.equal(items.length,1);
  const [mark]=items;
  assert.ok(mark.sprite.tags.includes("risk-wake"));
  assert.equal(mark.tint,null,"the car's paint must not colour tyre marks");
  assert.equal(keyOf(mark),keyOf(car));
  for(const name of ["tx","ty","kind","liftY","ambientScale","keyAt","footprint","z"])
    assert.equal(mark[name],car[name],name);
  assert.ok(mark.alpha>0 && mark.alpha<=.55);
  return mark;
}

// Recover tyre locations in the vehicle's coordinate frame. All rubber
// pixels should lie behind the rear axle, within pixel rounding error.
function rubber(sprite,heading,scale) {
  const theta=heading*2*Math.PI/HEADINGS, c=Math.cos(theta),s=Math.sin(theta);
  const [cx,cy]=sprite.anchor;
  const axles=new Set();
  let dust=0;
  for(let j=0;j<sprite.h;j++)for(let i=0;i<sprite.w;i++){
    const key=sprite.rows[j][i];
    if(key===".")continue;
    if(key!=="+" && key!=="1"){
      dust++;
      assert.ok("(*RS&".includes(key));
      continue;
    }
    const h=(i-cx)/2, y=j-cy;
    const a=(y+h)/(2*scale),b=(y-h)/(2*scale);
    const u=a*c+b*s, v=b*c-a*s;
    assert.ok(u<=-2.53 && u>=-9.51,"rubber outside rear half of road");
    if(Math.abs(u+3.1)<.58 && Math.abs(Math.abs(v)-1.64)<.59)axles.add(Math.sign(v));
  }
  assert.equal(axles.size,2,"tyre marks must start on both rear tyres");
  assert.ok(dust>0);
}

for (const age of [-5,-.02,0,.7,4,Infinity,NaN,undefined]) {
  const items=[];
  appendRiskWake(items,{},0,age,false);
  assert.equal(items.length,0,"stale or stationary trail");
}
for(const scale of [1,2,4])for(let heading=0;heading<HEADINGS;heading++){
  const car=Object.freeze({sprite:motorcar("saloon",heading,scale),tx:1.31,ty:2.45,
    kind:"walker",liftY:4.5,ambientScale:scale,tint:carPaint(2,false)});
  const day=draw(car,heading,.26),night=draw(car,heading,.26,true);
  assert.equal(day.sprite,night.sprite);
  assert.ok(day.alpha>night.alpha);
  assert.equal(day.sprite,draw(car,heading+HEADINGS,.26).sprite);
  assert.equal(day.sprite,draw(car,heading-HEADINGS,.26).sprite);
  assert.ok(draw(car,heading,.02).alpha<day.alpha);
  assert.ok(draw(car,heading,.65).alpha<.03);
  const sheet=rasterize(night.sprite.rows,nightTint);
  assert.ok(sheet.data.some((v,i)=>i%4===3&&v>0));
  for(let frame=0;frame<8;frame++){
    const age=.7*(frame+.5)/8;
    const {sprite}=draw(car,heading,age);
    assert.equal(sprite,draw(car,heading,age+.005).sprite,"continuous time grew sprite cache");
    assert.ok(ink(sprite.rows)<74*scale*scale);
    rubber(sprite,heading,scale);
    seen.add(sprite);
  }
}
assert.equal(seen.size,HEADINGS*3*8);

// Cars over special layers have a custom sort key. Insertion order is
// the only tie-breaker, so the driver must always occlude their own wake.
const dock={tx:9.8,ty:7,ambientScale:2,liftY:3.6,kind:"walker",sprite:motorcar("van",7,2),
  z:771.58,footprint:[9,9],keyAt:[4,4]};
const pair=[draw(dock,7,.31),dock], ordered=[];
paintScene(pair,sprite=>ordered.push(sprite));
assert.deepEqual(ordered,[pair[0].sprite,dock.sprite]);
console.log("Risk wake passed. All headings, 1/2/4×, dusk, timing, axle alignment, painter order and bounded cache.");
