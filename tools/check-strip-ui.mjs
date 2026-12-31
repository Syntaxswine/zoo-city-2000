// node tools/check-strip-ui.mjs
import assert from "node:assert/strict";
import {installDom,stubApp,textOf} from "./dom-shim.mjs";
import {createWorld,TERRAIN,CIVIC,civicTiles} from "../js/sim/world.js";
import {apply,costOf} from "../js/sim/ops.js";
import {parkingStrip} from "../js/sim/parking.js";
import {createInput} from "../js/input.js";
import {createUI} from "../js/ui.js";
import {createPalette} from "../js/palette.js";
import {art} from "../js/art/index.js";

const doc=installDom(["palette","status","overview","cityName","mode","goal","brief","goStart"]);
const q=s=>doc.querySelector(s),read=s=>textOf(q(s));
const w=createWorld({w:64,h:64,seed:"Promenade"});
w.terrain.fill(TERRAIN.GRASS);
w.road.fill(0); w.rail.fill(0); w.cash=10000;
const at=(x,y)=>x+y*w.w;
const live=new Map(), handlers={};
const app=stubApp(w,{
  art,walkers:{setCursor(){},list:()=>[]},
  renderer:{pick:(x,y)=>[x,y],pickWalker:()=>null,parkingAt:i=>live.get(i)},
  doOp(op){
    const result=apply(w,op);
    assert.ok(result.ok,result.reason);
    app.ui.refresh();
    return result;
  },
});
const canvas={
  addEventListener(k,fn){handlers[k]=fn;},
  focus(){},setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0}),
};
window.addEventListener=canvas.addEventListener;
app.input=createInput(canvas,app);
app.ui=createUI(app);
app.palette=createPalette(app);
const point=(type,x,y)=>handlers["pointer"+type]({button:0,clientX:x,clientY:y,preventDefault(){}});
const inspect=tile=>{app.ui.updateHover({tile,pinned:true});return read("#card");};
function tab(id) {
  q("#tabs").children.find(b=>b.dataset.tab===id).dispatch("click");
  return read("#tabBody");
}
function shortcut(extra={}) {
  let prevented=false;
  handlers.keydown({key:"F2",code:"F2",preventDefault(){prevented=true;},...extra});
  return prevented;
}
const tool=app.palette.buttons.get("parkingStrip");
assert.deepEqual(q("#tools-land").children.slice(5,8).map(b=>b.dataset.tool),["parkingSpot","parking","parkingStrip"]);
assert.match(textOf(tool),/<svg.*Public parking §75 F2/);
assert.match(tool.title,/5 visitor.*§12.*6 road steps/s);
assert.match(read("#help"),/F2 Public parking/);
w.flags.campaign={chapter:1};
app.palette.refresh();
assert.match(tool.title,/Chapter 3/);
w.flags.campaign.chapter=2;
app.palette.refresh();
assert.equal(tool.getAttribute("aria-disabled"),"false");
delete w.flags.campaign;
app.palette.refresh();
assert.equal(shortcut({target:{tagName:"INPUT",type:"text"}}),false);
assert.equal(shortcut({ctrlKey:true}),false);
assert.notEqual(app.input.tool,"parkingStrip");
assert.equal(shortcut(),true);
assert.equal(app.input.tool,"parkingStrip");
assert.match(read("#cost"),/§75.*5 visitor/);
const a=at(8,9),b=at(15,7);
const road=tiles=>app.doOp({kind:"road",tiles});
road([at(8,10),at(9,10)]);
point("move",8,9);
assert.equal(app.input.hover().ghost.ok,false);
assert.match(read("#cost"),/three.*paved road tiles/);
road([at(10,10)]);
assert.equal(app.input.hover().ghost.ok,true,"The preview should follow edits without pointer motion");
road([at(14,7),at(14,8),at(14,9)]);
const before=w.cash;
for (const [tx,ty,width,height] of [[8,9,3,1],[15,7,1,3]]) {
  const site=at(tx,ty);
  point("move",tx,ty);
  const ghost=app.input.hover().ghost;
  const plan=costOf(w,{kind:"parkingStrip",tx,ty});
  assert.deepEqual(ghost.strip,plan.strip);
  assert.deepEqual([ghost.tx,ghost.ty,ghost.w,ghost.h,ghost.facing,ghost.ok],[tx,ty,width,height,plan.strip.facing,true]);
  assert.equal(ghost.sprite.name,art.civic("parkingStrip",3).name);
  assert.ok(read("#cost").includes(width+"×"+height+" · §75"));
  assert.match(read("#cost"),/5 visitor bays.*6 road steps/);
  point("down",tx,ty);
  assert.equal(w.civic[site],CIVIC.PARKING_STRIP);
  assert.equal(w.civicSize[site],width);
  assert.equal(civicTiles(w,site).length,3);
  live.set(site,{parked:2,arriving:1,visitors:2,reserved:0,away:0,home:-1});
}
assert.equal(before-w.cash,150);
app.input.setTool("inspect");
for(const site of [a,b]) for(const tile of civicTiles(w,site)) {
  assert.match(inspect(tile),/Public parking.*2 of 5 parked · 2 free.*Visitors only · 1 approaching.*§12\/year/);
  assert.doesNotMatch(read("#card"),/Residents|high-density|reservations|assigned home|Water out|Power out|road access/i);
  assert.equal(q(".parking-bays").children.length,5);
}
const pin=b+2*w.w, old=q(".parking-bays");
inspect(pin);
assert.equal(q(".parking-bays"),old);
live.get(b).arriving=3;
assert.match(inspect(pin),/2 of 5 parked · 0 free.*3 approaching/);
Object.assign(live.get(b),{parked:5,visitors:5,arriving:0});
assert.match(inspect(pin),/5 of 5 parked · Full/);
assert.match(tab("budget"),/public parking §24/);
assert.match(tab("rules"),/Public parking \(F2\).*1×3.*5 visitor bays.*§75.*§12.*6 connected road steps.*cannot reserve/);
assert.match(read("#tabBody"),/Governance.*Parking meters.*§2 per visit/);
tab("overview");
assert.match(inspect(pin),/Free parking/);
q(".parking-jump").dispatch("click");
const meters=()=>q("#parkingMetersPolicy");
assert.ok(meters().open);
assert.equal(meters().querySelector("select").disabled,true,"A mansion is needed to change the law");
app.doOp({kind:"governor",tx:8,ty:11});
const change=value=>{
  const select=meters().querySelector("select");
  assert.equal(select.disabled,false);
  select.value=String(value);
  select.dispatch("change");
  const enact=meters().querySelector("button");
  assert.equal(enact.disabled,false);
  enact.dispatch("click");
};
change(1);
assert.match(inspect(pin),/Metered · §2 per visit.*0 paid visits · §0/);
w.meterVisits=[[a,b],[b]];
w.ledger.parkingMeters=6;
app.ui.refresh();
assert.match(read("#parkingMetersPolicy"),/Last month · 1 paid visit · §2/);
assert.match(inspect(pin),/Last 12 months · 2 paid visits · §4/);
assert.match(inspect(a),/Last 12 months · 1 paid visit · §2/);
assert.match(tab("budget"),/Parking meters §6.*Parking meters · 3 visits × §2 §6.*public parking §24.*Parking meters \+6/);
tab("governance");
change(0);
assert.match(inspect(pin),/Free parking.*2 paid visits · §4/);
assert.doesNotMatch(tab("budget"),/Parking meters §6/);
assert.match(read("#tabBody"),/Parking meters \+6/);
tab("overview");
// A perpendicular street would suit a new placement. It cannot reopen
// the existing strip, whose axis is fixed by its saved anchor width.
road([at(15,6),at(16,6),at(17,6)]);
w.road[at(14,8)]=0;
assert.equal(parkingStrip(w,b).width,3);
assert.equal(parkingStrip(w,b,w.civicSize[b]),null);
assert.match(inspect(pin),/Closed.*Restore three clear paved road tiles/);
w.flooded[a+2]=1;
assert.match(inspect(a),/Public parking.*Closed.*Floodwater/);
console.log("Public parking UI passed. F2, chapter, prices, orientation, visitor counts, closures, meters, budget and Rules.");
