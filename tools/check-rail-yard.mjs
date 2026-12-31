// Construction, spending, persistence and moving stock use the same service.
import assert from "node:assert/strict";
import { createWorld, TERRAIN, CIVIC, civicAnchorOf, civicTiles } from "../js/sim/world.js";
import { apply, costOf, replay, undo } from "../js/sim/ops.js";
import { save, load, stateHash } from "../js/sim/save.js";
import { expandedCity } from "../js/sim/expand.js";
import { createRailLife } from "../js/rail-life.js";
import { commutePath, RIDE } from "../js/sim/fields.js";
import { yardInfo, yardLayout, GAP } from "../js/sim/rail-fleet.js";
import { art } from "../js/art/index.js";
import { buildingView } from "../js/art/building-view.js";
import { yardBed, railKey } from "../js/art/track-bed.js";
import { yardFront } from "../js/art/rail-yard.js";

// The rails have the same gauge at both gates and both neighboring
// track orientations. Only the middle track reaches either end.
for (const y of [0,144]) for (const d of [-2,2]) {
  assert.equal(yardBed(56+d,y,0,0),railKey(5,8+d,y,0,0));
  assert.equal(yardBed(37+d,y,0,0),null);
  assert.equal(yardBed(75+d,y,0,0),null);
}
const works=art.civic("railYard",7);
for(let t=0;t<4;t++) {
  const view=buildingView(works,t), wing=yardFront(works,t);
  const size=t%2 ? [9,7] : [7,9];
  assert.deepEqual(view.footprint,size);
  assert.deepEqual(wing.footprint,size);
  assert.equal(wing,yardFront(works,t));
  for(const s of [view,wing]) {
    const hi=art.hires(s,2);
    assert.deepEqual(hi.footprint,size);
    assert.ok(hi.anchor.every((px,i)=>Math.abs(px-2*s.anchor[i])<=2));
  }
}

const flat=()=>{
  const w=createWorld({seed:"Vanderbilt",w:64,h:64});
  w.terrain.fill(TERRAIN.GRASS);
  w.cash=25000;
  return w;
};
const tile=(x,y)=>y*64+x, site=tile(13,13), far=tile(19,21);
const yard={kind:"railYard",tx:13,ty:13};
const track={kind:"rail",tiles:Array.from({length:24},(_,i)=>tile(8+i,12))};
const platform=tx=>({kind:"station",tx,ty:12});
const order=(train,at=far)=>({kind:"railOrder",yard:at,train});
const bulldoze=(x,y)=>({kind:"bulldoze",x0:x,x1:x,y0:y,y1:y});
function build(w,op,cost) {
  const cash=w.cash;
  const result=apply(w,op);
  assert.ok(result.ok,result.reason);
  if (cost!=null) assert.equal(result.cost,cost);
  assert.equal(w.cash,cash-result.cost);
}
function denied(w,op) {
  const prev=stateHash(w), logged=w.log.length;
  const result=apply(w,op);
  assert.ok(!result.ok && result.reason);
  assert.equal(stateHash(w),prev);
  assert.equal(w.log.length,logged);
}

const w=flat();
assert.ok(!("railYards" in JSON.parse(save(w))));
denied(w,{...yard,tx:60});
const isolated=flat();
isolated.rail[tile(12,12)]=1;
build(isolated,yard);
assert.equal(yardInfo(isolated,site).connections,0); // diagonal contact
denied(isolated,order(-1));
for (const [x,y,across] of [[16,22,false],[12,16,true],[16,12,false],[22,16,true]]) {
  w.rail[tile(x,y)]=1;
  const plan=costOf(w,yard);
  assert.deepEqual(plan.yard.links,[tile(x,y)]);
  assert.equal(plan.yard.width,across ? 9 : 7);
  assert.equal(plan.tiles.length,63);
  w.rail[tile(x,y)]=0;
}

