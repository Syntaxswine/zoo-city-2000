// node tools/check-goods-routes.mjs
import assert from "node:assert/strict";
import {createWorld,ROAD,PART,TERRAIN,ZONE} from "../js/sim/world.js";
import {computeOcclusion,crossable} from "../js/sim/reach.js";
import {computeRoadDist} from "../js/sim/fields.js";
import {apply,undo} from "../js/sim/ops.js";
import {KNOBS} from "../js/sim/rules.js";
import {goodsMap,goodsPath,goodsTrip} from "../js/sim/goods-routes.js";
import {outsidePath,outsideConnected,legacyOutside,roadExit,roadTarget,outsideLinks} from "../js/sim/outside.js";
import {freightDrive} from "../js/sim/rail-fleet.js";
import {save,load,toPlain,fromPlain} from "../js/sim/save.js";
import {expandedCity} from "../js/sim/expand.js";
import {makeRng} from "../js/sim/rng.js";

function town(n=64) {
  const w=createWorld({seed:"Depot",w:n,h:n});
  w.cash=90000;
  w.road.fill(0);
  w.rail.fill(0);
  w.terrain.fill(TERRAIN.GRASS);
  w.outside=-1;
  const at=(x,y)=>x+y*w.w;
  function settle() { computeOcclusion(w); computeRoadDist(w); }
  function road(x,y,X,Y) {
    for (let a=x;a<=X;a++) for (let b=y;b<=Y;b++) w.road[at(a,b)]=ROAD.ROAD;
  }
  function lot(x,y,z=ZONE.C) {
    const i=at(x,y);
    w.zone[i]=z;
    w.tier[i]=w.maxTier[i]=3;
    return i;
  }
  function place(kind,tx,ty) {
    const result=apply(w,{kind,tx,ty});
    assert.ok(result.ok,result.reason);
    return at(tx,ty);
  }
  return {w,at,road,lot,settle,place};
}

function continuous(w,trip,lane=[]) {
  const {path,pickup,drop}=trip;
  assert.equal(path.at(-1),path[0]);
  assert.ok(pickup>=0 && pickup<=drop && drop<path.length);
  for (let k=0;k<path.length;k++) {
    const i=path[k], j=path[k-1];
    assert.ok((w.road[i] || lane.includes(i)) && !w.flooded[i] && !w.burning[i] && !w.rubble[i]);
    if (k) {
      assert.equal(Math.abs(i%w.w-j%w.w)+Math.abs(Math.floor(i/w.w)-Math.floor(j/w.w)),1);
      assert.ok(crossable(w,i,j));
    }
  }
}

// Real and proposed 3×3 and 9×9 frontages, with both directions of stock transfer.
for (const side of [3,9]) {
  const {w,at,road,lot,settle,place}=town(128);
  const hub=at(5,10-side), range=side===3 ? KNOBS.DELIVERY_RANGE : KNOBS.WAREHOUSE_RANGE;
  road(0,10,127,10);
  road(127,11,127,127);
  w.start={tx:5,ty:10};
  const source=lot(16,11,ZONE.I), shop=lot(21,11);
  settle();
  const preview=goodsMap(w,hub,range,side);
  assert.equal(preview.doors.length,side);
  place(side===3 ? "delivery" : "warehouse",5,10-side);
  const map=goodsMap(w,hub);
  assert.deepEqual(map,preview);
  assert.equal(map,goodsMap(w,at(4+side,9)));
  w.traffic[at(127,125)]=1;
  assert.equal(map,goodsMap(w,hub),"A remote traffic edit should not rescan the district");
  const street=d=>at(Math.min(127,4+side+d),10+Math.max(0,4+side+d-127));
  assert.equal(map.roads.get(street(range)),range);
  assert.ok(!map.roads.has(street(range+1)));
  assert.deepEqual(goodsPath(map,source).at(-1),at(16,10));
  for (const [a,b] of [[hub,shop],[source,hub],[source,shop],[hub,roadExit(w)],[source,roadExit(w)]]) {
    const trip=goodsTrip(w,map,a,b);
    continuous(w,trip);
    assert.equal(trip.path[trip.pickup],a===hub ? trip.path[0] : map.curb.get(a));
    assert.equal(trip.path[trip.drop],b===hub ? trip.path[0] : map.curb.get(b) ?? b);
  }
  w.road[at(0,10)]=0;
  assert.equal(roadExit(w),-1);
  assert.equal(roadTarget(w),at(0,10));
  assert.equal(goodsTrip(w,goodsMap(w,hub),source,at(0,10)),null);
  w.road.fill(0);
  road(0,11,15,11);
  assert.deepEqual(goodsMap(w,hub).doors,[],"No driving across grass after a frontage edit");
}

