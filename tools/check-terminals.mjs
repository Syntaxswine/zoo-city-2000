// node tools/check-terminals.mjs
import assert from "node:assert/strict";
import { createWorld, CIVIC, TERRAIN, ZONE, civicAnchorOf, civicTiles } from "../js/sim/world.js";
import { apply, costOf, replay, undo } from "../js/sim/ops.js";
import { citizenDefaults } from "../js/sim/citizens.js";
import { KNOBS } from "../js/sim/rules.js";
import { save, load, stateHash } from "../js/sim/save.js";
import { createRailLife } from "../js/rail-life.js";
import { yardInfo } from "../js/sim/rail-fleet.js";
import { commutePath, commuteTime, computeStationDoors, asksAccess, siteRoadDist, served, doorsOf, nearestRoad,
  passable, rides, RIDE, WALK, tileOf } from "../js/sim/fields.js";

function fresh() {
  const w=createWorld({seed:"Express",w:64,h:64});
  w.terrain.fill(TERRAIN.GRASS);
  w.road.fill(0);
  w.cash=25000;
  return w;
}
const tile=(x,y)=>64*y+x, site=tile(18,18);
function build(w,op) {
  const funds=w.cash, result=apply(w,op);
  assert.ok(result.ok,op.kind+": "+result.reason);
  assert.equal(w.cash,funds-result.cost);
  return result.cost;
}
const platform=i=>({kind:"station",tx:i%64,ty:Math.floor(i/64)});
const raze=i=>({kind:"bulldoze",x0:i%64,x1:i%64,y0:Math.floor(i/64),y1:Math.floor(i/64)});

