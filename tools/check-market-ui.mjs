// node tools/check-market-ui.mjs
import assert from "node:assert/strict";
import { installDom, stubApp, textOf } from "./dom-shim.mjs";
import { createWorld, TERRAIN, CIVIC, civicTiles } from "../js/sim/world.js";
import { apply } from "../js/sim/ops.js";
import { refreshLast } from "../js/sim/tick.js";
import { createInput } from "../js/input.js";
import { createUI } from "../js/ui.js";
import { createPalette } from "../js/palette.js";
import { art } from "../js/art/index.js";
import { TOOL_BY_KEY } from "../js/tools.js";
import { remoteIcon } from "../js/remote-icons.js";

const doc = installDom(["palette"]);
const w = createWorld({ w:64, h:64, seed:"Butcher" });
w.terrain.fill(TERRAIN.GRASS);
w.road.fill(0);
w.rail.fill(0);
w.cash = 15000;
const at = (x,y) => y*w.w+x;
const small = at(14,17), grand = at(20,11);
const text = id => textOf(doc.querySelector("#"+id));
const app = stubApp(w, {
  doOp: op => apply(w,op),
  renderer: { pick:(x,y)=>[x,y], pickWalker:()=>null },
  walkers: { setCursor(){}, list:()=>[] },
  art,
});
const listeners = {};
const canvas = {
  addEventListener(type, fn) { listeners[type] = fn; },
  focus() {}, setPointerCapture() {}, getBoundingClientRect: () => ({left:0,top:0}),
};
window.addEventListener = canvas.addEventListener;
app.input = createInput(canvas,app);
app.ui = createUI(app);
app.palette = createPalette(app);
const button = app.palette.buttons.get("largeMarket");
const density = doc.querySelector("#density");
const key = key => listeners.keydown({key,code:key==="&"?"Digit7":key,shiftKey:key==="&",preventDefault(){}});
const point = (type,x,y) => listeners["pointer"+type]({button:0,clientX:x,clientY:y,preventDefault(){}});
function card(tile) {
  app.ui.updateHover({tile,pinned:true});
  return text("card");
}

assert.equal(TOOL_BY_KEY["&"].id,"largeMarket");
assert.match(text("help"),/& Grand meat market/);
assert.notEqual(remoteIcon("largeMarket"),remoteIcon("market"));
const land=button.parentNode.children;
assert.equal(land[land.indexOf(button)-1],app.palette.buttons.get("market"));
assert.match(button.title,/9×9/);
assert.match(textOf(button),/§600 · 9×9 · Heavy/);
const shopButton = app.palette.buttons.get("market");
assert.match(textOf(shopButton),/§12 · 3×3 · Light/);
w.flags.campaign={chapter:3};
app.palette.refresh();
assert.match(button.title,/Chapter 5/);
assert.equal(button.getAttribute("aria-disabled"),"true");
button.dispatch("click");
key("&");
assert.notEqual(app.input.tool,"largeMarket");
key("4");
key("H");
assert.equal(app.input.tool,"market");
assert.equal(app.input.density,1);
assert.equal(app.input.previewTool("market",3).refused,true);
delete w.flags.campaign;
app.palette.refresh();
assert.equal(button.getAttribute("aria-disabled"),"false");
assert.ok(app.doOp({kind:"road",tiles:Array.from({length:18},(_,x)=>at(x+12,20))}).ok);

app.input.setTool("R",3);
shopButton.dispatch("click");
assert.match(text("density"),/Light market/);
assert.equal(app.input.density,1);
point("move",20,11);
assert.equal(app.input.hover().ghost.w,3);
key("H");
assert.equal(app.input.tool,"largeMarket");
assert.equal(app.input.density,3);
assert.equal(app.input.hover().ghost.w,9);
assert.equal(button.getAttribute("aria-pressed"),"true");
assert.match(text("cost"),/9×9 · §600 · Heavy/);
assert.ok(!density.disabled);
assert.match(text("density"),/Heavy market/);
density.dispatch("click");
assert.equal(app.input.tool,"market");
assert.equal(app.input.hover().ghost.w,3);
assert.equal(shopButton.getAttribute("aria-pressed"),"true");
listeners.keydown({key:"7",code:"Digit7",shiftKey:true,preventDefault(){}});
assert.equal(app.input.tool,"largeMarket");
key("4");
key("&");
assert.equal(app.input.tool,"largeMarket");
key("H");
assert.equal(app.input.density,1);
assert.equal(app.input.tool,"market");
button.dispatch("click");
assert.equal(app.input.tool,"largeMarket");
point("move",59,58);
assert.equal(app.input.hover().ghost.ok,false);
assert.match(text("cost"),/fit on the map/);
point("move",20,11);
const ghost=app.input.hover().ghost;
assert.deepEqual([ghost.w,ghost.h,ghost.ok,ghost.sprite.name],[9,9,true,"largeMarket-4"]);
assert.match(text("cost"),/9×9 · §600 · Heavy/);
const cash=w.cash;
point("down",20,11);
assert.equal(cash-w.cash,600);
assert.equal(w.civic[grand],CIVIC.MARKET);
assert.equal(w.maxTier[grand],3);
assert.equal(w.tier[grand],4);
key("4");
assert.ok(!density.disabled);
assert.match(text("density"),/Light market/);
point("move",14,17);
assert.match(text("cost"),/3×3 · §12 · Light/);
assert.equal(app.input.hover().ghost.sprite.name,"market-4");
point("down",14,17);
assert.equal(w.maxTier[small],1);
refreshLast(w);
assert.match(card(small),/Meat market · 3×3.*Light · Bare site/);
for (const tile of civicTiles(w,grand)) {
  assert.match(card(tile),/Grand meat market · 9×9.*Heavy · Stage 4\/6.*Fresh cuts 0 \/ 160 Empty Animal pen 0 \/ 8 Empty/);
}

// Populate the two inventories separately. Animals held on another site or
// no longer alive must not change the count when a player inspects a corner.
w.tier[small]=3;
w.meat[small]=40;
w.meat[grand]=47;
const animal=(id,heldAt,dead=false)=>({id,heldAt,pen:true,dead,held:40,penSince:0,born:-12,name:"Pig",surname:String(id)});
w.citizens.push(animal(1,small),animal(2,grand),animal(3,grand,true),animal(4,at(28,19)));
const shop=card(at(16,19));
assert.match(shop,/Light · Stage 3\/4.*Fresh cuts 40 \/ 40 Full Animal pen 1 \/ 2 In pen/);
assert.doesNotMatch(shop,/stalls?|full square|Pig 2/);
assert.match(card(at(28,19)),/Fresh cuts 47 \/ 160 On hand Animal pen 2 \/ 8 In pen.*Pig 4/);
w.meat[grand]=0;
w.citizens[3].held=14;
w.citizens[2].held=1;
w.tick++; // monthly stock updates refresh an already pinned tile
assert.match(card(at(28,19)),/Next cuts from the pen expected Mar 2001/);
assert.doesNotMatch(card(small),/Next cuts/);
w.tier[grand]=6;
w.meat[grand]=160;
for (let id=5; id<35; id++) w.citizens.push(animal(id,grand));
assert.match(card(grand),/Fresh cuts 160 \/ 160 Full Animal pen 32 \/ 32 Full/);
doc.getElementById("tabs").children.find(b=>b.dataset.tab==="rules").dispatch("click");
assert.match(text("tabBody"),/Grand meat market.*§600.*160 fresh cuts/);
console.log("Market UI passed. Both tools, shortcuts, unlocks, costs, previews, real placements, stages and inventories.");
