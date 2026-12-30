// A timetable for the map, independent of the simulation's RIDE edges,
// trip costs and saved state. One push-pull local per connected network.
import { TERRAIN } from "./sim/world.js";
import { KNOBS } from "./sim/rules.js";
import { siteRoadDist } from "./sim/fields.js";
import { DECK_TOP } from "./art/roads.js";
import { trainSprite, trainTint, trainSteam, HEADINGS, STACK } from "./art/trains.js";
import { viewTile, viewVector } from "./iso/rotation.js";
import { Z_BUILDING } from "./iso/painter.js";

const GAP = .81; // centre-to-centre along the rails, in tiles
const PAD = .17; // stop with the end car just beyond the platform centre
const R = .34, LEAD = .5 - R, ARC = R * Math.PI / 2;
const TAU = 2 * Math.PI;
const mod = (n, d) => (n % d + d) % d;
const clamp = x => Math.max(0, Math.min(1, x));

// A simple ring runs continuously. On other layouts keep only those
// branches of a shortest-path tree which lead to platforms. A depth-first
// circuit then covers each branch in both directions, reversing only at
// terminals. Its length is bounded by twice the number of track tiles.
function routes(stations, nodes, edges) {
  const root = stations[0];
  if (nodes.every(i => edges[i].length === 2)) {
    const ring = [root];
    let last = root, i = edges[root][0];
    while (i !== root) {
      ring.push(i);
      [last, i] = [i, edges[i][0] === last ? edges[i][1] : edges[i][0]];
    }
    return { paths:[ring], loop:true };
  }
  const parent = new Map([[root, -1]]), q = [root];
  for (const i of q) for (const j of edges[i]) if (!parent.has(j)) {
    parent.set(j,i);
    q.push(j);
  }
  const tree = new Map([[root, []]]);
  for (let i of stations) {
    if (tree.has(i)) continue;
    tree.set(i, []);
    while (i !== root) {
      const p = parent.get(i), joined = tree.has(p);
      if (!joined) tree.set(p, []);
      tree.get(p).push(i);
      tree.get(i).push(p);
      if (joined) break;
      i = p;
    }
  }
  const start = stations.find(i => tree.get(i).length === 1);
  const paths = [], stack = [start], seen = new Set([start]);
  let path = [start];
  while (stack.length) {
    const i = stack.at(-1), next = tree.get(i).find(j => !seen.has(j));
    if (next != null) { seen.add(next); stack.push(next); }
    else stack.pop();
    if (!stack.length) break;
    const j = stack.at(-1);
    path.push(j);
    if (tree.get(j).length === 1) { paths.push(path); path = [j]; }
  }
  return { paths, loop:false };
}

// The centreline in each tile is either straight or tangent to a quarter
// circle. Short straight ends guarantee that a reversing train at a fork
// is in exactly the same place when it changes to the next branch.
function track(path, world, loop) {
  const w = world.w, pieces = [], stops = [];
  let length = 0;
  for (let j = 0; j < path.length; j++) {
    const i = path[j], prev = path[j-1] ?? (loop ? path.at(-1) : null);
    const next = path[j+1] ?? (loop ? path[0] : null);
    const a = prev == null ? next-i : i-prev, b = next == null ? a : next-i;
    const len = a === b ? 1 : 2*LEAD + ARC;
    pieces.push({i, start:length, ax:a%w, ay:Math.trunc(a/w), bx:b%w, by:Math.trunc(b/w), bend:a!==b});
    if (world.rail[i] === 2) stops.push({ i, at:length + (len+GAP)/2 });
    length += len;
  }
  if (loop) stops.push({i:path[0], at:length + stops[0].at});
  else {
    stops[0].at = .5 - PAD + GAP;
    stops.at(-1).at = length - .5 + PAD;
  }
  return { pieces, length, stops, loop };
}

function locate(path, s) {
  const parts = path.pieces;
  let lo = 0, hi = parts.length;
  while (lo + 1 < hi) {
    const mid = (lo+hi) >> 1;
    if (parts[mid].start <= s) lo = mid;
    else hi = mid;
  }
  return lo;
}

function point(world, path, s, reverse) {
  if (path.loop) s = mod(s, path.length);
  const ix = locate(path,s), segment = path.pieces[ix];
  const { i, ax, ay, bx, by, bend } = segment;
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
  const deck = j => world.terrain[j] === TERRAIN.WATER ? DECK_TOP : 0;
  let liftY = deck(i);
  const left = (bend ? 2*LEAD+ARC : 1)-t;
  if (t < .32 || left < .32) {
    const j = ix + (t < .32 ? -1 : 1);
    const neighbor = path.pieces[path.loop ? mod(j,path.pieces.length) : j]?.i;
    if (neighbor != null) liftY += (deck(neighbor)-liftY) * .5 * (1-Math.min(t,left)/.32);
  }
  return { tx, ty, i, liftY, heading };
}

