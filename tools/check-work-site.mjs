import assert from "node:assert/strict";
import { createWorld, TERRAIN, ZONE, CIVIC, civicAnchorOf, civicTiles, rebuildTreeCover } from "../js/sim/world.js";
import { apply, undo, replay, costOf } from "../js/sim/ops.js";
import { load, save, toPlain, fromPlain, stateHash, rebuildDerived } from "../js/sim/save.js";
import { expandedCity } from "../js/sim/expand.js";
import { goodsTick, worksDeliveryInfo, goodsRouteOpen } from "../js/sim/goods.js";
import { greatWorkMonth } from "../js/sim/great-work.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { parkCapacity, parkRoutes, parkRoster, scheduleParks, finishParkMonth } from "../js/sim/parks.js";
import { createWalkers } from "../js/walkers.js";

const tile=(x,y)=>64*y+x;
const start={kind:"greatWork",tx:22,ty:21}, site=tile(22,21);
const far=tile(34,33), bulldoze={kind:"bulldoze",x0:34,x1:34,y0:33,y1:33};
const road={kind:"road",tiles:Array.from({length:52},(_,j)=>tile(5+j,34))};
const pause={kind:"fundGreatWork",paused:true,budget:46};
function city() {
  const w=createWorld({seed:"Grand Terrace",w:64,h:64});
  w.road.fill(0);
  w.rail.fill(0);
  w.terrain.fill(TERRAIN.GRASS);
  rebuildTreeCover(w);
  w.cash=150000;
  return w;
}
function doIt(w,op) {
  const r=apply(w,op);
  assert.ok(r.ok,r.reason);
  return r;
}
function build() {
  const w=city();
  doIt(w,road);
  doIt(w,start);
  return w;
}
function industrial(w,x) {
  const i=tile(x,35);
  w.zone[i]=ZONE.I;
  w.tier[i]=w.maxTier[i]=3;
  w.since[i]=1;
  return i;
}
function placed(w) {
  assert.equal(w.greatWork.site,site);
  assert.equal(w.civic[site],CIVIC.GREAT_WORK);
  assert.equal(w.civicSize[site],13);
  const tiles=civicTiles(w,far);
  assert.equal(tiles.length,169);
  for (const [k,i] of tiles.entries()) {
    assert.equal(i,site+k%13+64*Math.floor(k/13));
    assert.equal(civicAnchorOf(w,i),site);
  }
}

// Occupying a far corner must block overlapping works, even on a classic map.
{
  const w=city();
  assert.ok(!apply(w,start).ok);
  doIt(w,road);
  assert.ok(!apply(w,{...start,tx:52}).ok);
  w.terrain[far]=TERRAIN.WATER;
  assert.ok(!apply(w,start).ok);
  w.terrain[far]=TERRAIN.GRASS;
  const original=w.cash;
  assert.equal(costOf(w,start).tiles.length,169);
  assert.equal(doIt(w,start).cost,2500);
  placed(w);
  assert.ok(!apply(w,{...start,tx:37}).ok);
  assert.ok(!apply(w,{kind:"road",tiles:[far]}).ok);
  assert.ok(undo(w).ok);
  assert.equal(w.greatWork,null);
  assert.equal(w.cash,original);
  doIt(w,start);
  doIt(w,{kind:"fundGreatWork",budget:136,paused:false});
  assert.ok(!apply(w,{kind:"fundGreatWork",budget:130}).ok);
  doIt(w,bulldoze);
  assert.equal(w.greatWork,null);
  assert.ok(undo(w).ok);
  placed(w);
  assert.equal(w.greatWork.budget,136);
  const replayed=city();
  for (const e of w.log) assert.ok(replay(replayed,e).ok);
  assert.equal(stateHash(replayed),stateHash(w));
  const damaged=toPlain(w);
  damaged.civicSize[far]=7;
  assert.throws(()=>fromPlain(damaged),/Great Work/);
  const extra=toPlain(w);
  extra.civic[0]=CIVIC.GREAT_WORK_PART;
  assert.throws(()=>fromPlain(extra),/Great Work/);
  const old=city();
  assert.ok(!Object.hasOwn(toPlain(old),"greatWork"));
  assert.equal(load(save(old)).greatWork,null);
}

