// Free Play hires after other employers. Charter crews get first choice of unemployed residents. Real employees
// occupy the site and commute there. One paid worker-month lays one unit.
// The civic anchor is the only address, even after a city expansion.
import { civicTiles } from "./world.js";
import { admits, SPECIES_BY_ID } from "./species.js";
import { walkDoorsOf, commutePath, served } from "./fields.js";
import { releaseJob } from "./citizens.js";
import { isWorker } from "./census.js";
import { KIND, remember } from "./life.js";
import { post } from "./budget.js";

export const WORK_STAGES=Object.freeze([
  {name:"Excavation",threshold:0,mood:0,cap:0},
  {name:"Western Steps and plaza",threshold:1440,mood:1,cap:100},
  {name:"Terraced gardens",threshold:5040,mood:2,cap:250},
  {name:"Cascade and fountain",threshold:10800,mood:3,cap:450},
  {name:"Gallery of animals",threshold:18000,mood:4,cap:700},
  {name:"Observation terraces and towers",threshold:26280,mood:5,cap:1000},
  {name:"Animal and crown",threshold:36000,mood:8,cap:1800}
].map(Object.freeze));

const FINISHED=WORK_STAGES.length-1, TOTAL=WORK_STAGES[FINISHED].threshold;
export const STARTING_STOCK=60, PRICE=2;
const STORAGE=240, PER_CRATE=4;
const crates=work=>Math.ceil(work/PER_CRATE);
export const WORK_BUDGETS=Object.freeze([18,46,90,136]);
export const DEFAULT_BUDGET=WORK_BUDGETS[1];
// A half-used crate carries over. The cap covers a whole crate even in
// the months when 30 or 90 workers open one more than the monthly mean.
export const capacityAt=budget=>WORK_BUDGETS.includes(budget) ? Math.floor(2*budget/3) : 0;

export function createGreatWork(w,site) {
  return {site,stage:0,started:w.tick,opened:[w.tick],progress:0,
    materials:STARTING_STOCK,used:0,budget:DEFAULT_BUDGET,paused:false,
    spent:0,guarded:0,paidAt:-1,wages:0,supplies:0,protection:0,roll:{}};
}

function room(p) {
  return Math.min(STORAGE,crates(TOTAL)-p.used)-p.materials;
}
export function materialsWanted(w) {
  const p=w.greatWork;
  return p && !p.paused && p.stage<FINISHED ? room(p) : 0;
}
export function deliverMaterials(w,units) {
  const p=w.greatWork;
  if (!p || !Number.isSafeInteger(units) || units<=0) return 0;
  // A lorry already dispatched may unload while the crew is on leave.
  const accepted=Math.min(units,room(p));
  p.materials+=accepted;
  return accepted;
}

function releaseCrew(w,limit=0) {
  let kept=0;
  for (const c of w.citizens) if (!c.dead && c.job===w.greatWork.site && kept++>=limit)
    releaseJob(w,c);
}

export function setGreatWork(w,{budget,paused}) {
  const p=w.greatWork;
  if (!p) return {ok:false,reason:"Place the Great Work first."};
  if (p.stage===FINISHED) return {ok:false,reason:"The Great Work is finished."};
  if (budget!==undefined && !WORK_BUDGETS.includes(budget)) return {ok:false,reason:"Choose a listed monthly budget."};
  if (paused!==undefined && typeof paused!=="boolean") return {ok:false,reason:"Choose whether to pause."};
  p.budget=budget??p.budget;
  p.paused=paused??p.paused;
  releaseCrew(w,p.paused ? 0 : capacityAt(p.budget));
  return {ok:true};
}

// The first 60 crates are included in the foundation. Later deliveries
// are paid for once, when opened, even if a crew only uses part of one.
const materialsCost=used=>PRICE*Math.max(0,used-STARTING_STOCK);
// One paid worker-month per unit, plus materials beyond the foundation stock.
export function sectionCost(stage) {
  const progress=WORK_STAGES[stage].threshold;
  return progress+materialsCost(crates(progress));
}
function allowance(w,p) {
  if (w.flags.receivership || p.paused || p.stage===FINISHED) return 0;
  const cap=Math.min(p.budget,w.cash);
  const available=(p.materials+p.used)*PER_CRATE-p.progress;
  let size=Math.min(capacityAt(p.budget),available,TOTAL-p.progress);
  while (size>0 && size+materialsCost(crates(p.progress+size))-materialsCost(p.used)>cap) size--;
  return size;
}

