// A view of the street only. No citizen, trip, traffic count or save data
// is created here. Positions are in painter coordinates (integer = centre).
import { ROAD } from "./sim/world.js";
import { hash01 } from "./sim/rng.js";
import { tunnelAxis } from "./sim/reach.js";
import { collectionRound, truckBody } from "./collection.js";
import { dumpFlues } from "./art/refuse.js";
import { streetMarker } from "./art/streetlights.js";
import { DECK_TOP } from "./art/roads.js";
import { HEADINGS, motorcar, carPaint, roadPatch } from "./art/motorcars.js";
import { RECIPES, A_STEP } from "./art/solid.js";
import { blank, defineSprite, toRows } from "./art/format.js";
import { Z_BUILDING } from "./iso/painter.js";

const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1]; // east, south, west, north
const RIGHT = .14; // two lanes inside the ten-unit roadway
const QUARTER = Math.PI / 2;
const RETURN = .34; // straight approach to the hairpin on a road stub
const reverse = d => (d + 2) % 4;
const junction = ways => ways.length !== 2 || ways[0] !== reverse(ways[1]);
const STOP = .62; // room for a bumper to swing out of a tight corner
// hash01's final XOR is signed. Keep the old sim's random sequence intact
// and wrap its negative half before indexing any street art or road list.
const roll = (x, y, salt) => (hash01(x, y, salt) + 1) % 1;

// One segment goes from the midpoint of the incoming edge to that of the
// outgoing edge, offset to the right. Circular corners share both position
// and tangent at the joins. A dead end has two straights and a half circle.
function segment(i, incoming, outgoing) {
  const turn = (outgoing - incoming + 4) % 4;
  const length = turn === 0 ? 1 : turn === 2 ? 2 * RETURN + Math.PI * RIGHT
    : QUARTER * (.5 + (turn === 1 ? -RIGHT : RIGHT));
  return { i, incoming, outgoing, turn, length };
}

function position(road, t, width) {
  const { i, incoming, turn, length } = road;
  let ahead, right, angle = incoming * QUARTER;
  if (!turn) {
    ahead = t - .5;
    right = RIGHT;
  } else if (turn === 2) {
    const distance = t * length;
    const a = Math.min(Math.PI, Math.max(0, (distance - RETURN) / RIGHT));
    ahead = Math.min(RETURN, distance, length - distance) - .5 + RIGHT * Math.sin(a);
    right = RIGHT * Math.cos(a);
    angle -= a;
  } else {
    const sign = turn === 1 ? 1 : -1;
    const radius = .5 - sign * RIGHT;
    const a = t * QUARTER;
    ahead = -.5 + radius * Math.sin(a);
    right = sign * (.5 - radius * Math.cos(a));
    angle += sign * a;
  }
  const x = DX[incoming], y = DY[incoming];
  return {
    tx: i % width + x * ahead - y * right,
    ty: Math.floor(i / width) + y * ahead + x * right,
    angle, cos: Math.cos(angle), sin: Math.sin(angle),
  };
}

// The car occupies an oriented rectangle. Test along the two axes of each
// body, with room for the fenders and a fraction of a tile between bumpers.
function overlaps(a, b) {
  const x = b.tx - a.tx, y = b.ty - a.ty;
  if (Math.abs(x) > .85 || Math.abs(y) > .85) return false;
  const c = Math.abs(a.cos * b.cos + a.sin * b.sin);
  const s = Math.abs(a.cos * b.sin - a.sin * b.cos);
  const length = .315 * (1 + c) + .125 * s, width = .125 * (1 + c) + .315 * s;
  return Math.abs(x * a.cos + y * a.sin) < length && Math.abs(y * a.cos - x * a.sin) < width
    && Math.abs(x * b.cos + y * b.sin) < length && Math.abs(y * b.cos - x * b.sin) < width;
}

