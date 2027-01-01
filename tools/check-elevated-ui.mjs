// node tools/check-elevated-ui.mjs
import assert from "node:assert/strict";
import { El, installDom, stubApp, textOf } from "./dom-shim.mjs";
import { createWorld, TERRAIN } from "../js/sim/world.js";
import { apply } from "../js/sim/ops.js";
import { refreshLast } from "../js/sim/tick.js";
import { createInput } from "../js/input.js";
import { createUI } from "../js/ui.js";
import { createPalette } from "../js/palette.js";
import { createRailLife } from "../js/rail-life.js";
import { art } from "../js/art/index.js";
import { crossingInfo } from "../js/sim/crossings.js";
import { KNOBS } from "../js/sim/rules.js";
import { spriteForTool } from "../js/tools.js";

const doc=installDom(["palette"]);
// The fleet inspector embeds real canvas silhouettes in the DOM.
const make=doc.createElement;
doc.createElement=tag=>{
  const node=make(tag);
  if (tag==="canvas") {
    const {tagName,children,classList,attrs}=new El(tag);
    Object.assign(node,{tagName,children,classList,attrs,setAttribute:El.prototype.setAttribute});
  }
  return node;
};
const w=createWorld({w:64,h:64,seed:"Trestle"});
w.terrain.fill(TERRAIN.GRASS);
w.road.fill(0);
w.rail.fill(0);
w.cash=50000;
const at=(x,y)=>x+y*w.w;
const text=id=>textOf(doc.querySelector("#"+id));
const rail=createRailLife(w);
const app=stubApp(w,{
  acc:0,art,renderer:{rail,pick:(x,y)=>[x,y],pickWalker:()=>null},
  walkers:{setCursor(){},list:()=>[]},
  doOp(op) {
    const result=apply(w,op);
    if (result.ok) { rail.refresh(); app.ui.refresh(); }
    return result;
  },
});
const handlers={};
const canvas={
  addEventListener(type,fn){ handlers[type]=fn; },
  focus(){},setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0}),
};
window.addEventListener=canvas.addEventListener;
app.input=createInput(canvas,app);
app.ui=createUI(app);
app.palette=createPalette(app);
const key=(key,code)=>handlers.keydown({key,code,shiftKey:true,preventDefault(){}});
const point=(type,x,y,shiftKey=false)=>handlers["pointer"+type]({button:0,clientX:x,clientY:y,shiftKey,preventDefault(){}});
const inspect=tile=>{
  app.input.setTool("inspect");
  app.input.state.pinned=tile;
  app.ui.updateHover(app.input.hoverInfo());
  return text("card");
};
const tab=name=>{
  doc.querySelector("#tabs").children.find(b=>b.dataset.tab===name).dispatch("click");
  return text("tabBody");
};
function build(op) {
  const result=app.doOp(op);
  assert.ok(result.ok,result.reason);
}
const line=(kind,x,y,n,step=1)=>build({kind,tiles:Array.from({length:n},(_,k)=>at(x,y)+step*k)});

assert.match(app.palette.buttons.get("elevatedRail").title,/§60\/tile/);
assert.match(app.palette.buttons.get("elevatedStation").title,/§900/);
assert.equal(spriteForTool(art,"elevatedRail").name,"elevated-track-5-0");
assert.match(text("help"),/\^ Elevated rail.*\* Elevated station/);
key("^","Digit6");
assert.equal(app.input.tool,"elevatedRail");
point("move",25,20);
assert.equal(app.input.hover().drag.elevated,true);
assert.match(text("cost"),/1 tile · §60/);
const cash=w.cash;
point("down",25,20);
point("move",46,21,true);
assert.match(text("cost"),/22 tiles · §1,320/);
assert.equal(app.input.hover().drag.tiles.length,22);
point("up",46,21,true);
assert.equal(cash-w.cash,1320);
assert.equal(w.elevated[at(46,20)],1);
key("*","Digit8");
assert.equal(app.input.tool,"elevatedStation");
point("move",25,20);
assert.equal(app.input.hover().ghost.ok,false);
assert.match(text("cost"),/three straight elevated/);
point("move",30,20);
const ghost=app.input.hover().ghost;
assert.deepEqual([ghost.tx,ghost.ty,ghost.w,ghost.h,ghost.sprite.name,ghost.ok],[29,19,3,3,"elevated-station-ew",true]);
assert.match(text("cost"),/3×3 · §900/);
point("down",30,20);
point("down",40,20);
assert.equal(w.cash,cash-1320-1800);
assert.equal(w.elevated[at(30,20)],2);
assert.match(inspect(at(31,21)),/Elevated station.*road or footpath within 6 tiles/);
line("road",30,18,5,w.w);
line("footpath",40,22,2,w.w);
for (let y=19;y<=21;y++) for (let x=29;x<=31;x++) {
  assert.match(inspect(at(x,y)),/Elevated station · 3×3.*Walking access at 2 of 2 stations/);
}
assert.match(inspect(at(30,20)),/Below · Road/);

