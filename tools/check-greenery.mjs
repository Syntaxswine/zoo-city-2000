// node tools/check-greenery.mjs
import assert from "node:assert/strict";
import { createWorld, TERRAIN, ROAD, CIVIC, civicTiles } from "../js/sim/world.js";
import { apply, costOf } from "../js/sim/ops.js";
import { computeLandValue, computePollution } from "../js/sim/fields.js";
import { stateHash } from "../js/sim/save.js";
import { toScreen } from "../js/iso/iso.js";
import { viewTile } from "../js/iso/rotation.js";
import { createInput } from "../js/input.js";
import { greeneryScope, inspectGreenery, drawGreenery } from "../js/greenery.js";

function blank() {
  const world = createWorld({ seed: "Elm Street", w: 64, h: 64 });
  world.terrain.fill(TERRAIN.GRASS);
  world.road.fill(ROAD.NONE);
  world.cash = 20000;
  world.start = { tx: 52, ty: 52 };
  computeLandValue(world);
  return world;
}
const at = (x,y) => x + 64 * y;
const tree = (x, y, x1 = x, y1 = y) => ({ kind: "tree", x0: x, y0: y, x1, y1 });
const preview = (w,op) => greeneryScope(w, op.kind, costOf(w,op).tiles.map(t => t.i));

// No other sources or pollution, so every raw land-value point should
// appear in the simulated field at exactly the highlighted tiles.
for (const [op, count, bonus] of [
  [tree(8,8), 8, 3], [tree(0,0), 3, 3],
  [{kind:"park",tx:8,ty:8}, 81, 12], [{kind:"park",tx:0,ty:0}, 25, 12],
  [{kind:"largePark",tx:8,ty:8}, 169, 6], [{kind:"largePark",tx:61,ty:61}, 64, 6]
]) {
  const w = blank(), old = w.lv.slice(), before = stateHash(w);
  const scope = preview(w,op);
  assert.equal(stateHash(w), before);
  assert.equal(scope.values.size, count);
  assert.equal(scope.bonus, bonus);
  assert(apply(w,op).ok);
  computeLandValue(w);
  for (let i=0; i<w.lv.length; i++) assert.equal(w.lv[i] - old[i], scope.values.get(i) || 0);
  for (const i of scope.sources) assert.deepEqual(inspectGreenery(w,i), scope);
}

{
  const w = blank(), c = at(8,8);
  w.road[c] = ROAD.ROAD;
  w.terrain[c+1] = TERRAIN.WATER;
  const scope = preview(w,tree(9,9,7,7));
  assert.equal(scope.sources.size, 7);
  assert.equal(scope.values.get(c), 21);
  assert(!scope.sources.has(c) && !scope.sources.has(c+1));
  assert(apply(w, tree(9,9,7,7)).ok);
  computeLandValue(w);
  assert.equal(w.lv[c], 35 + 24, "all eight neighbors, including water");
  assert.equal(preview(w,tree(7,7,9,9)), null);
  assert.equal(inspectGreenery(w,c+1), null);
  assert(!inspectGreenery(w,c-1).values.has(c-1), "a tree excludes itself");
}

{
  const w = blank(), a = at(9,9);
  w.civic[a] = CIVIC.LARGE_PARK;
  for (const i of [a+1,a+64,a+65]) w.civic[i] = CIVIC.LARGE_PARK_PART;
  const old = inspectGreenery(w,a+65);
  assert.equal(old.sources.size,4);
  assert.equal(old.values.size,144);
  assert.deepEqual(old, inspectGreenery(w,a));
  assert.equal(old.values.get(at(15,15)),6);
  w.civic[at(12,12)] = CIVIC.PARK;
  w.civic[at(10,12)] = CIVIC.PARK;
  computeLandValue(w);
  assert.equal(w.lv[at(11,11)], 35 + 12 + 6, "one bonus per size");
}

