import assert from "node:assert/strict";
import { createWorld, CIVIC, ZONE, TERRAIN, jobsOf } from "../js/sim/world.js";
import { apply, costOf, undo, replay } from "../js/sim/ops.js";
import { tick, refreshLast } from "../js/sim/tick.js";
import { computeFields } from "../js/sim/fields.js";
import { save, load, stateHash } from "../js/sim/save.js";
import { computeInfrastructure, progressionTick, sanitationTick, farmYield, floodplain, lockedReason, CHAPTERS, campaignGoals, graceLeft } from "../js/sim/progression.js";
import { yearlyFigures } from "../js/sim/budget.js";
import { citizenDefaults } from "../js/sim/citizens.js";
import { newCampaign, FINAL, CRISIS } from "../js/sim/charter.js";
import { KNOBS } from "../js/sim/rules.js";
import { TOOLS } from "../js/tools.js";

// Controlled terrain exercises exact boundaries without depending on a seed's
// river bends. The separate founding simulation below uses generated terrain.
function fixture() {
  const w = createWorld({ seed: "campaign", campaign: true });
  w.terrain.fill(TERRAIN.GRASS); w.road.fill(0); w.rail.fill(0); w.outside=-1;
  for (let y = 0; y < w.h; y++) w.terrain[y * w.w + 10] = TERRAIN.WATER;
  w.roadsDirty = true;
  apply(w, { kind: "road", tiles: Array.from({ length: 60 }, (_, y) => y * w.w + 14) });
  computeFields(w);
  return w;
}
const w = fixture();
const before = stateHash(w);
assert.match(costOf(w, {kind:"police",tx:15,ty:3}).reason, /Chapter 2/);
assert.equal(apply(w,{kind:"zone",zone:ZONE.C,density:1,x0:15,y0:0,x1:18,y1:0}).ok,false);
assert.equal(apply(w,{kind:"zone",zone:ZONE.R,density:3,x0:15,y0:0,x1:18,y1:0}).ok,false);
assert.equal(stateHash(w),before,"refused tools mutate nothing");
assert.match(costOf(w,{kind:"farm",tx:30,ty:30}).reason,/floodplain/);
w.terrain[30*w.w+30] = TERRAIN.WATER;
assert.equal(floodplain(w)[30*w.w+29],0,"an isolated pond does not qualify");
for(let y=2;y<=11;y+=3) assert.equal(apply(w,{kind:"farm",tx:12,ty:y}).ok,true);
assert.equal(w.infrastructure.food,100,"construction refreshes food immediately");
assert.equal(computeInfrastructure(w).food,100);
assert.equal(yearlyFigures(w).farms,4);
const farm = 2*w.w+12;
w.flooded[farm]=1;
assert.equal(computeInfrastructure(w).food,75,"flooded farms stop supplying food");
w.flooded[farm]=0;
const demolition=apply(w,{kind:"bulldoze",x0:12,y0:2,x1:12,y1:2});
assert.equal(demolition.ok,true); assert.equal(computeInfrastructure(w).food,75);
assert.equal(undo(w).ok,true); assert.equal(w.infrastructure.food,100,"undo refreshes food immediately");

// Transition fixtures use lightweight citizens; they never enter citizen AI.
w.citizens=Array.from({length:100},(_,id)=>({...citizenDefaults(),id,species:"rabbit",born:0,home:15*w.w+15}));
assert.equal(progressionTick(w).length,0);
assert.ok(apply(w,{kind:"well",tx:21,ty:8}).ok);
for(let k=0;k<3;k++) progressionTick(w);
assert.equal(w.flags.campaign.stable,0,"power required even at the food target");
assert.ok(apply(w,{kind:"wind",tx:23,ty:8}).ok);
progressionTick(w);
w.citizens.pop(); progressionTick(w); assert.equal(w.flags.campaign.stable,0);
w.citizens.push({id:99,home:15*w.w+15});
progressionTick(w); progressionTick(w);
assert.match(progressionTick(w)[0],/CHAPTER 2/);
assert.equal(farmYield(w),50); assert.equal(computeInfrastructure(w).food,200);
w.citizens=[]; progressionTick(w); assert.equal(w.flags.campaign.chapter,1,"unlocks never regress");
assert.equal(lockedReason(w,{kind:"cemetery"}),"");
assert.equal(lockedReason(w,{kind:"interview"}),"");
assert.equal(lockedReason(w,{kind:"collect"}),"");
for (let stage=0;stage<CHAPTERS.length;stage++) {
  w.flags.campaign.chapter=stage;
  assert.equal(farmYield(w),[25,50,100,150,200,400,400][stage]);
  for(const t of TOOLS) {
    const reason=lockedReason(w,{...t.op,density:1});
    if(stage>=5) assert.equal(reason,"",t.id);
  }
}
assert.equal(new Set(TOOLS.map(t=>t.key)).size,TOOLS.length);
assert.equal(TOOLS.some(t=>["W","A","S","D"].includes(t.key)),false,"build keys preserve WASD");

