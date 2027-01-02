// node tools/check-parking.mjs
import assert from "node:assert/strict";
import { createWorld, ROAD, ZONE, CIVIC, civicAnchorOf, civicTiles, jobsOf } from "../js/sim/world.js";
import { apply, costOf, replay, undo } from "../js/sim/ops.js";
import { KNOBS } from "../js/sim/rules.js";
import { computeRoadDist } from "../js/sim/fields.js";
import { CLASS } from "../js/sim/wealth.js";
import { load, save, rebuildDerived, stateHash } from "../js/sim/save.js";
import { yearlyFigures } from "../js/sim/budget.js";
import { computeUtilities } from "../js/sim/utilities.js";
import { createStreetLife } from "../js/street-life.js";
import { parkingGate, parkingLots, parkingStrip } from "../js/sim/parking.js";

const at=(x,y=30)=>x+64*y;
function town() {
  const w=createWorld({seed:"Motor Row",w:64,h:64});
  w.road.fill(0); w.terrain.fill(0); w.rail.fill(0);
  w.cash=40000;
  for (let x=1;x<62;x++) w.road[at(x)]=ROAD.ROAD;
  w.roadsDirty=true;
  rebuildDerived(w);
  return w;
}
function homes(w) {
  computeRoadDist(w);
  for (let k=0;k<8;k++) {
    const home=at(8+k%4,31+(k>>2)), job=at(30+k%4,31+(k>>2));
    w.zone[home]=ZONE.R; w.tier[home]=1; w.occupants[home]=2;
    w.klass[home]=CLASS.AFFLUENT;
    w.zone[job]=ZONE.C; w.tier[job]=1; w.staff[job]=2;
    w.citizens.push({home,job,id:k+1,born:-360,species:"fox"});
  }
}
const owner=at(9,27), visitor=at(31,27);
function lots(w,visitorKind="parking") {
  assert.ok(apply(w,{kind:"parking",tx:9,ty:27}).ok);
  assert.ok(apply(w,{kind:visitorKind,tx:31,ty:27}).ok);
}

// A ring, a staggered extension, and a second way out. A broken link must
// not leave an island of lots granting each other phantom street access.
{
  const w=town(), copy=load(save(w)), original=w.road.slice(), start=w.cash;
  const put=(kind,tx,ty)=>{
    const op={kind,tx,ty}, plan=costOf(w,op);
    assert.ok(plan.entry,plan.reason);
    assert.ok(apply(w,op).ok);
    assert.deepEqual(parkingGate(w,at(tx,ty)),plan.entry);
    assert.ok(replay(copy,w.log.at(-1)).ok);
  };
  put("parking",9,27);
  assert.match(costOf(w,{kind:"publicParking",tx:12,ty:24}).reason,/share an edge/);
  assert.ok(!apply(w,{kind:"parkingSpot",tx:10,ty:26}).ok);
  assert.ok(!apply(w,{kind:"parkingStrip",tx:9,ty:26}).ok);
  put("publicParking",9,24);
  put("parking",12,24);
  put("publicParking",12,21);
  put("parking",9,21);
  put("parking",7,18); // one tile in common
  const far=at(7,18), neck=at(9,24), gate=at(10);
  assert.equal(parkingLots(w).size,6);
  assert.equal(parkingGate(w,far).court.depth,3);
  assert.equal(parkingGate(w,far).court.group.lots,6);
  assert.equal(w.cash,start-6*KNOBS.COST.parking);
  assert.deepEqual(w.road,original);
  assert.equal(stateHash(copy),stateHash(w));
  for (const compact of [true,false]) {
    const loaded=load(save(w,{compact}));
    const life=createStreetLife(loaded);
    assert.equal(life.parkingAt(far).waiting,10);
    assert.equal(life.parkingAt(neck).waiting,0);
    assert.equal(parkingGate(loaded,far).gate,gate);
    assert.ok(apply(loaded,{kind:"bulldoze",x0:10,y0:25,x1:10,y1:25}).ok);
    life.refresh();
    assert.equal(life.parkingAt(far).waiting,0);
    assert.equal(parkingLots(loaded).size,1);
    assert.match(costOf(loaded,{kind:"parking",tx:7,ty:15}).reason,/connected/);
    assert.ok(undo(loaded).ok);
    life.refresh();
    assert.equal(life.parkingAt(far).waiting,10);
  }
  for (const field of ["burning","flooded","rubble"]) {
    w[field][neck+1]=1;
    assert.equal(parkingGate(w,far),null);
    w[field][neck+1]=0;
  }
  w.road[gate-1]=w.road[gate]=w.road[gate+1]=ROAD.NONE;
  assert.equal(parkingLots(w).size,0);
  w.road[gate-1]=w.road[gate]=w.road[gate+1]=ROAD.ROAD;
  w.road[at(8,17)]=w.road[at(8,16)]=ROAD.ROAD;
  assert.equal(parkingGate(w,far).gate,at(8,17));
  w.rail[at(8,17)]=1;
  assert.equal(parkingGate(w,far).gate,gate);
  w.rail[at(8,17)]=0;
  w.road[gate-1]=w.road[gate]=w.road[gate+1]=ROAD.NONE;
  assert.equal(parkingGate(w,owner).gate,at(8,17));
  assert.equal(parkingLots(w).size,6);
}

