// node tools/check-surface-art.mjs
import assert from "node:assert/strict";
import { art } from "../js/art/index.js";
import { allTerrain,diamond,GRASS,treeConcrete } from "../js/art/terrain.js";
import { RECIPES } from "../js/art/solid.js";
import { ink,T } from "../js/art/format.js";
import { colourOf } from "../js/art/palette.js";
import { duskTable } from "../js/art/dusk.js";

const atlas=new Map(allTerrain().map(({name,sprite})=>[name,sprite]));
const night=duskTable(1,true);
const light=key=>{
  const [r,g,b]=colourOf(key);
  return .2126*r+.7152*g+.0722*b;
};
for(let v=0;v<3;v++)assert.equal(art.ground("grass",v),GRASS[v]);

// Four by four swatches must exactly cover a larger diamond. This
// catches edge slivers that a count of each tile's pixels can miss.
function patch(kind,s){
  const w=256*s,h=128*s;
  const owner=new Uint8Array(w*h);
  const rows=new Set(),levels=[];
  let day=0,dusk=0;
  for(let v=0;v<16;v++){
    const base=art.ground(kind,v),sprite=s===1?base:art.hires(base,s);
    assert.equal(base,art.ground(kind,v+240));
    assert.equal(atlas.get(kind+"-"+v),base);
    assert.ok(sprite.tags.includes("ground")&&sprite.tags.includes(kind));
    assert.deepEqual(sprite.footprint,[1,1]);
    assert.deepEqual(sprite.anchor,[32*s,16*s]);
    assert.equal(sprite.w,64*s);
    assert.equal(sprite.h,32*s);
    assert.equal(ink(sprite.rows),1024*s*s);
    // Re-sampling the same recipe may never depend on request order.
    const sample=RECIPES.get(base).diamond;
    assert.deepEqual(diamond(sample,s),sprite.rows);
    rows.add(sprite.rows.join(""));
    const a=v%4,b=v>>2,ox=(3+a-b)*32*s,oy=(a+b)*16*s;
    let luma=0;
    for(let y=0;y<sprite.h;y++)for(let x=0;x<sprite.w;x++){
      const key=sprite.rows[y][x];
      if(key===T)continue;
      owner[ox+x+(oy+y)*w]++;
      luma+=light(key);
      dusk+=light(night[key]);
    }
    levels.push(luma/(1024*s*s));
    day+=luma;
    if(kind==="concrete"){
      // The outer seam and the cut midway along each tile must meet
      // all the way across a large continuous pour.
      for(const a of [.125,8.125,15.875])for(const b of [2,5,9,11,14]){
        assert.ok("QR&*".includes(sample(a,b,11,23,s)));
        assert.ok("QR&*".includes(sample(b,a,11,23,s)));
      }
    }
  }
  assert.equal(rows.size,16);
  for(let y=0;y<h;y++){
    const half=2*Math.min(y,h-y-1)+1;
    for(let x=0;x<w;x++){
      const want=x>=w*.5-half && x<w*.5+half;
      assert.equal(owner[x+y*w],Number(want),"gap or overlap in "+kind+" at "+s+"x");
    }
  }
  assert.ok(Math.max(...levels)-Math.min(...levels)<5,"visible brightness jumps between variants");
  assert.ok(day>dusk);
  return [day,dusk].map(v=>v/(16384*s*s));
}

// A tree well replaces only the middle of a poured tile. On a zoom
// change its rim should stay put and no seam may cross the exposed soil.
function treeWells(s){
  const detail=base=>s===1?base:art.hires(base,s);
  const area=s*s,variants=new Set();
  for(let v=0;v<16;v++){
    const base=treeConcrete(v),tile=detail(base),ordinary=detail(art.ground("concrete",v));
    assert.equal(base,treeConcrete(v+16));
    assert.deepEqual(tile.anchor,ordinary.anchor);
    assert.deepEqual(tile.footprint,[1,1]);
    assert.deepEqual(tile.rows,diamond(RECIPES.get(base).diamond,s));
    variants.add(tile.rows.join(""));
    let soil=0,stones=0,rim=0,day=0,dusk=0;
    for(let y=0;y<tile.h;y++)for(let x=0;x<tile.w;x++){
      const key=tile.rows[y][x],plain=ordinary.rows[y][x];
      const dx=(x+.5)/s-32,dy=(y+.5)/s-16;
      const radius2=(dx*dx+4*dy*dy)/8;
      if(radius2>=3.85**2){
        assert.equal(key,plain,"outside of cut must match poured tile");
        continue;
      }
      assert.notEqual(key,T);
      // Exclude the inner face visible at the far edge of the pour.
      if(radius2<3**2){
        assert.ok("qrstuSN".includes(key),"expansion seam inside soil");
        if("SNu".includes(key))stones++;
      }
      if(radius2>3.5**2&&key!==plain)rim++;
      if("qrstu".includes(key)){
        soil++;
        day+=light(plain)-light(key);
        dusk+=light(night[plain])-light(night[key]);
      }
    }
    assert.ok(soil>125*area&&soil<145*area,"small circle at ground centre");
    assert.ok(stones>2*area&&rim>10*area,"visible gravel and cut rim");
    assert.ok(day>55*soil&&dusk>18*soil,"soil distinct in both lighting conditions");
  }
  assert.equal(variants.size,16);
}

let overview;
for(const s of [1,2,4]){
  treeWells(s);
  const dirt=patch("dirt",s),concrete=patch("concrete",s);
  assert.ok(concrete[0]>dirt[0]+35 && concrete[1]>dirt[1]+15);
  const current=dirt.concat(concrete);
  overview??=current;
  assert.ok(current.every((l,i)=>Math.abs(l-overview[i])<5),"brightness jump on zoom");
}
console.log("Packed earth, concrete and tree wells passed. 48 textures, three scales, daylight and dusk, fully covered swatches.");