// Nearest curb can belong to a different tile of the same industrial block.
{
  const {w,at,road,lot,settle,place}=town();
  road(0,10,60,10);
  for (let y=0;y<64;y++) w.terrain[at(4,y)]=TERRAIN.WATER;
  const farm=place("farm",5,8);
  const block=at(26,3);
  for (let y=0;y<2;y++) for (let x=0;x<2;x++)
    w.big[lot(26+x,3+y,ZONE.I)]=x || y ? PART|x|(y<<2) : 2;
  settle();
  const m=goodsMap(w,farm);
  assert.equal(m.range,KNOBS.WALK_GOODS);
  assert.equal(m.lots.get(block),20);
  assert.ok(!m.lots.has(block+w.w));
  assert.equal(m.curb.get(block),at(26,10));
  assert.deepEqual(goodsMap(w,block).doors,[at(26,10),at(27,10)]);
  w.wall[at(26,8)]=1;
  w.wallsDirty=true;
  assert.ok(!goodsMap(w,farm).lots.has(block));
}

// A hub on two disconnected streets cannot carry a truck between its doors.
{
  const {w,at,road,lot,settle,place}=town();
  road(2,10,40,10);
  road(2,6,40,6);
  const hub=place("delivery",5,7), source=lot(14,5,ZONE.I), shop=lot(14,11);
  settle();
  const map=goodsMap(w,hub);
  assert.ok(map.lots.has(source) && map.lots.has(shop));
  assert.equal(goodsTrip(w,map,source,shop),null);
  road(16,6,16,10);
  const trip=goodsTrip(w,goodsMap(w,hub),source,shop);
  assert.ok(trip.path.includes(at(16,8)));
  continuous(w,trip);
}

// Same-month traffic changes break distance ties. Closures always win.
{
  const {w,at,road,lot,settle,place}=town();
  road(2,10,40,10);
  const hub=place("delivery",5,7), source=lot(8,11,ZONE.I), shop=lot(22,11);
  const north=at(12,9), south=at(12,11), cut=at(16,10);
  w.road[at(12,10)]=0;
  road(11,9,13,9);
  road(11,11,13,11);
  w.wall[at(14,10)]=1;
  w.road[at(15,10)]=ROAD.BRIDGE;
  w.rail[at(17,10)]=1;
  settle();
  for (const [busy,free] of [[north,south],[south,north]]) {
    w.traffic[busy]=55;
    w.traffic[free]=0;
    const m=goodsMap(w,hub), trip=goodsTrip(w,m,source,shop);
    assert.ok(trip.path.includes(free) && !trip.path.includes(busy));
    assert.ok(goodsPath(m,shop).includes(free));
    continuous(w,trip);
  }
  for (const hazard of [w.flooded,w.burning,w.rubble]) {
    const old=goodsMap(w,hub);
    hazard[cut]=1;
    assert.equal(goodsPath(goodsMap(w,hub),shop),null);
    assert.equal(goodsTrip(w,old,source,shop),null);
    hazard[cut]=0;
    assert.ok(goodsPath(goodsMap(w,hub),shop));
  }
  const op=apply(w,{kind:"bulldoze",x0:16,x1:16,y0:10,y1:10});
  assert.ok(op.ok);
  assert.equal(goodsPath(goodsMap(w,hub),shop),null);
  undo(w);
  assert.ok(goodsPath(goodsMap(w,hub),shop));
}

// An export delivery enters the near gate, uses all seven private tiles,
// then returns to the original hub via public roads. No fleet is required.
for (const across of [true,false]) {
  const {w,at,road,lot,settle,place}=town();
  road(3,10,60,10);
  const hub=place("delivery",5,7), source=lot(14,11,ZONE.I);
  const track=k=>across ? at(k,15) : at(31,k), throat=across ? 37 : 21;
  if (across) road(27,11,36,11);
  else road(27,10,27,18);
  for (let k=throat;k<64;k++) w.rail[track(k)]=1;
  w.outside=track(63);
  const yard=place("freightYard",28,12);
  settle();
  const m=goodsMap(w,hub), g=freightDrive(w,yard);
  assert.deepEqual(m.gates.get(yard),g);
  assert.equal(m.curb.get(yard),g.entry);
  for (const origin of [source,hub]) {
    const trip=goodsTrip(w,m,origin,yard);
    continuous(w,trip,g.lane);
    const k=trip.drop;
    assert.deepEqual(trip.path.slice(k-4,k+5),[g.entry,...g.lane,g.exit]);
    assert.ok(g.lane.every(i=>!m.roads.has(i)));
  }
  for (const i of [g.entry,g.exit,g.lane[3]]) {
    w.flooded[i]=1;
    assert.ok(!goodsMap(w,hub).lots.has(yard));
    assert.equal(goodsTrip(w,m,source,yard),null);
    w.flooded[i]=0;
    assert.ok(goodsMap(w,hub).lots.has(yard));
  }
  const outbound=outsidePath(w,yard);
  assert.deepEqual(outbound,Array.from({length:64-throat+5},(_,k)=>track(throat-5+k)));
  assert.ok(outsideConnected(load(save(w)),yard));
  for (const i of [g.lane[3],track(throat),track(49),w.outside]) {
    w.burning[i]=1;
    assert.ok(!outsideConnected(w,yard));
    w.burning[i]=0;
    assert.ok(outsideConnected(w,yard));
  }
  // A side rail along the last track tile must not bypass a cut throat.
  w.rail[track(throat)]=0;
  const side=across ? 64 : 1;
  for (let k=throat-1;k<=throat+1;k++) w.rail[track(k)+side]=1;
  assert.equal(outsidePath(w,yard),null);
  w.rail[track(throat)]=1;
  assert.deepEqual(outsidePath(w,yard),outbound);
}

