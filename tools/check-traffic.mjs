// node tools/check-traffic.mjs
import assert from "node:assert/strict";
import { drivers, visitorStrip, driveway, onStreet } from "./parking-fixture.mjs";
import { createWorld, ROAD, TERRAIN, ZONE } from "../js/sim/world.js";
import { CLASS } from "../js/sim/wealth.js";
import { createStreetLife } from "../js/street-life.js";
import { responsePose } from "../js/emergency.js";
import { hornSprite } from "../js/art/horns.js";

// Adjacent junctions, short stubs and a common tip. Both trucks need to
// use the same stretch of road in both directions and make tight U-turns.
const at = (x, y) => 32 * y + x;
function district(seed, spacing, count = 2) {
  const w = createWorld({ seed, w: 32, h: 32 });
  w.road.fill(0);
  w.terrain.fill(TERRAIN.GRASS);
  for (let x = 4; x <= 13; x++) for (let y = 4; y <= 13; y++) {
    if ((x-4) % spacing === 0 || (y-4) % spacing === 0) w.road[at(x, y)] = ROAD.ROAD;
  }
  const depots = new Map();
  for (let k = 0; k < count; k++) {
    depots.set(20 + k, { gate: at(4 + (5*k)%9, 4), tip: at(13, 4), connected: true,
      pickups: [at(6, 4), at(4, 13), at(11, 4)] });
  }
  w.infrastructure = { refuse: { depots } };
  return w;
}

// Commuters criss-cross the collection route. Two stores send trucks
// towards the same factories. All of them have to make it back home.
function rushHour(w) {
  function site(x, y, zone) {
    const i = at(x,y);
    w.zone[i] = zone;
    w.tier[i] = 3;
    if (zone === ZONE.R) {
      w.klass[i] = CLASS.AFFLUENT;
      w.occupants[i] = 1;
    } else w.staff[i] = 1;
    return i;
  }
  for (const [x,y,a,b] of [[6,3,8,14],[10,3,6,14],[3,10,14,6],[3,6,14,10],[12,14,8,3],[14,8,3,12]])
    w.citizens.push({home:site(x,y,ZONE.R), job:site(a,b,ZONE.I)});
  site(4,14,ZONE.C);
  site(12,3,ZONE.C);
  for (const [x,y] of [[5,3],[11,3],[3,11],[3,5],[11,14],[14,9]]) driveway(w,at(x,y));
  drivers(w);
  visitorStrip(w,at(14,11),true);
  visitorStrip(w,at(3,7),true);
}

// Check the four separating axes independently of the motion controller.
function separate(a, b) {
  const dx = a.tx - b.tx, dy = a.ty - b.ty;
  if (Math.abs(dx) > .85 || Math.abs(dy) > .85) return true;
  for (const p of [a, b]) for (const angle of [p.angle, p.angle + Math.PI / 2]) {
    const extent = q => .315 * Math.abs(Math.cos(q.angle - angle)) + .125 * Math.abs(Math.sin(q.angle - angle));
    if (Math.abs(dx * Math.cos(angle) + dy * Math.sin(angle)) + 1e-9 >= extent(a) + extent(b)) return true;
  }
  return false;
}

