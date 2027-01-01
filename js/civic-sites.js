// Offer suggestions only on request. Rank the current terrain once,
// then ask the normal placement preview about likely sites. Never apply.
import { CIVIC, CIVIC_SIDE, SURFACE, TERRAIN, ZONE } from "./sim/world.js";
import { alternateFrontage, costOf, needsTruckGate, roadL } from "./sim/ops.js";
import { floodplain } from "./sim/progression.js";
import { previewBoulevards } from "./boulevards.js";
import { KNOBS } from "./sim/rules.js";

const line=new Set(["camera","rail","road","elevatedRail","wall","footpath"]);
const square=new Set(["tree","concrete","plaza","R"]);

// A valid plot on the empty entrance road can be miles from the people
// who need it. Measure proximity with two linear sweeps on demand only.
function neighbours(w,id) {
  const plaza=id==="plaza" || id==="concrete" || id==="footpath" || id==="bench";
  const stops=plaza && (w.rail.includes(2) || w.elevated.includes(2));
  const freight=id==="delivery" || id==="warehouse";
  const byRail=yards.has(id);
  const byShop=id==="parkingStrip" || id==="market";
  const busy=id==="tree" || id==="camera" || id==="road" || id==="elevatedRail";
  const span=w.w, d=new Uint16Array(w.road.length), far=span+w.h;
  if (["farm","well","wind","solar","sanitation","cemetery","wall"].includes(id)) return null;
  d.fill(far);
  for (let i=0;i<d.length;i++) {
    const home=w.zone[i]===ZONE.R && w.occupants[i];
    const target=stops ? w.rail[i]===2 || w.elevated[i]===2 :
      byRail ? w.rail[i]===1 : freight ? w.zone[i]===ZONE.I || w.civic[i]===CIVIC.FARM :
      byShop ? w.zone[i]===ZONE.C && w.tier[i] : busy ? w.traffic[i] :
      id==="garbage" ? home && !w.infrastructure?.covers.garbage[i] : home;
    if (target) d[i]=0;
    else d[i]=Math.min(i%span ? d[i-1]+1 : far,i>=span ? d[i-span]+1 : far);
  }
  for (let i=d.length-1;i>=0;i--) {
    if ((i+1)%span && d[i]>d[i+1]+1) d[i]=d[i+1]+1;
    if (i+span<d.length && d[i]>d[i+span]+1) d[i]=d[i+span]+1;
  }
  return d;
}
const yards=new Set(["railYard","freightYard"]);

// Most starting roads stop well short of the river. Find a clear route
// for the ordinary L-drag and prove a farm fits beside it on a scratch road
// layer. No city arrays are changed while the player considers the offer.
export function farmApproach(w,origin) {
  const land=floodplain(w), n=w.w, roads=[], options=[];
  const clear=i=>w.terrain[i]!==TERRAIN.WATER && !w.road[i] && !w.footpath[i] &&
    !w.zone[i] && !w.civic[i] && !w.rail[i] && !w.elevated[i] && !w.wall[i] &&
    !w.rubble[i] && !w.burning[i] && !w.flooded[i];
  const distance=(i,j)=>Math.abs(i%n-j%n)+Math.abs(Math.floor(i/n)-Math.floor(j/n));
  for (let i=0;i<w.road.length;i++) if (w.road[i]===1) roads.push(i);
  roads.sort((a,b)=>distance(a,origin)-distance(b,origin));
  const front=roads.slice(0,32);
  for (let i=0;i<land.length-n;i++) {
    if (i%n===n-1) continue;
    const lot=[i,i+1,i+n,i+n+1];
    if (!lot.some(j=>land[j]) || !lot.every(clear)) continue;
    for (const end of [i-1,i+2,i-n,i+2*n]) {
      if (end<0 || end>=land.length || distance(i,end)>2 || !clear(end)) continue;
      let start=end, length=Infinity;
      for (const j of front) if (distance(j,end)<length) { start=j;length=distance(j,end); }
      options.push({i,lot,start,end,score:(front.length?length:0)+distance(origin,end)*.1});
    }
  }
  options.sort((a,b)=>a.score-b.score);
  for (const {i,lot,start,end} of options.slice(0,256)) {
    for (const [from,to] of [[start,end],[end,start]]) {
      const tiles=roadL(w,from%n,Math.floor(from/n),to%n,Math.floor(to/n)).filter(j=>!w.road[j]);
      if (!tiles.length || !tiles.every(j=>clear(j) && !lot.includes(j))) continue;
      const op={kind:"road",tiles},plan=costOf(w,op);
      if (plan.reason || plan.tiles.length!==tiles.length) continue;
      const scratch={...w,road:w.road.slice(),roadsDirty:true,
        roadDist:w.roadDist.slice(),walkDist:w.walkDist.slice()};
      for (const j of tiles) scratch.road[j]=1;
      const farm={kind:"farm",tx:i%n,ty:Math.floor(i/n)};
      if (!costOf(scratch,farm).reason) return {op,tiles,cost:plan.cost,anchor:tiles[0],farm};
    }
  }
  return null;
}