function service(world, stations, nodes, edges) {
  const { paths, loop } = routes(stations, nodes, edges);
  const runs = paths.map(p => track(p,world,loop));
  let leg = 0, path = runs[0], stop = 0, reverse = false;
  let dwell = 1.35, clock = 0, distance = path.stops[0].at, odometer = 0;
  let puff = 0, beat = 0, clouds = [];
  const pose = coach => point(world,path,distance - (coach !== reverse ? GAP : 0),reverse);

  function advance(dt) {
    while (dt > 1e-9) {
      if (dwell > 0) {
        const d = Math.min(dt,dwell);
        dwell -= d; dt -= d;
        continue;
      }
      // Symmetric acceleration and braking, with a constant speed centre
      // section on longer journeys. Short hops turn into a triangle.
      const a = path.stops[stop], b = path.stops[stop+1], span = b.at - a.at;
      const accel = 3.1, speed = Math.min(KNOBS.RIDE_SPEED*.72, Math.sqrt(span*accel));
      const ramp = speed/accel, duration = span/speed + ramp;
      const used = Math.min(dt,duration-clock);
      dt -= used; clock += used;
      const pos = clock < ramp ? a.at + .5*accel*clock*clock
        : clock <= duration-ramp ? a.at + (clock-ramp/2)*speed
        : b.at - .5*accel*(duration-clock)**2;
      odometer += (pos-distance)*(reverse ? -1 : 1);
      distance = pos;
      if (clock >= duration - 1e-9) {
        clock = 0; stop++;
        dwell = 1.04;
        if (stop === path.stops.length - 1) {
          if (!loop) { reverse = !reverse; dwell = 1.58; }
          leg = (leg+1) % runs.length;
          path = runs[leg]; stop = 0; distance = path.stops[0].at;
        }
      }
    }
  }

  function update(dt) {
    // Record actual stack positions so the steam trail follows a curve.
    while (dt > 1e-9) {
      if (puff <= 1e-9) {
        const e = pose(false);
        if (!world.wall[e.i]) {
          const a = e.heading * TAU / HEADINGS;
          clouds.push({ tx:e.tx+Math.cos(a)*STACK.x/16, ty:e.ty+Math.sin(a)*STACK.x/16,
            height:e.liftY+STACK.h, age:0, rise:18+2.8*Math.sin(beat*2.27), idle:dwell>0 });
        }
        // Slightly uneven paired beats, thinning to wisps at a standstill.
        puff = dwell > 0 ? .31 : beat%2 ? .051 : .085;
        beat++;
      }
      const part = Math.min(dt,puff);
      advance(part);
      dt -= part; puff -= part;
      for (const cloud of clouds) cloud.age += part;
      if (clouds[0]?.age >= 1.04) clouds = clouds.filter(c => c.age < 1.04);
    }
  }

  function reserve(closed) {
    // Let approaching cars clear the road before the train arrives.
    const a = distance-GAP-.92, b = Math.min(path.stops[stop+1].at+.92, distance+(dwell>.7 ? .92 : 3.35));
    const pieces = path.pieces;
    let k = locate(path,path.loop ? mod(a,path.length) : a);
    let cycle = path.loop ? Math.floor(a/path.length) : 0;
    for (let n = 0; n < pieces.length; n++) {
      const seg = pieces[k];
      if (!seg || seg.start+cycle*path.length > b) break;
      if (world.road[seg.i]) closed.add(seg.i);
      if (++k === pieces.length && path.loop) { k = 0; cycle++; }
    }
  }

  return {
    update, reserve, pose,
    get steam() { return clouds; },
    get step() { return mod(Math.floor(odometer*16),8); },
    get at() { return dwell > 0 ? path.stops[stop].i : null; },
    get next() { return path.stops[stop+1].i; },
  };
}

