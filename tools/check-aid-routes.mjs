// node tools/check-aid-routes.mjs
import assert from "node:assert/strict";
import { createWorld, civicTiles, TERRAIN, ROAD } from "../js/sim/world.js";
import { KNOBS } from "../js/sim/rules.js";
import { apply, roadL, undo } from "../js/sim/ops.js";
import { computeFields, motorDoorsOf, rides, commutePath } from "../js/sim/fields.js";
import { activeInfrastructure } from "../js/sim/progression.js";
import { driveable } from "../js/sim/refuse.js";
import { crossable } from "../js/sim/reach.js";
import { save, load } from "../js/sim/save.js";
import { aidRoutes, aidStationOpen, aidRouteOpen, AMBULANCE_RANGE } from "../js/sim/aid-routes.js";

const none={ambulance:null,cart:null};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
function town(n=64) {
  const w=createWorld({seed:"First aid",w:n,h:n});
  w.terrain.fill(TERRAIN.GRASS);
  w.road.fill(0);
  w.rail.fill(0);
  w.outside=-1;
  w.cash=150000;
  computeFields(w);
  const at=(x,y=20)=>x+y*n;
  function build(op) {
    const result=apply(w,op);
    assert.ok(result.ok,op.kind+" "+result.reason);
  }
  const line=(x,y,X,Y,kind="road")=>build({kind,tiles:roadL(w,x,y,X,Y)});
  const cut=(x,y=20)=>build({kind:"bulldoze",x0:x,x1:x,y0:y,y1:y});
  function place(kind,tx,ty) {
    build({kind,tx,ty});
    const i=at(tx,ty);
    assert.equal(civicTiles(w,i).length,9);
    // Construction reserves the 3×3 market. It opens after it grows.
    if (kind==="market") w.since[i]=w.tier[i]=1;
    return i;
  }
  return {w,at,build,line,cut,place};
}

function check(w,kind,r,tile) {
  assert.ok(r);
  assert.equal(r.path.at(-1),tile);
  assert.ok(motorDoorsOf(w,r.station,new Uint8Array(w.road.length)).includes(r.path[0]));
  assert.equal(r.times[0],0);
  assert.equal(r.times.length,r.path.length);
  assert.equal(new Set(r.path).size,r.path.length);
  for (let k=0;k<r.path.length;k++) {
    const i=r.path[k], j=r.path[k-1];
    assert.ok(driveable(w,i));
    if (k) {
      assert.ok(r.times[k]>r.times[k-1]);
      assert.equal(Math.abs(i%w.w-j%w.w)+Math.abs(Math.floor(i/w.w)-Math.floor(j/w.w)),1);
      assert.ok(crossable(w,j,i));
    }
  }
  const vehicle={...r,kind};
  assert.ok(aidStationOpen(w,vehicle));
  assert.ok(aidRouteOpen(w,vehicle));
  return vehicle;
}

