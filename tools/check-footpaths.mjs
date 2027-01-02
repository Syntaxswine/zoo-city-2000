// node tools/check-footpaths.mjs
import assert from "node:assert/strict";
import { createWorld, TERRAIN, SURFACE, ROAD, ZONE, USE, setTerrain, rebuildTreeCover, isWalkway } from "../js/sim/world.js";
import { isPavedGround, plazaTiles } from "../js/sim/sidewalk.js";
import { stationPlazas } from "../js/sim/station-plazas.js";
import { rampMask, platformTiles } from "../js/sim/elevated.js";
import { apply, costOf, roadL, undo, replay } from "../js/sim/ops.js";
import { KNOBS } from "../js/sim/rules.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { commutePath, commuteTime, dial, doorsOf, motorDoorsOf, walkDoorsOf, edgeRoads,
  rides, served, siteRoadDist, computeFields, tileOf, WALK, RIDE } from "../js/sim/fields.js";
import { lotReport, lotScore, lotsTick } from "../js/sim/lots.js";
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

// The finish can change in place without replacing the walking route,
// changing use restrictions, drawing a second fee or admitting vehicles.
{
  const {w,build,line}=town(true), i=at(9);
  line(7,10,11,10);
  build({...point("use",9),use:USE.PRED});
  const original=stateHash(w), ledger={...w.ledger};
  const cost=commutePath(w,"rabbit",at(7),at(11)).cost;
  assert.ok(!Object.hasOwn(toPlain(w),"surface"));
  assert.ok(!isPavedGround(load(save(w)),i));
  const paint=kind=>build({...point(kind,7),x1:11});
  assert.equal(paint("concrete"),0);
  assert.ok(isPavedGround(w,i));
  assert.deepEqual(plazaTiles(w,7,10,11,10),[]);
  assert.ok(undo(w).ok);
  assert.equal(stateHash(w),original);
  for (const kind of ["concrete","dirt","concrete","grass"]) {
    assert.equal(paint(kind),0);
    assert.equal(isPavedGround(w,i),kind==="concrete");
    assert.equal(w.use[i],USE.PRED);
    assert.ok(w.footpath[i] && !driveable(w,i));
    assert.equal(commutePath(w,"rabbit",at(7),at(11)).cost,cost);
    assert.deepEqual(w.ledger,ledger);
    assert.equal(stateHash(load(save(w))),stateHash(w));
  }
  assert.equal(stateHash(w),original);
  paint("concrete");
  assert.equal(line(9,10,9,10,"road"),KNOBS.COST.road-KNOBS.COST.footpath);
  assert.ok(undo(w).ok && isPavedGround(w,i) && w.footpath[i]);
}

// A fill is an ordinary path operation on the unused paved tiles only.
// Neither the selection nor a partial fill may convert a zone or a tent.
{
  const {w,build,line}=town(true);
  const slab={kind:"concrete",x0:3,y0:9,x1:7,y1:10};
  build(slab);
  build({...point("zone",3),zone:ZONE.R,density:1});
  line(4,10,4,10,"road");
  line(5,10,5,10);
  build(point("dirt",6));
  w.campers.push({tile:at(7),kind:"tent"});
  w.flooded[at(5,9)]=1;
  assert.ok(isPavedGround(w,at(5,9)),"temporary water covers the paving");
  const tiles=plazaTiles(w,7,10,-4,-3);
  assert.deepEqual(tiles,[at(3,9),at(4,9),at(6,9),at(7,9)]);
  assert.deepEqual(plazaTiles(w,64,0,500,64),[]);
  assert.deepEqual(plazaTiles(w,0,0,4.5,10),[]);
  assert.equal(build({kind:"footpath",tiles}),tiles.length*KNOBS.COST.footpath);
  assert.equal(w.zone[at(3)],ZONE.R);
  assert.equal(w.road[at(4)],ROAD.ROAD);
  assert.deepEqual(plazaTiles(w,0,0,63,63),[]);
  assert.ok(undo(w).ok);
  assert.deepEqual(plazaTiles(w,0,0,63,63),tiles);
  w.flooded[at(5,9)]=0;
  w.campers.length=0;
  const fill=plazaTiles(w,3,9,7,10);
  build({kind:"footpath",tiles:fill});
  const replayed=town(true).w;
  for (const entry of w.log) assert.ok(replay(replayed,entry).ok);
  assert.equal(stateHash(replayed),stateHash(w));
  assert.ok(undo(w).ok);
  for (const field of ["wall","civic","burning","rubble","big","tier","rail","cam"]) {
    w[field][at(3,9)]=1;
    assert.deepEqual(plazaTiles(w,3,9,3,9),[]);
    w[field][at(3,9)]=0;
  }
}
{
  const {w,line}=town(), span=at(40,25);
  setTerrain(w,span,TERRAIN.WATER);
  line(39,25,41,25,"elevatedRail");
  assert.ok(!isPavedGround(w,span));
  assert.deepEqual(plazaTiles(w,-1,25,99,25),[span-1,span+1]);
}

