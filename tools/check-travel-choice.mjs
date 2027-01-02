// One street, two shops. The closest door is not the closest journey.
import assert from "node:assert/strict";
import {createWorld,ROAD,TERRAIN,ZONE} from "../js/sim/world.js";
import {computeRoadDist,computeStationDoors,commutePath,commuteTime,rides,RIDE} from "../js/sim/fields.js";
import {replanStale} from "../js/sim/citizens.js";
import {strollPath} from "../js/sim/walks.js";
import {apply} from "../js/sim/ops.js";
import {motorGrid,motorTrips} from "../js/motor-trips.js";
import {driveway,visitorStrip} from "./parking-fixture.mjs";

const w=createWorld({seed:"Market Street",w:64,h:64});
const at=(x,y=20)=>x+y*w.w;
w.road.fill(0); w.rail.fill(0); w.terrain.fill(TERRAIN.GRASS);
for(let x=2;x<=60;x++) w.road[at(x)]=ROAD.ROAD;
const home=at(5,21), near=at(10,21), far=at(41,21), arrival=at(38,21);
w.zone[home]=ZONE.R;
w.occupants[home]=w.tier[home]=1;
for(const lot of [near,far]) {
  w.zone[lot]=ZONE.C;
  w.tier[lot]=w.staff[lot]=w.maxTier[lot]=1;
}
const fox={id:1,home,job:-1,species:"fox",born:-360};
w.citizens.push(fox);
driveway(w,at(6,21));
visitorStrip(w,arrival);
function journey(loads) {
  computeRoadDist(w);
  computeStationDoors(w);
  const {exits,step}=motorGrid(w);
  const planner=motorTrips(w,exits,step);
  const origin=planner.queue.find(s=>s.i===home);
  return origin && planner.plan(origin,new Set(),false,loads);
}
const shopping=journey();
assert.deepEqual([shopping.destination,shopping.walkSteps,shopping.purpose],[far,2,"Shopping"]);
assert.equal(shopping.stop,at(40));
replanStale(w);
assert.equal(strollPath(w,home,fox.id).mode,"car");
assert.equal(strollPath(w,home,fox.id).at(-1),at(41));
assert.equal(journey(new Map([[arrival,5]])),null,"no parking on arrival");
w.road[at(25)]=0;
assert.equal(journey(),null,"no driving between separate networks");
w.road[at(25)]=ROAD.ROAD;
const tie=at(7,19);
w.zone[tie]=ZONE.C; w.tier[tie]=w.staff[tie]=w.maxTier[tie]=1;
assert.equal(journey(),null,"a walk wins ties, including shops with no car park");
w.zone[tie]=w.tier[tie]=w.staff[tie]=0;
fox.job=far;
fox.stale=true;
replanStale(w);
assert.equal(fox.path.mode,"car");
assert.equal(commuteTime(fox.path),2);
assert.ok(!rides(fox.path) && fox.path.some(k=>k&RIDE),"a driver is not counted as a train passenger");
w.cash=10000;
assert.ok(apply(w,{kind:"rail",tiles:Array.from({length:39},(_,k)=>at(4+k,16))}).ok);
for(const x of [5,41]) {
  assert.ok(apply(w,{kind:"station",tx:x,ty:16}).ok);
  assert.ok(apply(w,{kind:"plaza",x0:x,x1:x,y0:17,y1:19}).ok);
}
assert.ok(rides(fox.path));
assert.equal(commuteTime(fox.path),0,"both doors open on station plazas");
assert.equal(journey(),null);
fox.job=-1;
fox.path=null;
replanStale(w);
assert.ok(rides(strollPath(w,home,fox.id)),"a shopper uses the same train");
fox.job=far;
w.rail.fill(0);w.footpath.fill(0);w.civic.fill(0);w.civicSize.fill(0);
assert.ok(!journey());
fox.stale=true;
replanStale(w);
assert.ok(!rides(fox.path) && !fox.path.mode);
assert.equal(commuteTime(fox.path),36);
console.log("Market Street passed. Shopping 2 vs 5, walking ties, jobs, full lots, disconnected roads and free rail.");

// A 15-step approach becomes 10 while the animated walk still reaches
// the platform. Reverse the trip to check the exit as well.
const town=createWorld({seed:"East Platform",w:64,h:64});
town.cash=30000;
town.terrain.fill(TERRAIN.GRASS); town.road.fill(0); town.rail.fill(0);
const build=op=>assert.ok(apply(town,op).ok,op.kind);
build({kind:"rail",tiles:Array.from({length:33},(_,k)=>at(19+k,30))});
for (const tx of [20,50]) build({kind:"station",tx,ty:30});
build({kind:"footpath",tiles:Array.from({length:15},(_,k)=>at(20,15+k))});
build({kind:"plaza",x0:50,x1:50,y0:28,y1:29});
const a=at(20,15), b=at(50,28);
const path=(from,to)=>commutePath(town,"fox",from,to).path;
const approach=path(a,b);
assert.equal(commuteTime(approach),15);
build({kind:"plaza",x0:20,x1:20,y0:25,y1:29});
assert.equal(commuteTime(path(a,b)),10);
assert.equal(commuteTime(path(b,a)),10);
assert.deepEqual([...path(a,b)],[...approach]);
assert.equal(commuteTime(path(a,at(20,28))),13,"walking across a plaza without boarding still counts");
console.log("East Platform passed. Station plaza cuts a 15-step approach to 10 at either end.");
