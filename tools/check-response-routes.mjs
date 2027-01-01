// node tools/check-response-routes.mjs
import assert from "node:assert/strict";
import { createWorld, CIVIC, ROAD, PART, TERRAIN, ZONE, siteTiles } from "../js/sim/world.js";
import { apply, undo } from "../js/sim/ops.js";
import { KNOBS } from "../js/sim/rules.js";
import { computeRoadDist, doorsOf } from "../js/sim/fields.js";
import { computeOcclusion, crossable } from "../js/sim/reach.js";
import { truckPath } from "../js/sim/refuse.js";
import { responseMap, responsePath, RESPONSE_RANGE } from "../js/sim/response-routes.js";

function district(size=64) {
  const w=createWorld({seed:"Responder",w:size,h:size}), at=(x,y)=>x+y*w.w;
  w.road.fill(0); w.terrain.fill(TERRAIN.GRASS); w.cash=25000;
  function road(x0,y0,x1,y1) {
    for (let x=x0;x<=x1;x++) for (let y=y0;y<=y1;y++) w.road[at(x,y)]=ROAD.ROAD;
  }
  function settle() { computeOcclusion(w); computeRoadDist(w); }
  return {w,at,road,settle};
}
function routes(w,map) {
  for (const [target,d] of [...map.roads,...map.lots]) {
    const path=responsePath(map,target);
    assert.ok(map.doors.includes(path[0]));
    assert.equal(path.length,d+1);
    assert.ok(d<=RESPONSE_RANGE);
    assert.equal(path.at(-1),w.road[target] ? target : map.curb.get(target));
    for (let k=0;k<path.length;k++) {
      const i=path[k], prev=path[k-1];
      assert.ok(w.road[i] && !w.flooded[i] && !w.rubble[i] && !w.burning[i]);
      assert.equal(map.roads.get(i),k);
      if (!k) continue;
      assert.equal(Math.abs(i%w.w-prev%w.w)+Math.abs(Math.floor(i/w.w)-Math.floor(prev/w.w)),1);
      assert.ok(crossable(w,prev,i));
    }
  }
}

assert.equal(RESPONSE_RANGE,24);
for (const kind of ["fire","police"]) {
  const {w,at,road,settle}=district(), site=at(5,7);
  road(2,10,32,10); road(5,6,7,6); road(14,14,24,14);
  w.road[at(12,10)]=ROAD.BRIDGE; w.terrain[at(12,10)]=TERRAIN.WATER;
  w.wall[at(13,10)]=1; w.rail[at(15,10)]=1;
  const before=JSON.stringify(w);
  const preview=responseMap(w,site);
  assert.equal(JSON.stringify(w),before,"a placement preview changed the simulation");
  assert.equal(preview.doors.length,6);
  settle();
  assert.ok(apply(w,{kind,tx:5,ty:7}).ok);
  const actual=responseMap(w,site);
  assert.deepEqual(actual,preview);
  assert.deepEqual(actual.doors,doorsOf(w,site));
  assert.equal(responseMap(w,at(7,9)),actual);
  assert.deepEqual(responsePath(actual,at(6,10)),[at(6,10)]);
  assert.deepEqual(responsePath(actual,at(31,10)),Array.from({length:25},(_,k)=>at(7+k,10)));
  assert.equal(responsePath(actual,at(32,10)),null);
  assert.equal(responsePath(actual,at(14,14)),null,"disconnected road used as frontage");
  assert.equal(actual.lots.get(at(31,13)),24);
  routes(w,actual);

  // A cut and undo take effect before the next tick. The old snapshot
  // can still be used to finish drawing the original journey.
  assert.ok(apply(w,{kind:"bulldoze",x0:16,x1:16,y0:10,y1:10}).ok);
  assert.equal(responsePath(responseMap(w,site),at(31,10)),null);
  assert.equal(responsePath(actual,at(31,10)).length,25);
  assert.ok(undo(w).ok);
  assert.deepEqual(responseMap(w,site),actual);
}

{
  const {w,at,road,settle}=district(), site=at(5,7), end=at(16,10);
  road(5,10,24,10); road(11,11,13,11); settle();
  const direct=responseMap(w,site);
  assert.equal(direct.roads.get(end),9);
  for (const hazard of [w.flooded,w.burning,w.rubble]) {
    hazard[at(12,10)]=1;
    const detour=responseMap(w,site);
    assert.equal(detour.roads.get(end),11);
    assert.ok(responsePath(detour,end).includes(at(12,11)));
    assert.equal(responsePath(detour,at(12,10)),null);
    routes(w,detour);
    hazard[at(12,11)]=1;
    assert.equal(responsePath(responseMap(w,site),end),null);
    hazard[at(12,10)]=hazard[at(12,11)]=0;
    assert.deepEqual(responseMap(w,site),direct);
  }
  w.flooded[at(7,10)]=1;
  assert.ok(!responseMap(w,site).doors.includes(at(7,10)));
}

