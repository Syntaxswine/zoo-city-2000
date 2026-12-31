// node tools/check-plaza-art.mjs
import assert from "node:assert/strict";
import { flowerSprite, fountainSprite } from "../js/art/plaza.js";
import { T,ink } from "../js/art/format.js";
import { duskTable } from "../js/art/dusk.js";
import { hasKey } from "../js/art/palette.js";

const night=duskTable(1,true);
function validate(sprite,s){
  assert.deepEqual(sprite.anchor,[15*s,19*s]);
  assert.deepEqual(sprite.footprint,[1,1]);
  assert.ok(sprite.tags.includes("street"));
  assert.equal(ink([sprite.rows[0],sprite.rows.at(-1)]),0);
  for(const row of sprite.rows)assert.ok(row[0]===T&&row.at(-1)===T);
  const sheet=sprite.rows.join("");
  const tint=Array.from(sheet,k=>night[k]??k).join("");
  assert.notEqual(sheet,tint);
  for(const k of new Set(tint))if(k!==T)assert.ok(hasKey(k));
  return [sheet,tint];
}

for(const scale of [1,2,4]){
  const area=scale*scale;
  const planters=new Set(),evening=new Set();
  for(const facing of ["se","sw","nw","ne"]){
    const tile=flowerSprite(facing,scale);
    assert.equal(tile,flowerSprite(facing,scale));
    const [day,dusk]=validate(tile,scale);
    assert.ok(ink(tile.rows)>215*area);
    assert.match(day,/[abcde]/,"foliage");
    assert.match(day,/[~)$#]/,"flowers");
    assert.match(day,/[jk]/,"enamel");
    assert.match(day,/[Vv\]]/,"brass");
    planters.add(day);
    evening.add(dusk);
  }
  assert.equal(planters.size,4);
  assert.equal(evening.size,4);

  const frames=[],dark=new Set();
  for(let phase=0;phase<12;phase++){
    const tile=fountainSprite(scale,phase);
    assert.equal(tile,fountainSprite(scale,phase+12));
    assert.equal(tile,fountainSprite(scale,phase-12));
    const [day,dusk]=validate(tile,scale);
    assert.ok(ink(tile.rows)>296*area);
    assert.match(day,/[JK|]/,"water");
    assert.match(day,/[Z=(]/,"spray");
    const [ox,oy]=tile.anchor;
    for(let j=0;j<tile.h;j++)for(let i=0;i<tile.w;i++){
      const x=(i-ox)/scale,y=(j-oy)/scale,k=tile.rows[j][i];
      if(k!==T){
        assert.ok(Math.abs(x)<11.55 && y>=-18.25 && y<=5.75,"fountain exceeds pavement");
      }
      // The broken jets are airy. The lower pool and its coping are solid.
      if((x/10.34)**2+((y+1.5)/4.82)**2<1)assert.notEqual(k,T,"hole in basin");
    }
    frames.push(day);
    dark.add(dusk);
  }
  assert.equal(new Set(frames).size,12);
  assert.equal(dark.size,12);
  for(let i=0;i<12;i++){
    const a=frames[i],b=frames[(i+1)%12];
    let changes=0;
    for(let k=0;k<a.length;k++)if(a[k]!==b[k])changes++;
    assert.ok(changes>19*area && changes<92*area,"water loop discontinuity");
  }
}
console.log("Plaza art passed. 12 flower views, 36 fountain frames, solid basin, day and dusk.");