function accessible(w,p) {
  return served(w,p.site) && !civicTiles(w,p.site).some(i=>w.flooded[i] || w.burning[i] || w.rubble[i]);
}

export function greatWorkInfo(w) {
  const p=w.greatWork;
  if (!p) return null;
  const stage=WORK_STAGES[p.stage], next=p.stage===FINISHED ? null : p.stage+1;
  const workers=w.staff[p.site], capacity=capacityAt(p.budget);
  const {wages,supplies,protection}=p;
  let status="building",reason="Crews are building the next section.";
  if (next===null) { status="complete"; reason="All six sections are open."; }
  else if (p.paused) { status="paused"; reason="The site is protected for §1 a month. Completed sections stay open."; }
  else if (!accessible(w,p)) { status="access"; reason="The site needs a safe route to the street."; }
  else if (!p.materials && p.progress%PER_CRATE===0) { status="supplies"; reason="Waiting for construction materials."; }
  else if (!allowance(w,p)) { status="funds"; reason="Waiting for funds in the treasury."; }
  else if (!workers) { status="workers"; reason="Waiting for unemployed residents who can reach the site."; }
  // Construction is settled at the end of each calendar month, so a
  // project begun in January and opened in December took twelve months.
  const elapsed=next===null ? p.opened[p.stage]-p.started+1 : Math.max(w.tick,p.paidAt+1)-p.started;
  return {...p,total:TOTAL,next,remaining:TOTAL-p.progress,workers,capacity,elapsed,
    stageProgress:next===null ? 0 : p.progress-stage.threshold,
    stageTotal:next===null ? 0 : WORK_STAGES[next].threshold-stage.threshold,
    monthly:wages+supplies+protection,materialCap:STORAGE,mood:stage.mood,cap:stage.cap,status,reason};
}

// Keep active crew when they still qualify. New applicants must be
// unemployed and housed. Bound route searches and
// rotate the starting point, so a distant housing estate cannot starve
// out a neighbourhood beside the site. Reuse the route among siblings.
function crewFor(w,p,limit) {
  const roster=[];
  for (const c of w.citizens) {
    if (c.dead || c.job!==p.site) continue;
    if (roster.length<limit && c.home>=0 && c.path?.length && !c.stale &&
        admits(w.use[p.site],c.species) && isWorker(w,c)) roster.push(c);
    else releaseJob(w,c);
  }
  if (roster.length>=limit) return roster;
  const doors=walkDoorsOf(w,p.site);
  if (!doors.length) return roster;
  const n=w.citizens.length, start=(w.tick*127)%Math.max(1,n);
  const routes=new Map();
  for (let k=0;k<n && roster.length<limit && routes.size<128;k++) {
    const c=w.citizens[(start+k)%n];
    if (c.dead || c.job>=0 || c.home<0 || !isWorker(w,c) || !admits(w.use[p.site],c.species)) continue;
    const key=c.home+"/"+c.species;
    if (!routes.has(key))
      routes.set(key,commutePath(w,c.species,walkDoorsOf(w,c.home),doors)?.path);
    const path=routes.get(key);
    if (!path) continue;
    c.job=p.site;
    c.hired=w.tick;
    c.jobless=0;
    c.stale=false;
    c.path=path;
    w.staff[p.site]++;
    roster.push(c);
  }
  return roster;
}

function credit(w,p,c) {
  const section=1<<p.stage;
  let row=p.roll[c.id];
  if (!row) {
    row=p.roll[c.id]={id:c.id,name:c.name+" "+c.surname,species:c.species,first:w.tick,last:w.tick,months:0,parts:section};
    remember(w,c,KIND.GREAT_WORK,section);
  } else if (!(row.parts&section)) {
    row.parts|=section;
    const chapter=c.life.find(e=>e[0]===row.first && e[1]===KIND.GREAT_WORK);
    if (chapter) chapter[2]=row.parts;
  }
  row.months++;
  row.last=w.tick;
}

