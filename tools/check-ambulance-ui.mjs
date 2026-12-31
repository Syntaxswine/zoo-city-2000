// node tools/check-ambulance-ui.mjs
import assert from "node:assert/strict";
import { installDom, stubApp, textOf } from "./dom-shim.mjs";
import { createWorld, TERRAIN, civicTiles } from "../js/sim/world.js";
import { apply } from "../js/sim/ops.js";
import { refreshLast } from "../js/sim/tick.js";
import { dispatchAid, advanceAid } from "../js/sim/aid.js";
import { viewTile } from "../js/iso/rotation.js";
import { HALF_H, toScreen } from "../js/iso/iso.js";
import { fitCamera } from "../js/iso/zoom.js";
import { createUI } from "../js/ui.js";
import { createInput } from "../js/input.js";

const doc = installDom(["overview", "cityName", "mode", "goal", "brief", "goStart"]);
const w = createWorld({w:64, h:64, seed:"Bell"});
w.road.fill(0);
w.rail.fill(0);
w.terrain.fill(TERRAIN.GRASS);
w.cash = 25000;
const at = (x,y) => x+y*w.w;
const hospital = at(8,12), market = at(24,12), tile = at(15,15);
assert.ok(apply(w,{kind:"road",tiles:Array.from({length:28},(_,x)=>at(x+6,15))}).ok);
assert.ok(apply(w,{kind:"hospital",tx:8,ty:12}).ok);
assert.ok(apply(w,{kind:"market",tx:24,ty:12,density:1}).ok);
w.tier[market] = 1;
refreshLast(w);
const app = stubApp(w,{
  acc:0,
  walkers:{ setCursor(){}, list:()=>[] },
  stopFollowing(){ app.following = null; },
});
app.input = createInput(doc.getElementById("map"),app);
app.ui = createUI(app);
const overview = doc.querySelector("#accident");
const card = doc.querySelector("#card");
const inspect = tile => {
  app.ui.updateHover({tile,pinned:true});
  return textOf(card);
};
const tab = name => {
  doc.querySelector("#tabs").children.find(b=>b.dataset.tab===name).dispatch("click");
  return textOf(doc.querySelector("#tabBody"));
};
assert.equal(overview.hidden,true);
assert.match(inspect(hospital),/On standby.*60 connected road steps/);
const id = 230;
w.byId.set(id, {id});
function dispatch(x, rail=false) {
  const call = dispatchAid(w,{id,tile:at(x,15),rail,fled:false,fatal:true},"Ada Quill");
  assert.ok(call?.ambulance);
  app.ui.refresh();
  return call;
}
function advance() {
  w.tick++;
  advanceAid(w,()=>{});
  app.ui.refresh();
}
function waitFor(done) {
  for (let n=0; n<40 && !done(); n++) advance();
  assert.ok(done(),"call failed to advance");
}
const clear = () => !w.aid.calls.length;

const call = dispatch(15);
assert.equal(overview.hidden,false);
assert.match(textOf(overview),/Road accident · Ada Quill.*En route · Ambulance leads/);
assert.match(textOf(overview),/Ambulance 2.7s · Cart 6.2s at 1×/);
const button = overview.querySelector(".aid-jump");
const before = JSON.stringify(w.aid);
app.acc=.2;
app.ui.updateHover(null);
assert.match(textOf(overview),/Ambulance 2.5s/);
assert.equal(overview.querySelector(".aid-jump"),button);
app.acc=0;
for (const site of [hospital,market]) {
  for (const i of civicTiles(w,site)) assert.match(inspect(i),/Ada Quill.*Ambulance leads/);
}
for (let turns=0; turns<4; turns++) {
  app.camera.turns=turns;
  app.camera.zoom=turns%2 ? 2 : .5;
  if (turns%2) fitCamera(app.camera,w,850,520);
  app.input.state.pinnedCitizen=999;
  app.following=999;
  button.dispatch("click");
  const [x,y] = toScreen(...viewTile(w,15,15,turns));
  assert.deepEqual([app.camera.x,app.camera.y],[x,y+HALF_H]);
  assert.ok(!app.camera.fit && app.camera.zoom>=1);
  assert.equal(app.following,null);
  assert.equal(app.input.tool,"inspect");
  assert.deepEqual(app.input.hoverInfo(),{tile,pinned:true});
  assert.match(textOf(card),/Ada Quill.*En route/);
  assert.doesNotMatch(textOf(card),/Patient (died|survived)/);
}
assert.equal(JSON.stringify(w.aid),before);
call.treatable=true;
advance();
advance();
assert.match(inspect(tile),/Treating · Ambulance first.*Patient survived/);
assert.match(inspect(market),/Returning · Ambulance first/);
advance();
assert.match(inspect(hospital),/Returning · Ambulance first/);
const expired = card.querySelector(".aid-jump");
doc.activeElement=button;
const start=doc.getElementById("goStart");
start.focus=()=>{doc.activeElement=start;};
waitFor(clear);
assert.equal(overview.hidden,true);
assert.equal(doc.activeElement,start);
app.input.unpin();
expired.dispatch("click");
assert.equal(app.input.state.pinned,null);
assert.match(inspect(hospital),/On standby/);

const race = dispatch(21,true);
assert.match(textOf(overview),/Rail accident.*Market cart leads/);
waitFor(()=>race.phase!=="outbound");
assert.match(inspect(market),/Market cart first.*Patient died/);
assert.match(inspect(hospital),/Returning · Market cart first/);
waitFor(clear);
const tied = dispatch(15);
tied.cart.times = tied.cart.times.map(t=>t*tied.ambulance.times.at(-1)/tied.cart.times.at(-1));
app.ui.refresh();
assert.match(textOf(overview),/En route · Even/);
waitFor(()=>tied.phase!=="outbound");
assert.match(textOf(overview),/Ambulance first/);
waitFor(clear);
w.tier[market]=0;
dispatch(15);
assert.match(textOf(overview),/Ambulance only/);
assert.doesNotMatch(textOf(overview),/Cart /);
assert.match(tab("rules"),/Ambulance calls.*60 steps.*80%/);
assert.match(tab("census"),/ambulances dispatched 4.*ambulance first, including solo calls 2.*market cart first 1.*lives saved by treatment/);
tab("overview");
assert.ok(apply(w,{kind:"hospital",tx:29,ty:12}).ok);
w.byId.set(231,{id:231});
const second=dispatchAid(w,{id:231,tile:at(33,15),rail:false,fled:false,fatal:false},"Kit Reed");
assert.ok(second?.ambulance);
app.ui.refresh();
const next=overview.querySelector(".aid-next");
assert.equal(next.hidden,false);
next.dispatch("click");
assert.match(textOf(overview),/Kit Reed/);
button.dispatch("click");
assert.deepEqual(app.input.hoverInfo(),{tile:at(33,15),pinned:true});
next.dispatch("click");
assert.match(textOf(overview),/Ada Quill/);
doc.activeElement=next;
button.focus=()=>{doc.activeElement=button;};
waitFor(()=>w.aid.calls.length===1);
assert.equal(doc.activeElement,button);
assert.equal(next.hidden,true);
console.log("Ambulance UI passed. Live ETAs, safe navigation, dispatch sites, outcomes, ties, solo and simultaneous calls, focus and Census.");
