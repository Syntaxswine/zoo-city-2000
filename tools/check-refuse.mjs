// node tools/check-refuse.mjs
import assert from "node:assert/strict";
import { createWorld, CIVIC, ZONE, TERRAIN, ROAD, civicAnchorOf, civicTiles, civicSideOf } from "../js/sim/world.js";
import { apply, costOf, undo } from "../js/sim/ops.js";
import { computeFields } from "../js/sim/fields.js";
import { KNOBS } from "../js/sim/rules.js";
import { save, load, stateHash } from "../js/sim/save.js";
import { computeInfrastructure } from "../js/sim/progression.js";
import { previewDepot, truckPath } from "../js/sim/refuse.js";
import { createStreetLife } from "../js/street-life.js";
import { motorcar, HEADINGS } from "../js/art/motorcars.js";
import { collectionRound, truckBody } from "../js/collection.js";
import { citizenDefaults } from "../js/sim/citizens.js";

const w = createWorld({ seed:"Refuse", w:128, h:128 });
const at = (x,y) => x + w.w*y;
w.terrain.fill(TERRAIN.GRASS);
w.road.fill(0);
assert(apply(w,{kind:'road',tiles:Array.from({ length:81 },(_,i)=>at(i+1,25))}).ok);
w.roadsDirty = true;
computeFields(w);
const dump = { kind:"sanitation", tx:2, ty:16 }, depot = { kind:"garbage", tx:36, ty:23 };
const a = at(2,16), d = at(36,23);
const oldLV = w.lv.slice();
const before = stateHash(w);
assert.equal(costOf(w,dump).tiles.length,81);
assert.match(costOf(w,{...dump,tx:120}).reason,/fit/);
w.terrain[at(10,24)] = TERRAIN.WATER;
assert.equal(costOf(w,dump).tiles.length,0);
w.terrain[at(10,24)] = TERRAIN.GRASS;
assert(apply(w,dump).ok);
assert(undo(w).ok);
assert.equal(stateHash(w),before);
assert(apply(w,dump).ok);
assert.match(costOf(w,{...dump,tx:14}).reason,/one dump/i);
assert(w.lv[at(11,20)] < oldLV[at(11,20)], 'immediate impact while paused');
const tiles = civicTiles(w,a), saved = stateHash(w);
assert.equal(tiles.length,81);
const copy = load(save(w));
for (const i of tiles) {
  assert.equal(civicAnchorOf(copy,i),a);
  assert.equal(civicSideOf(copy,i),9);
}
assert.equal(stateHash(copy),saved);
assert(apply(w,{kind:"bulldoze",x0:10,y0:24,x1:10,y1:24}).ok);
assert(tiles.every(i=>!w.civic[i] && !w.civicSize[i]));
assert.equal(w.lv[at(11,20)],oldLV[at(11,20)],'demolition lifts the penalty before the next tick');
assert(undo(w).ok);
assert.equal(stateHash(w),saved);

computeFields(w);
assert.equal(w.infrastructure.refuse.penalty[at(11,20)],50);
assert.equal(w.infrastructure.refuse.penalty[at(20,20)],5);
assert.equal(w.infrastructure.refuse.penalty[at(21,20)],0);
assert(w.lv[at(11,20)] <= Math.max(0,oldLV[at(11,20)]-49));
assert.equal(w.lv[at(21,20)],oldLV[at(21,20)]);
const preview = previewDepot(w,depot.tx,depot.ty);
assert.equal(preview.get(at(68,25)),KNOBS.GARBAGE_STEPS);
assert.equal(preview.has(at(69,25)),false);
assert(apply(w,depot).ok);
const profile = () => w.infrastructure.refuse.depots.get(d);
assert.equal(profile().tip,at(10,25));
assert.equal([...preview.keys()].every(i=>w.infrastructure.covers.garbage[i]),true);

