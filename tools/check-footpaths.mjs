// node tools/check-footpaths.mjs
import assert from "node:assert/strict";
import { createWorld, TERRAIN, ROAD, ZONE, USE, setTerrain, rebuildTreeCover, isWalkway } from "../js/sim/world.js";
import { apply, costOf, roadL, undo, replay } from "../js/sim/ops.js";
import { KNOBS } from "../js/sim/rules.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { commutePath, commuteTime, dial, doorsOf, motorDoorsOf, walkDoorsOf, edgeRoads,
  rides, served, siteRoadDist, computeFields, tileOf, WALK, RIDE } from "../js/sim/fields.js";
import { lotReport, lotScore } from "../js/sim/lots.js";
import { yearlyFigures } from "../js/sim/budget.js";
import { parkRoutes } from "../js/sim/parks.js";
import { strollPath } from "../js/sim/walks.js";
import { shopWithinRoad } from "../js/sim/wealth.js";
import { responseMap } from "../js/sim/response-routes.js";
import { goodsMap } from "../js/sim/goods-routes.js";
import { goodsRouteOpen, goodsTick } from "../js/sim/goods.js";
import { driveable } from "../js/sim/refuse.js";
import { expandedCity } from "../js/sim/expand.js";
import { save, load, stateHash, toPlain, fromPlain } from "../js/sim/save.js";
import { tick } from "../js/sim/tick.js";

const at=(x,y=10)=>x+y*64;
const point=(kind,x,y=10)=>({kind,x0:x,x1:x,y0:y,y1:y});
function town(campaign=false) {
  const w=createWorld({seed:"Garden walk",campaign});
  w.terrain.fill(TERRAIN.GRASS);
  w.road.fill(0);
  w.rail.fill(0);
  w.outside=-1;
  w.cash=100000;
  rebuildTreeCover(w);
  computeFields(w);
  function build(op) {
    const plan=costOf(w,op), money=w.cash, result=apply(w,op);
    assert.ok(result.ok,op.kind+" "+result.reason);
    assert.equal(result.cost,plan.cost);
    assert.equal(w.cash,money-result.cost);
    return result.cost;
  }
  function line(x,y,X,Y,kind="footpath") { return build({kind,tiles:roadL(w,x,y,X,Y)}); }
  function lot(x,y,z) {
    const i=at(x,y);
    w.zone[i]=z;
    w.tier[i]=w.since[i]=1;
    return i;
  }
  return {w,build,line,lot};
}

// Available in the first chapter. Paths are cheap, carry no upkeep and
// never double-charge a repeated square or the existing road at a crossing.
{
  const {w,build,line}=town(true);
  const cash=w.cash, bill=yearlyFigures(w).upkeepYr;
  setTerrain(w,at(4),TERRAIN.TREE);
  setTerrain(w,at(7),TERRAIN.WATER);
  const op={kind:"footpath",tiles:[-1,at(4),at(5),at(5),at(7),99999]};
  assert.equal(build(op),10+KNOBS.COST.bulldozeTree);
  assert.equal(w.terrain[at(4)],TERRAIN.GRASS);
  assert.equal(w.footpath[at(7)],0);
  assert.equal(yearlyFigures(w).upkeepYr,bill);
  assert.ok(undo(w).ok);
  assert.equal(w.cash,cash);
  assert.equal(w.terrain[at(4)],TERRAIN.TREE);
  assert.ok(!w.footpath.some(Boolean));
  assert.equal(line(9,10,14,10),30);
  const i=at(11);
  for (const other of [{...point("zone",11),zone:ZONE.R,density:1},point("tree",11),
    {kind:"rail",tiles:[i]},{kind:"wall",tiles:[i]},{kind:"camera",tiles:[i]},
    {kind:"fire",tx:11,ty:10},{kind:"fire",tx:11,ty:7}]) {
    assert.ok(!apply(w,other).ok);
  }
  build({...point("use",11),use:USE.PRED});
  assert.equal(w.use[i],USE.PRED);
  assert.equal(line(11,10,11,10,"road"),5);
  assert.ok(w.road[i] && !w.footpath[i]);
  assert.ok(undo(w).ok && w.footpath[i] && !w.road[i]);
  build(point("bulldoze",11));
  assert.ok(!w.footpath[i] && !w.use[i]);
  assert.ok(undo(w).ok && w.footpath[i] && w.use[i]===USE.PRED);
  assert.equal(costOf(w,{kind:"footpath",tiles:[i]}).cost,0);
  w.cash=0;
  assert.ok(!apply(w,{kind:"footpath",tiles:[at(15)]}).ok);
  assert.ok(!w.footpath[at(15)]);
}

