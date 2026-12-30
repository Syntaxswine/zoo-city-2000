// Monthly goods ledger. Only the stock, booked consignments and last
// month's receipts survive a save. All routing and reports are derived.
import { CIVIC, ZONE, isPart, sideOf, siteTiles, jobsOf, civicAnchorOf } from "./world.js";
import { KNOBS } from "./rules.js";
import { deliverMaterials, materialsWanted } from "./great-work.js";
import { crossable } from "./reach.js";
import { driveable } from "./refuse.js";
import { freightDrive } from "./rail-fleet.js";
import { outsideConnected, roadExit } from "./outside.js";
import { goodsMap, goodsPath, goodsTrip } from "./goods-routes.js";
import { boulevardMap, section } from "../boulevards.js";

const reports=new WeakMap();
const open=(w,i)=>!w.flooded[i] && !w.burning[i] && !w.rubble[i];
function siteOpen(w,i) {
  return open(w,i) && ((!w.civic[i] && !w.big[i]) || siteTiles(w,i).every(j=>open(w,j)));
}
const kindAt=(w,i)=>w.civic[i]===CIVIC.WAREHOUSE ? "warehouse" :
  w.civic[i]===CIVIC.DELIVERY ? "delivery" : "";
const industry=(w,i)=>w.zone[i]===ZONE.I && w.tier[i]>0 && !isPart(w,i);
const store=(w,i)=>w.zone[i]===ZONE.C && w.tier[i]>0 && !isPart(w,i);
const maker=(w,i)=>industry(w,i) || w.civic[i]===CIVIC.FARM;
const demandAt=(w,i)=>[0,1,2,4][w.tier[i]]*sideOf(w,i)**2;
const available=s=>s?.open ? s.stock : 0;

// Inspecting, hovering or panning must never create goods, order a
// truck, spend a random draw or touch the simulation's next month.
function survey(w) {
  const {inventory,totals,runs}=w.goods;
  const hubs=new Map(), sources=new Map(), shops=new Map(), yards=new Map();
  const incoming=new Map(), fleet=new Map();
  const credit=(i,n)=>incoming.set(i,(incoming.get(i)||0)+n);
  let supplied=0, goods=0;
  for (const r of runs) {
    if (r.hub>=0) fleet.set(r.hub,1+(fleet.get(r.hub)||0));
    if (!r.delivered) {
      credit(r.target,r.amount);
      for (const s of r.stops||[]) if (!s.done) credit(s.target,s.amount);
    }
  }
  for (let i=0;i<w.road.length;i++) {
    const c=w.civic[i];
    if (c===CIVIC.FREIGHT_YARD) {
      const connected=outsideConnected(w,i), gates=!!freightDrive(w,i)?.open;
      yards.set(i,{connected,gates,exported:totals.yards?.[i]||0});
    } else if (kindAt(w,i)) {
      const kind=kindAt(w,i), large=kind==="warehouse", entry=inventory[i];
      hubs.set(i,{kind,range:large ? KNOBS.WAREHOUSE_RANGE : KNOBS.DELIVERY_RANGE,
        fleet:large ? KNOBS.WAREHOUSE_TRUCKS : 1, active:fleet.get(i)||0, open:siteOpen(w,i),
        doors:0,suppliers:0,shops:0,stock:large && entry?.type===kind ? entry.stock : 0,
        capacity:large ? KNOBS.WAREHOUSE_STOCK : 0,incoming:incoming.get(i)||0});
    } else if (maker(w,i)) {
      const type=c===CIVIC.FARM ? "farm" : "factory";
      const base=c===CIVIC.FARM ? 8 : [0,3,6,12][w.tier[i]]*sideOf(w,i)**2;
      const open=siteOpen(w,i);
      // A family enterprise starts small and scales with its workforce.
      const staff=Math.min(1,w.staff[i]/Math.max(1,jobsOf(w,i)));
      const production=open ? Math.ceil(base*(.5+.5*staff)) : 0;
      const stock=inventory[i]?.type===type ? inventory[i].stock : 0;
      sources.set(i,{type,production,open,stock:Math.min(stock,base*6),capacity:base*6});
    } else if (store(w,i)) {
      const need=demandAt(w,i), capacity=need*8;
      const entry=inventory[i]?.type==="shop" ? inventory[i] : null;
      const stock=Math.min(capacity,entry?.stock ?? need*3);
      shops.set(i,{type:"shop",open:siteOpen(w,i),stock,monthly:need,capacity,
        shortage:entry?.shortage||0,incoming:incoming.get(i)||0});
      if (stock>=need) supplied++;
      goods+=stock;
    }
  }
  for (const [i,h] of hubs) {
    if (!h.open) continue;
    const m=goodsMap(w,i,h.range);
    h.doors=m.doors.length;
    for (const a of sources.keys()) if (m.lots.has(a)) h.suppliers++;
    for (const a of shops.keys()) if (m.lots.has(a)) h.shops++;
  }
  // One connection opens the market. Extra yards add physical capacity,
  // but cannot multiply the bonus just by touching the same line.
  const railExports=totals.railExports||0;
  const demand=exportDemand(w,yards);
  return {hubs,sources,shops,yards,demand,supplied,goods,delivered:totals.delivered||0,
    walked:totals.walked||0,exported:railExports+(totals.roadExports||0),railExports,
    delayed:runs.filter(r=>r.delay>0).length};
}