// A walking delivery uses the nearest edge. A disconnected or distant
// mill cannot materialise crates at the site. Vehicles need real streets.
{
  const w=build();
  industrial(w,34);
  industrial(w,54);
  goodsTick(w);
  assert.deepEqual(worksDeliveryInfo(w),{incoming:3,trucks:0,porters:1,delayed:0});
  assert.equal(w.greatWork.materials,60);
  doIt(w,pause);
  goodsTick(w);
  assert.equal(w.greatWork.materials,63);
  assert.equal(worksDeliveryInfo(w).incoming,0);
  assert.equal(w.goods.inventory[tile(54,35)].stock,12);
}
for (const warehouse of [false,true]) {
  const w=build();
  const source=industrial(w,54);
  goodsTick(w);
  assert.equal(worksDeliveryInfo(w).incoming,0);
  const hub={kind:warehouse?"warehouse":"delivery",tx:37,ty:35};
  doIt(w,hub);
  goodsTick(w);
  const trip=w.goods.runs.find(r=>r.mode==="works");
  assert.ok(trip && trip.kind===hub.kind && goodsRouteOpen(w,trip));
  assert.equal(trip.amount,12);
  assert.equal(w.greatWork.materials,60);
  const saved=load(save(w,{compact:true}));
  const bigger=expandedCity(saved), a=21*128+22;
  assert.equal(bigger.greatWork.site,a);
  assert.equal(civicAnchorOf(bigger,33*128+34),a);
  assert.ok(bigger.goods.runs.some(r=>r.target===a && goodsRouteOpen(bigger,r)));
  assert.equal(worksDeliveryInfo(saved).incoming,12);
  const cut=load(save(saved));
  doIt(cut,{kind:"bulldoze",x0:46,x1:46,y0:34,y1:34});
  goodsTick(cut);
  assert.equal(cut.greatWork.materials,60);
  assert.equal(cut.goods.inventory[source].stock,18);
  for (const town of [w,saved,bigger]) {
    doIt(town,pause);
    for(let m=0;m<12;m++) { goodsTick(town); town.tick++; }
    assert.equal(town.greatWork.materials,72);
    assert.equal(worksDeliveryInfo(town).incoming,0);
  }
  assert.deepEqual(w.goods,saved.goods);
}

// Visitors may walk the grounds long before the crown. Simultaneous
// reservations past slot four survive a save and retain separate paths.
{
  const w=build();
  for(let x=22;x<34;x++) {
    const lot=tile(x,35);
    w.zone[lot]=ZONE.R;
    w.tier[lot]=w.maxTier[lot]=3;
    w.since[lot]=1;
    placeHousehold(w,createHousehold(w,"beaver",5),lot);
  }
  for(const c of w.citizens) { c.born=-240; c.deathAge=2000; }
  rebuildDerived(w);
  assert.equal(parkCapacity(w,site),0);
  assert.deepEqual(parkRoutes(w,tile(30,35)),[]);
  for (let m=0;m<168;m++) {
    w.greatWork.materials=120;
    greatWorkMonth(w);
    w.tick++;
  }
  assert.equal(w.greatWork.stage,2);
  assert.equal(parkCapacity(w,site),10);
  const active=load(save(w));
  assert.equal(active.last.census.Jg,30);
  assert.ok(doIt(active,bulldoze).evicts);
  assert.equal(active.last.census.Jg,0);
  assert.equal(active.last.budget.greatWorkYr,0);
  assert.ok(active.citizens.every(c=>c.job!==site));
  doIt(w,pause);
  assert.equal(w.last.census.Jg,0);
  assert.equal(w.last.budget.greatWorkYr,12);
  const idle=load(save(w));
  doIt(idle,bulldoze);
  assert.equal(idle.last.budget.greatWorkYr,0);
  assert.ok(undo(idle).ok);
  assert.equal(idle.last.budget.greatWorkYr,12);
  scheduleParks(w,()=>2);
  assert.equal(parkRoster(w).get(site).length,10);
  const copy=load(save(w,{compact:true}));
  const visitors=parkRoster(copy).get(site);
  assert.equal(visitors.length,10);
  assert.ok(visitors.some(({v})=>v.slot>4));
  const walkers=createWalkers(copy);
  for (let i=0;i<8;i++) {
    walkers.update(0.04);
    finishParkMonth(copy);
    copy.tick++;
  }
  assert.ok(copy.citizens.some(c=>c.parkMonths>0));
}
console.log("Great Work site passed. 169 tiles, edits, save validation, expansion, freight, closures and visitors.");
