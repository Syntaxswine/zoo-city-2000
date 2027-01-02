// Stage the exact incident on the tile and clock picked by the simulation.
// A survivor gets back up. The cart and grief rules belong to the next tick.
import { crossingPlan, activeTrainCrashes, activeRoadCrashes, CLEARANCE_TIME } from "./sim/crossings.js";
import { queueGap } from "./sim/road-wrecks.js";
import { MONTH } from "./sim/signals.js";
import { crossingImpact } from "./art/crossings.js";
import { aidMarker } from "./art/ambulance.js";
import { railImpact } from "./art/rail-impact.js";
import { appendImpact } from "./art/pursuit-impact.js";
import { trainSteam } from "./art/trains.js";
import { HEADINGS, motorcar, carPaint, roadPatch } from "./art/motorcars.js";
import { viewTile } from "./iso/rotation.js";

// The motor trip is sampled by the simulation even outside the view.
// Carry its exact direction, speed and lane through the impact. The
// bonnet slews with the train, then the body rebounds on its springs.
const soot=Object.freeze({Z:"^","(":"3","*":"2"});
function trainBody(world,scene,t) {
  const {tile,heading,at,car}=scene;
  const dx=(tile-car.from)%world.w, dy=Math.trunc((tile-car.from)/world.w);
  const hx=heading%world.w, hy=Math.trunc(heading/world.w);
  const hit=Math.max(0,t), recoil=1-Math.exp(-hit*6);
  const yaw=(dx*hy-dy*hx)*recoil*(1.17+.24*Math.sin(hit*10)/(1+hit*4));
  const angle=Math.atan2(dy,dx)+yaw;
  const lane=car.inner ? -.18 : .18;
  const along=(at-car.at+Math.min(t,0))*car.speed-.58*recoil;
  const x=tile%world.w+along*dx-lane*dy+.56*recoil*hx;
  const y=Math.floor(tile/world.w)+along*dy+lane*dx+.56*recoil*hy;
  return body(car,x,y,angle);
}
function strike(items,world,scene,t,turns,s,night) {
  const {tile,car}=scene;
  const {tx:x,ty:y,angle}=trainBody(world,scene,t),hit=Math.max(0,t);
  const facing=heading(angle,turns);
  const [tx,ty]=viewTile(world,x,y,turns);
  const alpha=Math.min(1,(t+.71)*6,(CLEARANCE_TIME-t)*4);
  const base={tx,ty,kind:"walker",ambientScale:s,alpha,liftY:0};
  const liftY=5*Math.abs(Math.sin(hit*12))*Math.exp(-hit*5.5);
  items.push({...base,sprite:roadPatch(facing,s),alpha:.49*alpha});
  items.push({...base,sprite:motorcar(car.model,facing,s),tint:carPaint(car.origin,night),liftY});
  if (t<0) return;
  if (t<.8) {
    const [a,b]=viewTile(world,tile%world.w,Math.floor(tile/world.w),turns);
    items.push({...base,tx:a,ty:b,z:1500,sprite:railImpact(Math.floor(t*20),s),alpha:Math.min(1,(.8-t)*5)});
  }
  for (let i=0;i<4;i++) {
    const age=t-.08-i*.21;
    if (age<0 || age>=.81) continue;
    const [u,v]=viewTile(world,x+.21*Math.cos(angle)+age*.16,y+.21*Math.sin(angle),turns);
    items.push({...base,tx:u,ty:v,z:935,sprite:trainSteam(Math.floor(age*9),s),tint:soot,
      liftY:5+age*16,alpha:alpha*(.81-age)});
  }
}

