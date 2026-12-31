import assert from "node:assert/strict";
import { createWorld, ZONE, TERRAIN, civicAnchorOf, civicTiles, jobsOf, rebuildTreeCover } from "../js/sim/world.js";
import { apply, undo, roadL, replay } from "../js/sim/ops.js";
import { served, walkDoorsOf } from "../js/sim/fields.js";
import { census } from "../js/sim/census.js";
import { createHousehold, placeHousehold, moodTerms, removeCitizen, compact } from "../js/sim/citizens.js";
import { capacityLaw } from "../js/sim/demand.js";
import { yearlyFigures, budgetTick } from "../js/sim/budget.js";
import { tick } from "../js/sim/tick.js";
import { FINAL, newCampaign } from "../js/sim/charter.js";
import { LIFE_MAX, KIND, remember, lifeLines } from "../js/sim/life.js";
import { save, load, toPlain, fromPlain, stateHash, rebuildDerived } from "../js/sim/save.js";
import { expandedCity } from "../js/sim/expand.js";
import { WORK_STAGES, WORK_BUDGETS, DEFAULT_BUDGET, capacityAt, greatWorkMonth, greatWorkInfo, materialsWanted, deliverMaterials, validateGreatWork } from "../js/sim/great-work.js";

const at=(x,y=29)=>x+y*64, site=at(20,16);
const place={kind:"greatWork",tx:20,ty:16};
const fund=(budget,paused=false)=>({kind:"fundGreatWork",budget,paused});
function town(houses=24) {
  const w=createWorld({seed:"Stonecutters"});
  w.terrain.fill(TERRAIN.GRASS); w.rail.fill(0); w.road.fill(0);
  w.outside=-1;
  w.cash=100000;
  rebuildTreeCover(w);
  assert.ok(apply(w,{kind:"road",tiles:roadL(w,5,29,55,29)}).ok);
  const result=apply(w,place);
  assert.ok(result.ok,result.reason);
  for (let j=0;j<houses;j++) {
    const home=at(7+j,30);
    w.zone[home]=ZONE.R; w.tier[home]=w.since[home]=1;
    const hh=createHousehold(w,"tortoise",4);
    placeHousehold(w,hh,home);
    for (const id of hh.members) {
      const c=w.byId.get(id);
      c.born=-240;
      c.deathAge=2000;
    }
  }
  rebuildDerived(w);
  return w;
}
import { greatWorkThought } from "../js/sim/temper.js";
import { TICKER_FLASH, TICKER_GOOD } from "../js/sim/events.js";
import { goodsTick, worksDeliveryInfo } from "../js/sim/goods.js";

const month=w=>{ const news=greatWorkMonth(w); w.tick++; return news; };
const dimensions=w=>{
  assert.equal(civicTiles(w,site).length,169);
  assert.equal(civicAnchorOf(w,at(32,28)),site);
  assert.equal(walkDoorsOf(w,site).length,13);
  assert.ok(served(w,site));
};
{
  const w=town();
  dimensions(w);
  assert.deepEqual(WORK_BUDGETS.map(capacityAt),[12,30,60,90]);
  assert.equal(w.greatWork.materials,60);
  assert.equal(materialsWanted(w),180);
  assert.equal(greatWorkInfo(w).budget,DEFAULT_BUDGET);
  assert.ok(!apply(w,place).ok,"unique foundation");
  const copy=load(save(w));
  assert.equal(stateHash(copy),stateHash(w));
  assert.ok(!apply(w,fund(999)).ok);
  assert.ok(!apply(w,fund(46,1)).ok);
  assert.ok(apply(w,fund(18)).ok);
  assert.ok(replay(copy,w.log.at(-1)).ok);
  assert.equal(copy.greatWork.budget,18);
  const watchers=town(0);
  assert.ok(undo(watchers).ok);
  assert.equal(watchers.greatWork,null);
  assert.equal(materialsWanted(watchers),0);
  assert.equal(deliverMaterials(watchers,20),0);
}

