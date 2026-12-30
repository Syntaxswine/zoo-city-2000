// node tools/check-pursuit-impact-art.mjs
import assert from "node:assert/strict";
import { appendImpact } from "../js/art/pursuit-impact.js";
import { HEADINGS } from "../js/art/motorcars.js";
import { ink,rasterize } from "../js/art/format.js";
import { duskTable } from "../js/art/dusk.js";
import { keyOf } from "../js/iso/painter.js";

const seen=new Set(),dusk=duskTable(1);
const tx=16.9,ty=3.1,lift=8;
const carKey=keyOf({tx,ty,kind:"walker"});
const at=(items,tag)=>items.find(p=>p.sprite.tags.includes(tag));
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+" differs from "+y);
const coords=(p,h)=>{
  const a=(p.tx-tx)*16,b=(p.ty-ty)*16,angle=h*2*Math.PI/HEADINGS;
  return [a*Math.cos(angle)+b*Math.sin(angle),b*Math.cos(angle)-a*Math.sin(angle)];
};

for(const scale of [1,2,4])for(let approach=0;approach<HEADINGS;approach++){
  const angle=(approach+6)%HEADINGS;
  const scene=(t,hit=true,still=false,night=false,heading=angle)=>{
    const items=[];
    appendImpact(items,tx,ty,heading,scale,t,night,still,hit,lift,approach);
    assert.ok(items.length<=13);
    for(const p of items){
      assert.equal(p.kind,"walker");
      assert.equal(p.ambientScale,scale);
      assert.ok(p.liftY>=lift&&p.alpha>0&&p.alpha<=1);
      assert.ok(Number.isFinite(keyOf(p)));
      const s=p.sprite;
      assert.ok(s.tags.includes("effect")&&s.tags.includes("pursuit-impact"));
      if(!seen.has(s)){
        seen.add(s);
        assert.ok(s.w<=72*scale+1&&s.h<=36*scale+1);
        assert.ok(ink(s.rows)>0,s.name+" empty");
        assert.ok(rasterize(s.rows,dusk).data.some((n,i)=>i%4===3&&n>0));
      }
    }
    return items;
  };
  for(const t of [-2,-.51,3,3.9,NaN])assert.equal(scene(t).length,0);
  const slide=scene(-.19),bang=scene(.07),after=scene(1.39);
  const skid=at(slide,"skid"),strike=at(bang,"strike");
  assert.ok(skid&&!at(slide,"strike"));
  assert.ok(keyOf(skid)<carKey && keyOf(strike)>carKey);
  assert.equal(skid.sprite,at(bang,"skid").sprite);
  const [x,y]=coords(strike,approach);
  close(x,4.84); close(y,0);
  assert.equal(strike.sprite,at(scene(.07,true,false,true),"strike").sprite);
  assert.ok(at(scene(.07,true,false,true),"halo").alpha>at(bang,"halo").alpha);
  assert.ok(!at(after,"strike")&&at(after,"steam"));
  const hubcap=at(after,"hubcap"),contact=at(after,"contact");
  assert.ok(hubcap && contact && keyOf(hubcap)>keyOf(contact));
  close(hubcap.tx,contact.tx); close(hubcap.ty,contact.ty);
  assert.ok(at(scene(.31),"hubcap").liftY>hubcap.liftY);
  const lamp=at(after,"headlight");
  if(lamp){
    const [u,v]=coords(lamp,angle);
    close(u,4.47); close(v,1.52); close(lamp.liftY,lift+4.95);
  }
  for(const hit of [false,true]){
    const fixed=scene(.08,hit,true);
    assert.deepEqual(fixed,scene(2.81,hit,true));
    assert.ok(!at(fixed,"strike"));
    for(let frame=-9;frame<60;frame++){
      const items=scene(frame*.05,hit);
      if(!hit)assert.ok(items.every(p=>["brake","skid","dust"].some(k=>p.sprite.tags.includes(k))));
      if(frame>=13)assert.ok(!at(items,"strike"));
    }
  }
  assert.ok(at(scene(.2,false),"dust"));
}
assert.ok(seen.size<=3*(HEADINGS+11+6+7+9+4),"cache varies with continuous time or position");
console.log("Pursuit impact art passed. All headings, three scales, dusk, spin, sparks, steam, hubcap depth and reduced motion.");
