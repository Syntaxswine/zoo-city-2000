import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { Worker } from "node:worker_threads";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { surface, pixels } from "./graphics.mjs";
import { inspect, menus, operation, preview, summary } from "./game.mjs";
import { createCity } from "../js/sim/world.js";
import { apply } from "../js/sim/ops.js";
import { load, save, stateHash } from "../js/sim/save.js";
import { tick } from "../js/sim/tick.js";
import { createRenderer } from "../js/render.js";
import { art } from "../js/art/index.js";
import { toScreen } from "../js/iso/iso.js";
import { computeFields, recountRosters } from "../js/sim/fields.js";

test("native pixels are BGRX and repeatable", () => {
  const c = surface(4,4), g = c.getContext("2d");
  g.fillStyle = "#123456";
  g.fillRect(0,0,4,4);
  assert.deepEqual([...pixels(c).subarray(0,3)], [0x56,0x34,0x12]);
  assert.deepEqual([...c.data().subarray(0,3)], [0x12,0x34,0x56]);
});

test("reusing the desktop ground produces the same pixels as a fresh paint", () => {
  const w = createCity({seed:"Orchard",size:64});
  computeFields(w);
  recountRosters(w);
  const i = w.terrain.findIndex((v,i)=>!v && i>1320 && i%64>15 && i%64<48 && !w.road[i] && !w.rail[i]);
  const [x,y] = toScreen(i%64,Math.floor(i/64));
  const camera = {x,y,turns:0,zoom:1};
  const views = [false,true].map(reuseGround=>{
    const canvas=surface(380,260);
    const renderer=createRenderer(canvas,w,art,{reuseGround});
    return () => {
      renderer.invalidate();
      renderer.draw(camera,null,null,"off",0);
      return pixels(canvas);
    };
  });
  function compare() {
    const a=views[0](), b=views[1]();
    assert.ok(a.equals(b),"desktop and reference renders must match");
    return b;
  }
  const first=compare();
  assert.ok(first.equals(compare()));
  w.flooded[i]=1;
  assert.ok(!first.equals(compare()));
  w.flooded[i]=0;
  w.road[i]=1;
  const road=compare();
  assert.ok(!first.equals(road));
  w.traffic[i]=200;
  compare();
  camera.x+=18;
  compare();
  camera.turns=1;
  compare();
  camera.zoom=.5;
  compare();
});

test("Windows construction and charter use the live game rules", () => {
  const w = createCity({seed:"Willow Bend", campaign:true});
  const items = menus(w).flatMap(section=>section.tools);
  assert.ok(items.find(t=>t.id==="R" && t.density===3).locked);
  assert.equal(items.find(t=>t.id==="R" && t.density===1).locked,"");
  const road = operation(w,"road",1,[20,22],[24,22]);
  assert.equal(road.tiles.length,5);
  assert.equal(preview(w,[24,22],road).hover.drag.tiles.length,5);
  assert.equal(operation(w,"market",3,[5,5],[5,5]).density,1);
  assert.equal(operation(w,"R",3,[2,4],[3,5]).density,3);
  assert.equal(operation(w,"inspect",1,[3,4],[3,4]),null);
});