// Real game ticks keep employment, tax and paths in agreement. Ordinary
// vacancies immediately draw from the temporary crew without laying off
// the rest or counting the same jobs in two sectors.
{
  const w=town(4);
  tick(w);
  const employees=w.citizens.filter(c=>c.job===site);
  assert.equal(employees.length,16);
  assert.equal(w.staff[site],16);
  assert.equal(jobsOf(w,site),16);
  assert.ok(employees.every(c=>c.path?.length && !c.jobless));
  assert.equal(census(w).Jg,16);
  assert.equal(census(w).U,0);
  assert.equal(yearlyFigures(w).fc,0);
  assert.equal(yearlyFigures(w).greatWorkYr,16*12);
  const station=at(12,26);
  assert.ok(apply(w,{kind:"fire",tx:12,ty:26}).ok);
  const clone=load(save(w));
  tick(w);
  tick(clone);
  assert.equal(stateHash(clone),stateHash(w));
  assert.equal(w.staff[station],4);
  assert.equal(w.staff[site],12);
  assert.equal(w.greatWork.wages,12);
  const promoted=employees.find(c=>c.job===station);
  assert.ok(promoted?.path?.length);
  assert.equal(w.greatWork.roll[promoted.id].months,1);
  assert.ok(lifeLines(w,promoted).some(line=>line.includes("Western Steps")));
  assert.ok(!promoted.life.some(([,kind])=>kind===KIND.LOST_JOB));
  const region=expandedCity(w), moved=20+16*region.w;
  assert.equal(region.greatWork.site,moved);
  assert.equal(region.staff[moved],12);
  assert.deepEqual(region.greatWork.roll,w.greatWork.roll);
  assert.ok(region.citizens.filter(c=>c.job===moved).every(c=>c.path?.length));
}

{
  const w=town();
  for (let m=0;m<8;m++) month(w);
  assert.equal(w.greatWork.progress,240);
  assert.equal(w.greatWork.materials,0);
  assert.equal(w.ledger.greatWork,-240,"the first 60 crates are already paid for");
  month(w);
  assert.equal(greatWorkInfo(w).status,"supplies");
  assert.equal(w.staff[site],0);
  assert.equal(w.greatWork.spent,240);
  assert.equal(deliverMaterials(w,1),1);
  w.cash=2;
  month(w);
  assert.equal(w.cash,2,"do not buy a crate unless at least one worker can be paid");
  assert.equal(greatWorkInfo(w).status,"funds");
  w.cash=4;
  month(w);
  assert.equal(w.cash,0);
  assert.equal(w.staff[site],2);
  assert.equal(w.greatWork.supplies,2);
  assert.equal(w.greatWork.materials,0);
  w.cash=2;
  month(w);
  assert.equal(w.greatWork.progress,244,"a half-used crate carries into the next payroll");
  assert.equal(w.greatWork.supplies,0);
  assert.equal(w.cash,0);
  assert.equal(deliverMaterials(w,9999),240);
  assert.equal(materialsWanted(w),0);
  w.cash=5000;
  month(w);
  assert.ok(apply(w,fund(18,true)).ok);
  assert.equal(w.staff[site],0);
  assert.equal(materialsWanted(w),0);
  const stopped=w.greatWork.progress, before=w.cash;
  month(w);
  assert.equal(w.greatWork.progress,stopped);
  assert.equal(w.cash,before-1);
  assert.equal(greatWorkInfo(w).protection,1);
  assert.equal(greatWorkInfo(w).status,"paused");
  assert.ok(apply(w,fund(18)).ok);
  month(w);
  assert.equal(w.staff[site],12);
  assert.equal(w.greatWork.progress,stopped+12);
  w.flags.receivership=true;
  month(w);
  assert.equal(w.staff[site],0);
  assert.equal(greatWorkInfo(w).monthly,0);
  w.flags.receivership=false;
  w.flooded[at(32,28)]=1;
  month(w);
  assert.equal(greatWorkInfo(w).status,"access");
  assert.equal(w.greatWork.progress,stopped+12);
  w.flooded.fill(0);
  assert.ok(apply(w,{kind:"bulldoze",x0:5,x1:55,y0:29,y1:29}).ok);
  month(w);
  assert.equal(greatWorkInfo(w).status,"access");
  assert.equal(w.staff[site],0);
}

// Compare the monthly ledger to annual projections, including winter.
{
  const w=town();
  greatWorkMonth(w);
  greatWorkMonth(w);
  assert.equal(w.greatWork.progress,30,"one settlement per month");
  for (const winter of [false,true]) {
    if (winter) w.events.active.push({id:"bearWinter"});
    const fig=yearlyFigures(w), before=w.cash;
    assert.equal(fig.greatWorkYr,360);
    budgetTick(w);
    const taxes=Math.round(fig.incomeYr/12)+Math.round(fig.cutYr/12);
    assert.equal(w.cash-before,taxes+Math.round(-(fig.upkeepYr-360)/12));
    assert.equal(w.ledger.greatWork,-30,"no second charge hidden in upkeep");
  }
}

// Both the site and the homes can have road access without a commute.
{
  const w=town(2);
  assert.ok(apply(w,{kind:"bulldoze",x0:9,x1:14,y0:29,y1:29}).ok);
  assert.ok(served(w,site) && served(w,at(7,30)));
  month(w);
  assert.equal(w.staff[site],0);
  assert.equal(w.greatWork.progress,0);
  assert.ok(apply(w,{kind:"road",tiles:roadL(w,9,29,14,29)}).ok);
  month(w);
  assert.equal(w.staff[site],8);
}

