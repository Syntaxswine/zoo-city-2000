// node tools/check-utility-ui.mjs
import assert from "node:assert/strict";
import { installDom, stubApp, textOf } from "./dom-shim.mjs";
import { createWorld, TERRAIN, ZONE, civicTiles } from "../js/sim/world.js";
import { KNOBS } from "../js/sim/rules.js";
import { apply } from "../js/sim/ops.js";
import { refreshLast } from "../js/sim/tick.js";
import { createUI } from "../js/ui.js";
import { createInput } from "../js/input.js";
import { createPalette } from "../js/palette.js";
import { drawNearbyWater } from "../js/utility-overlay.js";
import { toScreen, HALF_H, HALF_W } from "../js/iso/iso.js";
import { viewTile } from "../js/iso/rotation.js";
import { art } from "../js/art/index.js";

const doc=installDom(["palette","status","overview","cityName","mode","goal","brief","goStart"]);
const q=s=>doc.querySelector(s), read=s=>textOf(q(s)), click=b=>b.dispatch("click");
const w=createWorld({w:64,h:64,seed:"Reservoir"});
w.terrain.fill(TERRAIN.GRASS);
w.road.fill(0);
w.rail.fill(0);
w.cash=100000;
const at=(x,y)=>x+w.w*y;
for(let x=1;x<=4;x++){
  const i=at(x,3);
  w.zone[i]=ZONE.R;
  w.tier[i]=w.maxTier[i]=1;
}
assert.equal(apply(w,{kind:"cemetery",tx:10,ty:3}).ok,true);
refreshLast(w);
const app=stubApp(w,{
  art,renderer:{pick:(x,y)=>[x,y],pickWalker:()=>null},
  walkers:{setCursor(){},list:()=>[]},
  setOverlay(id){ app.overlays=id; app.ui.overrideCoverage(); app.ui.refresh(); },
});
const canvas={addEventListener(){},focus(){},getBoundingClientRect:()=>({left:0,top:0})};
app.input=createInput(canvas,app);
app.ui=createUI(app);
app.palette=createPalette(app);
const tab=id=>{
  click(q("#tabs").children.find(b=>b.dataset.tab===id));
  return read("#tabBody");
};
const inspect=tile=>{
  app.ui.updateHover({tile,pinned:true});
  return read("#card");
};
const build=(kind,tx,ty)=>{
  const result=apply(w,{kind,tx,ty});
  assert.ok(result.ok,result.reason);
  app.ui.refresh();
};
assert.match(read(".utility-board"),/Water 0 of 40 tiles 40 short.*Power 0 of 40 tiles 40 short/);
assert.match(read(".utility-build"),/Add utilities.*§240/);
assert.match(read(".utility-dock"),/Water 0 of 40.*Power 0 of 40/);
assert.match(read(".palette-utilities"),/Water 0 of 40 Power 0 of 40/);
assert.match(inspect(at(2,3)),/Water out · Power out/);
assert.ok(q("#tools-utilities").hidden);
click(q(".utility-build"));
assert.equal(q("#tools-utilities").hidden,false);
assert.equal(w.cash,99700);
const kinds=["well","pump","coal","oil","wind","solar","nuclear"];
assert.deepEqual(q("#tools-utilities").children.map(b=>b.dataset.tool),kinds);
for(const kind of kinds){
  const spec=KNOBS.UTILITIES[kind], tool=app.palette.buttons.get(kind);
  const contents=textOf(tool);
  assert.match(contents,/<svg/);
  assert.ok(contents.includes("§"+KNOBS.COST[kind].toLocaleString("en-US")));
  assert.ok(contents.includes(spec.side+"×"+spec.side));
  assert.ok(contents.includes(spec.capacity.toLocaleString("en-US")+" "+spec.service+" tiles"));
  assert.ok(contents.includes("§"+spec.upkeep+"/yr"));
  assert.match(contents,/Land .*Pollution/);
  click(tool);
  assert.ok(read("#cost").includes("§"+KNOBS.COST[kind].toLocaleString("en-US")));
  assert.equal(app.ui.coverageTool,kind);
  assert.equal(q("#btnOverlay").value,"auto");
  assert.match(read("#banner"),/supplied Missing Source/);
  assert.equal(read("#banner").includes("Nearby water · 6 tiles"),kind==="well");
  if(spec.radius) assert.ok(read("#banner").includes(spec.radius+" tiles"));
}
app.camera.fit=true;
app.ui.refresh();
assert.equal(app.ui.coverageTool,kinds.at(-1));
app.camera.fit=false;
click(q(".utility-power"));
assert.equal(app.ui.coverageTool,null);
assert.equal(app.overlays,"off");
assert.equal(q("#banner").classList.contains("on"),false);
click(q(".utility-water"));
assert.equal(q("#btnOverlay").value,"water");
assert.match(read("#banner"),/Water supplied Missing Source/);
click(q(".utility-power"));
assert.equal(q("#btnOverlay").value,"power");
assert.match(read("#banner"),/Power supplied Missing Source/);
click(q(".utility-power"));
app.setOverlay("health");
app.input.setTool("coal");
assert.equal(app.ui.coverageTool,null);
assert.equal(q("#btnOverlay").value,"health");
assert.match(read("#banner"),/Health/);
app.setOverlay("water");
app.input.setTool("farm");
assert.equal(app.ui.coverageTool,"farm");
assert.doesNotMatch(read("#banner"),/Water supplied/);
app.setOverlay("off");
app.input.setTool("inspect");
build("well",1,1);
assert.match(read(".utility-board"),/Water 36 of 40 tiles 4 short/);
assert.match(read(".utility-build"),/§168/);
assert.match(inspect(at(1,1)),/Well.*Water · Online.*Serving 36 of 36 tiles/);
const cemetery=civicTiles(w,at(10,3));
const served=cemetery.find(i=>w.utilities.water.served[i]);
const missed=cemetery.find(i=>!w.utilities.water.served[i]);
assert.match(inspect(served),/Water on · Power out.*Water 32\/36 · Power 0\/36/);
assert.match(inspect(missed),/Water out · Power out.*Water 32\/36 · Power 0\/36/);
build("wind",10,10);
assert.match(inspect(at(11,11)),/Wind turbine.*Power · Online.*Serving 40 of 64 tiles.*Land \+3/);
assert.match(inspect(at(11,12)),/Utilities · Land \+3/);
assert.match(read(".utility-build"),/Add water.*§8/);
assert.match(tab("budget"),/water & power upkeep §48.*emergency water & power §8/);
build("pump",1,12);
assert.equal(q(".utility-build").hidden,true);
assert.match(read(".utility-board"),/Water 516 of 40 tiles 476 spare.*Power 64 of 40 tiles 24 spare/);
assert.match(inspect(missed),/Water on · Power on/);
w.flooded[at(11,11)]=1;
refreshLast(w);
app.ui.refresh();
assert.match(inspect(at(10,10)),/Offline · flooded.*Upkeep continues/);
assert.match(read(".utility-build"),/Add power.*§160/);
assert.match(read("#tabBody"),/water & power upkeep §156.*emergency water & power §160/);
// A first chapter city can add a turbine, but cannot yet build coal.
let focus;
w.flags.campaign={chapter:0};
app.palette.refresh();
for(const id of kinds) app.palette.buttons.get(id).focus=()=>{focus=id;};
click(q(".utility-build"));
assert.equal(focus,"wind");
delete w.flags.campaign;
app.palette.refresh();
build("coal",27,26);
assert.match(inspect(at(31,30)),/Coal plant.*Serving 40 of 640 tiles.*Land −50 · Pollution \+60/);
assert.doesNotMatch(read("#card"),/road access/);
assert.match(inspect(at(32,30)),/Utilities · Land −50 · Pollution \+60/);
const rules=tab("rules");
assert.match(rules,/Water & power.*no roads, pipes or wires.*§2 per tile.*§4 per tile/);
assert.match(rules,/Nuclear plant · 7×7 · §6,800.*2,400 power tiles/);
// Exercise the compact type used by a much larger city.
const real=w.utilities;
w.utilities={...real,power:{...real.power,supply:20360,demand:11895,shortage:0}};
app.ui.refresh();
assert.match(read(".utility-board"),/Power 20,360 of 11,895 tiles/);
assert.ok(q(".utility-power").classList.contains("dense"));
w.utilities=real;
// Clip the same square to the map on every rotation. The four outside
// vertices of the covered diamonds define its bounding box on screen.
for (let turn=0;turn<4;turn++) for (const [x,y] of [[0,0],[19,26],[63,60]]) {
  const points=[], point=(u,v)=>points.push([u,v]);
  const ctx={moveTo:point,lineTo:point,save(){},restore(){},setTransform(){},beginPath(){},closePath(){},stroke(){}};
  const project=(a,b)=>toScreen(...viewTile(w,a,b,turn));
  function trace(hover,tool,layer="off") {
    points.length=0;
    drawNearbyWater(ctx,w,hover,tool,layer,{z:1,tx:0,ty:0},project);
    return points.slice();
  }
  const drawn=trace({ghost:{ok:true,tx:x,ty:y}},"well");
  assert.equal(drawn.length,4);
  assert.deepEqual(trace({greenery:{kind:"fountain",sources:new Set([at(x,y)])}},"inspect"),drawn);
  assert.deepEqual(trace({ghost:{ok:false,tx:x,ty:y}},"well"),[]);
  assert.deepEqual(trace({ghost:{ok:true,tx:x,ty:y}},"pump"),[]);
  const bounds=a=>[Math.min(...a),Math.max(...a)];
  const xs=[], ys=[];
  for(let a=Math.max(0,x-6);a<=Math.min(w.w-1,x+6);a++)
    for(let b=Math.max(0,y-6);b<=Math.min(w.h-1,y+6);b++){
      const [u,v]=project(a,b);
      xs.push(u-HALF_W,u+HALF_W);
      ys.push(v,v+2*HALF_H);
    }
  assert.deepEqual(bounds(drawn.map(p=>p[0])),bounds(xs));
  assert.deepEqual(bounds(drawn.map(p=>p[1])),bounds(ys));
}
console.log("Utility UI passed. Meters, build tools, layers, partial service, breakdowns, site effects, budget and guide.");
