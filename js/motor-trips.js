// Street trips read this month's lots and commuters. Neither route searches
// nor vehicle movement write to the world or draw from its random stream.
import { CIVIC, ROAD, ZONE, absent, isPart, isParkingStrip, siteTiles } from "./sim/world.js";
import { ageYears } from "./sim/census.js";
import { KNOBS } from "./sim/rules.js";
import { CLASS } from "./sim/wealth.js";
import { tunnelAxis } from "./sim/reach.js";
import { dial, motorDoorsOf, nodePath, walkDoorsOf, RIDE, WALK } from "./sim/fields.js";
import { hash01 } from "./sim/rng.js";
import { freightDrive } from "./sim/rail-fleet.js";
import { admits } from "./sim/species.js";
import { bookVisitor, lotSpaces, parkingGate, parkingLots, parkingStrip, parkingVia, stripBayFree } from "./sim/parking.js";
import { SIX, boulevardMap, isMiddle, section, taperMap, taperProgress } from "./boulevards.js";

// Shared with the crossing simulation. A painted strip alone doesn't
// give a car a legal exit across a flood, fire or tunnel wall.
export function motorGrid(world,exits=new Map()) {
  const {w,h}=world,step=[1,w,-1,-w];
  const allowed = new Uint8Array(w * h);
  let wide;
  exits.clear();
  for (let i = 0; i < allowed.length; i++) {
    if (!world.road[i] || world.flooded[i] || world.burning[i] || world.rubble[i]) continue;
    allowed[i] = !world.wall[i] ? 15 : tunnelAxis(world, i) === "ns" ? 10 : 5;
    // Adjacent strips of a boulevard cross the railway in parallel.
    // The level crossing itself is never a lateral turn onto the track.
    if (world.rail[i]) {
      wide ??= boulevardMap(world);
      if (wide[i]) allowed[i] &= wide[i]&5 ? 5 : 10;
    }
  }
  for (let i = 0; i < allowed.length; i++) {
    if (!allowed[i]) continue;
    const ways = [];
    for (let d = 0; d < 4; d++) {
      if ((d === 0 && i % w === w - 1) || (d === 2 && i % w === 0)) continue;
      if ((allowed[i] & (1 << d)) && (allowed[i + step[d]] & (1 << ((d+2)%4)))) ways.push(d);
    }
    if (ways.length) exits.set(i, ways);
  }
  // All strips must be live public road. An obstruction breaks the
  // section for lane planning, leaving its dry neighbours driveable.
  return {exits,step};
}

export const RIGHT = .18;

const outings = new Set([CIVIC.PARK, CIVIC.LARGE_PARK, CIVIC.POND, CIVIC.DECO_FOUNTAIN, CIVIC.LIBRARY, CIVIC.UNIVERSITY,
  CIVIC.GALLERY, CIVIC.AMPHITHEATER, CIVIC.DOCTOR, CIVIC.HOSPITAL]);

function address(w, i) {
  const z = w.zone[i], civic = w.civic[i];
  if (z === ZONE.R && w.tier[i] && w.occupants[i]) return "home";
  if (z === ZONE.C && w.tier[i] && w.staff[i]) return "shop";
  if (w.staff[i] && ((z === ZONE.I && w.tier[i]) || civic === CIVIC.FARM)) return "supplier";
  if (civic === CIVIC.MARKET && w.tier[i] && w.staff[i]) return "shop";
  if (outings.has(civic) || w.rail[i] === 2) return "outing";
  if (civic && w.staff[i]) return "work";
}

// Lower ranks win. A shop without an industrial supplier can still bring in
// stock from the edge of town, or send an order to a local customer.
function purpose(source, dest) {
  if (source.freight) {
    if (dest.type === "supplier") return [0, "Stock pickup"];
    if (dest.type === "edge") return [1, "Imports"];
    if (dest.type === "home" || dest.type === "shop") return [2, "Delivery"];
  } else {
    if (source.jobs.has(dest.i)) return [0, "Work"];
    if (dest.type === "shop") return [1, "Shopping"];
    if (dest.type === "outing") return [2, "Outing"];
    if (dest.type === "home") return [3, "Visit"];
    if (dest.type === "edge") return [4, "Out of town"];
  }
}