assert.equal(CHAPTERS.length,7);
for (const t of TOOLS) {
  const gate=CHAPTERS.findIndex(ch=>ch.tools.includes(t.id));
  if (["inspect","bulldoze"].includes(t.id)) continue;
  assert.ok(gate>=0,t.id+" has an explicit unlock");
  for(let i=0;i<=FINAL;i++){
    w.flags.campaign.chapter=i;
    assert.equal(!!lockedReason(w,{...t.op,density:1}),i<gate,t.id+" in "+(i+1));
  }
}
const turn=town=>{const lines=progressionTick(town);town.tick++;return lines;};
function prepare(stage) {
  const town=fixture();
  town.flags.campaign={...newCampaign(),chapter:stage,dates:Array(stage+1).fill(0)};
  for(let y=0;y<24;y+=3) assert.ok(apply(town,{kind:"farm",tx:12,ty:y}).ok);
  town.citizens=Array.from({length:CHAPTERS[stage].target},(_,id)=>({...citizenDefaults(),id,species:"rabbit",born:0,home:20*town.w+15,job:-1}));
  return town;
}
for (const stage of [1,2,3]) {
  const town=prepare(stage),p=town.flags.campaign;
  for(let i=0;i<3;i++) turn(town);
  assert.equal(p.chapter,stage,"population alone cannot finish "+(stage+1));
  if (stage===1) {
    town.zone[0]=ZONE.C; town.zone[1]=ZONE.I;
    for(const c of town.citizens.slice(0,32)) c.job=c.id<12 ? 0 : 1;
    town.goods.totals={delivered:10,walked:9};
  } else if (stage===2) {
    for(const [kind,ty] of [["doctor",32],["library",35]]) assert.ok(apply(town,{kind,tx:15,ty}).ok);
    assert.ok(apply(town,{kind:"rail",tiles:Array.from({length:22},(_,k)=>(k+3)*town.w+16)}).ok);
    for(const ty of [6,21]) assert.ok(apply(town,{kind:"station",tx:16,ty}).ok);
    assert.ok(apply(town,{kind:"bulldoze",x0:16,y0:12,x1:16,y1:12}).ok);
    turn(town);assert.equal(p.stable,0,"two disconnected stations do not qualify");
    assert.ok(apply(town,{kind:"rail",tiles:[12*town.w+16]}).ok);
  } else {
    town.goods.totals={delivered:100,walked:100};
    const shop={type:"shop",shortage:0};
    town.goods.inventory={0:shop,1:{...shop,shortage:1}};
    turn(town);assert.equal(p.freight,0,"porters are not trucks");
    town.goods.totals={delivered:25,walked:5,roadExports:20};
    turn(town);assert.equal(p.stable,0,"only half of shops supplied");
    town.goods.totals={};
    town.goods.inventory[2]=shop;
  }
  const start=town.cash;
  const snapshot=JSON.stringify(p);
  campaignGoals(town);campaignGoals(town);
  assert.equal(JSON.stringify(p),snapshot,"reading the charter is free of side effects");
  for(let i=0;i<3;i++) turn(town);
  assert.equal(p.chapter,stage+1,"chapter "+(stage+1)+" completes");
  assert.equal(town.cash,start+CHAPTERS[stage].grant+(stage===1 ? 3*KNOBS.COST.delivery : 0));
  if(stage===1) assert.deepEqual(p.awards,[1],"three delivery months pay only one award");
  assert.equal(p.dates.at(-1),town.tick);
}

