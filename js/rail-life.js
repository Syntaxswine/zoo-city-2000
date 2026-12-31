// Stock lives at the yards. Only movement, steam and signal phases live
// here. The timetable stays independent of commute costs and the sim RNG.
import { deckHeight, elevatedAnchor, rampMask, downhillStep } from "./sim/elevated.js";
import { locate, timetable } from "./sim/train-clock.js";
import { railNetwork, yardInfo, GAP, R, LEAD, ARC } from "./sim/rail-fleet.js";
import { TERRAIN, isRailYard, civicTiles } from "./sim/world.js";
import { KNOBS } from "./sim/rules.js";
import { siteRoadDist } from "./sim/fields.js";
import { DECK_TOP } from "./art/roads.js";
import { trainSprite, trainTint, trainSteam, HEADINGS, STACK } from "./art/trains.js";
import { viewTile, viewVector } from "./iso/rotation.js";
import { Z_BUILDING } from "./iso/painter.js";
import { groundStationAt, groundStationCenter } from "./sim/ground-station.js";

export const ELEVATED_ORDER=1510;
const TAU = 2 * Math.PI;
const mod = (n, d) => (n % d + d) % d;
const clamp = x => Math.max(0, Math.min(1, x));

function point(world, path, s, reverse) {
  if (path.loop) s = mod(s, path.length);
  const ix = locate(path,s), segment = path.pieces[ix];
  const { i:node, ax, ay, bx, by, bend } = segment;
  const n=world.rail.length, i=node%n, raised=node>=n;
  const t = s - segment.start;
  let u = t - .5, v = 0, cx = ax, cy = ay;
  if (bend && t > LEAD) {
    const theta = Math.min(t - LEAD, ARC) / R;
    const sn = Math.sin(theta), cs = Math.cos(theta);
    u = R * (sn - 1);
    v = R * (1 - cs) + Math.max(0, t - LEAD - ARC);
    cx = cs*ax + sn*bx;
    cy = cs*ay + sn*by;
  }
  const tx = i % world.w + ax*u + bx*v, ty = Math.floor(i/world.w) + ay*u + by*v;
  const heading = mod(Math.round(Math.atan2(cy,cx)*HEADINGS/TAU) + (reverse ? HEADINGS/2 : 0), HEADINGS);
  const deck = j => j>=n ? deckHeight : world.terrain[j]===TERRAIN.WATER ? DECK_TOP : 0;
  let liftY=deck(node);
  const slope=raised && rampMask(world,i);
  if (slope) liftY=deckHeight*clamp(downhillStep(world,slope)===ax+ay*world.w ? 1-t : t);
  const left = (bend ? 2*LEAD+ARC : 1)-t;
  if (t < .32 || left < .32) {
    const j = ix + (t < .32 ? -1 : 1);
    const neighbor = path.pieces[path.loop ? mod(j,path.pieces.length) : j]?.i;
    if (neighbor != null && (neighbor>=n)===raised && !slope) liftY += (deck(neighbor)-liftY) * .5 * (1-Math.min(t,left)/.32);
  }
  return { tx, ty, i, liftY, heading, raised };
}

function service(world,motion) {
  let puff=0, beat=0, clouds=[];
  const pose=k=>point(world,motion.path,motion.centre(k),motion.reverse);
  function update(dt,at) {
    if (Number.isFinite(at)) {
      dt=at-motion.time;
      if (dt<-.0001 || dt>1.25) {
        motion.seek(at);
        clouds=[]; puff=0;
        return;
      }
    }
    // Record actual stack positions so the steam trail follows a curve.
    while (dt > 1e-9) {
      if (puff <= 1e-9) {
        const e = pose(false);
        if (motion.inService && (e.raised || !world.wall[e.i])) {
          const a = e.heading * TAU / HEADINGS;
          clouds.push({ tx:e.tx+Math.cos(a)*STACK.x/16, ty:e.ty+Math.sin(a)*STACK.x/16,
            raised:e.raised, height:e.liftY+STACK.h, age:0, rise:18+2.8*Math.sin(beat*2.27), idle:motion.dwell>0 });
        }
        // Slightly uneven paired beats, thinning to wisps at a standstill.
        puff = motion.dwell > 0 ? .31 : beat%2 ? .051 : .085;
        beat++;
      }
      const part = Math.min(dt,puff);
      motion.advance(part);
      dt -= part; puff -= part;
      for (const cloud of clouds) cloud.age += part;
      if (clouds[0]?.age >= 1.04) clouds = clouds.filter(c => c.age < 1.04);
    }
  }

  return {
    update, pose, reserve:motion.reserve, cars:motion.cars, index:motion.index,
    get inService(){return motion.inService;}, get steam(){return clouds;}, get step(){return motion.step;},
    get at(){return motion.at;}, get next(){return motion.next;}
  };
}

