// node tools/check-ground-station.mjs
import assert from "node:assert/strict";
import { createWorld, TERRAIN, ZONE, rebuildTreeCover } from "../js/sim/world.js";
import { apply, costOf, replay, undo } from "../js/sim/ops.js";
import { groundStationAt, groundStationCenter, groundStationPlan } from "../js/sim/ground-station.js";
import { railNeighbour, rampMask, groundApproach } from "../js/sim/elevated.js";
import { expandedCity } from "../js/sim/expand.js";
import { load, save, stateHash } from "../js/sim/save.js";
import { yearlyFigures } from "../js/sim/budget.js";
import { KNOBS } from "../js/sim/rules.js";

const at=(x,y)=>x+y*64;
const point=(kind,i)=>({kind,tx:i%64,ty:i>>6});
const rect=(kind,i,j=i)=>({kind,x0:i%64,y0:i>>6,x1:j%64,y1:j>>6});
function fresh() {
  const w=createWorld({seed:"Tin Street"});
  w.terrain.fill(TERRAIN.GRASS);
  w.road.fill(0);
  w.rail.fill(0);
  w.outside=-1;
  rebuildTreeCover(w);
  return w;
}
function build(w,op) {
  const result=apply(w,op);
  assert.ok(result.ok,op.kind+" "+result.reason);
  return result.cost;
}
function line(ns=false) {
  const w=fresh();
  const pos=(k,q=0)=>ns ? at(20+q,20+k) : at(20+k,20+q);
  const tiles=[pos(0),pos(1),pos(2)], center=pos(1);
  build(w,{kind:"rail",tiles});
  return {w,pos,tiles,center};
}

const track=(w,tiles)=>tiles.map(i=>w.rail[i]);
function play(log) {
  const w=fresh();
  for (const e of log) assert.ok(replay(w,e).ok,e.op.kind);
  return w;
}

// A click anywhere in a short run builds the same stop. Charge and
// maintain one station, keeping the two outer rails on the books.
for (const ns of [false,true]) for (let k=0;k<3;k++) {
  const {w,tiles,center}=line(ns);
  const op=point("station",tiles[k]), cash=w.cash, upkeep=yearlyFigures(w).upkeepYr;
  const code=ns?2:1;
  const shape={center,anchor:tiles[0],axis:ns?"ns":"ew",tiles,width:ns?1:3,height:ns?3:1};
  const plan=costOf(w,op);
  assert.deepEqual(plan.station,shape);
  assert.equal(plan.cost,300);
  assert.deepEqual(plan.tiles,tiles.map(i=>({i,cost:i===center?300:0,what:"ground station"})));
  w.campers.push({kind:"tent",tile:tiles[(k+1)%3]});
  assert.ok(!apply(w,op).ok);
  w.campers.pop();
  assert.equal(build(w,op),300);
  assert.equal(w.cash,cash-300);
  assert.equal(yearlyFigures(w).upkeepYr-upkeep,KNOBS.UPKEEP_STATION_RAIL-KNOBS.UPKEEP_RAIL);
  assert.equal(w.log.at(-1).op.span,3);
  assert.deepEqual(track(w,tiles),[1,2,1]);
  assert.deepEqual(tiles.map(i=>w.groundStation[i]),[0,code,0]);
  for (const i of tiles) {
    assert.equal(groundStationCenter(w,i),center);
    assert.deepEqual(groundStationAt(w,i),shape);
    assert.equal(costOf(w,point("station",i)).tiles.length,0);
    assert.equal(costOf(w,{...point("station",i),span:1}).tiles.length,0);
  }
  assert.equal(stateHash(play(w.log)),stateHash(w));
  const copy=load(save(w));
  assert.equal(stateHash(copy),stateHash(w));
  const clear=rect("bulldoze",tiles[k]);
  assert.deepEqual(costOf(copy,clear).tiles.map(t=>t.i),tiles);
  assert.equal(build(copy,clear),3*KNOBS.COST.bulldoze);
  assert.deepEqual(track(copy,tiles),[1,1,1]);
  assert.equal(groundStationCenter(copy,center),-1);
  assert.equal(copy.groundStation[center],0);
  assert.ok(undo(copy).ok);
  assert.equal(stateHash(copy),stateHash(w));
  assert.equal(build(copy,rect("bulldoze",tiles[2],tiles[0])),3*KNOBS.COST.bulldoze);
  assert.deepEqual(track(copy,tiles),[1,1,1]);
  assert.ok(undo(w).ok);
  assert.equal(w.cash,cash);
  assert.equal(JSON.parse(save(w)).groundStation,undefined);
  assert.deepEqual(track(w,tiles),[1,1,1]);
}

