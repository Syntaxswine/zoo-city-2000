// node tools/check-crossings-ui.mjs
import assert from "node:assert/strict";
import { installDom, stubApp, textOf } from "./dom-shim.mjs";
import { createWorld, TERRAIN, ROAD, ZONE } from "../js/sim/world.js";
import { apply } from "../js/sim/ops.js";
import { refreshLast } from "../js/sim/tick.js";
import { crossingInfo } from "../js/sim/crossings.js";
import { createInput } from "../js/input.js";
import { createUI } from "../js/ui.js";
import { TOOL_BY_ID } from "../js/tools.js";
import { toolTooltip } from "../js/palette.js";

const doc = installDom();
const w = createWorld({ w:64, h:64, seed:"Excursion" });
w.terrain.fill(TERRAIN.GRASS);
w.treeCover.fill(0);
w.road.fill(0);
w.rail.fill(0);
w.cash = 25000;
const at = (x,y) => y*w.w+x;
const text = id => textOf(doc.getElementById(id));
const app = stubApp(w, {
  doOp: op => apply(w,op),
  renderer: { pick: (x,y) => [x,y], pickWalker: () => null },
  walkers: { setCursor() {}, list: () => [] },
});
const listeners = {};
const canvas = {
  addEventListener(type, fn) { listeners[type] = fn; },
  focus() {}, setPointerCapture() {}, getBoundingClientRect: () => ({left:0,top:0}),
};
window.addEventListener = canvas.addEventListener;
app.input = createInput(canvas,app);
app.ui = createUI(app);
function pointer(type, x, y, shiftKey = false) {
  listeners["pointer"+type]({ button:0, clientX:x, clientY:y, shiftKey, preventDefault() {} });
}
function card(tile) {
  app.ui.updateHover({ tile, pinned:true });
  return text("card");
}
function tab(id) {
  doc.getElementById("tabs").children.find(b => b.dataset.tab === id).dispatch("click");
  return text("tabBody");
}

// A path skips the existing street and leaves its vehicle access intact.
assert.ok(app.doOp({kind:"road",tiles:[at(10,11)]}).ok);
assert.ok(app.doOp({kind:"tree",x0:8,y0:11,x1:8,y1:11}).ok);
listeners.keydown({key:"%",code:"Digit5",shiftKey:true,preventDefault() {}});
assert.equal(app.input.tool,"footpath");
assert.match(toolTooltip(w,TOOL_BY_ID.footpath),/§5\/tile/);
const cash = w.cash;
pointer("down",8,11);
pointer("move",12,13);
assert.deepEqual(app.input.hover().drag.tiles,[at(8,11),at(9,11),at(11,11),at(12,11),at(12,12),at(12,13)]);
assert.match(text("cost"),/6 tiles · §34 · 1 skipped · clears 1 tree/);
pointer("up",12,13);
assert.equal(cash-w.cash,34);
assert.equal(w.road[at(10,11)],ROAD.ROAD);
assert.equal(w.footpath[at(10,11)],0);
assert.match(card(at(9,11)),/Dirt footpath.*Pedestrians only/);

// Shift constrains the line. A path can then serve homes and shops, while
// an industrial employer and motor traffic need the road upgrade.
pointer("down",25,24);
pointer("move",30,26,true);
assert.equal(app.input.hover().drag.tiles.length,6);
pointer("up",30,26,true);
assert.equal(w.footpath[at(30,25)],0);
for (const [x, zone] of [[25,ZONE.R],[27,ZONE.C],[29,ZONE.I]]) {
  assert.ok(app.doOp({kind:"zone",zone,density:1,x0:x,y0:23,x1:x,y1:23}).ok);
  assert.match(card(at(x,23)),zone===ZONE.I ? /no road within/ : /footpath access: 1 tile/);
}
app.input.setTool("road");
pointer("down",29,24);
assert.match(text("cost"),/§5 · Paves 1 path tile/);
pointer("up",29,24);
assert.equal(w.footpath[at(29,24)],0);
assert.match(card(at(29,23)),/road access: 1 tile/);

// A path can provide an entrance to a platform without granting vehicle
// access to a service building. Refused drags must never charge the city.
assert.equal(app.doOp({kind:"fire",tx:24,ty:25}).ok,false);
assert.ok(app.doOp({kind:"rail",tiles:[at(26,25),at(26,26)]}).ok);
assert.ok(app.doOp({kind:"station",tx:26,ty:25}).ok);
assert.match(card(at(26,25)),/footpath access: 1 tile.*riders board from the footpath/);
const budget = w.cash;
app.input.setTool("footpath");
pointer("down",26,25);
pointer("move",26,26);
assert.equal(app.input.hover().drag.refused,true);
pointer("up",26,26);
assert.equal(w.cash,budget);
assert.equal(w.footpath[at(26,25)],0);

const buildLine = (kind,x,y,step) => assert.ok(app.doOp({
  kind,tiles:Array.from({length:13},(_,k)=>at(x,y)+k*step)
}).ok);
buildLine("road",34,42,1);
buildLine("road",37,36,w.w);
buildLine("rail",42,36,w.w);
for (const y of [36,48]) assert.ok(app.doOp({kind:"station",tx:42,ty:y}).ok);
w.safety.spots[at(35,42)] = 1;
for (const x of [35,37,42]) {
  const tile = at(x,42), info = crossingInfo(w,tile);
  const detail = card(tile);
  assert.ok(detail.includes(info.danger+" risk"));
  assert.ok(detail.includes(x===42 ? "Active rail" : x===37 ? "Marked crossing" : "Unmarked road"));
  if (x === 37) assert.match(detail,/green light is for pedestrians/);
  if (x === 35) assert.match(detail,/Elevated risk 1 accident here/);
}
assert.match(tab("rules"),/Footpaths.*Crossing safety/);
refreshLast(w);
Object.assign(w.safety,{road:7,rail:2,fatal:3,fled:4,market:1});
assert.match(tab("census"),/road accidents 7 rail accidents 2 hit-and-runs 4 fatalities 3 victims collected by meat markets 1/);
console.log("Footpath drags, paving, access, crossing inspectors and safety reports passed.");