export function goodsReport(w) {
  const old=reports.get(w);
  if (old?.tick===w.tick && old.state===w.goods && old.infra===w.infrastructure &&
      old.revision===w._roadRevision) return old.report;
  const report=survey(w);
  reports.set(w,{tick:w.tick,state:w.goods,infra:w.infrastructure,revision:w._roadRevision,report});
  return report;
}

// Only yards require a graph check. Most cities have none, so the
// monthly demand equations do not need to build a full inspection report.
export function exportDemand(w,yards) {
  if (!w.goods) return 0;
  const totals=w.goods.totals;
  let boost=Math.min(.15,(totals.roadExports||0)/100);
  for (let i=w.civic.indexOf(CIVIC.FREIGHT_YARD);i>=0;i=w.civic.indexOf(CIVIC.FREIGHT_YARD,i+1)) {
    const yard=yards?.get(i);
    if (yard ? yard.gates && yard.connected : freightDrive(w,i)?.open && outsideConnected(w,i)) {
      boost+=KNOBS.RAIL_MARKET+Math.min(.30,(totals.railExports||0)/80);
      break;
    }
  }
  return boost;
}

// A waybill owns one consignment until it reaches the gate. The public
// account charges for materials as the crew uses them. A returning truck
// has already unloaded and must not appear among incoming consignments.
export function worksDeliveryInfo(w) {
  const info={incoming:0,trucks:0,porters:0,delayed:0};
  if (!w.greatWork) return info;
  for (const r of w.goods.runs) {
    if (r.mode!=="works" || r.delivered || r.target!==w.greatWork.site) continue;
    info.incoming+=r.amount;
    if (r.kind==="walk") info.porters++;
    else info.trucks++;
    if (r.delay) info.delayed++;
  }
  return info;
}

// A truck has to use both public gates of a rail yard. Its seven
// internal lane tiles belong to that yard, never to the public graph.
export function goodsRouteOpen(w,r) {
  if (r.hub>=0 && (kindAt(w,r.hub)!==r.kind || !siteOpen(w,r.hub))) return false;
  if (!r.delivered) {
    if (r.source!==r.hub && !maker(w,r.source)) return false;
    if (!siteOpen(w,r.source) || !siteOpen(w,r.target)) return false;
    if (r.mode==="rail") {
      if (!outsideConnected(w,r.target) || !freightDrive(w,r.target)?.open) return false;
    } else if (r.mode==="road") {
      if (r.target!==roadExit(w)) return false;
    } else if (r.mode==="works") {
      if (w.greatWork?.site!==r.target || w.greatWork.stage>=6) return false;
    } else if (r.mode!=="collect" && !store(w,r.target)) return false;
  }
  for (let k=0;k<r.path.length;k++) {
    const i=r.path[k], j=r.path[k-1];
    const foot=r.kind==="walk" && w.footpath[i] && open(w,i);
    if (!foot && !driveable(w,i)) {
      if (r.mode!=="rail" || civicAnchorOf(w,i)!==r.target ||
          w.civic[r.target]!==CIVIC.FREIGHT_YARD || !open(w,i)) return false;
    } else if (k && (w.road[j] || w.footpath[j]) && !crossable(w,j,i)) return false;
  }
  return true;
}