// A platform owns its ends even while they carry ordinary through rail.
for (const ns of [false,true]) {
  const {w,pos,tiles,center}=line(ns);
  build(w,{kind:"rail",tiles:Array.from({length:8},(_,k)=>pos(k+3))});
  build(w,point("station",center));
  for (let k=0;k<3;k++) {
    const i=tiles[k];
    const cross={kind:"road",tiles:[pos(k,-1),i,pos(k,1)]};
    assert.ok(!costOf(w,cross).tiles.some(t=>t.i===i));
    for (const op of [{kind:"wall",tiles:[i]},{kind:"footpath",tiles:[i]},
         {kind:"elevatedRail",tiles:[i]},rect("tree",i),rect("concrete",i),
         {...rect("zone",i),zone:ZONE.R},point("park",i)]) {
      assert.equal(costOf(w,op).tiles.length,0,op.kind);
    }
  }
  const yardKinds=["railYard","passengerStation","freightYard"];
  for (const kind of yardKinds) assert.equal(costOf(w,point(kind,pos(2,-3))).tiles.length,0);
  build(w,rect("bulldoze",center));
  for (const kind of yardKinds) assert.equal(costOf(w,point(kind,pos(2,-3))).tiles.length,63);
  build(w,{kind:"road",tiles:[pos(1,-1),center,pos(1,1)]});
  assert.ok(w.road[center]);
  assert.equal(costOf(w,point("station",tiles[0])).tiles.length,0);

  const second=line(ns).w;
  build(second,point("station",center));
  build(second,{kind:"elevatedRail",tiles:[pos(3,-1),pos(3),pos(3,1)]});
  assert.equal(costOf(second,point("elevatedStation",pos(3))).tiles.length,0);
  build(second,rect("bulldoze",tiles[2]));
  build(second,point("elevatedStation",pos(3)));
  assert.equal(costOf(second,point("station",center)).tiles.length,0);
}

// A later line beside a platform cannot form side switches or interfere
// with a legitimate ramp feeding the platform lengthwise.
for (const ns of [false,true]) {
  const {w,pos,center}=line(ns);
  build(w,point("station",center));
  build(w,{kind:"elevatedRail",tiles:[pos(-3),pos(-2),pos(-1)]});
  assert.equal(rampMask(w,pos(-1)),ns?4:2);
  build(w,{kind:"rail",tiles:[pos(0,1),pos(1,1),pos(2,1)]});
  assert.equal(rampMask(w,pos(-1)),ns?4:2);
  assert.equal(groundApproach(w,pos(0)),ns?1:8);
  assert.equal(railNeighbour(w,pos(0),pos(-1)),pos(-1)+w.rail.length);
  for (let k=0;k<3;k++) {
    assert.equal(railNeighbour(w,pos(k),pos(k,1)),-1);
    assert.equal(railNeighbour(w,pos(k,1),pos(k)),-1);
  }
  assert.equal(railNeighbour(w,center,pos(0)),pos(0));
  assert.equal(railNeighbour(w,center,pos(2)),pos(2));
  build(w,rect("bulldoze",center));
  assert.equal(railNeighbour(w,center,pos(1,1)),pos(1,1));
  assert.equal(rampMask(w,pos(-1)),0);
}

