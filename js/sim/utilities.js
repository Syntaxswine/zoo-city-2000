// Water and power are measured in developed tiles. A utility needs no
// road, pipe or line. Distance is measured from the nearest footprint edge.
import { CIVIC, isWaterGarden, KIND_OF_CIVIC, ZONE, civicTiles } from "./world.js";
import { KNOBS } from "./rules.js";

export function utilityDistance(dx,dy,side) {
  return Math.max(0, -dx, -dy, dx-side+1, dy-side+1);
}

// As for a dump, the tile next door receives the full effect and the
// first tile past the radius receives none. Round losses like gains.
function fade(amount,radius,d) {
  if (!amount || d>radius) return 0;
  if (d<=1) return amount;
  const level = Math.round(Math.abs(amount)*(1-(d-1)/radius));
  return level && amount<0 ? -level : level;
}

export function utilityEffect(kind,distance) {
  const spec = KNOBS.UTILITIES[kind];
  return spec ? fade(spec.value,spec.radius,distance) : 0;
}

function surroundings(w,site,spec,impact,bonus,pollution) {
  const {anchor,side} = site, {radius,value} = spec;
  const x = anchor%w.w, y = Math.floor(anchor/w.w);
  const right = Math.min(w.w-x,side+radius), bottom = Math.min(w.h-y,side+radius);
  for (let dy=-Math.min(y,radius);dy<bottom;dy++) {
    for (let dx=-Math.min(x,radius);dx<right;dx++) {
      const i = anchor + dy*w.w + dx, d = utilityDistance(dx,dy,side);
      const effect = fade(value,radius,d);
      // Adjacent plants cannot multiply a neighbourhood bonus or loss.
      if (effect>0) bonus[i] = Math.max(bonus[i],effect);
      else impact[i] = Math.min(impact[i],effect);
      pollution[i] = Math.max(pollution[i],fade(spec.pollution,radius,d));
    }
  }
}

function service(n) {
  return {supply:0,demand:0,served:new Uint8Array(n),used:0,shortage:0};
}

// Grow one square ring per active plant at a time. This visits candidate
// pairs by (distance, plant anchor, consumer tile) without materialising
// or sorting a city-sized list for every plant. Retire full plants and
// skip rows without unserved buildings. A served tile cannot be sold twice.
function allocate(w,need,demand,rows,columns,plants,network) {
  const {supply,served} = network;
  network.demand = demand;
  const limit = Math.min(supply,demand);
  network.shortage = demand-limit;
  if (!limit) return;

  // A cluster of wells can have enough capacity for the whole city.
  // Shrink the search bounds as neighbourhoods are connected, avoiding
  // scans of intervening empty ground for every remaining well.
  const byY = rows.slice(), byX = columns.slice();
  let x0=0, y0=0, x1=w.w-1, y1=w.h-1;
  for (let d=1;d<Math.max(w.w,w.h);d++) {
    while (y0<y1 && !byY[y0]) y0++;
    while (y1>y0 && !byY[y1]) y1--;
    while (x0<x1 && !byX[x0]) x0++;
    while (x1>x0 && !byX[x1]) x1--;
    let open=0;
    for (const site of plants) {
      const x = site.anchor%w.w, y = Math.floor(site.anchor/w.w);
      const left=x-d, right=x+site.side-1+d, top=y-d, bottom=y+site.side-1+d;
      if (left>x1 || right<x0 || top>y1 || bottom<y0) {
        plants[open++]=site;
        continue;
      }
      for (let ty=Math.max(y0,top);ty<=bottom && ty<=y1 && site.used<site.capacity;ty++) {
        if (!byY[ty]) continue;
        // Scan top and bottom edges across. Between them, visit only
        // the left and right cells, even if the ring crosses a map edge.
        const step = ty===top || ty===bottom ? 1 : right-left;
        for (let tx=step===1 ? Math.max(x0,left) : left;tx<=right && tx<=x1;tx+=step) {
          if (tx<x0) continue;
          const i=ty*w.w+tx;
          if (!need[i] || served[i]) continue;
          served[i]=1;
          byY[ty]--;
          byX[tx]--;
          site.used++;
          if (++network.used===limit) return;
          if (site.used===site.capacity) break;
        }
      }
      if (site.used<site.capacity) plants[open++]=site;
    }
    plants.length=open;
  }
}

export function computeUtilities(w) {
  const n = w.w*w.h;
  const need = new Uint8Array(n), rows = new Uint16Array(w.h), columns = new Uint16Array(w.w);
  const impact = new Int8Array(n), pollution = new Uint8Array(n);
  const power = service(n), water = service(n);
  // The city's water is pooled. A working pump makes it available at
  // every supplied home. Wells still need to be near the household.
  water.pumped = false;
  const sites = new Map(), plants = {power:[],water:[]};
  const utilities = {power,water,need,impact,pollution,sites,upkeep:0};
  let demand=0, bonus=null;

  for (let i=0;i<n;i++) {
    const code=w.civic[i];
    if (!code) {
      // Blocks retain their zone and developed tier on every part.
      if (w.tier[i] && (w.zone[i]===ZONE.R || w.zone[i]===ZONE.C || w.zone[i]===ZONE.I)) need[i]=1;
      continue;
    }
    if (isWaterGarden(code) || code===CIVIC.PUBLIC_PARKING || code===CIVIC.PARKING || code===CIVIC.PARKING_SPOT || code===CIVIC.PARKING_STRIP || code===CIVIC.RESIDENT_STRIP || code===CIVIC.PARK || code===CIVIC.LARGE_PARK || code===CIVIC.LARGE_PARK_PART ||
        code===CIVIC.PART || code===CIVIC.GREAT_WORK_PART) continue;
    const kind=KIND_OF_CIVIC[code], spec=KNOBS.UTILITIES[kind];
    const tiles=civicTiles(w,i);
    if (!spec) {
      // Count the whole campus, including market halls and rail yards.
      for (const j of tiles) need[j]=1;
      continue;
    }
    const {service,side,capacity,upkeep}=spec;
    const active=tiles.every(j=>!w.burning[j] && !w.flooded[j] && !w.rubble[j]);
    const site={anchor:i,kind,service,side,capacity,used:0,upkeep,active};
    sites.set(i,site);
    utilities.upkeep+=upkeep;
    if (!active) continue;
    if (kind === "pump") water.pumped = true;
    plants[service].push(site);
    utilities[service].supply+=capacity;
    if (spec.value>0) bonus ??= new Uint8Array(n);
    if (spec.value || spec.pollution) surroundings(w,site,spec,impact,bonus,pollution);
  }
  for (let i=0;i<n;i++) {
    if (bonus) impact[i]+=bonus[i];
    if (!need[i]) continue;
    rows[Math.floor(i/w.w)]++;
    columns[i%w.w]++;
    demand++;
  }
  allocate(w,need,demand,rows,columns,plants.power,power);
  allocate(w,need,demand,rows,columns,plants.water,water);
  w.utilities=utilities;
  return utilities;
}
