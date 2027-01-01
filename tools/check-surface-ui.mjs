// node tools/check-surface-ui.mjs
import assert from "node:assert/strict";
import {installDom, stubApp, textOf} from "./dom-shim.mjs";
import {createWorld, TERRAIN, ZONE, ROAD, SURFACE} from "../js/sim/world.js";
import {apply, undo} from "../js/sim/ops.js";
import {createInput} from "../js/input.js";
import {createUI} from "../js/ui.js";
import {createPalette} from "../js/palette.js";
import {BUILD_EDGE, GHOST_TOOLS, PLACE_TOOLS, SURFACE_TOOLS, spriteForTool} from "../js/tools.js";
import {art} from "../js/art/index.js";

const doc=installDom(["palette","status","overview","cityName","mode","goal","brief","goStart"]);
const q=s=>doc.querySelector(s), read=s=>textOf(q(s));
const w=createWorld({w:64,h:64,seed:"Enamel"});
w.terrain.fill(TERRAIN.GRASS);
w.road.fill(0); w.rail.fill(0); w.cash=-10;
const at=(x,y)=>x+y*w.w;
const a=at(9,10), b=at(11,10), c=at(9,11), road=at(10,10);
w.terrain[a]=w.terrain[b]=TERRAIN.TREE;
w.road[road]=ROAD.ROAD;
w.terrain[at(11,11)]=TERRAIN.WATER;
w.zone[at(10,11)]=ZONE.R;
const calls=[], handlers={};
const app=stubApp(w,{
  art, walkers:{setCursor(){},list:()=>[]},
  renderer:{pick:(x,y)=>[x,y],pickWalker:()=>null},
  doOp(op){
    calls.push(op);
    const result=apply(w,op);
    assert.ok(result.ok,result.reason);
    app.ui.refresh();
    return result;
  },
});
const canvas={
  addEventListener(k,fn){handlers[k]=fn;},
  focus(){}, setPointerCapture(){}, getBoundingClientRect:()=>({left:0,top:0}),
};
window.addEventListener=canvas.addEventListener;
app.input=createInput(canvas,app);
app.ui=createUI(app);
app.palette=createPalette(app);
const point=(type,x,y,extra={})=>handlers["pointer"+type]({button:0,clientX:x,clientY:y,preventDefault(){},...extra});
const drag=()=>app.input.hover().drag;
const tap=(x,y)=>{point("down",x,y);point("up",x,y);};
const inspect=tile=>{app.ui.updateHover({tile,pinned:true});return read("#card");};
function key(name,extra={}) {
  let prevented=false;
  handlers.keydown({key:name,code:name,preventDefault(){prevented=true;},...extra});
  return prevented;
}

assert.deepEqual(SURFACE_TOOLS,["grass","dirt","concrete"]);
assert.deepEqual(q("#tools-land").children.slice(0,4).map(b=>b.dataset.tool),[...SURFACE_TOOLS,"tree"]);
assert.ok(!GHOST_TOOLS.includes("bulldoze"));
assert.match(read("#help"),/F7 Grass F8 Dirt F9 Concrete/);
w.flags.campaign={chapter:0};
app.palette.refresh();
for (const [n,id] of SURFACE_TOOLS.entries()) {
  const button=app.palette.buttons.get(id), shortcut="F"+(n+7);
  assert.equal(button.getAttribute("aria-disabled"),"false");
  assert.equal(button.getAttribute("aria-keyshortcuts"),shortcut);
  assert.match(button.title,/Free · No upkeep.*drag a rectangle/);
  assert.doesNotMatch(button.title,/§|extra/);
  assert.match(textOf(button),/<svg.*Free/);
  if (id==="concrete") {
    assert.match(button.title,/before planting new trees/);
    assert.match(button.title,/Keeps existing trees.*exposed soil/);
  }
  assert.equal(spriteForTool(art,id).name,id+"-0");
  assert.ok(GHOST_TOOLS.includes(id) && !PLACE_TOOLS.includes(id));
  assert.equal(key(shortcut,{target:{tagName:"INPUT",type:"text"}}),false);
  assert.equal(key(shortcut,{ctrlKey:true}),false);
}
delete w.flags.campaign;
app.palette.refresh();