// Footprint axes are sparse in compact saves. Expansion changes the
// address stride but preserves center, wings and the original click.
for (const ns of [false,true]) {
  const {w,center,tiles}=line(ns);
  build(w,point("station",tiles[2]));
  const big=expandedCity(w);
  const shift=i=>Math.floor(i/w.w)*big.w+i%w.w;
  const json=save(big,{compact:true});
  const data=JSON.parse(json);
  assert.deepEqual(data.tileEdits.groundStation,[shift(center),ns?2:1]);
  const copy=load(json);
  assert.equal(stateHash(copy),stateHash(big));
  assert.deepEqual(groundStationAt(copy,shift(tiles[0])).tiles,tiles.map(shift));
  assert.equal(stateHash(play(big.log)),stateHash(big));
  data.tileEdits.groundStation[1]=257;
  assert.throws(()=>load(JSON.stringify(data)),/ground station/);
}

// Reject malformed raw values before packing bytes. Disasters after
// construction are legitimate and must survive a round trip.
{
  const {w,tiles,center}=line();
  build(w,point("station",center));
  const data=save(w);
  function bad(change) {
    const o=JSON.parse(data);
    change(o);
    assert.throws(()=>load(JSON.stringify(o)),/ground station/);
  }
  for (const v of [-1,2,3,257,1.25,"1",null]) bad(o=>o.groundStation[center]=v);
  bad(o=>o.groundStation.pop());
  bad(o=>o.rail[center]=1);
  bad(o=>o.rail[tiles[2]]=0);
  bad(o=>{
    // Two otherwise valid stations sharing the same end.
    o.groundStation[center+2]=1;
    o.rail[center+2]=2;
    o.rail[center+3]=1;
  });
  bad(o=>o.terrain[tiles[0]]=TERRAIN.WATER);
  for (const layer of ["road","wall","zone","civic","elevated"])
    bad(o=>(o[layer]??=new Array(w.rail.length).fill(0))[tiles[0]]=1);
  w.flooded[tiles[2]]=2;
  w.burning[tiles[0]]=1;
  assert.equal(stateHash(load(save(w))),stateHash(w));
}

// Before platforms had a direction byte, an untagged replay entry built
// just one stop and its removal took the rail with it.
{
  const {w,center,tiles}=line();
  const old={t:0,op:point("station",center)};
  const logs=[...w.log,old];
  const legacy=play(logs);
  assert.equal(old.op.span,undefined);
  assert.equal(groundStationCenter(legacy,tiles[0]),-1);
  assert.equal(groundStationCenter(legacy,center),center);
  assert.equal(groundStationAt(legacy,center),null);
  assert.equal(JSON.parse(save(legacy)).groundStation,undefined);
  const restored=load(save(legacy));
  assert.equal(stateHash(legacy),stateHash(restored));
  assert.equal(build(restored,rect("bulldoze",center)),KNOBS.COST.bulldoze);
  assert.deepEqual(track(restored,tiles),[1,0,1]);
  assert.ok(undo(restored).ok);
  assert.deepEqual(track(restored,tiles),[1,2,1]);
  build(w,{...old.op,span:1});
  assert.equal(w.log.at(-1).op.span,1);
  assert.equal(stateHash(w),stateHash(legacy));
}

// Two tracks and a bend do not make a three-tile platform. A row
// boundary must never look like a continuous horizontal line.
{
  const w=fresh();
  for (const tiles of [[at(7,6),at(8,6),at(8,7)],[at(62,7),at(63,7),at(0,8)]]) {
    build(w,{kind:"rail",tiles});
    for (const i of tiles) assert.ok(groundStationPlan(w,i).reason);
  }
}
console.log("Ground stations pass placement, protection, ramps, undo, saves, expansion and replay.");