// Real hospital and market. Both dispatch from their fastest door,
// arrive on the crash tile and take no simulation draw.
{
  const {w,at,line,cut,place}=town();
  line(0,20,40,20);
  const hospital=place("hospital",4,17);
  const hall=place("market",21,21);
  const tile=at(15);
  assert.ok(activeInfrastructure(w,hospital));
  const before=JSON.stringify(w);
  const result=aidRoutes(w,tile);
  const a=check(w,"ambulance",result.ambulance,tile), c=check(w,"cart",result.cart,tile);
  assert.equal(a.station,hospital);
  assert.equal(c.station,hall);
  assert.equal(a.path[0],at(6));
  assert.equal(c.path[0],at(21));
  for (let k=0;k<a.times.length;k++) near(a.times[k],k/4);
  for (let k=0;k<c.times.length;k++) near(c.times[k],k/2.5);
  assert.ok(a.times.at(-1)<c.times.at(-1),"longer ambulance drive wins on elapsed time");
  assert.ok(aidRoutes(w,at(16)).cart.times.at(-1)<aidRoutes(w,at(16)).ambulance.times.at(-1));
  assert.equal(JSON.stringify(w),before);
  assert.deepEqual(aidRoutes(load(save(w)),tile),result);
  assert.deepEqual(aidRoutes(w,tile,new Set([hospital]),new Set([hall])),none);
  assert.equal(aidRoutes(w,tile).ambulance.station,hospital);
  assert.deepEqual(aidRoutes(w,at(5)).ambulance,{station:hospital,path:[at(5)],times:[0]});
  assert.deepEqual(aidRoutes(w,at(22)).cart,{station:hall,path:[at(22)],times:[0]});
  assert.deepEqual(aidRoutes(w,at(10,10)),none);
  assert.deepEqual(aidRoutes(w,-1),none);
  assert.ok(!aidRouteOpen(w,{...a,path:[a.path[0],tile]}));
  w.meat[hall]=KNOBS.MEAT_CAP;
  assert.equal(aidRoutes(w,tile).cart,null);
  assert.ok(aidRouteOpen(w,c),"a loaded cart may return after its hall fills");
  w.meat[hall]--;
  assert.ok(aidRoutes(w,tile).cart);
  w.events.governance={meatTrade:"prohibited"};
  assert.equal(aidRoutes(w,tile).cart,null);
  assert.ok(!aidStationOpen(w,c));
  w.events.governance.meatTrade="inspected";
  assert.ok(aidRoutes(w,tile).cart);
  w.tier[hall]=0;
  assert.equal(aidRoutes(w,tile).cart,null);
  w.tier[hall]=1;
  for (const field of [w.burning,w.flooded,w.rubble]) {
    for (const vehicle of [a,c]) {
      const corner=civicTiles(w,vehicle.station).at(-1);
      field[corner]=1;
      assert.ok(!aidStationOpen(w,vehicle));
      assert.equal(aidRoutes(w,tile)[vehicle.kind],null);
      field[corner]=0;
      assert.ok(aidStationOpen(w,vehicle));
    }
    field[tile]=1;
    assert.deepEqual(aidRoutes(w,tile),none);
    assert.ok(!aidRouteOpen(w,a) && !aidRouteOpen(w,c));
    field[tile]=0;
  }
  cut(11);
  assert.ok(aidStationOpen(w,a) && !aidRouteOpen(w,a));
  assert.equal(aidRoutes(w,tile).ambulance,null);
  assert.ok(aidRouteOpen(w,c));
  assert.ok(undo(w).ok && aidRouteOpen(w,a));
  cut(4,17);
  assert.ok(!aidStationOpen(w,a));
  assert.equal(aidRoutes(w,tile).ambulance,null);
}

// An earlier arrival with more steps cannot displace the only route
// that stays in range. Both caps count road edges, including detours.
{
  const {w,at,line,place}=town(128);
  line(3,20,127,20);
  place("hospital",4,17);
  place("market",4,21);
  assert.equal(AMBULANCE_RANGE,60);
  for (const [kind,range] of [["ambulance",AMBULANCE_RANGE],["cart",KNOBS.MEAT_ROAD]]) {
    assert.equal(aidRoutes(w,at(6+range))[kind].path.length,range+1);
    assert.equal(aidRoutes(w,at(7+range))[kind],null);
  }
  line(14,18,14,19);
  line(15,18,24,18);
  line(24,19,24,19);
  const tile=at(26), middle=at(18);
  const clear=aidRoutes(w,tile);
  w.goods.runs.push({kind:"warehouse",progress:0,path:[middle]});
  const loaded=aidRoutes(w,tile);
  const extra=kind=>loaded[kind].times.at(-1)-clear[kind].times.at(-1);
  assert.ok(extra("ambulance")>0 && extra("cart")>extra("ambulance"));
  w.goods.runs.length=0;
  for (let x=15;x<24;x++) w.traffic[at(x)]=KNOBS.GOODS_CONGESTION;
  const jam=aidRoutes(w,tile);
  assert.ok(jam.ambulance.path.includes(middle));
  assert.ok(!jam.cart.path.includes(middle));
  assert.ok(jam.ambulance.times.at(-1)>clear.ambulance.times.at(-1));
  assert.ok(jam.cart.times.at(-1)>clear.cart.times.at(-1));
  assert.equal(jam.cart.path.length,25);
  for (let x=15;x<24;x++) w.traffic[at(x)]*=3;
  const heavy=aidRoutes(w,tile);
  assert.ok(!heavy.ambulance.path.includes(middle));
  assert.equal(heavy.ambulance.path.length,25);
  for (const [kind,range] of [["ambulance",AMBULANCE_RANGE],["cart",KNOBS.MEAT_ROAD]]) {
    const dest=at(6+range);
    const r=check(w,kind,aidRoutes(w,dest)[kind],dest);
    assert.equal(r.path.length,range+1);
    assert.ok(r.path.includes(middle));
  }
  w.flooded[middle]=1;
  assert.equal(aidRoutes(w,at(66)).ambulance,null);
  assert.ok(!aidRouteOpen(w,{...jam.ambulance,kind:"ambulance"}));
  assert.ok(aidRouteOpen(w,{...jam.cart,kind:"cart"}));
}

