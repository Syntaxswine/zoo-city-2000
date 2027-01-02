// walkers.js — the animals on the map. DOM-FREE, its own randomness, READ-ONLY
// on the sim. SPEC §14.
//
// THE BOUNDARY LAW. This module reads `world` and never writes it: no
// `world.rng`, no scratch buffers on the world object, no field touched.
// Every random draw is `hash01(tick, citizenId, salt)` — a pure hash, so the
// walker layer can be on or off and the state hash is identical (check.mjs
// Part D runs exactly that). BFS scratch lives here, sized to the map.
//
// Walkers are cosmetic readers of real state: each carries a real citizen id
// (click → the card), and is released at the next tile centre when its
// citizen dies, moves, or changes job (`notify()` after every tick and every
// player op). Nothing pops.
//
//   createWalkers(world) → { update(dtSeconds, viewportTiles), list(), notify(), setWorld(world) }
//
// Kinds: commuter (home → job → home), stroller (home → shop → home),
// park (walk in, linger, return home), arrival (edge road → home),
// departure (home → edge road), camper (stands by the edge road with a
// tent), scout (random-walks the roads for a month), meeting (two friends
// walk to the road between their homes and stand together ~4 s), predation
// (the month's killer walks to the neighbour's door, a sack falls over the
// neighbour and is tied, and the killer walks home with it over a shoulder —
// cued by `world.predations`, which justice.kill publishes before the victim
// is scrubbed; the figure in the sack is a record, not a citizen).

import { crossingChoice, marked } from "./sim/signals.js";
import { createCrossingQueues } from "./crossing-queues.js";
import { crossable } from "./sim/reach.js";
import { ROAD, TERRAIN, inBounds, anchorOf, absent, isWalkway, civicSideOf } from "./sim/world.js";
import { JOB_STAND, HOME_STAND, STROLL_STAND, walkSpeed, strollPath, walkClock, walkingPlan, timeWalking, benchBreaks } from "./sim/walks.js";
import { ageYears } from "./sim/census.js";
import { createPlazaReaders } from "./plaza-readers.js";
import { skirtFurniture } from "./plaza-layout.js";
import { SPECIES_BY_ID } from "./sim/species.js";
import { hallAnchor } from "./sim/meat.js";
import { hash01 } from "./sim/rng.js";
import { walkDoorsOf, edgeRoads } from "./sim/fields.js";
import { groundStationCenter } from "./sim/ground-station.js";
import { KNOBS } from "./sim/rules.js";
import { activeVisit, parkRoster } from "./sim/parks.js";
import { placeVisitor } from "./park-walkers.js";
import { boulevardMap, taperMap, taperProgress, kerbTravel, followKerb } from "./boulevards.js";
import { art } from "./art/index.js";
import { marketPenSlots } from "./art/market.js";
import { BUBBLES_MAX, NEED_REACH, needOf, needsContext } from "./sim/needs.js";

export const MAX_WALKERS = 150;
const SPAWN_PER_UPDATE = 3;
const MEET_STAND = 4; // seconds
const BAG_STAND = 2.4; // seconds at the neighbour's door: the sack falls, then it is tied
export const BAG_FALL = 0.45; // the fraction of that stand the sack is in the air (the renderer reads it)
const PREY_STEP = 0.32; // tiles past the door the neighbour stands, along the killer's last step
const CARRY_SPEED = 0.8; // a full sack is heavy
const ADULT = KNOBS.ADULT_AGE;
// hash01 ends with a signed xor. Normalize only the visual draw so both
// halves of the pool are reachable and the simulation stream stays intact.
const walkerRoll = (a,b,salt) => (hash01(a,b,salt) + 1) % 1;

const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W — the same fixed order as fields.doorSearch

