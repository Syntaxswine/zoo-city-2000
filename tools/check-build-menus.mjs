// node tools/check-build-menus.mjs
import assert from "node:assert/strict";
import {installDom,stubApp,textOf} from "./dom-shim.mjs";
import {createWorld,TERRAIN,ZONE} from "../js/sim/world.js";
import {apply} from "../js/sim/ops.js";
import {TOOLS,BUILD_MENUS} from "../js/tools.js";
import {createInput} from "../js/input.js";
import {createUI} from "../js/ui.js";
import {createPalette} from "../js/palette.js";
import {art} from "../js/art/index.js";
import {remoteIcon} from "../js/remote-icons.js";

const doc=installDom(["palette"]);
const w=createWorld({seed:"Main Street"});
w.terrain.fill(TERRAIN.GRASS);
w.rail.fill(0);
w.road.fill(0);
w.cash=20000;
const ops=[],handlers={};
const app=stubApp(w,{
  art,walkers:{setCursor(){},list:()=>[]},renderer:{pick:(x,y)=>[x,y],pickWalker:()=>null},
  doOp(op){
    ops.push(op);
    const result=apply(w,op);
    assert.ok(result.ok,result.reason);
    app.ui.refresh();
    return result;
  },
});
const canvas={
  focus(){},setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0}),
  addEventListener(k,fn){handlers[k]=fn;},
};
window.addEventListener=canvas.addEventListener;
app.input=createInput(canvas,app);
app.ui=createUI(app);
app.palette=createPalette(app);
const key=k=>handlers.keydown({key:k,code:/\d/.test(k)?"Digit"+k:"Key"+k.toUpperCase(),preventDefault(){}});
const point=(type,x)=>handlers["pointer"+type]({button:0,clientX:x,clientY:10,preventDefault(){}});
const q=id=>doc.querySelector("#"+id);
const menus={
  land:"grass dirt concrete tree R1 R3 C1 C3 I1 I3 farm market largeMarket",
  transport:"footpath plaza road rail station elevatedRail elevatedStation railYard freightYard passengerStation",
  parks:"parkingSpot residentStrip parking publicParking parkingStrip plaza tree bench flowers fountain park largePark pond decoFountain wall",
  culture:"library university gallery amphitheater governor cemetery greatWork",
  utilities:"well pump coal oil wind solar nuclear",
  infrastructure:"police fire doctor hospital camera zoo centre sanitation garbage delivery warehouse",
};
const list=id=>q("tools-"+id);
const toggle=id=>list(id).parentNode.children[0];
const controls=[];
function tools(node) {
  return node.dataset.tool ? [node] : node.children.flatMap(tools);
}
const help=q("help").children.slice(2);
assert.deepEqual(BUILD_MENUS.map(m=>m[0]),Object.keys(menus));
for (const [i,[id,title]] of BUILD_MENUS.entries()) {
  const buttons=tools(list(id));
  controls.push(...buttons);
  assert.equal(toggle(id).getAttribute("aria-controls"),list(id).id);
  assert.equal(toggle(id).children[1].textContent,title);
  assert.equal(help[i].children[0].textContent,title);
  assert.equal(buttons.map(b=>b.dataset.tool+(b.dataset.density||"")).join(" "),menus[id]);
  for(const b of buttons) assert.ok(textOf(help[i]).includes(TOOLS.find(t=>t.id===b.dataset.tool).label));
}
const icons=Object.keys(menus).map(id=>"menu-"+id);
for(const id of ["R","C","I"]) icons.push(id+"-light",id+"-heavy");
assert.equal(new Set(icons.map(id=>remoteIcon(id))).size,icons.length);
const pressed=()=>controls.filter(b=>b.getAttribute("aria-pressed")==="true");
const zone=(id,d)=>controls.find(b=>b.dataset.tool===id && b.dataset.density===String(d));
const open=()=>Object.keys(menus).filter(id=>!list(id).hidden);
const index=Object.keys(menus);
const headings=()=>index.filter(id=>!list(id).parentNode.hidden);
const quick=q("palette").querySelector(".palette-quick");
const toolbox=q("palette").querySelector(".palette-heading");
function checkView(category) {
  assert.deepEqual(headings(),category?[category]:index);
  assert.deepEqual(open(),category?[category]:[]);
  assert.equal(quick.hidden,!!category);
  assert.equal(toolbox.hidden,!!category);
  for(const id of index) {
    assert.equal(toggle(id).getAttribute("aria-expanded"),String(id===category));
    assert.equal(toggle(id).querySelector(".palette-back").hidden,id!==category);
  }
}
checkView();
const initial=app.input.tool;
for(const id of index){
  toggle(id).dispatch("click");
  checkView(id);
  list(id).scrollTop=130;
  app.palette.refresh();
  assert.equal(list(id).scrollTop,130);
  toggle(id).dispatch("click");
  checkView();
  toggle(id).dispatch("click");
  assert.equal(list(id).scrollTop,0);
  q("palette").dispatch("keydown",{key:"Escape"});
  checkView();
  assert.equal(app.input.tool,initial);
}
toggle("land").dispatch("click");
const cash=w.cash;
let x=6;
for(const id of ["R","C","I"]) for(const density of [1,3]) {
  const b=zone(id,density),name=(density===1?"Light":"Heavy")+" "+({R:"Residential",C:"Commercial",I:"Industrial"})[id];
  const old=app.input.density;
  b.dispatch("pointerenter");
  assert.ok(textOf(q("cost")).includes(name));
  assert.equal(app.input.density,old);
  b.dispatch("click");
  b.dispatch("pointerleave");
  assert.equal(app.input.density,density);
  assert.deepEqual(pressed(),[b]);
  assert.match(textOf(q("density")),density===1?/Light zoning/:/Heavy zoning/);
  point("down",x);
  point("move",x+1);
  point("up",x+1);
  assert.equal(ops.at(-1).density,density);
  for (const t of [x,x+1]) {
    assert.equal(w.zone[t+10*w.w],ZONE[id]);
    assert.equal(w.maxTier[t+10*w.w],density);
  }
  x+=3;
}
assert.equal(w.cash,cash-4*(5+8+8));
key("1");
assert.deepEqual(pressed(),[zone("R",3)]);
point("down",x);
key("h");
assert.deepEqual(pressed(),[zone("R",1)]);
point("up",x);
assert.equal(ops.at(-1).density,1);
key("2");
assert.deepEqual(pressed(),[zone("C",1)]);
key("3");
assert.deepEqual(pressed(),[zone("I",1)]);