// Run once per month. A worker is paid only for real work.
// The last worker on each section is named in the opening announcement.
export function greatWorkMonth(w) {
  const p=w.greatWork, notices=[];
  if (!p || p.paidAt===w.tick) return notices;
  p.wages=p.supplies=p.protection=0;
  if (p.stage===FINISHED) return notices;
  p.paidAt=w.tick;
  const limit=accessible(w,p) ? allowance(w,p) : 0;
  const crew=crewFor(w,p,limit);
  if (p.paused && !w.flags.receivership && w.cash>=1) {
    p.protection=1;
    p.guarded++;
  }
  p.wages=crew.length;
  const used=crates(p.progress+crew.length);
  p.supplies=materialsCost(used)-materialsCost(p.used);
  p.materials-=used-p.used;
  p.used=used;
  const charge=p.wages+p.supplies+p.protection;
  if (charge) {
    post(w,"greatWork",-charge);
    p.spent+=charge;
  }
  for (const c of crew) {
    credit(w,p,c);
    p.progress++;
    if (p.progress!==WORK_STAGES[p.stage+1].threshold) continue;
    p.stage++;
    p.opened.push(w.tick);
    const opening=p.stage===FINISHED ? "The Great Work is complete." : WORK_STAGES[p.stage].name+" opened today.";
    const line="GREAT WORK — "+opening+" "+p.roll[c.id].name+" set the final stone.";
    w.events.log.push({id:"greatWork",t:w.tick,tile:p.site,line,who:[c.id],links:[c.id]});
    notices.push(line);
  }
  if (p.stage===FINISHED) releaseCrew(w);
  return notices;
}

export function validateGreatWork(w,data) {
  function valid(test) { if (!test) throw Error("Invalid Great Work record"); }
  if (data==null) return null;
  const p=data;
  const count=(v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v) && v>=0 && v<=max;
  const date=t=>count(t,w.tick) && t>=p.started;
  valid(count(p.site,w.w*w.h-1));
  valid(count(p.stage,FINISHED) && count(p.progress,TOTAL));
  valid(p.progress>=WORK_STAGES[p.stage].threshold &&
    (p.stage===FINISHED || p.progress<WORK_STAGES[p.stage+1].threshold));
  valid(count(p.started,w.tick) && Array.isArray(p.opened) && p.opened.length===p.stage+1 && p.opened[0]===p.started);
  for (let i=1;i<p.opened.length;i++) valid(date(p.opened[i]) && p.opened[i]>=p.opened[i-1]);
  valid(WORK_BUDGETS.includes(p.budget) && typeof p.paused==="boolean" && (!p.paused || p.stage<FINISHED));
  valid(count(p.materials,STORAGE) && p.used===crates(p.progress) && room(p)>=0);
  valid(count(p.guarded,w.tick+1) && p.spent===p.progress+materialsCost(p.used)+p.guarded);
  valid(p.paidAt===-1 || date(p.paidAt));
  valid(count(p.wages,90) && count(p.supplies,46) && !(p.supplies%2) && count(p.protection,1));
  valid(p.roll && typeof p.roll==="object" && !Array.isArray(p.roll));
  let work=0;
  for (const [id,row] of Object.entries(p.roll)) {
    valid(row && count(row.id) && row.id>0 && String(row.id)===id && typeof row.name==="string" &&
      row.name.length>0 && row.name.length<=128 && Object.hasOwn(SPECIES_BY_ID,row.species));
    valid(date(row.first) && date(row.last) && count(row.months,row.last-row.first+1) && row.months>0);
    valid(count(row.parts,(1<<Math.min(FINISHED,p.stage+1))-1) && row.parts>0);
    work+=row.months;
  }
  valid(work===p.progress);
  let active=0;
  for (const c of w.citizens) if (c.job===p.site) { valid(!!p.roll[c.id]); active++; }
  valid(active<=capacityAt(p.budget) && (!active || (!p.paused && p.stage<FINISHED)));
  return structuredClone(p);
}