export function createRailLife(world) {
  const {w,h} = world, n = w*h;
  const rail = new Uint8Array(n), seen = new Uint8Array(n);
  const links = new Array(n), accessible = new Set(), closed = new Set();
  let networks = [], active = [], previous = new Map(), totals;
  function rebuild() {
    links.fill(null);
    networks = []; active = [];
    const edges = new Array(n), keep = new Map();
    for (let i=0; i<n; i++) if (rail[i]) {
      const e = edges[i] = [];
      if (rail[i-w]) e.push(i-w);
      if (i%w !== w-1 && rail[i+1]) e.push(i+1);
      if (rail[i+w]) e.push(i+w);
      if (i%w && rail[i-1]) e.push(i-1);
    }
    for (let start=0; start<n; start++) if (edges[start] && !links[start]) {
      const nodes = [start], stations = [];
      const net = { stations, line:null, train:null };
      links[start] = net;
      for (const i of nodes) {
        if (rail[i] === 2) stations.push(i);
        for (const j of edges[i]) if (!links[j]) { links[j]=net; nodes.push(j); }
      }
      networks.push(net);
      if (stations.length < 2) continue;
      const key = stations.join(",")+"/"+nodes.join(",");
      net.train = previous.get(key) || service(world,stations,nodes,edges);
      keep.set(key,net.train);
      net.line = active.push(net.train);
    }
    previous = keep;
  }
  function refresh() {
    let changed = false, count = 0;
    for (let i=0; i<n; i++) {
      if (world.rail[i] === 2) count++;
      const value = world.burning[i] || world.flooded[i] ? 0 : world.rail[i];
      if (rail[i] !== value) { changed = true; rail[i] = value; }
    }
    if (changed) rebuild();
    accessible.clear();
    let activeStations = 0;
    for (const net of networks) {
      net.served = 0;
      if (net.train) activeStations += net.stations.length;
      for (const i of net.stations) if (siteRoadDist(world,i,seen) <= KNOBS.ROAD_REACH) {
        net.served++;
        accessible.add(i);
      }
    }
    totals = { trains:active.length, lines:active.length, stations:count, served:accessible.size, activeStations };
    update(0);
  }
  function info(i) {
    if (!world.rail[i]) return null;
    const net = links[i], tr = net?.train;
    const status = !net ? "closed" : !tr ? net.stations.length ? "isolated" : "track"
      : tr.at == null ? "running" : "boarding";
    return { line:net?.line ?? null, trains:tr ? 1 : 0, stations:net?.stations.length ?? 0,
      served:net?.served ?? 0, active:!!tr, station:world.rail[i]===2, accessible:accessible.has(i),
      status, at:tr?.at ?? null, next:tr?.next ?? null };
  }
  function update(dt) {
    closed.clear();
    for (const tr of active) {
      if (dt > 0 && Number.isFinite(dt)) tr.update(dt);
      tr.reserve(closed);
    }
  }

  function platformDepth(item, p, turns) {
    let x = p.i%w, y = Math.floor(p.i/w);
    if (world.wall[p.i]) {
      item.keyAt = viewTile(world, x, y, turns); // always inside the tunnel
      return;
    }
    // A buffer crosses the platform edge before the centre of the car.
    // Keep the same order from the first buffer to the last one.
    if (world.rail[p.i] !== 2) {
      const dx = p.tx - x, dy = p.ty - y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) + GAP/2 <= .5) return;
      if (Math.abs(dx) > Math.abs(dy)) x += Math.sign(dx);
      else y += Math.sign(dy);
      if (x < 0 || x >= w || world.rail[y*w+x] !== 2 || world.wall[y*w+x]) return;
    }
    // The shelter stands east of a north/south line or south of an
    // east/west one. Turn that normal to find the camera-facing side.
    const i = y*w+x, ns = world.rail[i-w] || world.rail[i+w];
    const [nx, ny] = viewVector(ns ? 1 : 0, ns ? 0 : 1, turns);
    const anchor = item.keyAt = viewTile(world, x, y, turns);
    // Preserve the relative order of the two cars sharing this key.
    const along = (item.tx-anchor[0]) + (item.ty-anchor[1]);
    item.z = Z_BUILDING + (nx + ny < 0 ? 2 : -2) + along;
  }

  function append(items, range, scale, night, shadows, turns = 0) {
    const onScreen = ({tx,ty}) => tx >= range.x0-2 && tx <= range.x1+2 && ty >= range.y0-2 && ty <= range.y1+2;
    const offset = (turns & 3) * HEADINGS / 4;
    for (const tr of active) {
      for (const coach of [true,false]) {
        const p = tr.pose(coach);
        if (!onScreen(p)) continue;
        const [tx, ty] = viewTile(world, p.tx, p.ty, turns);
        const heading = (p.heading + offset) % HEADINGS;
        const base = { tx, ty, kind:"walker", ambientScale:scale, liftY:p.liftY };
        platformDepth(base, p, turns);
        if (shadows) items.push({ ...base, sprite:trainSprite("shadow",heading,scale), alpha:.46 });
        items.push({ ...base, sprite:trainSprite(coach ? "coach":"engine",heading,scale,tr.step),
          tint:trainTint(night) });
      }
      for (const c of tr.steam) {
        if (!onScreen(c)) continue;
        const t = c.age/1.04, breeze = t*t*.18, fade = clamp(t*9)*(1-t);
        // Existing puffs stay over the track where the stack emitted them.
        const [tx, ty] = viewTile(world, c.tx+breeze, c.ty-breeze, turns);
        items.push({ tx, ty, ambientScale:scale, kind:"walker",
          sprite:trainSteam(Math.floor(t*7),scale), liftY:c.height+t*c.rise, alpha:(c.idle ? .71 : .55)*fade });
      }
    }
  }
  refresh();
  return { refresh, update, append, info, summary:() => ({...totals}), crossing:i => closed.has(i), list:() => active };
}
