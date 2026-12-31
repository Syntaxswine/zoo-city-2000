import assert from "node:assert/strict";
import { createWorld, TERRAIN, ZONE, civicAnchorOf } from "../js/sim/world.js";
import { apply } from "../js/sim/ops.js";
import { hallCapacity, penCapacity } from "../js/sim/meat.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { rebuildDerived, stateHash, save, load } from "../js/sim/save.js";
import { createWalkers } from "../js/walkers.js";
import { art } from "../js/art/index.js";
import { appendMarkets, counterLevel } from "../js/market-display.js";
import { keyOf } from "../js/iso/painter.js";
import { viewTile } from "../js/iso/rotation.js";
import { buildingView } from "../js/art/building-view.js";
import { createRenderer } from "../js/render.js";
import { installCanvas, createCanvas } from "./headless-canvas.mjs";

installCanvas();
const w = createWorld({seed:"Slaughterhouse Lane",w:64,h:64});
w.terrain.fill(TERRAIN.GRASS);
w.road.fill(0);
w.rail.fill(0);
w.cash=10000;
const at=(x,y)=>x+y*w.w;
assert.ok(apply(w,{kind:"road",tiles:Array.from({length:42},(_,x)=>at(x,19))}).ok);
const sites=[];
for (const [kind,x,y,side] of [["market",5,16,3],["largeMarket",12,10,9]]) {
  const site=at(x,y), far=at(x+side-1,y+side-1);
  assert.ok(apply(w,{kind,tx:x,ty:y}).ok);
  w.tier[site]=side===3 ? 4 : 6;
  const max=hallCapacity(w,site), total=penCapacity(w,site);
  for (const [units,level] of [[0,0],[1,1],[max/4,1],[max/4+1,2],[max/2+1,3],[max,4]]) {
    w.meat[site]=units;
    assert.equal(counterLevel(w,site),level);
  }
  for (let j=0;j<total;j++) {
    const house=at(2+w.citizens.length,20);
    w.zone[house]=ZONE.R;
    w.tier[house]=1;
    const hh=createHousehold(w,j%2?"pig":"cow",1);
    placeHousehold(w,hh,house);
    const c=w.byId.get(hh.members[0]);
    Object.assign(c,{born:-84,held:132,heldAt:j%2?site:far,pen:true,penSince:0});
  }
  sites.push({x,y,side,site,far,total});
}
rebuildDerived(w);
const before=stateHash(w), walks=createWalkers(w);
walks.notify();
walks.update(.2,null,0);
assert.equal(walks.pens().length,34);
const canvas=createCanvas(640,400);
const r=createRenderer(canvas,w,art);
const points=roster=>roster.pens().map(({citizen,tx,ty})=>[citizen,tx,ty]);
const afterLoad=createWalkers(load(save(w)));
afterLoad.notify();
assert.deepEqual(points(afterLoad),points(walks),"occupants keep their own places after a save");

for (const {x,y,side,site,total} of sites) {
  const people=walks.list().filter(w=>w.heldAt0===site);
  assert.equal(people.length,total);
  assert.equal(new Set(people.map(w=>[w.tx,w.ty].join(","))).size,total);
  for (const p of people) {
    assert.equal(p.kind,"penned");
    assert.equal(civicAnchorOf(w,at(Math.floor(p.tx),Math.floor(p.ty))),site);
  }
  const corner={x0:x+side-1,x1:x+side,y0:y+side-1,y1:y+side};
  for (const turns of [0,1,2,3]) {
    const mask = level => art.shadow(buildingView(art.market(side,w.tier[site],level),turns),{painted:true});
    assert.equal(mask(4),mask(0),"stock changes reuse the canopy shadow");
    const items=[];
    appendMarkets(items,w,art,sites.map(h=>h.site),corner,turns,walks.list(),walker=>({walker,kind:"walker"}));
    assert.equal(items.length,total+2,"the lot remains visible when its anchor is off screen");
    for (const body of items.slice(1,-1)) {
      assert.ok(keyOf(items[0])<keyOf(body)&&keyOf(body)<keyOf(items.at(-1)));
      assert.equal(body.walker.heldAt0,site);
    }
    const [a,b]=viewTile(w,x+(side-1)/2,y+(side-1)/2,turns);
    const camera={x:(a-b)*32,y:(a+b+1)*16,zoom:1,turns};
    r.draw(camera,null,walks,"off",0);
    const pixels=canvas._data.slice();
    const p=people[0];
    const [px,py]=r.tileToScreen(p.tx-.5,p.ty-.5);
    assert.equal(r.pickWalker(px,py-1,walks.list())?.citizen,p.citizen);
    r.draw(camera,null,{list:()=>[]},"off",0);
    const diff=canvas._data.reduce((n,c,i)=>n+(c!==pixels[i]),0);
    assert.ok(diff>total*20,"a stocked pen paints the residents in every view");
  }
}
assert.equal(stateHash(w),before,"views and picking never change the simulation");
const far=sites[1].far, x=far%w.w, y=Math.floor(far/w.w);
assert.ok(apply(w,{kind:"bulldoze",x0:x,y0:y,x1:x,y1:y}).ok);
walks.notify();
assert.equal(walks.pens().length,2,"bulldozing while paused removes the right group of figures");
console.log("Market display: live counters, 34 distinct occupants, culling, depth, picking, four views and release passed.");
