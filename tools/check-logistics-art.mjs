// node tools/check-logistics-art.mjs
import assert from "node:assert/strict";
import { art } from "../js/art/index.js";
import { logisticsVehicle, logisticsPatch } from "../js/art/logistics.js";
import { HEADINGS } from "../js/art/motorcars.js";
import { buildingView } from "../js/art/building-view.js";
import { paintedPlan, paintArchitecture } from "../js/art/paint.js";
import { RECIPES } from "../js/art/solid.js";
import { duskTable } from "../js/art/dusk.js";

import { parkedAt } from "../js/goods-traffic.js";
import { CIVIC } from "../js/sim/world.js";

const scales = [1,2,4];
function checkFleet(kind,scale) {
  const views = new Set();
  for (let angle=0; angle<HEADINGS; angle++) {
    const model = logisticsVehicle(kind,angle,scale);
    assert.equal(model,logisticsVehicle(kind,angle,scale));
    assert.ok(model.tags.includes("motorcar"));
    const rows = model.rows, ink = rows.join("");
    assert.ok(ink.includes(kind==="delivery" ? "v" : "~"), model.name);
    assert.ok(ink.split("0").length-1 < 4*scale*scale, model.name+" excessive tail lights");
    assert.ok(new Set(ink).size>=10,model.name);
    assert.ok(!/[^.]/.test(rows[0]+rows.at(-1)), model.name+" clipped vertically");
    assert.ok(rows.every(r=>r[0]==="." && r.at(-1)==="."), model.name+" clipped horizontally");
    views.add(ink);
    const shadow = logisticsPatch(kind,angle,scale);
    assert.equal(shadow.rows[shadow.anchor[1]][shadow.anchor[0]],"+");
    // The longer truck must cast its light beyond the hood even when
    // viewed from behind, where the corresponding sprite is foreshortened.
    const beam = logisticsPatch(kind,angle,scale,true);
    const a = 2*Math.PI*angle/HEADINGS;
    const u = (kind==="delivery" ? 7.5 : 11.5)*scale;
    const x = beam.anchor[0]+Math.round(2*u*(Math.cos(a)-Math.sin(a)));
    const y = beam.anchor[1]+Math.round(u*(Math.sin(a)+Math.cos(a)));
    assert.notEqual(beam.rows[y][x],".", model.name+" headlamps");
  }
  assert.equal(views.size,HEADINGS);
}

// Trace the first vehicle outside the dock, before testing against the
// canopy or other buildings. Rotation must reveal the actual other end
// of the truck, with the same body and trim as its on-road counterpart.
function checkParked(spot,kind,turn,scale) {
  const car = logisticsVehicle(kind,(turn+1)*HEADINGS/4%HEADINGS,scale);
  const a = (spot.a0+spot.a1)/2, b = (spot.b0+spot.b1)/2;
  for (let y=0; y<car.h; y++) for (let x=0; x<car.w; x++) {
    const h = a-b+(x-car.anchor[0])/(2*scale);
    const Y = a+b-spot.c0+(y-car.anchor[1])/scale;
    const hit = spot.faces.trace(h,Y,x,y);
    assert.equal(hit?.key ?? ".", car.rows[y][x], car.name+" parked");
    if (hit) assert.ok(Number.isFinite(hit.depth) && hit.depth>=Y);
  }
}

for (const [kind,side,count] of [["delivery",3,1],["warehouse",9,10]]) {
  for (const scale of scales) checkFleet(kind,scale);
  const fleet=side===3 ? 1 : 12;
  const w={w:16,civic:[side===3 ? CIVIC.DELIVERY : CIVIC.WAREHOUSE],
    goods:{runs:Array.from({length:fleet},(_,i)=>({kind,hub:0,path:[0,1,2],progress:0,next:2,lag:i*.08}))}};
  const range={x0:0,y0:0,x1:15,y1:15};
  assert.equal(parkedAt(w,1,range).size,0);
  const working=parkedAt(w,.95,range).get(0);
  assert.equal(RECIPES.get(working).boxes.filter(b=>b.faces.traceAt).length,side===3?0:4);
  if (side===9) {
    assert.equal(parkedAt(w,.1,range).size,0);
    const midway=parkedAt(w,.68,range).get(0);
    assert.equal(RECIPES.get(midway).boxes.filter(b=>b.faces.traceAt).length,7);
  }
  const base = art.civic(kind,side);
  assert.equal(base.name,"civic-"+kind+"-"+side+"x"+side);
  const views = new Set();
  for (let turn=0;turn<4;turn++) {
    const site = buildingView(base,turn), source = RECIPES.get(site);
    views.add(site.rows.join(""));
    for (const p of source.boxes) {
      assert.ok(p.a0>=0 && p.b0>=0 && p.a1<=16*side && p.b1<=16*side, site.name);
    }
    assert.ok(art.shadow(site,{painted:true}).rows.some(r=>/[^.]/.test(r)));
    for (const scale of scales) {
      const spots = paintedPlan(source,scale).boxes.filter(b=>b.faces.traceAt);
      assert.equal(spots.length,count);
      checkParked(spots[0],kind,turn,scale);
    }
    const scale = [4,1,2,4][turn], night = turn%2;
    if (scale>1) assert.deepEqual(art.hires(site,scale).footprint,site.footprint);
    const img = paintArchitecture(site,scale,duskTable(night,true),night);
    assert.equal(img.data.length,img.w*img.h*4);
    assert.ok(img.data.some((value,i)=>i%4===3 && value===255));
  }
  assert.equal(views.size,4);
}
console.log("Logistics art passed for both fleets, all headings and scales, four site views, shadows and night lighting.");