// A paused city gets the full fleet on the placement frame. These cars
// wait in distinct bays without consuming active street traffic slots.
{
  const w=town(), life=createStreetLife(w);
  assert.ok(apply(w,{kind:"parking",tx:9,ty:27}).ok);
  life.refresh();
  life.update(0);
  assert.equal(life.list().length,0);
  assert.equal(life.parkingAt(owner).waiting,8);
  assert.equal(createStreetLife(load(save(w))).parkingAt(owner).parked,8);
  for (let turn=0;turn<4;turn++) {
    const items=[];
    life.append(items,{x0:1,x1:61,y0:20,y1:36},1,false,false,false,turn);
    const cars=items.filter(it=>it.keyAt && it.tint);
    assert.equal(cars.length,8);
    assert.equal(new Set(cars.map(it=>[it.tx,it.ty].join())).size,8);
  }
  // The gate is at (10,30). A new modest home exactly twenty road steps
  // away can claim a car. A twenty-first step or a broken street prevents it.
  const edge=at(30,31), far=at(31,31);
  for (const i of [edge,far]) {
    w.zone[i]=ZONE.R;
    w.tier[i]=w.occupants[i]=1;
    w.maxTier[i]=3;
    w.klass[i]=CLASS.MODEST;
  }
  life.refresh();
  assert.deepEqual(life.parkingAt(owner).homes,[edge]);
  assert.equal(life.list().length,0,"a reserved car without an adult driver stays parked");
  assert.equal(life.parkingAt(owner).parked,8);
  assert.equal(life.parkingAt(owner).waiting,7);
  assert.equal(life.parkingSpotFor(edge),owner);
  assert.equal(life.parkingSpotFor(far),-1);
  w.road[at(18)]=ROAD.NONE;
  life.refresh();
  assert.equal(life.parkingSpotFor(edge),-1);
  assert.equal(life.parkingAt(owner).waiting,8);
  assert.ok(undo(w).ok);
  life.refresh();
  assert.equal(life.parkingAt(owner).parked,0);
}

