// node tools/check-zoom.mjs
import assert from "node:assert/strict";
import { fitCamera, restoreCamera, zoomCamera } from "../js/iso/zoom.js";
import { mapBounds } from "../js/iso/iso.js";
import { createCity } from "../js/sim/world.js";
import { stateHash } from "../js/sim/save.js";
import { art } from "../js/art/index.js";
import { installCanvas, createCanvas } from "./headless-canvas.mjs";

installCanvas();
await import("../js/sim/ops.js");
await import("../js/sim/tick.js");
const { createRenderer } = await import("../js/render.js");

for (const size of [64, 128]) {
  const world = createCity({ seed:"Brookfield", size });
  const hash = stateHash(world);
  const start = { x:-160, y:640, zoom:1 };
  const c = { ...start };
  for (const z of [.5, .25]) {
    assert(zoomCamera(c, -1, 886, 738, undefined, undefined, world));
    assert.equal(c.zoom, z);
  }
  const prior = { ...c };
  assert(zoomCamera(c, -1, 886, 738, undefined, undefined, world));
  assert.deepEqual(c.fit, prior);
  assert(!zoomCamera(c, -1, 886, 738, undefined, undefined, world));
  const bounds = mapBounds(size, size);
  for (const [width,height] of [[886,738], [1440,738], [390,634], [628,262], [3600,1700]]) {
    fitCamera(c, world, width, height);
    assert.deepEqual(c.fit, prior, "resizing must preserve the return point");
    assert(c.zoom > 0 && c.zoom * bounds.width < width && c.zoom * bounds.height < height);
    assert.equal(c.x, 0);
    assert.equal(c.y, bounds.height / 2);
  }
  assert(restoreCamera(c));
  assert.deepEqual(c, prior);
  assert(!restoreCamera(c));
  for (const point of [[undefined,undefined], [4,4]]) {
    fitCamera(c, world, 886, 738);
    assert(zoomCamera(c, 1, 886, 738, ...point, world));
    assert.deepEqual(c, prior, "button or wheel outside the map lost the previous district");
  }
  fitCamera(c, world, 886, 738);
  const anchor = () => [c.x + 33 / c.zoom, c.y - 24 / c.zoom];
  const target = anchor();
  zoomCamera(c, 1, 886, 738, 476, 345, world);
  anchor().forEach((n,i) => assert(Math.abs(n - target[i]) < 1e-9));
  Object.assign(c, prior);
  // A very wide screen can already contain a Classic city at ¼×.
  zoomCamera(c, 1, 1600, 900);
  zoomCamera(c, -1, 1600, 900, undefined, undefined, world);
  assert.equal(!!c.fit, size === 64);
  if (c.fit) restoreCamera(c);

  const canvas = createCanvas(390,634);
  const renderer = createRenderer(canvas,world,art);
  const render = () => renderer.draw(c,null,null,"off",0);
  const pixels = () => Buffer.from(canvas.getContext("2d").getImageData(0,0,390,634).data);
  for (const zoom of [1, .5, .25]) {
    c.zoom = zoom;
    render();
    const [x,y] = renderer.tileToScreen(17,22);
    assert.deepEqual(renderer.pick(x,y,c), [17,22]);
  }
  const before = pixels();
  fitCamera(c,world,390,634);
  render();
  const day = pixels();
  assert(!day.equals(before));
  const k = size - 1;
  for (const tile of [[0,0],[k,0],[0,k],[k,k],[13,24]]) {
    const [x,y] = renderer.tileToScreen(...tile);
    assert(x > 0 && y > 0 && x < 390 && y < 634);
    assert.deepEqual(renderer.pick(x,y), tile);
  }
  assert.equal(renderer.pick(0,0), null);
  renderer.setDusk(1);
  render();
  assert(!day.equals(pixels()), "night must refresh Fit");
  renderer.setDusk(0);
  render();
  assert(day.equals(pixels()), "return to cached daylight");
  renderer.invalidate();
  render();
  assert(day.equals(pixels()), "rebuild changed the survey");
  restoreCamera(c);
  render();
  assert(before.equals(pixels()), "returning from Fit changed the neighborhood");
  assert.equal(stateHash(world),hash);
}
console.log("Wide zoom and Fit passed for Classic and Large.");