// Ground and elevated trains crossing on the same tile keep separate lines.
line("rail",35,14,13,w.w);
for (const ty of [14,26]) build({kind:"station",tx:35,ty});
const bridge=at(35,20);
assert.notEqual(rail.info(bridge,true).line,rail.info(bridge).line);
assert.match(inspect(bridge),/Elevated rail.*Below · Rail.*Elevated · Line.*Ground · Line/);
line("rail",47,20,4);
assert.match(inspect(at(46,20)),/Elevated rail · Ramp/);
assert.match(inspect(at(47,20)),/Ramp to elevated rail/);
build({kind:"railYard",tx:51,ty:17});
assert.match(inspect(at(40,20)),/Manage trains/);
doc.querySelector(".rail-manage").dispatch("click");
assert.equal(app.input.state.pinned,at(51,17));
assert.equal(doc.querySelector(".rail-buy").disabled,false);
app.input.setTool("bulldoze");
point("down",30,20);
assert.match(text("cost"),/Elevated station · Track stays/);
point("up",30,20);
assert.equal(w.elevated[at(30,20)],1);
assert.ok(w.road[at(30,20)]);
point("down",30,20);
assert.match(text("cost"),/Elevated rail.*Ground stays/);
point("up",30,20);
assert.equal(w.elevated[at(30,20)],0);
assert.ok(w.road[at(30,20)]);
line("elevatedRail",15,5,8,w.w);
line("road",14,7,1);
key("*","Digit8");
point("move",15,8);
assert.equal(app.input.hover().ghost.sprite.name,"elevated-station-ns");
assert.equal(app.input.hover().ghost.ok,false);
assert.match(text("cost"),/corner stairs/);

// A short branch permits a second engine as well as additional cars.
line("rail",9,44,6);
for (const tx of [10,13]) build({kind:"station",tx,ty:44});
// Join the end of the line. The two platforms occupy all six rail tiles,
// leaving no room for a switch off the side of the short branch.
build({kind:"railYard",tx:15,ty:41});
const yard=at(15,41);
assert.match(inspect(at(10,44)),/Manage trains/);
doc.querySelector(".rail-manage").dispatch("click");
assert.equal(app.input.state.pinned,yard);
const opening=w.cash;
w.cash=500;
inspect(yard);
assert.equal(doc.querySelector(".rail-add").disabled,false);
assert.equal(doc.querySelector(".rail-buy").disabled,true);
assert.match(textOf(doc.querySelector(".rail-purchase")),/Insufficient funds/);
w.cash=opening;
inspect(yard);
doc.querySelector(".rail-add").dispatch("click");
assert.equal(opening-w.cash,150);
assert.match(text("card"),/Trains will take turns/);
doc.querySelector(".rail-buy").dispatch("click");
assert.equal(opening-w.cash,750);
assert.match(text("card"),/2 trains scheduled.*Trains take turns/);
assert.deepEqual(w.railYards[yard],[1,1]);
for (let i=2;i<6;i++) doc.querySelector(".rail-buy").dispatch("click");
assert.equal(doc.querySelector(".rail-buy").disabled,true);
assert.match(textOf(doc.querySelector(".rail-purchase")),/all 6 trains/);

// A wide crossing reports the ground gates and keeps vehicle and pedestrian
// counts separate, regardless of which network was laid first.
for (const x of [30,48]) {
  const tracks=()=>line("rail",x+6,2,11,w.w);
  if (x===48) tracks();
  for (const y of [6,7,8]) line("road",x,y,13);
  if (x===30) tracks();
  for (const ty of [2,12]) build({kind:"station",tx:x+6,ty});
  const crossing=at(x+6,7);
  w.safety.trainCars++;
  w.safety.trainSpots[crossing]=1;
  const detail=inspect(crossing);
  assert.match(detail,/Gates open|Train approaching|Train passing/);
  assert.match(detail,/1 vehicle collision here/);
  for (const fraction of [0,.25,.5,.75]) {
    app.acc=fraction*KNOBS.MONTH_SECONDS;
    app.ui.updateHover(app.input.hoverInfo());
    const gate=crossingInfo(w,crossing,fraction).gate;
    assert.ok(text("card").includes(["Gates open","Train approaching","Train passing"][gate]));
  }
  app.acc=0;
}
refreshLast(w);
assert.match(tab("census"),/train–vehicle collisions 2/);
assert.match(tab("rules"),/Elevated rail.*automatic ramp.*Elevated station.*Manage trains/);
console.log("Elevated UI passed. Track prices, stairs, ramps, separate lines, crossings, yard navigation, coaches and train orders.");