// Schedule the coming month once. Rendering can interpolate between
// the two positions without tying sales to frame rate or camera distance.
const speed=r=>r.kind==="warehouse" ? 15 : r.kind==="delivery" ? 10 : 3;
function timetable(w,runs) {
  const wide=boulevardMap(w), load=new Map();
  for (const r of runs) if (r.kind!=="walk") {
    const weight=r.kind==="warehouse" ? 4 : 2;
    // A truck loading at a distant farm doesn't slow down the shop
    // street yet. Count only the next month's cruising distance.
    const head=Math.floor(r.progress);
    const span=r.lag===1 ? 1 : speed(r);
    const approach=r.path.slice(head,head+span+1);
    for (const i of new Set(approach)) load.set(i,(load.get(i)||0)+weight);
  }
  function cost(i) {
    if (!w.road[i]) return 1;
    const tiles=section(w,i,wide[i]);
    let volume=0;
    for (const j of tiles) volume+=w.traffic[j]+(load.get(j)||0);
    const excess=volume/(tiles.length*KNOBS.GOODS_CONGESTION)-1;
    return (1+Math.max(0,Math.min(4,excess)))/(1+.15*(tiles.length-1));
  }
  const departures=new Map(), gates=new Map();
  for (const r of runs) {
    const foot=r.kind==="walk";
    let budget=speed(r);
    // Space a warehouse's departures over the first month, including
    // when several rigs share the same driveway. The clock and the
    // scheduler use the same layover so a truck never outruns its cargo.
    const starting=r.kind==="warehouse" && !r.progress && r.path.length>1;
    const leader=starting && gates.get(r.path[0]);
    if (starting) {
      const ahead=departures.get(r.hub)||0;
      const slot=Math.min(.88,.08*ahead);
      // Conserve a long truck's length at a shared driveway. Compute the
      // previous rig's clearance using its actual speed in the jam. When
      // no slot is left, keep the order and retry ahead of new bookings.
      const clear=leader ? leader.lag+1.3*(1-leader.lag)/leader.next : 0;
      if (clear>.98) {
        r.lag=1;
        r.next=0;
        r.delay=speed(r);
        continue;
      }
      r.lag=Math.max(slot,clear);
      budget*=1-r.lag;
      departures.set(r.hub,ahead+1);
    } else if (r.lag) r.lag=0;
    let pos=r.progress, hold=0;
    const end=r.path.length-1;
    while (budget>1e-6 && pos<end) {
      const next=Math.floor(pos)+1;
      const weight=foot ? 1 : cost(r.path[next]);
      const dist=Math.min(budget/weight,next-pos);
      if (weight>1) hold+=dist*(weight-1);
      budget-=dist*weight;
      pos+=dist;
    }
    if (starting) {
      if (leader && leader.next<leader.path.length-1) {
        // The following rig may have a less congested destination.
        // Cap its advance only while sharing the leader's lane.
        const through=Math.ceil(leader.next);
        let k=1;
        while (k<=through && leader.path[k]===r.path[k]) k++;
        if (k>through && pos>leader.next-1.3) {
          hold+=pos-leader.next+1.3;
          pos=leader.next-1.3;
        }
      }
      gates.set(r.path[0],r);
    }
    r.next=pos;
    r.delay=Math.ceil(hold);
  }
}

export function goodsPosition(r,fraction) {
  const lag=r.lag||0;
  if (lag===1 || fraction<lag) return -1;
  return r.progress+(r.next-r.progress)*Math.min(1,(fraction-lag)/(1-lag));
}