// Legacy saves have no automatic construction. A previously built edge
// rail is adopted, otherwise the marker points to untouched vacant land.
{
  const w=createWorld({seed:"Before the railway"});
  const data=toPlain(w);
  delete data.outside;
  delete data.rail;
  const old=fromPlain(data);
  assert.equal(old.outside,legacyOutside(old));
  assert.ok(old.outside>=0 && !old.rail.some(Boolean));
  assert.deepEqual(old.terrain,w.terrain);
  old.rail[20]=1;
  assert.equal(legacyOutside(old),20);
  assert.equal(fromPlain({...data,rail:[...old.rail]}).outside,20);
  old.rail.fill(0);
  old.outside=63+30*64;
  const larger=expandedCity(old);
  assert.ok(larger.outside>=0 && !larger.rail.some(Boolean),"An unbuilt exit stays unbuilt");
  old.rail[63*64]=1;
  old.outside=legacyOutside(old);
  const corner=expandedCity(old);
  assert.equal(corner.outside,63*128);
  assert.equal(corner.rail[corner.outside],1);
}

// The new outside connection uses a dry edge but never advances an RNG.
const edges=new Set(), roadEdges=new Set();
function inward(w,i) {
  return i<0 ? 0 : i%w.w===0 ? 1 : i%w.w===w.w-1 ? -1 :
    i<w.w ? w.w : i>=w.w*(w.h-1) ? -w.w : 0;
}
for (const n of [64,128]) for (let k=0;k<24;k++) {
  const seed="outbound-"+k, w=createWorld({seed,w:n,h:n});
  const rail=w.outside, road=roadExit(w), step=inward(w,rail);
  assert.ok(step && inward(w,road));
  edges.add(Math.sign(step)*(Math.abs(step)===1 ? 1 : 2));
  assert.deepEqual(outsideLinks(w),{roads:[road],rails:[rail]});
  assert.equal(w.rail.reduce((a,b)=>a+b,0),6);
  for (let j=0;j<6;j++) {
    const i=rail+j*step;
    assert.equal(w.rail[i],1);
    assert.equal(w.terrain[i],TERRAIN.GRASS);
    assert.ok(!w.road[i]);
    assert.ok(Math.max(Math.abs(w.start.tx-i%n),Math.abs(w.start.ty-Math.floor(i/n)))>=12);
  }
  assert.equal(w.rng.state,makeRng(w.seedNum^0x5a17).state);
  assert.equal(w.rngNames.state,makeRng(w.seedNum^0x9e37).state);
  if (!k) {
    assert.equal(createWorld({seed,w:n,h:n}).outside,rail);
    assert.equal(load(save(w)).outside,rail);
  }
  if (n===64 && !roadEdges.has(inward(w,road))) {
    roadEdges.add(inward(w,road));
    const expanded=expandedCity(w);
    assert.equal(inward(expanded,roadExit(expanded)),Math.abs(inward(w,road))===1 ?
      inward(w,road) : 2*inward(w,road));
    assert.ok(inward(expanded,expanded.outside) && expanded.rail[expanded.outside]);
    for (const layer of ["terrain","road","rail"]) for (let y=0;y<64;y++)
      assert.deepEqual(expanded[layer].slice(128*y,128*y+64),w[layer].slice(64*y,64*y+64));
    assert.ok(expanded.rail.reduce((a,b)=>a+b,0)<=12);
    assert.ok(expanded.road.filter(Boolean).length<=w.road.filter(Boolean).length+6);
  }
}
assert.equal(edges.size,4);
assert.equal(roadEdges.size,4);

// A dense walking district should fit comfortably in the bounded cache.
{
  const {w,at,road,lot,settle}=town(128);
  for (let i=0;i<128;i+=5) {
    road(i,0,i,127);
    road(0,i,127,i);
  }
  const sites=[];
  for (let y=0;y<128;y++) for (let x=0;x<128;x++)
    if (!w.road[at(x,y)] && (x+13*y)%36===0) sites.push(lot(x,y,ZONE.I));
  settle();
  const maps=sites.map(i=>goodsMap(w,i));
  assert.ok(maps.length>=250);
  sites.forEach((i,k)=>assert.equal(goodsMap(w,i),maps[k]));
}

console.log("Goods roads, round trips, yard gates, rail exports, saves and expansion passed.");