// Free surfaces still work with a negative balance, except in receivership.
assert.equal(key("F8"),true);
assert.match(read("#cost"),/Free/);
point("move",9,10);
assert.deepEqual(drag(),{tiles:[a],surface:"dirt",refused:false});
assert.equal(app.input.hover().ghost,null);
assert.match(read("#cost"),/1 tile · Free · Keeps 1 tree/);
w.flags.receivership=true;
app.input.refreshCost();
assert.ok(drag().refused);
tap(9,10);
assert.equal(calls.length,0);
w.flags.receivership=false;
app.input.refreshCost();
tap(9,10);
assert.equal(w.surface[a],SURFACE.DIRT);
assert.equal(w.terrain[a],TERRAIN.TREE);
assert.match(inspect(a),/Tree · Dirt/);
assert.deepEqual(drag(),{tiles:[],surface:"dirt",refused:false});
tap(9,10);
assert.equal(calls.length,1);
assert.equal(key("F7"),true);
tap(9,10);
assert.equal(w.surface[a],SURFACE.GRASS);
assert.equal(w.terrain[a],TERRAIN.TREE);

// Reverse drag covers two trees, one open square and three blocked tiles.
assert.equal(key("F9"),true);
point("move",10,10);
assert.deepEqual(drag(),{tiles:[road],surface:"concrete",refused:true});
assert.match(read("#cost"),/Paint open land or ordinary footpaths/);
tap(10,10);
assert.equal(calls.length,2);
point("down",11,11);
point("move",9,10);
assert.deepEqual(drag(),{tiles:[a,b,c],surface:"concrete",refused:false});
assert.match(read("#cost"),/3 tiles · Free · Keeps 2 trees · 3 skipped/);
point("up",9,10);
assert.deepEqual(calls.at(-1),{kind:"concrete",x0:11,y0:11,x1:9,y1:10});
assert.equal(w.cash,-10);
assert.deepEqual([a,b,c].map(i=>w.surface[i]),Array(3).fill(SURFACE.CONCRETE));
assert.equal(w.terrain[a],TERRAIN.TREE);
assert.equal(w.terrain[b],TERRAIN.TREE);
assert.match(inspect(a),/Tree · Concrete.*Exposed soil.*New trees need grass or dirt/);
assert.match(read("#cost"),/Already concrete · No change/);
assert.deepEqual(drag(),{tiles:[],surface:"concrete",refused:false});
assert.ok(undo(w).ok);
app.ui.refresh();
assert.equal(w.terrain[a],TERRAIN.TREE);
assert.equal(w.surface[a],SURFACE.GRASS);
assert.deepEqual(drag(),{tiles:[a],surface:"concrete",refused:false});

// A paid tool must still be refused. Concrete stays beneath later construction.
tap(9,11);
assert.match(inspect(c),/Concrete.*before planting trees/s);
app.input.setTool("tree");
point("move",9,11);
assert.equal(app.input.hover().ghost.ok,false);
assert.match(read("#cost"),/Repaint concrete with grass or dirt/);
point("move",8,11);
assert.equal(app.input.hover().ghost.ok,false);
w.cash=1000;
// Concrete blocks planting even with money in the treasury. A mixed
// rectangle charges for the one tree actually planted on open grass.
const attempts=calls.length;
point("move",9,11);
assert.equal(app.input.hover().ghost.ok,false);
tap(9,11);
assert.equal(calls.length,attempts);
assert.equal(w.terrain[c],TERRAIN.GRASS);
point("down",8,11);
point("move",9,11);
assert.deepEqual(drag().tiles,[at(8,11)]);
assert.match(read("#cost"),/1 new tree · §4 · 1 skipped/);
point("up",9,11);
assert.equal(w.cash,996);
assert.equal(w.terrain[at(8,11)],TERRAIN.TREE);
assert.equal(w.terrain[c],TERRAIN.GRASS);
app.doOp({kind:"road",tiles:[c]});
assert.match(inspect(c),/Ground underneath · Concrete/);
point("move",9,11);
assert.doesNotMatch(read("#cost"),/Repaint concrete/);
app.input.setTool("bulldoze");
tap(9,11);
assert.equal(w.road[c],ROAD.NONE);
assert.equal(w.surface[c],SURFACE.CONCRETE);
app.palette.buttons.get("dirt").dispatch("click");
tap(9,11);
assert.match(inspect(c),/Dirt.*plant trees/s);
app.input.setTool("tree");
tap(9,11);
assert.equal(w.terrain[c],TERRAIN.TREE);
assert.equal(w.surface[c],SURFACE.DIRT);