function trace(seed, grid, fps, trucks, response = null) {
  const city = district(seed, grid, trucks);
  rushHour(city);
  const before = JSON.stringify(city);
  const street = createStreetLife(city);
  const initial = [...street.list()];
  assert.equal(initial.filter(c => c.round).length, trucks);
  const record = (c, frame) => ({ pose: c.pose, delivered: 0, stops: new Set(), high: 0, frame });
  const stats = new Map(initial.map(c=>[c,record(c,0)]));
  let previous=initial;
  let honks = 0, reverses = 0, squeezes = 0;
  // Include the drives to and from the street in the rush-hour run.
  // The four-leg shop route needs eleven rounds to exceed 40 road legs.
  for (let frame = 1; frame <= 110 * fps; frame++) {
    street.update(1/fps,response?.(city,frame/fps));
    street.signals((pose, lift, progress, onset) => {
      assert(progress >= 0 && progress < 1);
      if (onset) honks++;
    });
    const cars = street.list();
    // Private vehicles return to their bays and release reservations.
    // A queued vehicle must never vanish in the middle of a trip.
    for(const old of previous) if(!cars.includes(old)){
      assert.ok(old.parked && !old.index && old.trip>0 && old.run?.spot,"lost a vehicle");
    }
    previous=[...cars];
    for (const [i,c] of cars.entries()) {
      if(!stats.has(c)) stats.set(c,record(c,frame));
      const s=stats.get(c), p=c.pose;
      onStreet(city,c.road,p);
      assert(city.road[c.road.i]);
      const dx = p.tx - s.pose.tx, dy = p.ty - s.pose.ty;
      assert(Math.hypot(dx, dy) <= 2.01 / fps, "jump in traffic");
      if (dx * p.cos + dy * p.sin < -.001) reverses++;
      if (c.force > 0 && c.drive > 0) squeezes++;
      for (let j = 0; j < i; j++) assert(separate(p, cars[j].pose), "drove through another car");
      if (c.trip > s.high) { s.high = c.trip; s.frame = frame; }
      assert(frame - s.frame < 25 * fps, "no net progress after a jam");
      if (c.hold && !s.hold) {
        assert(!s.stops.has(c.trip), "same curb serviced twice while reversing");
        s.stops.add(c.trip);
        if (c.unloading) {
          assert.equal(c.road.i, at(13,4));
          s.delivered++;
        }
      }
      s.pose = p;
      s.hold = c.hold;
    }
  }
  for (const c of initial) {
    if(c.run?.spot) assert.ok(c.parked && c.trip>0,"car did not return to its space");
    else assert(c.trip > 40);
    if (c.round) assert(stats.get(c).delivered > 0, "truck did not reach tip");
  }
  assert(honks && reverses && squeezes);
  assert(initial.some(c => c.run?.freight) && initial.some(c => c.run && !c.run.freight));
  assert.equal(JSON.stringify(city), before);
  return [honks, reverses, squeezes, ...initial.map(c => [c.trip, c.pose.tx, c.pose.ty])];
}
const first = trace("gam", 1, 20, 2);
assert.deepEqual(first, trace("gam", 1, 20, 2), "replay changed");
trace("lights", 1, 60, 2);
trace("jay", 2, 25, 4);

// Repeated runs across a busy junction must leave enough time for all
// four refuse routes to finish. Only the moving, outbound engine has
// priority. In particular it must release the crossing at its kerb.
const path=Array.from({length:10},(_,i)=>at(8,4+i));
trace("jay",2,25,4,(w,time)=>{
  const clock=(time%16)/1.5, month=Math.floor(clock);
  if (month>=3) return [];
  const phase=month<1 ? "outbound" : month===1 ? "scene" : "return";
  const engine={kind:"fire",station:at(8,3),target:at(8,14),path,
    phase,progress:[0,9,9][month]};
  const pose=responsePose(w,engine,clock-month);
  assert.equal(pose.priority,clock<.75);
  assert.equal(responsePose(w,{...engine,kind:"police",patrol:true},clock-month).priority,false);
  return [pose];
});

// A legitimate wait can last longer than both former removal timeouts.
const city = district("gate", 1, 1);
city.road.fill(0);
for (let x = 4; x <= 8; x++) city.road[at(x, 4)] = ROAD.ROAD;
city.infrastructure.refuse.depots.set(20, { connected:true, gate:at(4,4), pickups:[at(7,4)], tip:at(8,4) });
let closed = true;
const fleet = createStreetLife(city, i => closed && i === at(6, 4));
const truck = fleet.list()[0];
assert(truck.round);
for (let n=0; n<440; n++) {
  fleet.update(.05);
  assert.equal(fleet.list()[0], truck);
  assert(truck.road.i < at(6,4));
  fleet.signals(() => assert.fail("honked at a train"));
}
assert(truck.wait > 20);
closed = false;
let tipped = false;
for (let n=0; n<400; n++) {
  fleet.update(.05);
  tipped ||= truck.unloading;
}
assert(tipped);
for (let z = 1; z <= 4; z++) for (const dir of [-1, 1]) {
  const frames = [0,.11,.23,.4,.6,.85].map(p => hornSprite(p, z, dir));
  assert.equal(new Set(frames).size, 6);
  assert.equal(hornSprite(.11, z, dir), frames[1]);
}
console.log("Traffic passed. Continuous paths, yielding, reversing, honks, repeatable deliveries and a 22-second crossing closure.");
