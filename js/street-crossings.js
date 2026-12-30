// Stage the exact incident on the tile and clock picked by the simulation.
// A survivor gets back up. The cart and grief rules belong to the next tick.
import { crossingPlan, activeTrainCrashes, CLEARANCE_TIME } from "./sim/crossings.js";
import { MONTH } from "./sim/signals.js";
import { crossingImpact } from "./art/crossings.js";
import { aidMarker } from "./art/ambulance.js";
import { railImpact } from "./art/rail-impact.js";
import { trainSteam } from "./art/trains.js";
import { HEADINGS, motorcar, carPaint, roadPatch } from "./art/motorcars.js";
import { viewTile } from "./iso/rotation.js";

// The motor trip is sampled by the simulation even outside the view.
// Carry its exact direction, speed and lane through the impact. The
// bonnet slews with the train, then the body rebounds on its springs.
const soot=Object.freeze({Z:"^","(":"3","*":"2"});
function strike(items,world,scene,t,turns,s,night) {
  const {tile,heading,at,car}=scene;
  const dx=(tile-car.from)%world.w, dy=Math.trunc((tile-car.from)/world.w);
  const hx=heading%world.w, hy=Math.trunc(heading/world.w);
  const hit=Math.max(0,t), recoil=1-Math.exp(-hit*6);
  const yaw=(dx*hy-dy*hx)*recoil*(1.17+.24*Math.sin(hit*10)/(1+hit*4));
  const angle=Math.atan2(dy,dx)+yaw;
  const facing=(Math.round(angle*HEADINGS/(2*Math.PI))+HEADINGS+turns*HEADINGS/4)%HEADINGS;
  const lane=car.inner ? -.18 : .18;
  const along=(at-car.at+Math.min(t,0))*car.speed-.58*recoil;
  const x=tile%world.w+along*dx-lane*dy+.56*recoil*hx;
  const y=Math.floor(tile/world.w)+along*dy+lane*dx+.56*recoil*hy;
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

export function accidentScenes(items,world,range,turns,scale,fraction,night) {
  const scenes=new Map();
  function add(scene,t) {
    // A crash early in the month can finish its impact animation
    // before dispatch. Keep the patient visible until aid takes over.
    const waiting=scene.pursuit && world.infrastructure?.counts?.hospital &&
      !world.incidents?.includes(scene);
    if (t<-.78 || (t>1.05 && !waiting)) return;
    const x=scene.tile%world.w, y=Math.floor(scene.tile/world.w);
    if (x<range.x0-2 || x>range.x1+2 || y<range.y0-2 || y>range.y1+2) return;
    const {id,species,age,rail,from,car,fled}=scene;
    const dx=x-from%world.w, dy=y-Math.floor(from/world.w);
    let u=x,v=y;
    if (scene.pursuit) {
      // The pursuing fleet already paints the skidding car. Position
      // the crossing pedestrian at that driver's lane on the same clock.
      u-=scene.headingY*.18; v+=scene.headingX*.18;
    } else if (car) {
      const ax=Math.sign(x-car.from%world.w), ay=Math.sign(y-Math.floor(car.from/world.w));
      u-=ay*.18; v+=ax*.18;
      if (!car.scheduled) {
        // A hit-and-run keeps going. The other driver brakes beside
        // the crossing. Freight already occupies its scheduled position.
        const angle=Math.atan2(ay,ax), heading=(HEADINGS+Math.round(HEADINGS*angle/(Math.PI*2))+turns*HEADINGS/4)%HEADINGS;
        const dist=t<0 ? t*1.95 : fled ? t*3.2 : .60*(1-Math.exp(-t*3.1));
        const [tx,ty]=viewTile(world,u+dist*ax,v+dist*ay,turns);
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
  return scenes;
}