// Connect a break between two isolated platforms, then build directly
// over the same track. The normal commuter router must ride all nine tiles.
for (const across of [false,true]) {
  const city=flat();
  const at=k=>across ? tile(13+k,16) : tile(16,13+k);
  const stops=[-7,15];
  const line=Array.from({length:23},(_,j)=>at(j-7));
  build(city,{kind:"rail",tiles:line.filter((_,j)=>j<7 || j>15)});
  for (const k of stops) {
    const i=at(k);
    build(city,{kind:"road",tiles:[i+(across?64:1)]});
    build(city,{kind:"station",tx:i%64,ty:Math.floor(i/64)});
  }
  const journey=()=>commutePath(city,0,...stops.map(k=>at(k)+(across?64:1)));
  assert.equal(journey(),null);
  const layout=yardLayout(city,site);
  assert.equal(layout.width,across?9:7);
  build(city,yard,1200);
  const last=site+layout.width-1+(layout.height-1)*64;
  assert.equal(civicAnchorOf(city,last),site);
  assert.ok(layout.rails.every(i=>city.rail[i]===1));
  assert.equal(yardInfo(city,last).connections,2);
  const path=journey().path;
  assert.ok(layout.rails.every(i=>path.includes(i|RIDE)));
  assert.ok(undo(city).ok);
  assert.equal(journey(),null);
  build(city,{kind:"rail",tiles:layout.rails});
  build(city,yard);
  denied(city,{kind:"station",tx:16,ty:16});
  build(city,order(0,at(4)));
  const sim=createRailLife(city);
  const directions=new Set();
  let lastP=sim.list()[0].pose(0);
  for (let frame=0;frame<1600;frame++) {
    sim.update(.02);
    const p=sim.list()[0].pose(0);
    if (p.i===at(4)) {
      directions.add(Math.sign(across ? p.tx-lastP.tx : p.ty-lastP.ty));
      const items=[];
      sim.append(items,{x0:0,x1:63,y0:0,y1:63},1,false,false,frame%4);
      assert.ok(sim.passing(site));
      const engine=items.find(o=>o.sprite.tags.includes("engine"));
      assert.deepEqual(engine.footprint,(frame%2===1)!==across ? [9,7] : [7,9]);
    }
    lastP=p;
  }
  assert.ok(directions.has(1)&&directions.has(-1));
  assert.deepEqual(civicTiles(load(save(city)),last),civicTiles(city,last));
  build(city,bulldoze(16,16));
  assert.ok(layout.rails.every(i=>city.rail[i]===1 && !city.civic[i]));
  assert.ok(journey());
  assert.ok(undo(city).ok);
  assert.deepEqual(yardInfo(city,at(4)).running,[2]);
}
build(w,track);
build(w,yard,1200);
denied(w,yard);
assert.equal(w.civic[site],CIVIC.RAIL_YARD);
assert.equal(civicTiles(w,far).length,63);
for (const i of civicTiles(w,site)) assert.equal(civicAnchorOf(w,i),site);
build(w,platform(8));
denied(w,order(-1));
build(w,platform(31));
assert.deepEqual(yardInfo(w,far).running,[1]);
for (const t of [-2,1,.5,"0",undefined]) denied(w,order(t));
denied(w,order(-1,tile(12,13)));
const funds=w.cash;
w.cash=149;
denied(w,order(0));
denied(w,order(-1));
w.cash=funds;
w.flags.receivership=true;
denied(w,order(0));
w.flags.receivership=false;
const life=createRailLife(w);
for (const t of [0,-1,1,0]) build(w,order(t),t===-1?600:150);
life.refresh();
assert.deepEqual(life.yard(far).running,[3,2]);
assert.equal(life.info(track.tiles[0]).trains,2);
assert.equal(life.summary().cars,5);
assert.deepEqual(w.railYards[site],[2,2]);
const signature=stateHash(w), copy=load(save(w)), again=flat();
for (const entry of w.log) assert.ok(replay(again,entry).ok);
assert.equal(stateHash(again),signature);
assert.equal(stateHash(copy),signature);
const expanded=expandedCity(copy);
assert.deepEqual(yardInfo(expanded,21*expanded.w+19).running,[3,2]);
for (const cars of [[6],[0,0],[0,7],[1.5],[],[1,1,1,1,1,1,1]]) {
  const data=JSON.parse(save(w));
  data.railYards[site]=cars;
  assert.throws(()=>load(JSON.stringify(data)),/rail yard/);
}
for(let turn=0;turn<4;turn++) {
  const items=[];
  life.append(items,{x0:0,x1:63,y0:0,y1:63},2,turn%2,false,turn);
  const engines=items.filter(e=>e.sprite.tags.includes("engine"));
  assert.equal(engines.length,2);
  assert.notEqual(engines[0].tint,engines[1].tint);
  assert.equal(items.filter(e=>e.sprite.tags.includes("coach")).length,5);
}
const crossing=tile(19,12);
w.road[crossing]=1;
let last, crossed=false, clear=false;
for (let frame=0;frame<2400;frame++) {
  life.update(1/60);
  const positions=[];
  for (const train of life.list()) for(let k=0;k<=train.cars;k++) {
    const p=train.pose(k);
    assert.ok(w.rail[p.i] && Number.isFinite(p.tx));
    if (k) assert.ok(Math.abs(positions.at(-1)-p.tx-GAP)<1e-7);
    if (k===train.cars && p.i===crossing) {
      crossed=true;
      assert.ok(life.crossing(crossing));
    }
    positions.push(p.tx);
  }
  if (crossed && !life.crossing(crossing)) clear=true;
  assert.ok(positions[3]-positions[4]>1.6);
  if (last) assert.ok(positions.every((x,k)=>Math.abs(last[k]-x)<.07));
  last=positions;
}
assert.ok(crossed && clear);
w.road[crossing]=0;
assert.equal(stateHash(w),signature);
w.flooded[far]=1;
life.refresh();
assert.deepEqual(life.list().map(t=>t.cars),[1]);
denied(w,order(-1));
w.flooded[far]=0;
life.refresh();
assert.deepEqual(life.list().map(t=>t.cars),[3,2]);
build(w,bulldoze(19,12));
life.refresh();
assert.equal(life.summary().trains,0);
denied(w,order(0));
assert.ok(undo(w).ok);
life.refresh();
assert.deepEqual(life.yard(site).running,[3,2]);
build(w,bulldoze(19,21));
assert.equal(w.railYards[site],undefined);
assert.equal(createRailLife(w).summary().cars,1);
assert.ok(undo(w).ok);
assert.deepEqual(yardInfo(w,site).running,[3,2]);

