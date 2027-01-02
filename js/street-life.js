// Road animation follows real addresses without changing commute counts
// or save data. Positions are in painter coordinates (integer = centre).
import { CIVIC, ROAD, YARD_LENGTH, civicAnchorOf, civicHeight } from "./sim/world.js";
import { hash01 } from "./sim/rng.js";
import { marked, stopCars, impatient, streetTime, MONTH } from "./sim/signals.js";
import { activeTrainCrashes } from "./sim/crossings.js";
import { incidentStreet } from "./street-crossings.js";
import { createStreetSpace, overlaps } from "./street-space.js";
import { goodsPosition, goodsRouteOpen } from "./sim/goods.js";
import { patrolView } from "./sim/traffic-stops.js";
import { along, passingPose, tryPass } from "./overtaking.js";
import { appendRiskWake } from "./art/risky-driving.js";
import { isRiskTaker } from "./sim/risk.js";
import { collectionRound, truckBody } from "./collection.js";
import { bookVisitor, lotSpaces } from "./sim/parking.js";
import { holdsVisitorBay, parkedPose, parkingFlow, reserveVisitor, visitorLoads } from "./parking-motion.js";
import { motorTrips, motorGrid, RIGHT } from "./motor-trips.js";
import { boulevardMap, isMiddle, section, taperMap, taperProgress, followKerb } from "./boulevards.js";
import { utilityFlues } from "./art/utilities.js";
import { dumpFlues } from "./art/refuse.js";
import { streetMarker } from "./art/streetlights.js";
import { DECK_TOP } from "./art/roads.js";
import { HEADINGS, motorcar, carPaint, roadPatch } from "./art/motorcars.js";
import { RECIPES, A_STEP } from "./art/solid.js";
import { blank, defineSprite, toRows } from "./art/format.js";
import { Z_BUILDING } from "./iso/painter.js";
import { viewTile, viewVector } from "./iso/rotation.js";