// All three strip gates are active. One car lives in each bay, even
// before the first household moves in. Preserve both possible footprints.
for (const vertical of [false,true]) {
  const w=town(), life=createStreetLife(w);
  if (vertical) {
    w.road.fill(0);
    for (let y=1;y<62;y++) w.road[at(30,y)]=ROAD.ROAD;
    w.roadsDirty=true;
    rebuildDerived(w);
  }
  const tile=(x,y)=>vertical ? at(y,x) : at(x,y);
  const a=tile(10,29), spot=tile(45,29);
  const op={kind:"residentStrip",tx:a%64,ty:Math.floor(a/64)};
  const cash=w.cash, before=yearlyFigures(w);
  const copy=load(save(w));
  assert.equal(costOf(w,op).tiles.length,3);
  assert.ok(apply(w,op).ok);
  assert.ok(replay(copy,w.log.at(-1)).ok);
  assert.equal(stateHash(w),stateHash(copy));
  assert.equal(cash-w.cash,75);
  assert.equal(w.civic[a],CIVIC.RESIDENT_STRIP);
  assert.equal(w.civicSize[a],vertical ? 1 : 3);
  const gates=parkingStrip(w,a,w.civicSize[a]).gates;
  assert.equal(civicAnchorOf(w,tile(12,29)),a);
  assert.equal(civicTiles(w,a).length,3);
  const bill=yearlyFigures(w);
  assert.equal(bill.upkeepYr-before.upkeepYr,12);
  assert.deepEqual([bill.residentStrips,bill.parkingStrips,bill.meterYr],[1,0,0]);
  for (const utility of ["power","water"]) assert.equal(computeUtilities(w)[utility].demand,0);
  const end=tile(12,29);
  assert.ok(apply(w,{kind:"bulldoze",x0:end%64,x1:end%64,y0:end>>6,y1:end>>6}).ok);
  assert.ok(!w.civic[a] && !w.civic[end]);
  assert.ok(undo(w).ok);
  assert.ok(apply(w,{kind:"parkingSpot",tx:spot%64,ty:spot>>6}).ok);
  life.refresh();
  for (const sim of [life,createStreetLife(load(save(w,{compact:true})))]) {
    assert.equal(sim.parkingAt(a).waiting,5);
    assert.equal(sim.parkingAt(spot).waiting,1);
    assert.equal(sim.list().length,0);
    for (let turns=0;turns<4;turns++) {
      const items=[];
      sim.append(items,{x0:0,x1:63,y0:0,y1:63},1,false,false,false,turns);
      assert.equal(new Set(items.filter(i=>i.tint && i.keyAt).map(i=>[i.tx,i.ty].join())).size,6);
    }
  }
  const dest=tile(34,29);
  assert.ok(apply(w,{kind:"parkingStrip",tx:dest%64,ty:dest>>6}).ok);
  for (let k=0;k<5;k++) {
    const home=tile(9+k,31), job=tile(33+k,31);
    w.zone[home]=ZONE.R;
    w.klass[home]=CLASS.POVERTY;
    w.occupants[home]=w.tier[home]=1;
    w.zone[job]=ZONE.C;
    w.staff[job]=w.tier[job]=1;
    w.citizens.push({home,job,id:k+1,born:-360,species:"fox"});
  }
  life.refresh();
  const cars=life.list();
  assert.equal(life.parkingAt(dest).arriving,5);
  assert.ok(cars.every(c=>c.run.parking?.anchor===dest));
  assert.equal(life.parkingAt(a).reserved,5);
  assert.equal(life.parkingAt(spot).waiting,1);
  assert.deepEqual(new Set(cars.map(c=>c.run.gate)),new Set(gates));
  assert.deepEqual(new Set(cars.map(c=>c.run.spot.bay)),new Set([0,1,2,3,4]));
  const away=new Set(), back=new Set();
  for (let t=0;t<1900 && back.size<5;t++) {
    life.update(.05);
    if (t%60===0) life.refresh();
    for (const c of life.list()) {
      assert.equal(c.run.spot.anchor,a);
      if (c.index!==0) away.add(c.run.origin);
      else if (c.hold>0 && away.has(c.run.origin)) back.add(c.run.origin);
    }
  }
  assert.equal(back.size,5,"every driver returned to the residential strip");
  w.road[gates[1]]=0;
  life.refresh();
  assert.equal(life.parkingAt(a).parked,0);
  assert.equal(civicTiles(w,a).length,3);
}

