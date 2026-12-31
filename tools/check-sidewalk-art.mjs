// node tools/check-sidewalk-art.mjs
import assert from "node:assert/strict";
import { sidewalkSprite } from "../js/art/sidewalk.js";
import { RECIPES } from "../js/art/solid.js";
import { hires } from "../js/art/hires.js";
import { diamond } from "../js/art/terrain.js";
import { T,ink } from "../js/art/format.js";
import { colourOf } from "../js/art/palette.js";
import { duskTable } from "../js/art/dusk.js";

const edges=[
  [1,(t,d)=>[t,d]],[2,(t,d)=>[16-d,t]],
  [4,(t,d)=>[t,16-d]],[8,(t,d)=>[d,t]]
];
const trim=key=>"_jk]".includes(key);
const detail=(base,s)=>s===1?base:hires(base,s);
const recipe=tile=>RECIPES.get(tile).diamond;
const names=new Set();
for(let join=0;join<16;join++)for(let open=0;open<16;open++){
  if(join&open)continue;
  const varied=new Set();
  for(let v=0;v<4;v++){
    const tile=sidewalkSprite(join,open,v);
    assert.equal(sidewalkSprite(join|16,open|join,v+252),tile);
    assert.ok(tile.tags.includes("ground"));
    assert.deepEqual(tile.footprint,[1,1]);
    names.add(tile.name);
    varied.add(tile.rows.join(""));
  }
  assert.equal(varied.size,4);
  const tile=sidewalkSprite(join,open);
  const key=recipe(tile);
  for(const s of [1,2,4]){
    const sheet=detail(tile,s);
    assert.deepEqual(sheet.anchor,[32*s,16*s]);
    assert.deepEqual([sheet.w,sheet.h],[64*s,32*s]);
    assert.equal(ink(sheet.rows),1024*s*s);
    // A join removes every trace of its border. An entrance admits
    // walkers in the middle, preserving both flanks of the inlay.
    for(const [bit,p] of edges){
      for(const t of [2.75,3.5,5.5,8,10.5,12.5,13.25]){
        const bare=!!(join&bit) || !!(open&bit)&&Math.abs(t-8)<3.5;
        const sample=d=>key(...p(t,d),31,14,s);
        assert.equal(trim(sample(1.25)),!bare,"inlay at "+[join,open,bit,t]);
        if(!bare)assert.equal(sample(.875),"]");
        else for(const d of [.125,.625,.875,1.375,1.75])
          assert.equal(sample(d),recipe(sidewalkSprite(15,0))(...p(t,d),31,14,s));
      }
    }
    assert.equal(trim(key(8,8,0,0,s)),false);
  }
}
assert.equal(names.size,81*4);

// A linked four-by-four square should look like one site. Check the
// entire raster for double coverage, holes and accidental internal trim.
for(const s of [1,2,4]){
  const w=256*s,h=128*s,counts=new Uint8Array(w*h);
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){
    const joins=(j?1:0)|(i<3?2:0)|(j<3?4:0)|(i?8:0);
    const tile=detail(sidewalkSprite(joins,0,(i+3*j)%4),s);
    for(let y=0;y<tile.h;y++)for(let x=0;x<tile.w;x++){
      const key=tile.rows[y][x];
      if(key===T)continue;
      const u=(3+i-j)*32*s+x,v=(i+j)*16*s+y;
      counts[u+w*v]++;
      if(trim(key)){
        const a=(v+.5+(u+.5-w/2)*.5)/(2*s);
        const b=(v+.5-(u+.5-w/2)*.5)/(2*s);
        assert.ok(Math.min(a,b,64-a,64-b)<2.53,"border across joined flags");
      }
    }
  }
  for(let v=0;v<h;v++){
    const half=2*Math.min(v,h-v-1)+1;
    for(let u=0;u<w;u++)assert.equal(counts[u+w*v],+(u>=w/2-half&&u<w/2+half));
  }
  // The same world-space prescription supplies both detail levels.
  const tile=sidewalkSprite(1,2,3);
  assert.deepEqual(detail(tile,s).rows,diamond(recipe(tile),s));
}

// In darkness the bezel should remain visible without glowing.
for(const tint of [null,duskTable(1,true)]){
  const luma=key=>{
    const [r,g,b]=colourOf(tint?.[key]??key);
    return .2126*r+.7152*g+.0722*b;
  };
  assert.ok(luma("V")>luma("k")+36 && luma("]")>luma("j")+36);
}
console.log("Sidewalk art passed. 81 edge combinations, four stone sets, three scales and seamless station aprons.");
