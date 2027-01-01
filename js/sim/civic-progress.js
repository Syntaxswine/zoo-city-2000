// Evidence belongs to the city, never to a view, a selected task or a
// particular map size. Only month end can spend the assignment budget.
import { ASSIGNMENTS, LIMITS, earned, complete, validRecord } from "./civic-assignments.js";
import { CIVIC, ZONE, DECORATION, SURFACE } from "./world.js";
import { boulevardMap } from "../boulevards.js";
import { post } from "./budget.js";
import { STARTING_STOCK } from "./great-work.js";

function remember(best,key,n=1) {
  const value=Math.min(LIMITS.get(key),Math.floor(n));
  if (value>(best[key]||0)) best[key]=value;
}

// These are deeds, so replacing the structure later keeps the lesson.
// Service and outcome goals below need evidence of actual operation.
const deeds=new Map(Object.entries({
  tree:"tree", wall:"wall", market:"market", largeMarket:"market",
  plaza:"paving",residentStrip:"residentBay",parkingSpot:"residentBay",parking:"residentBay",parkingStrip:"visitorBay",publicParking:"visitorBay",
  elevatedStation:"platform",pond:"waterGarden",decoFountain:"waterGarden",
  gallery:"culture",amphitheater:"culture",university:"university",
  bench:"bench",railOrder:"stock",governance:"law",civicFollow:"follow"
}));

function deed(best,key) {
  remember(best,key);
  if (key==="bench") remember(best,"paving");
}

export function recordCivicAction(w,op,changedRate=false) {
  const best=w.flags.campaign?.civic?.best;
  if (!best) return;
  const key=changedRate ? "rate" : deeds.get(op.kind);
  if (!key || best[key]) return;
  // A same-month undo must also retract the first placement. Do not
  // restore unrelated evidence collected while the tile was selected.
  const last=w.undoStack?.at(-1);
  if (last?.op===op) last.civicKeys=key==="bench" && !best.paving ? [key,"paving"] : [key];
  deed(best,key);
}

function observe(w,best) {
  const p=w.flags.campaign, s=w.infrastructure, c=w.last?.census, t=w.goods?.totals;
  if (s) {
    remember(best,"farms",s.counts.farm);
    if (s.counts.hospital) remember(best,"hospital");
    if (s.population>=100 && s.garbageShare>=.95 && !p.waste && !p.sewage && s.counts.sanitation)
      remember(best,"clean");
  }
  if (t?.delivered>(t.walked||0)) remember(best,"van");
  if (t?.railExports) remember(best,"export");
  if (c?.P) {
    remember(best,"riders",c.riders);
    remember(best,"approval",c.approval);
    if (c.P>=100 && w.last.budget?.netYr>=0) remember(best,"surplus");
  }
  for (const site of w.utilities?.sites.values()||[]) {
    if (site.active && ["well","wind","solar"].includes(site.kind)) remember(best,site.kind);
  }
  if (!best.park && w.citizens.some(c=>!c.dead && c.parkMonths)) remember(best,"park");
  if (!best.memory && w.citizens.some(c=>!c.dead && c.treeMonths)) remember(best,"memory");

  const built=code=>w.civic.includes(code);
  if (built(CIVIC.MARKET)) remember(best,"market");
  if (built(CIVIC.PARKING) || built(CIVIC.PARKING_SPOT) || built(CIVIC.RESIDENT_STRIP)) remember(best,"residentBay");
  if (built(CIVIC.PUBLIC_PARKING) || built(CIVIC.PARKING_STRIP)) remember(best,"visitorBay");
  if (built(CIVIC.UNIVERSITY)) remember(best,"university");
  if (built(CIVIC.GALLERY) || built(CIVIC.AMPHITHEATER)) remember(best,"culture");
  if (built(CIVIC.POND) || built(CIVIC.DECO_FOUNTAIN)) remember(best,"waterGarden");
  if (w.wall.includes(1)) remember(best,"wall");
  if (w.elevated.includes(2)) remember(best,"platform");
  if (w.decoration.includes(DECORATION.BENCH)) deed(best,"bench");
  if (Object.values(w.railYards).some(orders=>orders[0] || orders.length>1)) remember(best,"stock");
  if (Object.keys(w.events.governance||{}).length) remember(best,"law");
  if (Object.values(w.rates).some(r=>r!==8)) remember(best,"rate");
  if (!best.wide && boulevardMap(w).some(Boolean)) remember(best,"wide");
  if (c?.policeStations) remember(best,"police");
  if (!best.safe || !best.heavy || !best.paving || !best.camera || !best.overpass) {
    for (let i=0;i<w.civic.length;i++) {
      if (w.zone[i]===ZONE.R && w.occupants[i]) {
        if (w.maxTier[i]===3) best.heavy=1;
        if (w.policeCov[i]) best.patrol=1;
        if (w.fireCov[i] && w.policeCov[i]) best.safe=1;
      }
      if (w.cam[i] && w.policeCov[i]) best.camera=1;
      if (w.footpath[i] && w.surface[i]===SURFACE.CONCRETE) best.paving=1;
      if (w.elevated[i] && (w.road[i] || w.rail[i])) best.overpass=1;
    }
  }
  const work=w.greatWork,v=p.victory;
  if (work) {
    if (!(best.builders>=LIMITS.get("builders"))) remember(best,"builders",Object.keys(work.roll).length);
    remember(best,"crates",work.used-STARTING_STOCK);
    remember(best,"sections",work.stage);
    remember(best,"years",(w.tick-work.started)/12);
  }
  if (v) {
    remember(best,"builders",v.builders);
    remember(best,"sections",v.opened.length-1);
    remember(best,"crates",LIMITS.get("crates"));
    remember(best,"years",v.elapsed/12);
  }
}

