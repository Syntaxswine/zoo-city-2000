import assert from "node:assert/strict";
import { createWorld, TERRAIN, ZONE, setTerrain } from "../js/sim/world.js";
import { ROSTER } from "../js/sim/events.js";
import { tick } from "../js/sim/tick.js";
import { apply, replay, undo, costOf } from "../js/sim/ops.js";
import { save, load, stateHash } from "../js/sim/save.js";
import { expandedCity } from "../js/sim/expand.js";
import { rides, commutePath, commuteTime, tileOf, WALK, siteRoadDist } from "../js/sim/fields.js";
import { railNetwork } from "../js/sim/rail-fleet.js";
import { rampMask, elevatedAnchor, platformTiles, upperMask } from "../js/sim/elevated.js";
import { createRailLife } from "../js/rail-life.js";
import { boulevardMap, section } from "../js/boulevards.js";
import { gateAt, operatingTrack } from "../js/sim/signals.js";
import { KNOBS } from "../js/sim/rules.js";
import { outsidePath } from "../js/sim/outside.js";
import { addGates } from "../js/art/level-gates.js";
import { art } from "../js/art/index.js";
import { railPaving } from "../js/art/rail-paving.js";
import { rasterize } from "../js/art/format.js";

const city=()=>{
  const w=createWorld({seed:"Rail junction"});
  w.cash=75000;
  w.terrain.fill(TERRAIN.GRASS);
  w.road.fill(0);
  w.rail.fill(0);
  return w;
};
const xy=i=>({tx:i%64,ty:Math.floor(i/64)});
const stop=(tile,upper=false)=>({kind:upper?"elevatedStation":"station",...xy(tile)});
const erase=i=>({kind:"bulldoze",x0:i%64,x1:i%64,y0:i>>6,y1:i>>6});
function build(w,op,cost) {
  const amount=w.cash, preview=costOf(w,op), result=apply(w,op);
  assert.ok(result.ok,result.reason);
  assert.equal(preview.cost,result.cost);
  assert.equal(amount-w.cash,cost??preview.cost);
}
function checkTrip(w,a,b) {
  const trip=commutePath(w,0,a,b,100);
  assert.ok(rides(trip?.path),"no passenger train");
  assert.equal(commuteTime(trip.path)*WALK,trip.cost);
  for (let k=1;k<trip.path.length;k++) {
    const a=tileOf(trip.path[k-1]),b=tileOf(trip.path[k]);
    assert.equal(Math.abs(a%w.w-b%w.w)+Math.abs(Math.floor(a/w.w)-Math.floor(b/w.w)),1);
  }
}
assert.equal(KNOBS.COST.elevatedRail,3*KNOBS.COST.rail);
assert.equal(KNOBS.COST.elevatedStation,3*KNOBS.COST.station);
for (const vertical of [false,true]) {
  const at=(x,y)=>vertical?64*x+y:64*y+x;
  const line=(kind,x,y,n,across=true)=>({kind,tiles:Array.from({length:n},(_,k)=>at(x+(across?k:0),y+(across?0:k)))});
  for (const width of [2,3]) for (const railFirst of [false,true]) {
    const w=city(), track=line("rail",6,18,37), street=j=>line("road",21+j,7,30,false);
    if (railFirst) build(w,track);
    for(let j=0;j<width;j++) build(w,street(j),300);
    if (!railFirst) build(w,track,37*20);
    const strip=section(w,at(21,18),boulevardMap(w)[at(21,18)]);
    assert.equal(strip.length,width);
    for (const i of strip) assert.ok(w.rail[i]===1 && w.road[i]===1);
    assert.ok(undo(w).ok);
    build(w,railFirst ? street(width-1) : track);
    for (const x of [6,42]) build(w,stop(at(x,18)));
    const service=createRailLife(w);
    let first=false, cleared=false;
    for (let j=0;j<420;j++) {
      service.update(.04);
      const open=strip.map(i=>service.crossing(i));
      assert.equal(new Set(open).size,1,"unsynchronised boom gates");
      if (open[0]) first=true;
      if (first && !open[0]) cleared=true;
    }
    assert.ok(first && cleared);
    if (width===3) { apply(w,street(3)); assert.ok(!w.road[at(24,18)]); }
  }
  // The concrete slab is cosmetic. All nine tiles carry just one
  // structure, and the middle accepts both kinds of through traffic.
  for (const kind of ["road","rail"]) for (const first of [true,false]) {
    const w=city(), mid=at(30,29), under=line(kind,30,21,17,false);
    if (first) build(w,under);
    build(w,line("elevatedRail",21,29,21));
    build(w,stop(mid,true));
    if (!first) build(w,under);
    for (const i of under.tiles) assert.equal(w[kind][i],1);
    const copy=load(save(w));
    assert.equal(copy.elevated[mid],2);
    assert.equal(copy[kind][mid],1);
    build(w,erase(at(29,28)));
    assert.equal(w[kind][mid],1);
    assert.equal(w.elevated[mid],1);
    build(w,erase(mid));
    assert.equal(w[kind][mid],1);
    assert.equal(w.elevated[mid],0);
  }
  // Upper and lower routes cross on one tile. Riders may only change
  // trains at a real station and a street below stays continuously open.
  for (const upperFirst of [true,false]) {
    const w=city(), over=line("elevatedRail",7,22,39);
    if (upperFirst) build(w,over,2340);
    build(w,line("rail",25,8,38,false));
    for(const x of [29,30,31]) build(w,line("road",x,18,10,false));
    if (!upperFirst) build(w,over,2340);
    for (const y of [9,44]) {
      build(w,stop(at(25,y)));
      build(w,line("road",26,y,1));
    }
    for (const x of [10,41]) {
      const t=at(x,22);
      build(w,stop(t,true),900);
      for (const j of platformTiles(w,t)) assert.equal(elevatedAnchor(w,j),t);
      assert.equal(elevatedAnchor(w,at(x+2,22)),-1);
      build(w,line(x===10?"road":"footpath",x+1,26,1));
      assert.equal(siteRoadDist(w,t),3);
      assert.ok(!apply(w,line("road",x+1,vertical?23:21,1)).ok,"staircase must remain clear");
      assert.ok(!apply(w,line("rail",x-1,vertical?21:23,1)).ok);
      assert.ok(!apply(w,{kind:"tree",x0:t%64,x1:t%64,y0:t>>6,y1:t>>6}).ok);
    }
    const flyover=at(25,22), life=createRailLife(w), n=w.rail.length;
    assert.equal(life.summary().trains,2);
    assert.equal(life.summary().served,4);
    assert.notEqual(life.info(flyover,true).line,life.info(flyover).line);
    const graph=railNetwork(w);
    assert.notEqual(graph.links[flyover+n],graph.links[flyover]);
    checkTrip(w,at(11,26),at(42,26));
    checkTrip(w,at(26,9),at(26,44));
    assert.equal(commutePath(w,0,at(11,26),at(26,44),100),null);
    assert.equal(operatingTrack(w,at(30,22)),false);
    assert.equal(gateAt(w,at(30,22),0),0);
    const heights=new Set();
    for(let frame=0;frame<450;frame++){
      life.update(.04);
      assert.ok(!life.crossing(at(30,22)));
      for(const tr of life.list()) {
        const p=tr.pose(0);
        if(p.i===flyover) heights.add(p.liftY);
      }
    }
    assert.deepEqual([...heights].sort((a,b)=>a-b),[0,24]);
    const copy=load(save(w)),big=expandedCity(copy),again=city();
    assert.equal(stateHash(w),stateHash(copy));
    const compact=load(save(big,{compact:true}));
    assert.equal(stateHash(compact),stateHash(big));
    assert.equal(createRailLife(big).summary().trains,2);
    for (const entry of w.log) assert.ok(replay(again,entry).ok);
    assert.equal(stateHash(w),stateHash(again));
    build(w,erase(at(41,21)));
    assert.equal(w.elevated[at(41,22)],1);
    assert.ok(undo(w).ok);
    assert.equal(w.elevated[at(41,22)],2);
    build(w,erase(flyover));
    assert.equal(w.rail[flyover],1);
    assert.equal(w.elevated[flyover],0);
    assert.ok(undo(w).ok);
    assert.equal(w.elevated[flyover],1);
  }
  // Both directions of ramp must work in the same line. A crossing at
  // a different height is never a shortcut to the outside connection.
  const w=city();
  build(w,line("rail",5,24,10));
  build(w,line("elevatedRail",15,24,16));
  build(w,line("rail",31,24,10));
  for (const x of [6,39]) {
    build(w,stop(at(x,24)));
    build(w,line("road",x,23,1));
  }
  for (const x of [15,30]) {
    assert.ok(rampMask(w,at(x,24)));
    assert.equal(upperMask(w,at(x,24)),vertical?5:10);
    assert.ok(!apply(w,line("road",x,24,1)).ok);
  }
  checkTrip(w,at(6,23),at(39,23));
  const life=createRailLife(w), tr=life.list()[0];
  let last=tr.pose(0),sum=0;
  for (let j=0;j<2100;j++) {
    life.update(.02);
    const p=tr.pose(0);
    assert.ok(Math.hypot(p.tx-last.tx,p.ty-last.ty)<.09);
    assert.ok(Math.abs(p.liftY-last.liftY)<1.8);
    if (p.liftY>0 && p.liftY<24) sum++;
    last=p;
  }
  assert.ok(sum>45);
  // A yard placed after a viaduct can align with either raised end.
  for (const right of [false,true]) {
    const town=city(), site=at(23,24), x=right ? 32 : 22;
    build(town,line("elevatedRail",right ? 32 : 16,27,7));
    build(town,{kind:"railYard",...xy(site)});
    assert.ok(rampMask(town,at(x,27)));
    assert.deepEqual(railNetwork(town).yards.get(site).links,[at(x,27)]);
  }
  const v=city();
  v.outside=at(0,27);
  build(v,line("rail",0,27,10));
  build(v,line("elevatedRail",10,27,9));
  build(v,line("rail",19,27,22));
  build(v,{kind:"freightYard",...xy(at(26,24))});
  const path=outsidePath(v,at(26,24));
  assert.ok(path.includes(at(16,27)) && path.at(-1)===v.outside);
  build(v,erase(at(16,27)));
  assert.equal(outsidePath(v,at(26,24)),null);
}
for (const n of [1,2,3]) for(const t of [0,1,2,3]) for(const s of [1,2,4]) for(const p of [0,.5,1]) {
  const items=[];
  addGates(items,15,16,true,n,s,t,p,!!p,false);
  assert.equal(items.length,4);
  for(const item of items) rasterize(item.sprite.rows);
}
for (const edge of [0,5,10,15]) for (const scale of [1,2,4]) {
  const keys=[];
  for(const layer of [railPaving(2,edge),railPaving(2,edge,5),railPaving(2,edge,0,art.road(10,false))]) {
    const tile=scale===1?layer:art.hires(layer,scale);
    const cells=tile.rows.join("");
    assert.equal(cells.replaceAll(".","").length,1024*scale*scale);
    assert.doesNotMatch(cells,/[mnop]/,"no grass through the slab");
    rasterize(tile.rows);
    keys.push(cells);
  }
  assert.equal(new Set(keys).size,3);
}
// THE BEAVERS MAY FLOOD A STANDING STATION, AND THE CITY MUST STILL LOAD.
// The pond's site filter refuses the raised track itself but not the ground
// beside it, which carries no layer of its own. So a dam can put water under
// a platform. The loader used to reject that city ("Invalid elevated
// railway") although the game had made it: it saved, and was gone at the
// next session. Each map below has exactly one dam site, on the platform.
// East-west floods a stair corner; north-south floods plain platform ground.
for (const vertical of [false,true]) {
  const w=city(), at=(x,y)=>64*y+x, dam=ROSTER.find(e=>e.id==="beaverDam");
  const track=Array.from({length:21},(_,k)=>vertical ? at(29,21+k) : at(21+k,29));
  const mid=vertical ? at(29,30) : at(30,29);
  const source=vertical ? at(30,28) : at(28,30);                    // the one water tile
  const blocker=vertical ? at(32,28) : at(28,32);                   // closes the other site beside it
  const pond=vertical ? [at(30,29),at(31,29),at(30,30),at(31,30)] : [at(29,30),at(30,30),at(29,31),at(30,31)];
  const flooded=pond.filter(i=>platformTiles(w,mid).includes(i));
  build(w,{kind:"elevatedRail",tiles:track});
  build(w,stop(mid,true));
  build(w,{kind:"road",tiles:[blocker]});
  setTerrain(w,source,TERRAIN.WATER);
  assert.equal(flooded.length,2,"the only dam site covers two platform tiles");
  assert.equal(stateHash(load(save(w))),stateHash(w),"the dry station loads");
  assert.match(dam.fire(w),/built a DAM/);
  for (const i of pond) assert.equal(w.terrain[i],TERRAIN.WATER,"the pond is on the platform");
  assert.equal(w.elevated[mid],2,"the station stands over its pond");
  // Save, load, carry on: the flooded city is the same city.
  const copy=load(save(w));
  assert.equal(stateHash(copy),stateHash(w),"a flooded platform survives a reload");
  // Water is the ONLY thing a standing station forgives. A zone on the same
  // ground is still a city no tool can make, and the loader still says so
  // (with the zone test skipped for a standing station, the suite was green).
  for (const t of [flooded[0],platformTiles(w,mid).find(i=>!pond.includes(i) && i!==mid && !w.elevated[i] && !w.road[i])]) {
    const bad=load(save(w));
    bad.zone[t]=ZONE.R;
    assert.throws(()=>load(save(bad)),/Invalid elevated railway/,"a zone under a standing station does not load");
  }
  for (let n=0;n<6;n++) { tick(w); tick(copy); }
  assert.equal(stateHash(copy),stateHash(w),"and continues identically");
  const big=expandedCity(w);
  assert.equal(stateHash(load(save(big,{compact:true}))),stateHash(big),"the expanded copy loads too");
  // Water still refuses a NEW station, here and beside any other track.
  const next=vertical ? at(29,38) : at(38,29), beside=vertical ? at(30,38) : at(38,30);
  setTerrain(w,beside,TERRAIN.WATER);
  assert.match(apply(w,stop(next,true)).reason,/3×3 clear land/);
  // The flooded station can still be removed; the pond stays.
  build(w,erase(mid));
  assert.equal(w.elevated[mid],1);
  for (const i of pond) assert.equal(w.terrain[i],TERRAIN.WATER);
  assert.equal(stateHash(load(save(w))),stateHash(w));
  assert.match(apply(w,stop(mid,true)).reason,/3×3 clear land/,"and cannot be rebuilt on water");
}
console.log("Elevated rail passed. Both axes, both build orders, four and six lanes, gates, platforms, flooded platforms, passenger routes, freight, ramps, undo, expansion and saves.");
