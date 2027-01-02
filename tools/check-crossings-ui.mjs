// node tools/check-crossings-ui.mjs
import assert from "node:assert/strict";
import { installDom, stubApp, textOf } from "./dom-shim.mjs";
import { createWorld, TERRAIN, ROAD, ZONE } from "../js/sim/world.js";
import { apply, undo } from "../js/sim/ops.js";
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
function pointer(type, x, y, shiftKey = false, extra = {}) {
  listeners["pointer"+type]({ button:0, clientX:x, clientY:y, shiftKey, ...extra, preventDefault() {} });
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
assert.match(toolTooltip(w,TOOL_BY_ID.footpath),/§5\/tile.*Ctrl-drag.*Cmd-drag.*Paved sidewalk/s);
assert.match(text("help"),/Ctrl-drag Fill a paved plaza/);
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
// The path alone can't serve vehicles. Test before converting the tile
// four steps away, which is inside the six-tile civic access range.
assert.equal(app.doOp({kind:"fire",tx:24,ty:25}).ok,false);
app.input.setTool("road");
pointer("down",29,24);
assert.match(text("cost"),/§5 · Converts 1 path tile/);
pointer("up",29,24);
assert.equal(w.footpath[at(29,24)],0);
assert.match(card(at(29,23)),/road access: 1 tile/);

// The same site still lacks a parking gate or an adjoining connected lot.
// A path can provide an entrance to a platform. Refused drags are free.
assert.match(app.doOp({kind:"parking",tx:24,ty:25}).reason,/connected 3×3 lot/);
assert.ok(app.doOp({kind:"rail",tiles:[at(26,25),at(26,26),at(26,27)]}).ok);
assert.ok(app.doOp({kind:"station",tx:26,ty:25}).ok);
assert.match(card(at(26,25)),/Board at the centre.*Nearest footpath · 1 tile to the platform/);
const budget = w.cash;
app.input.setTool("footpath");
pointer("down",26,25);
pointer("move",26,26);
assert.equal(app.input.hover().drag.refused,true);
pointer("up",26,26);
assert.equal(w.cash,budget);
assert.equal(w.footpath[at(26,25)],0);

// One normal line can cross both surfaces. Hover uses the same priced plan.
assert.ok(app.doOp({kind:"concrete",x0:15,y0:16,x1:17,y1:18}).ok);
pointer("move",15,16);
assert.deepEqual(app.input.hover().drag,{path:true,tiles:[at(15,16)],refused:false});
assert.match(text("cost"),/Paved sidewalk.*§5.*Ctrl-drag/);
pointer("down",14,16);
pointer("move",18,16);
assert.match(text("cost"),/5 tiles · §25 · 3 paved · 2 dirt/);
pointer("up",18,16);
assert.match(card(at(15,16)),/Paved sidewalk.*Pedestrians only/);
assert.match(card(at(14,16)),/Dirt footpath.*Concrete \(F9\)/);

// Ctrl-drag a rectangle in reverse across a road, an open zone, paths and grass.
assert.ok(app.doOp({kind:"road",tiles:[at(15,17)]}).ok);
assert.ok(app.doOp({kind:"zone",zone:ZONE.C,density:1,x0:16,y0:17,x1:16,y1:17}).ok);
const plaza=[at(17,17),at(15,18),at(16,18),at(17,18)], before=w.cash;
pointer("down",18,18,false,{ctrlKey:true});
pointer("move",14,16);
assert.deepEqual(app.input.hover().drag,{path:true,tiles:plaza,refused:false});
assert.match(text("cost"),/Pedestrian plaza.*4 tiles · §20 · 11 skipped/);
pointer("up",14,16);
assert.equal(w.cash,before-20);
assert.ok(plaza.every(i=>w.footpath[i]));
assert.equal(w.zone[at(16,17)],ZONE.C);
assert.equal(w.road[at(15,17)],ROAD.ROAD);
assert.equal(w.footpath[at(14,18)],0);
assert.ok(undo(w).ok);
assert.equal(w.cash,before);
assert.ok(plaza.every(i=>!w.footpath[i]));
pointer("down",13,17,false,{ctrlKey:true});
pointer("move",14,18);
assert.match(text("cost"),/No clear paving.*F9/);
pointer("up",14,18);
assert.equal(w.cash,before);

// Cmd-drag also fills the station slab. Adjacent ground stays untouched.
assert.ok(app.doOp({kind:"elevatedRail",tiles:[at(18,32),at(19,32),at(20,32),at(21,32)]}).ok);
assert.ok(app.doOp({kind:"elevatedStation",tx:19,ty:32}).ok);
pointer("move",21,32);
assert.match(text("cost"),/Paved sidewalk.*§5/);
pointer("down",17,31,false,{metaKey:true});
pointer("move",21,33,false,{metaKey:true});
assert.match(text("cost"),/10 tiles · §50 · 5 skipped/);
pointer("up",21,33);
assert.match(card(at(19,32)),/Elevated station.*Below · Paved sidewalk/);
assert.match(card(at(20,31)),/Paved sidewalk.*Keep the station stairs clear of roads/);
assert.match(card(at(21,32)),/Elevated rail.*Below · Paved sidewalk/);
assert.equal(w.footpath[at(21,33)],0);
app.input.setTool("grass");
pointer("move",19,32);
assert.match(text("cost"),/slab under elevated rail stays paved/);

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
  if (x === 35) assert.match(detail,/Elevated risk 1 pedestrian accident here/);
}
assert.match(tab("rules"),/Walking path.*Pedestrian plazas.*Ctrl-drag.*Cmd-drag.*Crossing safety/);
refreshLast(w);
Object.assign(w.safety,{road:7,rail:2,fatal:3,fled:4,market:1});
assert.match(tab("census"),/road accidents 7 rail accidents 2 hit-and-runs 4 fatalities 3 victims collected by meat markets 1/);
console.log("Footpath drags, paved sidewalks, pedestrian plazas, access, crossings and safety reports passed.");