// Import the evidence an older city actually kept. No replay, no payout,
// and no repeated history scan on later loads. An undo cancels the last
// tile placement, even if a tax change came between them.
function recoverHistory(w,best) {
  const rates={R:8,C:8,I:8};
  let pending=null;
  const commit=()=>{ if (pending) deed(best,pending); pending=null; };
  for (const entry of w.log) {
    const op=entry?.op;
    if (!op) continue;
    if (op.kind==="undo") { pending=null; continue; }
    if (op.kind==="rate") {
      if (op.zone in rates && Number.isInteger(op.value) && rates[op.zone]!==op.value) {
        rates[op.zone]=op.value;
        remember(best,"rate");
      }
      continue;
    }
    if (["toggle","cheat","choice"].includes(op.kind)) continue;
    commit();
    pending=deeds.get(op.kind);
  }
  commit();
  for (const year of w.history) {
    if (year.P>=100 && year.income>=year.upkeep) remember(best,"surplus");
    if (year.P) remember(best,"approval",year.approval);
  }
}

export function restoreCivic(w,legacy) {
  const p=w.flags.campaign;
  if (!p) return;
  if (legacy) {
    p.civic={best:{},paid:[]};
    recoverHistory(w,p.civic.best);
    observe(w,p.civic.best);
    for (const a of ASSIGNMENTS) if (a.award && earned(p,a))
      for (const s of a.steps) remember(p.civic.best,s.key,s.target);
  }
  if (!validRecord(p.civic,p) || p.civic.paid.some(id=>!ASSIGNMENTS.some(a=>a.id===id && a.chapter<=p.chapter)))
    throw Error("Invalid civic assignment record");
}

// A current chapter award can also be earned through earlier evidence.
// Both paths settle the identical offer, and only one can issue a receipt.
export function payAssignment(w,a) {
  const p=w.flags.campaign;
  if (earned(p,a) || a.chapter>p.chapter) return;
  const amount=post(w,a.award?"charter":"assignments",a.reward);
  if (a.award) p.awards.push(a.chapter);
  else p.civic.paid.push(a.id);
  (p.civic.receipts??={})[a.id]=amount;
  return "CITY CHARTER — "+a.title+". §"+amount.toLocaleString("en-US")+" received. "+a.impact;
}

export function civicTick(w) {
  const p=w.flags.campaign;
  if (!p?.civic) return [];
  const {best}=p.civic;
  observe(w,best);
  const rewards=[];
  for (const a of ASSIGNMENTS) {
    if (!complete(best,a)) continue;
    const message=payAssignment(w,a);
    if (message) rewards.push(message);
  }
  return rewards;
}
