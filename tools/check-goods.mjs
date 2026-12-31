import assert from "node:assert/strict";
import { createWorld, CIVIC, ZONE, TERRAIN, civicAnchorOf, civicTiles, jobsOf } from "../js/sim/world.js";
import { apply, undo } from "../js/sim/ops.js";
import { computeFields } from "../js/sim/fields.js";
import { yearlyFigures } from "../js/sim/budget.js";
import { peekDemand } from "../js/sim/demand.js";
import { save, load, stateHash, toPlain, fromPlain } from "../js/sim/save.js";
import { expandedCity } from "../js/sim/expand.js";
import { goodsPosition, goodsReport, goodsTick, goodsRouteOpen } from "../js/sim/goods.js";
import { tick } from "../js/sim/tick.js";
import { KNOBS } from "../js/sim/rules.js";

function district() {
  const w=createWorld({seed:"Waybill"});
  w.terrain.fill(TERRAIN.GRASS);
  w.rail.fill(0); w.road.fill(0);
  w.cash=40000;
  const at=(x,y=20)=>x+y*w.w;
  w.start={tx:5,ty:20}; w.outside=at(48,0);
  for (let x=0;x<=44;x++) w.road[at(x)]=1;
  for (let y=15;y<=20;y++) w.road[at(44,y)]=1;
  for (let y=0;y<14;y++) w.rail[at(48,y)]=1;
  w.roadsDirty=true;
  computeFields(w);
  const build=(kind,tx,ty)=>{
    const result=apply(w,{kind,tx,ty});
    assert.ok(result.ok,kind+" "+result.reason);
    return at(tx,ty);
  };
  const lot=(x,zone,tier=1,y=21)=>{
    const i=at(x,y);
    w.zone[i]=zone; w.tier[i]=tier; w.since[i]=1;
    return i;
  };
  const step=()=>{
    goodsTick(w);
    w.tick++;
    return goodsReport(w);
  };
  return {w,at,build,lot,step};
}

// Every tile is a single address, including the far corner of the
// 9×9 warehouse. The monthly bill and undo follow the whole footprint.
for (const [kind,size,cost,upkeep,jobs] of [["delivery",3,400,120,3],["warehouse",9,3000,720,24]]) {
  const {w,at,build}=district();
  const cash=w.cash,bill=yearlyFigures(w).upkeepYr;
  assert.ok(!apply(w,{kind,tx:12,ty:18-size}).ok);
  assert.ok(!apply(w,{kind,tx:12,ty:21-size}).ok);
  const i=build(kind,12,20-size);
  assert.equal(cash-w.cash,cost);
  const relief=size*size*(KNOBS.OUTAGE_COST.power+KNOBS.OUTAGE_COST.water);
  assert.equal(yearlyFigures(w).outagesYr,relief);
  assert.equal(yearlyFigures(w).upkeepYr-bill,upkeep+relief);
  assert.equal(jobsOf(w,i),jobs);
  assert.equal(civicTiles(w,i).length,size*size);
  for (const j of civicTiles(w,i)) assert.equal(civicAnchorOf(w,j),i);
  assert.ok(undo(w).ok);
  assert.equal(w.cash,cash);
  assert.equal(w.civic[at(12+size-1,19)],0);
  assert.equal(goodsReport(w).hubs.size,0);
}

// An eighteen-step road journey plus two doorsteps is just walkable.
// Move one square farther or cut that street, and shelves run dry.
for (const mode of ["near","far","cut"]) {
  const {w,at,lot,step}=district();
  lot(5,ZONE.I,2);
  const shop=lot(mode==="far"?24:23,ZONE.C);
  if (mode==="cut") w.road[at(10)]=0;
  let carried=0, first=Infinity;
  for(let k=0;k<24;k++) {
    const r=step();
    assert.ok(w.goods.runs.every(run=>run.kind==="walk"));
    if (r.walked) first=Math.min(first,k);
    carried+=r.walked;
  }
  if (mode==="near") {assert.equal(first,6);assert.ok(carried>=9);}
  else {
    assert.equal(carried,0);
    assert.ok(w.goods.inventory[shop].shortage>=6);
    w.citizens.push({home:-1,job:shop});
    const loss=yearlyFigures(w);
    w.goods.inventory[shop].shortage=0;
    assert.ok(loss.incomeYr<yearlyFigures(w).incomeYr);
  }
}