// A pending shipment owns its crates. Reserve them once at dispatch,
// credit on arrival, and return undelivered cargo to a surviving origin
// if a flood, demolished site or severed road invalidates the waybill.
function arrive(w,city,totals) {
  const runs=[];
  const receive=(i,n,walk)=>{
    const shop=city.shops.get(i);
    if (!shop?.open) return n;
    const count=Math.min(n,shop.capacity-shop.stock);
    shop.stock+=count;
    totals.delivered+=count;
    if (walk) totals.walked+=count;
    return n-count;
  };
  for (const r of w.goods.runs) {
    const origin=city.sources.get(r.source)||city.hubs.get(r.source);
    const refund=n=>{ if (origin) origin.stock=Math.min(origin.capacity,origin.stock+n); };
    if (!goodsRouteOpen(w,r)) {
      if (!r.delivered) {
        refund(r.amount);
        for (const s of r.stops||[]) if (!s.done) refund(s.amount);
      }
      continue;
    }
    r.progress=r.next;
    if (!r.delivered) {
      for (const s of r.stops||[]) if (!s.done && r.progress>=s.drop) {
        refund(receive(s.target,s.amount,false));
        s.done=true;
      }
      if (r.progress>=r.drop) {
        if (r.mode==="rail") {
          totals.railExports+=r.amount;
          totals.yards[r.target]=(totals.yards[r.target]||0)+r.amount;
        } else if (r.mode==="road") totals.roadExports+=r.amount;
        else if (r.mode==="works") refund(r.amount-deliverMaterials(w,r.amount));
        else if (r.mode==="collect") {
          const hub=city.hubs.get(r.hub);
          const count=Math.min(r.amount,hub.capacity-hub.stock);
          hub.stock+=count;
          refund(r.amount-count);
        } else refund(receive(r.target,r.amount,r.kind==="walk"));
        r.delivered=true;
      }
    }
    if (r.progress<r.path.length-1) runs.push(r);
  }
  return runs;
}

