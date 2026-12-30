// Costs, legacy cities, utility layers and the transition from outage to service.
import assert from "node:assert/strict";
import { createWorld, ZONE, idx } from "../js/sim/world.js";
import { post, yearlyFigures, budgetTick } from "../js/sim/budget.js";
import { apply, undo } from "../js/sim/ops.js";
import { lockedReason } from "../js/sim/progression.js";
import { save, load, rebuildDerived } from "../js/sim/save.js";
import { expandedCity } from "../js/sim/expand.js";
import { drawUtilities } from "../js/utility-overlay.js";
import { art } from "../js/art/index.js";
import { paintArchitecture } from "../js/art/paint.js";
import { duskTable, withDusk } from "../js/art/dusk.js";

const w=createWorld({seed:"West Works",w:64,h:64});
w.terrain.fill(0);
w.road.fill(0);
w.rail.fill(0);
w.roadsDirty=true;
post(w,"cheat",20000);
for (let y=16;y<26;y++) for (let x=16;x<26;x++) {
  const i=idx(w,x,y);
  w.zone[i]=ZONE.C;
  w.tier[i]=1;
  w.maxTier[i]=3;
}
rebuildDerived(w);
const legacy=save(w);
assert.equal(JSON.parse(legacy).utilities,undefined);
const town=load(legacy);
const fixed=yearlyFigures(town).upkeepYr-600;
function forecast(city,water,power,rate,relief) {
  const {utilities:u}=city;
  assert.deepEqual([u.water.supply,u.power.supply,u.water.demand,u.power.demand],
    [water,power,100,100]);
  const current=yearlyFigures(city);
  for (const f of [city.last.budget,current]) {
    assert.equal(f.utilitiesYr,rate);
    assert.equal(f.outagesYr,relief);
    assert.equal(f.upkeepYr,fixed+rate+relief);
  }
}
forecast(town,0,0,0,600);
const cash=town.cash;
for (const [kind,tx,ty,price,water,power,rate,relief] of [
  ["well",15,21,90,36,0,12,528],
  ["wind",26,21,360,36,64,48,272],
  ["pump",12,14,900,516,64,156,144],
  ["solar",27,14,1640,516,352,252,0]
]) {
  const before=town.cash;
  const out=apply(town,{kind,tx,ty});
  assert.ok(out.ok,out.reason);
  assert.equal(before-town.cash,price);
  forecast(town,water,power,rate,relief);
  const copy=load(save(town,{compact:true}));
  forecast(copy,water,power,rate,relief);
  const old=copy.ledger.upkeep || 0;
  budgetTick(copy);
  assert.equal(copy.ledger.upkeep-old,Math.round(-(fixed+rate+relief)/12));
}
assert.equal(town.cash,cash-2990);
assert.ok(apply(town,{kind:"bulldoze",x0:30,x1:30,y0:17,y1:17}).ok);
forecast(town,516,64,156,144);

// Every requested tile receives one fill, plus an outline at each source.
// This checks a mixed supply of 64 powered and 36 dark shops.
function colours(service) {
  const fills=new Map();
  const context={save(){},restore(){},stroke(){},moveTo(){},lineTo(){},closePath(){},beginPath(){},
    fill(){fills.set(this.fillStyle,(fills.get(this.fillStyle)||0)+1);}};
  drawUtilities(context,town,service,{x0:0,y0:0,x1:63,y1:63},(x,y)=>[x,y],()=>{},1);
  return Array.from(fills.values()).sort((a,b)=>a-b);
}
assert.deepEqual(colours("power"),[1,36,64]);
assert.deepEqual(colours("water"),[2,100]);
assert.ok(undo(town).ok);
forecast(town,516,352,252,0);
assert.deepEqual(colours("power"),[2,100]);

const larger=expandedCity(town);
assert.equal(larger.w,128);
assert.equal(larger.utilities.sites.size,4);
for (const k of ["water","power"]) {
  const service=larger.utilities[k];
  assert.equal(service.supply,town.utilities[k].supply);
  assert.equal(service.demand,100);
  assert.equal(service.shortage,0);
}
for (const station of larger.utilities.sites.values()) assert.ok(station.active);

for (const [kind,chapter] of Object.entries({well:1,wind:1,pump:2,coal:2,solar:3,oil:3,nuclear:5})) {
  assert.equal(lockedReason(town,{kind}),"");
  for (let c=1;c<=5;c++) {
    const city={flags:{campaign:{chapter:c-1}}};
    assert.equal(!lockedReason(city,{kind}),c>=chapter,kind+" in chapter "+c);
  }
}

const shop=art.building(ZONE.C,2,0,1,0,{frontage:1,lit:3,majority:0,seed:19,wear:0});
const lit=duskTable(1), dark=withDusk({"-":":"},lit);
const view=on=>paintArchitecture(shop,2,on ? lit : dark,1,on).data;
const a=view(true),b=view(false);
let bright=0;
for (let i=0;i<a.length;i+=4) {
  assert.equal(a[i+3],b[i+3],"blackouts preserve the silhouette");
  if (a[i]>b[i]+48) bright++;
}
assert.ok(bright>30,"Unserved shops lose amber window light at night.");
assert.deepEqual(view(true),a);
console.log("Utility economy passed. Legacy demand, campaign, meters, forecasts, billed costs, undo, layers and night lighting.");
