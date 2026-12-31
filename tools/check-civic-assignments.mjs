import assert from "node:assert/strict";
import {createCity} from "../js/sim/world.js";
import {ASSIGNMENTS,BY_ID,BY_CHAPTER,LIMITS,complete,earned,totals,rewardFor} from "../js/sim/civic-assignments.js";
import {KNOBS} from "../js/sim/rules.js";
import {civicTick} from "../js/sim/civic-progress.js";
import {lockedReason} from "../js/sim/progression.js";
import {CHAPTERS,FINAL} from "../js/sim/charter.js";
import {expandedCity} from "../js/sim/expand.js";
import {apply,undo,replay,costOf} from "../js/sim/ops.js";
import {refreshLast,tick} from "../js/sim/tick.js";
import {fromPlain,save,load,stateHash} from "../js/sim/save.js";
import {TOOL_BY_ID} from "../js/tools.js";
import {suggestSite,farmApproach} from "../js/civic-sites.js";
import {installDom,stubApp} from "./dom-shim.mjs";

function fixture(chapter=0,seed="Riverbend",size=64) {
  const w=createCity({campaign:true,seed,size});
  Object.assign(w.flags.campaign,{chapter,dates:Array(chapter+1).fill(0)});
  refreshLast(w);
  return w;
}
const record=w=>w.flags.campaign.civic;
const run=(w,op)=>assert.equal(apply(w,op).ok,true,op.kind);
assert.equal(ASSIGNMENTS.length,29);
assert.equal(BY_ID.size,ASSIGNMENTS.length);
// Every posted price is a single amount. Include quantities, two-item jobs,
// rounded estimates, and the five goals that ask for no specific expenditure.
const C=KNOBS.COST;
const expected={
  harvest:5*C.farm, shade:C.tree, utilities:C.well+C.wind, delivery:C.delivery,
  beat:C.police, trade:C.market+C.wall, firstTrain:2*C.station,
  parking:C.parkingSpot+C.parkingStrip, plaza:C.bench+C.footpath, district:C.zoneR+C.park,
  export:C.freightYard, avenue:3*C.road, fleet:400, bridge:3*C.elevatedRail+C.elevatedStation,
  hospital:C.hospital, rounds:C.sanitation+C.garbage, safety:C.camera+C.fire+C.police,
  garden:800, law:C.governor, cleanPower:C.wind+C.solar, arts:C.university+1900,
  roll:50, crates:200, openings:10800+(10800/4-60)*2
};
const flat={neighbour:100,books:200,rush:350,approval:500,legacy:500};
for (const a of ASSIGNMENTS) {
  assert.equal(a.baseCost,expected[a.id],a.id);
  assert.equal(a.reward,flat[a.id]??3*expected[a.id],a.id);
  assert.ok(Number.isSafeInteger(a.reward));
}
for (const [index,chapter] of CHAPTERS.entries()) {
  const w=fixture(index);
  assert.ok(BY_CHAPTER[index].length>=4,chapter.name);
  for (const a of BY_CHAPTER[index]) {
    assert.ok(a.reward>0 && a.steps.length && a.impact && a.story);
    for (const s of a.steps) {
      assert.ok(s.how && (s.tool || s.tab || s.project || s.person));
      for (const tool of [s.tool,s.then].filter(Boolean)) {
        assert.equal(lockedReason(w,{...TOOL_BY_ID[tool].op,density:s.density}),"",a.id+" / "+tool);
      }
    }
    const ready=Object.fromEntries(a.steps.map(s=>[s.key,s.target]));
    assert.ok(complete(ready,a));
    for (const s of a.steps) assert.ok(!complete({...ready,[s.key]:s.target-1},a));
  }
}

// Test the actual placement preview and a build with the proposed road.
// Preview must leave the simulation and the derived accessibility fields alone.
for(const size of [64,128]) for (const seed of ["7","Riverbend","zoo"]) {
  const w=fixture(0,seed,size);
  const i=w.start.ty*w.w+w.start.tx, before=stateHash(w), dist=w.roadDist.slice();
  let farm=suggestSite(w,"farm",i);
  if (!farm) {
    const route=farmApproach(w,i);
    assert.ok(route,"find floodplain from starter road");
    assert.deepEqual(w.roadDist,dist);
    assert.equal(stateHash(w),before);
    run(w,route.op);
    assert.ok(costOf(w,route.farm).tiles.length===4);
    farm=suggestSite(w,"farm",route.anchor);
  }
  assert.ok(farm);
  run(w,farm.op);
  assert.equal(w.infrastructure.counts.farm,1);
}