export function createStreetLife(world, crossing = () => false) {
  const { w, h, seedNum } = world;
  const step = [1, w, -1, -w];
  const exits = new Map(), bins = new Map(), cleared = new Map();
  let cars = [], serial = 0, target = 0, fleet = 0, refill = 0, elapsed = 0;

  function route(i, incoming, id, trip) {
    const ways = exits.get(i);
    const choices = ways.length === 1 ? ways : ways.filter(d => d !== reverse(incoming));
    const pick = roll(i, id + 937 * trip, seedNum);
    const straight = choices.includes(incoming) && roll(trip, i + id, 23) < .35;
    return segment(i, incoming, straight ? incoming : choices[Math.floor(choices.length * pick)]);
  }

  // Trucks and ordinary traffic share the turn geometry, right-hand
  // lane and collision checks. Each depot keeps its own vehicle.
  const direction = (i, j) => step.indexOf(j - i);
  function leg(round, index, incoming) {
    const { route } = round, i = route[index].i;
    const outgoing = direction(i, route[(index + 1) % route.length].i);
    return segment(i, incoming, outgoing);
  }
  function dispatch() {
    const depots = world.infrastructure?.refuse?.depots;
    if (!depots?.size) return;
    const out = new Set(cars.map(c => c.depot));
    for (const [a, depot] of depots) {
      if (!depot.connected || out.has(a) || !exits.has(depot.gate)) continue;
      const round = collectionRound(world, depot);
      if (!round) continue;
      const incoming = direction(round.route.at(-1).i, depot.gate);
      const road = leg(round, 0, incoming), t = .4, pose = position(road, t, w);
      if (cars.some(c => overlaps(pose, c.pose))) continue;
      cars.push({ id: -1 - a, depot:a, road, t, pose, model:"tipper", speed:1.38,
        trip:0, wait:0, drive:0, paint:1, round, index:0, hold:0, loaded:false });
    }
  }

  function spawn() {
    dispatch();
    // A van waiting at a garage must not fill a reserved truck slot.
    const limit = target - fleet + cars.filter(c => c.round).length;
    const candidates = [...exits.keys()];
    // Spread new cars through the network, away from occupied junctions.
    for (let k = 0; k < candidates.length && cars.length < limit; k++) {
      const j = k + Math.floor(roll(serial, k + 192, seedNum) * (candidates.length - k));
      [candidates[k], candidates[j]] = [candidates[j], candidates[k]];
      const i = candidates[k], ways = exits.get(i);
      if (world.wall[i] || ways.length < 2 || crossing(i)) continue;
      const incoming = reverse(ways[Math.floor(roll(i, serial, seedNum) * ways.length)]);
      const road = route(i, incoming, serial, 0);
      const t = .15 + .7 * roll(i, serial, 402);
      const pose = position(road, t, w);
      if (cars.some(c => Math.hypot(pose.tx - c.pose.tx, pose.ty - c.pose.ty) < 2.4)) continue;
      const id = serial++;
      const model = id % 4 === 1 ? "van" : id % 5 === 0 ? "taxi" : "saloon";
      const speed = (model === "van" ? 1.24 : 1.5) + .36 * roll(id, 53, seedNum);
      const paint = model === "taxi" ? 2 : id + world.variant[i];
      cars.push({ id, road, t, pose, model, speed, trip: 0, wait: 0, drive: 1, paint });
    }
  }

  function refresh() {
    const allowed = new Uint8Array(w * h);
    exits.clear();
    for (let i = 0; i < allowed.length; i++) {
      if (!world.road[i] || world.flooded[i] || world.burning[i] || world.rubble[i]) continue;
      allowed[i] = !world.wall[i] ? 15 : tunnelAxis(world, i) === "ns" ? 10 : 5;
    }
    for (let i = 0; i < allowed.length; i++) {
      if (!allowed[i]) continue;
      const ways = [];
      for (let d = 0; d < 4; d++) {
        if ((d === 0 && i % w === w - 1) || (d === 2 && i % w === 0)) continue;
        if ((allowed[i] & (1 << d)) && (allowed[i + step[d]] & (1 << reverse(d)))) ways.push(d);
      }
      if (ways.length) exits.set(i, ways);
    }
    // Revalidate only the current segment. A new block on the far side of
    // town must not reset the car already passing the player's window.
    const depots = world.infrastructure?.refuse?.depots;
    bins.clear();
    if (depots) for (const depot of depots.values()) for (const i of depot.pickups) {
      const ways = exits.get(i);
      if (!ways || ways.length !== 2 || junction(ways) || world.wall[i] || world.rail[i] || world.road[i] === ROAD.BRIDGE) continue;
      // Keep away from the lamp at the pavement midpoint.
      const side = i % 2 ? .39 : -.39;
      const ew = ways.includes(0);
      bins.set(i, [i % w + (ew ? .23 : side), Math.floor(i / w) + (ew ? side : .23)]);
    }
    cars = cars.filter(({ road: r, round, depot }) => {
      if (!exits.get(r.i)?.includes(reverse(r.incoming)) || !exits.get(r.i).includes(r.outgoing)) return false;
      if (!round) return true;
      const site = depots?.get(depot);
      if (!site?.connected || site.gate !== round.gate || site.tip !== round.tip) return false;
      return round.route.every(({ i }, k, path) => exits.get(i)?.includes(direction(i, path[(k+1)%path.length].i)));
    });
    fleet = depots ? [...depots.values()].filter(d => d.connected && exits.has(d.gate)).length : 0;
    target = fleet + Math.min(48, Math.floor((exits.size + 2) / 7), 1 + Math.floor(world.citizens.length / 24 + exits.size / 20));
    let room = target - fleet;
    cars = cars.filter(c => c.round || room-- > 0);
    if (cars.length < target) spawn();
  }

  const nextTile = r => r.i + step[r.outgoing];
  const toEdge = c => (1 - c.t) * c.road.length;
  function move(car, seconds) {
    if (car.hold > 0) {
      car.hold = Math.max(0, car.hold - seconds);
      if (car.unloading && car.hold < 1) car.loaded = false;
      if (!car.hold) car.unloading = false;
      return true;
    }
    let r = car.road;
    const next = nextTile(r);
    car.drive = Math.min(1, car.drive + seconds * 2.7);
    const speed = car.speed * car.drive * [1, .56, .5, .8][r.turn];
    let t = car.t + seconds * speed / r.length;
    // A train rings the crossing in advance. Traffic already committed
    // can finish clearing the rails. Nobody waits on the track.
    if (crossing(next) && toEdge(car) > .34 && (1 - t) * r.length <= .5) return false;
    // Claim a junction before the nose reaches it. An approaching car
    // yields to a vehicle crossing it or one already at the stop line.
    if (toEdge(car) >= STOP && (1 - t) * r.length < STOP && junction(exits.get(next))) {
      if (cars.some(b => b !== car && (b.road.i === next || (nextTile(b.road) === next && toEdge(b) < STOP)))) return false;
    }
    let round = car.round, index = car.index, stop;
    if (round && car.t < .5 && t >= .5) {
      const here = round.route[index];
      if (here.pickup || here.unload) {
        stop = here;
        t = .5;
      }
    }
    if (t >= 1) {
      const remaining = (t - 1) * r.length;
      if (round) {
        index = (index + 1) % round.route.length;
        if (!index) {
          // Finish a round even if the census changes en route. Begin
          // the next on the latest register without jumping at the gate.
          round = car.pending ??= collectionRound(world, world.infrastructure.refuse.depots.get(car.depot), round.next) || round;
        }
        r = leg(round, index, r.outgoing);
      } else r = route(next, r.outgoing, car.id, car.trip + 1);
      t = remaining / r.length;
    }
    const pose = position(r, t, w);
    if (cars.some(b => b !== car && overlaps(pose, b.pose))) return false;
    if (r !== car.road) {
      car.trip++;
      if (round) Object.assign(car, { round, index, pending:null });
    }
    if (stop) {
      if (stop.pickup) {
        car.loaded = true;
        cleared.set(stop.i, elapsed + 16);
      }
      car.unloading = !!stop.unload && car.loaded;
      car.hold = car.unloading ? 1.68 : .74;
      car.drive = 0;
    }
    car.road = r;
    car.pose = pose;
    car.t = t;
    return true;
  }

  function update(dt) {
    if (!(dt > 0)) return;
    elapsed += dt;
    for (const [i, until] of cleared) if (until <= elapsed) cleared.delete(i);
    // Small steps keep the collision guard valid at high speed / low fps.
    const steps = Math.ceil(dt * 40), seconds = dt / steps;
    for (let n = 0; n < steps; n++) {
      for (const car of cars) {
        car.wait = move(car, seconds) ? 0 : car.wait + seconds;
        if (car.wait) car.drive = 0;
      }
    }
    // A pair of adjacent one-tile dead ends can gridlock. Retire one
    // driver rather than letting it drive through another to get free.
    const jam = cars.findIndex(c => c.wait > (c.round ? 16 : 12));
    if (jam >= 0) cars.splice(jam, 1);
    refill -= dt;
    if (cars.length < target && refill <= 0) { spawn(); refill = 2; }
  }

  const deck = i => world.road[i] === ROAD.BRIDGE ? DECK_TOP : 0;
  function lift({ road: r, t }) {
    const h = deck(r.i);
    if (t < .25) return h + (.5 - 2 * t) * (deck(r.i - step[r.incoming]) - h);
    if (t > .75) return h + (2 * t - 1.5) * (deck(nextTile(r)) - h);
    return h;
  }
  function append(items, range, scale, night, shadows, trucksOnly = false) {
    for (const [i, [x, y]] of bins) {
      if (!cleared.has(i) && x >= range.x0 && x <= range.x1 && y >= range.y0 && y <= range.y1)
        items.push(streetMarker("bin", x, y, scale));
    }
    for (const car of cars) {
      if (trucksOnly && !car.round) continue;
      const { tx, ty, angle } = car.pose;
      if (tx < range.x0 - 1 || tx > range.x1 + 1 || ty < range.y0 - 1 || ty > range.y1 + 1) continue;
      const heading = (Math.round(angle * HEADINGS / (Math.PI * 2)) + HEADINGS) % HEADINGS;
      const sprite = motorcar(car.round ? truckBody(car) : car.model, heading, scale);
      const liftY = lift(car);
      const item = { tx, ty, sprite, kind: "walker", ambientScale: scale, liftY, tint: carPaint(car.paint, night) };
      if (shadows) items.push({ ...item, sprite: roadPatch(heading, scale), alpha: .45, tint: null });
      if (night && !car.road.turn && !world.wall[car.road.i]) {
        const approach = junction(exits.get(nextTile(car.road)));
        const leaving = junction(exits.get(car.road.i - step[car.road.incoming]));
        const glow = Math.min(1, approach ? (1 - car.t) * 3 : 1, leaving ? car.t * 3 : 1);
        items.push({ ...item, sprite: roadPatch(heading, scale, true), alpha: .26 * glow, tint: null });
      }
      items.push(item);
    }
  }
  function steam(items, standing, i, tx, ty, scale) {
    if (standing.tags.includes("sanitation")) {
      if (standing.footprint[0] === 9 && world.infrastructure?.refuse?.dumps.get(i)?.residents) {
        for (const [a, b, h] of dumpFlues(world.variant[i])) {
          plume(items, standing, tx, ty, scale, roll(i, h, seedNum), { x:a/A_STEP-.5, y:b/A_STEP-.5, h });
        }
      }
      return;
    }
    if (!world.staff[i] || world.burning[i] || world.flooded[i]) return;
    const phase = roll(i, seedNum, 146);
    if (phase > .45) return;
    const stack = chimney(standing);
    if (!stack) return;
    plume(items, standing, tx, ty, scale, phase, stack);
  }
  function plume(items, standing, tx, ty, scale, phase, stack) {
    // A thin thread of cool vapour. A steady breeze carries successive
    // curls to the right, sharing the building's sort key as they rise.
    const keyAt = [tx, ty];
    for (let p = 0; p < 4; p++) {
      const age = (elapsed * (.31 + phase * .17) + phase * 2 + p * .25) % 1;
      const drift = (age * age * 14 + 1.4 * age * Math.sin(phase * 30 + elapsed * 1.8 + age * 3)) / 64;
      const fade = Math.min(1, age * 12) * (1 - age);
      items.push({ sprite: vapour(Math.floor(age * 7), scale), ambientScale: scale,
        tx: tx + stack.x + drift, ty: ty + stack.y - drift, liftY: stack.h + age * 22,
        alpha: .43 * fade, keyAt, footprint: standing.footprint, z: Z_BUILDING + .5 });
    }
  }
  refresh();
  return { refresh, update, append, steam, list: () => cars };
}