// Under both station orientations a plaza covers all nine squares,
// including the stairs. Only people can use it to reach the trains.
for (const vertical of [false,true]) {
  const {w,build,line}=town();
  const cell=(x,y)=>vertical?at(y,x):at(x,y);
  const route=(x,X,y,kind)=>vertical?line(y,x,y,X,kind):line(x,y,X,y,kind);
  const square=x=>plazaTiles(w,...(vertical?[21,x+1,19,x-1]:[x+1,21,x-1,19]));
  route(8,32,20,"elevatedRail");
  route(5,7,20,"rail");
  const ramp=cell(8,20);
  assert.ok(rampMask(w,ramp));
  assert.ok(!plazaTiles(w,0,0,63,63).includes(ramp));
  for (const x of [10,30]) {
    const tile=cell(x,20);
    build({kind:"elevatedStation",tx:tile%w.w,ty:Math.floor(tile/w.w)});
    assert.deepEqual(square(x),platformTiles(w,tile));
    assert.equal(build({kind:"footpath",tiles:square(x)}),9*KNOBS.COST.footpath);
    assert.deepEqual(square(x),[]);
    for(const i of platformTiles(w,tile)) {
      assert.ok(isPavedGround(w,i));
      assert.equal(w.surface[i],SURFACE.GRASS);
      assert.ok(w.footpath[i] && !driveable(w,i));
    }
  }
  route(6,9,21);
  route(31,34,21);
  const a=cell(6,21), b=cell(34,21);
  const journey=commutePath(w,"rabbit",a,b);
  assert.ok(rides(journey.path));
  const restored=load(save(w));
  const back=commutePath(restored,"rabbit",b,a);
  assert.ok(rides(back.path));
  assert.deepEqual(Array.from(back.path,tileOf).reverse(),Array.from(journey.path,tileOf));
  assert.equal(stateHash(restored),stateHash(w));
  assert.ok(!Object.hasOwn(toPlain(w),"surface"),"the station supplies paving without painting the land");
  const corner=cell(9,19);
  assert.ok(!apply(w,point("dirt",corner%64,corner>>6)).ok);
  build(point("bulldoze",corner%64,corner>>6));
  assert.ok(w.footpath[corner] && !isPavedGround(w,corner));
  assert.ok(undo(w).ok && isPavedGround(w,corner));
}