{
  const w=fixture();
  const seedTile=w.start.ty*w.w+w.start.tx;
  const tree=suggestSite(w,"tree",seedTile);
  run(w,tree.op);
  assert.equal(record(w).best.tree,1);
  assert.ok(undo(w).ok);
  assert.ok(!record(w).best.tree);
  assert.equal(apply(w,{kind:"civicFollow",citizenId:999}).ok,false);
  assert.equal(apply(w,{kind:"pond",tx:15,ty:18}).ok,false);
  assert.deepEqual(record(w).best,{});
  for (const id of ["well","wind"]) run(w,suggestSite(w,id,seedTile).op);
  const copy=fixture();
  for(const e of w.log) assert.ok(replay(copy,e).ok);
  tick(w);tick(copy);
  assert.equal(stateHash(copy),stateHash(w),"replay and normal play have the same evidence and payment");
  assert.equal(w.ledger.assignments,BY_ID.get("utilities").reward);
  assert.equal(w.flags.campaign.chapter,0);
  const after=load(save(w));
  assert.ok(earned(after.flags.campaign,BY_ID.get("utilities")));
  tick(w);tick(after);
  assert.equal(stateHash(after),stateHash(w));
  assert.equal(w.ledger.assignments,BY_ID.get("utilities").reward);
  assert.deepEqual(expandedCity(after).flags.campaign.civic,record(after));
}

// Newer cities retain outcomes before an assignment opens, and can
// finish old ones after promotion. Viewing the book never submits a claim.
{
  const w=fixture(2);
  w.last.census={...w.last.census,P:170,riders:9,approval:76};
  const p=w.flags.campaign;
  civicTick(w);
  assert.equal(record(w).best.riders,9);
  assert.ok(earned(p,BY_ID.get("firstTrain")));
  assert.ok(!earned(p,BY_ID.get("approval")));
  assert.ok(!earned(p,BY_ID.get("rush")));
  p.chapter=5;
  p.dates=Array(6).fill(0);
  w.last.census.approval=30;
  w.last.census.riders=10;
  civicTick(w);
  assert.ok(earned(p,BY_ID.get("approval")));
  assert.ok(earned(p,BY_ID.get("rush")));
  w.last.census.riders=0;
  assert.equal(civicTick(w).length,0);
  assert.equal(record(w).best.riders,10);
  assert.equal(w.ledger.assignments,350);
  assert.equal(w.ledger.charter,3*2*C.station+flat.approval);
  assert.equal(p.stable,0);
}

// A genuine legacy log can prove a deed after its building was removed.
// Respect prior §500 awards, undo, and refuse to invent operating months.
{
  const w=fixture(5);
  const old=JSON.parse(save(w)), p=old.flags.campaign;
  delete p.civic;
  p.awards=[0,2];
  old.log=["parkingSpot","parkingStrip","wall","undo","railOrder","hospital"].map(kind=>({t:0,op:{kind}}));
  const copy=fromPlain(old);
  const b=record(copy).best;
  assert.ok(b.residentBay && b.visitorBay && b.stock);
  assert.ok(!b.wall && !b.hospital);
  assert.equal(b.riders,1);
  assert.equal(b.farms,5);
  assert.equal(copy.cash,w.cash);
  const after=load(save(copy,{compact:true}));
  civicTick(after);
  const amount=3*(C.parkingSpot+C.parkingStrip+expected.fleet);
  assert.equal(after.ledger.assignments,amount);
  assert.deepEqual(after.flags.campaign.awards,[0,2]);
  const once=load(save(after));
  assert.deepEqual(civicTick(once),[]);
  assert.equal(once.cash,w.cash+amount);
  assert.equal(rewardFor(once.flags.campaign,BY_ID.get("harvest")),500,"preserve the old receipt");
  assert.equal(rewardFor(once.flags.campaign,BY_ID.get("fleet")),1200);
  for (const receipts of [{fleet:0},{bogus:900},{hospital:12000}]) {
    const data=JSON.parse(save(once));
    data.flags.campaign.civic.receipts=receipts;
    assert.throws(()=>fromPlain(data),/Invalid civic assignment/);
  }
  for (const bad of [{best:{stock:1},paid:["fleet","fleet"]},{best:{riders:11},paid:[]},
      {best:{},paid:["fleet"]},{best:{builders:50},paid:["roll"]},
      {best:{},paid:["bogus"]},{best:{well:-1},paid:[]},{best:{},paid:["roll"]}]) {
    const data=JSON.parse(save(once));
    data.flags.campaign.civic=bad;
    assert.throws(()=>fromPlain(data),/Invalid civic assignment/);
  }
}

