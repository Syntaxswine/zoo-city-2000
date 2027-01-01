// node tools/check-surfaces.mjs
import assert from "node:assert/strict";
import { createWorld, SURFACE, TERRAIN, ZONE, rebuildTreeCover, setTerrain, LARGE_SIDE } from "../js/sim/world.js";
import { KNOBS } from "../js/sim/rules.js";
import { apply, canPaint, costOf, replay, undo } from "../js/sim/ops.js";
import { post, yearlyFigures } from "../js/sim/budget.js";
import { expandedCity } from "../js/sim/expand.js";
import { save, load, exportSlot, stateHash } from "../js/sim/save.js";
import { tick } from "../js/sim/tick.js";
import { ROSTER } from "../js/sim/events.js";
import { beaverDams, beaverPondAt } from "../js/sim/beaver-dams.js";
import { isPavedGround, plazaTiles } from "../js/sim/sidewalk.js";

const rect=(kind,x0,y0,x1=x0,y1=y0)=>({kind,x0,y0,x1,y1});
function build(w,op) {
  const result=apply(w,op);
  assert.ok(result.ok,op.kind+": "+result.reason);
  return result.cost;
}
function fresh(campaign=false) {
  const w=createWorld({seed:"Pavers",campaign});
  w.terrain.fill(TERRAIN.GRASS);
  rebuildTreeCover(w);
  w.road.fill(0);
  w.rail.fill(0);
  w.outside=-1;
  return w;
}

// All three brushes work with an empty treasury, even over trees.
// Every finish leaves existing trees and their shade in place.
{
  const w=fresh(true), i=12*w.w+14;
  assert.ok(w.surface instanceof Uint8Array && w.surface.every(v=>!v));
  setTerrain(w,i,TERRAIN.TREE);
  setTerrain(w,i+2,TERRAIN.TREE);
  post(w,"test",-w.cash);
  const ledger={...w.ledger};
  const shade=w.treeCover.slice(), initial=stateHash(w);
  assert.equal(shade[i+1],2);
  const dirt=rect("dirt",14,12), concrete=rect("concrete",15,12,14,12);
  assert.equal(build(w,dirt),0);
  assert.equal(w.terrain[i],TERRAIN.TREE);
  assert.equal(w.surface[i],SURFACE.DIRT);
  assert.ok(!apply(w,dirt).ok);
  assert.deepEqual(load(save(w)).treeCover,shade);
  assert.equal(build(w,rect("grass",14,12)),0);
  assert.deepEqual(w.treeCover,shade);
  assert.equal(stateHash(w),initial);
  build(w,dirt);
  const upkeep=yearlyFigures(w).upkeepYr, before=stateHash(w);
  assert.deepEqual(costOf(w,concrete).tiles,[i,i+1].map(i=>({i,cost:0,what:"concrete"})));
  assert.equal(build(w,concrete),0);
  assert.equal(w.cash,0);
  assert.deepEqual(w.ledger,ledger);
  assert.deepEqual(w.treeCover,shade);
  assert.equal(w.terrain[i],TERRAIN.TREE);
  assert.equal(w.terrain[i+2],TERRAIN.TREE);
  assert.equal(w.surface[i],SURFACE.CONCRETE);
  assert.ok(isPavedGround(w,i));
  assert.deepEqual(plazaTiles(w,14,12,15,12),[i+1]);
  assert.equal(costOf(w,{kind:"footpath",tiles:[i]}).cost,KNOBS.COST.footpath+KNOBS.COST.bulldozeTree);
  for (const compact of [true,false]) {
    const copy=load(save(w,{compact}));
    assert.equal(copy.terrain[i],TERRAIN.TREE);
    assert.equal(copy.surface[i],SURFACE.CONCRETE);
    assert.deepEqual(copy.treeCover,shade);
  }
  assert.equal(yearlyFigures(w).upkeepYr,upkeep);
  assert.equal(costOf(w,concrete).tiles.length,0);
  assert.ok(!apply(w,rect("tree",14,12)).ok);
  assert.ok(!apply(w,rect("tree",15,12)).ok);
  assert.ok(undo(w).ok);
  assert.equal(w.cash,0);
  assert.deepEqual(w.ledger,ledger);
  assert.equal(stateHash(w),before);
  assert.deepEqual(w.treeCover,shade);
  assert.equal(w.terrain[i],TERRAIN.TREE);
  assert.equal(w.surface[i],SURFACE.DIRT);
  assert.equal(w.surface[i+1],SURFACE.GRASS);
  for (const kind of ["concrete","dirt","grass"]) assert.equal(build(w,rect(kind,15,12)),0);
  assert.deepEqual(w.ledger,ledger);
  assert.equal(stateHash(w),before);
}

