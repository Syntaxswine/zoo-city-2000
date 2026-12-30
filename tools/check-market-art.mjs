// node tools/check-market-art.mjs
import assert from "node:assert/strict";
import { art } from "../js/art/index.js";
import { marketSprite, marketForeground, marketPenSlots, allMarket } from "../js/art/market.js";
import { buildingView } from "../js/art/building-view.js";
import { RECIPES } from "../js/art/solid.js";
import { paintArchitecture } from "../js/art/paint.js";
import { duskTable } from "../js/art/dusk.js";

function checkSlots(side) {
  const count=side===3 ? 8:32, slots=marketPenSlots(side);
  assert.equal(slots.length,count);
  const boxes=RECIPES.get(marketSprite(side,6,4)).boxes;
  const beds=boxes.filter(p=>p.c1===.8 && p.c0===.6);
  assert.equal(beds.length,count/8);
  for (const b of beds) {
    assert.equal(slots.filter(([a,c])=>a>b.a0 && a<b.a1 && c>b.b0 && c<b.b1).length,8);
  }
  for (let i=0;i<slots.length;i++) {
    const [x,y]=slots[i];
    for (const [a,b] of slots.slice(i+1)) assert.ok(Math.hypot(a-x,b-y)>4.5);
    assert.ok(!boxes.some(p=>p.c1>.81 && x>=p.a0 && x<=p.a1 && y>=p.b0 && y<=p.b1),
      "A resident overlaps a solid at "+x+","+y);
  }
}

function checkStage(kind,side,stage) {
  const card=art.civic(kind,side,stage);
  assert.equal(card.name,kind+"-"+stage);
  assert.deepEqual(card.footprint,[side,side]);
  const base=marketSprite(side,stage,0);
  const fixed=RECIPES.get(base).boxes;
  assert.ok(fixed.some(b=>b.c1>20),"missing building at "+card.name);
  let count=0;
  for(let level=0;level<=4;level++) {
    const sprite=marketSprite(side,stage,level);
    assert.equal(sprite,marketSprite(side,stage,level));
    const boxes=RECIPES.get(sprite).boxes;
    assert.ok(boxes.length>count,"each fill adds cuts at "+card.name);
    count=boxes.length;
    // The cold store, pens, empty hooks and clean counters stay put.
    assert.ok(fixed.every((p,i)=>p===boxes[i]),card.name);
    for(const p of boxes) {
      assert.ok(p.a0>=0 && p.b0>=0 && p.c0>=0 && p.a1<=side*16 && p.b1<=side*16,card.name);
    }
  }
}

function checkFill(side) {
  const empty=marketSprite(side,6,0);
  let previous=-1;
  for(let level=0;level<=4;level++) {
    const sprite=marketSprite(side,6,level);
    const red=sprite.rows.join("").split("~").length-1;
    assert.ok(red>previous,"cuts should appear on the block and hooks");
    previous=red;
    assert.deepEqual(sprite.anchor,empty.anchor);
    const cuts=RECIPES.get(sprite).boxes.slice(RECIPES.get(empty).boxes.length);
    assert.equal(cuts.some(b=>b.c0>8),level>0,"hanging cuts");
    assert.equal(cuts.some(b=>b.c0<8),level>0,"counter display");
  }
}

// Re-drawing the bars with no residents present should change no pixels.
// In particular a section of doorway or roof beside a pen cannot overpaint
// its neighbours simply because the view has turned towards its rear.
function checkLayers(side,t,scale) {
  const surface=buildingView(marketSprite(side,6,4),t);
  const bars=marketForeground(side,6,4,t);
  assert.equal(bars,marketForeground(side,6,0,t));
  assert.deepEqual(surface.footprint,bars.footprint);
  const detail=s=>scale===1 ? s:art.hires(s,scale);
  const front=detail(bars),back=detail(surface);
  const dx=back.anchor[0]-front.anchor[0],dy=back.anchor[1]-front.anchor[1];
  let visible=0;
  for(let y=0;y<front.h;y++) for(let x=0;x<front.w;x++) {
    const key=front.rows[y][x];
    if (key===".") continue;
    visible++;
    assert.equal(key,back.rows[y+dy]?.[x+dx],front.name+" rail slipped at "+x+","+y);
  }
  assert.ok(visible>100*scale*scale,front.name+" missing bars");
}

assert.equal(allMarket().length,14);
for(const [kind,side] of [["market",3],["largeMarket",9]]) {
  checkSlots(side);
  const views=new Set();
  for(let stage=0;stage<7;stage++) {
    checkStage(kind,side,stage);
    views.add(art.civic(kind,side,stage).rows.join(""));
  }
  assert.equal(views.size,7);
  checkFill(side);
  for(let t=0;t<4;t++) for(const scale of [1,2,4]) checkLayers(side,t,scale);
  const sample=buildingView(marketSprite(side,4,2),1);
  const images=[0,1].map(hour=>paintArchitecture(sample,1,duskTable(hour,true),hour));
  assert.deepEqual(images[0].anchor,images[1].anchor);
  assert.ok(images[0].data.some((v,i)=>v!==images[1].data[i]));
}
console.log("Market art passed. Two sizes, 14 stages, five stock levels, 40 resident slots and four camera views at three scales.");