const soot = Object.freeze({Z:"3","(":"2","*":"1"});
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1]; // east, south, west, north
const QUARTER = Math.PI / 2;
const RETURN = .34; // straight approach to the hairpin on a road stub
const reverse = d => (d + 2) % 4;
const junction = ways => !ways || ways.length !== 2 || ways[0] !== reverse(ways[1]);
const HONK_TIME = .86;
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
  if (road.flow) {
    const path = road.flow.samples, s = t*length;
    let lo = 0, hi = path.length-1;
    while (hi-lo > 1) {
      const mid = (lo+hi)>>1;
      if (path[mid].s < s) lo = mid;
      else hi = mid;
    }
    const a = path[lo], b = path[hi], u = (s-a.s)/(b.s-a.s);
    const angle = a.angle + u*(b.angle-a.angle);
    return { tx:a.tx+u*(b.tx-a.tx), ty:a.ty+u*(b.ty-a.ty),
      angle, cos:Math.cos(angle), sin:Math.sin(angle) };
  }
  let ahead, right, angle = incoming * QUARTER;
  if (!turn) {
    ahead = t - .5;
    right = RIGHT;
    if (road.inner) {
      // Smoothstep over two tiles, with the tangent of the same curve
      // for sprite heading, swept-body collision checks and reversing.
      const a = road.inner.from+t, b = road.inner.to+1-t;
      const u = Math.min(1, a/2, b/2);
      right -= 2 * RIGHT * u*u*(3-2*u);
      angle += Math.atan((a<b ? -1 : 1) * 6*RIGHT*u*(1-u));
    }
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

// Scheduled freight uses the same right-hand corners and U-turns as
// commuters. Its clock is owned by the city, including offscreen trips.
export function freightPose(world,path,s) {
  const w=world.w, k=Math.round(s), i=path[k];
  const dir=d=>d===w ? 1 : d===-1 ? 2 : d===-w ? 3 : 0;
  const a=k ? i-path[k-1] : path[k+1]-i;
  const b=k+1<path.length ? path[k+1]-i : a;
  const road=segment(i,dir(a),dir(b));
  const pose=position(road,s-k+.5,w);
  const t=taperMap(world).get(i);
  if (t) {
    const ew=!!(t.end&10), row=section(world,i,boulevardMap(world)[i]);
    const along=ew ? pose.tx-i%w : pose.ty-Math.floor(i/w);
    const first=ew ? Math.floor(row[0]/w) : row[0]%w;
    const size=t.toTwo ? 1 : 2;
    const start=first+(!t.drop ? 1 : t.drop&9 ? row.length-size : 0);
    const lateral=ew ? Math.floor(i/w) : i%w;
    const shift=Math.max(start,Math.min(start+size-1,lateral))-lateral;
    const p=taperProgress(t,t.end&6 ? along : -along);
    if (ew) pose.ty+=shift*p;
    else pose.tx+=shift*p;
  }
  const deck=j=>world.road[j]===ROAD.BRIDGE ? DECK_TOP : 0;
  pose.liftY=deck(i)+(deck(path[k+Math.sign(s-k)])-deck(i))*Math.max(0,2*Math.abs(s-k)-.5);
  return pose;
}

export function createStreetLife(world, crossing = () => false) {
  const { w, h, seedNum } = world;
  const step = [1, w, -1, -w];
  const exits = new Map(), bins = new Map(), cleared = new Map();
  const wide = new Uint8Array(w*h), clear = new Uint8Array(w*h);
  const through = i => clear[i];
  let cars = [], serial = 0, freight = 0, target = 0, fleet = 0;
  const space=createStreetSpace(world), freightQueue=new Map();
  let roadCrashes=[],queues=[],waiting=null;
  const departed = new Map(), garages = new Map();

  // A resident car belongs to a bay, even when no driver has a trip today.
  // Public lots and strips have no vehicles of their own. Rebuild this small
  // index on placement, undo, load or a new month, including while paused.
  function refreshGarages() {
    garages.clear();
    let singles=0;
    function car(space,taxi) {
      const {anchor,bay}=space;
      return {space,pose:parkedPose(space,w),home:-1,model:taxi?"taxi":"saloon",
        paint:taxi ? 2 : world.variant[anchor]+bay};
    }
    for (const [anchor,spaces] of requests.residentBays)
      garages.set(anchor,spaces.map(space=>car(space,space.side===1 ? ++singles%5===0 : (anchor+space.bay)%5===0)));
    for (const [home,space] of requests.homes) {
      garages.get(space.anchor)[space.bay].home=home;
    }
  }
  // A driver under observation is drawn once by the shared patrol clock.
  // Free their ambient slot so an invisible duplicate cannot block traffic.
  const detained=new Set(), wreckOrigins=new Set();
  const atScene=run=>run && (detained.has(run.driverId) || wreckOrigins.has(run.origin));
  const passing = new Set(), delivered = new Set();
  let refill = 0, elapsed = 0, requests, signalTime=0;
  let clocked=false, clearance;
  // The timetable closes all parallel gates. A wreck holds those same
  // approaches briefly after the last coach passes. Query only if a
  // motorist is approaching a real crossing on the simulation clock.
  function closed(i) {
    if (crossing(i)) return true;
    if (!clocked || world.rail[i]!==1) return false;
    if (!clearance) {
      clearance=new Set();
      activeTrainCrashes(world,(signalTime-streetTime(world))/MONTH,scene=>{
        for (const j of scene.group) clearance.add(j);
      });
    }
    return clearance.has(i);
  }

  // Short door and pickup manoeuvres keep their logical stop index,
  // even where the painted kerb has moved across a tile boundary.
  // Trace the actual bend once and use it for rendering and collisions.
  function curbTurn(road,curb) {
    const {t,ew,centre,along} = curb, samples = [];
    for (let k=0;k<=32;k++) {
      const p = position(road,k/32,w);
      const u = (ew ? p.tx : p.ty)-along;
      const amount = taperProgress(t,t.end&6 ? u : -u);
      const lateral = (ew ? p.ty : p.tx)-centre;
      const shift = (Math.max(-RIGHT,Math.min(RIGHT,lateral))-lateral)*amount;
      if (ew) p.ty += shift;
      else p.tx += shift;
      samples.push(p);
    }
    for (let k=0;k<samples.length;k++) {
      const p = samples[k], a = samples[k-1] || p, b = samples[k+1] || p;
      const lateralEnd = (a===p || b===p) && Math.abs(ew ? p.cos : p.sin)<.001;
      const angle = lateralEnd ? p.angle : Math.atan2(b.ty-a.ty,b.tx-a.tx);
      const diff = angle-a.angle;
      const delta = Math.atan2(Math.sin(diff),Math.cos(diff));
      p.angle = a.angle+delta;
      // On a compressed forecourt the vehicle may need more time to
      // steer than to cover the remaining distance to the address.
      p.s = k ? a.s+Math.max(Math.hypot(a.tx-p.tx,a.ty-p.ty),RIGHT*Math.abs(delta)) : 0;
    }
    // Preserve a stop window even on a very short transverse leg.
    const distance = samples.at(-1).s;
    if (distance<.5) for (const p of samples) p.s *= .5/distance;
    return {samples,length:samples.at(-1).s};
  }

  // Trucks and ordinary traffic share the turn geometry, right-hand
  // lane and collision checks. Each depot keeps its own vehicle.
  const direction = (i, j) => step.indexOf(j - i);
  function leg(round, index, incoming) {
    const { route } = round, i = route[index].i;
    const outgoing = direction(i, route[(index + 1) % route.length].i);
    const road = segment(i, incoming, outgoing);
    const { inner,flow,curb } = route[index];
    if (flow) {
      road.flow = flow;
      road.turn = 0;
      road.length = flow.length;
    } else if (inner && !road.turn) {
      road.inner = inner;
      if (inner.from < 2 || inner.to < 2) road.length = 1.04; // allow for lateral movement
    }
    if (curb) {
      // A replacement refuse round can approach the garage differently.
      if (curb.incoming!==incoming) {
        curb.incoming = incoming;
        curb.path = curbTurn(road,curb);
      }
      road.flow = curb.path;
      road.length = curb.path.length;
    }
    const space=route[index].home ? round.spot : route[index].visit ? round.parking : null;
    if (space) {
      // Keep the public lane endpoints, including any taper. Predictions
      // and motion use the same cached curve through the private drive.
      const path=route[index].driveway ??= parkingFlow(space,w,position(road,0,w),position(road,1,w));
      road.parking=space;
      road.turn=2;
      road.flow=path;
      road.length=path.length;
    }
    return road;
  }
  function dispatch(merging) {
    const depots = world.infrastructure?.refuse?.depots;
    if (!depots?.size) return;
    const out = new Set(cars.map(c => c.depot));
    for (const [a, depot] of depots) {
      if (!depot.connected || out.has(a) || !exits.has(depot.gate)) continue;
      const round = requests.collection(collectionRound(world, depot));
      if (!round || (merging.size && round.route.some(p => merging.has(p.i)))) continue;
      const incoming = direction(round.route.at(-1).i, depot.gate);
      const road = leg(round, 0, incoming), t = .4, pose = position(road, t, w);
      if (space.blocked(pose) || cars.some(c => overlaps(pose, c.pose))) continue;
      cars.push({ id: -1 - a, depot:a, road, t, pose, model:"tipper", speed:1.38,
        arrived:elapsed, trip:0, wait:0, drive:0, paint:1, round, index:0, hold:0, loaded:false });
    }
  }

  function spawn() {
    // Let drivers using an old road layout get back to their doors.
    // Their old return lane can now face into a passing lane. An old
    // passing lane can in turn become an oncoming centre lane.
    const returning = new Set(), merging = new Set();
    for (const car of cars) {
      const path = (car.round || car.run).route;
      for (let k=0;k<path.length;k++) {
        const {i, side, inner, flow} = path[k];
        if ((inner || flow) && side !== wide[i]) merging.add(i);
        if ((wide[i]&15) === 1 << direction(path[(k+1)%path.length].i,i)) returning.add(i);
      }
    }
    dispatch(merging);
    // One active vehicle per address. Never spend a collector's reserved
    // space on another motorist, even while its garage is blocked.
    const limit = target - fleet + cars.filter(c => c.round).length;
    const active = new Set(), busy = new Set();
    for (const { run } of cars) if (run) {
      active.add(run.origin);
      busy.add(run.stop);
    }
    const { queue, plan, reserved } = requests;
    const loads=visitorLoads(cars);
    // A busy doorstep can miss several openings. Give the longest-waiting
    // address first choice on the next pass, even across monthly refreshes.
    queue.sort((a, b) => (departed.get(a.i) ?? -1) - (departed.get(b.i) ?? -1)
      || Number(!!b.delivery) - Number(!!a.delivery));
    // On a busy network, callers rotate when they get back. On quieter
    // roads the same neighbours can keep driving, so allow a closer merge
    // after the initial dispatch. Both clearances exceed the longest truck.
    const gap = elapsed && queue.length <= target - fleet ? 1.7 : 2.4;
    for (const source of queue) {
      if (cars.length >= limit) break;
      if (active.has(source.i) || source.stranded) continue;
      const run = plan(source, busy, delivered.has(source.i), loads);
      if (!run) { source.stranded = true; continue; }
      if (atScene(run)) continue;
      if ((returning.size || merging.size) &&
          run.route.some(p => merging.has(p.i) || ((p.inner || p.flow?.inner) && returning.has(p.i)))) continue;
      if (run.parking && !reserveVisitor(run,cars,lotSpaces(run.parking),reserved.get(run.parking.anchor)||0)) continue;
      const incoming = direction(run.route.at(-1).i, run.gate);
      const road = leg(run, 0, incoming), t = road.flow?.parkAt ?? .73, pose = position(road, t, w);
      if (space.blocked(pose) || cars.some(c => run.spot ? overlaps(pose,c.pose) :
          Math.hypot(pose.tx-c.pose.tx,pose.ty-c.pose.ty)<gap && !resting(c))) continue;
      if (run.parking && !bookVisitor(loads,run.parking)) continue;
      const id = serial++;
      departed.set(source.i, id);
      if (run.drive) delivered.add(source.i);
      else delivered.delete(source.i);
      const vehicle=run.spot && garages.get(run.spot.anchor)[run.spot.bay];
      const model = run.drive ? "lorry" : run.freight ? (++freight % 3 ? "lorry" : "van") : vehicle.model;
      const speed = (run.freight ? 1.24 : 1.5) + .36 * roll(id, 53, seedNum);
      const paint = vehicle ? vehicle.paint : id + world.variant[run.origin];
      cars.push({ id, road, t, pose, model, speed, arrived: elapsed, trip: 0, wait: 0, drive: 0, paint,
        run, index:0, hold:0, loaded:run.freight && !run.collect });
      busy.add(run.stop);
    }
  }

  function refresh() {
    motorGrid(world,exits);
    const map = boulevardMap(world), tapers = taperMap(world);
    wide.fill(0); clear.fill(0);
    for (const i of exits.keys()) if (map[i] & 6 && !isMiddle(map[i])) {
      const row = section(world,i,map[i]);
      if (row.every(j => exits.has(j) && !world.wall[j] && world.road[j] === ROAD.ROAD))
        for (const j of row) wide[j] = map[j];
    }
    // Neither link inside a three-strip road is a junction. Check the
    // two kerbs once per refresh, keeping the movement loop allocation-free.
    for (const i of exits.keys()) if (wide[i] & 6 && !isMiddle(wide[i])) {
      const stride = wide[i] & 5 ? 1 : w;
      if (stride === 1 && (i%w === 0 || i%w === w-1)) continue;
      if (wide[i-stride] !== wide[i] || wide[i+stride] !== wide[i]) continue;
      const row = section(world,i,wide[i]);
      if (exits.get(i).length === 3 && exits.get(row.at(-1)).length === 3)
        for (const j of row) clear[j] = 1;
    }
    // Keep valid trips in flight through a monthly refresh or a distant edit.
    requests = motorTrips(world, exits, step, wide);
    refreshGarages();
    const depots = world.infrastructure?.refuse?.depots;
    bins.clear();
    if (depots) for (const depot of depots.values()) for (const i of depot.pickups) {
      const ways = exits.get(i);
      if (!ways || isMiddle(map[i]) || (!through(i) && junction(ways)) || world.wall[i] || world.rail[i] || world.road[i] === ROAD.BRIDGE) continue;
      // Keep away from the lamp at the pavement midpoint.
      const side = wide[i] ? (wide[i] & 9 ? .39 : -.39) : i % 2 ? .39 : -.39;
      const ew = wide[i] ? wide[i] & 5 : ways.includes(0);
      const [dx,dy] = followKerb(tapers.get(i), ew ? .23 : side, ew ? side : .23);
      bins.set(i, [i % w + dx, Math.floor(i / w) + dy]);
    }
    // Only the assigned lorry can use the one-way legs through the dock.
    const edge = (run, i, j) => run?.privateWay?.get(i) === j || exits.get(i)?.includes(direction(i, j));
    const legal = (r, run) => edge(run, r.i-step[r.incoming], r.i) && edge(run, r.i, r.i+step[r.outgoing]);
    let loads;
    cars = cars.filter(car => {
      const { road: r, round, depot } = car;
      car.path = car.pending = car.blocked = null;
      for (let at=car;at.last;at=at.last) {
        if (!legal(at.last.road, car.run) || at.last.round !== round) { at.last=null; break; }
        at.last.pending = null;
      }
      if (!legal(r, car.run)) return false;
      if (round) {
        const site = depots?.get(depot);
        if (!site?.connected || site.gate !== round.gate || site.tip !== round.tip) return false;
      } else if (!requests.current(car.run)) return false;
      // Building while paused can open visitor bays after a driver has
      // planned a kerb stop. Reconsider that stop only before departure.
      else if (!car.trip && resting(car) && !car.run.parking &&
          requests.visitorAvailable(car.run,loads ??= visitorLoads(cars)) &&
          requests.upgrade(car.run,loads)) return false;
      return (round || car.run).route.every(({ i }, k, path) => edge(car.run, i, path[(k+1)%path.length].i));
    });
    fleet = depots ? [...depots.values()].filter(d => d.connected && exits.has(d.gate)).length : 0;
    target = fleet + Math.min(48, Math.max(1, Math.floor((exits.size + 2) / 7)), requests.queue.length);
    if (cars.length < target) spawn();
  }

  const nextTile = r => r.i + step[r.outgoing];
  const toEdge = c => (1 - c.t) * c.road.length;
  // Prediction and actual movement must choose the same exit, including
  // when a truck is about to finish one round and set off on the next.
  function onward(car, r, round, index) {
    index = (index + 1) % (round || car.run).route.length;
    if (round && !index) {
      const depot = world.infrastructure.refuse.depots.get(car.depot);
      round = car.pending ??= requests.collection(collectionRound(world, depot, round.next)) || round;
    }
    return { road: leg(round || car.run, index, r.outgoing), round, index };
  }

  // Reserve the swept lane just ahead of each driver. A whole-tile lock
  // would make opposing cars on adjacent junctions wait for one another.
  // Reuse the samples until the car advances two samples or changes road.
  const STRIDE = .04;
  function inPath(car, pose, samples, pad) {
    const start = car.road.length * car.t;
    if (!car.path || car.pathStart + 2 * STRIDE <= start) {
      car.pathStart = start;
      car.path = [];
      let leg = car, run = start;
      for (let k = 0; k < 20; k++) {
        run += STRIDE;
        while (run >= leg.road.length) {
          run -= leg.road.length;
          leg = onward(car, leg.road, leg.round, leg.index);
        }
        car.path.push(passingPose(car.pass,position(leg.road, run / leg.road.length, w)));
      }
    }
    const skip = Math.floor((start - car.pathStart) / STRIDE);
    for (let j = skip; j < skip + samples; j++) if (overlaps(car.path[j], pose, pad)) return true;
    return false;
  }

  function resting(c) {
    return c.road.parking && c.t===c.road.flow.parkAt;
  }

  // Reserve the driveway before the turn. Leaving the waiting car at
  // the tile edge would put its nose in the departing car's swept path.
  const APPROACH=.64;
  function nextSpace(c,ahead=1) {
    const run=c.run;
    if (!run?.spot) return null;
    const next=run.route[(c.index+ahead)%run.route.length];
    return next.home ? run.spot : next.visit ? run.parking : null;
  }

  // A short road into a car park often starts with a bend off the main
  // street. Wait before the bend, keeping the intersection clear for
  // through traffic and for drivers coming out of the same driveway.
  function approach(c) {
    const direct=nextSpace(c);
    if (direct) return c.road.turn ? null : direct;
    const atBend=nextSpace(c,2);
    if (!atBend) return null;
    const d=direction(nextTile(c.road),atBend.gate);
    return (d-c.road.outgoing)&1 ? atBend : null;
  }

  // Protect each street entrance and the narrow manoeuvre at each bay.
  // Two gates into the same lot still lead to a single parking aisle.
  const privatePaths=new WeakMap();
  function sameAisle(a,b) {
    if (b?.side!==3) return false;
    if (a.gate===b.gate || a.anchor===b.anchor) return true;
    if (!a.court || !b.court || a.court.group.entrances.length<2) return false;
    // A different street can lead across the same narrow centre aisle.
    // Compare anchors, since a refresh can replace the route objects.
    let path=privatePaths.get(a.court);
    if (!path) {
      path=new Set();
      for (let p=a.court;p;p=p.parent) path.add(p.anchor);
      privatePaths.set(a.court,path);
    }
    for (let q=b.court;q;q=q.parent) if (path.has(q.anchor)) return true;
    return false;
  }
  function blocksDrive(space,b,leaving) {
    const other=b.road.parking;
    if (resting(b) || !sameAisle(space,other)) return false;
    const outgoing=b.t>b.road.flow.parkAt;
    // A driver already back on the street may be waiting in traffic.
    // Holding a second entrance at this point can block that very queue.
    if (space.gate!==other.gate) return !outgoing || toEdge(b)>1.45;
    if (!space.court || !other.court || space.anchor===other.anchor) return true;
    if (space.court.group.entrances.length>1) return true;
    // A driver turning in waits for departures to clear the gate and
    // leaves a car length behind the last arrival.
    if (!leaving) return outgoing || b.t*b.road.length<1.5;
    if (outgoing) return false;
    // Once the arrival has reached a different, equally deep or deeper
    // court, it cannot need any single-lane aisle on our way out.
    return other.court.depth<space.court.depth ||
      civicAnchorOf(world,Math.round(b.pose.tx)+w*Math.round(b.pose.ty))!==other.anchor;
  }
  function aisleBusy(car,space,leaving=false) {
    return cars.some(b=>b!==car && (blocksDrive(space,b,leaving) ||
      (b.road.turn && sameAisle(space,nextSpace(b))) ||
      (toEdge(b)<APPROACH && sameAisle(space,approach(b)))));
  }

  function obstruction(car, pose) {
    for (const b of cars) {
      if (car === b || Math.abs(b.pose.tx - pose.tx) > 2 || Math.abs(b.pose.ty - pose.ty) > 2) continue;
      // An impatient driver can close the courtesy gap when waved through.
      // The check on both cars' actual bodywork always comes first.
      if (overlaps(pose, b.pose)) return b;
      if (resting(b) || b.atGate) continue;
      if (car.run && !car.pass && (b.hold>0 || b.atLight || b.wait>.3)) {
        const pass=tryPass(world,car,b,cars,step,wide,priority);
        if (pass) {
          pass.started=elapsed;
          car.pass=pass;
          car.path=null;
          car.honked=car.accelerated=elapsed;
          b.passedBy=car;
        }
      }
      // The stopped driver yields until the rear bumper has cleared.
      // Their normal turn prediction mustn't reserve the passing lane.
      if (car.pass?.target===b.id) continue;
      if (car.force > 0 && (b.backing > 0 || b.yield > 0)) continue;
      if (inPath(car, b.pose, 6, .001)) return b;
      // Let cars already in the other lane finish clearing it.
      if (inPath(b, pose, 14, .006) && !inPath(b, car.pose, 14, .006)) return b;
    }
  }

  // Trace the bend back one edge, including any clipped corners. Never retreat
  // across a closed level crossing, or into a car that arrived behind us.
  function behind(car, distance) {
    let road = car.road, run = car.t * road.length - distance, at = car;
    while (run < 0) {
      at = at.last;
      if (!at || closed(at.road.i)) return;
      road = at.road;
      run += road.length;
    }
    const t = run / road.length, pose = passingPose(car.pass,position(road,t,w));
    if (!space.blocked(pose) && !cars.some(b => b !== car && overlaps(pose, b.pose))) return { road, t, pose };
  }

  // Only intervene in a cycle of stopped drivers. A normal line behind a
  // bin pickup or a train ends at an unblocked vehicle and waits its turn.
  function settle(car) {
    const chain = [];
    while (car?.blocked && car.wait > .34) {
      const from = chain.indexOf(car);
      if (from >= 0) return clearJunction(chain.slice(from));
      chain.push(car);
      car = car.blocked;
    }
  }

  function clearJunction(loop) {
    let best;
    for (const driver of loop) {
      const lead = loop.find(c => c.blocked === driver);
      let spare = 0, clear = false;
      for (let d = STRIDE; d <= .92; d += STRIDE) {
        const point = behind(driver, d);
        if (!point) break;
        spare = d;
        if (spare > .24 && !inPath(lead, point.pose, 18, .02)) { clear = true; break; }
      }
      // Prefer a clear exit, then the driver with room to reverse. A
      // collector has a fixed itinerary, so give it the benefit of a tie.
      // A steady stream of new arrivals shouldn't keep waving the same
      // motorist back. Keep their place in line across failed attempts.
      const age = Math.max(0, elapsed - lead.arrived - 4);
      const score = spare * (driver.round ? .7 : 1) + (clear ? 2 + age / 3 : 0);
      if (!best || score > best.score) best = { driver, lead, spare, clear, score };
    }
    const { driver, lead, spare, clear } = best;
    const queue = [driver];
    for (const b of queue) {
      // On a packed approach signal the following cars to make room too.
      if (!clear) for (const o of cars) {
        if (o.blocked === b && o !== lead && !queue.includes(o)) queue.push(o);
      }
      b.force = 0;
      b.backing = clear ? spare : .67;
      b.wait = 0;
      b.blocked = null;
      b.yield = .9;
    }
    lead.force = 1.1;
  }

  function backUp(car, seconds) {
    const d = Math.min(car.backing, seconds * .91);
    const point = behind(car, d);
    if (!point) {
      car.yield -= seconds;
      if (car.yield < .48) car.backing = 0;
      return;
    }
    while (point.road !== car.road) {
      Object.assign(car, car.last);
      car.trip--;
    }
    car.backing -= d;
    Object.assign(car, point);
    car.path = null;
  }

  let priority=[];
  // Witnessed violations follow the city clock. Don't let background
  // traffic invent a second red-light runner in sight of a free patrol.
  function watchedSignal(i) {
    return priority.some(b=>b.r?.kind==="police" && b.r.patrol && !b.stop &&
      !b.r.offDuty && patrolView(world,Math.round(b.tx)+Math.round(b.ty)*w,i));
  }
  // Give an approaching engine or squad car the intersection. A car
  // already crossing finishes the move, so the way stays open.
  function giveWay(car) {
    const a=car.pose;
    for (const b of priority) {
      if (b.wreck && !world.rail[car.road.i]) {
        const x=b.tx-a.tx,y=b.ty-a.ty, distance=x*a.cos+y*a.sin;
        if (distance>.1 && distance<1.15 && Math.abs(y*a.cos-x*a.sin)<.47) return true;
      }
      if (b.stop && (b.stop.phase==="ticket" || b.stop.phase==="pulling")) {
        const x=b.tx-a.tx,y=b.ty-a.ty, distance=x*a.cos+y*a.sin;
        if (distance>.45 && distance<1.16 && Math.abs(y*a.cos-x*a.sin)<.29 &&
            a.cos*b.cos+a.sin*b.sin>.8 && !car.road.turn && !world.rail[car.road.i]) return true;
      }
      if (!b.priority || Math.abs(a.cos*b.cos+a.sin*b.sin)>.55) continue;
      const dx=b.tx-a.tx, dy=b.ty-a.ty;
      const approach=dx*a.cos+dy*a.sin, closing=-dx*b.cos-dy*b.sin;
      if (approach>.56 && approach<1.25 && closing>-.48 && closing<2) return true;
    }
    return false;
  }

  // Before crossing, require a car-length of free road on the far side.
  // Leading drivers may finish a committed crossing but a queue must
  // form at the gate. Check the actual lane, including inner lanes.
  function exitBlocked(car) {
    const track=onward(car,car.road,car.round,car.index);
    const exit=onward(car,track.road,track.round,track.index);
    const a=position(track.road,.83,w), b=position(exit.road,.39,w);
    if(space.blocked(a)||space.blocked(b))return true;
    for (const other of cars) if (other!==car &&
        (overlaps(a,other.pose,.04) || overlaps(b,other.pose,.04))) return other;
  }

  function move(car, seconds) {
    car.blocked = null;
    if (car.backing > 0) { backUp(car, seconds); return true; }
    if (car.yield > 0) { car.yield -= seconds; return true; }
    if (car.hold > 0) {
      car.hold = Math.max(0, car.hold - seconds);
      if (car.unloading && car.hold < 1) car.loaded = false;
      if (car.run?.freight && car.hold < .6) car.loaded = car.index ? car.run.collect : !car.run.collect;
      // Rotate scarce slots at the address after a complete round trip.
      // No waiting driver, even in a long jam, ever times out.
      if (!car.hold && car.run && !car.index && car.trip)
        car.parked = !car.run.freight || !!car.run.parking || requests.queue.length > target - fleet ||
          requests.upgrade(car.run,visitorLoads(cars));
      if (!car.hold) car.unloading = false;
      return true;
    }
    // Wait in the bay while an incoming driver still needs this aisle.
    if (resting(car) && car.road.parking.side===3 &&
        aisleBusy(car,car.road.parking,true)) return true;
    if (car.passedBy) {
      const other=car.passedBy;
      if (other.pass?.target===car.id && elapsed-other.pass.started<3 &&
          along(other.pass,other.pose)-along(other.pass,car.pose)<.85 && cars.includes(other)) {
        car.drive=0;
        return true;
      }
      car.passedBy=null;
    }
    // Do not stop the driver already waved through to break a jam.
    if (priority.length && !(car.force>0) && giveWay(car)) { car.drive=0; return true; }
    let r = car.road;
    const next = nextTile(r);
    car.drive = Math.min(1, car.drive + seconds * 2.7);
    const cruise = !r.turn && through(r.i) && wide[next] === wide[r.i];
    // Reserve enough speed for the lateral part of a lane change.
    const speed = (car.pass ? 1.62 : cruise ? Math.min(2, car.speed * 1.14) : car.speed) * car.drive * [1, .56, .5, .8][r.turn];
    let t = car.t + seconds * speed / r.length;
    const queue=waiting?.get(car.run?.origin);
    if(queue && queue[0]===r.i && queue[1]===next && (1-t)*r.length<.46 && toEdge(car)>.05) {
      car.drive=0;
      return true;
    }
    car.atGate=false;
    if (toEdge(car)>=APPROACH && (1-t)*r.length<APPROACH) {
      const entry=approach(car);
      if (entry?.side===3 && aisleBusy(car,entry)) {
        car.atGate=true;
        car.drive=0;
        return true;
      }
    }
    // A train rings the crossing in advance. Traffic already committed
    // can finish clearing the rails. Nobody waits on the track.
    if (toEdge(car)>.06 && (1-t)*r.length<=.5 && !world.rail[r.i]) {
      if (closed(next)) return false;
      if (world.rail[next]===1) {
        const blocked=exitBlocked(car);
        if(blocked===true){car.drive=0;return true;}
        if(blocked){car.blocked=blocked;return false;}
      }
    }
    // Stop at the line, never in the middle of the intersection or on
    // a railway. A legal wait is not gridlock and must not start a horn
    // or a reversing manoeuvre. Impatient motorists may run the signal.
    // The pedestrian phase is demand activated. In an uninhabited
    // district the signal stays open to the service fleet.
    if (world.byId.size && stopCars(signalTime) && toEdge(car)>.32 &&
        (1-t)*r.length<=.39 && !world.rail[r.i] &&
        marked(world,next) && !marked(world,r.i)) {
      if (car.pass?.red===next || car.force>0 || (impatient(world,next,car.run) && !watchedSignal(next))) {
        if (!(car.rush>0)) {
          car.honked=elapsed;
          if (isRiskTaker(world,car.run?.driverId)) car.accelerated=elapsed;
        }
        car.rush=1.2;
      } else {
        car.atLight=true;
        car.drive=0;
        return true;
      }
    }
    car.atLight=false;
    let round = car.round, index = car.index, stop;
    // Crossing the same curb a second time after reversing is not a new stop.
    const curb = r.parking ? r.flow.parkAt : round || car.run?.drive && index ? .5 : .24;
    if ((car.served ?? -1) < car.trip && car.t < curb && t >= curb) {
      const here = (round || car.run).route[index];
      if (here.pickup || here.unload || here.visit || here.home) {
        stop = here;
        t = curb;
      }
    }
    // A two-strip merge may clip a corner in less than a frame. Consume
    // the full distance along the curve and retain that sliver for reversing.
    let history = car.last, advanced = 0;
    while (t >= 1) {
      const remaining = (t - 1) * r.length, before = {road:r, round, index,
        last:r.length < .08 ? history : null};
      ({ road: r, index, round } = onward(car, r, round, index));
      before.pending = car.pending;
      history = before;
      advanced++;
      t = remaining / r.length;
    }
    // Two turning circles cannot share the same kerb. Hold the second
    // arrival before its turn so the first one can clear the street.
    // Off-street parking already checks the swept path. Locking the kerb
    // for an entire parked visit could trap a queue behind a full strip.
    if (advanced && car.run?.spot && !car.run.parking && car.run.route[index].visit) {
      const ahead=cars.find(b=>b!==car && b.road.i===r.i && !b.road.parking && b.run?.route[b.index].visit);
      if (ahead) { car.blocked=ahead; return false; }
    }
    // A short bend or taper may skip the approach line.
    if (advanced && r.parking?.side===3 && cars.some(b=>b!==car &&
        blocksDrive(r.parking,b,false))) {
      car.drive=0;
      return true;
    }
    const pose = passingPose(car.pass,position(r,t,w));
    // The actual person crossing the lane has priority, including
    // during a pass or an attempt to reverse out of a gridlock.
    if (space.blocked(pose,car.pose)) { car.drive=0; return true; }
    car.blocked = obstruction(car, pose);
    if (car.blocked) return false;
    if (r !== car.road) {
      car.last = history;
      car.path = null;
      car.trip += advanced;
      if (car.trip > (car.furthest || 0)) {
        car.arrived = elapsed;
        car.furthest = car.trip;
      }
      Object.assign(car, { round, index, pending: index ? car.pending : null });
    }
    if (car.pass && along(car.pass,pose)>=car.pass.end) {
      car.pass=null;
      car.path=null;
    }
    if (car.force > 0) car.force -= speed * seconds;
    if (stop) {
      car.served = car.trip;
      if (stop.pickup) {
        car.loaded = true;
        cleared.set(stop.i, elapsed + 16);
      }
      car.unloading = !!stop.unload && car.loaded;
      car.hold = r.parking ? (stop.home ? 2 : 6)+4*roll(car.id,car.trip,seedNum)
        : car.unloading ? 1.68 : car.run?.freight ? 1.32 : .74;
      car.drive = 0;
    }
    car.road = r;
    car.pose = pose;
    car.t = t;
    return true;
  }

  let frameStart = 0;
  function soundHorn(car) {
    // Some drivers go straight for the horn. Others give a turning driver
    // time to clear. Suppress a chorus (and every car waiting for a train).
    if (world.wall[car.road.i] || elapsed - (car.honked ?? -10) < 6) return;
    const patience=isRiskTaker(world,car.run?.driverId) ? .20 : .99;
    if (car.wait < .33 + patience * roll(car.id, 58, seedNum)) return;
    let ahead = car;
    for (let k = 0; k < cars.length && ahead; k++, ahead = ahead.blocked) {
      if (ahead.atLight || closed(nextTile(ahead.road))) return;
    }
    if (cars.some(b => elapsed - b.honked < 1.8 &&
        Math.hypot(car.pose.tx - b.pose.tx, car.pose.ty - b.pose.ty) < 5)) return;
    car.honked = elapsed;
  }

  function signals(draw, turns = 0) {
    for (const car of cars) {
      if (car.honked == null || world.wall[car.road.i]) continue;
      const age = elapsed - car.honked;
      if (age >= HONK_TIME) continue;
      // The burst follows the exact bonnet direction, including mid-bend.
      const p = car.pose;
      const [tx, ty] = viewTile(world, p.tx, p.ty, turns);
      const [cos, sin] = viewVector(p.cos, p.sin, turns);
      draw({ tx, ty, angle: p.angle + (turns & 3) * QUARTER, cos, sin },
        lift(car), age / HONK_TIME, car.honked > frameStart);
    }
  }

  function update(dt,responders=[],at,people=[]) {
    const fraction=(at-streetTime(world))/MONTH;
    clocked=Number.isFinite(at);
    const scenes=clocked ? incidentStreet(world,fraction) : {bodies:[],victims:new Set(),roads:[]};
    roadCrashes=scenes.roads;
    const previous=queues;
    queues=scenes.queues||[];
    waiting=scenes.waiting;
    detained.clear();
    wreckOrigins.clear();
    for(const {car} of scenes.bodies)wreckOrigins.add(car.origin);
    for (const b of responders) {
      if (b.offender) {
        if (b.stop.driverId) detained.add(b.stop.driverId);
        wreckOrigins.add(b.stop.origin);
      }
      if (b.other) {
        // An anonymous lorry still owns its depot slot. Never suppress
        // unrelated trips just because they have no assigned driver.
        wreckOrigins.add(b.other.origin);
        const id=b.other.driverId || b.other.id;
        if (id) detained.add(id);
      }
    }
    if ((detained.size || wreckOrigins.size) && cars.some(c=>atScene(c.run)))
      cars=cars.filter(c=>!atScene(c.run));
    // Restore the final queued pose to the continuous street clock once
    // the tow has left. A new plan is needed if the city changed mid-tow.
    for (const p of previous) {
      const {origin,model}=p.car;
      if(wreckOrigins.has(origin) || cars.some(c=>c.run?.origin===origin)) continue;
      const source=requests.queue.find(s=>s.i===origin);
      if(!source) continue;
      const run=requests.plan(source,new Set(),false,visitorLoads(cars));
      if(!run || atScene(run) || (run.parking &&
          !reserveVisitor(run,cars,lotSpaces(run.parking),requests.reserved.get(run.parking.anchor)||0))) continue;
      const tile=Math.round(p.tx)+Math.round(p.ty)*w;
      const heading=(Math.round(p.angle/QUARTER)+4)%4;
      const index=run.route.findIndex(({i},k,r)=>i===tile &&
        i-r[(k+r.length-1)%r.length].i===step[heading] && r[(k+1)%r.length].i-i===step[heading]);
      if(index<0) continue;
      const road=leg(run,index,heading);
      if(road.flow || road.inner || cars.some(c=>overlaps(c.pose,p,.01))) continue;
      const t=.5+(p.tx-tile%w)*p.cos+(p.ty-Math.floor(tile/w))*p.sin;
      const id=serial++, speed=(run.freight?1.24:1.50)+.36*roll(id,53,seedNum);
      departed.set(origin,id);
      cars.push({id,road,t,pose:p,model,speed,arrived:elapsed,trip:index,wait:0,drive:.7,
        paint:origin,run,index,hold:0,loaded:false});
    }
    // Police and collision actors are assigned by the city. Other
    // traffic approaches their occupied lane on the presentation clock.
    for(const p of responders)if(p.stop)scenes.bodies.push(p);
    space.start(people,scenes,dt,cars);
    priority=[];
    for(const p of responders){
      if(p.stop || !p.r){priority.push(p);continue;}
      const {kind,station,target}=p.r;
      const pose=space.service(kind+":"+station+":"+target,p,cars,dt);
      // A delayed fire engine opens its hose only once at the call.
      if(pose)priority.push({...p,...pose,
        spraying:p.spraying && Math.hypot(pose.tx-p.tx,pose.ty-p.ty)<.25});
    }
    freightQueue.clear();
    if(clocked && world.goods?.runs?.length) {
      const ordinal=new Map();
      for(const r of world.goods.runs) {
        if(r.kind==="walk")continue;
        const s=goodsPosition(r,fraction);
        if(s<0||s>=r.path.length-1||!goodsRouteOpen(world,r))continue;
        const id=r.hub+":"+r.path[0]+":"+r.path.at(-1);
        const n=ordinal.get(id)||0;
        ordinal.set(id,n+1);
        const target=freightPose(world,r.path,s);
        const incident=scenes.timed.some(p=>p.car.origin===r.hub && Math.hypot(p.tx-target.tx,p.ty-target.ty)<1.5);
        const pose=space.service(id+":"+n,target,cars,dt,incident);
        if(pose)freightQueue.set(r,{...target,...pose});
      }
    }
    space.finish();
    clearance=null;
    frameStart = elapsed;
    if (!(dt > 0)) return priority;
    // Small steps keep the collision guard valid at high speed / low fps.
    const steps = Math.ceil(dt * 40), seconds = dt / steps;
    for (let n = 0; n < steps; n++) {
      elapsed += seconds;
      signalTime=at==null ? elapsed : at-(steps-n-1)*seconds;
      for (const car of cars) {
        if (car.rush>0) car.rush-=seconds;
        car.wait = move(car, seconds) ? 0 : car.wait + seconds;
        if (car.wait) car.drive = 0;
        if (car.blocked && car.wait > .33) {
          soundHorn(car);
          if (car.wait > .61) settle(car);
        }
      }
      if (cars.some(c => c.parked)) cars = cars.filter(c => !c.parked);
    }
    for (const [i, until] of cleared) if (until <= elapsed) cleared.delete(i);
    refill -= dt;
    if (cars.length < target && refill <= 0) { spawn(); refill = 2; }
    return priority;
  }

  const deck = i => world.road[i] === ROAD.BRIDGE ? DECK_TOP : 0;
  function lift({ road: r, t }) {
    const h = deck(r.i);
    if (t < .25) return h + (.5 - 2 * t) * (deck(r.i - step[r.incoming]) - h);
    if (t > .75) return h + (2 * t - 1.5) * (deck(nextTile(r)) - h);
    return h;
  }
  function append(items, range, scale, night, shadows, trucksOnly = false, turns = 0) {
    passing.clear();
    // Cull, route and lift in world space. Only the painted items change
    // with the camera, including the bins on their original pavement.
    for (const [i, [x, y]] of bins) {
      if (!cleared.has(i) && x >= range.x0 && x <= range.x1 && y >= range.y0 && y <= range.y1)
        items.push(streetMarker("bin", ...viewTile(world, x, y, turns), scale));
    }
    const offset = (turns & 3) * HEADINGS / 4;
    if(!trucksOnly) for(const p of queues) {
      if(p.tx<range.x0-1 || p.tx>range.x1+1 || p.ty<range.y0-1 || p.ty>range.y1+1)continue;
      const [tx,ty]=viewTile(world,p.tx,p.ty,turns);
      const dir=(Math.round(p.angle*HEADINGS/(2*Math.PI))+HEADINGS+offset)%HEADINGS;
      const base={tx,ty,kind:"walker",ambientScale:scale,liftY:0};
      if(shadows) items.push({...base,sprite:roadPatch(dir,scale),alpha:.45*p.alpha});
      items.push({...base,sprite:motorcar(p.car.model,dir,scale),alpha:p.alpha,tint:carPaint(p.car.origin,night)});
    }
    // Parked cars with no active route live on the same lot as those
    // turning in and out. Give each car the lot's depth key so it stays
    // visible over the paving in all four views.
    function onLot(item,space) {
      const {anchor,width=space.side,height=space.side}=space;
      item.keyAt=viewTile(world,anchor%w,Math.floor(anchor/w),turns,width,height);
      item.footprint=turns&1 ? [height,width] : [width,height];
      item.z=Z_BUILDING+1+(item.tx+item.ty-item.keyAt[0]-item.keyAt[1])*.08;
    }
    if (!trucksOnly && garages.size) {
      // A visitor can use an unassigned bay. Leave it clear throughout
      // arrival, the stay and the reverse manoeuvre out of the driveway.
      const out=new Set();
      for (const car of cars) {
        const s=car.run?.spot, p=car.run?.parking;
        if (s) out.add(garages.get(s.anchor)?.[s.bay]);
        if (p && (holdsVisitorBay(car) || car.road.parking===p)) out.add(garages.get(p.anchor)?.[p.bay]);
      }
      for (const [anchor,bays] of garages) {
        const x=anchor%w,y=Math.floor(anchor/w);
        if (x+3<=range.x0 || y+3<=range.y0 || x>range.x1 || y>range.y1) continue;
        for (const vehicle of bays) {
          if (out.has(vehicle) || wreckOrigins.has(vehicle.home)) continue;
          const {space,pose,model,paint}=vehicle;
          const [tx,ty]=viewTile(world,pose.tx,pose.ty,turns);
          const heading=(Math.round(pose.angle*HEADINGS/(Math.PI*2))+HEADINGS+offset)%HEADINGS;
          const sprite=motorcar(model,heading,scale);
          const item={tx,ty,sprite,kind:"walker",ambientScale:scale,liftY:.4,
            tint:carPaint(paint,night)};
          onLot(item,space);
          if (shadows) items.push({...item,sprite:roadPatch(heading,scale),alpha:.45,tint:null});
          items.push(item);
        }
      }
    }
    for (const car of cars) {
      if (trucksOnly && !car.round) continue;
      let { tx:x, ty:y, angle } = car.pose;
      if (!car.pass && (car.rush>0 || car.force>0) && !car.road.turn) {
        const shove=.09*Math.sin((car.rush>0 ? car.rush : car.force)*5);
        x-=car.pose.sin*shove;
        y+=car.pose.cos*shove;
        angle+=shove;
      }
      // Ease towards the kerb while the emergency vehicle passes
      // between queues. Keep all actual stop and lane indices intact.
      if (!car.road.turn && !car.road.flow && !car.road.inner) for (const b of priority) {
        const dx=b.tx-x,dy=b.ty-y;
        if (b.r.kind==="cart" || b.r.phase==="scene" || Math.abs(dx)>1.6 || Math.abs(dy)>1.6) continue;
        const {sin,cos}=car.pose;
        if (Math.abs(cos*b.cos+sin*b.sin)<.84 || Math.abs(dx*sin-dy*cos)>.4) continue;
        const d=.095*Math.min(1,Math.max(0,(1.6-Math.hypot(dx,dy))*1.5));
        x-=sin*d; y+=cos*d;
        break;
      }
      if (x < range.x0 - 1 || x > range.x1 + 1 || y < range.y0 - 1 || y > range.y1 + 1) continue;
      const [tx, ty] = viewTile(world, x, y, turns);
      const heading = (Math.round(angle * HEADINGS / (Math.PI * 2)) + HEADINGS + offset) % HEADINGS;
      const model = car.round ? truckBody(car) : car.model === "lorry" && car.loaded ? "lorry-full" : car.model;
      const sprite = motorcar(model, heading, scale);
      const liftY = lift(car);
      const item = { tx, ty, sprite, kind: "walker", ambientScale: scale, liftY, tint: carPaint(car.paint, night) };
      let space=car.road.parking;
      if (space?.court) {
        // Sort a moving car over the paving it is actually crossing.
        const anchor=civicAnchorOf(world,Math.round(x)+w*Math.round(y));
        if (world.civic[anchor]===CIVIC.PARKING || world.civic[anchor]===CIVIC.PUBLIC_PARKING)
          space={anchor,side:3};
      }
      if (space) {
        const {anchor,width=space.side,height=space.side}=space;
        if (x>=anchor%w-.65 && x<=anchor%w+width-.35 &&
            y>=Math.floor(anchor/w)-.65 && y<=Math.floor(anchor/w)+height-.35) {
          onLot(item,space);
          item.liftY=.4;
        }
      }
      const drive = car.run?.drive;
      if (drive) {
        const { entry, exit, lane } = drive, i = car.road.i;
        const entering = i === entry && nextTile(car.road) === lane[0] && car.t > .5;
        const leaving = i === exit && i-step[car.road.incoming] === lane.at(-1) && car.t < .5;
        if (entering || leaving || lane.includes(i)) {
          const site = car.run.destination, width = world.civicSize[site], height = civicHeight(world,site,width);
          const near = ((turns + (width === YARD_LENGTH ? 1 : 0)) & 3) >= 2;
          item.keyAt = viewTile(world,site%w,Math.floor(site/w),turns,width,height);
          item.footprint = turns&1 ? [height,width] : [width,height];
          item.z = Z_BUILDING + (near ? 4 : 1) + (tx+ty-item.keyAt[0]-item.keyAt[1])*.08;
          passing.add(site);
        }
      }
      if (shadows) items.push({ ...item, sprite: roadPatch(heading, scale), alpha: .45, tint: null });
      if (night && !car.road.turn && !world.wall[car.road.i]) {
        const next = nextTile(car.road), prev = car.road.i - step[car.road.incoming];
        const approach = !through(next) && junction(exits.get(next));
        const leaving = !through(prev) && junction(exits.get(prev));
        const glow = Math.min(1, approach ? (1 - car.t) * 3 : 1, leaving ? car.t * 3 : 1);
        items.push({ ...item, sprite: roadPatch(heading, scale, true), alpha: .26 * glow, tint: null });
      }
      if (car.accelerated!=null && elapsed-car.accelerated<.7 && car.drive>0)
        appendRiskWake(items,item,heading,elapsed-car.accelerated,night);
      items.push(item);
    }
  }
  function steam(items, standing, i, tx, ty, scale, turns = 0) {
    if (standing.tags.includes("utility")) {
      const site=world.utilities?.sites.get(i);
      if (site?.active) for (const [a,b,h] of utilityFlues(site.kind)) {
        // Each cooling tower has a broad mouth with several overlapping
        // streams. A furnace emits a single, darker column from its flue.
        const cooling=site.kind==="nuclear";
        for (let tap=cooling ? -1 : 0;tap<=(cooling ? 1 : 0);tap++) {
          const stack={x:(a+tap*4)/A_STEP-.5,y:b/A_STEP-.5,h,size:cooling ? 3.7 : 1.75};
          plume(items,standing,tx,ty,scale,roll(i,a+tap,seedNum),stack,turns,cooling ? null : soot);
        }
      }
      return;
    }
    if (standing.tags.includes("sanitation")) {
      if (standing.footprint[0] === 9 && world.infrastructure?.refuse?.dumps.get(i)?.residents) {
        for (const [a, b, h] of dumpFlues(world.variant[i])) {
          plume(items, standing, tx, ty, scale, roll(i, h, seedNum), { x:a/A_STEP-.5, y:b/A_STEP-.5, h }, turns);
        }
      }
      return;
    }
    if (!world.staff[i] || world.burning[i] || world.flooded[i]) return;
    const phase = roll(i, seedNum, 146);
    if (phase > .45) return;
    const stack = chimney(standing);
    if (!stack) return;
    plume(items, standing, tx, ty, scale, phase, stack, turns);
  }
  function plume(items, standing, tx, ty, scale, phase, stack, turns, tint=null) {
    // The building sorts by the corner of its rotated lot. Each curl
    // follows its own flue and the breeze as a point in the same world.
    const keyAt = viewTile(world, tx, ty, turns, standing.footprint[0]);
    const size=stack.size || 1, curls=size>1 ? 6 : 4;
    for (let p = 0; p < curls; p++) {
      const age = (elapsed * (.31 + phase * .17) + phase * 2 + p / curls) % 1;
      const drift = (age * age * 14 + 1.4 * age * Math.sin(phase * 30 + elapsed * 1.8 + age * 3)) / 64;
      const fade = Math.min(1, age * 12) * (1 - age);
      const [x, y] = viewTile(world, tx + stack.x + drift, ty + stack.y - drift, turns);
      items.push({ sprite: vapour(Math.floor(age * 7), scale, size), ambientScale: scale,
        tx: x, ty: y, liftY: stack.h + age * 22 * Math.sqrt(size),
        alpha: (tint ? .68 : size>1 ? .31 : .43) * fade, tint, keyAt, footprint: standing.footprint, z: Z_BUILDING + .5 });
    }
  }
  function parkingAt(anchor) {
    const bays=garages.get(anchor);
    const homes=bays?.filter(b=>b.home>=0).map(b=>b.home) || [];
    let away=0,visitors=0,arriving=0,busy=0;
    for (const car of cars) {
      const run=car.run;
      if (!run?.spot) continue;
      if (run.spot.anchor===anchor && !(car.index===0 && resting(car))) away++;
      const p=run.parking;
      if (p?.anchor!==anchor) continue;
      const held=holdsVisitorBay(car);
      // One visitor can be reversing out while another is on the way
      // to the same bay. Count that bay once, just as the renderer does.
      if (held || car.road.parking===p) busy|=1<<p.bay;
      if (held) {
        if (car.index===p.index && resting(car)) visitors++;
        else arriving++;
      }
    }
    const reserved=homes.length;
    let waiting=0;
    if (bays) for (const b of bays) if (b.home<0 && !(busy & (1<<b.space.bay))) waiting++;
    let highDensity=0;
    for (const i of homes) if (world.maxTier[i]===3) highDensity++;
    return {parked:reserved-away+visitors+waiting,arriving,home:homes[0] ?? -1,homes,reserved,highDensity,away,visitors,waiting};
  }
  function tripsAt(i) {
    const trips = [];
    // Inspect the full width as one street. A driver using several
    // lanes during a round trip still appears just once.
    const side=world.road[i] && boulevardMap(world)[i];
    const row=section(world,i,side);
    for (const { run } of cars) {
      if (run && (run.origin === i || run.spot?.anchor===i || run.parking?.anchor===i || (run.drive && run.destination === i) ||
        ((world.road[i] || run.drive) && run.route.some(p => row.includes(p.i))))) trips.push(run);
    }
    return trips;
  }
  refresh();
  return { refresh, update, append, signals, steam, tripsAt, parkingAt, onFoot:space.onFoot, freightQueue, roadCrashes:()=>roadCrashes, parkingSpotFor:i=>requests.homes.get(i)?.anchor ?? -1, passing: site => passing.has(site), list: () => cars };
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
function vapour(age, scale, width=1) {
  const key = width===1 ? age * 8 + scale : `${age}-${scale}-${width}`;
  if (curls.has(key)) return curls.get(key);
  const size = (1.7 + age * .56) * scale * width, r = Math.ceil(size * 1.6);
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
