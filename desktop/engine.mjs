import { surface, pixels } from "./graphics.mjs";
import { Worker } from "node:worker_threads";
import { createInterface } from "node:readline";
import { art } from "../js/art/index.js";
import { createRenderer } from "../js/render.js";
import { createWalkers } from "../js/walkers.js";
import { createDaylight } from "../js/daylight.js";
import { toScreen, toWorld, HALF_H } from "../js/iso/iso.js";
import { orientCamera, viewTile, worldTile } from "../js/iso/rotation.js";
import { fitCamera, restoreCamera, zoomCamera } from "../js/iso/zoom.js";
import { KNOBS } from "../js/sim/rules.js";
import { TOOL_BY_ID } from "../js/tools.js";
import { menus, operation, preview, inspect, summary } from "./game.mjs";

const worker = new Worker(new URL("./city.mjs", import.meta.url));
const canvas = surface(1,1);
const light = createDaylight();
let w, renderer, walkers, camera;
let paused = true, speed = 1, layer = "off", mist = true;
let tool = "inspect", density = 1, pin, pointer, anchor;
let last = performance.now(), fraction = 0, pending = 0, replacing = false;
let dirty = false, changed = false, stepMs = 0;
let published = {};

function submit(command) {
  if (command.type === "new" || command.type === "open") {
    paused = replacing = true;
    anchor = null;
  }
  pending++;
  worker.postMessage(command);
}

function centre(x,y) {
  [camera.x, camera.y] = toScreen(...viewTile(w,x,y,camera.turns));
  camera.y += HALF_H;
}

function startingView() {
  camera = {turns:0, zoom:1};
  if (w.greatWork) {
    const i = w.greatWork.site;
    centre(i % w.w + 6, Math.floor(i / w.w) + 6);
  } else if (w.citizens.some(c => c.home >= 0)) {
    const i = w.citizens.find(c => c.home >= 0).home;
    centre(i % w.w, Math.floor(i / w.w));
  } else {
    const {tx,ty} = w.start;
    centre(tx + 3*Math.sign(w.w/2 - tx),ty + 3*Math.sign(w.h/2 - ty));
  }
}

worker.on("message", ({type,view,reset,error,message,ms}) => {
  pending--;
  if (type === "new" || type === "open") replacing = false;
  if (message) published.message = message;
  if (error) {
    paused = true;
    published.error = error;
    return;
  }
  if (type === "save") {
    published.saved = true;
    changed = false;
  }
  if (!view) return;
  if (type === "step") stepMs = ms;
  if (view.events.choice) paused = true;
  const previous = w?.flags.campaign?.chapter;
  if (reset) {
    w = view;
    paused = true;
    speed = 1;
    fraction = 0;
    pin = pointer = anchor = null;
    tool = "inspect";
    layer = "off";
    startingView();
    if (!renderer) {
      renderer = createRenderer(canvas, w, art, {reuseGround:true});
      walkers = createWalkers(w);
    } else {
      renderer.setWorld(w);
      walkers.setWorld(w);
    }
    renderer.setMist(mist);
    published.reset = true;
  } else {
    // The painter and walkers retain the root object across notifications.
    for (const key of Object.keys(w)) if (!(key in view)) delete w[key];
    Object.assign(w,view);
    renderer.invalidate();
  }
  walkers.notify();
  changed = !reset;
  dirty = true;
  if (reset || w.flags.campaign?.chapter !== previous) published.menus = menus(w);
  published.city = summary(w);
  published.atlas = atlas();
});

// North-up overview. Rotation of the main view is independent of navigation.
function atlas() {
  const data = Buffer.alloc(w.w*w.h*4);
  for (let i=0;i<w.w*w.h;i++) {
    const rgb = w.burning[i] ? 0xdb382a : w.road[i] ? 0xfff5d2 : w.rail[i] ? 0x343e3e :
      w.terrain[i] === 1 || w.flooded[i] ? 0x478d98 : w.civic[i] ? 0x945034 :
      w.zone[i] ? [0,0x235849,0x355678,0xe79732,0x9d5140][w.zone[i]] :
      w.terrain[i] === 2 ? 0x60814a : 0xb2bf79;
    data.writeUInt32LE(rgb,i*4);
  }
  return data.toString("base64");
}