function shipments(w,city,runs) {
  const {shops,sources,hubs,yards}=city;
  const occupied=new Map(), booked=new Map();
  function reserve(i,q) { booked.set(i,(booked.get(i)||0)+q); }
  for (const r of runs) {
    if (r.hub>=0) occupied.set(r.hub,(occupied.get(r.hub)||0)+1);
    if (r.delivered) continue;
    reserve(r.target,r.amount);
    for (const s of r.stops||[]) if (!s.done) reserve(s.target,s.amount);
  }
  const site=w.greatWork?.site;
  const wanted=site!=null && siteOpen(w,site) ? materialsWanted(w) : 0;
  const needed=()=>Math.max(0,wanted-(booked.get(site)||0));
  const room=(i,s)=>s.capacity-s.stock-(booked.get(i)||0);
  const months=(i,s)=>(s.stock+(booked.get(i)||0))/s.monthly;
  const ready=([i,s])=>s.open && months(i,s)<4;
  const clients=[...shops].filter(ready);
  // Empty shelves first. Rotate equal orders, so a short route cannot
  // permanently starve the other end of a long avenue.
  if (clients.length) {
    clients.push(...clients.splice(0,w.tick%clients.length));
    clients.sort(([i,a],[j,b])=>b.shortage-a.shortage || months(i,a)-months(j,b));
  }
  const routes=[];
  for (const [hub,h] of hubs) {
    const free=h.fleet-(occupied.get(hub)||0);
    if (free<=0 || !h.doors) continue;
    const map=goodsMap(w,hub,h.range);
    const producers=[...sources].filter(([i,s])=>available(s) && map.lots.has(i));
    const large=h.kind==="warehouse", load=large ? KNOBS.WAREHOUSE_LOAD : KNOBS.DELIVERY_LOAD;
    const receivers=clients.filter(([i])=>map.lots.has(i));
    const byRoad=new Map(), districts=new Map();
    const district=i=>map.groups?.get(map.curb.get(i));
    for (const entry of producers) {
      const key=district(entry[0]);
      if (!districts.has(key)) districts.set(key,[]);
      districts.get(key).push(entry);
    }
    for (const entry of receivers) {
      const i=map.curb.get(entry[0]);
      if (!byRoad.has(i)) byRoad.set(i,[]);
      byRoad.get(i).push(entry);
    }
    routes.push({hub,h,map,large,load,producers,receivers,byRoad,free,districts,district});
  }

  function truck(group,source,target,mode) {
    const {hub,h,map,load}=group;
    const origin=source===hub ? h : sources.get(source);
    const shop=shops.get(target);
    const capacity=shop ? room(target,shop) : mode==="collect" ? room(hub,h) : mode==="works" ? needed() : load;
    const quantity=Math.min(available(origin),load,capacity);
    if (!quantity) return false;
    const trip=goodsTrip(w,map,source,target);
    if (!trip) return false;
    // Take compatible orders along the same loaded leg. All drops
    // have a real kerb on this route and share one payload limit.
    const stops=[];
    let left=Math.min(available(origin),load)-quantity;
    if (shop && left>0) {
      for (let k=trip.pickup;k<=trip.drop && left>0;k++) {
        for (const [i,s] of group.byRoad.get(trip.path[k])||[]) {
          if (i===target || months(i,s)>=4) continue;
          const amount=Math.min(room(i,s),left);
          if (amount<=0) continue;
          reserve(i,amount);
          stops.push({target:i,amount,drop:k});
          left-=amount;
        }
      }
    }
    origin.stock-=quantity+stops.reduce((a,s)=>a+s.amount,0);
    if (shop || mode==="collect" || mode==="works") reserve(target,quantity);
    runs.push({kind:h.kind,hub,source,target,mode,amount:quantity,
      path:trip.path,pickup:trip.pickup,drop:trip.drop,progress:0,delivered:false,
      ...(stops.length ? {stops} : {})});
    group.free--;
    return true;
  }

  // Give each hub a turn before a warehouse fills all twelve slots.
  // A depot near the recipient fetches the order from the factory.
  // On the opposite side of town it picks up first, then drives out.
  routes.sort((a,b)=>a.load-b.load || a.hub-b.hub);
  let placed;
  do {
    placed=false;
    for (const g of routes) {
      if (!g.free) continue;
      const {receivers,hub,h,districts,district,map}=g;
      for (const [i,s] of receivers) {
        if (months(i,s)>=4) continue;
        let sent=h.stock && truck(g,hub,i,"supply");
        if (!sent) {
          // Prefer a full load, then a short collection. On a tie use
          // the original raster order from the monthly site scan.
          const key=district(i), choices=districts.get(key);
          if (!choices) continue;
          const goal=Math.min(room(i,s),g.load);
          let best=-1, top=-Infinity;
          for (const [j,p] of choices) if (p.stock) {
            const score=Math.min(goal,p.stock)*3-map.lots.get(j)*.1;
            if (score>top) { top=score; best=j; }
          }
          if (best<0) districts.delete(key);
          else sent=truck(g,best,i,"shop");
        }
        if (sent) { placed=true; break; }
      }
    }
  } while (placed);

  // Local porters carry a single parcel per producer and month. Count
  // the gaps from both front doors as part of the ten-square walk.
  const distance=(a,b)=>Math.abs(a%w.w-b%w.w)+Math.abs(Math.floor(a/w.w)-Math.floor(b/w.w));
  const gap=(a,b)=>Math.min(...siteTiles(w,a).map(j=>distance(j,b)));
  // Index producers by neighbourhood. Distant industrial districts
  // should cost no breadth-first searches, even with thousands of shops.
  const radius=KNOBS.WALK_GOODS+4;
  const stride=Math.ceil(w.w/radius)+2;
  const cell=i=>Math.floor(i%w.w/radius)+1+stride*(1+Math.floor(i/w.w/radius));
  const nearby=new Map();
  let suppliers=0;
  for (const [j,p] of sources) if (available(p)) {
    suppliers++;
    const key=cell(j);
    if (!nearby.has(key)) nearby.set(key,[]);
    nearby.get(key).push(j);
  }
  const porters=new Set();
  for (const [i,s] of clients) {
    if (months(i,s)>=4 || porters.size===suppliers) continue;
    // Avoid a search entirely if no producer is even close in a straight line.
    const home=cell(i);
    let close=false;
    for (let y=-1;y<=1 && !close;y++) for (let x=-1;x<=1 && !close;x++) {
      const local=nearby.get(home+y*stride+x);
      close=local?.some(j=>!porters.has(j) && distance(i,j)<=radius);
    }
    if (!close) continue;
    const map=goodsMap(w,i,KNOBS.WALK_GOODS);
    let source=-1, path, shortest=Infinity;
    for (const j of map.lots.keys()) {
      if (porters.has(j) || !available(sources.get(j))) continue;
      const route=goodsPath(map,j);
      if (!route) continue;
      const d=route.length-1+gap(j,route.at(-1))+gap(i,route[0]);
      if (d>KNOBS.WALK_GOODS || d>shortest || (d===shortest && j>=source)) continue;
      shortest=d;
      source=j;
      path=route.reverse();
    }
    if (source<0) continue;
    const producer=sources.get(source);
    const amount=Math.min(3,room(i,s),producer.stock);
    producer.stock-=amount;
    porters.add(source);
    reserve(i,amount);
    runs.push({kind:"walk",hub:-1,source,target:i,mode:"walk",amount,
      path,pickup:0,drop:path.length-1,progress:0,delivered:false});
  }

  // Supply the works after shop orders but before exporting the surplus.
  // One turn per free haulier. Reserve the full load when it leaves the
  // district and count it once against the shared site stockpile.
  if (needed()) {
    for (const g of routes) {
      if (!needed()) break;
      if (!g.free || !g.map.lots.has(site)) continue;
      const suppliers=g.districts.get(g.district(site)) || [];
      const orders=suppliers.filter(([,s])=>available(s))
        .sort(([a,x],[b,y])=>Math.min(y.stock,g.load)-Math.min(x.stock,g.load) || g.map.lots.get(a)-g.map.lots.get(b));
      if (g.h.stock) truck(g,g.hub,site,"works");
      for (const [source] of orders) {
        if (!g.free || !needed()) break;
        truck(g,source,site,"works");
      }
    }
    // Small nearby workshops can also send handcarts. Search once from
    // all 169 tiles, and keep the same ten-step limit as retail orders.
    if (needed() && porters.size<suppliers) {
      const map=goodsMap(w,site,KNOBS.WALK_GOODS);
      for (const source of map.lots.keys()) {
        if (!needed()) break;
        const producer=sources.get(source);
        if (!available(producer) || porters.has(source)) continue;
        const path=goodsPath(map,source)?.reverse();
        if (!path || path.length-1+gap(source,path[0])+gap(site,path.at(-1))>KNOBS.WALK_GOODS) continue;
        const amount=Math.min(3,needed(),producer.stock);
        producer.stock-=amount;
        reserve(site,amount);
        runs.push({kind:"walk",hub:-1,source,target:site,mode:"works",amount,
          path,pickup:0,drop:path.length-1,progress:0,delivered:false});
      }
    }
  }

  // Local shops have first call on output. Keep a warehouse buffer
  // before offering excess at the rail dock or the outside road.
  const edge=roadExit(w);
  for (const g of routes) {
    if (!g.free) continue;
    const {hub,h,large,map,producers}=g;
    const rail=[...yards].filter(([,y])=>y.connected && y.gates).map(([i])=>i);
    const road=large && edge>=0 && map.roads.has(edge);
    const buffer=g.receivers.length ? KNOBS.WAREHOUSE_LOAD : 0;
    const exportFrom=i=>{
      for (const yard of rail) if (truck(g,i,yard,"rail")) return true;
      return road && truck(g,i,edge,"road");
    };
    if (large && h.stock>buffer) exportFrom(hub);
    producers.sort(([i,a],[j,b])=>b.stock-a.stock || map.lots.get(i)-map.lots.get(j));
    for (const [i,p] of producers) {
      if (!g.free) break;
      if (!p.stock) continue;
      if (large && h.stock+(booked.get(hub)||0)<buffer && truck(g,i,hub,"collect")) continue;
      if (exportFrom(i)) continue;
      if (large && room(hub,h)>0) truck(g,i,hub,"collect");
    }
  }
}