// A pedestrian street can sustain a neighbourhood without admitting motor
// traffic. The actual worker, visitor and browsing paths follow the tiles.
{
  const {w,build,line,lot}=town();
  const home=lot(5,11,ZONE.R), shop=lot(14,11,ZONE.C), factory=lot(10,11,ZONE.I);
  line(5,10,14,10);
  assert.ok(served(w,home) && served(w,shop) && !served(w,factory));
  assert.ok(lotScore(w,home).access && lotScore(w,shop).access && !lotScore(w,factory).access);
  assert.equal(w.walkDist[home],1);
  assert.equal(w.roadDist[home],KNOBS.ROAD_REACH+1);
  assert.deepEqual(doorsOf(w,home),[at(5)]);
  assert.deepEqual(lotReport(w,shop).doors,[at(14)]);
  assert.deepEqual(motorDoorsOf(w,home),[]);
  assert.deepEqual(walkDoorsOf(w,factory),[]);
  assert.ok(!driveable(w,at(7)) && isWalkway(w,at(7)));
  assert.ok(shopWithinRoad(w,home,9));
  const direct=roadL(w,5,10,14,10);
  assert.deepEqual(strollPath(w,home),direct);
  build({kind:"park",tx:15,ty:10});
  assert.deepEqual(parkRoutes(w,home)[0].path,[...direct,at(15)]);
  const family=createHousehold(w,"rabbit",1);
  placeHousehold(w,family,home);
  const c=w.citizens[0];
  c.born=-240;
  tick(w);
  assert.equal(c.job,shop);
  assert.deepEqual(Array.from(c.path),direct);
  assert.equal(commuteTime(c.path),9);
  const restored=load(save(w));
  assert.deepEqual(restored.byId.get(c.id).path,c.path);
  assert.equal(stateHash(restored),stateHash(w));
  const big=expandedCity(w);
  const copy=load(save(big,{compact:true}));
  assert.deepEqual(copy.footpath,big.footpath);
  assert.deepEqual(Array.from(copy.byId.get(c.id).path),direct.map(i=>i+640));
  build(point("bulldoze",10));
  assert.ok(!c.path && c.stale);
  assert.equal(strollPath(w,home),null);
  assert.deepEqual(parkRoutes(w,home),[]);
  assert.ok(undo(w).ok);
  assert.deepEqual(Array.from(c.path),direct);
  assert.equal(c.job,shop);
}

// Pedestrians cross between streets on dirt, with normal time and use
// penalties. Neutral freight routing must still see two separate streets.
{
  const {w,build,line,lot}=town();
  line(0,10,5,10,"road");
  line(13,10,16,10,"road");
  assert.equal(line(5,10,13,10),35);
  assert.deepEqual(edgeRoads(w),[at(0)]);
  assert.deepEqual([...commutePath(w,"rabbit",at(4),at(14)).path],roadL(w,4,10,14,10));
  const freight=dial(w,null,at(5),20*WALK,()=>false,{neutral:true});
  assert.equal(freight.dist[at(13)],-1);
  build({...point("use",9),use:USE.PRED});
  const charge=commutePath(w,"rabbit",at(5),at(13));
  assert.equal(charge.cost,(7+KNOBS.TRESPASS_STEP)*WALK);
  assert.equal(commuteTime(charge.path),8);
  line(8,9,10,9);
  assert.ok(!commutePath(w,"rabbit",at(5),at(13)).path.includes(at(9)));
  assert.ok(commutePath(w,"fox",at(5),at(13)).path.includes(at(9)));
  assert.equal(w.road[at(5)],ROAD.ROAD);
  assert.equal(w.footpath[at(5)],0);
  // A path on the other side of the house preserves its old motor curb.
  const home=lot(3,8,ZONE.R);
  line(3,7,3,7);
  assert.deepEqual(doorsOf(w,home),[at(3,7)]);
  assert.deepEqual(motorDoorsOf(w,home),[at(3)]);
  assert.deepEqual(walkDoorsOf(w,home),[at(3,7),at(3)]);
  assert.equal(commutePath(w,"rabbit",walkDoorsOf(w,home),at(5)).path[0],at(3));
}

