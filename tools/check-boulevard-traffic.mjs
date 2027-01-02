// node tools/check-boulevard-traffic.mjs
import assert from "node:assert/strict";
import { createWorld, ROAD, TERRAIN, ZONE } from "../js/sim/world.js";
import { visitorStrip, driveway, onStreet } from "./parking-fixture.mjs";
import { apply, undo } from "../js/sim/ops.js";
import { computeRoadDist } from "../js/sim/fields.js";
import { CLASS } from "../js/sim/wealth.js";
import { createStreetLife } from "../js/street-life.js";
import { boulevardMap, taperMap, taperProgress } from "../js/boulevards.js";

function district(vertical=false, paired=true, six=false, long=false) {
  const w=createWorld({seed:"Canal Street",w:64,h:64});
  w.cash=20000; w.road.fill(0); w.terrain.fill(TERRAIN.GRASS);
  const at=(u,v=0)=>vertical ? (10+v)+w.w*u : u+w.w*(10+v);
  const second=[], third=[];
  for(let u=3;u<=(long ? 56 : 45);u++) {
    w.road[at(u)]=ROAD.ROAD;
    second.push(at(u,1));
    third.push(at(u,2));
    if (paired) w.road[at(u,1)]=ROAD.ROAD;
    if (six) w.road[at(u,2)]=ROAD.ROAD;
  }
  function address(u,zone,tier=3) {
    const i=at(u,-1);
    w.zone[i]=zone;
    w.tier[i]=tier;
    if (zone===ZONE.R) { w.occupants[i]=2; w.klass[i]=CLASS.AFFLUENT; driveway(w,at(u-1,-1)); }
    else w.staff[i]=3;
    return i;
  }
  const shop=address(5,ZONE.C), mill=address(43,ZONE.I);
  const home=address(10,ZONE.R), job=address(long ? 52 : 36,ZONE.C,1);
  w.citizens.push({id:w.citizens.length+1,born:-360,species:'fox',home,job});
  visitorStrip(w,at(long ? 53:37,-1),vertical);
  if (long) visitorStrip(w,at(28,-1),vertical);
  computeRoadDist(w);
  return {w,at,second,third,shop,mill,home,job,address};
}

function checkRoute(w,car) {
  const path=(car.run || car.round).route;
  for (let k=0;k<path.length;k++) {
    const i=path[k].i, j=path[(k+1)%path.length].i;
    assert.equal(Math.abs(i%w.w-j%w.w)+Math.abs(Math.floor(i/w.w)-Math.floor(j/w.w)),1);
    assert.ok(!w.flooded[i] && (w.road[i] || car.run?.drive?.lane.includes(i)));
  }
}

// Identical frontages and seed. On the wider road both round trips
// should finish sooner and use different lanes in each direction. Allow
// enough open road to measure cruising after backing out and re-parking.
function time(vertical,paired,six=false) {
  const {w,at,shop,mill,home,job,address}=district(vertical,paired,six,true);
  const count=six ? 3 : 2;
  if (six) w.citizens.push({id:w.citizens.length+1,born:-360,species:'fox',home:address(14,ZONE.R), job:address(32,ZONE.C,1)});
  const before=JSON.stringify(w), life=createStreetLife(w);
  const lanes=new Set(), done=new Map(), last=new Map();
  assert.equal(life.tripsAt(home)[0].destination,job);
  assert.equal(life.tripsAt(shop)[0].destination,mill);
  if (paired) {
    assert.equal(life.tripsAt(at(20)).length,count);
    assert.deepEqual(life.tripsAt(at(20)),life.tripsAt(at(20,1)));
    if (six) assert.deepEqual(life.tripsAt(at(20)),life.tripsAt(at(20,2)));
  }
  for (const car of life.list()) checkRoute(w,car);
  for (let f=0;f<3400 && done.size<count;f++) {
    life.update(.04);
    if (!(f%75)) life.refresh();
    for (const car of life.list()) {
      const {tx,ty}=car.pose;
      onStreet(w,car.road,car.pose);
      const prev=last.get(car.id);
      if (prev) assert.ok(Math.hypot(tx-prev.tx,ty-prev.ty)<.081);
      last.set(car.id,car.pose);
      if (Math.round(vertical?ty:tx)===20) {
        const position=Math.round(((vertical?tx:ty)-(six ? 11 : 10))*100);
        lanes.add(position);
        if (paired) {
          const offset=six ? (car.run.freight ? 118 : car.road.inner ? 82 : 18) : (car.run.freight ? 68 : 32);
          const positive=vertical ? car.pose.sin<0 : car.pose.cos>0;
          assert.equal(position,(six ? 0 : 50)+(positive ? offset : -offset),"against the centre line");
        }
      }
      if (car.hold && car.index===0 && !done.has(car.run.origin)) done.set(car.run.origin,f);
    }
  }
  assert.equal(done.size,count);
  assert.deepEqual(lanes,new Set(six ? [-118,-82,-18,18,82,118] : paired ? [-18,18,82,118] : [-18,18]));
  assert.equal(JSON.stringify(w),before);
  return [done.get(shop),done.get(home)];
}
for (const axis of [false,true]) {
  const normal=time(axis,false), express=time(axis,true);
  time(axis,true,true);
  assert.ok(express.every((v,i)=>v<.97*normal[i]),"missed a real round-trip benefit");
}
function busyStreet(vertical,paired) {
  const {w,at,address,job,second,third}=district(vertical,paired);
  for(let u=13;u<=34;u+=3) w.citizens.push({id:w.citizens.length+1,born:-360,species:'fox',home:address(u,ZONE.R),job});
  visitorStrip(w,at(40,-1),vertical);
  return {w,more:paired ? third : second,life:createStreetLife(w)};
}
assert.ok(busyStreet(false,true).life.list().length>busyStreet(false,false).life.list().length);

