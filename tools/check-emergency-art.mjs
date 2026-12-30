// node tools/check-emergency-art.mjs
import assert from "node:assert/strict";
import { emergencyNozzle, emergencyVehicle, fireEffect } from "../js/art/emergency.js";
import { HEADINGS, motorcar } from "../js/art/motorcars.js";
import { rasterize } from "../js/art/format.js";
import { duskTable } from "../js/art/dusk.js";
import { TO_X, TO_Y } from "../js/art/solid.js";

// No isolated fragments on the radio whip, mirrors or equipment. An
// empty border also catches a clipped bumper or ladder at an oblique view.
function silhouette(sprite) {
  const { w, h, rows, name } = sprite;
  const ink = rows.join("");
  const first = ink.search(/[^.]/);
  assert.ok(first >= 0, name);
  const seen = new Uint8Array(ink.length);
  const pending = [first];
  let count = 0;
  while (pending.length) {
    const i = pending.pop();
    if (seen[i] || ink[i] === ".") continue;
    assert.ok(i>w && i<(h-1)*w && i%w && i%w<w-1, name+" clipped");
    count++;
    seen[i] = 1;
    for (const row of [-w,0,w]) pending.push(i+row-1, i+row, i+row+1);
  }
  assert.equal(count, ink.replaceAll(".","").length, name+" disconnected detail");
}

let pairs = 0;
for (const kind of ["police","fire"]) for (const scale of [1,2,4]) {
  const views = new Set();
  const cab = motorcar(kind==="police" ? "saloon" : "tipper-empty", 0, scale);
  for (let h=0; h<HEADINGS; h++) {
    const a = emergencyVehicle(kind,h,scale,false);
    const b = emergencyVehicle(kind,h,scale,true);
    assert.equal(emergencyVehicle(kind,h,scale,0),a);
    assert.equal(emergencyVehicle(kind,h,scale,1),b);
    assert.deepEqual([a.w,a.h,a.anchor],[cab.w,cab.h,cab.anchor]);
    assert.deepEqual([b.w,b.h,b.anchor],[a.w,a.h,a.anchor]);
    assert.ok(a.tags.includes("motorcar"));
    silhouette(a);
    const ink = a.rows.join("");
    views.add(ink);
    assert.ok(ink.includes("0") && ink.includes(kind==="police" ? "Z" : "]"));
    for (const dusk of [0,1]) {
      const tint = duskTable(dusk,true);
      const off = rasterize(a.rows,tint).data, on = rasterize(b.rows,tint).data;
      let light = 0;
      for (let i=0; i<off.length; i+=4) {
        assert.equal(on[i+3],off[i+3],a.name+" changed silhouette on flash");
        light += on[i] + on[i+1] + on[i+2] - off[i] - off[i+1] - off[i+2];
      }
      assert.ok(light>0,a.name+" beacon failed at dusk "+dusk);
    }
    if (kind==="fire") {
      const {dx,dy,height}=emergencyNozzle(h);
      const q=emergencyNozzle((h+HEADINGS/4)%HEADINGS);
      assert.ok(Math.abs(q.dx+dy)<1e-10 && Math.abs(q.dy-dx)<1e-10);
      assert.equal(q.height,height);
      const x=Math.round(a.anchor[0]+scale*TO_X(16*dx,16*dy));
      const y=Math.round(a.anchor[1]+scale*TO_Y(16*dx,16*dy,height));
      const near=a.rows.slice(y-1,y+2).map(row=>row.slice(x-1,x+2)).join("");
      assert.match(near,/[^.]/,a.name+" detached jet");
    }
    pairs++;
  }
  assert.equal(views.size,HEADINGS);
}
console.log("Emergency art passed for "+pairs+" heading, body and scale combinations in both beacon states at noon and dusk.");

// The anchor cannot jump when the stream reaches the roof. Both loops
// need eight distinct frames, a clear margin and a predictable footprint.
for (const scale of [1,2,4]) for (const steam of [false,true]) {
  const loop = new Set();
  for (let i=0;i<8;i++) {
    const effect = fireEffect(i,scale,steam);
    assert.equal(effect,fireEffect(i+8,scale,steam));
    assert.deepEqual(effect.anchor,fireEffect(0,scale).anchor);
    const [x,y]=effect.anchor, rows=effect.rows;
    assert.equal(x*2+1,effect.w);
    assert.ok(rows.every(row=>row.startsWith(".") && row.endsWith(".")));
    assert.ok(!/[^.]/.test(rows[0]+rows.at(-1)));
    const ink=rows.join("");
    loop.add(ink);
    const area=ink.replaceAll(".","").length/(scale*scale);
    if (steam) {
      assert.doesNotMatch(ink,/[089v-]/);
      assert.match(ink,/[&*(]/);
      assert.ok(area>45 && area<170);
    } else {
      assert.ok(area>180 && area<340);
      assert.match(rows[y-2*scale][x],/[89v-]/);
      assert.match(rows.slice(0,y-19*scale).join(""),/[>W3X]/);
      assert.match(ink,/0/);
    }
  }
  assert.equal(loop.size,8);
}
console.log("Roof flames and steam passed for 48 frames across all three detail levels.");