// End-on tunnel access works. A path beside a tunnel cannot penetrate its wall.
{
  const {w,build,line}=town();
  line(6,10,9,10,"road");
  build({kind:"wall",tiles:[at(8),at(9)]});
  line(8,8,8,9);
  line(10,10,11,10);
  assert.equal(commutePath(w,"rabbit",at(8,9),at(8)),null);
  assert.ok(commutePath(w,"rabbit",at(11),at(6)));
}

// Platforms may open to dirt paths. Every approach step is charged and
// the reverse direction uses the same entrance after a reload.
{
  const {w,build,line}=town();
  line(10,15,30,15,"rail");
  for (const tx of [10,30]) build({kind:"station",tx,ty:15});
  line(6,17,10,17);
  line(30,17,34,17);
  const a=at(6,17), b=at(34,17), station=at(10,15);
  assert.equal(siteRoadDist(w,station),2);
  assert.deepEqual(doorsOf(w,station),[at(10,17)]);
  const rail=commutePath(w,"rabbit",a,b);
  assert.ok(rides(rail.path));
  assert.equal(rail.cost,12*WALK+20*KNOBS.RAIL_COST);
  assert.deepEqual([...rail.path.slice(4,8)],[at(10,17),at(10,16),station,at(11,15)|RIDE]);
  const back=commutePath(load(save(w)),"rabbit",b,a);
  assert.deepEqual(Array.from(back.path,tileOf).reverse(),Array.from(rail.path,tileOf));
  build(point("bulldoze",9,17));
  assert.equal(commutePath(w,"rabbit",a,b),null);
  assert.ok(undo(w).ok && commutePath(w,"rabbit",a,b));
}

// A porter can carry parcels along the path. Trucks and emergency crews
// cannot enter the district via the same connection or borrow its gates.
{
  const {w,build,line,lot}=town();
  line(1,10,5,10,"road");
  line(6,10,13,10);
  const maker=lot(5,11,ZONE.I), shop=lot(13,11,ZONE.C);
  build({kind:"delivery",tx:3,ty:7});
  const hub=at(3,7);
  const truck=goodsMap(w,hub);
  assert.ok(truck.lots.has(maker) && !truck.lots.has(shop));
  assert.ok(!responseMap(w,at(1,11)).roads.has(at(6)));
  assert.ok(goodsMap(w,shop).lots.has(maker));
  goodsTick(w);
  const r=w.goods.runs.find(r=>r.target===shop);
  assert.equal(r.kind,"walk");
  assert.deepEqual(r.path,roadL(w,5,10,13,10));
  assert.ok(goodsRouteOpen(w,r));
  assert.ok(!goodsRouteOpen(w,{...r,kind:"delivery",mode:"shop",hub}));
  assert.deepEqual(load(save(w)).goods.runs,w.goods.runs);
  build(point("bulldoze",9));
  assert.ok(!goodsRouteOpen(w,r));
  assert.ok(!goodsMap(w,shop).lots.has(maker));
}

// A pre-path save has no extra tile bytes. Invalid overlapping imports
// are rejected before they can create a dual road/path tile.
{
  const {w,line,build}=town();
  const data=toPlain(w);
  assert.ok(!Object.hasOwn(data,"footpath"));
  const old=fromPlain(data);
  assert.ok(!old.footpath.some(Boolean));
  line(0,10,8,10);
  assert.equal(edgeRoads(w).length,0);
  line(2,10,4,10,"road");
  build(point("bulldoze",5));
  for (const entry of w.log) assert.ok(replay(old,entry).ok);
  assert.deepEqual(old.footpath,w.footpath);
  assert.deepEqual(old.road,w.road);
  const invalid=toPlain(w);
  invalid.footpath[at(2)]=1;
  assert.throws(()=>fromPlain(invalid),/footpath/);
  invalid.footpath[at(2)]=256;
  assert.throws(()=>fromPlain(invalid),/footpath/);
}
console.log("Footpaths passed. Construction, paving, job access, parks, trains, porters, road isolation, undo, saves and expansion.");