// The public 3×3 lot has the same driveway and upkeep as a residential
// lot. It grants no private car, even to affluent households at its gate.
{
  const w=town(), op={kind:"publicParking",tx:9,ty:27};
  const gate=at(10), corner=at(11,29);
  w.flags.campaign={chapter:1};
  assert.match(costOf(w,op).reason,/Chapter 3/);
  w.flags.campaign.chapter=2;
  assert.equal(costOf(w,op).cost,150);
  delete w.flags.campaign;
  for (const field of ["burning","flooded","rubble"]) {
    w[field][corner]=1;
    assert.ok(!apply(w,op).ok);
    w[field][corner]=0;
  }
  for (const blocked of [ROAD.NONE,ROAD.BRIDGE]) {
    w.road[gate]=blocked;
    assert.equal(costOf(w,op).entry.court.group.entrances.length,2);
    w.road[gate-1]=w.road[gate+1]=ROAD.NONE;
    assert.match(costOf(w,op).reason,/paved road/);
    w.road[gate-1]=w.road[gate+1]=ROAD.ROAD;
  }
  w.road[gate]=ROAD.ROAD;
  w.rail[gate]=1;
  assert.equal(costOf(w,op).entry.court.group.entrances.length,2);
  w.rail[gate-1]=w.rail[gate+1]=1;
  assert.match(costOf(w,op).reason,/paved road/);
  w.rail[gate-1]=w.rail[gate+1]=w.rail[gate]=0;
  const before=yearlyFigures(w), cash=w.cash, copy=load(save(w));
  assert.equal(costOf(w,op).tiles.length,9);
  assert.ok(apply(w,op).ok);
  assert.ok(replay(copy,w.log.at(-1)).ok);
  assert.equal(stateHash(copy),stateHash(w));
  assert.equal(w.cash,cash-150);
  assert.equal(w.civic[owner],CIVIC.PUBLIC_PARKING);
  assert.equal(civicAnchorOf(w,corner),owner);
  assert.equal(civicTiles(w,corner).length,9);
  assert.equal(jobsOf(w,owner),0);
  const fig=yearlyFigures(w);
  assert.deepEqual([fig.publicParkingLots,fig.parkingLots,fig.parkingStrips],[1,0,0]);
  assert.equal(fig.upkeepYr,before.upkeepYr+24);
  for (const utility of ["power","water"]) assert.equal(computeUtilities(w)[utility].demand,0);
  const loaded=load(save(w));
  assert.equal(yearlyFigures(loaded).publicParkingLots,1);
  assert.ok(apply(loaded,{kind:"bulldoze",x0:11,y0:29,x1:11,y1:29}).ok);
  assert.ok(civicTiles(w,owner).every(i=>!loaded.civic[i]));
  assert.equal(yearlyFigures(loaded).publicParkingLots,0);
  assert.ok(undo(loaded).ok);
  assert.deepEqual(loaded.civic,w.civic);
  assert.deepEqual(loaded.civicSize,w.civicSize);
  homes(loaded);
  const life=createStreetLife(loaded);
  assert.equal(life.list().length,0);
  assert.equal(life.parkingAt(owner).reserved,0);
  assert.equal(life.parkingAt(owner).parked,0);
  assert.ok(undo(w).ok);
  assert.equal(w.cash,cash);
}

{
  const w=town(), before=yearlyFigures(w), cash=w.cash;
  assert.match(apply(w,{kind:"parking",tx:9,ty:23}).reason,/paved road/);
  assert.match(apply(w,{kind:"parkingSpot",tx:11,ty:28}).reason,/paved/);
  assert.equal(w.cash,cash);
  assert.ok(apply(w,{kind:"parkingSpot",tx:7,ty:29}).ok);
  assert.equal(w.cash,cash-20);
  assert.equal(yearlyFigures(w).upkeepYr,before.upkeepYr);
  lots(w);
  const fig=yearlyFigures(w);
  assert.equal(w.cash,cash-320);
  assert.equal(fig.parkingLots,2);
  assert.equal(fig.upkeepYr,before.upkeepYr+48);
  for (const utility of ["water","power"]) assert.equal(computeUtilities(w)[utility].demand,0);
  for (const compact of [false,true]) {
    const saved=load(save(w,{compact}));
    assert.equal(saved.civic[at(7,29)],CIVIC.PARKING_SPOT);
    assert.equal(saved.civic[owner],CIVIC.PARKING);
    assert.equal(yearlyFigures(saved).parkingLots,2);
    assert.ok(apply(saved,{kind:"bulldoze",x0:11,y0:29,x1:11,y1:29}).ok);
    for (let y=27;y<=29;y++) for (let x=9;x<=11;x++) assert.equal(saved.civic[at(x,y)],0);
    assert.ok(undo(saved).ok);
    assert.deepEqual(saved.civic,w.civic);
  }
  assert.ok(undo(w).ok);
  assert.equal(w.cash,cash-170);
  assert.equal(w.civic[visitor],0);
  assert.equal(yearlyFigures(w).parkingLots,1);
}