// Both fleet options and both water gardens earn the same advertised amount.
// The purchase is proved by the old log, even when the asset is long gone.
for (const [train,kind] of [[0,"pond"],[-1,"decoFountain"]]) {
  const saved=JSON.parse(save(fixture(4)));
  delete saved.flags.campaign.civic;
  saved.log=[{t:0,op:{kind:"railOrder",train}},{t:0,op:{kind}}];
  const w=fromPlain(saved), before=w.cash;
  civicTick(w);
  assert.equal(w.cash-before,1200+2400);
  assert.deepEqual(record(w).receipts,{fleet:1200,garden:2400});
  const reloaded=load(save(w,{compact:true}));
  assert.deepEqual(civicTick(reloaded),[]);
  assert.deepEqual(record(reloaded).receipts,record(w).receipts);
}

// An existing assignment-era city can have both past payments and unclaimed work.
{
  const old=JSON.parse(save(fixture(4)));
  old.flags.campaign.civic={best:{stock:1,hospital:1},paid:["fleet"]};
  const w=fromPlain(old), p=w.flags.campaign, before=w.cash;
  assert.equal(rewardFor(p,BY_ID.get("fleet")),150);
  assert.equal(rewardFor(p,BY_ID.get("hospital")),12000);
  civicTick(w);
  assert.equal(w.cash-before,12000);
  const saved=load(save(w));
  assert.equal(rewardFor(saved.flags.campaign,BY_ID.get("fleet")),150);
  assert.equal(rewardFor(saved.flags.campaign,BY_ID.get("hospital")),12000);
  assert.deepEqual(civicTick(saved),[]);
}

{
  const w=fixture(FINAL);
  Object.assign(record(w).best,Object.fromEntries(LIMITS));
  const before=w.cash;
  assert.equal(civicTick(w).length,ASSIGNMENTS.length);
  assert.equal(w.cash-before,ASSIGNMENTS.reduce((n,a)=>n+a.reward,0));
  for (const a of ASSIGNMENTS) assert.equal(rewardFor(w.flags.campaign,a),a.reward);
  assert.deepEqual(totals(w.flags.campaign),{done:29,total:29});
  assert.equal(w.flags.campaign.victory,null,"the monument alone determines victory");
  assert.deepEqual(civicTick(load(save(w))),[]);
}
{
  const free=createCity({size:64,seed:"Riverbend"});
  assert.deepEqual(civicTick(free),[]);
  assert.equal(free.flags.campaign,undefined);
  assert.equal(free.ledger.assignments,undefined);
}

// Walk the charter with the same controls on both sides of the unlock.
{
  const w=fixture(2),snap=stateHash(w),doc=installDom(["charter","goal","civic-guide","civic-site"]);
  const dialog=doc.getElementById("charter");
  dialog.showModal=()=>{dialog.open=true;};
  dialog.close=()=>{dialog.open=false;};
  const {createUI}=await import("../js/ui.js");
  const app=stubApp(w);
  app.ui=createUI(app);
  doc.getElementById("goal").dispatch("click");
  dialog.querySelector(".civic-link").dispatch("click");
  for (const [i,group] of BY_CHAPTER.entries()) {
    dialog.querySelector(".charter-nav").querySelectorAll("button")[i].dispatch("click");
    assert.equal(dialog.querySelectorAll(".civic-heading").length,group.length);
    for (const [j,a] of group.entries()) {
      dialog.querySelectorAll(".civic-heading")[j].dispatch("click");
      assert.ok(dialog.querySelector(".civic-story").textContent.includes(a.story));
      assert.equal(dialog.querySelectorAll(".civic-actions")[0].querySelectorAll("button").length,i<=2?1:0);
    }
  }
  assert.equal(stateHash(w),snap);
}
console.log("29 optional assignments passed. All chapter pages, evidence, one-time payments, replay, migration, map sizes, farm access and Free Play.");