// A side street branches out from the middle of a six-lane stretch.
// Circulate via the nearest continuous strip through its four-lane
// taper, then make the turn across the road once in each direction.
for (const axis of [false,true]) {
  const {w,at,mill}=district(axis);
  for(let u=13;u<33;u++) w.road[at(u,2)]=ROAD.ROAD;
  for(let v=3;v<=7;v++) w.road[at(29,v)]=ROAD.ROAD;
  const dest=at(29,8);
  w.zone[mill]=0; w.zone[dest]=ZONE.I; w.staff[dest]=w.tier[dest]=3;
  computeRoadDist(w);
  const life=createStreetLife(w), truck=life.list().find(c=>c.run.freight);
  checkRoute(w,truck);
  assert.equal(truck.run.destination,dest);
  const route=truck.run.route.map(p=>p.i);
  for(const i of [at(12,1),at(13,1),at(14,2),at(29,1),at(29,7)])
    assert.equal(route.filter(j=>i===j).length,1);
  let delivered=false, home=false;
  for(let f=0;f<1500 && !home;f++) {
    const prev=truck.pose;
    life.update(.04);
    assert.ok(Math.hypot(truck.pose.tx-prev.tx,truck.pose.ty-prev.ty)<.081);
    if(truck.hold && truck.road.i===at(29,7)) delivered=true;
    if(delivered && truck.hold && !truck.index) home=true;
  }
  assert.ok(home);
}

// Follow the actual lane marking through both ends of a widening,
// including the one-tile approach beside a short switching section.
for (const axis of [false,true]) for (const drop of [-1,2]) for (const length of [1,2,3]) {
  const {w,at,address}=district(axis);
  const span=[0,3,4,15][length], sign=drop===2 ? 1 : -1;
  for(let u=18;u<18+span;u++) w.road[at(u,drop)]=ROAD.ROAD;
  w.citizens.push({id:w.citizens.length+1,born:-360,species:'fox',home:address(14,ZONE.R),job:address(40,ZONE.C,1)});
  computeRoadDist(w);
  const life=createStreetLife(w), tapers=taperMap(w), done=new Set(), ends=new Set();
  assert.equal(tapers.get(at(18)).length,length);
  assert.equal(life.list().length,3);
  for(const car of life.list()) checkRoute(w,car);
  for(let f=0;f<2800 && done.size<3;f++) {
    const previous=new Map(life.list().map(c=>[c.id,c.pose]));
    life.update(.05);
    if(!(f%80)) life.refresh();
    for(const car of life.list()) {
      const {road,pose:p}=car, q=previous.get(car.id)??p;
      if (car.hold && !car.index) done.add(car.run.origin);
      onStreet(w,road,p);
      assert.ok(Math.hypot(p.tx-q.tx,p.ty-q.ty)<.101,"jump during merge");
      for(const other of life.list()) if(other.id<car.id)
        assert.ok(Math.hypot(p.tx-other.pose.tx,p.ty-other.pose.ty)>=.25);
      const t=tapers.get(road.i);
      if(!t) continue;
      // Turning across at right angles would put the bonnet perpendicular
      // to the road. Even on the shortest sweep keep moving forward.
      assert.ok(Math.abs(axis ? p.sin : p.cos)>.5);
      assert.ok(p.cos*q.cos+p.sin*q.sin>.88,"abrupt heading change");
      if (!car.run.freight || (axis ? p.sin<0 : p.cos>0)!==(sign===1)) continue;
      ends.add(t.end);
      const along=axis ? p.ty : p.tx, cross=axis ? p.tx : p.ty;
      const toward=(t.end&6 ? 1 : -1)*(along-Math.round(along));
      const expected=10+drop+sign*(.18-taperProgress(t,toward));
      assert.ok(Math.abs(cross-expected)<.004,"missed a tapered outer lane");
    }
  }
  assert.equal(ends.size,2);
  assert.equal(done.size,3);
}