// A continuous wall, a road gate running parallel, and one crossing it.
for (const direction of ["blocked","parallel","across"]) {
  const w = blank(), op = {kind:"largePark",tx:8,ty:8};
  for (let y=0; y<w.h; y++) w.wall[at(12,y)] = 1;
  if (direction !== "blocked") {
    w.road[at(12,9)] = ROAD.ROAD;
    w.road[direction === "parallel" ? at(12,10) : at(11,9)] = ROAD.ROAD;
  }
  w.wallsDirty = true;
  const occlusion = w.occl.slice(), before = w._reachGen;
  const scope = preview(w, op);
  assert.equal(scope.values.has(at(13,9)), direction === "across");
  assert.equal(w.wallsDirty, true);
  assert.equal(w._reachGen, before);
  assert.deepEqual(w.occl, occlusion);
  assert(apply(w, op).ok);
  computeLandValue(w);
  for (let i=0; i<w.lv.length; i++) assert.equal(scope.values.has(i), !!w._nearZoo[i]);
  for (const i of civicTiles(w,at(8,8))) assert.deepEqual(inspectGreenery(w,i),scope);
}

{
  const w = blank(), a = at(8,8);
  w.events.active.push({ id: "smogBank" });
  w.terrain[a] = TERRAIN.TREE;
  w.civic[at(14,8)] = CIVIC.PARK;
  w.civic[at(22,8)] = CIVIC.LARGE_PARK;
  computePollution(w);
  assert.deepEqual([...w.pol.slice(a,a+2)], [21,25]);
  assert.deepEqual([...w.pol.slice(a+6,a+10)], [13,17,21,25]);
  assert.equal(w.pol[a+14],25);
}

// The two touching tree sites share an edge. No line may cross the join,
// and all four camera directions must draw the same six perimeter edges.
for (let turns=0; turns<4; turns++) {
  const w = blank(), scope = preview(w,tree(0,0,1,0));
  const project = (x,y) => toScreen(...viewTile(w,x,y,turns));
  const ctx = {
    save(){}, restore(){}, setTransform(){}, fill(){}, closePath(){}, stroke(){},
    beginPath(){ this.lines=[]; }, moveTo(x,y){ this.last=[x,y]; },
    lineTo(x,y){ this.lines.push([this.last,[x,y]]); }
  };
  drawGreenery(ctx,scope,{z:1,tx:0,ty:0},project);
  assert.equal(ctx.lines.length,6);
  const [a,b] = project(0,0), [c,d] = project(1,0);
  for (const [[x,y],[u,v]] of ctx.lines) {
    assert.ok(x+u!==a+c || y+v!==b+d+32, "internal edge");
  }
}

// The input layer sends only a valid plan. Pinned scope survives leaving
// the canvas, but explicit layer changes, Fit, and citizen pins take priority.
{
  const handlers = {}, canvas = {addEventListener(k,fn){ handlers[k]=fn; }};
  const w = blank(), prior = globalThis.window;
  const app = {
    world:w, camera:{}, overlays:"off", walkers:{setCursor(){}},
    ui:{setTool(id){this.coverageTool=id;}, setCost(){}, flash(){}},
    art:{tree:()=>({}), civic:()=>({})},
  };
  globalThis.window = {addEventListener(){}};
  let input;
  try { input = createInput(canvas, app); }
  finally { if (prior === undefined) delete globalThis.window; else globalThis.window = prior; }
  const state = input.state;
  state.mouse.inside = true;
  state.hover = [7,7];
  input.setTool("tree");
  assert.equal(input.hover().greenery.values.size,8);
  assert.equal(input.hover().ghost.ok,true);
  state.drag = {ax:7,ay:7,bx:9,by:9};
  w.road[at(8,8)] = ROAD.ROAD;
  input.refreshCost();
  assert.equal(input.hover().greenery.sources.size,8);
  assert.equal(input.hover().greenery.values.get(at(8,8)),24);
  w.cash = 0;
  input.refreshCost();
  assert(!input.hover().greenery);
  w.cash = 20000;
  input.setTool("largePark");
  assert(!input.hover().greenery, "road inside footprint");
  w.road[at(8,8)] = ROAD.NONE;
  input.refreshCost();
  assert.equal(input.hover().greenery.values.size,169);
  assert(apply(w,{kind:"largePark",tx:7,ty:7}).ok);
  input.setTool("inspect");
  state.pinned = at(9,9);
  handlers.pointerleave();
  assert.equal(input.hover().greenery.values.size,169);
  app.ui.coverageTool = null;
  assert(!input.hover().greenery);
  app.ui.coverageTool = "inspect";
  app.overlays = "health";
  assert(!input.hover().greenery);
  app.overlays = "off";
  state.pinnedCitizen = 7;
  assert(!input.hover().greenery);
  app.camera.fit = {};
  assert.equal(input.hover(), null);
}
console.log("Greenery fields, footprint edges, park variants, rotation and input passed.");