function heading(angle,turns) {
  return (Math.round(angle*HEADINGS/(2*Math.PI))+HEADINGS+turns*HEADINGS/4)%HEADINGS;
}
function body(car,tx,ty,angle){
  return {car,tx,ty,angle,cos:Math.cos(angle),sin:Math.sin(angle)};
}
function pedestrianCar(w,scene,t) {
  const {tile,car}=scene;
  const x=tile%w.w,y=Math.floor(tile/w.w);
  const dx=Math.sign(x-car.from%w.w),dy=Math.sign(y-Math.floor(car.from/w.w));
  const speed=car.speed??1.95,lane=car.inner?-.18:.18;
  const contact=(scene.at-(car.at??scene.at))*speed;
  const dist=contact+(t<0?t*speed:scene.fled?t*3.2:.60*(1-Math.exp(-t*3.1)));
  return body(car,x-lane*dy+dist*dx,y+lane*dx+dist*dy,Math.atan2(dy,dx));
}
// Both drivers keep their own approach speed and lane. The earlier
// bumper contact is followed by recoil along the other driver's axis.
export function roadBodies(w,scene,t) {
  const {tile,at,car,other}=scene, x=tile%w.w,y=Math.floor(tile/w.w);
  const skid=1-Math.exp(-Math.max(0,t)*6);
  if (scene.kind==="rear-end" || scene.kind==="sideswipe") {
    const dx=x-other.from%w.w, dy=y-Math.floor(other.from/w.w);
    const side=scene.kind==="sideswipe", base=(at-other.at)*other.speed;
    const gap=queueGap(scene.kind)-Math.min(0,t)*car.speed;
    // Pull out before drawing alongside, then turn back too early.
    // At contact the bodies share exactly a bumper or a side edge.
    const u=Math.max(0,Math.min(1,(1.36-gap)/.56));
    const v=Math.max(0,Math.min(1,(gap-.36)/.27));
    const shift=side ? u*u*(3-2*u)*(.25+.09*v*v*(3-2*v))+.12*skid : 0;
    function pose(a,d,lane,yaw) {
      return body(a,x+dx*d-lane*dy,y+dy*d+lane*dx,Math.atan2(dy,dx)+yaw);
    }
    return [
      pose(car,base-gap+(side ? .04 : -.042)*skid,.18-shift,side ? -1.55*u*(1-u)-.18*skid : -.12*skid),
      pose(other,base+.045*skid,.18+.04*skid,.11*skid)
    ];
  }
  function landed(a,b) {
    const dx=x-a.from%w.w,dy=y-Math.floor(a.from/w.w);
    const hx=x-b.from%w.w,hy=y-Math.floor(b.from/w.w);
    const lane=a.inner?-.18:.18;
    const d=(at-a.at+Math.min(0,t))*a.speed-.19*skid;
    const angle=Math.atan2(dy,dx)+(dx*hy-dy*hx)*skid*.52;
    return body(a,x+dx*d-lane*dy+hx*skid*.26,y+dy*d+lane*dx+hy*skid*.26,angle);
  }
  return [landed(car,other),landed(other,car)];
}
// Snapshot before moving the ordinary fleet. No camera culling here:
// both approaches remain blocked through the month boundary.
export function incidentStreet(w,fraction) {
  const bodies=[],victims=new Set(),roads=[],timed=[];
  function add(scene,t){
    if(t<-.78 || t>1.05)return;
    victims.add(scene.id);
    if(scene.car && !scene.pursuit) {
      if(scene.car.scheduled)timed.push(pedestrianCar(w,scene,0));
      else bodies.push(pedestrianCar(w,scene,t));
    }
  }
  for(const s of w.incidents||[])add(s,(fraction+1)*MONTH-s.at);
  const plan=crossingPlan(w);
  for(const s of plan.crashes)add(s,fraction*MONTH-s.at);
  activeTrainCrashes(w,fraction,(s,t)=>bodies.push(trainBody(w,s,t)));
  activeRoadCrashes(w,fraction,(scene,t)=>{
    const pair=roadBodies(w,scene,t);
    bodies.push(...pair);
    roads.push({scene,t,pair});
  });
  // Take over nearby through cars from the ambient fleet. Their brakes
  // and restart follow the same frame samples used for the next save.
  const queues=[], near=[];
  function closures(rows,elapsed) {
    for(const h of rows||[]) {
      const age=elapsed-h.at;
      if(age>=-MONTH && age<CLEARANCE_TIME+.6 && w.road[h.tile]===1)
        near.push({h,age});
    }
  }
  closures(w.roadIncidents,(fraction+1)*MONTH);
  closures(plan.roadCrashes,fraction*MONTH);
  const waiting=new Map();
  const f=Math.max(0,Math.min(35,Math.floor(fraction*MONTH*24+1e-7)));
  for(const [origin,{trip,position}] of plan.junctions.cars) {
    if(near.length && !bodies.some(b=>b.car.origin===origin)) {
      const p=position[f]+(position[f+1]-position[f])*Math.max(0,Math.min(1,fraction*MONTH*24-f));
      const n=trip.route.length, j=Math.floor(p)%n;
      const a=trip.route[j],b=trip.route[(j+1)%n], stride=b.i-a.i;
      if(!a.flow && !a.inner && !a.home && !a.visit && !w.rail[a.i] &&
          (Math.abs(stride)===1 || Math.abs(stride)===w.w) &&
          a.i-trip.route[(j+n-1)%n].i===stride) {
        const dx=stride%w.w,dy=Math.trunc(stride/w.w);
        const x=a.i%w.w+dx*(p%1),y=Math.floor(a.i/w.w)+dy*(p%1);
        for(const {h,age} of near) {
          if(h.car.origin===origin || h.other.origin===origin) continue;
          const u=h.tile%w.w-x,v=Math.floor(h.tile/w.w)-y;
          const left=dx*u+dy*v;
          if(Math.abs(dx*v-dy*u)>.01 || left< -1.4 || left>4.75) continue;
          if(h.kind==="rear-end" && stride!==h.tile-h.other.from) continue;
          const car={origin,model:trip.freight?"lorry":"saloon"};
          const tail=body(car,x-.18*dy,y+.18*dx,Math.atan2(dy,dx));
          tail.alpha=Math.min(1,(4.75-left)*3);
          bodies.push(tail);
          queues.push(tail);
          break;
        }
      }
    }
    if(position[f+1]-position[f]>=1e-7)continue;
    const route=trip.route,i=Math.floor(position[f])%route.length;
    waiting.set(origin,[route[i].i,route[(i+1)%route.length].i]);
  }
  return {bodies,victims,roads,timed,waiting,queues};
}