// Removing a mature tree closes its soil opening. Planting another one
// requires an explicit return to grass or dirt first.
{
  const w=fresh(), i=w.w*20+22;
  build(w,rect("tree",22,20));
  build(w,rect("concrete",22,20));
  assert.equal(w.treeCover[i-1],1);
  const city=expandedCity(w), j=LARGE_SIDE*20+22;
  assert.equal(city.surface[j],SURFACE.CONCRETE);
  assert.equal(city.terrain[j],TERRAIN.TREE);
  assert.equal(city.treeCover[j-1],1);
  build(w,rect("bulldoze",22,20));
  assert.equal(w.treeCover[i-1],0);
  assert.equal(w.surface[i],SURFACE.CONCRETE);
  assert.ok(!apply(w,rect("tree",22,20)).ok);
  assert.ok(undo(w).ok);
  assert.equal(w.terrain[i],TERRAIN.TREE);
  build(w,rect("bulldoze",22,20));
  build(w,rect("grass",22,20));
  build(w,rect("tree",22,20));
  assert.equal(w.treeCover[i-1],1);
}

// A path can be refinished. The rest of a mixed drag skips occupied
// sites, including tents and the whole elevated platform footprint.
{
  const w=fresh(), y=18, row=y*w.w;
  const blocked=["road","rail","elevated","wall","cam","zone","tier","big","civic","burning","flooded","rubble"];
  blocked.forEach((field,x)=>{ w[field][row+x]=1; });
  w.footpath[row+12]=1;
  w.terrain[row+13]=TERRAIN.WATER;
  w.campers.push({tile:row+14,kind:"tent"});
  w.elevated[row+16]=2;
  w.surface[row+18]=SURFACE.CONCRETE;
  w.terrain[row+19]=99;
  const op=rect("concrete",21,y,-10,y);
  assert.deepEqual(costOf(w,op).tiles.map(t=>t.i),[row+12,row+20,row+21]);
  assert.equal(costOf(w,op).cost,0);
  for (let i=row;i<row+18;i++) assert.equal(canPaint(w,i),i===row+12);
  assert.equal(canPaint(w,row+18),true);
  assert.equal(canPaint(w,-1),false);
  assert.equal(canPaint(w,w.surface.length),false);
  for (const x of [1.5,"20",undefined,NaN,Infinity]) assert.equal(costOf(w,{...op,x1:x}).tiles.length,0);
  assert.equal(costOf(w,rect("dirt",w.w-1,w.h-1,1000,1000)).tiles.length,1);
  assert.equal(costOf(w,rect("dirt",w.w,y)).tiles.length,0);
}
{
  const w=fresh(), i=20*w.w+20;
  w.campers.push({tile:i+1,kind:"tent"});
  assert.equal(build(w,rect("concrete",20,20,22,20)),0);
  assert.equal(w.surface[i+1],SURFACE.GRASS);
  build(w,rect("dirt",20,20));
  w.campers.length=0;
  assert.equal(build(w,rect("tree",20,20,22,20)),2*KNOBS.COST.tree);
  assert.equal(w.surface[i],SURFACE.DIRT);
  assert.equal(w.terrain[i],TERRAIN.TREE);
  assert.equal(w.terrain[i+2],TERRAIN.GRASS);
}

// The original finish remains under every kind of construction.
{
  const w=fresh(), i=9*w.w+8;
  build(w,rect("concrete",8,9,15,9));
  const ops=["road","rail","footpath","wall","elevatedRail"].map((kind,k)=>({kind,tiles:[i+k]}));
  ops.push({...rect("zone",13,9),zone:ZONE.R},{kind:"park",tx:14,ty:9});
  for (const [k,op] of ops.entries()) {
    build(w,op);
    assert.equal(canPaint(w,i+k),op.kind==="footpath");
    assert.equal(w.surface[i+k],SURFACE.CONCRETE);
  }
  assert.deepEqual(costOf(w,rect("grass",8,9,14,9)).tiles.map(t=>t.i),[i+2]);
  const reloaded=load(save(w));
  assert.deepEqual(reloaded.surface,w.surface);
  build(reloaded,rect("bulldoze",8,9,14,9));
  assert.deepEqual(reloaded.surface,w.surface);
  assert.equal(costOf(reloaded,rect("grass",8,9,14,9)).tiles.length,7);
  assert.ok(!apply(reloaded,rect("bulldoze",8,9,15,9)).ok);
  assert.ok(undo(reloaded).ok);
  assert.deepEqual(reloaded.surface,w.surface);
  assert.deepEqual(costOf(reloaded,rect("grass",8,9,14,9)).tiles.map(t=>t.i),[i+2]);
}