// One drag must give exactly the same walking surface as Concrete + path,
// charging once only on new paths and undoing both layers together.
{
  const {w,build,line}=town(true);
  const op={kind:"plaza",x0:15,y0:11,x1:10,y1:10};
  line(10,10,11,10);
  build(point("dirt",10));
  build(point("concrete",11));
  build({kind:"bench",tx:11,ty:10});
  build(point("tree",12));
  build({kind:"zone",zone:ZONE.R,density:1,x0:13,x1:13,y0:10,y1:10});
  line(14,10,14,10,"road");
  build(point("concrete",15));
  const before=load(save(w)), copy=load(save(w));
  const plan=costOf(w,op);
  assert.equal(plan.tiles.length,9);
  assert.equal(plan.cost,8*KNOBS.COST.footpath + KNOBS.COST.bulldozeTree);
  const cash=w.cash;
  w.cash=plan.cost-1;
  assert.equal(apply(w,op).ok,false);
  assert.deepEqual(w.surface,before.surface);
  assert.deepEqual(w.footpath,before.footpath);
  w.cash=cash;
  assert.equal(w.terrain[at(12)],TERRAIN.TREE);
  assert.equal(build(op),plan.cost);
  assert.equal(w.terrain[at(12)],TERRAIN.GRASS);
  assert.equal(w.flags.campaign.civic.best.paving,1);
  assert.ok(replay(copy,w.log.at(-1)).ok);
  assert.equal(stateHash(copy),stateHash(w));
  assert.equal(costOf(w,op).tiles.length,0);
  assert.ok(!apply(w,op).ok);
  assert.deepEqual(load(save(w)).surface,w.surface);
  for (const {i} of plan.tiles) {
    assert.equal(w.surface[i],SURFACE.CONCRETE);
    assert.ok(w.footpath[i] && isPavedGround(w,i) && !driveable(w,i));
  }
  for (const x of [11,13,14]) for(const k of ["surface","footpath","terrain","zone","road","decoration"])
    assert.equal(w[k][at(x)],before[k][at(x)]);
  assert.equal(costOf(w,{kind:"fire",tx:10,ty:12}).frontage,"plaza");
  assert.ok(undo(w).ok);
  assert.equal(w.cash,cash);
  assert.deepEqual(w.terrain,before.terrain);
  assert.deepEqual(w.treeCover,before.treeCover);
  assert.deepEqual(w.footpath,before.footpath);
  assert.deepEqual(w.surface,before.surface);
  assert.equal(build(point("plaza",10)),0);
  assert.ok(isPavedGround(w,at(10)));
}

// Each station's whole footprint can extend to connected plaza edges. The
// reverse index covers multiple stops without joining corners or bare paving.
{
  const {w,build,line}=town();
  const ground=at(9), upper=at(19,13);
  line(8,10,10,10,"rail");
  build({kind:"station",tx:9,ty:10});
  line(18,13,20,13,"elevatedRail");
  build({kind:"elevatedStation",tx:19,ty:13});
  build({kind:"plaza",x0:10,y0:11,x1:18,y1:11});
  build(point("plaza",9,12));
  build(point("concrete",12,12));
  const plan=stationPlazas(w), row=Array.from({length:9},(_,x)=>at(x+10,11));
  assert.equal(stationPlazas(w),plan);
  assert.deepEqual(plan.tiles(ground),row);
  assert.deepEqual(plan.tiles(upper),row);
  assert.deepEqual(plan.stations(row[4]),[ground,upper]);
  assert.deepEqual(plan.stations(at(9,12)),[]);
  assert.deepEqual(plan.stations(at(12,12)),[]);
  assert.deepEqual(plan.path(ground,row[8]),row);
  assert.deepEqual(plan.path(upper,row[0]),row.slice().reverse());
  assert.equal(plan.entrance(ground,row[8]),at(10,10));
  assert.equal(plan.entrance(upper,row[0]),at(18,12));
  build(point("dirt",14,11));
  assert.deepEqual(stationPlazas(w).stations(row[0]),[ground]);
  assert.deepEqual(stationPlazas(w).stations(row[8]),[upper]);
  assert.ok(undo(w).ok);
  assert.deepEqual(stationPlazas(w).stations(row[4]),[ground,upper]);
  assert.deepEqual(stationPlazas(load(save(w))).tiles(ground),row);
}
{
  const {w,build}=town();
  build({kind:"passengerStation",tx:30,ty:30});
  const stop=w.rail.indexOf(2);
  assert.ok(stop>=0);
  build(point("plaza",29,30));
  assert.deepEqual(stationPlazas(w).stations(at(29,30)),[stop]);
  assert.equal(stationPlazas(w).entrance(stop,at(29,30)),at(30,30));
}