{
  const {w,at,road,settle}=district(), site=at(2,7);
  road(2,10,25,10); settle();
  const anchor=at(14,2), near=at(14,4);
  assert.equal(responsePath(responseMap(w,site),anchor),null);
  // Only the far edge of the building sits within frontage reach.
  for (let y=0;y<3;y++) for (let x=0;x<3;x++) {
    const j=at(14+x,2+y);
    w.big[j]=x||y ? PART|x|y<<2 : 3;
    w.zone[j]=ZONE.R; w.tier[j]=3;
  }
  const shared=responseMap(w,site);
  assert.equal(shared.curb.get(anchor),at(14,10));
  for (const i of siteTiles(w,anchor)) assert.deepEqual(responsePath(shared,i),responsePath(shared,near));
  assert.equal(shared.lots.has(at(14,1)),false,"coverage relayed through a block");
  for (const hazard of [w.burning,w.flooded,w.rubble]) {
    hazard[anchor]=1;
    assert.equal(responsePath(responseMap(w,site),anchor).at(-1),at(14,10));
  }
  w.big.fill(0);
  assert.equal(responsePath(responseMap(w,site),anchor),null);
  const old=KNOBS.ROAD_REACH;
  try {
    KNOBS.ROAD_REACH=8;
    assert.equal(responsePath(responseMap(w,site),anchor).at(-1),at(14,10));
  } finally { KNOBS.ROAD_REACH=old; }
}

{
  const {w,at,road,settle}=district(), site=at(5,7);
  road(5,10,21,10);
  for (let x=0;x<w.w;x++) if (x!==13) w.wall[at(x,11)]=1;
  w.wall[at(13,10)]=1;
  settle();
  assert.ok(responsePath(responseMap(w,site),at(17,10)));
  assert.equal(responsePath(responseMap(w,site),at(13,11)),null,"sideways exit from a tunnel");
  w.wall[at(13,10)]=0; settle();
  assert.equal(responsePath(responseMap(w,site),at(13,11)).at(-1),at(13,10));
}

{
  const {w,at,road,settle}=district();
  road(0,0,0,0); road(63,1,63,1); road(0,2,0,2); settle();
  assert.deepEqual(responsePath(responseMap(w,at(1,0)),0),[0]);
  assert.equal(responsePath(responseMap(w,at(1,0)),at(63,1)),null,"wrapped a map edge");
  for (const a of [-1,at(63,62),at(0,64),at(20,20)]) {
    const map=responseMap(w,a);
    assert.equal(map.roads.size+map.lots.size,0);
  }
}

// Legacy one-tile stations retain their real footprint. Removing one
// changes a subsequent preview even without a road edit or a new tick.
{
  const {w,at,road,settle}=district(), station=at(5,3);
  road(5,10,20,10);
  settle();
  const preview=responseMap(w,station);
  assert.equal(preview.doors.length,3);
  w.civic[station]=CIVIC.POLICE;
  assert.equal(responseMap(w,station).doors.length,0);
  w.civic[station]=CIVIC.NONE;
  assert.deepEqual(responseMap(w,station),preview);
}

// Check each reachable road against the independent single-source
// truck search. The cheapest of all available station doors must win.
{
  const {w,at,road,settle}=district();
  for (let x=2;x<24;x++) for (let y=2;y<24;y++) {
    if ((x*3+y*2)%5<3 && !(x>=9 && x<=11 && y>=9 && y<=11)) w.road[at(x,y)]=ROAD.ROAD;
  }
  road(4,12,21,12); road(12,4,12,21);
  w.flooded[at(14,12)]=1;
  settle();
  const map=responseMap(w,at(9,9));
  assert.ok(map.doors.length>=6);
  for (let i=0;i<w.road.length;i++) if (w.road[i]) {
    const lengths=map.doors.map(j=>truckPath(w,j,i).length).filter(Boolean);
    const shortest=Math.min(...lengths);
    assert.equal(responsePath(map,i)?.length,shortest<=RESPONSE_RANGE+1 ? shortest : undefined);
  }
}

// A repeatable workload rather than a machine-specific timing gate.
{
  const {w,at,road,settle}=district(128);
  for (let i=0;i<128;i+=5) { road(i,0,i,127); road(0,i,127,i); }
  settle();
  const anchors=[];
  for (let y=26;y<=101;y+=5) for (let x=26;x<=101;x+=5) anchors.push(at(x,y));
  const t0=performance.now();
  for (const a of anchors) responseMap(w,a);
  const t1=performance.now(), site=anchors.at(-1), hit=responseMap(w,site);
  for (let i=0;i<1000;i++) assert.equal(responseMap(w,site),hit);
  const t2=performance.now();
  console.log("Response routes passed. "+anchors.length+" previews in "+(t1-t0).toFixed(1)+
    " ms, 1,000 cached inspections in "+(t2-t1).toFixed(1)+" ms.");
}