// A single continuing strip can sit on either kerb or in the middle.
// Drop is the number of extra strips to one side, or 0 for a symmetric
// six-lane road. Try the short three-by-three patch and long sweeps.
function twoLane(axis,drop,length,branch=false) {
  const {w,at,address}=district(axis,false);
  const min=drop===0 ? -1 : Math.min(drop,0), max=drop===0 ? 1 : Math.max(drop,0);
  const cap=Math.abs(drop)===2 ? 5 : 3;
  const span=branch || length===cap ? 15 : Math.max(3,2*length);
  for(let u=18;u<18+span;u++) for(let v=min;v<=max;v++) w.road[at(u,v)]=ROAD.ROAD;
  if(branch) w.road[at(18+length,max+1)]=ROAD.ROAD;
  w.citizens.push({id:w.citizens.length+1,born:-360,species:'fox',home:address(13,ZONE.R),job:address(40,ZONE.C,1)});
  computeRoadDist(w);
  return {w,at,min,max};
}
for(const axis of [false,true]) for(const drop of [-1,1,-2,2,0]) {
  const limit=Math.abs(drop)===2 ? 5 : 3;
  for(let length=1;length<=limit;length++) {
    const {w,at,min,max}=twoLane(axis,drop,length);
    const life=createStreetLife(w), map=taperMap(w), done=new Set(), paths=new Set();
    const taper=map.get(at(18));
    assert.ok(taper.toTwo);
    assert.equal(taper.from,2*(max-min+1));
    assert.equal(taper.length,length);
    assert.equal(life.list().length,3);
    for(const car of life.list()) checkRoute(w,car);
    for(let f=0;f<2800 && done.size<3;f++) {
      const prev=new Map(life.list().map(c=>[c.id,c.pose]));
      life.update(.05);
      if(!(f%80)) life.refresh();
      for(const c of life.list()) {
        const p=c.pose, q=prev.get(c.id)??p, t=map.get(c.road.i);
        if(c.hold && !c.index) done.add(c.run.origin);
        onStreet(w,c.road,p);
        assert.ok(Math.hypot(p.tx-q.tx,p.ty-q.ty)<.101);
        for(const o of life.list()) if(o.id<c.id)
          assert.ok(Math.hypot(p.tx-o.pose.tx,p.ty-o.pose.ty)>=.25);
        if(!t) continue;
        const u=axis ? p.ty : p.tx, v=(axis ? p.tx : p.ty)-10;
        const sign=(axis ? p.sin<0 : p.cos>0) ? 1 : -1;
        const toward=(t.end&6 ? 1 : -1)*(u-Math.round(u));
        const width=1-taperProgress(t,toward);
        assert.ok(v>min*width-.19 && v<max*width+.19,"left the painted roadway");
        assert.ok(Math.abs(axis ? p.sin : p.cos)>.3,"turned sideways at a lane drop");
        assert.ok(p.cos*q.cos+p.sin*q.sin>.73,"jump in taper heading");
        if(c.run.freight) {
          paths.add(sign*t.end);
          const target=(sign>0 ? max : min)*width+sign*.18;
          assert.ok(Math.abs(v-target)<.004,"truck left the merging outer lane");
        }
      }
    }
    assert.equal(paths.size,4);
    assert.equal(done.size,3);
  }
}