test("a browser export, edits, a month and a disk save match the original simulation", async t => {
  const dir = mkdtempSync(join(tmpdir(),"Zoo City test "));
  const worker = new Worker(new URL("./city.mjs",import.meta.url));
  t.after(async () => {
    await worker.terminate();
    rmSync(dir,{recursive:true,force:true});
  });
  async function request(data) {
    const response = once(worker,"message");
    worker.postMessage(data);
    return (await response)[0];
  }
  const fresh = await request({type:"new",seed:"Willow Bend",size:128,campaign:true});
  assert.equal(fresh.view.w,128);
  assert.ok(summary(fresh.view).goals.length);
  const source = join(dir,"browser.json"), target = join(dir,"café.json");
  const json = save(createCity({seed:"Canal City",size:64}));
  writeFileSync(source,json);
  const w = load(json);
  const first = await request({type:"open",path:source});
  assert.equal(first.view.w,64);
  const i = w.terrain.findIndex((v,i)=>!v && !w.road[i] && !w.rail[i]);
  const tile = [i%64,Math.floor(i/64)];
  const op = operation(w,"road",1,tile,tile);
  assert.ok(apply(w,op).ok);
  const build = await request({type:"edit",op});
  assert.equal(build.view.cash,w.cash);
  assert.equal(inspect(build.view,tile).name.split(" ")[0],"Road");
  const undone = await request({type:"undo"});
  assert.equal(undone.view.cash,first.view.cash);
  assert.ok((await request({type:"edit",op})).view);
  tick(w);
  const result = await request({type:"step"});
  assert.equal(result.view.tick,w.tick);
  assert.ok((await request({type:"open",path:target})).error);
  assert.equal((await request({type:"save",path:target})).tick,w.tick);
  assert.equal(readFileSync(source,"utf8"),json);
  assert.equal(stateHash(load(readFileSync(target,"utf8"))),stateHash(w));
});

test("window commands paint, build, change the view, save and reopen", {timeout:45000}, async t => {
  const dir = mkdtempSync(join(tmpdir(),"Zoo City window "));
  const path = join(dir,"Riverside.json");
  const engine = new Worker(new URL("./engine.mjs",import.meta.url),{stdin:true,stdout:true});
  const output = engine.stdout[Symbol.asyncIterator]();
  t.after(async () => {
    engine.stdin.end();
    await engine.terminate();
    rmSync(dir,{recursive:true,force:true});
  });
  let bytes = Buffer.alloc(0);
  async function read(n) {
    while (bytes.length < n) {
      const next = await output.next();
      assert.equal(next.done,false);
      bytes = Buffer.concat([bytes,next.value]);
    }
    const result = bytes.subarray(0,n);
    bytes = bytes.subarray(n);
    return result;
  }
  async function send(...events) {
    const width=480, height=320;
    let result;
    do {
      engine.stdin.write(JSON.stringify({width,height,events})+"\n");
      const length = (await read(4)).readUInt32LE(0);
      result = JSON.parse((await read(length)).toString());
      assert.equal(result.error,undefined);
      if (result.bytes) {
        assert.equal(result.bytes,width*height*4);
        await read(result.bytes);
      }
      events=[];
      if (result.pending) await wait(10);
    } while (result.pending);
    return result;
  }
  const settings = {seed:"Riverside",size:64};
  const initial = await send({type:"new",...settings});
  assert.ok(initial.paused);
  assert.equal(initial.city.tick,0);
  assert.equal((await send()).bytes,0);
  const ref = createCity(settings);
  const i=ref.terrain.findIndex((v,i)=>!v && i>1100 && i%64>12 && i%64<49 && !ref.rail[i] && !ref.road[i]);
  const cursor={x:240,y:160};
  const built = await send({type:"visit",x:i%64,y:i>>6},{type:"tool",id:"road"},
    {type:"down",...cursor},{type:"up",...cursor});
  assert.ok(built.changed);
  assert.notEqual(built.city.cash,initial.city.cash);
  assert.match(built.info.name,/^Road /);
  const night=await send({type:"light",value:"night"},{type:"rotate",value:1},{type:"layer",value:"water"});
  assert.equal(night.light,"night");
  assert.equal(night.rotation,1);
  assert.equal(night.layer,"water");
  assert.equal((await send({type:"step"})).city.tick,1);
  const saved=await send({type:"save",path});
  assert.ok(saved.saved);
  assert.equal(saved.changed,false);
  assert.equal(load(readFileSync(path,"utf8")).road[i],1);
  const opened=await send({type:"open",path});
  assert.equal(opened.city.tick,1);
  assert.ok(opened.paused);
  assert.equal(opened.layer,"off");
});
