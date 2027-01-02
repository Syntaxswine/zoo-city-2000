import assert from "node:assert/strict";
import { avenue } from "./crossing-town.mjs";
import { createStreetSpace, overlaps } from "../js/street-space.js";
import { createStreetLife } from "../js/street-life.js";
import { incidentStreet, accidentScenes, roadBodies } from "../js/street-crossings.js";
import { streetTime, MONTH } from "../js/sim/signals.js";
import { stateHash } from "../js/sim/save.js";
import { viewTile } from "../js/iso/rotation.js";

const {w,at}=avenue();
const space=createStreetSpace(w),dt=.05;
const pose=(tx,ty=30.18,angle=0)=>({tx,ty,angle,cos:Math.cos(angle),sin:Math.sin(angle)});
const clear={bodies:[],victims:new Set()};
const foot={legs:[],tx:20.93,ty:30.68,id:10001,citizen:10001};
space.start([foot],clear,dt);
assert(space.blocked(pose(20)),"give way to the pedestrian");
assert(!space.blocked(pose(20,29.82)),"the opposite lane stays clear");
assert(space.blocked(pose(20.6)),"do not back into the crossing");
space.start([{...foot,riding:true}],clear,dt);
assert(!space.blocked(pose(20)),"rail passengers are not standing in the lane");

// A resident stepping off the curb must wait outside a stationary truck.
const stopped=[{pose:pose(20)}],witness={...foot,tx:20.5,ty:30.93};
space.start([],clear,dt);
space.start([witness],clear,dt,stopped);
witness.ty=30.50;
space.start([witness],clear,dt,stopped);
assert(space.onFoot(witness).ty>30.34);
for(let k=0;k<6;k++)space.start([witness],clear,dt);
assert.equal(space.onFoot(witness).ty,30);

function service(target,obstacle=[],people=[]) {
  space.start(people,{...clear,bodies:obstacle},dt);
  const result=space.service("fire",target,[],dt);
  space.finish();
  return result;
}
// The service clock jumps a full block. It must still test the in-between
// lane, then follow the turn around the corner instead of cutting across.
assert.equal(service(pose(19)).tx,19);
const held=service(pose(21),[pose(20)]);
assert(held.tx>19 && held.tx<19.36);
assert(!overlaps(held,pose(20)));
const turn=pose(21,31,Math.PI/2);
const q=service(turn,[pose(20)]);
assert.deepEqual(q,held);
let moved;
for(let k=0;k<20;k++){
  moved=service(turn);
  if(moved.tx<21)assert.equal(moved.ty,30.18);
}
assert.equal(moved.ty,31);
space.start([],clear,dt);
assert(space.service("delivery",pose(20),[],dt));
assert.equal(space.service("ambulance",pose(20.42),[],dt),null);
space.finish();

// Use an incident from the preceding month so the animation must read
// the recorded clock without resampling the simulation or mutating it.
const street=createStreetLife(w);
const origins=street.list().filter(v=>v.run).map(v=>v.run.origin);
assert(origins.length>0);
const tile=at(20);
const first=MONTH-.04;
const hit={tile,at:first,
  car:{origin:origins[0],model:"lorry",speed:1.4,at:first+.62/1.4,from:tile-1},
  other:{origin:origins[1]??at(19),model:"saloon",speed:1.8,at:first-.18/1.8,from:tile-w.w}};
w.roadIncidents=[hit];
const before=stateHash(w);
const pair=roadBodies(w,hit,0);
assert(!overlaps(...roadBodies(w,hit,-.2)));
assert(overlaps(...pair,.001),"first bumper contact on the recorded lane");
assert(!overlaps(...roadBodies(w,hit,.7)),"separate after impact");
const fraction=.04,scene=incidentStreet(w,fraction).roads.find(r=>r.scene===hit);
assert(scene && scene.t>0);
street.update(dt,[],streetTime(w,fraction));
assert(!street.list().some(v=>v.run?.origin===origins[0]),"never draw two copies of the driver");
assert(street.roadCrashes().some(r=>r.scene===hit));
for(let turns=0;turns<4;turns++)for(const scale of [1,2,4]) {
  const items=[];
  accidentScenes(items,w,{x0:17,x1:23,y0:27,y1:33},turns,scale,fraction,true,[scene]);
  for (const p of scene.pair) {
    const [x,y]=viewTile(w,p.tx,p.ty,turns);
    assert.equal(items.filter(v=>v.sprite.name.startsWith("motor-"+p.car.model+"-") &&
      v.tx===x && v.ty===y).length,1);
  }
}
assert(!incidentStreet(w,1).roads.some(r=>r.scene===hit));
assert.equal(stateHash(w),before);
console.log("Street contact checks passed. Sidewalk waits, service queues, bends and recorded incidents in four views.");