function proposals(w,id,i) {
  const tx=i%w.w,ty=Math.floor(i/w.w);
  if (square.has(id)) return [{...(id==="R" ? {kind:"zone",zone:ZONE.R,density:3} : {kind:id}),x0:tx,x1:tx,y0:ty,y1:ty}];
  if (id==="road" || id==="elevatedRail") {
    const opts=[];
    for (const [d,offset,position] of [[1,w.w,tx],[w.w,1,ty]]) {
      if (position<1 || position+1>=(d===1?w.w:w.h)) continue;
      const tiles=[i-d,i,i+d];
      if (id==="road" && ![offset,-offset].some(side=>tiles.every(j=>w.road[j+side]))) continue;
      if (id==="elevatedRail" && tiles.every(j=>w.road[j] || w.rail[j])) continue;
      if (tiles.some(j=>w.zone[j] || w.footpath[j])) continue;
      opts.push({kind:id,tiles});
    }
    return opts;
  }
  return [line.has(id) ? {kind:id,tiles:[i]} : {kind:id,tx,ty}];
}

export function suggestSite(w,id,origin) {
  const n=w.w*w.h, side=CIVIC_SIDE[id]||1, sites=[];
  const fertile=id==="farm" ? floodplain(w) : null;
  const near=neighbours(w,id);
  const x0=origin%w.w,y0=Math.floor(origin/w.w);
  const rail=id==="station", raised=id==="elevatedStation", camera=id==="camera";
  const beside=["tree","footpath","park","pond","decoFountain","concrete","plaza","R","parkingSpot","parkingStrip","residentStrip"].includes(id);
  const needRoad=!yards.has(id) && side>1 && !KNOBS.UTILITIES[id] && !["cemetery","largePark","pond","decoFountain","parkingStrip","residentStrip"].includes(id);
  const needGate=needsTruckGate(id) || id==="parking" || id==="publicParking";
  // Check the same perimeter as placement before ranking the best candidates.
  const inReach=i=>{
    const d=w.roadDist, end=side-1;
    for (let k=0;k<side;k++) {
      if (Math.min(d[i+k],d[i+k+end*w.w],d[i+k*w.w],d[i+k*w.w+end])<=KNOBS.ROAD_REACH) return true;
    }
    return false;
  };
  const frontage=(i,x,y)=>{
    for (let d=0;d<side;d++) {
      if ((x && w.road[i-1+w.w*d]) || (x+side<w.w && w.road[i+side+w.w*d]) ||
          (y && w.road[i-w.w+d]) || (y+side<w.h && w.road[i+side*w.w+d])) return true;
    }
    return false;
  };
  for (let i=0;i<n;i++) {
    const x=i%w.w, y=Math.floor(i/w.w);
    if (x+side>w.w || y+side>w.h || w.zone[i] || w.civic[i]) continue;
    if (camera) { if (!w.road[i] || !w.policeCov[i] || w.cam[i]) continue; }
    else if (rail) { if (w.rail[i]!==1) continue; }
    else if (raised) { if (w.elevated[i]!==1) continue; }
    else if (id==="elevatedRail") { if (!w.road[i] && !w.rail[i]) continue; }
    else if (id==="bench") { if (!w.footpath[i] || w.surface[i]!==SURFACE.CONCRETE || w.decoration[i]) continue; }
    else {
      if (w.road[i] || w.footpath[i] || w.wall[i] || w.terrain[i]===TERRAIN.WATER) continue;
      if (id==="footpath" && w.surface[i]!==SURFACE.CONCRETE) continue;
      if (id==="concrete" && w.surface[i]===SURFACE.CONCRETE) continue;
      if (id==="tree" && (w.surface[i]===SURFACE.CONCRETE || w.terrain[i]===TERRAIN.TREE)) continue;
      if (fertile && !(fertile[i]||fertile[i+1]||fertile[i+w.w]||fertile[i+w.w+1])) continue;
      if (needRoad && !(needGate ? frontage(i,x,y) : inReach(i)) && !alternateFrontage(w,x,y,side)) continue;
      if (id==="R" && w.walkDist[i]>KNOBS.ROAD_REACH) continue;
    }
    let score=Math.abs(x-x0)+Math.abs(y-y0)+(near ? 10*near[i] : 0);
    if (beside && !frontage(i,x,y)) score+=n;
    if (w.terrain[i]===TERRAIN.TREE) score+=10;
    if (id==="station" && w.roadDist[i]>KNOBS.ROAD_REACH) score+=n;
    if (id==="fire" && w.policeCov[i]) score-=25;
    if (id==="police" && w.fireCov[i]) score-=25;
    sites.push({i,score});
  }
  sites.sort((a,b)=>a.score-b.score);
  for (const {i} of sites.slice(0,384)) {
    for (const op of proposals(w,id,i)) {
      const plan=costOf(w,op);
      if (plan.reason || !plan.tiles.length || plan.evicts || plan.replaced ||
          plan.tiles.some(t=>w.zone[t.i])) continue;
      if ((id==="road" || id==="elevatedRail") && plan.tiles.length!==3) continue;
      if (id==="road" && !previewBoulevards(w,plan.tiles).size) continue;
      return {anchor:i,tiles:plan.tiles.map(t=>t.i),cost:plan.cost,op};
    }
  }
  return null;
}
