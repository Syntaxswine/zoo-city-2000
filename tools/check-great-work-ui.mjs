// node tools/check-great-work-ui.mjs
import assert from "node:assert/strict";
import { El, installDom, stubApp, textOf } from "./dom-shim.mjs";
import { createWorld, TERRAIN, ZONE, civicTiles } from "../js/sim/world.js";
import { apply } from "../js/sim/ops.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { refreshLast } from "../js/sim/tick.js";
import { greatWorkMonth, deliverMaterials, greatWorkInfo } from "../js/sim/great-work.js";
import { createInput } from "../js/input.js";
import { createUI } from "../js/ui.js";
import { createPalette } from "../js/palette.js";
import { newsRows } from "../js/news.js";
import { art } from "../js/art/index.js";

const doc=installDom(["palette","overview","cityName","mode","goal","brief","goStart"]);
// Let the DOM shim traverse the real canvas used by a builder portrait.
const make=doc.createElement;
doc.createElement=tag=>{
  const node=make(tag);
  if (tag==="canvas") {
    const {tagName,children,classList,attrs}=new El(tag);
    Object.assign(node,{tagName,children,classList,attrs,setAttribute:El.prototype.setAttribute});
  }
  return node;
};
const w=createWorld({w:64,h:64,seed:"Dedication"});
w.road.fill(0);
w.rail.fill(0);
w.terrain.fill(TERRAIN.GRASS);
w.cash=100000;
const at=(x,y)=>x+y*w.w;
const q=s=>doc.querySelector(s);
const read=s=>textOf(q(s));
const click=b=>b.dispatch("click");
const app=stubApp(w,{
  art,renderer:{pick:(x,y)=>[x,y],pickWalker:()=>null},
  walkers:{setCursor(){},list:()=>[]},
  doOp(op) {
    const result=apply(w,op);
    if (result.ok) app.ui.refresh();
    return result;
  },
});
const handlers={};
const canvas={
  addEventListener(type,fn){handlers[type]=fn;},
  focus(){},setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0}),
};
window.addEventListener=canvas.addEventListener;
app.input=createInput(canvas,app);
app.ui=createUI(app);
app.palette=createPalette(app);
const key=()=>handlers.keydown({key:"!",code:"Digit1",shiftKey:true,preventDefault(){}});
const point=(type,x,y)=>handlers["pointer"+type]({button:0,clientX:x,clientY:y,preventDefault(){}});
const redraw=()=>{app.ui.refresh();app.ui.updateHover(app.input.hoverInfo());};
const tab=name=>{
  click(q("#tabs").children.find(b=>b.dataset.tab===name));
  return read("#tabBody");
};
const tool=app.palette.buttons.get("greatWork");
assert.match(read("#help"),/! The Great Work/);
assert.match(tool.title,/13×13/);
assert.match(tool.title,/§2,500/);
assert.equal(q(".work-notice").hidden,true);
w.flags.campaign={chapter:3};
app.palette.refresh();
assert.match(tool.title,/Chapter 5/);
key();
assert.notEqual(app.input.tool,"greatWork");
delete w.flags.campaign;
app.palette.refresh();
assert.ok(app.doOp({kind:"road",tiles:Array.from({length:49},(_,k)=>at(6+k,24))}).ok);
key();
assert.equal(app.input.tool,"greatWork");
point("move",55,55);
assert.equal(app.input.hover().ghost.ok,false);
point("move",23,25);
const ghost=app.input.hover().ghost;
assert.deepEqual([ghost.w,ghost.h,ghost.ok,ghost.sprite.name],[13,13,true,"great-work-6"]);
assert.match(read("#cost"),/13×13 · §2,500.*§46/);
const before=w.cash;
point("down",23,25);
assert.equal(before-w.cash,2500);
assert.equal(app.input.tool,"inspect");
assert.equal(app.input.state.pinned,at(29,31));
assert.match(textOf(tool),/Visit site/);
assert.equal(q(".work-notice").hidden,false);
const site=w.greatWork.site;
for (const tile of civicTiles(w,site)) {
  app.ui.updateHover({tile,pinned:true});
  assert.match(read(".work-hero"),/The Great Work.*0\/6 open/);
}
assert.match(read(".work-pace"),/100 years/);
assert.match(read(".work-warning"),/Hiring/);
const startingCash=w.cash;
w.cash=0;
redraw();
assert.match(read(".work-warning"),/treasury/);
w.cash=startingCash;
w.flooded[site]=1;
redraw();
assert.match(read(".work-warning"),/flooding/);
w.flooded[site]=0;
w.greatWork.materials=0;
redraw();
assert.match(read(".work-warning"),/construction materials/);
assert.match(read(".work-shipping"),/warehouse by road.*producer within 20 steps on foot/);
w.greatWork.materials=60;
redraw();
const limits=q(".work-budgets").children;
click(limits.at(-1));
assert.equal(w.greatWork.budget,136);
assert.match(read(".work-pace"),/33 years/);
click(limits[1]);
assert.equal(w.greatWork.budget,46);