// The middle width may last only one tile before the next drop.
// Even opposing sweeps should not require a turn across the junction.
for(const axis of [false,true]) for(const side of [-1,1]) for(const extra of [2*side,-side]) {
  const {w,at,address}=district(axis,false);
  for(let u=16;u<=34;u++) w.road[at(u,side)]=ROAD.ROAD;
  for(let u=17;u<=33;u++) w.road[at(u,extra)]=ROAD.ROAD;
  w.citizens.push({id:w.citizens.length+1,born:-360,species:'fox',home:address(13,ZONE.R),job:address(40,ZONE.C,1)});
  computeRoadDist(w);
  const life=createStreetLife(w), map=taperMap(w), done=new Set();
  assert.ok(map.get(at(16)).toTwo && !map.get(at(17)).toTwo);
  for(const c of life.list()) checkRoute(w,c);
  for(let f=0;f<2800 && done.size<3;f++) {
    const prev=new Map(life.list().map(c=>[c.id,c.pose]));
    life.update(.05);
    for(const c of life.list()) {
      const p=c.pose, q=prev.get(c.id)??p;
      if(c.hold && !c.index) done.add(c.run.origin);
      if(map.has(c.road.i)) assert.ok(Math.abs(axis ? p.sin : p.cos)>.5);
      assert.ok(Math.hypot(p.tx-q.tx,p.ty-q.ty)<.101);
      onStreet(w,c.road,p);
    }
  }
  assert.equal(done.size,3);
}

// A refuse stop can sit directly on a retreating kerb beside a side
// street. Service the actual address, with the body inside the curve.
for(const axis of [false,true]) for(const drop of [-2,0,2]) for(const length of [1,3]) {
  const {w,at,min,max}=twoLane(axis,drop,length,true);
  const pickups=[at(18,drop||1),at(25,max),at(32,drop||-1)], tip=at(39);
  w.infrastructure={refuse:{depots:new Map([[11,{connected:true,gate:at(8),tip,pickups}]])}};
  const life=createStreetLife(w), map=taperMap(w), visits=new Set();
  let prev;
  assert.equal(map.get(at(18)).length,length);
  for(let f=0;f<1800 && visits.size<4;f++) {
    life.update(.05);
    if(!(f%75)) life.refresh();
    const truck=life.list().find(c=>c.round);
    if(!f) checkRoute(w,truck);
    const p=truck.pose, t=map.get(truck.road.i);
    if(prev) assert.ok(Math.hypot(p.tx-prev.tx,p.ty-prev.ty)<.08);
    prev=p;
    assert.ok(w.road[Math.round(p.tx)+w.w*Math.round(p.ty)]);
    if(t) {
      const u=axis ? p.ty : p.tx, v=(axis ? p.tx : p.ty)-10;
      const width=1-taperProgress(t,(t.end&6 ? 1 : -1)*(u-Math.round(u)));
      assert.ok(v>=min*width-.19 && v<=max*width+.19);
    }
    if(truck.hold) visits.add(truck.road.i);
  }
  assert.deepEqual(visits,new Set([...pickups,tip]));
}

// A flooded strip breaks route planning in the middle of a bend.
// The remaining dry roads still need to follow the pavement visually.
for (const axis of [false,true]) {
  const {w,at}=twoLane(axis,-2,2);
  w.flooded[at(20)]=1;
  const life=createStreetLife(w), previous=new Map(), done=new Set();
  for(const c of life.list()) checkRoute(w,c);
  for(let f=0;f<2800 && done.size<3;f++) {
    life.update(.05);
    if(f===400) { w.flooded[at(20)]=0; life.refresh(); }
    for(const c of life.list()) {
      if(c.hold && !c.index) done.add(c.run.origin);
      const p=c.pose, q=previous.get(c.id);
      assert.ok(!w.flooded[c.road.i]);
      if(q) {
        assert.ok(Math.hypot(p.tx-q.tx,p.ty-q.ty)<.101);
        assert.ok(p.cos*q.cos+p.sin*q.sin>.7);
      }
      previous.set(c.id,p);
    }
  }
  assert.equal(done.size,3);
}