// A van at either end of the route has to collect the same stock
// before it reaches the customer. Pending orders survive a save.
for (const hub of [6,27]) {
  const {w,lot,step,build}=district();
  const f=lot(7,ZONE.I,3), s=lot(29,ZONE.C,2), d=build("delivery",hub,17);
  const r=step(), [run]=w.goods.runs;
  assert.equal(run.source,f); assert.equal(run.target,s); assert.equal(run.hub,d);
  assert.equal(r.hubs.get(d).active,1);
  assert.equal(run.path[0],run.path.at(-1));
  assert.equal(run.amount,r.sources.get(f).production);
  assert.equal(r.shops.get(s).incoming,run.amount);
  assert.ok(goodsPosition(run,.5)>0);
  const copy=load(save(w,{compact:true}));
  assert.equal(stateHash(copy),stateHash(w));
  const large=expandedCity(w);
  assert.equal(large.goods.runs[0].hub,17*128+hub);
  assert.ok(goodsRouteOpen(large,large.goods.runs[0]));
  let received=0;
  for (let month=0;month<11;month++) {
    received+=step().delivered;goodsTick(copy);copy.tick++;
    assert.equal(stateHash(copy),stateHash(w));
    assert.ok(w.goods.runs.filter(t=>t.hub===d).length<=1);
  }
  assert.ok(received>=run.amount);
}

// Roads govern the schedule, independently of the clock and renderer.
function arrival(congested,wide) {
  const {w,at,lot,build,step}=district();
  build("delivery",5,17);
  lot(6,ZONE.I,3);lot(25,ZONE.C);
  if (wide) {
    for (let x=8;x<=23;x++) w.road[at(x,19)]=1;
    w.roadsDirty=true;computeFields(w);
  }
  if (congested) for(let x=8;x<=23;x++) w.traffic[at(x)]=52;
  for(let m=0;m<20;m++) if (step().delivered) return m;
  throw Error("Delivery stalled");
}
const clear=arrival(false,false), jam=arrival(true,false), wider=arrival(true,true);
assert.ok(jam>clear && wider<jam,{clear,jam,wider});

// Burning or flooded roads cancel a run and return the booked crates.
// No phantom sale when an interrupted truck would have reached the shop.
{
  const {w,at,lot,build,step}=district();
  build("delivery",4,17);
  const f=lot(6,ZONE.I,3);
  lot(26,ZONE.C);
  const qty=step().sources.get(f).production;
  assert.equal(w.goods.inventory[f].stock,0);
  w.flooded[at(15)]=3;
  const report=step();
  assert.equal(report.delivered,0);
  assert.equal(report.sources.get(f).stock,qty*2);
  assert.equal(w.goods.runs.length,0);
}

// Truck gates and outside tracks are independent prerequisites.
// Exports can travel by truck without a railway, never by a van alone.
for(const mode of ["road","rail","cut","gate","van"]) {
  const {w,at,build,lot,step}=district();
  const i=build(mode==="road"?"warehouse":"delivery",21,mode==="road"?11:17);
  const y=build("freightYard",45,14);
  if (["road","van","cut"].includes(mode)) w.rail[at(48,5)]=0;
  if (mode==="gate") w.road[at(44,16)]=0;
  const f=lot(18,ZONE.I,3);
  const before=peekDemand(w,{P:200,W:100,J:120,Jc:35,Jm:2,edgeRoads:1,Lab:.75,carnivores:9});
  let shipped=0, yard=0;
  for (let m=0;m<20;m++) {
    const r=step();
    assert.equal(r.yards.get(y).connected,mode==="rail"||mode==="gate");
    assert.equal(r.yards.get(y).gates,mode!=="gate");
    if (mode==="rail") {
      assert.ok(r.demand>=.55 && before.r.I>.2);
      if(m===0) {
        const run=w.goods.runs[0];
        assert.equal(run.path[run.drop],at(46,18));
        assert.equal(run.hub,i); assert.equal(run.source,f);
      }
    } else assert.ok(before.r.I<0);
    shipped+=r.exported;yard+=r.railExports;
  }
  assert.equal(shipped>0,mode==="rail" || mode==="road");
  assert.equal(yard>0,mode==="rail");
}

// A warehouse on an inland road banks farm produce. Once the farm
// is gone, shops can still order from the stock inside the warehouse.
{
  const {w,at,build,lot,step}=district();
  w.road[at(0)]=0;
  const hub=build("warehouse",21,11);
  const f=at(7,21);
  w.civic[f]=CIVIC.FARM;
  w.civicSize[f]=2;
  for (const i of civicTiles(w,f)) if (i!==f) w.civic[i]=CIVIC.PART;
  const info=step().sources.get(f);
  assert.equal(info.type,"farm");
  assert.equal(w.goods.runs[0].mode,"collect");
  for(let k=0;k<8;k++) step();
  const stock=w.goods.inventory[hub].stock;
  assert.ok(stock>=info.production*4);
  for (const i of civicTiles(w,f)) w.civic[i]=w.civicSize[i]=0;
  const shop=lot(4,ZONE.C,2);
  step();
  const supply=w.goods.runs.find(r=>r.target===shop);
  assert.equal(supply.source,hub);
  assert.equal(supply.mode,"supply");
  assert.equal(stock-w.goods.inventory[hub].stock,supply.amount);
  let delivered=0;
  for (let k=0;k<4;k++) delivered+=step().delivered;
  assert.ok(delivered>=supply.amount);
}