// Two yards share one starter and can each modify the other yard's engine.
build(copy,{...yard,tx:22});
build(copy,order(1,tile(22,13)));
assert.deepEqual(yardInfo(copy,site).running,[3,3]);
for(let i=0;i<3;i++) build(copy,order(1));
denied(copy,order(1));
for(let i=0;i<4;i++) build(copy,order(-1));
denied(copy,order(-1));
assert.equal(yardInfo(copy,site).running.length,6);

// A legacy block with just two steps between its stops fits one engine
// at a time. Both engines must still take turns after a reload.
const short=flat();
for (const op of [track,yard,{...platform(8),span:1},{...platform(10),span:1}]) build(short,op);
build(short,order(-1),600);
build(short,order(0));
denied(short,order(0));
for (const town of [short,load(save(short))]) {
  const service=createRailLife(town), shown=new Set();
  assert.ok(service.yard(site).net.shifts);
  assert.deepEqual(service.yard(site).running,[2,1]);
  for (let frame=0;frame<400;frame++) {
    service.update(.05,frame/20);
    const active=service.list().filter(t=>t.inService);
    assert.equal(active.length,1);
    shown.add(active[0].index);
  }
  assert.equal(shown.size,2);
}
build(short,platform(31));
assert.ok(!yardInfo(short,site).net.shifts);
build(short,bulldoze(22,12));
assert.deepEqual(yardInfo(short,site).running,[2,1]);
assert.ok(yardInfo(short,site).net.shifts);
build(short,{kind:"rail",tiles:[tile(22,12)]});
assert.deepEqual(yardInfo(short,site).running,[2,1]);
// A shortened line can store coaches without preventing new departures.
const shortened=load(save(short));
build(shortened,order(0),150);
build(shortened,bulldoze(22,12));
assert.deepEqual(yardInfo(shortened,site).running,[2,1]);
assert.equal(yardInfo(shortened,site).fleet[0].cars,3);
build(shortened,order(-1),600);
build(shortened,order(2),150);
denied(shortened,order(0));
assert.deepEqual(yardInfo(shortened,site).running,[2,1,2]);
build(shortened,{kind:"rail",tiles:[tile(22,12)]});
assert.deepEqual(yardInfo(shortened,site).running,[3,1,2]);
// Even at the fleet limit a long line should allow every locomotive to
// run right through the yard before the leading train has to reverse.
{
  const city=createWorld({seed:"Manhattan Transfer",w:128,h:128});
  city.terrain.fill(TERRAIN.GRASS);
  city.cash=60000;
  const line=Array.from({length:100},(_,i)=>56*city.w+i+10);
  build(city,{kind:"rail",tiles:line});
  for (const tx of [10,33,85,109]) build(city,{kind:"station",tx,ty:56});
  const anchor=53*city.w+53;
  build(city,{...yard,tx:53,ty:53});
  for (let train=0;train<6;train++) {
    if (train) build(city,order(-1,anchor),600);
    for(let k=1;k<6;k++) build(city,order(train,anchor),150);
  }
  const service=createRailLife(city);
  assert.equal(service.summary().cars,36);
  const visited=new Set();
  for(let frame=0;frame<1600;frame++){
    service.update(.04);
    for(const train of service.list()) if (city.civic[train.pose(0).i]) visited.add(train.index);
  }
  assert.equal(visited.size,6);
}