for (const visitorKind of ["parking","publicParking"]) {
  const w=town();
  homes(w);
  const life=createStreetLife(w);
  assert.equal(life.list().length,0,"no private cars without a home space");
  lots(w,visitorKind);
  // Placement can recompute rosters. Restore the test city's occupants.
  w.citizens.length=0;
  homes(w);
  life.refresh();
  assert.equal(life.list().length,8);
  assert.equal(life.parkingAt(owner).parked,8);
  assert.equal(life.parkingAt(owner).highDensity,8);
  assert.equal(life.parkingAt(visitor).arriving,8);
  assert.equal(life.parkingAt(visitor).reserved,0);
  const parkedItems=[];
  life.append(parkedItems,{x0:0,x1:63,y0:0,y1:63},1,false,false);
  assert.equal(parkedItems.filter(it=>it.keyAt && it.tint).length,8,
    "drivers render once, and the reserved visitor bays stay clear");
  assert.ok(life.list().every(c=>!!c.run.parking.publicLot===(visitorKind==="publicParking")));
  assert.equal(new Set(life.list().map(c=>c.run.parking.bay)).size,KNOBS.PARKING_SPACES);
  const start=life.list().map(c=>c.pose);
  life.update(0);
  assert.deepEqual(life.list().map(c=>c.pose),start);

  // The same two narrow gates serve drivers in both directions. An
  // arriving driver must leave the exit clear for the departing one.
  const parked=new Set(),returned=new Set();
  let most=0;
  for (let t=0;t<4400;t++) {
    if (t%60===0) life.refresh();
    life.update(.05);
    const home=life.parkingAt(owner), away=life.parkingAt(visitor);
    assert.equal(home.parked+home.away,8);
    assert.ok(away.arriving+away.parked<=8);
    most=Math.max(most,away.visitors);
    for (const car of life.list()) {
      assert.equal(life.parkingSpotFor(car.run.origin),owner);
      assert.ok(car.wait<12,"driveway jam");
      if (!(car.hold>0)) continue;
      const slot=car.road.parking;
      assert.equal(car.t,car.road.flow.parkAt);
      assert.ok(Math.abs(car.pose.tx-(slot.anchor%64+1))<=1);
      assert.ok(Math.abs(car.pose.ty-28)<=1.2);
      if (slot.anchor===visitor) parked.add(car.id);
      if (slot.anchor===owner && parked.has(car.id)) returned.add(car.id);
    }
  }
  assert.ok(most>=2);
  for (let id=0;id<8;id++) assert.ok(returned.has(id),"each initial driver parked at work and came home");
  assert.ok(returned.size>=10,"multiple rounds of visits");
  w.road[at(10)]=0;
  life.refresh();
  assert.equal(life.parkingAt(owner).reserved,8,"both remaining ends of the street serve homes");
  w.road[at(9)]=w.road[at(11)]=0;
  life.refresh();
  assert.equal(life.parkingAt(owner).reserved,0);
  assert.equal(life.parkingAt(visitor).reserved,visitorKind==="parking" ? 4 : 0,
    "only the remaining residential lot can supply cars");
  assert.equal(life.list().length,0,"drivers beside their jobs have no reason to move the car");
}
console.log("Parking costs, utilities, save, undo, reservations and two-way driveway traffic passed.");