export function goodsTick(w) {
  const city=survey(w);
  const totals={delivered:0,walked:0,railExports:0,roadExports:0,yards:{}};
  const runs=arrive(w,city,totals);
  for (const s of city.sources.values()) s.stock=Math.min(s.capacity,s.stock+s.production);
  for (const s of city.shops.values()) if (s.open) {
    s.shortage=s.stock>=s.monthly ? 0 : Math.min(255,s.shortage+1);
    s.stock=Math.max(0,s.stock-s.monthly);
  }
  shipments(w,city,runs);
  if (runs.length) timetable(w,runs);
  const inventory={};
  for (const [i,s] of city.sources) inventory[i]={type:s.type,stock:s.stock};
  for (const [i,s] of city.shops) inventory[i]={type:"shop",stock:s.stock,shortage:s.shortage};
  for (const [i,h] of city.hubs) if (h.capacity) inventory[i]={type:h.kind,stock:h.stock};
  w.goods={inventory,runs,totals};
}

// Import only bounded, continuous shipments. A road may legitimately
// have been removed during a paused edit. The next tick handles it.
export function readGoods(w,data) {
  if (data==null) return {inventory:{},runs:[],totals:{}};
  const n=w.w*w.h;
  const integer=(x,limit=n)=>Number.isInteger(x) && x>=0 && x<limit;
  const record=x=>x && typeof x==="object" && !Array.isArray(x);
  const valid=x=>{ if (!x) throw Error("Invalid goods ledger"); };
  valid(record(data) && record(data.inventory) && record(data.totals) &&
    Array.isArray(data.runs) && data.runs.length<=n*4);
  for (const [i,e] of Object.entries(data.inventory)) {
    valid(integer(+i) && record(e) && ["factory","farm","shop","warehouse"].includes(e.type)
      && integer(e.stock,10000) && integer(e.shortage??0,256));
  }
  for (const [key,value] of Object.entries(data.totals)) {
    if (key==="yards") {
      valid(record(value));
      for (const [i,q] of Object.entries(value)) valid(integer(+i) && integer(q,1e8));
    } else valid(integer(value,1e8));
  }
  for (const r of data.runs) {
    valid(record(r) && integer(r.source) && integer(r.target) &&
      ["delivery","warehouse","walk"].includes(r.kind) &&
      (r.kind==="walk" ? r.hub===-1 && (r.mode==="walk" || r.mode==="works") :
        integer(r.hub) && ["shop","supply","rail","road","collect","works"].includes(r.mode)) &&
      Array.isArray(r.path) && r.path.length && r.path.length<=3*n+8 &&
      integer(r.pickup,r.path.length) && integer(r.drop,r.path.length) && r.pickup<=r.drop &&
      typeof r.delivered==="boolean" && Number.isFinite(r.progress) && Number.isFinite(r.next) &&
      r.progress>=0 && r.progress<=r.next && r.next<=r.path.length-1 &&
      (r.lag===undefined || Number.isFinite(r.lag) && r.lag>=0 && r.lag<1 ||
        r.lag===1 && r.kind==="warehouse" && r.next===0 && r.path.length>1) &&
      integer(r.delay,100) && integer(r.amount,81) && r.amount>0);
    for (const [k,i] of r.path.entries()) {
      valid(integer(i));
      const j=r.path[k-1];
      if (k) valid(Math.abs(i%w.w-j%w.w)+Math.abs(Math.floor(i/w.w)-Math.floor(j/w.w))===1);
    }
    valid(!r.stops || Array.isArray(r.stops));
    let load=r.amount;
    for (const s of r.stops||[]) {
      valid(record(s) && integer(s.target) && integer(s.amount,81) && integer(s.drop,r.drop+1) && s.drop>=r.pickup);
      load+=s.amount;
    }
    valid(load<=(r.kind==="walk" ? 3 : r.kind==="delivery" ? KNOBS.DELIVERY_LOAD : KNOBS.WAREHOUSE_LOAD));
  }
  return JSON.parse(JSON.stringify(data));
}
