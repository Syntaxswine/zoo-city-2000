// node tools/check-street-life.mjs
import assert from "node:assert/strict";
import { visitorStrip, drivers, driveway, onStreet } from "./parking-fixture.mjs";
import { createWorld, ROAD, TERRAIN, ZONE } from "../js/sim/world.js";
import { CLASS } from "../js/sim/wealth.js";
import { createStreetLife } from "../js/street-life.js";
import { art } from "../js/art/index.js";
import { motorcar, HEADINGS, carPaint } from "../js/art/motorcars.js";
import { DECK_TOP, onRoad } from "../js/art/roads.js";
import { createRenderer } from "../js/render.js";
import { RECIPES } from "../js/art/solid.js";
import { streetFitting } from "../js/art/streetlights.js";
import { installCanvas, createCanvas } from "./headless-canvas.mjs";
import { toScreen } from "../js/iso/iso.js";

// A frontage changes the rendered building without changing the business,
// tile or growth tier. Every corner-shop rotation uses a 22-byte stride.
for (const zone of [ZONE.R,ZONE.C,ZONE.I]) for (const tier of [1,2,3]) {
  const drawings = new Set();
  for (let plan=0;plan<6;plan++) for (let frontage=0;frontage<3;frontage++) {
    const variant = zone===ZONE.C && tier===1 ? Math.floor(plan/2)*22 + plan%2 : plan;
    const sprite = art.building(zone,tier,variant,1,0,{frontage});
    assert.deepEqual(sprite.footprint,[1,1]);
    assert.equal(sprite,art.building(zone,tier,variant,1,0,{frontage}));
    drawings.add(sprite.rows.join("\n"));
    if (zone===ZONE.C) continue;
    // Garden plants, service paths and crates can reach the plot boundary.
    // The high parts must leave room between neighbouring silhouettes.
    for (const b of RECIPES.get(sprite).boxes.filter(b=>b.c1>4)) {
      const gap=tier===3 ? 0.7 : 1;
      assert(Math.min(b.a0,b.b0,16-b.a1,16-b.b1)>=gap,sprite.name);
    }
  }
  assert.equal(drawings.size,18,`zone ${zone}, tier ${tier}`);
}
for(const scale of [1,2,4]) {
  const day=streetFitting(3,7,15,scale,false), night=streetFitting(3,7,15,scale,true);
  assert.deepEqual(day.sprite.anchor,night.sprite.anchor);
  assert.notDeepEqual(day.sprite.rows,night.sprite.rows);
  assert(Math.abs(day.tx-3)>.31 && Math.abs(day.ty-7)>.31);
  assert.equal(streetFitting(3,7,0,scale,true),null);
}

// All angle variants must exist at all three raster sizes. The paint and
// headlamps are separate from the geometry, which should be cached.
for (const model of ["saloon", "taxi", "van", "lorry", "lorry-full"]) for (const scale of [1, 2, 4]) {
  const shapes = new Set();
  for (let h = 0; h < HEADINGS; h++) {
    const sprite = motorcar(model, h, scale);
    assert.equal(sprite, motorcar(model, h, scale));
    assert.equal(sprite.anchor[0], motorcar(model, h).anchor[0] * scale);
    assert.equal(sprite.anchor[1], motorcar(model, h).anchor[1] * scale);
    shapes.add(sprite.rows.join(""));
  }
  assert.equal(shapes.size, HEADINGS);
}
assert.notDeepEqual(carPaint(0, true), carPaint(0, false));