// Opening the other tree menu keeps the current tool and a single
// pressed control. A number key always reveals the matching group.
for (const id of ["land","parks"]) {
  if (list(id).hidden) {
    toggle(open()[0]).dispatch("click");
    toggle(id).dispatch("click");
  }
  const tree=tools(list(id)).find(b=>b.dataset.tool==="tree");
  tree.dispatch("click");
  assert.deepEqual(open(),[id]);
  assert.deepEqual(pressed(),[tree]);
  key("9");
  assert.deepEqual(open(),[id]);
}
toggle("parks").dispatch("click");
checkView();
assert.equal(app.input.tool,"tree");
assert.ok(textOf(toggle("parks")).includes("Tree"));
key("5");
checkView("transport");
assert.equal(textOf(toggle("parks")).includes("Tree"),false);
key("i");
checkView();
assert.equal(app.input.tool,"inspect");
key("6");
checkView("parks");
key("b");
checkView();
assert.equal(app.input.tool,"bulldoze");

for (const chapter of [0,1,2,3,4]) {
  w.flags.campaign={chapter};
  app.input.setTool("R",1);
  app.palette.refresh();
  for (const id of ["R","C","I"]) {
    assert.equal(zone(id,1).getAttribute("aria-disabled"),String(id!=="R" && chapter===0));
    assert.equal(zone(id,3).getAttribute("aria-disabled"),String(chapter<2));
  }
  zone("R",3).dispatch("click");
  assert.equal(app.input.density,chapter<2?1:3);
  if(chapter<2) {
    assert.equal(app.input.previewTool("C",3).refused,true);
    assert.deepEqual(pressed(),[zone("R",1)]);
  }
  app.palette.buttons.get("market").dispatch("click");
  assert.equal(app.input.tool,"market");
  assert.equal(app.input.density,1);
  key("h");
  assert.equal(app.input.tool,chapter<4?"market":"largeMarket");
  assert.equal(app.input.density,chapter<4?1:3);
  if(chapter===4) key("h");
  assert.equal(app.input.tool,"market");
  assert.equal(app.input.density,1);
}
console.log("Full-height toolbox, return navigation, scrolling, shortcuts, density drags, both Tree controls and campaign locks passed.");
