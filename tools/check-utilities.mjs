// node tools/check-utilities.mjs
import assert from "node:assert/strict";
import { createWorld, CIVIC_OF_KIND, TERRAIN, ZONE, civicTiles, idx } from "../js/sim/world.js";
import { KNOBS } from "../js/sim/rules.js";
import { apply, costOf, roadL, undo } from "../js/sim/ops.js";
import { post } from "../js/sim/budget.js";
import { mergeLots } from "../js/sim/blocks.js";
import { computeFields, asksAccess, siteRoadDist, served } from "../js/sim/fields.js";
import { tick } from "../js/sim/tick.js";
import { computeUtilities, utilityDistance, utilityEffect } from "../js/sim/utilities.js";
import { save, load, stateHash } from "../js/sim/save.js";

function fresh(width=64,height=width) {
  const w=createWorld({seed:"Switchyard",w:width,h:height});
  w.terrain.fill(TERRAIN.GRASS);
  w.road.fill(0);
  w.rail.fill(0);
  w.roadsDirty=true;
  post(w,"cheat",50000);
  return w;
}

function build(w,kind,tx,ty) {
  const result=apply(w,{kind,tx,ty});
  assert.ok(result.ok,kind+" "+result.reason);
  return idx(w,tx,ty);
}

// Build every type without a single street. Check the full distance
// profile against actual pollution and land value on a clean map.
for (const [kind,spec] of Object.entries(KNOBS.UTILITIES)) {
  const w=fresh(), x=24, y=24, a=idx(w,x,y);
  w.start={...w.start,tx:x,ty:y};
  computeFields(w);
  const baseline=w.lv.slice(), rng=w.rng.state;
  for (const layer of ["wall","road","rail","flooded","burning","rubble"]) {
    w[layer][a]=1;
    assert.equal(costOf(w,{kind,tx:x,ty:y}).tiles.length,0);
    w[layer][a]=0;
  }
  w.terrain[a]=TERRAIN.WATER;
  assert.equal(costOf(w,{kind,tx:x,ty:y}).tiles.length,0);
  w.terrain[a]=TERRAIN.GRASS;
  build(w,kind,x,y);
  assert.equal(w.civic[a],CIVIC_OF_KIND[kind]);
  const tiles=civicTiles(w,a);
  assert.equal(tiles.length,spec.side**2);
  const plan=w.utilities, network=plan[spec.service];
  // No street physically reaches the campus. The access layer must
  // nevertheless leave every part free of the red "road needed" flag.
  assert.ok(tiles.every(i=>siteRoadDist(w,i)>KNOBS.ROAD_REACH && !served(w,i)));
  assert.ok(tiles.every(i=>!plan.need[i] && !asksAccess(w,i)));
  assert.equal(network.supply,spec.capacity);
  assert.equal(plan.upkeep,spec.upkeep);
  assert.deepEqual([network.used,network.demand,network.shortage],[0,0,0]);
  assert.equal(plan.sites.get(a).active,true);
  for (let d=1;d<=spec.radius+1;d++) {
    const scale=spec.radius ? 1-(d-1)/spec.radius : 0;
    const effect=(Math.sign(spec.value)*Math.round(Math.abs(spec.value)*scale)) || 0;
    assert.equal(utilityEffect(kind,d),effect);
    assert.equal(utilityDistance(-d,-d,spec.side),d);
    assert.equal(utilityDistance(d+spec.side-1,0,spec.side),d);
    for (const i of [idx(w,x-d,y-d),idx(w,x+spec.side-1+d,y)]) {
      assert.equal(plan.impact[i],effect,kind+" distance "+d);
      assert.equal(w.pol[i],Math.round(spec.pollution*scale));
      assert.equal(w.lv[i],Math.max(0,baseline[i]+effect),kind+" total property effect");
    }
  }
  const restored=load(save(w));
  assert.deepEqual(restored.utilities,plan);
  assert.equal(stateHash(restored),stateHash(w));
  assert.equal(w.rng.state,rng);

  // Losing a remote corner shuts off the whole campus, with no lingering
  // plume. Fixed upkeep continues while damaged. Removal and undo also
  // refresh both fields immediately, even when this is the last plant.
  const corner=tiles.at(-1);
  for (const layer of ["flooded","burning","rubble"]) {
    w[layer][corner]=1;
    computeFields(w);
    assert.equal(w.utilities.sites.get(a).active,false);
    assert.equal(w.utilities[spec.service].supply,0);
    assert.equal(w.utilities.upkeep,spec.upkeep);
    assert.ok(!w.utilities.pollution.some(Boolean) && !w.utilities.impact.some(Boolean));
    w[layer][corner]=0;
  }
  computeFields(w);
  assert.deepEqual(w.utilities,plan);
  const x0=corner%w.w,y0=Math.floor(corner/w.w);
  assert.ok(apply(w,{kind:"bulldoze",x0,y0,x1:x0,y1:y0}).ok);
  assert.deepEqual(w.lv,baseline);
  assert.ok(!w.pol.some(Boolean));
  assert.equal(w.utilities.sites.size,0);
  assert.equal(w.utilities.upkeep,0);
  assert.ok(undo(w).ok);
  assert.deepEqual(w.utilities,plan);
  assert.deepEqual(w.lv,restored.lv);
  assert.deepEqual(w.pol,restored.pol);
}

