// node tools/check-plaza-ui.mjs
import assert from "node:assert/strict";
import {El, installDom, stubApp, textOf} from "./dom-shim.mjs";
import {createWorld, TERRAIN, ZONE, DECORATION, SURFACE} from "../js/sim/world.js";
import {pathTile, pathPreview} from "../js/path-tiles.js";
import {createHousehold, placeHousehold} from "../js/sim/citizens.js";
import {apply, undo} from "../js/sim/ops.js";
import {KNOBS} from "../js/sim/rules.js";
import {RIDE} from "../js/sim/fields.js";
import {art} from "../js/art/index.js";
import {createInput} from "../js/input.js";
import {createPalette} from "../js/palette.js";
import {createUI} from "../js/ui.js";
import {PLAZA_TOOLS, PLACE_TOOLS, GHOST_TOOLS, spriteForTool} from "../js/tools.js";

const doc=installDom(["palette","status","overview","cityName","mode","goal","brief","goStart"]);
const make=doc.createElement;
doc.createElement=tag=>{
  const node=make(tag);
  if (tag==="canvas") {
    const {tagName,children,classList,attrs}=new El(tag);
    Object.assign(node,{tagName,children,classList,attrs,setAttribute:El.prototype.setAttribute});
  }
  return node;
};
const q=s=>doc.querySelector(s), read=s=>textOf(q(s));
const w=createWorld({w:64,h:64,seed:"A bench beside the station"});
w.terrain.fill(TERRAIN.GRASS);
w.road.fill(0); w.rail.fill(0); w.cash=10000;
const at=(x,y)=>x+y*w.w;
const handlers={}, calls=[], walkers=[];
const app=stubApp(w,{
  art, walkers:{setCursor(){},list:()=>walkers},
  renderer:{pick:(x,y)=>[x,y],pickWalker:()=>null},
  doOp(op){
    const result=apply(w,op);
    assert.ok(result.ok,result.reason);
    calls.push(op);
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
const point=(type,x,y=15)=>handlers["pointer"+type]({button:0,clientX:x,clientY:y,preventDefault(){}});
const tap=x=>{point("down",x);point("up",x);};
const inspect=tile=>{app.ui.updateHover({tile,pinned:true});return read("#card");};
const ghost=()=>app.input.hover().ghost;
function shortcut(key,extra={}) {
  let handled=false;
  handlers.keydown({key,code:key,preventDefault(){handled=true;},...extra});
  return handled;
}
// Both menus and the keyboard lead to the same one-stroke Plaza tool.
{
  const plaza=app.palette.buttons.get("plaza");
  assert.match(textOf(plaza),/Plaza §5\/tile PgDn/);
  assert.ok(shortcut("PageDown"));
  assert.equal(app.input.tool,"plaza");
  for (const group of ["transport","parks"]) {
    q("#tools-"+group).children.find(b=>b.dataset.tool==="plaza").dispatch("click");
    assert.equal(app.input.tool,"plaza");
  }
  app.doOp({kind:"tree",x0:20,y0:20,x1:20,y1:20});
  app.doOp({kind:"footpath",tiles:[at(21,20)]});
  const cash=w.cash;
  point("move",21,20);
  assert.match(read("#cost"),/1 tile · Free upgrade/);
  point("down",20,20);
  point("move",22,21);
  assert.match(read("#cost"),/6 tiles.*§29.*Clears 1 tree.*1 paved free/);
  assert.equal(w.terrain[at(20,20)],TERRAIN.TREE);
  const drag=app.input.hover().drag;
  assert.equal(drag.tiles.length,6);
  assert.ok(drag.path && drag.surface==="concrete");
  const preview=pathPreview(w,drag);
  const sprites=drag.tiles.map(i=>pathTile(w,i,0,preview).sprite);
  point("up",22,21);
  assert.equal(calls.at(-1).kind,"plaza");
  assert.equal(w.cash,cash-29);
  assert.equal(w.terrain[at(20,20)],TERRAIN.GRASS);
  for (const [k,i] of drag.tiles.entries()) {
    assert.ok(w.footpath[i] && w.surface[i]===SURFACE.CONCRETE);
    assert.equal(pathTile(w,i,0).sprite,sprites[k]);
  }
  assert.ok(undo(w).ok);
  assert.equal(w.cash,cash);
  assert.equal(w.terrain[at(20,20)],TERRAIN.TREE);
  assert.ok(w.footpath[at(21,20)] && !w.footpath[at(22,20)]);
  assert.equal(w.surface[at(21,20)],SURFACE.GRASS);
}
app.doOp({kind:"concrete",x0:12,y0:15,x1:16,y1:15});
app.doOp({kind:"footpath",tiles:[11,12,13,14,15,17].map(x=>at(x,15))});
app.doOp({kind:"elevatedRail",tiles:[at(17,15),at(18,15),at(19,15)]});
assert.deepEqual(PLAZA_TOOLS,["bench","flowers","fountain"]);
assert.match(app.palette.buttons.get("bench").title,/longer walks.*rest or read.*waiting for a train/);
assert.deepEqual(q("#tools-parks").children.slice(5,11).map(b=>b.dataset.tool),["plaza","tree",...PLAZA_TOOLS,"park"]);
assert.match(read("#help"),/F3 Bench F4 Flower bed F6 Fountain/);
const prices=[12,8,40], labels=["Bench","Flower bed","Fountain"];
for (const [n,kind] of PLAZA_TOOLS.entries()) {
  const x=12+n, tile=at(x,15), button=app.palette.buttons.get(kind), key=["F3","F4","F6"][n];
  assert.ok(PLACE_TOOLS.includes(kind) && GHOST_TOOLS.includes(kind));
  assert.equal(button.getAttribute("aria-keyshortcuts"),key);
  assert.match(textOf(button),/<svg.*§/);
  assert.ok(textOf(button).includes(labels[n]+" §"+prices[n]));
  assert.match(button.title,/No upkeep.*mood.*land value/s);
  assert.doesNotMatch(button.title,/clearing costs extra/);
  assert.equal(shortcut(key,{target:{tagName:"INPUT",type:"text"}}),false);
  assert.equal(shortcut(key),true);
  assert.equal(app.input.tool,kind);
  // Bare ground, dirt path, unwalkable concrete and the elevated slab.
  for (const bad of [10,11,16,17]) {
    point("move",bad);
    assert.equal(ghost().ok,false);
    if (bad===17) assert.match(read("#cost"),/elevated/);
  }
  point("move",x);
  assert.deepEqual(ghost(),{kind,tx:x,ty:15,w:1,h:1,ok:true,plaza:true,sprite:art.decoration(kind)});
  const scope=app.input.hover().greenery;
  assert.equal(scope.kind,kind);
  assert.equal(read("#banner").includes("Nearby water · 6 tiles"),kind==="fountain");
  assert.equal(scope.values.size,8);
  assert.equal(scope.values.get(tile+w.w+1),KNOBS.LV_NATURE);
  assert.ok(!scope.values.has(tile));
  assert.ok(read("#cost").includes("§"+prices[n]));
  assert.match(read("#cost"),/mood.*land.*No upkeep/);
  const cash=w.cash;
  tap(x);
  assert.deepEqual(calls.at(-1),{kind,tx:x,ty:15});
  assert.equal(w.cash,cash-prices[n]);
  assert.equal(w.footpath[tile],1);
  assert.equal(w.decoration[tile],DECORATION[kind.toUpperCase()]);
  assert.equal(ghost().ok,false);
  assert.ok(!app.input.hover().greenery);
  assert.match(read("#cost"),/Bulldoze/i);
  const detail=inspect(tile);
  assert.ok(detail.includes(labels[n]+" · Paved sidewalk"));
  assert.equal(detail.includes("nearby water"),kind==="fountain");
  assert.match(detail,/Pedestrians only.*Bulldoze.*mood.*land/s);
  assert.doesNotMatch(detail,/Convert to Road|restore a dirt path/);
}
assert.match(inspect(at(15,15)),/1 decoration.*mood/);
const cash=w.cash;
app.palette.buttons.get("bench").dispatch("click");
point("move",15);
w.cash=0;
app.input.refreshCost();
assert.equal(ghost().ok,false);
assert.match(read("#cost"),/cannot afford/);
w.cash=cash;
app.input.setTool("grass");
point("move",12);
assert.match(read("#cost"),/Bulldoze|decoration/i);
app.input.setTool("road");
point("down",12);
assert.match(read("#cost"),/Bulldoze|decoration/i);
point("up",12);
app.input.setTool("bulldoze");
point("down",12);
assert.match(read("#cost"),/Remove 1 decoration.*Sidewalk stays/);
point("up",12);
assert.equal(w.decoration[at(12,15)],0);
assert.equal(w.footpath[at(12,15)],1);
assert.equal(w.cash,cash-KNOBS.COST.bulldoze);
assert.ok(undo(w).ok);
app.ui.refresh();
assert.match(inspect(at(12,15)),/Bench.*Paved sidewalk/);
app.input.setTool("inspect");
app.input.state.pinned=at(12,15);
assert.equal(app.input.hover().greenery.kind,"bench");
app.overlays="health";
assert.ok(!app.input.hover().greenery);
app.overlays="off";

// A pinned resident can sit down, read, and board within a single month.
const home=at(12,14);
w.zone[home]=ZONE.R; w.tier[home]=w.maxTier[home]=1;
const hh=createHousehold(w,"rabbit",1);
placeHousehold(w,hh,home);
const walker={citizen:hh.members[0],kind:"commuter",tile:at(12,15),tx:12.5,ty:15.5,
  trainWait:{station:at(12,17),tile:at(12,15)}};
walkers.push(walker);
app.input.setTool("inspect");
app.input.state.pinnedCitizen=walker.citizen;
const profile=()=>{app.ui.updateHover(app.input.hoverInfo());return read("#card");};
assert.match(profile(),/Age .*Mood .*Waiting for the train.*Scenic walk/);
walker.reading={i:walker.tile,phase:2};
assert.match(profile(),/Reading the paper while waiting for the train/);
assert.match(inspect(walker.tile),/Reading here/);
q("#card").querySelector(".personlink").dispatch("click");
assert.match(read("#card"),/Reading the paper/);
delete walker.reading;
assert.match(profile(),/Waiting for the train/);
assert.doesNotMatch(profile(),/Reading the paper/);
delete walker.trainWait;
walker.riding=true;
assert.doesNotMatch(profile(),/Reading the paper|Waiting for the train/);
assert.match(profile(),/on the train/i);
assert.doesNotMatch(inspect(walker.tile),/Reading here/);

// Follow a pedestrian off the train. The same walker and seat may show
// both kinds of break within a single stamp of the simulation clock.
const month=w.tick;
walker.riding=false;
walker.kind="stroller";
walker.reading={i:walker.tile,phase:0,resting:true};
assert.match(inspect(walker.tile),/Resting here/);
assert.doesNotMatch(read("#card"),/Reading here/);
const link=()=>q("#card").querySelector(".personlink");
link().dispatch("click");
assert.match(read("#card"),/Resting on a bench/);
assert.doesNotMatch(read("#card"),/the paper|waiting for the train|out for a stroll/i);
walker.reading.resting=false;
assert.match(profile(),/Reading the paper on a bench/);
assert.doesNotMatch(profile(),/Resting on a bench|waiting for the train/i);
delete walker.reading;
assert.match(profile(),/out for a stroll/i);
assert.doesNotMatch(profile(),/Reading the paper|Resting on a bench/);

// A pinned bench changes its label with the activity, but page turns
// should leave the focused person link alone.
walker.reading={i:walker.tile,phase:0,resting:true};
assert.match(inspect(walker.tile),/Resting here/);
walker.reading.resting=false;
assert.match(inspect(walker.tile),/Reading here/);
const readingLink=link();
walker.reading.phase=3;
inspect(walker.tile);
assert.equal(link(),readingLink);
readingLink.dispatch("click");
assert.match(read("#card"),/Reading the paper on a bench/);
walker.reading.resting=true;
assert.match(profile(),/Resting on a bench/);
assert.match(inspect(walker.tile),/Resting here/);
delete walker.reading;
assert.doesNotMatch(inspect(walker.tile),/Resting here|Reading here/);
assert.equal(link(),null);
assert.equal(w.tick,month);
// The inspector explains the priced walking portion, not the rail or car distance.
const resident = w.byId.get(walker.citizen);
resident.job=at(14,15);
for (const [path,label] of [
  [[at(12,15),at(13,15),at(14,15)],/Commute · On foot · 2 walking steps/],
  [[at(12,15),at(13,15),at(13,15)|RIDE,at(14,15)|RIDE,at(14,15)],/Commute · Train · 1 walking step\b/],
  [Object.assign([],{mode:"car",walkSteps:3}),/Commute · Car · 3 walking steps/],
]) {
  resident.path=path;
  inspect(walker.tile);
  assert.match(profile(),label);
}
resident.path=null;
resident.job=-1;
app.doOp({kind:"rail",tiles:[11,12,13].map(x=>at(x,16))});
app.doOp({kind:"station",tx:12,ty:16});
assert.match(inspect(at(11,16)),/Station plaza · 4 paved tiles/);
assert.match(inspect(at(14,15)),/Station entrance · This plaza connects to 1 station\./);
q("#tabs").children.find(b=>b.dataset.tab==="rules").dispatch("click");
assert.match(read("#tabBody"),/Pedestrian plazas.*Bench \(§12\).*Flower bed \(§8\).*Fountain \(§40\).*no upkeep.*Bulldoze once/s);
assert.match(read("#tabBody"),/longer walks.*rest or read the paper.*three connected sidewalk steps.*waiting passengers/);
assert.match(read("#tabBody"),/Choosing a commute.*nearest connected plaza edge.*visitor bay/);
for (const kind of PLAZA_TOOLS) assert.ok(spriteForTool(art,kind).w>0);
console.log("Plaza UI passed. Tools, prices, ghosts, protected paving, undo, inspection, train waits, resting and reading.");
