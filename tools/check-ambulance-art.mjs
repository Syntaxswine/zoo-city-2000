// node tools/check-ambulance-art.mjs
import assert from "node:assert/strict";
import { aidVehicle, aidMarker } from "../js/art/ambulance.js";
import { motorcar, HEADINGS } from "../js/art/motorcars.js";
import { ink, rasterize } from "../js/art/format.js";
import { duskTable } from "../js/art/dusk.js";

function margins({rows,name}) {
  assert.ok(!/[^.]/.test(rows[0]+rows.at(-1)), name+" clipped vertically");
  assert.ok(rows.every(r=>r[0]==="." && r.at(-1)==="."), name+" clipped horizontally");
}

// A detached mirror or beacon can pop in and out at oblique headings.
function connected({w,rows,name},size) {
  const data=rows.join(""), pending=[data.search(/[^.]/)], seen=new Uint8Array(data.length);
  let count=0;
  while(pending.length) {
    const i=pending.pop();
    if (seen[i] || data[i]===".") continue;
    count++;
    seen[i]=1;
    for(const j of [i-w,i,i+w]) pending.push(j-1,j,j+1);
  }
  assert.equal(count,size,name+" disconnected body");
}

function brightness(sprite,night,size) {
  const {data}=rasterize(sprite.rows,duskTable(night,true));
  let sum=0;
  for(let j=0;j<data.length;j+=4) sum+=data[j]+data[j+1]+data[j+2];
  return sum/(3*size);
}

let total=0;
for (const s of [1,2,4]) {
  const body=motorcar("saloon",0,s);
  const views=new Set();
  for (let h=0;h<HEADINGS;h++) for (const loaded of [false,true]) {
    const fleet=[];
    for (const kind of ["ambulance","cart"]) {
      const off=aidVehicle(kind,h,s,false,loaded), on=aidVehicle(kind,h,s,true,loaded);
      const size=ink(off.rows), values=[];
      for (const vehicle of [off,on]) {
        assert.equal(vehicle,aidVehicle(kind,h,s,+(vehicle===on),+loaded));
        assert.deepEqual([vehicle.w,vehicle.h,vehicle.anchor],[body.w,body.h,body.anchor]);
        assert.ok(vehicle.tags.includes("motorcar"));
        const pixels=vehicle.rows.join("");
        views.add(pixels);
        if (kind==="ambulance") assert.ok(pixels.includes("k") && pixels.includes("Z"));
        else assert.ok(pixels.includes("]") && pixels.includes(")"));
        values.push([brightness(vehicle,0,size),brightness(vehicle,1,size)]);
        total++;
      }
      margins(off);
      connected(off,size);
      // Flash the reflector, never the body shape or position.
      assert.equal(off.rows.join("").replace(/[^.]/g,"#"),on.rows.join("").replace(/[^.]/g,"#"));
      for (const day of [0,1]) assert.ok(values[1][day]>values[0][day],off.name+" lost its flash");
      fleet.push({size,values});
    }
    // Test the race at like headings, including the return trip. The
    // ambulance is both larger and brighter in the two lighting passes.
    const [van,cart]=fleet;
    assert.ok(cart.size<.8*van.size && cart.size>.48*van.size);
    for (const flash of [0,1]) for (const night of [0,1]) {
      assert.ok(van.values[flash][night]>cart.values[flash][night]+(night ? 12:25));
    }
  }
  assert.equal(views.size,HEADINGS*2*2*2,"identical heading, load or beacon");

  const a=aidMarker(s), b=aidMarker(s,true);
  assert.equal(aidMarker(s,1),b);
  assert.deepEqual(a.anchor,b.anchor);
  margins(a);
  margins(b);
  const [x,y]=a.anchor;
  // Only the high badge pulses. The seated figure remains still.
  assert.deepEqual(a.rows.slice(y-15*s),b.rows.slice(y-15*s));
  assert.ok(ink(a.rows.slice(y-15*s))>100*s*s);
  for (const night of [0,1]) {
    assert.ok(brightness(b,night,1)>brightness(a,night,1));
    for (const marker of [a,b]) {
      const {data,w}=rasterize(marker.rows,duskTable(night));
      const i=4*((y-21*s)*w+x);
      assert.ok(data[i+1]>170 && data[i+3]===255,"dim call badge");
    }
  }
}
assert.throws(()=>aidVehicle("unknown",0),RangeError);
console.log("Aid art passed for "+total+" vehicle states and six scene markers, day and dusk.");