export function createWalkers(initialWorld) {
  let world = initialWorld;
  let active = [];
  const arrangeQueues = createCrossingQueues();
  const arrangeReaders = createPlazaReaders();
  let penned = []; // fixed occupants have their own limit, independent of street traffic
  const activeIds = new Set(); // citizen ids with a walker (kinds bound to a citizen)
  let cursor = 0; // round-robin over world.citizens
  let lastTick = -1;
  let nextFake = -1; // ids for departure walkers (negative: never a citizen)
  let pending = []; // predations not yet on the map (the killer's other walker is released first); each carries `until`, a tick
  let needCursor = null; // [tx, ty] only while Inspect is active
  let pinnedNeed = null; // a pinned citizen's walker is kept in the eight
  let attended = null;
  let needSig = "";

  // ---- BFS scratch, local to this module -----------------------------------
  let n = world.w * world.h;
  let dist = new Int32Array(n);
  let prev = new Int32Array(n);
  let queue = new Int32Array(n);
  let seen = new Uint8Array(n);
  function resize() {
    if (world.w * world.h === n && dist.length === n) return;
    n = world.w * world.h;
    dist = new Int32Array(n);
    prev = new Int32Array(n);
    queue = new Int32Array(n);
    seen = new Uint8Array(n);
  }

  /** Shortest walking route from street or path tile `from` to the first road tile satisfying `goal(j)`; inclusive array or null. */
  function roadSearch(from, goal, max = 400) {
    if (from < 0 || !isWalkway(world,from)) return null;
    resize();
    dist.fill(-1);
    let head = 0;
    let tail = 0;
    dist[from] = 0;
    prev[from] = -1;
    queue[tail++] = from;
    if (goal(from)) return [from];
    const { w } = world;
    while (head < tail) {
      const i = queue[head++];
      const d = dist[i];
      if (d >= max) continue;
      const tx = i % w;
      const ty = (i / w) | 0;
      for (const [dx, dy] of N4) {
        const nx = tx + dx;
        const ny = ty + dy;
        if (!inBounds(world, nx, ny)) continue;
        const j = ny * w + nx;
        if (dist[j] !== -1 || !isWalkway(world,j) || !crossable(world,i,j)) continue;
        dist[j] = d + 1;
        prev[j] = i;
        if (goal(j)) {
          const out = new Array(d + 2);
          let k = j;
          for (let s = d + 1; s >= 0; s--) { out[s] = k; k = prev[k]; }
          return out;
        }
        queue[tail++] = j;
      }
    }
    return null;
  }
  const roadPath = (from, to) => roadSearch(from, (j) => j === to);

  /**
   * A door of the lot at i, or -1. The RULE is fields.doorsOf - one
   * implementation for the sim and the street, so a walker never sets off
   * from a side the commute does not use. It has to be doorsOf and not the
   * raw doorSearch: a PLATFORM is asked a different question (`passable`, not
   * the bare-wall default), and calling the search directly meant the street
   * would have used the wrong rule the moment a walker was given one. Only
   * the scratch is ours - the boundary law above forbids this layer a buffer
   * on the world, and doorsOf takes the seen array from its caller for
   * exactly that reason. A commuter needs none of this; its walk starts at
   * its stored path's first tile, which IS the door the search chose.
   */
  function door(i) {
    if (i < 0) return -1;
    resize();
    const doors = walkDoorsOf(world, i, seen);
    return doors.length ? doors[0] : -1;
  }

  /** The edge road nearest the city centroid (the world's door), or -1. */
  function edgeDoor() {
    const edges = edgeRoads(world);
    if (!edges.length) return -1;
    const c = world.centroid || { cx: world.start.tx, cy: world.start.ty };
    let best = -1;
    let bd = Infinity;
    for (const i of edges) {
      const d = Math.max(Math.abs((i % world.w) - c.cx), Math.abs(((i / world.w) | 0) - c.cy));
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  // ---- walkers ----------------------------------------------------------------
  const centre = (i) => [(i % world.w) + 0.5, ((i / world.w) | 0) + 0.5];

  function ageOf(c) {
    const y = ageYears(world, c);
    if (y < ADULT) return "cub";
    if (y >= SPECIES_BY_ID[c.species].retire) return "elder";
    return "adult";
  }

  function make(kind, c, legs, opts = {}) {
    const species = c ? c.species : opts.species;
    const age = c ? ageOf(c) : opts.age || "adult";
    const id = c ? c.id : opts.id;
    const w = {
      id,
      citizen: c ? c.id : null,
      appearanceCitizen: opts.appearanceCitizen ?? null,
      kind,
      species,
      age,
      look: opts.look || art.look(id),
      need: null,
      name: c ? `${c.name} ${c.surname}` : opts.name || "",
      hat: !!(c && c.centenary),
      legs, // [{ path: [tiles], stand: seconds }]
      leg: 0,
      seg: 0,
      t: 0,
      dist: 0,
      standUntil: opts.standFirst || 0,
      idle: 0, // seconds continuously standing; >1 selects Part D's fourth pose
      speed: walkSpeed(species, age),
      // Pavement occupies 5/16 to 7.5/16 of a tile from the centre.
      // Lateral variation separates neighbouring walkers on the same side.
      lane: .355 + walkerRoll(id | 0, 7, 0x1a2b) * .09,
      tx: 0,
      ty: 0,
      facing: "se",
      frame: 0,
      release: false,
      riding: false, // on a rail segment: ×RIDE_SPEED and drawn up on the train
      prey: null, // predation: { species, age, look, name, tx, ty, facing } — the neighbour at the door
      bag: null, // predation: 0..1 through the stand at the door (null when not standing there)
      carry: null, // 'sack' once the killer turns for home
      preyName: "", // predation: who is in the sack (the card)
      glyph: opts.glyph || null,
      tent: !!opts.tent,
      tile: opts.tile ?? -1,
      home0: c ? c.home : -1,
      job0: c ? c.job : -1,
      done: false,
      heldAt0: c ? c.heldAt : -1,
      companion: opts.companion || null,
    };
    const first = legs.length ? legs[0].path[0] : opts.tile;
    if (first != null && first >= 0) [w.tx, w.ty] = centre(first);
    if (opts.facing) w.facing = opts.facing;
    return w;
  }

  function add(w) {
    if (!w) return null;
    active.push(w);
    if (w.citizen != null) activeIds.add(w.citizen);
    return w;
  }

  function remove(k) {
    const w = active[k];
    if (w.citizen != null) activeIds.delete(w.citizen);
    active.splice(k, 1);
  }

  // ---- spawners ---------------------------------------------------------------
  // The game supplies the elapsed fraction of a month. Start a newly
  // visible routine walk where this resident actually is, even off camera.
  // Standalone animation clients can still play a route from its start.
  let elapsed = null, lastClock = null;
  function signalPause(w,plan) {
    const stop=plan.stops?.find(s=>elapsed>=s.at && elapsed<s.end);
    w.trainWait=stop?.train ? stop : null;
    w.benchBreak=stop?.bench ? stop : null;
    w.waiting=!!stop && !w.trainWait && !w.benchBreak;
    if (w.trainWait || w.benchBreak) { w.riding=false; w.frame=0; return; }
    if (stop) {
      w.waitAt=world.tick*KNOBS.MONTH_SECONDS+stop.at-(stop.at ? 0 : world.safety.waits[w.id]||0);
      w.waitEnd=world.tick*KNOBS.MONTH_SECONDS+stop.end;
      w.waitTile=stop.tile;
      w.frame=0;
    }
  }

  function beginWalk(w, path) {
    w.routine = path;
    if (elapsed != null) {
      const { period } = walkClock(path,w.speed,w.legs[0].stand);
      const route = walkingPlan(world,w.id,path,w.speed,w.legs[0].stand);
      const travel = timeWalking(route,elapsed);
      w.walkTime=world.tick*KNOBS.MONTH_SECONDS+travel-(world.safety?.waits[w.id]||0);
      // When cutting across a block, switch pavement and stay on the
      // other side to the next intersection instead of snapping back.
      for (const leg of w.legs) {
        let side=1;
        for (let j=1;j<leg.path.length-1;j++) {
          const i=leg.path[j];
          if (world.rail[i] || marked(world,i)) side=1;
          else if (crossingChoice(world,w.id,i)===2) side=-side;
          if (side<0) (leg.across??=new Set()).add(j);
        }
      }
      step(w,(route.start+travel)%period);
      signalPause(w,route);
    }
    return add(w);
  }

  function spawnCommuter(c) {
    if (!c.path || c.path.length < 2) return null;
    // The path carries the ride bit (fields.RIDE) on the tiles the citizen rode onto; the walker keeps a parallel flag per tile.
    const out = Array.from(c.path, (p) => p & 0x7fff);
    const ride = Array.from(c.path, (p) => (p & 0x8000) !== 0);
    const back = out.slice().reverse();
    const rideBack = ride.slice().reverse();
    return beginWalk(make("commuter", c, [{ path: out, ride, stand: JOB_STAND }, { path: back, ride: rideBack, stand: HOME_STAND }]), c.path);
  }

  function spawnStroll(c) {
    const there = strollPath(world,c.home,c.id);
    if (!there) return null;
    const path=Array.from(there,i=>i&0x7fff), ride=Array.from(there,i=>!!(i&0x8000));
    return beginWalk(make("stroller", c, [{path,ride,stand:STROLL_STAND},
      {path:path.slice().reverse(),ride:ride.slice().reverse(),stand:HOME_STAND}]),there);
  }

  function spawnArrival(c) {
    const e = edgeDoor();
    const to = door(c.home);
    if (e < 0 || to < 0) return null;
    const path = roadPath(e, to);
    if (!path || path.length < 2) return null;
    return add(make("arrival", c, [{ path, stand: 0.5 }]));
  }

  function spawnDeparture(dep, k) {
    const e = edgeDoor();
    const from = door(dep.from);
    if (e < 0 || from < 0) return null;
    const path = roadPath(from, e);
    if (!path || path.length < 2) return null;
    const id = nextFake--;
    return add(make("departure", null, [{ path, stand: 0 }], { id, species: dep.species, name: `the ${dep.surname}s`, standFirst: 0.6 * k }));
  }

  function spawnMeeting(a, b) {
    const da = door(a.home);
    const db = door(b.home);
    if (da < 0 || db < 0) return;
    const between = roadPath(da, db);
    if (!between) return;
    const meet = between[between.length >> 1];
    const pa = roadPath(da, meet);
    const pb = roadPath(db, meet);
    if (!pa || !pb) return;
    add(make("meeting", a, [{ path: pa, stand: MEET_STAND }], { glyph: "meeting" }));
    add(make("meeting", b, [{ path: pb, stand: MEET_STAND }], { glyph: null }));
  }

  /** Unpack the sim's immutable RIDE-tagged route without changing it. */
  function transportLeg(raw, stand = 0) {
    const tagged = Array.from(raw || []);
    return {
      path: tagged.map((p) => p & 0x7fff),
      ride: tagged.map((p) => (p & 0x8000) !== 0),
      stand,
    };
  }

  function reverseLeg(leg, stand = leg.stand) {
    return { path: leg.path.slice().reverse(), ride: leg.ride.slice().reverse(), stand };
  }

  /** A hall worker pulls the exact route selected by meat.js, out and back. */
  function spawnCart(trip) {
    const homeToHall = transportLeg(trip.path, 0.8);
    if (!homeToHall.path.length) return null;
    const out = reverseLeg(homeToHall, 1.2); // hall → door
    const back = { ...homeToHall, stand: HOME_STAND }; // door → hall
    const staff = world.citizens
      .filter((c) => !c.dead && !c.pen && c.job >= 0 && anchorOf(world, c.job) === anchorOf(world, trip.hall))
      .sort((a, b) => a.id - b.id)[0] || null;
    // A busy real staffer keeps the existing walker; its cart duplicate is a
    // cosmetic proxy with the same species, name and stable coat.
    const real = staff && !staff.parkTrip && !activeIds.has(staff.id) ? staff : null;
    const subject = trip.subject || {};
    const opts = real ? {} : {
      id: nextFake--,
      species: staff?.species || subject.species || "fox",
      age: staff ? ageOf(staff) : "adult",
      name: staff ? `${staff.name} ${staff.surname}` : "the hall cart",
      look: staff ? art.look(staff.id) : undefined,
      appearanceCitizen: staff?.id ?? null,
    };
    const w = make("cart", real, [out, back], opts);
    w.carry = "cart";
    w.speed *= CARRY_SPEED;
    w.trip = trip.id;
    if (trip.kind === "pen" && subject.id != null) {
      w.companion = { id: subject.id, species: subject.species, name: subject.name, age: "cub", look: art.look(subject.id) };
    }
    return add(w);
  }

  /**
   * A STREET SELLER (sim/street.js) stands at its pitch with the meat cart — a standing, clickable mirror of this
   * month's world.street, like a penned cub. The pitch moves every month; the figure follows it.
   */
  function spawnSeller(c, pitch) {
    const w = make("seller", c, [], { tile: pitch, facing: (c.id & 1) ? "sw" : "se" });
    w.carry = "cart";
    w.pitch0 = pitch;
    return add(w);
  }

  // Place each resident once, in the same 16-unit tile coordinates used
  // to build the ironwork. Keeping the actual citizen id lets Inspect find
  // the right name even after a rotation, a release or a reload.
  function refreshPens() {
    const next = new Map();
    for (const w of penned) activeIds.delete(w.citizen);
    penned = [];
    for (const c of world.citizens) {
      if (!c.pen || c.dead) continue;
      const hall = hallAnchor(world, c.heldAt), side = civicSideOf(world, hall);
      const tile = side === 1 ? door(hall) : hall; // old single-tile halls
      if (tile < 0) continue;
      const w = make("penned", c, [], { tile, facing: (c.id & 1) ? "sw" : "se" });
      if (side > 1) {
        const slot = next.get(hall) || 0;
        const position = marketPenSlots(side)?.[slot];
        if (!position) continue; // an obsolete or over-capacity imported pen
        const [a,b] = position;
        next.set(hall, slot + 1);
        w.heldAt0 = hall;
        w.tx = hall % world.w + a / 16;
        w.ty = Math.floor(hall / world.w) + b / 16;
        w.penSide = side;
      }
      w.idle = Math.max(0, world.tick - (c.penSince || 0)) * KNOBS.MONTH_SECONDS;
      activeIds.add(c.id);
      penned.push(w);
    }
  }

  /**
   * The killing, as the street sees it: the killer walks from its own door
   * to the neighbour's, stands there BAG_STAND seconds while the sack falls
   * and is tied, then walks home with it. The neighbour stands PREY_STEP past
   * the door along the killer's last step, facing the killer. Returns "ok",
   * "wait" (the killer already has a walker — it is released, and this is
   * retried every frame for up to two months), or "drop".
   */
  function spawnPredation(rec) {
    const c = world.byId.get(rec.killer);
    if (!c || c.dead || c.home < 0) return "drop";
    if (activeIds.has(rec.killer)) return "wait";
    const dv = door(rec.victimHome);
    let dk = door(c.home);
    if (dv < 0 || dk < 0) return "drop";
    if (dk === dv) {
      // The same door: the killer comes in from the next road tile along.
      const step1 = roadSearch(dv, (j) => j !== dv, 3);
      dk = step1 && step1.length >= 2 ? step1[step1.length - 1] : -1;
      if (dk < 0) return "drop";
    }
    const there = roadPath(dk, dv);
    if (!there || there.length < 2) return "drop";
    const legs = [{ path: there, stand: BAG_STAND }];
    if (rec.hall >= 0 && rec.sackPath?.length) {
      legs.push(transportLeg(rec.sackPath, 0.8));
      if (rec.homePath?.length) legs.push(reverseLeg(transportLeg(rec.homePath), HOME_STAND));
    } else {
      legs.push({ path: there.slice().reverse(), stand: HOME_STAND });
    }
    const w = make("predation", c, legs);
    const [ax, ay] = centre(there[there.length - 2]);
    const [bx, by] = centre(there[there.length - 1]);
    const dx = Math.sign(bx - ax);
    const dy = Math.sign(by - ay);
    const v = rec.victim;
    const age = v.age < ADULT ? "cub" : v.age >= SPECIES_BY_ID[v.species].retire ? "elder" : "adult";
    // The neighbour faces the killer: the opposite of the facing the last step gives the killer.
    const facing = dx > 0 ? "nw" : dx < 0 ? "se" : dy > 0 ? "ne" : "sw";
    // `v` is a compact record because justice has already removed the victim;
    // the pure id hash preserves the exact coat that stood here while alive.
    // The case already records class before removal, so the visual replay
    // retains the victim's outfit without changing the save or simulation.
    const appearanceClass = world.events.files.find(f => f.victimId === v.id && f.cause === "killing")?.victimClass || 0;
    w.prey = { id: v.id, appearanceClass, species: v.species, age, look: art.look(v.id), name: v.name, tx: bx + dx * PREY_STEP, ty: by + dy * PREY_STEP, facing };
    w.preyName = v.name; // outlives w.prey: the card names who is in the sack all the way home
    return add(w) ? "ok" : "drop";
  }

  /** Put this month's predations on the map as their killers' walkers free up. */
  function flushPending() {
    if (!pending.length) return;
    const keep = [];
    for (const rec of pending) {
      if (active.length >= MAX_WALKERS) { keep.push(rec); continue; }
      if (spawnPredation(rec) === "wait") {
        for (const w of active) if (w.citizen === rec.killer) w.release = true;
        keep.push(rec);
      }
    }
    pending = keep;
  }

  /** A grass tile beside the k-th road tile in from the edge — where a tent goes. */
  function campSite(k) {
    const e = edgeDoor();
    if (e < 0) return -1;
    const road = roadSearch(e, () => false, 12); // fills dist[] from the edge inward
    void road;
    const { w } = world;
    const order = [];
    for (let i = 0; i < n; i++) if (dist[i] >= 0) order.push(i);
    order.sort((p, q) => dist[p] - dist[q] || p - q);
    const r = order[Math.min(k + 1, order.length - 1)];
    if (r == null) return e;
    const tx = r % w;
    const ty = (r / w) | 0;
    const dirs = k % 2 ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dx, dy] of dirs) {
      const nx = tx + dx;
      const ny = ty + dy;
      if (!inBounds(world, nx, ny)) continue;
      const j = ny * w + nx;
      if (!isWalkway(world,j) && world.terrain[j] !== TERRAIN.WATER && !world.zone[j] && !world.civic[j] && !world.wall[j]) return j;
    }
    return r;
  }

  function spawnCamper(cp, k) {
    const tile = cp.tile ?? campSite(k);
    if (tile < 0) return null;
    return add(make("camper", null, [], { id: cp.id, species: cp.species, name: cp.name, tent: true, tile, facing: k % 2 ? "sw" : "se" }));
  }

  function spawnScout(cp) {
    const e = edgeDoor();
    if (e < 0) return null;
    const w = make("scout", null, [{ path: [e, e], stand: 0 }], { id: cp.id, species: cp.species, name: cp.name });
    w.steps = 0;
    w.legs = [{ path: scoutLeg(w, e, -1), stand: 0 }];
    return add(w);
  }

  /** The scout's next few steps: a random walk over roads, no immediate backtrack when avoidable. */
  function scoutLeg(w, from, cameFrom) {
    const path = [from];
    let cur = from;
    let last = cameFrom;
    for (let s = 0; s < 6; s++) {
      const tx = cur % world.w;
      const ty = (cur / world.w) | 0;
      const opts = [];
      for (const [dx, dy] of N4) {
        const nx = tx + dx;
        const ny = ty + dy;
        if (!inBounds(world, nx, ny)) continue;
        const j = ny * world.w + nx;
        if (isWalkway(world,j) && crossable(world,from,j)) opts.push(j);
      }
      if (!opts.length) break;
      const fwd = opts.filter((j) => j !== last);
      const pool = fwd.length ? fwd : opts;
      const j = pool[Math.floor(walkerRoll(w.id | 0, w.steps++, 0x5c07) * pool.length)];
      path.push(j);
      last = cur;
      cur = j;
    }
    return path;
  }

  // ---- notify: after every tick and every op --------------------------------------
  function notify() {
    const byId = world.byId || new Map();
    const winter = world.events.active.some((e) => e.id === "bearWinter");
    const camperIds = new Set(world.campers.map((c) => c.id));
    const sellers = new Map((world.street?.sellers || []).map((s) => [s.id, s.pitch])); // this month's street trade (sim/street.js)

    // Release anyone whose citizen is gone or changed; campers/scouts that left.
    for (let k = active.length - 1; k >= 0; k--) {
      const w = active[k];
      if (winter && w.species === "bear") { remove(k); continue; }
      if (w.kind === "camper" || w.kind === "scout") {
        if (!camperIds.has(w.id)) remove(k);
        continue;
      }
      if (w.citizen == null) continue;
      const c = byId.get(w.citizen);
      if (c?.pen) { remove(k); continue; }
      // A seller stands at its pitch: any other walk of that animal gives way, and a seller whose pitch moved or who
      // no longer sells is released (the sim's world.street is rebuilt every month).
      const pitch = sellers.get(w.citizen);
      if (pitch != null && w.kind !== "seller") { remove(k); continue; }
      if (w.kind === "seller" && pitch !== w.pitch0) { remove(k); continue; }
      if (w.kind === "park") {
        const v = activeVisit(world,c);
        if (!v) remove(k);
        else {
          w.garden = null; // a street edit can move the approach to another edge
          w.visit = v;
          w.legs[0].path = v.path;
          w.age = ageOf(c);
          placeVisitor(world,w,world.tick,sidewalkStep);
        }
        continue;
      }
      if (c?.parkTrip && (w.routine || w.kind === "arrival" || w.kind === "meeting")) { remove(k); continue; }
      if (c?.parkTrip && w.kind === "cart") {
        activeIds.delete(w.citizen);
        w.appearanceCitizen = w.citizen;
        w.citizen = null;
        w.id = nextFake--;
        continue;
      }
      const changed = !c || c.home !== w.home0 || (w.kind === "commuter" && c.job !== w.job0) || (w.kind === "commuter" && !c.path);
      if (w.routine && !changed && !w.release) {
        const path = !c.stale && c.path?.length > 1 ? c.path : strollPath(world,c.home,c.id);
        if (absent(world,c) || c.onLeave || w.age !== ageOf(c) || !path ||
            (w.kind==="commuter")!==(!c.stale && c.path?.length>1) ||
            (path !== w.routine && (path.length !== w.routine.length || path.some((p,i)=>p !== w.routine[i])))) {
          w.release = true;
        } else w.routine = path;
      }
      if (changed || w.release) {
        w.release = true;
        if (w.standUntil > 0 || !w.legs.length) remove(k);
      }
    }

    // Purchases happen monthly. Demolition can release a pen while paused.
    if (world.tick !== lastTick || penned.some(w => !byId.get(w.citizen)?.pen)) refreshPens();

    // Once per tick: arrivals, departures, meetings, campers.
    if (world.tick !== lastTick) {
      lastTick = world.tick;
      for (const s of world.street?.sellers || []) {
        if (active.length >= MAX_WALKERS) break;
        const c = byId.get(s.id);
        if (c && !c.dead && !activeIds.has(s.id)) spawnSeller(c, s.pitch);
      }
      for (const trip of world.meatTrips || []) {
        if (active.length >= MAX_WALKERS) break;
        spawnCart(trip);
      }
      // Arrivals: a walk in from the edge for each new animal, but never let
      // a burst (or a tab that got no frames) fill the roster with them.
      let budget = Math.min(24, Math.max(0, 100 - active.length));
      for (const id of world.arrivals || []) {
        if (budget <= 0 || active.length >= MAX_WALKERS) break;
        const c = byId.get(id);
        if (!c || c.parkTrip || activeIds.has(id) || (winter && c.species === "bear")) continue;
        if (spawnArrival(c)) budget--;
      }
      budget = 30;
      for (const dep of world.departures || []) {
        const m = Math.min(dep.n, 4);
        for (let k = 0; k < m && budget > 0 && active.length + 10 < MAX_WALKERS; k++) {
          if (spawnDeparture(dep, k)) budget--;
        }
      }
      // The month's killings: the sack. The list is per-tick (justice.kill);
      // a record waits for its killer's walker to free up for at most two
      // months (a month is 1.5 s at ×1; a walker is released at its NEXT
      // tile centre), then is dropped.
      pending = pending.filter((r) => r.until > world.tick);
      for (const rec of world.predations || []) pending.push({ ...rec, until: world.tick + 2 });
      flushPending();
      budget = 6;
      for (const [ia, ib] of world.meetings || []) {
        if (budget-- <= 0 || active.length + 2 >= MAX_WALKERS) break;
        const a = byId.get(ia);
        const b = byId.get(ib);
        if (!a || !b || a.parkTrip || b.parkTrip || activeIds.has(ia) || activeIds.has(ib)) continue;
        if (winter && (a.species === "bear" || b.species === "bear")) continue;
        spawnMeeting(a, b);
      }
    }
    // Campers and the scout mirror world.campers exactly.
    const have = new Set(active.filter((w) => w.kind === "camper" || w.kind === "scout").map((w) => w.id));
    let k = 0;
    for (const cp of world.campers) {
      if (!have.has(cp.id)) {
        if (cp.kind === "scout") spawnScout(cp);
        else spawnCamper(cp, k);
      }
      if (cp.kind !== "scout") k++;
    }
  }

  // ---- update: every frame ----------------------------------------------------------
  function inView(i, vp) {
    const tx = i % world.w;
    const ty = (i / world.w) | 0;
    return tx >= vp.x0 - 8 && tx <= vp.x1 + 8 && ty >= vp.y0 - 8 && ty <= vp.y1 + 8;
  }

  function makeRoom(priority = true) {
    if (active.length >= MAX_WALKERS) {
      let spare = active.findIndex(w=>w.routine && !w.benchBreak && !w.reading && w.citizen!==attended);
      // Fast-forward can leave the visual pool full of old arrivals.
      // Give a guest already inside a park precedence over such scenes.
      if (priority && spare<0) spare = active.findIndex(w=>w.citizen!==attended &&
        (w.kind==="departure" || w.kind==="arrival" || (w.kind==="park" && !w.parkInside)));
      if (spare>=0) remove(spare);
    }
    return active.length < MAX_WALKERS;
  }

  let seenRoster, seenView;
  function showVisits(vp,month) {
    const roster = parkRoster(world);
    if (!roster.size) return;
    // Only resample on a new month, edit, camera move, follow or a
    // freed visual slot. The frame loop just moves existing guests.
    const view = [vp.x0,vp.x1,vp.y0,vp.y1,attended,active.length].join("/");
    if (roster === seenRoster && view === seenView) return;
    seenRoster = roster;
    seenView = view;
    for (const inside of [true,false]) for (const guests of roster.values()) {
      for (const {c,v} of guests) {
        if (activeIds.has(c.id) || (month>=v.arrive && month<v.leave)!==inside) continue;
        if (c.id!==attended && !inView(v.park,vp) && (inside || !v.path.some(i=>inView(i,vp)))) continue;
        if (!makeRoom(inside || c.id===attended)) continue;
        const w = make("park",c,[{path:v.path}]);
        w.visit = v;
        placeVisitor(world,w,month,sidewalkStep);
        add(w);
      }
    }
  }

  // A long walk often starts off-screen. When its seat is visible,
  // use the actual resident and current phase, including on a reload.
  function showBreaks(vp,breaks) {
    if (!breaks.size) return;
    const winter=world.events.active.some(e=>e.id==="bearWinter");
    for (const {id,seat,end} of breaks.values()) {
      if (elapsed>=end || activeIds.has(id) || (id!==attended && !inView(seat,vp))) continue;
      const c=world.byId.get(id);
      if (!c || (winter && c.species==="bear") || !makeRoom(false)) continue;
      if (c.path?.length>=2 && !c.stale) spawnCommuter(c);
      else spawnStroll(c);
    }
  }

  function sample(vp) {
    // The followed person's real path gets first choice of a visual slot.
    const chosen = attended == null ? null : world.byId.get(attended);
    const winterNow = world.events.active.some(e => e.id === "bearWinter");
    if (chosen && !chosen.parkTrip && !chosen.dead && chosen.home >= 0 && !absent(world,chosen) && !chosen.onLeave && !(winterNow && chosen.species === "bear") && !activeIds.has(chosen.id) &&
        (inView(chosen.home,vp) || chosen.path?.some(i=>inView(i & 0x7fff,vp)))) {
      if(ageYears(world,chosen)>=ADULT && makeRoom()) {
        if(chosen.path?.length>=2&&!chosen.stale)spawnCommuter(chosen);
        else spawnStroll(chosen);
      }
    }
    const cs = world.citizens;
    if (!cs.length || active.length >= MAX_WALKERS) return;
    const winter = world.events.active.some((e) => e.id === "bearWinter");
    let spawned = 0;
    let tries = Math.min(cs.length, 40);
    while (tries-- > 0 && spawned < SPAWN_PER_UPDATE && active.length < MAX_WALKERS) {
      cursor = (cursor + 1) % cs.length;
      const c = cs[cursor];
      if (c.dead || c.parkTrip || c.home < 0 || activeIds.has(c.id)) continue;
      if (c.onLeave || absent(world, c)) continue; // in the cells, centre, or a hall pen
      if (winter && c.species === "bear") continue;
      if (!inView(c.home, vp)) continue;
      const r = walkerRoll(world.tick, c.id, 0x77);
      if (ageYears(world,c) < ADULT) continue;
      if (c.path && c.path.length >= 2 && !c.stale) {
        if (r < 0.9 && spawnCommuter(c)) spawned++;
      } else if (r < 0.3 && spawnStroll(c)) spawned++;
    }
  }

  function step(w, dt) {
    let seconds = dt;
    while (seconds > 1e-12 && !w.done) {
      const leg = w.legs[w.leg];
      if (!leg) { w.done = true; return; }
      if (w.standUntil > 0) {
        w.riding = false;
        const used = Math.min(seconds, w.standUntil);
        w.standUntil -= used;
        w.idle += used;
        seconds -= used;
        w.frame = w.idle > 1 ? 3 : 0;
        if (w.kind === "predation" && w.leg === 0) w.bag = Math.min(1, Math.max(0, 1 - w.standUntil / BAG_STAND));
        if (w.standUntil > 1e-12) return;
        // Stand over: next leg, or done. A long frame keeps its unused time,
        // so an arrival at a platform cannot donate walk-speed time to rail.
        w.standUntil = 0;
        if (w.release) { w.done = true; return; }
        if (w.kind === "scout") {
          const p = leg.path;
          w.legs = [{ path: scoutLeg(w, p[p.length - 1], p.length > 1 ? p[p.length - 2] : -1), stand: 0 }];
          w.leg = 0; w.seg = 0; w.t = 0;
          continue;
        }
        w.leg++;
        w.seg = 0;
        w.t = 0;
        w.idle = 0;
        if (w.kind === "predation" && w.leg === 1) {
          // The sack is tied: it goes over the shoulder, the neighbour is not drawn again.
          w.bag = null;
          w.prey = null;
          w.carry = "sack";
          w.speed *= CARRY_SPEED;
        }
        if (w.leg >= w.legs.length) w.done = true;
        continue;
      }
      const path = leg.path;
      if (path.length < 2) { w.standUntil = leg.stand || 0.01; w.idle = 0; continue; }
      w.idle = 0;
      const rd = leg.ride;
      const onRail = !!(rd && (rd[w.seg] || rd[w.seg + 1])); // a segment touching a ridden tile is a ride
      w.riding = onRail;
      const speed = w.speed * (onRail ? KNOBS.RIDE_SPEED : 1);
      const rem = 1 - w.t;
      const used = Math.min(seconds, rem / speed);
      const distance = used * speed;
      w.t += distance;
      seconds -= used;
      w.dist += distance;
      if (w.t >= 1 - 1e-9) {
        w.seg++;
        w.t = 0;
        if (w.release) { w.done = true; return; }
        if (w.seg >= path.length - 1) {
          [w.tx, w.ty] = centre(path[path.length - 1]);
          w.standUntil = Math.max(leg.stand, 0.01);
          w.riding = false;
          w.frame = 0;
          w.idle = 0;
          if (w.kind === "scout") w.standUntil = 0.4;
          continue;
        }
        continue;
      }
    }
    // The interval may end exactly on a segment boundary. Resolve pose from
    // the new segment after the loop so the figure never spends a frame at
    // its previous coordinate or with the previous segment's ride state.
    if (w.done || w.standUntil > 0) { w.riding = false; return; }
    const leg = w.legs[w.leg];
    const path = leg?.path;
    if (!path || path.length < 2 || w.seg >= path.length - 1) return;
    const rd = leg.ride;
    w.riding = !!(rd && (rd[w.seg] || rd[w.seg + 1]));
    const a = path[w.seg];
    const b = path[w.seg + 1];
    const {ax,ay,dx,dy,xt,yt}=sidewalkStep(leg,w.seg,w.lane,w.t);
    w.tx = ax + dx*xt;
    w.ty = ay + dy*yt;
    if (!w.riding) skirtFurniture(world,w,a,b,w.t);
    w.facing = a % world.w !== b % world.w ? (b > a ? "se" : "nw") : (b > a ? "sw" : "ne");
    w.frame = 1 + (Math.floor(w.dist * 3) & 1);
  }

  function sidewalkStep(leg,i,lane,t) {
    const a=leg.path[i], b=leg.path[i+1];
    const bends = lane && (world.road[a] || world.road[b]) ? taperMap(world) : null;
    const ta=bends?.get(a), tb=bends?.get(b);
    const [ax, ay] = kerb(leg, i, lane, ta);
    const [bx, by] = kerb(leg, i+1, lane, tb);
    let xt=t, yt=t;
    // A chord between tile centres can cut across a tight S bend.
    // Sample the pavement along the step, leaving street crossings,
    // doorways and the time spent walking each tile unchanged.
    const bend=ta || tb;
    if (bend && (!ta || !tb || ta.end===tb.end)) {
      const ew=!!(bend.end&10), along=ew ? bx-ax : by-ay;
      if (Math.abs(along)===1) {
        const d=bend.end&6 ? along : -along, u=ta ? 0 : -d;
        const start=taperProgress(bend,u), span=taperProgress(bend,u+d)-start;
        const width=kerbTravel(bend);
        const delta=ew ? by-ay : bx-ax;
        if (span && Math.abs(Math.abs(delta)-width*Math.abs(span))<1e-8) {
          const fraction=(taperProgress(bend,u+d*t)-start)/span;
          if (ew) yt=fraction;
          else xt=fraction;
        }
      }
    }
    return {ax,ay,dx:bx-ax,dy:by-ay,xt,yt};
  }

  // Join sidewalk edges at the vertex shared by both path segments.
  // The offset points to the right of the direction of travel. Reversals
  // meet at the centre, as do doors and the ends of a walk.
  function kerb(leg, index, lane, bend) {
    const path = leg.path, tile = path[index];
    const pos = centre(tile);
    // Keep the walk from a platform end to the ticket office on the
    // deck beside the rails. Through passengers stay on the centreline.
    if (world.rail[tile] && !leg.ride?.[index]) {
      const axis=world.groundStation?.[groundStationCenter(world,tile)];
      if (axis) pos[axis===1 ? 1 : 0]+=.26;
    }
    if (!world.road[tile] || index === 0 || index === path.length-1 ||
        leg.ride?.[index] || leg.ride?.[index-1] || leg.ride?.[index+1]) return pos;
    const prev = path[index-1], next = path[index+1];
    const dx = Math.sign(next % world.w - prev % world.w);
    const dy = Math.sign(Math.floor(next / world.w) - Math.floor(prev / world.w));
    // A path can run down the centre strip of a six-lane road. Walk
    // along its outer pavement, keeping the usual offset when crossing.
    const code=lane && boulevardMap(world)[tile], inward=code&15;
    if (!code && leg.across?.has(index)) lane=-lane;
    let x=inward===10 ? -dy*(1+lane) : (inward===2 ? -1 : inward===8 ? 1 : -dy)*lane;
    let y=inward===5 ? dx*(1+lane) : (inward===4 ? -1 : inward===1 ? 1 : dx)*lane;
    if (bend) [x,y]=followKerb(bend,x,y);
    pos[0]+=x;
    pos[1]+=y;
    return pos;
  }

  function update(dt, viewport, monthElapsed = null) {
    if (!(dt > 0)) dt = 0;
    elapsed = monthElapsed;
    const clock = elapsed == null ? null : world.tick * KNOBS.MONTH_SECONDS + elapsed;
    const walked = clock == null || lastClock == null ? dt : Math.max(0,clock-lastClock);
    for (const w of penned) w.idle += dt;
    lastClock = clock;
    const vp = viewport || { x0: 0, y0: 0, x1: world.w, y1: world.h };
    const month = world.tick + (elapsed || 0)/KNOBS.MONTH_SECONDS;
    for (const w of active) {
      if (w.kind === "park") { placeVisitor(world,w,month,sidewalkStep); continue; }
      if (w.kind === "camper" || w.kind === "seller") { w.idle += dt; w.frame = w.idle > 1 ? 3 : 0; continue; }
      if (w.routine && !w.release && elapsed!=null) {
        w.lastX=w.tx;
        w.lastY=w.ty;
        const plan=walkingPlan(world,w.id,w.routine,w.speed,w.legs[0].stand);
        const now=world.tick*KNOBS.MONTH_SECONDS+timeWalking(plan,elapsed)-(world.safety?.waits[w.id]||0);
        step(w, w.walkTime==null ? walked : Math.max(0,now-w.walkTime));
        w.walkTime=now;
        signalPause(w,plan);
      } else {
        w.trainWait=null;
        w.benchBreak=null;
        step(w, w.routine ? walked : dt);
      }
    }
    for (let k = active.length - 1; k >= 0; k--) if (active[k].done) remove(k);
    flushPending(); // before the sampler, so a freed killer is the sack's and not a commuter's
    showVisits(vp,month);
    const breaks=elapsed==null ? null : benchBreaks(world);
    if (breaks) showBreaks(vp,breaks);
    if (dt > 0) sample(vp);
    arrangeQueues(world,active,clock,walked,sidewalkStep);
    arrangeReaders(world,active,clock,breaks);
  }

  function list() {
    refreshNeeds();
    return penned.length ? active.concat(penned) : active;
  }

  /**
   * Attach need CODES to the nearest eight real citizens under Inspect. Text
   * remains outside the walker state; render/card resolve the same code.
   */
  function refreshNeeds() {
    const positions = active.map((w) => `${w.id}:${Math.floor(w.tx)},${Math.floor(w.ty)}`).join(";");
    const sig = `${world.tick}|${needCursor ? needCursor.join(",") : "-"}|${pinnedNeed ?? "-"}|${positions}`;
    if (sig === needSig) return;
    needSig = sig;
    for (const w of active) w.need = null;
    if (!needCursor && pinnedNeed == null) return;
    const [cx, cy] = needCursor || [0, 0];
    const eligible = [];
    for (const w of active) {
      if (w.citizen == null || !world.byId?.has(w.citizen)) continue;
      const dx = w.tx - (cx + 0.5);
      const dy = w.ty - (cy + 0.5);
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      if ((needCursor && d <= NEED_REACH) || w.citizen === pinnedNeed) eligible.push({ w, d, d2: dx * dx + dy * dy });
    }
    eligible.sort((a, b) => a.d2 - b.d2 || a.w.id - b.w.id);
    let chosen = eligible.slice(0, BUBBLES_MAX);
    const pin = eligible.find((e) => e.w.citizen === pinnedNeed);
    if (pin && !chosen.includes(pin)) { chosen = chosen.slice(0, BUBBLES_MAX - 1); chosen.push(pin); }
    const context = needsContext(world);
    for (const { w } of chosen) {
      const c = world.byId.get(w.citizen);
      w.need = needOf(world, c, context).code;
    }
  }

  function setCursor(tile, pinnedCitizen = null) {
    const next = Array.isArray(tile) ? [tile[0], tile[1]] : null;
    const pin = Number.isInteger(pinnedCitizen) ? pinnedCitizen : null;
    if ((!next && !needCursor || next && needCursor && next[0] === needCursor[0] && next[1] === needCursor[1]) && pin === pinnedNeed) return;
    needCursor = next;
    pinnedNeed = pin;
    needSig = "";
  }

  function setWorld(nw) {
    seenRoster = seenView = null;
    attended = null;
    world = nw;
    elapsed = lastClock = null;
    active = [];
    penned = [];
    activeIds.clear();
    pending = [];
    cursor = 0;
    lastTick = -1;
    needCursor = null;
    pinnedNeed = null;
    needSig = "";
    resize();
  }

  return { update, list, pens: () => penned, notify, setCursor, setWorld, attend(id) { attended=Number.isInteger(id)&&id>=0?id:null; }, get count() { return active.length + penned.length; } };
}
