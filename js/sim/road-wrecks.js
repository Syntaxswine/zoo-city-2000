// A clearance lasts less than a month. Keep just the pair still being
// towed, with the approach information needed to resume the same scene.
import { MONTH } from "./signals.js";

export const CLEARANCE_TIME=1.45;
export const rearGap=.63, scrapeGap=.36;
export const queueGap=kind=>kind==="rear-end" ? rearGap : scrapeGap;

export function packWrecks(rows) {
  const car=c=>[c.origin,c.driverId||0,c.from,c.model,c.speed,c.at,!!c.inner];
  return rows.filter(h=>h.at+CLEARANCE_TIME>MONTH).map(h=>
    [h.tile,h.at,h.kind||"junction",car(h.car),car(h.other)]);
}

export function readWrecks(w,rows) {
  const valid=b=>{if(!b) throw Error("Invalid road clearance");};
  const tile=i=>Number.isSafeInteger(i) && i>=0 && i<w.w*w.h;
  const places=new Set(), origins=new Set();
  valid(Array.isArray(rows) && rows.length<=32);
  return rows.map(row=>{
    valid(Array.isArray(row) && row.length===5);
    const [i,at,kind]=row;
    valid(tile(i) && !places.has(i) && Number.isFinite(at) && at>=0 && at<MONTH &&
      ["junction","rear-end","sideswipe"].includes(kind));
    places.add(i);
    function vehicle(a) {
      valid(Array.isArray(a) && a.length===7);
      const [origin,driverId,from,model,speed,t,inner]=a;
      valid(tile(origin) && !origins.has(origin) && tile(from) &&
        Math.abs(from%w.w-i%w.w)+Math.abs(Math.floor(from/w.w)-Math.floor(i/w.w))===1 &&
        Number.isSafeInteger(driverId) && driverId>=0 && (model==="lorry" || model==="saloon") &&
        Number.isFinite(speed) && speed>0 && speed<=4 && Number.isFinite(t) && Math.abs(t)<5 &&
        typeof inner==="boolean");
      origins.add(origin);
      return {origin,driverId,from,model,speed,at:t,inner,axis:Math.abs(i-from)};
    }
    const car=vehicle(row[3]),other=vehicle(row[4]);
    valid(kind==="junction" ? car.axis!==other.axis : car.from===other.from);
    return {tile:i,at,kind,car,other};
  });
}

// Index the active pieces once per plan. The two wrecks are taken off the
// route when towed. Hold a replacement at its origin until the road opens.
export function closures(w,now) {
  const blocks=new Map(), drivers=new Map();
  function add(hit,start,prior) {
    const {tile,car,other,kind="junction"}=hit;
    const until=start+CLEARANCE_TIME;
    if (until<=0 || w.road[tile]!==1) return;
    for(const c of [car,other]) drivers.set(c.origin,{start,until,prior});
    if(!blocks.has(tile)) blocks.set(tile,[]);
    blocks.get(tile).push({start,until,dir:tile-other.from,offset:(hit.at-other.at)*other.speed,kind});
  }
  for(const hit of w.roadIncidents||[]) add(hit,hit.at-MONTH,true);
  for(const hit of now) add(hit,hit.at,false);
  return {blocks,drivers};
}

// Protect both approaches to a junction and the passing lane during a
// sideswipe. A rear-end wreck leaves the opposing lane open.
export function brake(blocks,tile,dir,left,at,delta) {
  for(const b of blocks.get(tile)||[]) {
    if (at<b.start || at>=b.until || b.kind==="rear-end" && dir!==b.dir) continue;
    let gap=.92;
    if(b.kind!=="junction") {
      if(dir===b.dir) gap=.72+queueGap(b.kind)-b.offset;
      else if(dir===-b.dir) gap=.83+b.offset;
    }
    if(left>=-.01) delta=Math.min(delta,Math.max(0,left-gap));
  }
  return delta;
}