export function createRailLife(world) {
  const {w,h} = world, n = w*h;
  const rail = new Uint8Array(n), seen = new Uint8Array(n);
  const accessible = new Set(), closed = new Set(), passing = new Set();
  let graph, active=[], previous=new Map(), totals, yardStamp, roadRevision;
  const platforms=new Set();
  function rebuild() {
    graph=railNetwork(world);
    if (roadRevision!==world._roadRevision) {previous.clear();roadRevision=world._roadRevision;}
    const keep=new Map();
    active=[];
    for (const net of graph.lines) {
      if (!net.line) continue;
      const key=net.stations.join(",")+"/"+net.nodes.join(",")+"/"+net.running.join(",");
      net.trains=previous.get(key) || timetable(world,net).map(m=>service(world,m));
      keep.set(key,net.trains);
      active.push(...net.trains);
    }
    previous=keep;
  }
  function refresh() {
    let changed=roadRevision!==world._roadRevision, count=0, stamp="";
    for (let i=0;i<n;i++) {
      if (world.rail[i]===2) count++;
      if (world.elevated[i]===2) count++;
      const value=(world.burning[i] || world.flooded[i] ? 0 : world.rail[i]) |
        (world.elevated[i]<<2) | (world.elevated[i] && rampMask(world,i)?16:0);
      if (rail[i]!==value) { changed=true; rail[i]=value; }
      if (isRailYard(world.civic[i])) {
        const shut=civicTiles(world,i).some(t=>world.flooded[t] || world.burning[t] || world.rubble[t]);
        stamp+=i+":"+shut+":"+(world.railYards[i]||[])+"/";
      }
    }
    if (changed || stamp!==yardStamp) { yardStamp=stamp; rebuild(); }
    accessible.clear();
    let activeStations = 0, lines = 0;
    for (const net of graph.lines) {
      net.served = 0;
      if (net.line) { activeStations += net.stations.length; lines++; }
      for (const i of net.stations) if (siteRoadDist(world,i%n,seen) <= KNOBS.ROAD_REACH) {
        net.served++;
        accessible.add(i);
      }
    }
    totals = { trains:active.length, cars:active.reduce((sum,tr)=>sum+tr.cars,0), lines, stations:count, served:accessible.size, activeStations };
    update(0);
  }
  function info(i,raised=false) {
    if (!raised) {
      const center=groundStationCenter(world,i);
      if (center>=0) i=center;
    }
    const layer=raised?world.elevated:world.rail;
    if (!layer[i]) return null;
    const node=raised?i+n:i;
    const net=graph.links[node], tr=net?.trains?.find(t=>t.inService);
    const status = !net ? "closed" : !tr ? net.stations.length ? "isolated" : "track"
      : tr.at == null ? "running" : "boarding";
    return { line:net?.line ?? null, trains:net?.trains?.length || 0, cars:net?.running?.reduce((a,b)=>a+b,0) || 0, stations:net?.stations.length ?? 0,
      served:net?.served ?? 0, active:!!tr, station:layer[i]===2, accessible:accessible.has(node),
      status, at:tr?.at!=null?tr.at%n:null, next:tr?.next!=null?tr.next%n:null };
  }
  function update(dt,at) {
    closed.clear();
    for (const tr of active) {
      if (Number.isFinite(at) || dt > 0 && Number.isFinite(dt)) tr.update(dt,at);
      tr.reserve(closed);
    }
  }

  function platformDepth(item, p, turns) {
    if (p.raised) {
      const center=elevatedAnchor(world,p.i);
      if (center>=0) {
        const anchor=viewTile(world,center%w,Math.floor(center/w),turns);
        item.keyAt=anchor;
        item.z=ELEVATED_ORDER+4+(item.tx+item.ty-anchor[0]-anchor[1])*.5;
        platforms.add(center);
      } else item.z=1250+Math.round(32*(p.liftY ?? deckHeight));
      return;
    }
    // Pass between the two workshops. The rail tiles themselves stay in
    // the normal graph for routing, crossing protection and smoke.
    const site=graph.yardRails.get(p.i);
    if (site!=null) {
      const yard=graph.yards.get(site);
      const {width,height}=yard;
      item.keyAt=viewTile(world,site%w,Math.floor(site/w),turns,width,height);
      item.footprint=turns&1 ? [height,width] : [width,height];
      item.z=Z_BUILDING+1+(item.tx+item.ty-item.keyAt[0]-item.keyAt[1])*.08;
      passing.add(site);
      return;
    }
    let x = p.i%w, y = Math.floor(p.i/w);
    if (world.wall[p.i]) {
      item.keyAt = viewTile(world, x, y, turns); // always inside the tunnel
      return;
    }
    // A buffer crosses the platform edge before the centre of the car.
    // Keep the same order from the first buffer to the last one.
    if (groundStationCenter(world,p.i)<0) {
      const dx = p.tx - x, dy = p.ty - y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) + GAP/2 <= .5) return;
      if (Math.abs(dx) > Math.abs(dy)) x += Math.sign(dx);
      else y += Math.sign(dy);
      if (x < 0 || x >= w || groundStationCenter(world,y*w+x)<0 || world.wall[y*w+x]) return;
    }
    // The shelter stands east of a north/south line or south of an
    // east/west one. Turn that normal to find the camera-facing side.
    const i=y*w+x, platform=groundStationAt(world,i);
    const ns=platform ? platform.axis==="ns" : world.rail[i-w] || world.rail[i+w];
    const [nx, ny] = viewVector(ns ? 1 : 0, ns ? 0 : 1, turns);
    if (platform) {
      x=platform.anchor%w;
      y=Math.floor(platform.anchor/w);
      item.footprint=turns&1 ? [platform.height,platform.width] : [platform.width,platform.height];
    }
    const anchor=item.keyAt=viewTile(world,x,y,turns,platform?.width,platform?.height);
    // Preserve the relative order of the two cars sharing this key.
    const along = (item.tx-anchor[0]) + (item.ty-anchor[1]);
    item.z = Z_BUILDING + (nx + ny < 0 ? 2 : -2) + (platform ? along*.1 : along);
  }

  function append(items, range, scale, night, shadows, turns = 0) {
    passing.clear(); platforms.clear();
    const onScreen = ({tx,ty}) => tx >= range.x0-2 && tx <= range.x1+2 && ty >= range.y0-2 && ty <= range.y1+2;
    const offset = (turns & 3) * HEADINGS / 4;
    for (const tr of active) {
      if (!tr.inService) continue;
      for (let coach=tr.cars;coach>=0;coach--) {
        const p = tr.pose(coach);
        if (!onScreen(p)) continue;
        const [tx, ty] = viewTile(world, p.tx, p.ty, turns);
        const heading = (p.heading + offset) % HEADINGS;
        const base = { tx, ty, kind:"walker", ambientScale:scale, liftY:p.liftY };
        platformDepth(base, p, turns);
        if (shadows) items.push({ ...base, sprite:trainSprite("shadow",heading,scale), alpha:.46 });
        items.push({ ...base, sprite:trainSprite(coach ? "coach":"engine",heading,scale,tr.step),
          tint:trainTint(night,tr.index) });
      }
      for (const c of tr.steam) {
        if (!onScreen(c)) continue;
        const t = c.age/1.04, breeze = t*t*.18, fade = clamp(t*9)*(1-t);
        // Existing puffs stay over the track where the stack emitted them.
        const [tx, ty] = viewTile(world, c.tx+breeze, c.ty-breeze, turns);
        const puff={ tx, ty, ambientScale:scale, kind:"walker",
          sprite:trainSteam(Math.floor(t*7),scale), liftY:c.height+t*c.rise, alpha:(c.idle ? .71 : .55)*fade };
        const i=Math.round(c.ty)*w+Math.round(c.tx);
        if (c.raised) puff.z=2700;
        else if (graph.yardRails.has(i)) platformDepth(puff,{i},turns);
        items.push(puff);
      }
    }
  }
  refresh();
  return { refresh, update, append, info, yard:i=>yardInfo(world,i,graph),
    yards:()=>graph.yards, passing:site=>passing.has(site), onPlatform:i=>platforms.has(i),
    summary:() => ({...totals}),
    crossing:i => closed.has(i), list:() => active };
}