const sanitary=fixture(); sanitary.flags.campaign.chapter=CRISIS;
for(const [kind,ty] of [["sanitation",32],["garbage",21],["cemetery",25]]) assert.equal(apply(sanitary,{kind,tx:15,ty}).ok,true,kind);
sanitary.citizens=Array.from({length:500},(_,id)=>({...citizenDefaults(),id,species:"rabbit",born:0,home:20*sanitary.w+15}));
computeFields(sanitary);
assert.equal(computeInfrastructure(sanitary).sanitationShare,1);
assert.equal(computeInfrastructure(sanitary).garbageShare,1);
sanitary.flags.campaign.waste=1000; sanitary.flags.campaign.sewage=0;
sanitationTick(sanitary); assert.equal(sanitary.flags.campaign.waste,1000,"grace period");
sanitary.tick=6;
sanitationTick(sanitary); assert.equal(sanitary.flags.campaign.waste,750,"spare capacity clears backlog");
sanitary.road.fill(0); sanitary.roadsDirty=true; computeFields(sanitary);
sanitationTick(sanitary); assert.equal(sanitary.flags.campaign.waste,1250,"disconnected services stop collection");
assert.equal(computeInfrastructure(sanitary).garbageShare,0);
assert.equal(sanitary.civic[25*sanitary.w+15],CIVIC.CEMETERY);
// Population and food alone cannot bypass sanitation.
const final=fixture(); final.flags.campaign.chapter=CRISIS;
final.flags.campaign.dates=Array(CRISIS+1).fill(0);
for(let y=0;y<45;y+=3) assert.equal(apply(final,{kind:"farm",tx:12,ty:y}).ok,true);
final.citizens=Array.from({length:CHAPTERS[CRISIS].target},(_,id)=>({...citizenDefaults(),id,species:"rabbit",born:0,home:20*final.w+15}));
for(let i=0;i<4;i++) turn(final);
assert.equal(final.flags.campaign.chapter,CRISIS);
assert.equal(apply(final,{kind:"sanitation",tx:15,ty:43}).ok,true);
for(let k=0;k<2;k++) {
  assert.equal(apply(final,{kind:"garbage",tx:15,ty:25+k*2}).ok,true);
}
assert.equal(computeInfrastructure(final).garbageShare,1);
for(let i=0;i<3;i++) turn(final);
assert.equal(final.flags.campaign.chapter,5);
assert.equal(graceLeft(final),0,"promotion gives no extra sanitation grace");
assert.ok(apply(final,{kind:"greatWork",tx:15,ty:7}).ok);
assert.ok(apply(final,{kind:"coal",tx:32,ty:41}).ok);
assert.ok(apply(final,{kind:"pump",tx:32,ty:35}).ok);
assert.ok(apply(final,{kind:"pump",tx:32,ty:30}).ok);
// THE METROPOLIS IS 1,500 RESIDENTS WITH THE BOOKS IN ORDER. The run below used
// to add all 300 at once with money in the bank, so neither number was ever on
// the edge: the target could read 15 and the treasury goal could accept any
// debt with every check green.
assert.equal(CHAPTERS[5].target,1500);
final.citizens.push(...Array.from({length:299},(_,i)=>({...citizenDefaults(),id:1200+i,species:"rabbit",born:0,home:20*final.w+15})));
turn(final);
assert.equal(final.flags.campaign.stable,0,"1,499 residents are one short of the Metropolis");
final.citizens.push({...citizenDefaults(),id:1499,species:"rabbit",born:0,home:20*final.w+15});
for(let i=0;i<5;i++) turn(final);
assert.equal(final.flags.campaign.stable,5);
assert.equal(final.flags.campaign.chapter,5);
{
  const treasury=()=>campaignGoals(final).goals.find(g=>g.label==="Treasury");
  const funds=final.cash;
  assert.ok(funds>0 && treasury().met);
  final.cash=-1;
  assert.equal(treasury().met,false,"a treasury in debt does not meet the goal");
  turn(final);
  assert.equal(final.flags.campaign.chapter,5,"a city in debt is not promoted in its sixth month");
  assert.equal(final.flags.campaign.stable,0,"and the six months start again");
  final.cash=0;
  assert.ok(treasury().met,"exactly nothing owed is balanced books");
  for(let i=0;i<5;i++) turn(final);
  assert.equal(final.flags.campaign.stable,5);
  assert.equal(final.flags.campaign.chapter,5);
  final.cash=funds;
}
// THE OTHER TWO GOALS OF THE LAST CHAPTER stood beside the treasury with
// nothing holding them: "85%" could read 8.5 and the Great Work site could
// go unasked with every check green (review 2027-01-01, round 3). One depot
// of the two serves half the city; and a city with no site is not promoted.
{
  const goal=label=>campaignGoals(final).goals.find(g=>g.label===label);
  const settled=()=>{
    for(let i=0;i<5;i++) turn(final);
    assert.equal(final.flags.campaign.stable,5);
    assert.equal(final.flags.campaign.chapter,5);
  };
  const refused=why=>{
    turn(final);
    assert.equal(final.flags.campaign.chapter,5,why);
    assert.equal(final.flags.campaign.stable,0,"and the six months start again");
  };
  assert.ok(goal("Garbage pickup").met && goal("Great Work site").met);
  assert.ok(apply(final,{kind:"bulldoze",x0:15,y0:25,x1:15,y1:25}).ok);
  assert.equal(computeInfrastructure(final).garbageShare,0.5);
  assert.equal(goal("Garbage pickup").met,false,"half the residents on a route is not 85%");
  refused("a city with half its garbage collected is not promoted in its sixth month");
  assert.ok(apply(final,{kind:"garbage",tx:15,ty:25}).ok);
  assert.equal(computeInfrastructure(final).garbageShare,1);
  settled();
  const work=final.greatWork;
  final.greatWork=null;
  assert.equal(goal("Great Work site").met,false,"no site, no goal");
  refused("a city with no Great Work site is not promoted in its sixth month");
  final.greatWork=work;
  settled();
}
turn(final);assert.equal(final.flags.campaign.chapter,FINAL);
assert.equal(final.flags.campaign.victory,null,"reaching the last chapter is not a win");
assert.equal(farmYield(final),400);