// On a junction both trains must clear the switch before reversing. On
// a closed loop the trailing cars wrap through the start of the route.
for (const loop of [true,false]) {
  const map=flat();
  for (const op of [track,yard,platform(8),platform(31)]) build(map,op);
  if (loop) {
    // Take the bends beyond the platforms, leaving their sides clear.
    for(let y=2;y<=12;y++) map.rail[tile(7,y)]=map.rail[tile(32,y)]=1;
    for(let x=8;x<32;x++) map.rail[tile(x,2)]=1;
  } else {
    for(let y=1;y<12;y++) map.rail[tile(20,y)]=1;
    map.rail[tile(20,1)]=2;
  }
  for (const index of [-1,1,0,0]) build(map,order(index));
  const service=createRailLife(map), visited=new Set();
  assert.equal(service.yard(site).net.loop,loop);
  let previous=[];
  for(let frame=0;frame<4200;frame++) {
    service.update(.02);
    const points=[];
    for(const train of service.list()) for (let k=0;k<=train.cars;k++) {
      const p=train.pose(k), prev=previous[points.length];
      assert.ok(map.rail[p.i]);
      if (map.rail[p.i]===2) visited.add(p.i);
      if (prev) assert.ok(Math.hypot(p.tx-prev.tx,p.ty-prev.ty)<.08,"a car jumped at a junction or loop");
      for (const q of points) assert.ok(Math.hypot(q.tx-p.tx,q.ty-p.ty)>.54,"stock overlapped");
      points.push(p);
    }
    previous=points;
  }
  assert.equal(visited.size,loop?2:3);
}
console.log("Rail yards: 63-tile siting, two-way service and passenger routes, fleet orders, funding, capacity, shared service, loops, forks, reversals, crossings, closures, undo, replay, saves and expansion passed.");