function house(x,y,n) {
  const home = at(x,y);
  w.zone[home]=ZONE.R; w.tier[home]=2;
  for(let i=0;i<n;i++) w.citizens.push({...citizenDefaults(),id:w.citizens.length+1,species:"pig",born:0,home});
}
house(68,26,10); house(69,26,8);
computeFields(w);
assert.equal(w.infrastructure.garbage,10,"a pickup at the exact limit, none beyond it");
assert.equal(profile().residents,10);
const servicedPollution=w.pol[at(68,26)];
for (const key of ["flooded","burning","rubble"]) {
  w[key][at(10,24)]=1;
  computeFields(w);
  assert.equal(w.infrastructure.sanitation,0,"one bad corner closes the whole tip");
  assert.equal(w.infrastructure.garbage,0);
  assert(w.pol[at(68,26)]>servicedPollution);
  assert.equal(w.infrastructure.refuse.penalty[at(11,20)],50,"even a closed dump is undesirable");
  w[key][at(10,24)]=0;
}
const bridge=at(15,25);
w.terrain[bridge]=TERRAIN.WATER;w.road[bridge]=ROAD.BRIDGE;
computeFields(w);
assert.equal(profile().connected,true);
assert(truckPath(w,profile().gate,profile().tip).includes(bridge));
w.flooded[bridge]=1;
computeInfrastructure(w);
assert.equal(profile().connected,false);
assert.equal(w.infrastructure.garbage,0);
assert.equal(previewDepot(w,40,23),null);
w.flooded[bridge]=0;
assert(apply(w,{kind:"bulldoze",x0:15,y0:25,x1:15,y1:25}).ok);
assert.equal(w.infrastructure.garbage,0);
assert.equal(truckPath(w,at(36,25),at(10,25)).length,0);
assert(undo(w).ok);
assert.equal(profile().residents,10);

// A shared run must never double-count residents or silently borrow the
// spare capacity of a far-away depot. A dump has no population ceiling.
house(49,26,1500);
computeInfrastructure(w);
assert.equal(w.infrastructure.sanitationShare,1);
assert.equal(w.infrastructure.garbage,750);
assert(apply(w,{...depot,tx:12}).ok);
assert.equal(w.infrastructure.garbage,750);
assert(apply(w,{...depot,tx:43}).ok);
assert.equal(w.infrastructure.garbage,1500);
assert.equal(w.infrastructure.refuse.dumps.get(a).residents,1500);

// Preserve 3×3 sanitation works in an old city, with their old offset
// bytes. Adjacent lots must not be consumed on load.
const legacy=load(save(copy));
for (const i of tiles) legacy.civic[i]=legacy.civicSize[i]=0;
for (let x=0;x<3;x++) for(let y=0;y<3;y++) {
  const i=at(2+x,22+y);
  legacy.civic[i]=x||y?CIVIC.PART:CIVIC.SANITATION;
  legacy.civicSize[i]=x||y?128|x|y<<2:3;
}
legacy.terrain[at(5,22)]=TERRAIN.TREE;
const old=load(save(legacy));
assert.equal(civicTiles(old,at(4,24)).length,9);
assert.equal(old.terrain[at(5,22)],TERRAIN.TREE);
assert.equal(old.infrastructure.counts.sanitation,1);

// The real motion controller uses the same dry streets. Exercise stops,
// loading, unloading, bridges, crossing priority, pause and road edits.
w.citizens.length=0;
for (const x of [12,43]) assert(apply(w,{kind:"bulldoze",x0:x,y0:23,x1:x,y1:23}).ok);
for (let x=37;x<45;x++) house(x,26,2);
computeFields(w);
const first=collectionRound(w,profile()), second=collectionRound(w,profile(),first.next);
assert.deepEqual([...first.route,...second.route].filter(p=>p.pickup).map(p=>p.i),profile().pickups);
let blocked = true;
const hash = stateHash(w);
const fleet=createStreetLife(w,i=>blocked && i===at(29,25));
const truck = () => fleet.list().find(c=>c.depot===d);
assert(truck());
const start=truck().pose;
fleet.update(0);
assert.equal(truck().pose,start);
const states = new Set();
let delivered=false, crossed=false, held=false;
for (let frame=0;frame<60*115;frame++) {
  fleet.update(1/60);
  const t=truck();
  assert(t && w.road[t.road.i],"the truck stays on a road");
  states.add(truckBody(t));
  if (t.unloading) {
    assert.equal(t.road.i,profile().tip);
    delivered=true;
  }
  if (t.road.i===bridge) crossed=true;
  if (blocked) {
    assert(t.road.i!==at(29,25));
    if (t.road.i===at(30,25) && t.wait>.3) { held=true; blocked=false; }
  }
}
assert(held && delivered && crossed);
assert.deepEqual([...states].sort(),["tipper-empty","tipper-full","tipper-lift","tipper-tip"]);
assert.equal(stateHash(w),hash);
w.flooded[bridge]=1;
computeInfrastructure(w);
fleet.refresh();
assert(!truck());
for (const model of states) for (const scale of [1,2,4]) for (let h=0; h<HEADINGS; h++) {
  const sprite=motorcar(model,h,scale);
  assert.equal(sprite,motorcar(model,h,scale));
  assert(sprite.rows.every(row=>row.length===sprite.w));
}
console.log("Refuse checks passed. Footprints, save compatibility, land value, access, capacity, real pickups, tipping, crossing stops and all 384 truck views.");