// Trace a loop with a crossing, a bridge, a dead end and a flooded section.
const city = createWorld({ seed: "night-shift", w: 24, h: 24 });
const at = (x, y) => y * city.w + x;
city.road.fill(0);
city.terrain.fill(TERRAIN.GRASS);
for (let j = 3; j <= 20; j++) {
  city.road[at(j, 3)] = city.road[at(j, 20)] = ROAD.ROAD;
  city.road[at(3, j)] = city.road[at(11, j)] = city.road[at(20, j)] = ROAD.ROAD;
}
for (let j = 0; j < 24; j++) city.road[at(j, 9)] = ROAD.ROAD;
city.flooded[at(1, 9)] = 3;
city.wall[at(11, 7)] = 1;
for (let j = 5; j <= 8; j++) {
  city.terrain[at(j, 9)] = TERRAIN.WATER;
  city.road[at(j, 9)] = ROAD.BRIDGE;
}
assert.equal(createStreetLife(city).list().length, 0, "roads alone do not create demand");
function address(x, y, zone) {
  const i = at(x, y);
  city.zone[i] = zone;
  city.tier[i] = 3;
  if (zone === ZONE.R) {
    city.occupants[i] = 1;
    city.klass[i] = CLASS.AFFLUENT;
  } else city.staff[i] = 1;
  return i;
}
city.citizens.push({ home:address(4,8,ZONE.R), job:address(10,10,ZONE.I) });
city.citizens.push({ home:address(17,4,ZONE.R), job:address(12,7,ZONE.I) });
city.citizens.push({ home:address(2,4,ZONE.R), job:address(7,2,ZONE.I) });
city.citizens.push({ home:address(3,21,ZONE.R), job:address(9,19,ZONE.I) });
city.citizens.push({ home:address(21,10,ZONE.R), job:address(20,2,ZONE.I) });
address(4,16,ZONE.C);
address(7,19,ZONE.I);
address(19,16,ZONE.C);
address(15,19,ZONE.C);
address(9,4,ZONE.C);
for (const [x,y] of [[4,10],[17,2],[4,4],[4,21],[19,10]]) driveway(city,at(x,y));
drivers(city);
for(const [x,y,v] of [[12,10,true],[10,4,true],[4,2],[8,21]]) {
  visitorStrip(city,at(x,y),v);
}
const original = JSON.stringify(city);
const street = createStreetLife(city);
const previous = new Map(), turns = new Set();
const range = { x0: 0, x1: 23, y0: 0, y1: 23 };
let crossed = false;
assert(street.list().length >= 3);
assert.deepEqual(new Set(street.list().map(c => c.model)), new Set(["saloon","taxi","van","lorry"]));
for (let frame = 0; frame < 3600; frame++) {
  street.update(1 / 60);
  const cars = street.list();
  for (const { id, road, pose, t } of cars) {
    const x = Math.round(pose.tx), y = Math.round(pose.ty);
    const publicRoad=onStreet(city,road,pose);
    assert(city.road[road.i] && !city.flooded[road.i]);
    const mask = [[x, y-1], [x+1, y], [x, y+1], [x-1, y]].reduce((bits, [a,b], d) =>
      bits | (city.road[at(a,b)] || road.parking?.anchor===at(a,b) ? 1 << d : 0), 0);
    if (publicRoad && !road.parking?.strip) assert(onRoad(mask, 8 + (pose.tx - x)*16, 8 + (pose.ty - y)*16), "left the road");
    const last = previous.get(id);
    if (last) assert(Math.hypot(pose.tx - last.tx, pose.ty - last.ty) < .04, "jump in route");
    previous.set(id, pose);
    turns.add(road.turn);
    for (const other of cars) if (other.id < id) {
      assert(Math.hypot(pose.tx - other.pose.tx, pose.ty - other.pose.ty) >= .25, "overlapping cars");
    }
    if (!crossed && city.road[road.i] === ROAD.BRIDGE && t > .25 && t < .75) {
      const items = [];
      street.append(items, range, 1, false, false);
      assert.equal(items.find(it => it.tx === pose.tx && it.ty === pose.ty).liftY, DECK_TOP);
      crossed = true;
    }
  }
}
assert(crossed);
assert.equal(turns.size, 4, "exercise straights, left, right and U-turns");
assert.equal(JSON.stringify(city), original, "simulation or random state changed");
city.road.fill(0);
street.refresh();
assert.equal(street.list().length, 0);

city.staff.fill(0);
const factory = art.building(ZONE.I, 2, 0);
const steam = [];
for (let i = 0; i < 64; i++) street.steam(steam, factory, i, i % 24, Math.floor(i / 24), 4);
assert.equal(steam.length, 0, "no workers");
city.staff.fill(1);
for (let i = 0; i < 64; i++) street.steam(steam, factory, i, i % 24, Math.floor(i / 24), 4);
assert(steam.length > 0 && steam.every(p => p.alpha < .45 && p.liftY >= 24));

// Real canvas path: the same frame stays still on pause and reduced motion.
// Analytical layers must draw identically with and without traffic.
installCanvas();
const motion = { matches: false };
globalThis.matchMedia = () => motion;
const w = createWorld({ seed: "Brookfield" });
const home = 33 * w.w + 6;
driveway(w,31*w.w+4);
w.zone[home] = ZONE.R;
w.klass[home] = CLASS.AFFLUENT;
w.occupants[home] = w.tier[home] = 1;
const job=33*w.w;
for (let i=0;i<=6;i++) w.road[32*w.w+i]=ROAD.ROAD;
w.zone[job]=ZONE.I; w.staff[job]=w.tier[job]=1;
visitorStrip(w,31*w.w);
w.citizens.push({home,job}); drivers(w);
const canvas = createCanvas(520, 320), renderer = createRenderer(canvas, w, art);
const [x, y] = toScreen(w.start.tx, w.start.ty);
function picture(dt, mode = "off", brush = "R") {
  renderer.draw({ x, y, zoom: 1 }, null, null, mode, 0, brush, dt);
  return Buffer.from(canvas.getContext("2d").getImageData(0, 0, 520, 320).data);
}
const start = picture(0);
assert.equal(renderer.tripsAt(home)[0].purpose, "Work");
assert(start.equals(picture(0)));
assert(!start.equals(picture(.25)));
motion.matches = true;
assert(picture(0).equals(picture(.25)));
motion.matches = false;
for (const layer of ["lv", "health", "crime"]) assert(picture(null, layer).equals(picture(.25, layer)));
assert(picture(null, "off", "farm").equals(picture(.25, "off", "farm")));
console.log("Street life passed: all models, every heading and scale, turns, spacing, bridges, road edits, steam, pause, reduced motion, overlays and simulation isolation.");