// The flood recedes in the events pass, after the opening service
// allocation. Both overlays must agree with restored output right away.
{
  const w=fresh();
  w.events.noDisasters=true;
  w.start={...w.start,tx:20,ty:20};
  const plant=build(w,"coal",20,20), near=plant-1;
  const running=w.lv[near];
  w.flooded[civicTiles(w,plant).at(-1)]=1;
  computeFields(w);
  assert.deepEqual([w.utilities.power.supply,w.pol[near],w.lv[near]],[0,0,running+50]);
  tick(w);
  assert.equal(w.utilities.power.supply,KNOBS.UTILITIES.coal.capacity);
  assert.equal(w.pol[near],60);
  assert.equal(w.lv[near],running);
}

// Existing industry saturates the overlay. Only the plant's own
// contribution is already included in the advertised land-value loss.
{
  const w=fresh(), lot=idx(w,20,20);
  w.zone[lot]=ZONE.I;
  w.tier[lot]=3;
  w.events.active.push({id:"smogBank",until:3});
  computeFields(w);
  const before=w.lv[lot];
  assert.equal(w.pol[lot],95);
  build(w,"nuclear",21,20);
  assert.equal(w.pol[lot],100);
  assert.equal(w.lv[lot],before-12);
  computeFields(w);
  assert.equal(w.lv[lot],before-12);
}

{
  const w=fresh(), between=idx(w,23,24);
  build(w,"coal",24,24);
  build(w,"oil",19,20);
  build(w,"wind",21,24);
  build(w,"solar",19,26);
  assert.equal(w.utilities.impact[between],-50+3);
  assert.equal(w.pol[between],60);
}

