// The city retains the charter and its honours after old dispatches
// leave the newspaper archive. Dates are months since founding.
import { KNOBS } from "./rules.js";

export const CRISIS = 4;
export const CHAPTERS = Object.freeze([
  { name:"The River Settlement", target:100, grant:2500, bonus:"Run five farms",
    story:"The first families need cottages, a harvest and clean water. Put four farms on the floodplain and give the settlement enough water and power.",
    tools:"R market farm fire road footpath plaza tree bench flowers fountain grass dirt concrete wall well wind" },
  { name:"Company Town", target:350, grant:3500, bonus:"Make a van delivery",
    story:"The mills are hiring. Bring shops and factories within walking distance of homes. A delivery van can take a longer route to market.",
    tools:"C I delivery police cemetery governor pump coal" },
  { name:"The Growing City", target:650, grant:3000, bonus:"Carry a rail commuter",
    story:"The morning train puts new districts within reach. Give residents a local doctor, a library and two accessible stops on one railway.",
    tools:"rail station railYard passengerStation doctor library gallery park largePark pond decoFountain parkingSpot parking residentStrip publicParking parkingStrip zoo centre oil solar" },
  { name:"The Industrial Age", target:950, grant:3500, bonus:"Export goods by rail",
    story:"The factories are working double shifts. Move goods by truck and keep the shops stocked. A warehouse can export by road, or send trucks to the commercial rail yard.",
    tools:"warehouse freightYard elevatedRail elevatedStation hospital camera" },
  { name:"The Sanitation Crisis", target:1200, grant:2500, bonus:"Operate a hospital",
    story:`Refuse is piling up. Connect neighbourhood depots to one city dump. Leave a clear 13×13 site within ${KNOBS.ROAD_REACH} tiles of a road for the Great Work.`,
    tools:"sanitation garbage largeMarket university amphitheater" },
  { name:"The Metropolis", target:1500, grant:1200, bonus:"Reach 75% approval",
    story:"The council commissions a monument. Fund the foundations, balance the books and keep essential services running for half a year.",
    tools:"greatWork nuclear", months:6 },
  { name:"The Great Work", target:null, grant:0,
    story:"Six openings will mark the work of generations. Keep a route open for builders and materials. Set the final stone to win the campaign and keep your city.",
    tools:"" },
].map(c=>Object.freeze({months:KNOBS.CHAPTER_MONTHS,...c,tools:Object.freeze(c.tools.split(" ").filter(Boolean))})));
export const FINAL = CHAPTERS.length-1;
export const FREIGHT_GOAL = 40;

export function newCampaign() {
  return {version:2, chapter:0, stable:0, entered:0, waste:0, sewage:0,
    dates:[0], awards:[], civic:{best:{},paid:[]}, freight:0, peak:0, births:0, deaths:0, victory:null};
}

// Demolition and the rolling news archive must never erase a dedication.
// Use the actual closing announcement for the last builder, since many
// people can work on the same shift. It can be missing in an old save.
export function dedication(w,people) {
  const work=w.greatWork, roll=Object.values(work.roll);
  const tick=work.opened.at(-1);
  const stone=w.events.log.find(e=>e.id==="greatWork" && e.t===tick && e.tile===work.site);
  const first=roll.reduce((a,b)=>!a || a.first>b.first ? b : a,null);
  return {tick,elapsed:tick-work.started+1,people,builders:roll.length,
    first:first?.name||"",last:work.roll[stone?.who?.[0]]?.name||"",
    spent:work.spent+KNOBS.COST.greatWork,opened:work.opened.slice()};
}

export function readCampaign(p,w) {
  const valid=test=>{ if (!test) throw Error("Invalid campaign state"); };
  const count=(v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v) && v>=0 && v<=max;
  const date=v=>count(v,w.tick);
  const legacy=p.version===undefined;
  valid((legacy || p.version===2) && count(p.chapter,legacy ? 4 : FINAL) &&
    count(p.stable,(legacy ? KNOBS.CHAPTER_MONTHS : CHAPTERS[p.chapter].months)-1) &&
    date(p.entered) && [p.waste,p.sewage].every(n=>Number.isFinite(n) && n>=0));
  if (legacy) {
    // The old crisis already had collection routes. Old Metropolis cities
    // had every tool and may already have a monument under construction.
    const chapter=[0,1,2,CRISIS,FINAL][p.chapter];
    const next={...newCampaign(),chapter,entered:p.entered,waste:p.waste,sewage:p.sewage,
      stable:chapter===CRISIS ? p.stable : 0,peak:w.citizens.length};
    for (const year of w.history) if (count(year.P)) next.peak=Math.max(next.peak,year.P);
    next.dates=Array(chapter+1).fill(null);
    next.dates[0]=0;
    next.dates[chapter]=p.entered;
    if (chapter===FINAL && w.greatWork?.stage===6) {
      // A completed monument was already standing when the old city
      // arrived. Honour it immediately, with no replay or second payment.
      next.victory=dedication(w,w.tick===w.greatWork.opened.at(-1)+1 ? w.citizens.length : null);
    }
    return next;
  }
  valid(Array.isArray(p.dates) && p.dates.length===p.chapter+1 && p.dates.every(t=>t===null || date(t)));
  valid(Array.isArray(p.awards) && p.awards.length<=FINAL && new Set(p.awards).size===p.awards.length &&
    p.awards.every(i=>count(i,Math.min(FINAL-1,p.chapter))));
  valid([p.peak,p.births,p.deaths].every(v=>count(v)) && count(p.freight,FREIGHT_GOAL));
  const v=p.victory;
  if (v!==null) {
    valid(p.chapter===FINAL && v && date(v.tick) && (v.people===null || count(v.people)) &&
      [v.elapsed,v.builders,v.spent].every(n=>count(n) && n>0) &&
      [v.first,v.last].every(s=>typeof s==="string" && s.length<=128) &&
      Array.isArray(v.opened) && v.opened.length===7 && v.opened.at(-1)===v.tick &&
      v.elapsed===v.tick-v.opened[0]+1 && v.opened.every((t,i)=>date(t) && (!i || t>=v.opened[i-1])));
  }
  return structuredClone(p);
}