// The centre starts at a side junction here. There is no room for a
// painted sweep, so a passenger must finish passing before the junction.
{
  const {w,at,home}=district(true);
  for(let u=15;u<=23;u++) w.road[at(u,-1)]=ROAD.ROAD;
  w.road[at(15,-2)]=ROAD.ROAD;
  computeRoadDist(w);
  const life=createStreetLife(w), car=life.list().find(c=>c.run.origin===home);
  assert.ok(!taperMap(w).has(at(15)));
  let crossed=false;
  for(let f=0;f<500;f++) {
    const prev=car.pose;
    life.update(.04);
    assert.ok(Math.hypot(prev.tx-car.pose.tx,prev.ty-car.pose.ty)<.081);
    if(car.road.i===at(15)) crossed=true;
  }
  assert.ok(crossed);
}

// A side street shortens the taper without changing width. Finish
// existing trips continuously, then pick up the new geometry at home.
{
  const {w,at}=district();
  for(let u=18;u<=32;u++) w.road[at(u,2)]=ROAD.ROAD;
  computeRoadDist(w);
  const life=createStreetLife(w);
  assert.equal(taperMap(w).get(at(18)).length,3);
  life.update(9);
  const prior=life.list().find(c=>c.run.freight), pose=prior.pose;
  assert.ok(apply(w,{kind:"road",tiles:[at(19,3)]}).ok);
  life.refresh();
  assert.equal(taperMap(w).get(at(18)).length,1);
  assert.ok(life.list().includes(prior));
  assert.deepEqual(prior.pose,pose);
  life.update(68);
  const next=life.list().find(c=>c.run.freight);
  assert.ok(next && next!==prior);
  checkRoute(w,next);
}

// During a live widening, the old return path may still run head-on into
// an inside lane. Let it clear while the other approaches stay in use.
for (const axis of [false,true]) for (const fromFour of [false,true]) {
  const {w,more,life}=busyStreet(axis,fromFour);
  for(let f=0;f<200;f++) life.update(.05);
  const previous=life.list().slice(), progress=new Map();
  assert.ok(apply(w,{kind:"road",tiles:more}).ok);
  life.refresh();
  assert.ok(previous.every(c=>life.list().includes(c)));
  let inner=false,widened=false;
  for (let f=0;f<1800;f++) {
    life.update(.05);
    if (!(f%31)) life.refresh();
    for (const car of life.list()) {
      if(!previous.includes(car)){
        inner ||= car.run.route.some(p=>p.inner);
        widened ||= car.run.route.some(p=>more.includes(p.i));
      }
      const prior=progress.get(car.id);
      if (!prior || prior.trip<car.trip) progress.set(car.id,{trip:car.trip,f});
      // Include the time a driver holds a visitor space at the shop.
      else assert.ok(f-prior.f<700,"blocked during widening");
      for (const other of life.list()) if (other.id<car.id)
        assert.ok(Math.hypot(car.pose.tx-other.pose.tx,car.pose.ty-other.pose.ty)>=.25);
    }
  }
  assert.ok(!life.list().some(c=>previous.includes(c)));
  assert.ok(inner && widened,"replacement trips must use the new lanes");
  assert.ok(undo(w).ok);
  life.refresh();
  for(const c of life.list()) checkRoute(w,c);
}

// Adding a parallel street never displaces vehicles in motion. After
// returning to the original door they can use the newly opened half.
{
  const {w,second}=district(false,false);
  const life=createStreetLife(w);
  life.update(3);
  const truck=life.list()[0], pos=truck.pose;
  assert.ok(apply(w,{kind:"road",tiles:second}).ok);
  life.refresh();
  assert.equal(life.list()[0],truck);
  assert.deepEqual(truck.pose,pos);
  for (let k=0;k<1300 && life.list().includes(truck);k++) life.update(.05);
  assert.ok(!life.list().includes(truck));
  life.update(2);
  assert.ok(life.list().some(c=>c.run.route.some(p=>second.includes(p.i))));
  assert.ok(undo(w).ok);
  life.refresh();
  for (const c of life.list()) checkRoute(w,c);
  assert.ok(!boulevardMap(w).some(Boolean));
}