// Busy and damaged stations are skipped. Compare true travel time across
// stations, including a tie for the same door at the top-left map edge.
{
  const {w,at,line,place}=town();
  line(0,3,45,3);
  const first=place("hospital",0,0), second=place("hospital",0,4);
  const last=place("hospital",26,0), here=at(13,3);
  const left=place("market",5,0), right=place("market",25,4);
  assert.equal(first,0);
  assert.equal(aidRoutes(w,here).ambulance.station,first);
  const busy=aidRoutes(w,here,new Set([first]),new Set([left]));
  assert.equal(busy.ambulance.station,second);
  assert.equal(busy.cart.station,right);
  assert.equal(aidRoutes(w,here,new Set([second,first])).ambulance.station,last);
  for (let x=8;x<13;x++) w.traffic[at(x,3)]=3*KNOBS.GOODS_CONGESTION;
  assert.equal(aidRoutes(w,here).ambulance.station,last);
  assert.equal(aidRoutes(w,here).cart.station,right);
  w.flooded[at(19,3)]=1;
  assert.equal(aidRoutes(w,here).ambulance.station,first);
  assert.equal(aidRoutes(w,here).cart.station,left);
}

// Widening improves both travel times. A closed strip cannot add capacity.
{
  const {w,at,line,place}=town();
  line(1,20,28,20);
  place("hospital",4,17);
  place("market",4,21);
  const target=at(25), two=aidRoutes(w,target);
  line(9,21,25,21);
  const four=aidRoutes(w,target);
  line(9,22,25,22);
  const six=aidRoutes(w,target);
  for (const kind of ["cart","ambulance"]) {
    assert.ok(four[kind].times.at(-1)<two[kind].times.at(-1));
    assert.ok(six[kind].times.at(-1)<four[kind].times.at(-1));
  }
  for (let x=9;x<=25;x++) w.flooded[at(x,22)]=1;
  assert.deepEqual(aidRoutes(w,target),four);
  for (let x=9;x<=25;x++) w.rubble[at(x,21)]=1;
  assert.deepEqual(aidRoutes(w,target),two);
}

// Neither a pedestrian shortcut nor a train can carry a response vehicle.
// A legal road crossing, bridge and tunnel, however, all remain usable.
{
  const {w,at,line,place,build}=town();
  line(4,20,10,20);
  line(19,20,28,20);
  line(11,20,18,20,"footpath");
  line(10,18,19,18,"rail");
  for (const tx of [10,19]) build({kind:"station",tx,ty:18});
  place("hospital",4,17);
  place("market",4,21);
  const tile=at(24);
  assert.deepEqual(aidRoutes(w,tile),none);
  assert.deepEqual(aidRoutes(w,at(14)),none);
  assert.ok(commutePath(w,"rabbit",at(10),at(19)));
  for (let x=11;x<=18;x++) build({kind:"bulldoze",x0:x,x1:x,y0:20,y1:20});
  assert.ok(rides(commutePath(w,"rabbit",at(10),at(19)).path));
  assert.deepEqual(aidRoutes(w,tile),none);
  w.terrain[at(12)]=TERRAIN.WATER;
  line(11,20,18,20);
  line(16,19,16,21,"rail");
  line(14,20,14,20,"wall");
  assert.equal(w.road[at(12)],ROAD.BRIDGE);
  assert.ok(w.rail[at(16)] && w.wall[at(14)]);
  const r=aidRoutes(w,tile);
  for (const kind of ["cart","ambulance"]) {
    const v=check(w,kind,r[kind],tile);
    assert.deepEqual(v.path,roadL(w,6,20,24,20));
    w.flooded[at(12)]=1;
    assert.ok(!aidRouteOpen(w,v));
    assert.deepEqual(aidRoutes(w,tile),none);
    w.flooded[at(12)]=0;
  }
  assert.ok(aidRoutes(w,at(16)).ambulance);
}

{
  const {w,at,line,place}=town();
  line(61,20,63,20);
  line(0,21,2,21);
  place("hospital",61,17);
  place("market",61,21);
  assert.deepEqual(aidRoutes(w,at(0,21)),none,"map edges never wrap");
  const {ambulance}=aidRoutes(w,at(63));
  assert.ok(!aidRouteOpen(w,{kind:"ambulance",...ambulance,path:[at(63),at(0,21)]}));
}
console.log("Aid routes passed. Real doors, both winners, dispatch limits, traffic, road edits, closures, bridges and grade crossings.");