// Look up the tallest exposed narrow stack in the actual industrial plan.
// A mirrored, enlarged or chimney-less building needs no hand-set offsets.
const outlets = new WeakMap();
function chimney(sprite) {
  if (outlets.has(sprite)) return outlets.get(sprite);
  const boxes = RECIPES.get(sprite)?.boxes || [];
  let outlet = null;
  for (const b of boxes) {
    const width = b.a1 - b.a0;
    if (width < 1.55 || width > 4 || Math.abs(width - (b.b1 - b.b0)) > 0.001 || b.c1 - b.c0 < 10 || b.c1 < 18) continue;
    const a = (b.a0 + b.a1) / 2, d = (b.b0 + b.b1) / 2;
    if (boxes.some(o => o.c1 > b.c1 + 2 && o.a0 <= a && o.a1 >= a && o.b0 <= d && o.b1 >= d)) continue;
    if (!outlet || b.c1 > outlet.h) outlet = { x: a / A_STEP - .5, y: d / A_STEP - .5, h: b.c1 + .8 };
  }
  outlets.set(sprite, outlet);
  return outlet;
}

const curls = new Map();
function vapour(age, scale) {
  const key = age * 8 + scale;
  if (curls.has(key)) return curls.get(key);
  const size = (1.7 + age * .56) * scale, r = Math.ceil(size * 1.6);
  const g = blank(2 * r + 1, 2 * r + 1);
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const u = x / size, v = y / size;
    const d = Math.min((u + .54) ** 2 + (v - .1) ** 2, u ** 2 + (v + .42) ** 2,
      (u - .57) ** 2 + (v + .08) ** 2);
    if (d < .36 + roll(x, y, age) * .22) g[y+r][x+r] = v < -.2 ? "Z" : v < .26 ? "(" : "*";
  }
  const sprite = defineSprite({ name: `steam-${key}`, rows: toRows(g), anchor: [r, r] });
  curls.set(key, sprite);
  return sprite;
}