for (const axis of [false,true]) for (const six of [false,true]) {
  const {w,at}=district(axis,true,six);
  for(let v=0;v<(six?3:2);v++) w.rail[at(22,v)]=1;
  computeRoadDist(w);
  let blocked=true;
  const life=createStreetLife(w,i=>blocked && !!w.rail[i]);
  for (let k=0;k<400;k++) {
    life.update(.05);
    assert.ok(life.list().every(c=>!w.rail[c.road.i]));
  }
  assert.ok(life.list().every(c=>c.wait>1));
  blocked=false;
  const crossed=new Set();
  for (let k=0;k<400;k++) {
    life.update(.05);
    for (const car of life.list()) if (w.rail[car.road.i]) {
      assert.equal(car.road.turn,0,"turn on a crossing");
      crossed.add(car.id);
    }
  }
  assert.equal(crossed.size,2);
  w.flooded[at(17,1)]=1;
  life.refresh();
  assert.equal(life.list().length,2);
  for (const c of life.list()) checkRoute(w,c);
  w.flooded[at(17)]=1;
  if (six) w.flooded[at(17,2)]=1;
  life.refresh();
  assert.equal(life.tripsAt(at(20)).length,0);
  for (const c of life.list()) checkRoute(w,c);
  w.flooded.fill(0);
  life.refresh();
  life.update(25);
  assert.equal(life.tripsAt(at(20)).length,2);
  for (const c of life.list()) checkRoute(w,c);
}

// A collector still visits both kerbs. Bins stand on the exterior
// pavement, clear of the shared carriageway between the two roads.
for (const axis of [false,true]) for (const six of [false,true]) {
  const {w,at}=district(axis,true,six), outside=six ? 2 : 1;
  const pickups=[at(15),at(25,outside)], tip=at(29,outside);
  w.infrastructure={refuse:{depots:new Map([[10,{connected:true,gate:at(8,outside),tip,pickups}]])}};
  const life=createStreetLife(w), items=[];
  life.append(items,{x0:0,y0:0,x1:63,y1:63},1,false,true,true);
  const bins=items.filter(i=>i.sprite.name.startsWith("kerb-bin")).map(i=>axis?i.tx:i.ty).sort((a,b)=>a-b);
  assert.deepEqual(bins,[9.61,10.39+outside]);
  const visits=new Set();
  for (let f=0;f<1500;f++) {
    life.update(.05);
    if (!(f%75)) life.refresh();
    const truck=life.list().find(c=>c.round);
    if (!f) checkRoute(w,truck);
    if (six && Math.round(axis ? truck.pose.ty : truck.pose.tx)===20)
      assert.equal(Math.round(Math.abs((axis ? truck.pose.tx : truck.pose.ty)-11)*100),118);
    if (truck.hold) visits.add(truck.road.i);
  }
  assert.deepEqual(visits,new Set([...pickups,tip]));
}

// A freight yard opens onto a boulevard. Keep both private gate edges
// while changing the public legs independently in opposite directions.
for (const six of [false,true]) {
  const {w,at,shop}=district(false,true,six), outside=six ? 2 : 1;
  const anchor=at(28,outside+1);
  w.rail[at(27,outside+4)]=1;
  assert.ok(apply(w,{kind:"freightYard",tx:28,ty:11+outside}).ok);
  const life=createStreetLife(w), truck=life.list().find(c=>c.run.origin===shop);
  assert.equal(truck.run.destination,anchor);
  const {entry,exit,lane}=truck.run.drive;
  const route=truck.run.route.map(p=>p.i);
  assert.deepEqual(route.slice(route.indexOf(entry),route.indexOf(entry)+9),[entry,...lane,exit]);
  assert.ok(route.includes(at(18)) && route.includes(at(18,outside)));
  checkRoute(w,truck);
  let atDock=false, unloaded=false, home=false;
  for(let k=0;k<1600 && !home;k++) {
    life.update(.05);
    if(k%37===0) life.refresh();
    if(truck.hold && truck.road.i===lane[3]) atDock=true;
    if(atDock && truck.road.i===exit) unloaded=!truck.loaded;
    if(unloaded && truck.hold && truck.road.i===truck.run.gate) home=true;
  }
  assert.ok(atDock && unloaded && home);
}
console.log("Boulevard traffic passed. Four and six lanes, curved tapers, travel times, capacity, widening, undo, rail stops, flooding, refuse and freight gates.");