// A real generated settlement: connect farms, zone cottages, then let the
// actual demand, employment, births, deaths and campaign run without cheats.
function found(seed) {
 const city=createWorld({seed,campaign:true,w:40,h:40});
 apply(city,{kind:"toggle",key:"noDisasters",value:true});
 const fertile=floodplain(city);
 let farms=0;
 for(let y=3;y<city.h-4 && farms<4;y++) for(let x=3;x<city.w-4 && farms<4;x++) {
   const i=y*city.w+x;
   if(!fertile[i] || city.civic[i]) continue;
   // Farm stays on the river side; road and homes grow on its other side.
   if([i,i+1,i+city.w,i+city.w+1,i+2,i+city.w+2].some(j=>city.terrain[j]===TERRAIN.WATER||city.civic[j])) continue;
   apply(city,{kind:"road",tiles:[i+2,i+city.w+2]});
   if(apply(city,{kind:"farm",tx:x,ty:y}).ok) farms++;
 }
 assert.equal(farms,4,`river supports founding farms: ${seed}`);
 // Power and water for the founding neighbourhood.
 for(const kind of ["well","well","well","well","wind","wind","wind"]) {
   let placed=false;
   for(let y=28;y<39&&!placed;y++)for(let x=2;x<37&&!placed;x++) placed=apply(city,{kind,tx:x,ty:y}).ok;
   assert.ok(placed);
 }
 // A short grid keeps room in the treasury for utilities.
 for(let y=4;y<25;y+=5) apply(city,{kind:"road",tiles:Array.from({length:city.w-4},(_,x)=>y*city.w+x+2)});
 for(let x=4;x<city.w-3;x+=5) apply(city,{kind:"road",tiles:Array.from({length:24},(_,y)=>(y+2)*city.w+x)});
 apply(city,{kind:"zone",zone:ZONE.R,density:1,x0:2,y0:2,x1:17,y1:12});
 return city;
}
for(const seed of ["river-story","7"]) {
 const city=found(seed);
 for(let i=0;i<180 && city.flags.campaign.chapter===0;i++) tick(city);
 console.log(`${seed}: chapter ${city.flags.campaign.chapter+1}, ${city.citizens.length} villagers, month ${city.tick}, cash ${Math.round(city.cash)}`);
 assert.ok(city.flags.campaign.chapter>=1,"starting tools can complete Chapter 1");
 const copy=load(save(city)); assert.equal(stateHash(copy),stateHash(city));
 for(let i=0;i<12;i++){tick(city);tick(copy);}
 assert.equal(stateHash(copy),stateHash(city),"campaign save/load continues identically");
 const played=createWorld({seed,campaign:true,w:40,h:40});
 for(let t=0;t<city.tick;t++) {
   for(const op of city.log.filter(e=>e.t===t)) replay(played,op);
   tick(played);
 }
 assert.equal(stateHash(played),stateHash(city),"campaign input replay is deterministic");
}
const legacy=createWorld({seed:"old-save"});
const mess=fixture(); mess.flags.campaign.chapter=CRISIS;
assert.equal(apply(mess,{kind:"sanitation",tx:15,ty:39}).ok,true);
assert.equal(apply(mess,{kind:"garbage",tx:15,ty:17}).ok,true);
mess.citizens=Array.from({length:8},(_,id)=>({...citizenDefaults(),id,species:"pig",born:0,home:20*mess.w+15}));
computeFields(mess);
const treatedPollution=mess.pol.reduce((sum,n)=>sum+n,0);
assert.equal(apply(mess,{kind:"bulldoze",x0:15,y0:17,x1:15,y1:17}).ok,true);
computeFields(mess);
assert.ok(mess.pol.reduce((sum,n)=>sum+n,0)>treatedPollution,"actual garbage pickup measurably cuts household mess emissions");
assert.equal(load(save(legacy)).flags.campaign,undefined);
assert.equal(lockedReason(legacy,{kind:"university"}),"");
const late=createWorld({seed:"late-save",campaign:true});
late.tick=10; late.flags.campaign={chapter:3,stable:1,entered:4,waste:60,sewage:40};
const lateCopy=load(save(late));
assert.deepEqual(lateCopy.flags.campaign,{...newCampaign(),chapter:4,dates:[0,null,null,null,4],stable:1,entered:4,waste:60,sewage:40});
late.flags.campaign=structuredClone(lateCopy.flags.campaign);
const oldMetro=createWorld({seed:"metropolis",campaign:true});
oldMetro.flags.campaign={chapter:4,stable:0,entered:0,waste:20,sewage:10};
const migrated=load(save(oldMetro));
assert.equal(migrated.flags.campaign.chapter,FINAL);
for (const tool of TOOLS) assert.equal(lockedReason(migrated,tool.op),"");
assert.equal(lockedReason(migrated,{kind:"fundGreatWork"}),"");
for(let i=0;i<12;i++){tick(late);tick(lateCopy);}
assert.equal(stateHash(late),stateHash(lateCopy),"waste and grace state survive continuation");
const invalid=JSON.parse(save(late)); invalid.flags.campaign.chapter=9;
assert.throws(()=>load(JSON.stringify(invalid)),/Invalid campaign state/);
const graveyard=fixture(); graveyard.flags.campaign.chapter=1;
assert.equal(apply(graveyard,{kind:"cemetery",tx:40,ty:40}).ok,true,"cemetery needs no road");
assert.equal(jobsOf(graveyard,40*graveyard.w+40),0,"cemeteries have no workers");
const {legacyCode}=await import("../js/sim/legacy.js");
graveyard.legacy.push(legacyCode({...citizenDefaults(),id:90,name:"Ada",surname:"River",species:"rabbit",born:-240,home:1,household:1},"died",0));
refreshLast(graveyard);
const {installDom,stubApp}=await import("./dom-shim.mjs");
const doc=installDom(["goal","charter"]);
const {createUI}=await import("../js/ui.js");
const ui=createUI(stubApp(graveyard));
const sheet=doc.getElementById("charter");
sheet.showModal=()=>{sheet.open=true;};
sheet.close=()=>{sheet.open=false;};
const ledgerBefore=stateHash(graveyard);
doc.getElementById("goal").dispatch("click");
assert.equal(sheet.open,true);
assert.match(sheet.querySelector(".charter-page").textContent,/Company Town/);
assert.equal(sheet.querySelector(".charter-nav").querySelectorAll("button").length,7);
for(const [index,ch] of CHAPTERS.entries()) {
  sheet.querySelector(".charter-nav").querySelectorAll("button")[index].dispatch("click");
  assert.equal(sheet.querySelector(".charter-page").querySelector("h2").textContent,ch.name);
}
assert.equal(sheet.querySelectorAll(".charter-row").length,6);
assert.match(sheet.textContent,/final stone/i);
sheet.querySelector(".charter-head").querySelector("button").dispatch("click");
assert.equal(sheet.open,false);
assert.equal(stateHash(graveyard),ledgerBefore,"chapter previews change neither cash nor campaign state");
ui.updateHover({tile:40*graveyard.w+40,pinned:true});
const card=doc.getElementById("card");
assert.match(card.textContent,/Ada River/);
const search=card.querySelector("input");
search.value="nobody"; search.dispatch("input");
assert.match(card.textContent,/No matching records/);
search.value="rabbit"; search.dispatch("input");
assert.match(card.textContent,/Ada River/,"memorial search reads the permanent archive");
console.log("Campaign checks passed: gates, farming, floods, services, memorial, progression, founding, save/load and replay.");