const pick = () => pointer && renderer.pick(pointer[0],pointer[1],camera);
function input(e) {
  if (e.type === "new" || e.type === "open") { submit(e); return; }
  if (!w || replacing) return;
  const {width,height} = canvas;
  dirty = true;
  switch(e.type) {
    case "pause": paused = w.events.choice ? true : (e.value ?? !paused); break;
    case "speed": if ([1,3,10].includes(e.value)) speed = e.value; break;
    case "step": if (paused && !w.events.choice && !pending) {fraction = 0; submit(e);} break;
    case "light": light.setMode(e.value || light.next); break;
    case "mist": mist = !mist; renderer.setMist(mist); break;
    case "layer": layer = e.value; break;
    case "pan":
      if (camera.fit) break;
      camera.x -= e.dx/camera.zoom;
      camera.y -= e.dy/camera.zoom;
      break;
    case "zoom": zoomCamera(camera,e.value,width,height,e.x,e.y,w); break;
    case "rotate": orientCamera(camera,w,camera.turns+e.value); break;
    case "fit": if (!restoreCamera(camera)) fitCamera(camera,w,width,height); break;
    case "visit":
      restoreCamera(camera);
      centre(e.x,e.y);
      break;
    case "tool":
      if (!Object.hasOwn(TOOL_BY_ID,e.id)) break;
      tool = e.id;
      density = e.density === 3 ? 3 : 1;
      pin = anchor = null;
      break;
    case "leave": pointer = null; break;
    case "cancel": pointer = anchor = null; break;
    case "move": case "down": case "up": {
      pointer = [e.x,e.y];
      const tile = pick();
      if (e.type === "down") anchor = tile;
      if (e.type === "up") {
        if (tool === "inspect") pin = tile;
        else if (anchor && tile) {
          const op = operation(w,tool,density,anchor,tile,e.shift);
          if (op) submit({type:"edit",op});
        }
        anchor = null;
      }
      break;
    }
    case "save": case "edit": case "undo": submit(e); break;
  }
}

function frame({width,height,events}) {
  const resized = width !== canvas.width || height !== canvas.height;
  canvas.clientWidth = width;
  canvas.clientHeight = height;
  if (resized && renderer) { renderer.resize(); dirty = true; }
  for (const event of events) input(event);
  const now = performance.now(), dt = Math.max(0, Math.min(.25,(now-last)/1000));
  last = now;
  if (!w || replacing) return {};
  const status = {paused,speed,tool,layer,light:light.mode,mist,rotation:camera.turns};
  if (paused && !dirty) return status;
  if (!paused) {
    // A slow machine slows game time. Never enqueue months behind an in-flight
    // step or a file operation, and never repay time spent minimized.
    // Preserve the fraction of a month that elapsed while the last image
    // was being painted. At most one additional month can ever be due.
    fraction = Math.min(2, fraction + dt * speed/KNOBS.MONTH_SECONDS);
    if (fraction >= 1 && !pending) {
      fraction -= 1;
      submit({type:"step"});
    }
    light.advance(dt);
  }
  renderer.setSky(light.sky);
  if (camera.fit) fitCamera(camera,w,width,height);
  else {
    camera.x = Math.max(toScreen(0,w.h)[0],Math.min(toScreen(w.w,0)[0],camera.x));
    camera.y = Math.max(0,Math.min(toScreen(w.w,w.h)[1],camera.y));
  }
  const tile = pick();
  const op = operation(w,tool,density,anchor || tile,tile);
  const {hover,text} = preview(w,tile,op,pin);
  const progress = Math.min(1,fraction);
  walkers.update(paused ? 0 : dt*Math.min(speed,3),renderer.viewportTiles(),progress*KNOBS.MONTH_SECONDS);
  const start = performance.now();
  renderer.draw(camera,hover,walkers,layer,dt,tool === "inspect" ? null : tool,
    paused ? 0 : dt*Math.min(speed,1.6),progress);
  const buffer = pixels(canvas);
  dirty = false;
  const centreTile = worldTile(w,...toWorld(camera.x,camera.y),camera.turns,0);
  return {...status, buffer, width, height, centreTile, zoom:camera.fit ? "Fit" : camera.zoom+"×",
    info:inspect(w,pin || tile),text,renderMs:performance.now()-start};
}

// Single in-flight request. A UTF-8 JSON line in, then a little-endian length,
// JSON metadata and (only for a changed frame) tightly packed BGRX pixels out.
const requests = createInterface({input:process.stdin});
requests.on("line", line => {
  let result;
  try {
    result = frame(JSON.parse(line));
  } catch (err) {
    paused = true;
    dirty = false;
    console.error(err);
    result = {error:err.message,paused};
  }
  const {buffer,...fields} = result;
  const header = Buffer.from(JSON.stringify({...published,...fields,pending,changed,stepMs,bytes:buffer?.length || 0}));
  published = {};
  const length = Buffer.alloc(4);
  length.writeUInt32LE(header.length);
  process.stdout.write(length);
  process.stdout.write(header);
  if (buffer) process.stdout.write(buffer);
});
requests.on("close", () => worker.terminate());
process.stdout.on("error", () => requests.close());