// Only the project clock advances in this controlled city. Real households,
// walking routes, wages, crate deliveries and opening dates drive every card.
for (let x=7;x<52;x++) {
  const home=at(x,23);
  w.zone[home]=ZONE.R;
  w.tier[home]=1;
  const household=createHousehold(w,"owl",2);
  placeHousehold(w,household,home);
}
for(const c of w.citizens) c.born=-18*12;
refreshLast(w);
function month() {
  deliverMaterials(w,80);
  greatWorkMonth(w);
  w.tick++;
}
for (let k=0;k<48;k++) month();
redraw();
assert.equal(w.greatWork.stage,1);
assert.match(read(".work-live"),/\+1 mood.*\+100 city capacity/);
assert.equal(q(".work-shipping").hidden,true);
assert.match(read(".work-visitors"),/Visitors 0 \/ 5/);
const tabs=q(".work-tabs").children;
click(tabs[1]);
assert.match(read(".work-stages"),/Western Steps.*Dec 2003/);
click(tabs[2]);
assert.match(read(".work-builders"),/30 builders/);
assert.equal(doc.querySelectorAll(".work-name").length,6);
click(q(".personlink"));
assert.match(read(".work-credit"),/Worked on Western Steps/);
click(q(".work-return"));
click(tabs[0]);
const pause=q(".work-pause"), saved=w.greatWork.progress, funds=w.cash;
click(pause);
assert.equal(w.greatWork.paused,true);
assert.equal(w.staff[site],0);
greatWorkMonth(w);
w.tick++;
redraw();
assert.equal(w.cash,funds-1);
assert.equal(w.greatWork.progress,saved);
assert.equal(q(".work-pause"),pause);
assert.equal(textOf(pause),"Resume");
assert.match(tab("budget"),/Site protection.*§1/);
click(limits.at(-1));
assert.equal(w.greatWork.paused,true);
click(pause);
assert.equal(w.greatWork.paused,false);
for (let k=0;k<384;k++) month();
refreshLast(w);
redraw();
assert.equal(greatWorkInfo(w).status,"complete");
assert.equal(q(".work-funding").hidden,true);
assert.match(read(".work-hero"),/Complete.*6\/6 open.*\+8 mood.*\+1,800/);
assert.match(read(".work-live"),/90 builders · 36 years 1 month in the making/);
assert.doesNotMatch(read(".work-account"),/36,000 \/ 36,000/);
assert.equal(newsRows(w).filter(row=>row.id==="greatWork" && row.good && row.flash).length,6);
assert.match(tab("census"),/The Great Work.*36,000 \/ 36,000.*90/);
assert.match(tab("rules"),/The Great Work.*100 years.*33 years/);
tab("overview");
app.input.unpin();
click(q(".work-notice"));
assert.equal(app.input.state.pinned,at(29,31));

// The bulldozer expands even a corner hit to the whole monument. Backing
// out of the confirmation leaves the construction record and cash intact.
app.input.setTool("bulldoze");
const oldConfirm=globalThis.confirm;
let prompt="";
try {
  globalThis.confirm=message=>{prompt=message;return false;};
  point("down",35,37);
  assert.match(read("#cost"),/Removes The Great Work/);
  const cash=w.cash;
  point("up",35,37);
  assert.match(prompt,/dedications/);
  assert.equal(w.cash,cash);
  assert.equal(w.greatWork.stage,6);
  globalThis.confirm=()=>true;
  point("down",35,37);
  point("up",35,37);
  assert.equal(w.greatWork,null);
  assert.equal(q(".work-notice").hidden,true);
} finally {
  if(oldConfirm===undefined) delete globalThis.confirm;
  else globalThis.confirm=oldConfirm;
}
console.log("Great Work UI passed. Placement, funding, section dates, biographies, pause, celebrations, reports and demolition.");