// Pave around the new tree. Filling paths keeps it, while an explicit
// single-tile path shows the clearing charge and creates a sidewalk.
const beforePaving=w.cash;
key("F9");
point("down",9,11);
point("move",9,12);
assert.match(read("#cost"),/2 tiles · Free · Keeps 1 tree/);
point("up",9,12);
assert.equal(w.cash,beforePaving);
assert.equal(w.terrain[c],TERRAIN.TREE);
app.input.setTool("tree");
point("move",9,11);
assert.match(read("#cost"),/tree already grows here/);
app.input.setTool("footpath");
point("down",9,11,{ctrlKey:true});
point("move",9,12,{ctrlKey:true});
assert.deepEqual(drag().tiles,[at(9,12)]);
assert.match(read("#cost"),/1 tile · §5 · 1 skipped/);
point("up",9,12);
assert.equal(w.footpath[c],0);
assert.equal(w.terrain[c],TERRAIN.TREE);
point("move",9,11);
assert.match(read("#cost"),/Paved sidewalk.*§9.*clears 1 tree/);
tap(9,11);
assert.equal(w.cash,beforePaving-14);
assert.match(inspect(c),/Paved sidewalk/);
assert.ok(undo(w).ok);
app.ui.refresh();
assert.match(inspect(c),/Tree · Concrete.*Exposed soil/);

// An ordinary path keeps its walking access through free changes of finish.
const path=at(15,12);
app.doOp({kind:"footpath",tiles:[path]});
const balance=w.cash;
for (const [shortcut,newGround,finish] of [
  ["F9",SURFACE.CONCRETE,"Paved sidewalk"],
  ["F8",SURFACE.DIRT,"Dirt footpath"],
  ["F9",SURFACE.CONCRETE,"Paved sidewalk"],
  ["F7",SURFACE.GRASS,"Dirt footpath"],
]) {
  key(shortcut);
  point("move",15,12);
  assert.deepEqual(drag().tiles,[path]);
  assert.match(read("#cost"),/1 tile · Free · 1 (paved sidewalk|dirt path)/);
  tap(15,12);
  assert.equal(w.cash,balance);
  assert.equal(w.surface[path],newGround);
  assert.equal(w.footpath[path],1);
  assert.ok(inspect(path).includes(finish));
  assert.doesNotMatch(inspect(path),/plant trees|before planting/);
}
const farmHint=app.palette.buttons.get("farm").title;
assert.ok(farmHint.includes(BUILD_EDGE), "Farm keeps the current road, parking and plaza access rules");
assert.match(farmHint,/tall grass.*one tile.*floodplain/i);
w.flags.campaign={chapter:0};
q("#tabs").children.find(b=>b.dataset.tab==="rules").dispatch("click");
assert.match(read("#tabBody"),/All three brushes are free and have no upkeep.*Concrete \(F9\) keeps existing trees.*exposed soil.*Bulldozing a building leaves/s);
assert.match(read("#tabBody"),/plaza skips trees.*regular Walking path line.*clears it/);
assert.ok(read("#tabBody").includes("Place it "+BUILD_EDGE+". At least one tile must be within three tiles of the river."));
assert.match(read("#tabBody"),/Tall grass marks the floodplain/);
const pond=at(22,25);
for(const j of [pond,pond+1,pond+w.w,pond+w.w+1]) w.terrain[j]=TERRAIN.WATER;
w.events.beaverDams=[{x:22,y:25,face:1}];
for(const j of [pond,pond+1,pond+w.w,pond+w.w+1]) assert.match(inspect(j),/Beaver pond/);
assert.doesNotMatch(inspect(at(11,11)),/Beaver pond/);
console.log("Ground brush and beaver pond UI checks passed.");