// Legacy towns have no extra field. A painted town round-trips through
// both encodings, expands at the correct stride and replays from its seed.
{
  const seed="Rosebank", w=createWorld({seed}), pristine=stateHash(w);
  assert.equal(Object.hasOwn(JSON.parse(save(w)),"surface"),false);
  assert.equal(stateHash(load(save(w))),pristine);
  const first=w.terrain.findIndex((t,i)=>i>=w.w && i%w.w<w.w-1 && canPaint(w,i) && canPaint(w,i+1));
  assert.ok(first>=0);
  const x=first%w.w, y=Math.floor(first/w.w);
  build(w,rect("dirt",x,y));
  assert.notEqual(stateHash(w),pristine);
  assert.ok(undo(w).ok);
  assert.equal(stateHash(w),pristine);
  build(w,rect("dirt",x,y));
  build(w,rect("concrete",x+1,y));
  tick(w);
  const city=expandedCity(w), at=y*LARGE_SIDE+x;
  assert.equal(city.surface[at],SURFACE.DIRT);
  assert.equal(city.surface[at+1],SURFACE.CONCRETE);
  assert.equal(city.surface.filter(Boolean).length,2);
  const compact=save(city,{compact:true}), sparse=JSON.parse(compact);
  assert.deepEqual(sparse.tileEdits.surface,[at,1,at+1,2]);
  assert.deepEqual(JSON.parse(exportSlot(compact)),JSON.parse(save(city)));
  assert.equal(stateHash(load(compact)),stateHash(city));
  sparse.tileEdits.surface[1]=257;
  assert.throws(()=>load(JSON.stringify(sparse)),/Invalid surface/);
  build(city,rect("grass",x+1,y));
  assert.ok(undo(city).ok);
  const copy=createWorld({seed});
  for (const entry of city.log) {
    while (copy.tick<entry.t) tick(copy);
    assert.ok(replay(copy,entry).ok,entry.op.kind);
  }
  assert.equal(stateHash(copy),stateHash(city));
  const large=createWorld({seed,w:LARGE_SIDE,h:LARGE_SIDE});
  const legacy=JSON.parse(save(large,{compact:true}));
  assert.ok(!("surface" in legacy) && !("surface" in legacy.tileEdits));
  build(large,rect("dirt",0,0,LARGE_SIDE-1,LARGE_SIDE-1));
  const dense=save(large,{compact:true});
  assert.ok(Array.isArray(JSON.parse(dense).surface));
  assert.equal(stateHash(load(dense)),stateHash(large));
}

// Beavers can still build their pond on painted land. The permanent
// shoreline must survive a reload without paint on the new water.
{
  const w=fresh(), i=28*w.w+24;
  setTerrain(w,i,TERRAIN.WATER);
  build(w,rect("concrete",21,25,27,31));
  const line=ROSTER.find(e=>e.id==="beaverDam").fire(w);
  assert.ok(line);
  const water=[];
  for(let j=0;j<w.terrain.length;j++) if(w.terrain[j]===TERRAIN.WATER) water.push(j);
  assert.equal(water.length,5);
  assert.ok(water.every(j=>w.surface[j]===SURFACE.GRASS));
  assert.deepEqual(load(save(w)).surface,w.surface);
  const sites=beaverDams(w);
  assert.equal(sites.length,1);
  assert.equal(sites[0].face,sites[0].x>i%w.w ? 1 : 2,"Dam must face existing water");
  for (const j of water) assert.equal(beaverPondAt(w,j),j!==i);
  assert.deepEqual(beaverDams(load(save(w))),sites);
  const large=expandedCity(w);
  assert.deepEqual(beaverDams(load(save(large,{compact:true}))),sites);

  // Old games can recover the site from news. Keep that recovery
  // independent of rendering and preserve it when the log fills up.
  delete w.events.beaverDams;
  assert.deepEqual(beaverDams(w),[],"Plain water should never acquire a dam");
  w.events.log=[{id:"beaverDam",line,t:0}];
  const old=load(save(w));
  assert.deepEqual(beaverDams(old),sites);
  assert.equal(old.events.beaverDams,undefined,"Read-only lookup changed the game");
  tick(old);
  old.events.log=[];
  assert.deepEqual(beaverDams(load(save(old))),sites);
  old.events.beaverDams.push(null,{x:-1,y:1,face:0},{x:0,y:0,face:2});
  assert.deepEqual(beaverDams(old),sites);
}

// Validate raw numbers before a byte conversion could wrap or truncate.
{
  const w=fresh(), data=JSON.parse(save(w));
  const invalid=surface=>assert.throws(()=>load(JSON.stringify({...data,surface})),/Invalid surface/);
  for (const layer of [null,[],{},0,[1],Array(w.surface.length+1).fill(0)]) invalid(layer);
  const layer=Array.from(w.surface);
  for (const v of [3,-1,1.25,256,257,"1",null,false]) { layer[0]=v; invalid(layer); }
  layer[0]=SURFACE.CONCRETE;
  data.terrain[0]=TERRAIN.TREE;
  assert.equal(load(JSON.stringify({...data,surface:layer})).terrain[0],TERRAIN.TREE);
  data.terrain[0]=TERRAIN.WATER;
  invalid(layer);
  layer[0]=SURFACE.DIRT;
  invalid(layer);
}
console.log("Land brushes passed. Costs, trees, eligibility, construction, demolition, undo, save formats, validation, expansion and replay.");