for (const across of [false,true]) for (const passenger of [true,false]) {
  const w=fresh(), kind=passenger ? "passengerStation" : "freightYard";
  // Along the through track, then across it. The yard spans [0,8] × [-3,3].
  const at=(k,q=0)=>across ? tile(18+k,21+q) : tile(21+q,18+k);
  const centre=at(4), corner=at(8,3), rails=Array.from({length:9},(_,k)=>at(k));
  const line=Array.from({length:31},(_,k)=>at(k-11));
  const start=at(-10,1), end=at(18,-1);
  build(w,{kind:"rail",tiles:passenger ? line : line.filter(i=>!rails.includes(i))});
  build(w,{kind:"road",tiles:[start,end]});
  build(w,platform(at(-10)));
  build(w,platform(at(18)));
  const op={kind,tx:18,ty:18};
  const plan=costOf(w,op);
  assert.deepEqual(plan.yard.rails,rails);
  assert.equal(plan.tiles.length,63);
  assert.equal(build(w,op),KNOBS.COST[kind]);
  const footprint=civicTiles(w,corner);
  assert.equal(footprint.length,63);
  assert.equal(w.civic[site],passenger ? CIVIC.PASSENGER_STATION : CIVIC.FREIGHT_YARD);
  for (const i of footprint) assert.equal(civicAnchorOf(w,i),site);
  for (const i of rails) assert.equal(w.rail[i],passenger && i===centre ? 2 : 1);
  assert.equal(costOf(w,platform(at(1))).tiles.length,0);
  const trip=(from,to)=>commutePath(w,"rabbit",from,to);
  const through=trip(start,end).path;
  assert.ok(rails.every(i=>through.includes(i|RIDE)),"through train interrupted");
  const road=at(2,-6);
  if (passenger) for (const i of footprint) {
    assert.ok(asksAccess(w,i));
    assert.ok(!served(w,i));
  }
  build(w,{kind:"road",tiles:[road]});

  if (passenger) {
    // The centre is far from any street. Its actual door is three tiles
    // from the nearest wall, with five more steps inside the concourse.
    assert.ok(w.roadDist[centre]>KNOBS.ROAD_REACH);
    for (const i of footprint) {
      assert.equal(siteRoadDist(w,i),3);
      assert.deepEqual(doorsOf(w,i),[road]);
      assert.ok(served(w,i));
    }
    const walk=[road,at(2,-5),at(2,-4),at(2,-3),at(3,-3),at(4,-3),at(4,-2),at(4,-1),centre];
    const ride=Array.from({length:13},(_,j)=>at(5+j)|RIDE);
    const path=[...walk,...ride,at(18),end];
    const outward=trip(road,end), inward=trip(end,road);
    assert.deepEqual([...outward.path],path);
    assert.deepEqual([...inward.path],path.slice().reverse());
    assert.ok(walk.every(i=>passable(w,i)) && rides(outward.path));
    assert.equal(outward.cost,9*WALK+14*KNOBS.RAIL_COST);
    assert.equal(inward.cost,outward.cost);
    assert.equal(commuteTime(outward.path),outward.cost/WALK);
    assert.equal(commutePath(w,"rabbit",road,centre,7),null);
    assert.equal(commutePath(w,"rabbit",road,centre,8).cost,8*WALK);

    // Four steps around a single wall are in range. Seven are too far.
    build(w,{kind:"wall",tiles:[at(2,-5)]});
    assert.deepEqual(nearestRoad(w,corner),{d:4,doors:[road]});
    assert.ok(footprint.every(i=>served(w,i)));
    assert.ok(trip(road,end) && !trip(road,end).path.includes(at(2,-5)));
    assert.ok(undo(w).ok);
    const barrier=[-1,0,1,2,3,4,5].map(x=>at(x,-5));
    build(w,{kind:"wall",tiles:barrier});
    assert.equal(nearestRoad(w,corner).d,7);
    assert.ok(footprint.every(i=>!served(w,i)));
    assert.equal(trip(road,end),null);
    assert.ok(undo(w).ok);
    assert.deepEqual(trip(road,end).path,outward.path);
    const flooded=load(save(w));
    for (const tile of barrier) flooded.terrain[tile]=TERRAIN.WATER;
    computeStationDoors(flooded);
    assert.ok(footprint.every(i=>!served(flooded,i) && !doorsOf(flooded,i).length));
    // Equal-distance entrances on both ends and both long walls.
    const doors=[at(-1,2),at(9,-2),at(3,-4),at(6,4)].sort((a,b)=>a-b);
    build(w,{kind:"road",tiles:doors});
    assert.deepEqual(doorsOf(w,site),doors);
    for (const door of doors) {
      const route=trip(door,centre);
      assert.equal(route.cost,(route.path.length-1)*WALK);
      assert.ok(route.path.slice(1,-1).every(i=>!w.rail[i]),"walked down the main track");
      assert.deepEqual([...trip(centre,door).path],[...route.path].reverse());
      for (let j=1;j<route.path.length;j++) {
        const a=tileOf(route.path[j-1]), b=tileOf(route.path[j]);
        assert.equal(Math.abs(a%64-b%64)+Math.abs(Math.floor(a/64)-Math.floor(b/64)),1);
      }
    }
    assert.ok(undo(w).ok);

    // Real saved jobs re-plan through the concourse. Traffic counts the
    // internal walk as well as the approach but omits the ridden tracks.
    const copy=load(save(w)), home=at(2,-7), job=at(18,-2);
    copy.zone[home]=ZONE.R; copy.zone[job]=ZONE.I;
    copy.tier[home]=copy.tier[job]=1;
    copy.citizens.push({...citizenDefaults(),id:1,species:"rabbit",home,job,born:-240,deathAge:900});
    const live=load(save(copy));
    assert.deepEqual(live.citizens[0].path,outward.path);
    assert.ok(walk.every(i=>live.traffic[i]===1) && ride.every(i=>!live.traffic[tileOf(i)]));
  } else {
    assert.ok(footprint.every(i=>!asksAccess(w,i) && !passable(w,i)));
    assert.equal(trip(road,end),null,"freight yard created a passenger platform");
  }

  build(w,{kind:"railOrder",yard:corner,train:0});
  build(w,{kind:"railOrder",yard:centre,train:-1});
  const life=createRailLife(w);
  assert.equal(life.summary().served,passenger ? 3 : 2);
  assert.equal(life.info(centre).station,passenger);
  assert.deepEqual(life.yard(corner).running,[2,1]);
  const hash=stateHash(w), copy=load(save(w)), again=fresh();
  for (const entry of w.log) assert.ok(replay(again,entry).ok);
  for (const city of [copy,again]) {
    assert.equal(stateHash(city),hash);
    assert.deepEqual(civicTiles(city,centre),footprint);
    assert.deepEqual(yardInfo(city,corner).running,[2,1]);
    assert.deepEqual(commutePath(city,"rabbit",road,end),trip(road,end));
  }
  build(w,raze(across ? centre : corner));
  assert.ok(footprint.every(i=>!w.civic[i]));
  assert.ok(rails.every(i=>w.rail[i]===1));
  assert.equal(w.railYards[site],undefined);
  assert.equal(trip(road,end),null);
  assert.deepEqual(trip(start,end).path,through);
  assert.ok(undo(w).ok);
  assert.equal(stateHash(w),hash);
  assert.deepEqual(yardInfo(w,centre).running,[2,1]);
  assert.equal(!!trip(road,end),passenger);
}
console.log("Passenger stations and freight yards passed in both orientations. Access, rides, stock, undo, saves and replay verified.");