export function motorTrips(w, exits, step, wide = new Uint8Array(w.w*w.h)) {
  const n = w.w * w.h, seen = new Uint8Array(n);
  const layout = boulevardMap(w), tapers = taperMap(w);
  const sites = new Map(), stops = new Map(), sources = new Map();
  const yards = new Map();
  const lots = parkingLots(w), spots = new Map(), strips = new Map();
  const curb = i => exits.has(i) && !w.rail[i] && !w.wall[i] && w.road[i] === ROAD.ROAD;
  function add(site) {
    sites.set(site.i, site);
    for (const i of site.doors) {
      if (!stops.has(i)) stops.set(i, []);
      stops.get(i).push(site);
    }
  }
  for (let i = 0; i < n; i++) {
    if (isParkingStrip(w.civic[i])) {
      const strip=parkingStrip(w,i,w.civicSize[i]);
      if (strip) strips.set(i,strip);
      continue;
    }
    if (w.civic[i] === CIVIC.PARKING_SPOT) {
      const entry = parkingGate(w,i,1);
      if (entry) spots.set(i,entry);
      continue;
    }
    if (w.civic[i] === CIVIC.PARKING || w.civic[i] === CIVIC.PUBLIC_PARKING) continue;
    if (w.civic[i] === CIVIC.FREIGHT_YARD) {
      const drive = freightDrive(w, i);
      if (drive?.open && exits.has(drive.entry) && exits.has(drive.exit)) yards.set(i, drive);
      continue;
    }
    if (w.road[i]) {
      if (curb(i) && (i < w.w || i >= n - w.w || i % w.w === 0 || i % w.w === w.w - 1))
        add({ i, type:"edge", doors:[i] });
      continue;
    }
    if (isPart(w, i) || w.civic[i] === CIVIC.PART || w.civic[i] === CIVIC.GREAT_WORK_PART || w.civic[i] === CIVIC.LARGE_PARK_PART) continue;
    const type = address(w, i);
    if (!type || siteTiles(w, i).some(j => w.flooded[j] || w.burning[j] || w.rubble[j])) continue;
    const doors = motorDoorsOf(w, i, seen).filter(curb);
    // A store on a footpath is a walking contender even without a motor gate.
    if (!doors.length && type!=="shop") continue;
    const site = { i, type, doors };
    add(site);
    const freight = w.zone[i] === ZONE.C && w.maxTier[i] === 3 && w.tier[i] >= 2;
    if (freight && doors.length) sources.set(i, { ...site, freight, jobs:new Set() });
  }

  // Index each gate's nearby addresses once per layout. The bounded walk
  // follows public road edges, including legal tunnel axes. A destination
  // with several doors gets the shortest walk from that particular gate.
  const homes = new Map(), reserved = new Map(), candidates = [], residentBays = new Map();
  seen.fill(0);
  const walks=new Map();
  function nearby(gate) {
    if (walks.has(gate)) return walks.get(gate);
    const queue=[gate], found=new Map();
    let head=0;
    seen[gate]=1;
    const limit=KNOBS.PARKING_WALK;
    for (let steps=0;steps<=limit && head<queue.length;steps++) {
      const end=queue.length;
      while (head<end) {
        const i=queue[head++];
        for (const dest of stops.get(i) || []) {
          if (dest.type==="edge" || found.has(dest.i)) continue;
          found.set(dest.i,{dest,steps});
        }
        if (steps===limit) continue;
        for (const d of exits.get(i)) {
          const j=i+step[d];
          if (!seen[j]) { seen[j]=1; queue.push(j); }
        }
      }
    }
    for (const i of queue) seen[i]=0;
    walks.set(gate,found);
    return found;
  }
  // Each road offers the whole connected block. Index the walks just
  // once per entrance, with one physical inventory shared by all of them.
  const blocks=new Map();
  // A three-tile private crossing takes longer than three road tiles.
  // Use the distance between lot centres as a lower bound on the drive.
  function approachCost(a,b) {
    return Math.abs(a%w.w-b%w.w)+Math.abs(Math.floor(a/w.w)-Math.floor(b/w.w));
  }
  function indexBlock(group) {
    if (blocks.has(group)) return blocks.get(group);
    const doors=new Map(),closest=new Map(),choices=new Map();
    for (const {gate,anchor} of group.entrances) if (exits.has(gate)) {
      if (!doors.has(gate)) doors.set(gate,[]);
      doors.get(gate).push(anchor);
    }
    for (const [gate,entrances] of doors) {
      for (const {dest,steps} of nearby(gate).values()) {
        if (dest.type==="home" && (!closest.has(dest.i) || steps<closest.get(dest.i).steps))
          closest.set(dest.i,{dest,steps,gate});
        (dest.parking ??= []).push({gate,steps,choices,entrances});
      }
    }
    const block={doors,closest,choices};
    blocks.set(group,block);
    return block;
  }
  function indexParking(anchor,entry,side,bays) {
    const {gate,facing,width,height,court}=entry;
    const code=w.civic[anchor], publicLot=code===CIVIC.PUBLIC_PARKING;
    const visitors=side===3 || code===CIVIC.PARKING_STRIP;
    // The public address can be shared, but each bay, reservation and
    // meter belongs to the actual lot at the end of the private drive.
    let spaces;
    if (!publicLot && code!==CIVIC.PARKING_STRIP) {
      spaces=bays ? bays.map(bay=>({anchor,gate,facing,strip:true,width,height,bay}))
        : Array.from({length:side===1 ? 1 : lotSpaces(entry)},(_,bay)=>({anchor,...entry,side,bay}));
      if (!residentBays.has(anchor)) residentBays.set(anchor,[]);
      residentBays.get(anchor).push(...spaces);
      if (side===3) reserved.set(anchor,0);
    }
    const block=court?.group.entrances.length>1 ? indexBlock(court.group) : null;
    if (block) {
      block.choices.set(anchor,publicLot ? {anchor,...entry,publicLot} : {anchor,...entry});
      if (!spaces) return;
    } else if (!exits.has(gate)) return;
    for (const {dest,steps,gate:walkGate=gate} of (block?.closest ?? nearby(gate)).values()) {
      if (spaces && dest.type==="home") {
        const affluent=w.klass[dest.i]===CLASS.AFFLUENT, low=w.maxTier[dest.i]===1;
        const depth=block ? Math.min(...block.doors.get(walkGate).map(a=>approachCost(a,anchor)))/3 : court?.depth||0;
        candidates.push({home:dest.i,anchor,spaces,steps,affluent,preferred:side===1 ? low : !low,
          walkGate,doors:block?.doors,depth});
      }
      if (visitors && !block) {
        const slots=dest.parking ??= [];
        if (bays) {
          for (const bay of bays) slots.push({anchor,strip:true,width,height,gate,facing,steps,bay});
        } else slots.push(publicLot ? {anchor,...entry,steps,publicLot} : {anchor,...entry,steps});
      }
    }
  }
  for (const [a,entry] of spots) indexParking(a,entry,1);
  for (const [a,entry] of lots) indexParking(a,entry,3);
  // The two outer pairs turn off at their own road tiles. Measure
  // walking and driving distances from those gates, not the midpoint.
  const stripBays=[[0,1],[2],[3,4]];
  for (const [a,strip] of strips) {
    for (let k=0;k<3;k++)
      indexParking(a,{...strip,gate:strip.gates[k]},null,stripBays[k]);
  }

  // Use the shortest connected walk to an available bay. Only break
  // equal distances by affluence, then by the site's density preference.
  candidates.sort((a,b)=>a.steps-b.steps || b.affluent-a.affluent ||
    b.preferred-a.preferred || a.home-b.home || a.depth-b.depth || a.anchor-b.anchor);
  const assigned=new Set(),departures=new Map();
  for (const {home,anchor,spaces,steps,walkGate,doors} of candidates) {
    if (homes.has(home)) continue;
    const space=spaces.find(s=>!assigned.has(s));
    if (!space) continue;
    assigned.add(space);
    if (space.side===3) reserved.set(anchor,space.bay+1);
    if (space.gate!==walkGate) Object.assign(space,parkingVia(w,lots,anchor,walkGate));
    homes.set(home,space);
    // A driver can walk in from one street and drive out onto another.
    // Only this driver's route starts at the gates. The house keeps its
    // ordinary delivery address, and other traffic cannot cut through.
    if (doors && !departures.has(anchor)) {
      // Cars travel at half speed in the private aisles.
      const starts=Array.from(doors,([gate,entries])=>({gate,
        cost:2*Math.min(...entries.map(a=>approachCost(a,anchor)))})).sort((a,b)=>a.cost-b.cost);
      departures.set(anchor,{doors:starts.map(s=>s.gate),offsets:starts.map(s=>s.cost)});
    }
    const access=departures.get(anchor) ?? {doors:[space.gate]};
    sources.set(home,{...sites.get(home),...access,steps,freight:false,jobs:new Set()});
  }
  // Assign drivers while matching destinations, once per route refresh.
  // A commute belongs to a resident with that job. Other outings use
  // an adult at the address, and commercial vehicles use shop staff.
  for (const c of w.citizens) {
    if (!c || c.dead) continue;
    const home = sources.get(c.home), shop = sources.get(c.job);
    if (!home && !shop?.freight) continue;
    if (!c.id || c.onLeave || absent(w,c) || !(ageYears(w,c) >= KNOBS.ADULT_AGE)) continue;
    if (home) {
      home.driverId ??= c.id;
      home.species ??= c.species;
      if (c.job >= 0 && admits(w.use[c.job],c.species)) {
        home.jobs.add(c.job);
        home.commuters ??= new Map();
        if (!home.commuters.has(c.job)) home.commuters.set(c.job,c.id);
      }
    }
    if (shop?.freight) shop.driverId ??= c.id;
  }
  function driver(source,destination) {
    return source.commuters?.get(destination) ?? source.driverId ?? 0;
  }

  // Shuffle addresses once per layout, then alternate freight and passenger
  // requests so neither is crowded out by a long row of the other.
  const order = [...sources.values()].sort((a,b) => hash01(a.i, 95, w.seedNum) - hash01(b.i, 95, w.seedNum));
  const shops = order.filter(s => s.freight), passengers = order.filter(s => !s.freight);
  const queue = [];
  for (let k = 0; k < Math.max(shops.length, passengers.length); k++) {
    if (shops[k]) queue.push(shops[k]);
    // Share the two passing lanes on long six-lane runs. This assignment
    // is stable across dispatches and doesn't touch the simulation RNG.
    if (passengers[k]) { passengers[k].express = k%2 === 0; queue.push(passengers[k]); }
  }

  const prev = new Int32Array(n);
  const distance = lots.size || strips.size ? new Uint16Array(n) : null;
  // Multi-door shortest paths over the exact public exits the cars use.
  function search(starts, visit, offsets) {
    prev.fill(-1);
    const q=[];
    // Admit more distant entrances at their own distance layer, even
    // when a closer entrance is on an entirely separate street network.
    let cursor=0;
    function seed(until) {
      while (cursor<starts.length && (!offsets || offsets[cursor]<=until)) {
        const k=cursor++, i=starts[k];
        if (prev[i]!==-1) continue;
        prev[i]=i;
        if (distance) distance[i]=offsets?.[k] ?? 0;
        q.push(i);
      }
    }
    seed(offsets?.[0]);
    for (let k=0; ; k++) {
      while (k===q.length && cursor<starts.length) seed(offsets[cursor]);
      if (k===q.length) break;
      const i=q[k];
      const result = visit(i);
      if (result) return result;
      if (cursor<starts.length) seed(distance[i]+1);
      for (const d of exits.get(i)) {
        const j = i + step[d];
        if (prev[j] !== -1) continue;
        prev[j] = i;
        if (distance) distance[j]=distance[i]+1;
        q.push(j);
      }
    }
  }
  function trace(end) {
    const path = [end];
    while (prev[path.at(-1)] !== path.at(-1)) path.push(prev[path.at(-1)]);
    return path;
  }
  // Retain each exact curb, gate and intersection chosen by the public
  // search. The outer strips are directional. On six-lane roads the
  // centre strip has one fast lane in each direction. Every lateral
  // move is a sequence of real road edges, even across all three strips.
  function lanes(path, express = false) {
    const out = [];
    let entry;
    for (let a=0; a<path.length;) {
      const first = entry ?? path[a], side = wide[first];
      entry = undefined;
      if (!side) { out.push(first); a++; continue; }
      const axis = side & 5 ? 5 : 10, across = axis === 5 ? w.w : 1;
      let b = a;
      while (b+1 < path.length) {
        const i = path[b], j = path[b+1];
        if (!wide[j] || (wide[i] !== wide[j] && !section(w,i,wide[i]).includes(j))) break;
        b++;
      }
      let i = first, last = path[b], gap;
      out.push(i);
      function crossTo(target) {
        while (i !== target) { i += Math.sign(target-i)*across; out.push(i); }
      }
      const span = axis === 5 ? last%w.w - first%w.w : Math.floor(last/w.w) - Math.floor(first/w.w);
      if (!span && tapers.get(first)?.toTwo && (wide[path[b+1]] & SIX)) {
        // A single four-lane tile between two and six has no forward
        // span of its own. Open onto the correct side before the second
        // sweep, including when the two kerbs drop on opposite sides.
        const d = step.indexOf(path[b+1]-last);
        if (first-path[a-1] === step[d] && Math.abs(step[d])!==across) {
          const lane = section(w,first,side).find(k=>wide[k]===1<<d);
          if (lane!=null && section(w,path[b+1],wide[path[b+1]]).includes(lane+step[d])) {
            last = lane;
            entry = last+step[d];
          }
        }
      } else if (span) {
        const d = (axis === 5 ? 0 : 1) + (span < 0 ? 2 : 0);
        const row = section(w,i,side);
        const centre = express && (side & SIX) && Math.abs(span) >= 8;
        crossTo(centre ? row[1] : row.find(j => (wide[j]&15) === 1<<d));
        for (let k=0;k<Math.abs(span);k++) { i += step[d]; out.push(i); }
        // At a taper or single crossing keep the nearest continuous
        // strip. Never swerve across the road just to cross a rail.
        const gapTile = !wide[path[b+1]] && path[b+1]-last === step[d];
        const j = path[b+(gapTile ? 2 : 1)], delta = gapTile ? 2*step[d] : step[d];
        if ((wide[j] & axis) && j-last === delta) {
          const next = section(w,j,wide[j]);
          for (const k of section(w,last,wide[last])) {
            if (!next.includes(k+delta) || Math.abs(k-i) >= Math.abs(last-i)) continue;
            if (gapTile && (wide[k+step[d]] || !exits.get(k)?.includes(d) ||
                !exits.get(k+step[d])?.includes(d))) continue;
            last = k;
          }
          // The centre strip can feed either side of the narrow street.
          // Complete the merge on the taper, before entering four lanes.
          if (!gapTile && centre && next.length === 2 && tapers.has(last))
            last = next.find(k => wide[k] === 1<<d) - step[d];
          entry = last + delta;
          if (gapTile) { gap = last + step[d]; b++; }
        }
      }
      crossTo(last);
      if (gap !== undefined) out.push(gap);
      a = b + 1;
    }
    return out;
  }
  // A newly opened side street can shorten the sweep without changing
  // the nominal width. Compare the geometry, not the cached object.
  function profile(i) {
    const t = tapers.get(i);
    return t && (t.end | t.drop<<4 | t.index<<8 | t.length<<11 | (t.toTwo ? 1<<14 : 0));
  }
  const visitTile = i => wide[i] ? {i, side:wide[i], profile:profile(i)} : {i};

  // A taper is traversed longitudinally, even if the road search had
  // to include a transverse edge to the remaining strip. Never smooth
  // across a stop, an actual turn, or a blocked portion of the road.
  function transition(route, start, d) {
    const t = tapers.get(route[start].i);
    if (!t || !(t.end & (d%2 ? 5 : 10))) return;
    const toward = t.end === 1<<((d+1)%4), last = t.length-1;
    if (t.index !== (toward ? last : 0)) return;
    // A six-lane road that keeps only its far kerb can cross both
    // transverse boundaries. These edges must all point the same way.
    let end = start, offset = 0, across = 0;
    for (;; end++) {
      const p = route[end], next = route[end+1];
      if (!next || p.visit || p.pickup || p.unload || !wide[p.i]) return;
      const marker = tapers.get(p.i);
      if (marker?.end !== t.end || marker.drop !== t.drop ||
          marker.index !== (toward ? last-offset : offset)) return;
      const delta = next.i-p.i;
      if (delta === step[d]) {
        if (offset === last) break;
        offset++;
      } else {
        if (Math.abs(delta)!==Math.abs(step[(d+1)%4]) || (across && delta!==across)) return;
        if (end-start-offset >= (t.toTwo && t.from===6 && t.drop ? 2 : 1)) return;
        across = delta;
      }
    }
    const narrow = wide[route[toward ? end+1 : start-1].i];
    if (narrow !== (t.toTwo ? 0 : 1<<d)) return;
    const centre = isMiddle(wide[route[toward ? start : end].i]);
    return {start,end,d,t,toward,centre};
  }

  // Plan in longitudinal tiles. This allows the two-tile lane changes
  // of passenger cars to continue seamlessly through changes of width.
  function align(route, passenger = false) {
    if (!passenger && !tapers.size) return route;
    const columns = [], bends = [];
    for (let k=1;k<route.length-1;k++) {
      const p = route[k], delta = p.i-route[k-1].i, d = step.indexOf(delta);
      const bend = transition(route,k,d);
      if (bend) {
        bend.column = columns.length;
        bends.push(bend);
        for (let j=0;j<bend.t.length;j++) columns.push({d,
          fromCentre:bend.centre && bend.toward && j===0,
          toCentre:bend.centre && !bend.toward && j===bend.t.length-1});
        k = bend.end;
      } else if (passenger) {
        const straight = !p.visit && route[k+1].i-p.i === delta &&
          ((p.side & 15) === 1<<d || isMiddle(p.side));
        columns.push(straight ? {d,p,fromCentre:isMiddle(p.side),toCentre:isMiddle(p.side)} : null);
      }
    }
    if (passenger) for (let start=0; start<columns.length;) {
      if (!columns[start]) { start++; continue; }
      let end = start+1;
      // At a real junction, the centre strip begins without a sweep.
      // Merge within the preceding stretch instead of jumping a lane.
      while (columns[end]?.d === columns[start].d &&
             columns[end-1].toCentre === columns[end].fromCentre) end++;
      if (end-start >= 7) for (let k=start; k<end; k++) {
        const col = columns[k], p = col.p;
        col.inner = {from:k-start-1, to:end-2-k};
        if (p && !isMiddle(p.side) && k>start && k<end-1) p.inner = col.inner;
      }
      start = end;
    }
    for (const bend of bends) curve(route,bend,columns[bend.column].inner);
    // A doorway or pickup can interrupt the sweep itself. Retain its
    // original address while following the pavement around its turn.
    if (tapers.size) for (const p of route) {
      const t = !p.flow && tapers.get(p.i);
      if (!t?.toTwo) continue;
      // Floods can close one strip to traffic. Its painted pavement
      // still defines where the open portion of this bend continues.
      const row = section(w,p.i,layout[p.i]);
      const exit = !t.drop ? row[1] : t.drop&6 ? row[0] : row.at(-1);
      const ew = !!(t.end&10);
      p.curb = {t,ew,centre:ew ? Math.floor(exit/w.w) : exit%w.w,
        along:ew ? p.i%w.w : Math.floor(p.i/w.w)};
    }
    return route;
  }

  // Sample once at dispatch. Split the same smooth trajectory at every
  // tile edge, preserving adjacency and the current-road index used by
  // collisions, edits and the inspector. Movement follows arc length.
  function curve(route,{start,end,d,t,toward,centre},inner) {
    const i = route[start].i, len = t.length;
    const shift = (route[end].i-i-(len-1)*step[d])/step[(d+1)%4];
    const dx = [1,0,-1,0][d], dy = [0,1,0,-1][d];
    const x = i%w.w, y = Math.floor(i/w.w);
    let bias = 0;
    function right(u) {
      const along = u+bias*4*u*(len-u)/(len*len);
      const narrow = taperProgress(t,toward ? along-.5 : .5-along);
      const a = inner ? Math.max(0,Math.min(1,(inner.from+u)/2,(inner.to+1-u)/2)) : 0;
      const inside = a*a*(3-2*a) * (t.toTwo ? (centre ? 0 : 1-narrow) : centre ? narrow : 1);
      return shift*(toward ? narrow : 1-narrow) + RIGHT*(1-2*inside);
    }
    const edges = Array.from({length:len+1}, (_,k)=>k);
    if (shift) {
      // Avoid a zero-length edge at the exact corner of four cells.
      // Bias the crossing slightly within the same painted lane.
      for (let k=1;k<len;k++) {
        const diff = Math.sign(shift)*(right(k)-Math.floor(right(k))-.5);
        if (Math.abs(diff)<.00001) bias = diff<0 ? -.001 : .001;
      }
      // One segment on each side of every lateral street-tile edge.
      // A short double drop can cross two of them in the same row.
      for (let line=.5;line<Math.abs(shift);line++) {
        let low=0, high=len;
        for (let k=0;k<24;k++) {
          const u=(low+high)/2;
          if (Math.sign(shift)*right(u)<line) low=u;
          else high=u;
        }
        edges.push(high);
      }
      edges.sort((a,b)=>a-b);
    }
    for (let k=start;k<=end;k++) {
      const from = edges[k-start], until = edges[k-start+1], mid = (from+until)/2;
      const count = Math.ceil((Math.abs(shift)>1 ? 32 : 16)*(until-from)), samples = [];
      const p = route[k];
      p.i = i+Math.floor(mid)*step[d]+Math.round(right(mid))*step[(d+1)%4];
      p.side = wide[p.i];
      p.profile = profile(p.i);
      for (let j=0;j<=count;j++) {
        const u = from+(until-from)*j/count, r = right(u), prev = samples.at(-1);
        const tx = x+dx*(u-.5)-dy*r, ty = y+dy*(u-.5)+dx*r;
        const angle = d*Math.PI/2+Math.atan((right(u+.001)-right(u-.001))/.002);
        const s = prev ? prev.s+Math.hypot(tx-prev.tx,ty-prev.ty) : 0;
        samples.push({tx,ty,angle,s});
      }
      p.flow = {samples,length:samples.at(-1).s,inner:!!inner};
    }
  }

  // Keep every collection stop and the patrol turnaround. Route only
  // the stretches of public road between them, just like a shop run.
  function collection(round) {
    if (!round || !round.route.some(p=>wide[p.i])) return round;
    const path = round.route, route = [path[0]];
    let leg = [path[0].i];
    for (let k=1;k<=path.length;k++) {
      const stop = path[k%path.length];
      leg.push(stop.i);
      if (k < path.length && !stop.pickup && !stop.unload && path[k-1].i !== path[(k+1)%path.length].i) continue;
      const road = lanes(leg);
      for (let j=1;j<road.length-1;j++) route.push({i:road[j]});
      if (k < path.length) route.push(stop);
      leg = [stop.i];
    }
    return {...round, route:align(route)};
  }
  // Reserve one nearby shop per yard. Both public legs must reach the
  // SAME doorstep. Never connect the two road networks via a private lane.
  let available = shops.length;
  for (const [site, drive] of yards) {
    if (!available) break;
    const { entry, exit, lane } = drive;
    const pick = search([entry], i => {
      for (const dest of stops.get(i) || []) {
        const source = sources.get(dest.i);
        if (source?.freight && !source.delivery) return { source, gate:i };
      }
    });
    if (!pick) continue;
    const { source, gate } = pick, outward = lanes(trace(gate));
    if (!search([exit], i => i === gate)) continue;
    available--;
    const home = lanes(trace(gate).reverse());
    // Omit the final doorstep. The motion controller wraps to route[0].
    const route = outward.concat(lane, home.slice(0,-1)).map(visitTile);
    const dock = outward.length + (lane.length >> 1);
    route[0].home = true;
    route[dock].visit = true;
    align(route);
    const privateWay = new Map([entry,...lane].map((i,k) => [i, lane[k] ?? exit]));
    source.delivery = { origin:source.i, destination:site, driverId:driver(source,site), gate, route, stop:route[dock].i,
      drive, privateWay, freight:true, collect:false, priority:0, purpose:"Rail delivery" };
  }

  function free(slot,loads) {
    if (slot.strip) return stripBayFree(loads,slot);
    return (reserved.get(slot.anchor)||0)+(loads.get(slot.anchor)||0)<lotSpaces(slot);
  }
  function availableLot(offer,loads) {
    if (!offer.choices) return free(offer,loads) ? offer : null;
    for (const a of offer.entrances) {
      const choice=offer.choices.get(a);
      if (free(choice,loads)) return choice;
    }
    let first, span=Infinity;
    for (const choice of offer.choices.values()) {
      if (!free(choice,loads)) continue;
      const d=Math.abs(choice.anchor%w.w+1-offer.gate%w.w)+
        Math.abs(Math.floor(choice.anchor/w.w)+1-Math.floor(offer.gate/w.w));
      if (d<span) { first=choice; span=d; }
    }
    return first;
  }
  function via(slot,gate) {
    if (slot.gate===gate) return slot;
    const entry=parkingVia(w,lots,slot.anchor,gate);
    return entry && {...slot,...entry};
  }

  // A worker has a specific workplace. For an errand compare *all*
  // businesses, even ones with no car park. Dial settles both walking
  // and rail in units of foot travel. The longest possible car walk is
  // two parking walks, so exploring beyond that cannot change a choice.
  // Street animation must never take over the simulation's Dial
  // workspace, including during nested census or traffic reads.
  const pavement=Object.assign(Object.create(w),{_dprev:null,_ddist:null,_dbuckets:null});
  function choices(source) {
    if (source.choices) return source.choices;
    const offers=source.choices=[];
    if (!source.driverId) return offers;
    const starts=walkDoorsOf(pavement,source.i,seen);
    const {dist,prev:foot}=dial(pavement,source.species,starts,
      (source.jobs.size ? 2*KNOBS.PARKING_WALK : KNOBS.COMMUTE_MAX)*WALK,()=>false);
    const closest=new Map();
    let first=Infinity, end;
    const targets=source.jobs.size ? Array.from(source.jobs,i=>sites.get(i)).filter(Boolean) : sites.values();
    for (const dest of targets) {
      if (dest.i===source.i || dest.type==="edge") continue;
      const offer=purpose(source,dest);
      if (!offer || (source.jobs.size && offer[0]!==0)) continue;
      const [priority,label]=offer;
      const key=priority || -1-dest.i; // different people can have different jobs
      dest.walkDoors ??= walkDoorsOf(pavement,dest.i,seen);
      for (const door of dest.walkDoors) if (dist[door]>=0) {
        const walk=dist[door]/WALK;
        if (walk<(closest.get(key)??Infinity)) {
          closest.set(key,walk);
          if (priority<=first) {first=priority;end=door;}
        }
      }
      for (const p of dest.parking || []) {
        offers.push({dest,label,priority,key,p,walk:source.steps+p.steps});
      }
    }
    if (first===1) source.shopWalk=nodePath(pavement,foot,end);
    source.choices=offers.filter(o=>o.priority<=first && o.walk<(closest.get(o.key)??Infinity));
    return source.choices;
  }
  function passenger(source,busy,loads) {
    const options=choices(source);
    if (!options.length) return;
    // A long detour is legitimate. Reachability and a real vacant bay
    // are required, but the length of the drive only resolves equal walks.
    search(source.doors,()=>false,source.offsets);
    let best;
    for (const o of options) {
      const {p,walk,priority,dest}=o, i=p.gate;
      if (prev[i]<0 || prev[i]===i) continue;
      const rank=[priority,walk,Number(busy.has(i)),distance[i],dest.i,i];
      if (best) {
        const k=rank.findIndex((v,j)=>v!==best.rank[j]);
        if (k<0 || rank[k]>best.rank[k]) continue;
      }
      const slot=availableLot(p,loads);
      if (slot) best={...o,rank,i,parking:{...via(slot,i),steps:p.steps}};
    }
    return best;
  }

  function ordinary(source, busy, loads) {
    let best, rank = Infinity;
    if (!source.freight) best=passenger(source,busy,loads);
    else search(source.doors, i => {
      if (prev[prev[i]] === prev[i]) return;
      for (const dest of stops.get(i) || []) {
        if (dest.i === source.i) continue;
        const offer = purpose(source, dest);
        if (!offer) continue;
        const score = offer[0] + (busy.has(i) ? .5 : 0);
        if (score >= rank) continue;
        rank = score;
        best = { i, dest, label:offer[1], priority:offer[0] };
      }
      return !rank;
    });
    if (!best) return null;
    const { dest, label, priority, parking, i:stop } = best;
    const back = trace(stop);
    const path = lanes(back.slice().reverse(), source.express);
    const route = path.concat(lanes(back, source.express).slice(1,-1)).map(visitTile);
    route[0].home = true;
    route[path.length - 1].visit = true;
    align(route,!source.freight);
    return { origin:source.i, destination:dest.i, driverId:driver(source,dest.i), freight:source.freight, purpose:label, priority,
      collect:source.freight && (dest.type === "supplier" || dest.type === "edge"),
      ...(!source.freight ? {spot:via(homes.get(source.i),path[0])} : {}),
      ...(parking ? {parking,walkSteps:best.walk} : {}),
      gate:path[0], stop, route };
  }

  function plan(source, busy = new Set(), afterDelivery = false, loads = new Map()) {
    const delivery = source.delivery;
    if (!delivery || busy.has(delivery.stop)) return ordinary(source, busy,loads);
    // A sole shop can keep collecting stock from its local supplier.
    if (afterDelivery) {
      const supply = ordinary(source, busy);
      if (supply?.purpose === "Stock pickup") return supply;
    }
    return delivery;
  }
  // A link can move while both the final bay and street gate stay put.
  // Only keep cached manoeuvres if every private turn is still legal.
  function sameDrive(a,b) {
    while (a && b) {
      if (a.anchor!==b.anchor || a.facing!==b.facing || a.street!==b.street ||
          (a.group.lots===1)!==(b.group.lots===1)) return false;
      a=a.parent; b=b.parent;
    }
    return !a && !b;
  }
  function current(run) {
    const from = sources.get(run.origin), to = sites.get(run.destination);
    if (from) run.driverId = driver(from,run.destination);
    if (run.drive) {
      const drive = yards.get(run.destination);
      return from?.freight && from.doors.includes(run.gate) && drive &&
        drive.entry === run.drive.entry && drive.exit === run.drive.exit;
    }
    if (!from || from.freight!==run.freight || !from.doors.includes(run.gate) ||
        !to || purpose(from,to)?.[1]!==run.purpose) return false;
    if (!run.freight) {
      if (!run.parking || !choices(from).some(o=>o.dest.i===run.destination && o.p.gate===run.stop)) return false;
      const spot=via(homes.get(run.origin),run.gate);
      if (!spot || spot.anchor!==run.spot?.anchor || spot.facing!==run.spot.facing ||
          spot.bay!==run.spot.bay || spot.side!==run.spot.side || !sameDrive(spot.court,run.spot.court)) return false;
      if (run.route.some(({i},k,path)=>!exits.get(i)?.includes(step.indexOf(path[(k+1)%path.length].i-i)))) return false;
    }
    if (!run.parking) return to.doors.includes(run.stop);
    const p=run.parking;
    const match=to.parking?.find(offer=>{
      if (offer.gate!==run.stop || p.gate!==run.stop) return false;
      const choice=offer.choices ? offer.choices.get(p.anchor) : offer;
      if (!choice || choice.anchor!==p.anchor) return false;
      const s=via(choice,run.stop);
      return s && s.facing===p.facing && s.strip===p.strip && s.publicLot===p.publicLot && sameDrive(s.court,p.court) &&
        (!s.strip || (s.width===p.width && s.height===p.height && s.bay===p.bay));
    });
    const held=reserved.get(p.anchor)||0;
    if (!match || held>=lotSpaces(p) || (p.bay!=null && p.bay<held)) return false;
    p.steps=match.steps;
    return true;
  }
  function visitorAvailable(run,loads) {
    return !run.freight && !run.parking &&
      sites.get(run.destination)?.parking?.some(p=>p.gate!==run.gate && availableLot(p,loads));
  }

  // A new factory can replace imports, or a new job can replace an
  // errand. Finish the old trip before accepting the better one.
  function upgrade(run, loads = new Map()) {
    const source = sources.get(run.origin);
    if (!source) return true;
    // Finish any trip already under way before changing its lane plan.
    if (run.route.some(p => (p.side || 0) !== wide[p.i] || (p.side && p.profile !== profile(p.i)))) return true;
    if (run.drive) return !!source.delivery && ordinary(source, new Set())?.purpose === "Stock pickup";
    if (source.delivery) return true;
    const parking = visitorAvailable(run,loads);
    if (!(run.priority>0 || parking)) return false;
    const next=plan(source,new Set(),false,loads);
    return next?.priority<run.priority || !!(parking && next?.parking && next.destination===run.destination);
  }
  // The same gate search that priced the walk supplies its actual
  // pavement tiles. Only the motor segment is hidden from foot traffic.
  function access(gate,site) {
    const doors=sites.get(site).doors;
    const end=search([gate],i=>doors.includes(i) && i+1);
    return trace(end-1);
  }
  function commutes() {
    const jobs=new Map(), errands=new Map(), booked=new Map(), busy=new Set();
    for (const s of passengers) {
      const trip=passenger(s,busy,booked);
      if (!trip) {
        if (s.shopWalk) errands.set(s.driverId,s.shopWalk);
        continue;
      }
      const motor=trace(trip.i).reverse(), gate=homes.get(s.i).gate;
      const start=access(gate,s.i), end=access(trip.i,trip.dest.i).reverse();
      const path=Uint16Array.from([...start,...motor.slice(Number(gate===motor[0]),-1).map(i=>i|RIDE),...end]);
      Object.defineProperties(path,{mode:{value:"car"},walkSteps:{value:trip.walk}});
      (s.jobs.size ? jobs : errands).set(driver(s,trip.dest.i),path);
      bookVisitor(booked,trip.parking);
      busy.add(trip.i);
    }
    return {jobs,errands};
  }
  return { queue, plan, current, upgrade, visitorAvailable, collection, homes, reserved, residentBays, commutes };
}
