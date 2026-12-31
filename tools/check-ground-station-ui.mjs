// node tools/check-ground-station-ui.mjs
import assert from "node:assert/strict";
import {installDom, stubApp, textOf} from "./dom-shim.mjs";
import {createWorld, TERRAIN} from "../js/sim/world.js";
import {apply} from "../js/sim/ops.js";
import {groundStationCenter} from "../js/sim/ground-station.js";
import {createUI} from "../js/ui.js";
import {createPalette} from "../js/palette.js";
import {createInput} from "../js/input.js";
import {createRailLife} from "../js/rail-life.js";
import {spriteForTool} from "../js/tools.js";
import {art} from "../js/art/index.js";

const doc=installDom(["palette"]);
const text=id=>textOf(doc.querySelector("#"+id));
const w=createWorld({w:64,h:64,seed:"Platform"});
w.terrain.fill(TERRAIN.GRASS);
w.road.fill(0);
w.rail.fill(0);
w.cash=30000;
const at=(x,y)=>x+w.w*y, rail=createRailLife(w);
const app=stubApp(w,{
  art,renderer:{rail,pick:(x,y)=>[x,y],pickWalker:()=>null},
  walkers:{setCursor(){},list:()=>[]},
  doOp(op){
    const result=apply(w,op);
    assert.ok(result.ok,result.reason);
    rail.refresh();
    app.ui.refresh();
    return result;
  },
});
const handlers={}, canvas={
  addEventListener(type,fn){ handlers[type]=fn; },
  focus(){},setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0}),
};
window.addEventListener=canvas.addEventListener;
app.input=createInput(canvas,app);
app.ui=createUI(app);
app.palette=createPalette(app);
const key=key=>handlers.keydown({key,code:"Digit8",shiftKey:key==="*",preventDefault(){}});
const point=(type,x,y)=>handlers["pointer"+type]({button:0,clientX:x,clientY:y,preventDefault(){}});
const inspect=(x,y)=>{
  app.input.setTool("inspect");
  point("down",x,y);
  point("up",x,y);
  app.ui.updateHover(app.input.hoverInfo());
  return text("card");
};
const tool=app.palette.buttons.get("station");
assert.match(textOf(tool),/<svg.*Ground station §300 · 1×3 8/);
assert.match(tool.title,/three straight rail tiles.*road or footpath within 3 tiles.*§100\/year/s);
assert.match(text("help"),/8 Ground station/);
assert.equal(spriteForTool(art,"station").name,art.groundStation("ns").name);
w.flags.campaign={chapter:3};
app.palette.refresh();
assert.match(tool.title,/Chapter 5/);
delete w.flags.campaign;
app.palette.refresh();
key("8");
assert.equal(app.input.tool,"station");
assert.match(text("cost"),/§300 · 1×3.*three straight rail/);

// The price, cursor, sprite and operation agree, even at the city limits.
const build=(kind,tiles)=>app.doOp({kind,tiles});
build("rail",[at(0,12),at(1,12)]);
point("move",0,12);
let ghost=app.input.hover().ghost;
assert.equal(ghost.ok,false);
assert.ok(ghost.tx<=0 && ghost.ty===12,"Refused ghost must not wrap to the preceding row");
assert.match(text("cost"),/three straight ground rail/);
build("rail",Array.from({length:62},(_,n)=>at(2+n,12)));
const start=w.cash;
for (const [x,center] of [[0,1],[63,62]]) {
  if (x) point("move",x,12); // The first preview follows the edit without a move.
  const h=app.input.hover(), g=h.ghost;
  assert.deepEqual([h.tx,h.ty,g.tx,g.ty,g.w,g.h,g.axis,g.ok],[center,12,center-1,12,3,1,"ew",true]);
  assert.equal(g.sprite.name,art.groundStation("ew",w.variant[at(center,12)]).name);
  assert.deepEqual(app.input.state.cost.tiles,[-1,0,1].map(dx=>at(center+dx,12)));
  assert.ok(text("cost").includes("3×1 · §300 · Centre ("+center+", 12)"));
  point("down",x,12);
  assert.equal(app.input.hover().ghost.ok,false,"No second platform over an occupied end");
  for (const dx of [-1,0,1]) assert.equal(groundStationCenter(w,at(center+dx,12)),at(center,12));
}
assert.equal(start-w.cash,600);
assert.match(inspect(0,12),/Ground station · 3×1.*road or footpath within 3 tiles.*nobody can board/);
build("footpath",[at(0,9)]);
build("road",[at(63,9)]);
for (const x of [0,1,2,61,62,63]) {
  const card=inspect(x,12);
  assert.match(card,/Ground station · 3×1.*Line 1.*Walking access at 2 of 2 stations.*Board at the centre.*§100\/year/);
  assert.match(card,x<3 ? /Nearest footpath · 3 tiles/ : /Nearest road · 3 tiles/);
  assert.match(card,/one more tile to board/);
  assert.doesNotMatch(card,/Active rail|struck on active tracks/);
}
build("footpath",[at(0,11),at(1,11),at(2,11)]);
const side=inspect(0,12);
assert.match(side,/Nearest footpath · 1 tile to the platform · 3 entrances/);
assert.doesNotMatch(side,/3 sides/);

// The same tool also aligns north–south, without using elevated construction.
build("rail",Array.from({length:10},(_,n)=>at(33,n)));
key("*");
assert.equal(app.input.tool,"elevatedStation");
key("8");
point("move",33,0);
ghost=app.input.hover().ghost;
assert.deepEqual([ghost.tx,ghost.ty,ghost.w,ghost.h,ghost.axis,ghost.ok],[33,0,1,3,"ns",true]);
assert.equal(ghost.sprite.name,art.groundStation("ns",w.variant[at(33,1)]).name);
point("move",33,5);
assert.match(text("cost"),/1×3 · §300/);
assert.doesNotMatch(text("cost"),/Centre/);
const cash=w.cash;
w.cash=299;
app.ui.refresh();
assert.equal(app.input.hover().ghost.ok,false);
assert.match(text("cost"),/cannot afford/);
w.cash=cash;
app.ui.refresh();
point("down",33,5);
assert.match(inspect(33,4),/Ground station · 1×3.*Connect a second station/);
for (const y of [4,5,6]) {
  app.input.setTool("bulldoze");
  point("down",33,y);
  assert.match(text("cost"),/Ground station · Track stays · §6/);
  assert.deepEqual(app.input.hover().drag.tiles,[at(33,4),at(33,5),at(33,6)]);
  point("up",33,y);
  for (const j of [4,5,6]) assert.equal(w.rail[at(33,j)],1);
  if (y<6) { key("8"); point("down",33,5); }
}

// A saved one-tile halt never borrows its neighbouring rails.
app.doOp({kind:"station",tx:33,ty:5,span:1});
assert.match(inspect(33,5),/Ground station · 1×1/);
assert.doesNotMatch(inspect(33,4),/Ground station ·/);
doc.querySelector("#tabs").children.find(b=>b.dataset.tab==="rules").dispatch("click");
assert.match(text("tabBody"),/Ground station \(8\).*three straight rail tiles.*1×3.*§300.*edge.*Bulldoze any platform tile.*leave the rails/);
console.log("Ground station UI passed. Axis, endpoints, price, access, service, removal, legacy halts and help.");
