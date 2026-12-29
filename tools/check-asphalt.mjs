// node tools/check-asphalt.mjs
import assert from "node:assert/strict";
import { art } from "../js/art/index.js";
import { rasterize } from "../js/art/format.js";
import { duskTable } from "../js/art/dusk.js";
import { weatherRoad } from "../js/art/asphalt.js";

let surfaces=0, protectedInk=0;
const luma=(data,i)=>data[i]*.21+data[i+1]*.72+data[i+2]*.07;
function check(sprite,scale,dusk,variant) {
  const source=scale===1 ? sprite : art.hires(sprite,scale);
  const img=rasterize(source.rows,duskTable(dusk,true)), old=img.data.slice();
  assert.equal(weatherRoad(img,sprite,scale,dusk,variant),img);
  const {data,w,h}=img;
  let asphalt=0, stripe=0, street=0, paint=0, changed=0;
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const key=source.rows[y][x], i=(y*w+x)*4;
    assert.equal(data[i+3],old[i+3]);
    const same=data[i]===old[i] && data[i+1]===old[i+1] && data[i+2]===old[i+2];
    // Transparent margins, grass, sleepers, rails, bridge masonry,
    // storm drains, access covers and crossing aprons retain their ink.
    if (".mnopqrs4&^%:;_".includes(key)) {
      assert(same,sprite.name+" altered "+key);
      protectedInk++;
    }
    if ("2>".includes(key)) {
      asphalt+=luma(data,i);
      street++;
      if (!same) changed++;
    }
    if ("[]".includes(key)) { stripe+=luma(data,i); paint++; }
  }
  if (street) {
    assert(changed>street*.85,sprite.name);
    if (paint) assert(stripe/paint>asphalt/street+23,sprite.name+" lost stripe contrast");
  }
  surfaces++;
}
for (const scale of [1,2,4]) for (const dusk of [0,1]) {
  for (let mask=0;mask<16;mask++) {
    check(art.road(mask),scale,dusk,mask%4);
    check(art.road(mask,true),scale,dusk,(mask+1)%4);
    check(art.bridge(mask),scale,dusk,(mask+2)%4);
  }
  for (const busy of [false,true]) for (const axes of [[10,5],[5,10]]) {
    check(art.crossing(...axes,busy),scale,dusk,2);
  }
}
// Broken or unfinished track can also produce non-straight crossings.
for (let road=0;road<16;road++) for (let rail=0;rail<16;rail++) {
  for (const busy of [false,true]) check(art.crossing(road,rail,busy),1,.6,rail%4);
}
for (const sprite of [art.rail(5),art.railBridge(5),art.ground("grass",0)]) {
  const img=rasterize(sprite.rows), old=img.data.slice();
  weatherRoad(img,sprite,1,0);
  assert.deepEqual(img.data,old);
}
for (const road of [art.road(10),art.crossing(5,10),art.bridge(5)]) {
  const source=art.hires(road,4), tint=duskTable(1,true);
  const draw=v=>weatherRoad(rasterize(source.rows,tint),road,4,1,v).data;
  for (let i=0;i<4;i++) {
    assert.deepEqual(draw(i),draw(i));
    assert.notDeepEqual(draw(i),draw((i+1)%4));
  }
}
console.log("Asphalt checks passed on "+surfaces+" surfaces and "+protectedInk+" protected pixels.");
