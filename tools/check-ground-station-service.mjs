// node tools/check-ground-station-service.mjs
import assert from "node:assert/strict";
import { createWorld, TERRAIN, rebuildTreeCover } from "../js/sim/world.js";
import { apply } from "../js/sim/ops.js";
import { computeFields, commutePath, commuteTime, doorsOf, walkDoorsOf,
  siteRoadDist, served, RIDE, WALK } from "../js/sim/fields.js";
import { KNOBS } from "../js/sim/rules.js";
import { railNetwork } from "../js/sim/rail-fleet.js";
import { createRailLife } from "../js/rail-life.js";
import { load, save } from "../js/sim/save.js";

// The only entrances within reach are three steps from the outside ends.
// Reach is measured to the edge, the fare in walking time to the centre.
for (const ns of [false,true]) for (const way of ["road","footpath"]) {
  const w=createWorld({seed:"Orchard Street"});
  w.terrain.fill(TERRAIN.GRASS);
  w.road.fill(0);
  w.rail.fill(0);
  w.outside=-1;
  rebuildTreeCover(w);
  const at=(x,y=23)=>ns ? y+x*w.w : x+y*w.w;
  const build=op=>{
    const r=apply(w,op);
    assert.ok(r.ok,op.kind+" "+r.reason);
  };
  build({kind:"rail",tiles:Array.from({length:21},(_,k)=>at(10+k))});
  for (const x of [10,30]) {
    const i=at(x);
    build({kind:"station",tx:i%w.w,ty:Math.floor(i/w.w)});
    assert.equal(served(w,i),false);
  }
  const start=at(10,26), end=at(30,26);
  for (const i of [start,end]) build({kind:way,tiles:[i]});
  computeFields(w);
  const path=[start,at(10,25),at(10,24),at(10),at(11),
    ...Array.from({length:17},(_,k)=>at(12+k)|RIDE),
    at(29),at(30),at(30,24),at(30,25),end];
  const cost=8*WALK+18*KNOBS.RAIL_COST;
  function check(city) {
    const life=createRailLife(city);
    assert.equal(life.summary().stations,2);
    assert.equal(life.summary().served,2);
    assert.equal(life.summary().trains,1);
    for (const [center,door] of [[11,start],[29,end]]) for (const dx of [-1,0,1]) {
      const tile=at(center+dx);
      assert.equal(siteRoadDist(city,tile),3);
      assert.equal(served(city,tile),true);
      assert.deepEqual(doorsOf(city,tile),[door]);
      assert.deepEqual(walkDoorsOf(city,tile),[door]);
      assert.deepEqual(life.info(tile),life.info(at(center)));
      assert.ok(life.info(tile).accessible && life.info(tile).station);
    }
    const trip=commutePath(city,"rabbit",start,end);
    assert.equal(trip.cost,cost);
    assert.equal(commuteTime(trip.path),cost/WALK);
    assert.deepEqual([...trip.path],path);
    assert.deepEqual([...commutePath(city,"rabbit",end,start).path].reverse(),path);
  }
  check(w);
  // A spur beside the platform may not shortcut the line or add a stop.
  build({kind:"rail",tiles:[at(10,22),at(11,22),at(12,22)]});
  computeFields(w);
  const graph=railNetwork(w);
  assert.notEqual(graph.links[at(11,22)],graph.links[at(11)]);
  check(load(save(w)));
}
console.log("Station service passed on both axes with road and footpath entrances, boarding, return trips and reloads.");