// An applicant needs a legal commute. Children, retirees, patients,
// prisoners, winter leave and the unhoused cannot draw a wage.
{
  const w=town(3), people=w.citizens;
  people[0].born=-60;
  people[1].born=-1440;
  w.patients.add(people[2].id);
  people[3].held=20;
  people[4].onLeave=true;
  people[5].home=-1;
  assert.ok(apply(w,{kind:"bulldoze",x0:8,x1:8,y0:29,y1:29}).ok);
  month(w);
  for (const c of people.slice(0,6)) assert.equal(c.job,-1);
  assert.ok(people.slice(6).some(c=>c.job===site));
  const c=people.find(c=>c.job===site);
  for (let j=0;j<20;j++) remember(w,c,KIND.MOVED,c.home);
  assert.equal(c.life.length,LIFE_MAX);
  assert.ok(lifeLines(w,c).some(line=>line.includes("Great Work")));
  const id=c.id;
  removeCitizen(w,c,"left");
  compact(w);
  assert.equal(w.greatWork.roll[id].months,1,"the roll outlives the builder");
  const veteran=people.find(c=>!c.dead && c.job===site);
  assert.ok(apply(w,{kind:"bulldoze",x0:32,x1:32,y0:28,y1:28}).ok);
  assert.equal(w.greatWork,null);
  assert.ok(lifeLines(w,veteran).some(line=>line.includes("Western Steps")));
  assert.equal(w.staff[site],0);
  const cash=w.cash;
  month(w);
  assert.equal(w.cash,cash);
}

// At retirement the next generation can take the same place. The
// former worker stays on the roll without receiving another wage.
{
  const w=town(8);
  const old=w.citizens[0];
  old.born=-1439;
  month(w);
  assert.equal(old.job,site);
  const first=new Set(Object.keys(w.greatWork.roll));
  month(w);
  assert.equal(old.job,-1);
  assert.equal(w.greatWork.roll[old.id].months,1);
  assert.ok(Object.keys(w.greatWork.roll).some(id=>!first.has(id)));
  assert.equal(w.staff[site],30);
}

// A full live sequence reaches its public opening after 48 months.
// Check the citywide benefit on someone who was never on the crew.
{
  const w=town();
  for (let k=0;k<48;k++) {
    deliverMaterials(w,materialsWanted(w));
    tick(w);
  }
  const p=w.greatWork, info=greatWorkInfo(w);
  assert.equal(p.stage,1);
  assert.deepEqual(p.opened,[0,47]);
  assert.equal(info.elapsed,48);
  assert.equal(info.mood,1);
  const visitor=w.citizens.find(c=>!p.roll[c.id]);
  assert.ok(visitor && moodTerms(w,visitor).some(t=>t.code==="GREAT_WORK" && t.value===1));
  const log=w.events.log.filter(e=>e.id==="greatWork");
  assert.equal(log.length,1);
  assert.ok(TICKER_GOOD.test(log[0].line) && TICKER_FLASH.test(log[0].line));
  assert.ok(p.roll[log[0].who[0]]);
  const data=toPlain(w);
  for (const edit of [p=>p.progress++,p=>p.materials=-1,p=>p.stage++,p=>p.budget=30,
      p=>p.opened[1]=9999,p=>p.spent++,p=>Object.values(p.roll)[0].months++,p=>p.paused=true]) {
    const damaged=structuredClone(data);
    edit(damaged.greatWork);
    assert.throws(()=>fromPlain(damaged),/Great Work/);
  }
  const copy=load(save(w));
  assert.equal(stateHash(w),stateHash(copy));
  const region=expandedCity(w);
  assert.equal(region.events.log.find(e=>e.id==="greatWork").tile,20+16*region.w);
}