// The placement preview and the click accept a paved plaza or any edge of a
// parking facility. These are still pedestrian space and private driveways.
{
  const {w,build,line}=town();
  const library={kind:"library",tx:10,ty:11};
  const plaza=at(11);
  build(point("concrete",11));
  assert.match(costOf(w,library).reason,/paved plaza/);
  line(11,10,11,10);
  assert.equal(costOf(w,library).frontage,"plaza");
  build(point("dirt",11));
  assert.ok(costOf(w,library).reason);
  assert.ok(undo(w).ok);
  build({kind:"bench",tx:11,ty:10});
  assert.ok(costOf(w,{...library,tx:12}).reason,"diagonal contact is insufficient");
  assert.equal(costOf(w,library).needsRoad,true);
  assert.match(costOf(w,{kind:"parkingSpot",tx:11,ty:11}).reason,/paved road/);
  build(library);
  assert.ok(!driveable(w,plaza));
  assert.deepEqual(motorDoorsOf(w,at(10,11)),[]);
  assert.ok(undo(w).ok);
  line(11,9,14,9,"road");
  assert.equal(costOf(w,library).needsRoad,false);
  build(library);
  assert.ok(served(w,at(10,11)));
  assert.deepEqual(motorDoorsOf(w,at(10,11)),[at(11,9)]);
  assert.deepEqual(load(save(w)).civic,w.civic);
}
for (const [kind,x,y] of [["parking",12,14],["publicParking",12,14],["parkingStrip",12,12],["residentStrip",12,12],["parkingSpot",10,12]]) {
  const {w,build,line}=town();
  line(7,10,16,10,"road");
  build({kind,tx:10,ty:11});
  const op={kind:"police",tx:x,ty:y},plan=costOf(w,op);
  assert.equal(plan.frontage,"parking",kind);
  assert.equal(plan.tiles.length,9);
  const beside=costOf(w,{...op,tx:x+1});
  assert.equal(beside.frontage,undefined);
  assert.equal(beside.tiles.length,9,"a road within six tiles also serves the next site");
  build(op);
  assert.ok(!driveable(w,at(x,y-1)));
  assert.ok(undo(w).ok);
  build(point("bulldoze",x,y-1));
  assert.equal(costOf(w,op).frontage,undefined);
  assert.equal(costOf(w,op).tiles.length,9,"removing the parking leaves the road in range");
  assert.ok(undo(w).ok);
  assert.equal(costOf(w,op).frontage,"parking");
}
{
  const {w,build,line}=town();
  build(point("concrete",63,10));
  line(63,10,63,10);
  assert.ok(costOf(w,{kind:"doctor",tx:0,ty:11}).reason,"no wrapping at map edges");
}

// Leave a full three-tile parking court, then zone three rows behind it.
// A fourth row is beyond reach. The cars still use the street, and removing
// it cuts off every lot even when a car park is still there.
for (const zone of [ZONE.R,ZONE.C,ZONE.I]) for (const density of [1,3]) {
  const {w,build,line}=town();
  line(4,10,28,10,"road");
  build({kind:"parking",tx:10,ty:11});
  build({kind:"zone",zone,density,x0:10,x1:12,y0:14,y1:17});
  w.valves.R=w.valves.C=w.valves.I=1;
  for (const y of [14,15,16,17]) {
    const i=at(11,y), inRange=y<=16;
    assert.equal(lotScore(w,i).access,inRange);
    assert.equal(!!lotScore(w,i).grow,inRange);
    assert.deepEqual(motorDoorsOf(w,i),inRange ? [at(11)] : []);
    assert.equal(siteRoadDist(w,i),y-10);
  }
  for (let k=0;k<60;k++) lotsTick(w);
  for (let x=10;x<=12;x++) for (let y=14;y<=17;y++)
    assert.equal(w.tier[at(x,y)]>0,y<=16);
  const saved=load(save(w));
  assert.ok(served(saved,at(11,16)) && !served(saved,at(11,17)));
  build({kind:"bulldoze",x0:4,x1:28,y0:10,y1:10});
  assert.ok(!served(w,at(11,14)));
  assert.ok(undo(w).ok && served(w,at(11,16)));
}
{
  const {w,build,line}=town();
  line(4,10,28,10,"road");
  const library={kind:"library",tx:10,ty:16};
  assert.match(costOf(w,{...library,ty:17}).reason,/within 6 tiles/);
  assert.match(costOf(w,{kind:"delivery",tx:18,ty:16}).reason,/Trucks need a road/);
  build(library);
  assert.equal(siteRoadDist(w,at(11,17)),6);
  assert.deepEqual(motorDoorsOf(w,at(11,17)),[at(10),at(11)]);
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
  build(point("bulldoze",8)); // beyond the park's walk across open ground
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
  // Both terminal platforms extend inward. Walk from the end of
  // each one to its middle before boarding or after alighting.
  assert.equal(rail.cost,14*WALK+18*KNOBS.RAIL_COST);
  assert.deepEqual([...rail.path.slice(4,9)],[at(10,17),at(10,16),station,at(11,15),at(12,15)|RIDE]);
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
  build(point("bulldoze",11));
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