// One factory can supply multiple stores on the way. Confirm that
// a stop already visited is never credited twice after a save.
{
  const {w,lot,build,step}=district();
  const hub=build("delivery",6,17);
  const source=lot(7,ZONE.I,3);
  const near=lot(12,ZONE.C), far=lot(30,ZONE.C);
  w.goods.inventory[source]={type:"factory",stock:36};
  w.goods.inventory[far]={type:"shop",stock:0,shortage:4};
  step();
  const [run]=w.goods.runs;
  assert.equal(run.hub,hub);
  assert.equal(run.target,far);
  assert.equal(run.stops[0].target,near);
  const first=step();
  assert.equal(first.delivered,run.stops[0].amount);
  assert.ok(run.stops[0].done);
  const copy=load(save(w));
  for(let k=0;k<6;k++) {
    step();goodsTick(copy);copy.tick++;
    assert.equal(stateHash(w),stateHash(copy));
  }
}

// All twelve rigs can be busy at once. They cannot leave the
// driveway simultaneously, overbook a shop or exceed their payload.
{
  const {w,at,lot,step,build}=district();
  const hub=build("warehouse",21,11);
  for (let x=1;x<=20;x++) lot(x,ZONE.I,3);
  for (let x=21;x<=43;x++) lot(x,ZONE.C,3);
  const summary=step();
  assert.equal(summary.hubs.get(hub).active,KNOBS.WAREHOUSE_TRUCKS);
  const fleet=w.goods.runs.filter(r=>r.hub===hub);
  assert.equal(fleet.length,KNOBS.WAREHOUSE_TRUCKS);
  assert.equal(fleet.filter(r=>goodsPosition(r,0)>=0).length,1);
  const waiting=fleet.filter(r=>r.lag===1);
  assert.ok(waiting.length && waiting.every(r=>r.next===0 && goodsPosition(r,1)<0));
  const moving=fleet.filter(r=>r.lag<1);
  for (let k=1;k<moving.length;k++) {
    const gap=goodsPosition(moving[k-1],moving[k].lag);
    assert.ok(gap>=1.2999,"Previous rig must clear the shared driveway");
  }
  assert.ok(summary.delayed>0);
  for(const s of summary.shops.values()) assert.ok(s.stock+s.incoming<=s.capacity);
  assert.equal(stateHash(load(save(w))),stateHash(w));
  for(const bad of [{amount:90},{progress:-1},{lag:1},{path:[at(5),at(7)]}]) {
    const plain=toPlain(w);
    Object.assign(plain.goods.runs[0],bad);
    assert.throws(()=>fromPlain(plain),/Invalid goods ledger/);
  }
  const restored=load(save(w));
  for(let month=0;month<5;month++) {
    step();goodsTick(restored);restored.tick++;
    assert.equal(stateHash(restored),stateHash(w));
  }
  assert.ok(waiting.every(r=>r.progress>0),"Queued orders should leave before new bookings");
}

// Five rigs share a long route. Four approaching the far end must not
// cause a phantom jam at the loading bay, but a real convoy should.
function convoy(separated) {
  const {w,at,lot,build,step}=district();
  const hub=build("warehouse",1,11), shop=lot(43,ZONE.C,3);
  const path=Array.from({length:43},(_,j)=>at(j+1));
  path.push(...path.slice(0,-1).reverse());
  for (let k=0;k<5;k++) {
    const pos=k+(k && separated ? 20 : 0);
    w.goods.runs.push({hub,kind:"warehouse",mode:"supply",source:hub,target:shop,amount:4,
      path,pickup:0,drop:42,progress:pos,next:pos,delay:0,delivered:false});
  }
  step();
  return w.goods.runs[0].delay;
}
assert.ok(convoy(false)>0);
assert.equal(convoy(true),0);

// The full simulation advances the same ledger in a city without
// any rendering. Inspection cannot change the outcome or RNG state.
{
  const {w,build,lot}=district();
  build("delivery",21,17);
  lot(18,ZONE.I,3);lot(31,ZONE.C);
  const other=load(save(w));
  for(let k=0;k<8;k++) {
    tick(w);tick(other);
    goodsReport(other);
    assert.equal(stateHash(w),stateHash(other));
    if (!k) assert.ok(w.goods.runs.length);
  }
}

console.log("Logistics passed including farm stock, walking, pickup, multi-stop delivery, both export routes, save/load and fleet dispatch.",{clear,jam,wider});