// Hold the workforce and mills stable to measure the build time. These
// tortoises reach retirement just after a century at work. Actual
// deliveries from the nearby mills must keep up for the entire build.
for (const [budget,duration,first,mills] of [[46,1200,48,3],[90,600,24,5],[136,400,16,8]]) {
  const w=town();
  for (let j=0;j<mills;j++) {
    const i=j<6 ? at(31+j,30) : at(25-j,28);
    w.zone[i]=ZONE.I;
    w.tier[i]=w.maxTier[i]=3;
    w.since[i]=1;
  }
  const baseline=capacityLaw(w,census(w));
  assert.ok(apply(w,fund(budget)).ok);
  let openings=0;
  while (w.greatWork.stage<6 && w.tick<=duration) {
    goodsTick(w);
    if (w.tick===0) assert.ok(worksDeliveryInfo(w).porters>0);
    if (budget===136 && w.tick===duration-1) {
      // Run the actual final shift through the monthly campaign, once
      // straight through and once after loading a saved building site.
      const data=toPlain(w);
      data.flags.campaign={...newCampaign(),chapter:FINAL,dates:Array(FINAL+1).fill(0)};
      const city=fromPlain(data), resumed=load(save(city));
      assert.equal(city.flags.campaign.victory,null);
      const completion=tick(city);
      tick(resumed);
      assert.equal(stateHash(city),stateHash(resumed));
      const v=city.flags.campaign.victory;
      assert.equal(v.builders,90);
      assert.equal(v.elapsed,duration);
      assert.equal(v.spent,56380);
      assert.equal(v.tick,duration-1);
      assert.equal(v.opened.length,7);
      assert.equal(completion.notices.filter(s=>s.startsWith("CAMPAIGN WON")).length,1);
      const stone=city.events.log.find(e=>e.id==="greatWork" && e.t===v.tick);
      assert.equal(v.last,city.greatWork.roll[stone.who[0]].name);
      const after=load(save(city,{compact:true}));
      for (let i=0;i<3;i++) {
        assert.ok(!tick(after).notices.some(s=>s.startsWith("CAMPAIGN WON")));
        tick(city);
      }
      assert.equal(stateHash(city),stateHash(after));
      assert.deepEqual(expandedCity(after).flags.campaign.victory,v);
      assert.ok(apply(after,{kind:"bulldoze",x0:20,y0:16,x1:20,y1:16}).ok);
      assert.equal(after.greatWork,null);
      assert.deepEqual(load(save(after)).flags.campaign.victory,v,"dedication survives redevelopment");
      const broken=toPlain(after);
      broken.flags.campaign.victory.opened[6]++;
      assert.throws(()=>fromPlain(broken),/Invalid campaign/);
      // Even a city still working on the Metropolis streak wins on
      // completion. A previous five-chapter city receives the same credit.
      data.flags.campaign={...newCampaign(),chapter:FINAL-1,dates:Array(FINAL).fill(0)};
      const early=fromPlain(data);
      tick(early);
      assert.equal(early.flags.campaign.victory.tick,v.tick);
    }
    const lines=month(w);
    const info=greatWorkInfo(w);
    assert.ok(info.monthly<=budget);
    if (lines.length) {
      openings++;
      if (openings===1) assert.equal(w.tick,first);
      assert.equal(info.progress,WORK_STAGES[openings].threshold);
      assert.equal(info.cap,WORK_STAGES[openings].cap);
      assert.deepEqual(validateGreatWork(w,w.greatWork),w.greatWork);
    }
  }
  const info=greatWorkInfo(w);
  assert.equal(w.tick,duration);
  assert.equal(info.elapsed,duration);
  assert.equal(openings,6);
  assert.equal(info.status,"complete");
  assert.equal(info.used,9000);
  assert.equal(info.materials,0);
  assert.equal(info.progress,36000);
  assert.equal(Object.keys(info.roll).length,capacityAt(budget));
  assert.equal(Object.values(info.roll)[0].parts,63);
  assert.equal(info.spent,53880);
  assert.equal(w.ledger.greatWork,-info.spent);
  assert.equal(w.staff[site],0);
  assert.equal(materialsWanted(w),0);
  assert.equal(capacityLaw(w,census(w)),baseline+1800);
  assert.equal(greatWorkThought(w,w.citizens[0]),"I helped lay the Western Steps");
  assert.equal(greatWorkInfo(load(save(w))).elapsed,duration);
  if (budget===136) {
    assert.equal(w.flags.campaign,undefined,"free play earns no campaign victory");
    const data=toPlain(w);
    data.flags.campaign={chapter:4,stable:0,entered:0,waste:0,sewage:0};
    const old=fromPlain(data);
    assert.equal(old.flags.campaign.victory.tick,duration-1);
    assert.equal(old.flags.campaign.chapter,FINAL);
    assert.ok(!tick(old).notices.some(s=>s.startsWith("CAMPAIGN WON")));
  }
  month(w);
  assert.equal(w.ledger.greatWork,-info.spent);
  assert.equal(greatWorkInfo(w).monthly,0);
  console.log(capacityAt(budget)+" workers · "+w.greatWork.opened.map((m,j)=>j?m+1:m).join(" / ")+" months · §"+info.spent+" after foundation");
}
console.log("Great Work passed hiring, ordinary job transfers, payroll, deliveries, pauses, six openings, biography, saves and expansion.");