function paintRoadHit(items,w,{scene,t,pair},turns,scale,night) {
  const alpha=Math.min(1,scene.kind && scene.kind!=="junction"?1:(t+.71)*6,(CLEARANCE_TIME-t)*4);
  const x=scene.tile%w.w,y=Math.floor(scene.tile/w.w);
  for(const p of pair){
    const [tx,ty]=viewTile(w,p.tx,p.ty,turns),dir=heading(p.angle,turns);
    const base={tx,ty,kind:"walker",ambientScale:scale,alpha,liftY:0};
    items.push({...base,sprite:roadPatch(dir,scale),alpha:.45*alpha});
    items.push({...base,sprite:motorcar(p.car.model,dir,scale),tint:carPaint(p.car.origin,night)});
  }
  const [a,b]=pair;
  const [tx,ty]=scene.kind && scene.kind!=="junction"
    ? viewTile(w,(a.tx+b.tx)/2,(a.ty+b.ty)/2,turns)
    : viewTile(w,x,y,turns);
  const first=items.length;
  appendImpact(items,tx,ty,heading(pair[0].angle,turns),scale,t,night,false,true);
  for(let k=first;k<items.length;k++)items[k].alpha=(items[k].alpha??1)*alpha;
}

export function accidentScenes(items,world,range,turns,scale,fraction,night,roads=null) {
  const scenes=new Map();
  function add(scene,t) {
    // A crash early in the month can finish its impact animation
    // before dispatch. Keep the patient visible until aid takes over.
    const waiting=scene.pursuit && world.infrastructure?.counts?.hospital &&
      !world.incidents?.includes(scene);
    if (t<-.78 || (t>1.05 && !waiting)) return;
    const x=scene.tile%world.w, y=Math.floor(scene.tile/world.w);
    if (x<range.x0-2 || x>range.x1+2 || y<range.y0-2 || y>range.y1+2) return;
    const {id,species,age,rail,from,car}=scene;
    const dx=x-from%world.w, dy=y-Math.floor(from/world.w);
    let u=x,v=y;
    if (scene.pursuit) {
      // The pursuing fleet already paints the skidding car. Position
      // the crossing pedestrian at that driver's lane on the same clock.
      u-=scene.headingY*.18; v+=scene.headingX*.18;
    } else if (car) {
      const ax=Math.sign(x-car.from%world.w), ay=Math.sign(y-Math.floor(car.from/world.w));
      const lane=car.inner?-.18:.18;
      u-=ay*lane; v+=ax*lane;
      if (!car.scheduled) {
        // A hit-and-run keeps going. The other driver brakes beside
        // the crossing. Freight already occupies its scheduled position.
        const angle=Math.atan2(ay,ax), heading=(HEADINGS+Math.round(HEADINGS*angle/(Math.PI*2))+turns*HEADINGS/4)%HEADINGS;
        const pose=pedestrianCar(world,scene,t);
        const [tx,ty]=viewTile(world,pose.tx,pose.ty,turns);
        const alpha=Math.min(1,Math.max(0,(t+.78)*5),Math.max(0,(1.05-t)*5));
        const base={tx,ty,kind:"walker",ambientScale:scale,liftY:0};
        items.push({...base,sprite:roadPatch(heading,scale),alpha:alpha*.42});
        items.push({...base,sprite:motorcar(car.model,heading,scale),tint:carPaint(car.origin,night),alpha});
      }
    }
    const facing=dx ? dx>0 ? "se":"nw" : dy>0 ? "sw":"ne";
    const visitor={id,citizen:id,kind:"crossing",species,age,facing,frame:1+(Math.floor((t+1)*4)&1),dist:t+1,
      tx:u+dx*Math.min(t,0),ty:v+dy*Math.min(t,0),idle:0,standUntil:0,legs:null};
    if (t>0) {
      visitor.tx+=dx*(scene.fatal ? .1 : .23)*Math.min(t*4,1);
      visitor.ty+=dy*(scene.fatal ? .1 : .23)*Math.min(t*4,1);
      visitor.frame=0;
    }
    // A casualty awaiting a crew stays on the ground until the result.
    const pending=world.patients.has(id) || t<.58 ||
      (!world.incidents?.includes(scene) && world.infrastructure?.counts?.hospital);
    scenes.set(id,t>.05 && (scene.fatal || pending) ? null : visitor);
    if (waiting && t>.62) {
      const [tx,ty]=viewTile(world,x,y,turns);
      items.push({sprite:aidMarker(scale,false),tx:tx+.23,ty:ty+.23,keyAt:[tx+.6,ty+.6],
        kind:"walker",ambientScale:scale,liftY:0,z:1000,alpha:Math.min(1,(t-.62)*6)});
    }
    if (t>=0 && t<.96) {
      const [tx,ty]=viewTile(world,u,v,turns);
      items.push({tx,ty,kind:"walker",sprite:crossingImpact(Math.floor(t*12/.96),scale,rail),
        z:1000,ambientScale:scale,liftY:0,alpha:Math.min(1,(.96-t)*5)});
    }
  }
  for (const scene of world.incidents||[]) add(scene,(fraction+1)*MONTH-scene.at);
  for (const scene of crossingPlan(world).crashes) add(scene,fraction*MONTH-scene.at);
  activeTrainCrashes(world,fraction,(scene,t)=>{
    const x=scene.tile%world.w, y=Math.floor(scene.tile/world.w);
    if (x<range.x0-2 || x>range.x1+2 || y<range.y0-2 || y>range.y1+2) return;
    strike(items,world,scene,t,turns,scale,night);
  });
  for(const row of roads??incidentStreet(world,fraction).roads){
    const x=row.scene.tile%world.w,y=Math.floor(row.scene.tile/world.w);
    if(x>=range.x0-2&&x<=range.x1+2&&y>=range.y0-2&&y<=range.y1+2)
      paintRoadHit(items,world,row,turns,scale,night);
  }
  return scenes;
}