// A built block and a campus both draw service on every constituent tile.
// Empty zoning, parks and ordinary track make no demand.
{
  const w=fresh(), consumers=new Set();
  for (let y=0;y<w.h;y++) w.terrain[idx(w,10,y)]=TERRAIN.WATER;
  assert.ok(apply(w,{kind:"road",tiles:roadL(w,14,0,14,55)}).ok);
  assert.ok(apply(w,{kind:"rail",tiles:roadL(w,28,30,58,30)}).ok);
  build(w,"park",32,1);
  build(w,"largePark",33,2);
  for (const [kind,x,y,n] of [["farm",12,2,4],["doctor",15,4,4],["hospital",15,8,9],
      ["market",15,13,9],["largeMarket",15,18,81],["warehouse",15,30,81],
      ["greatWork",15,41,169],["passengerStation",35,27,63]]) {
    const campus=civicTiles(w,build(w,kind,x,y));
    assert.equal(campus.length,n);
    for (const i of campus) consumers.add(i);
    assert.equal(w.utilities.power.demand,consumers.size,kind);
  }
  assert.ok(apply(w,{kind:"zone",zone:ZONE.R,density:3,x0:0,y0:0,x1:4,y1:4}).ok);
  const tiles=[0,1,2,w.w,w.w+1,w.w+2,2*w.w,2*w.w+1,2*w.w+2];
  mergeLots(w,{anchor:0,side:3,tiles});
  for (const i of tiles) consumers.add(i);
  for (const zone of [ZONE.C,ZONE.I]) {
    const i=idx(w,zone,6);
    w.zone[i]=zone;
    w.tier[i]=1;
    consumers.add(i);
  }
  const plan=computeUtilities(w);
  for (let i=0;i<plan.need.length;i++) assert.equal(!!plan.need[i],consumers.has(i),"tile "+i);
  assert.equal(plan.water.shortage,consumers.size);
  assert.equal(plan.power.shortage,consumers.size);
  build(w,"pump",59,59);
  build(w,"coal",0,58);
  assert.deepEqual(w.utilities.water.served,plan.need);
  assert.deepEqual(w.utilities.power.served,plan.need);
  assert.equal(w.utilities.power.used,consumers.size);
  assert.equal(w.utilities.power.shortage,0);
}

// Compare expanding rings to an independent exhaustive list of every
// supplier/customer pair. The far map corners and exact ties matter.
function reference(w,service) {
  const plan=w.utilities, network=plan[service];
  const candidates=[], used=new Map(), served=new Uint8Array(plan.need.length);
  for (const site of plan.sites.values()) {
    if (!site.active || site.service!==service) continue;
    const footprint=civicTiles(w,site.anchor);
    used.set(site.anchor,0);
    for (let i=0;i<plan.need.length;i++) if (plan.need[i]) {
      const distance=Math.min(...footprint.map(j=>Math.max(
        Math.abs(i%w.w-j%w.w),Math.abs(Math.floor(i/w.w)-Math.floor(j/w.w)))));
      candidates.push({i,distance,site});
    }
  }
  candidates.sort((a,b)=>a.distance-b.distance || a.site.anchor-b.site.anchor || a.i-b.i);
  for (const {i,site} of candidates) {
    if (served[i] || used.get(site.anchor)>=site.capacity) continue;
    served[i]=1;
    used.set(site.anchor,used.get(site.anchor)+1);
  }
  assert.deepEqual(network.served,served);
  assert.equal(network.used,served.reduce((a,b)=>a+b,0));
  assert.equal(network.shortage,network.demand-network.used);
  assert.equal(network.used,Math.min(network.supply,network.demand));
  for (const [anchor,count] of used) assert.equal(plan.sites.get(anchor).used,count);
}

{
  const w=fresh(32,24);
  for (const [kind,x,y] of [["well",0,0],["well",31,12],["well",6,22],
      ["wind",0,5],["wind",30,22],["wind",16,9]]) build(w,kind,x,y);
  for (let i=0;i<w.zone.length;i++) {
    const x=i%w.w, y=Math.floor(i/w.w);
    if (w.civic[i] || (x>=13 && x<16 && y<3) || (x>=20 && x<24 && y>=10 && y<14)) continue;
    if (i%w.w===12) w.wall[i]=1;
    else if (i%w.w===17) w.terrain[i]=TERRAIN.WATER;
    else if ((i*17+Math.floor(i/w.w))%7<4) {
      w.zone[i]=ZONE.R;
      w.tier[i]=1;
    }
  }
  computeUtilities(w);
  for (const service of ["water","power"]) reference(w,service);
  build(w,"pump",13,0);
  build(w,"solar",20,10);
  for (const service of ["water","power"]) reference(w,service);
}

console.log("Utilities passed. Footprints, allocation order, capacity, outages, siting, pollution, land value, demolition, undo and saves.");
