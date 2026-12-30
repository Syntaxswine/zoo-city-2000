// Stage the exact incident on the tile and clock picked by the simulation.
// A survivor gets back up. The cart and grief rules belong to the next tick.
import { crossingPlan } from "./sim/crossings.js";
import { MONTH } from "./sim/signals.js";
import { crossingImpact } from "./art/crossings.js";
import { HEADINGS, motorcar, carPaint, roadPatch } from "./art/motorcars.js";
import { viewTile } from "./iso/rotation.js";

export function accidentScenes(items,world,range,turns,scale,fraction,night) {
  const scenes=new Map();
  function add(scene,t) {
    if (t<-.78 || t>1.05) return;
    const x=scene.tile%world.w, y=Math.floor(scene.tile/world.w);
    if (x<range.x0-2 || x>range.x1+2 || y<range.y0-2 || y>range.y1+2) return;
    const {id,species,age,rail,from,car,fled}=scene;
    const dx=x-from%world.w, dy=y-Math.floor(from/world.w);
    let u=x,v=y;
    if (car) {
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
    if (t>=0 && t<.96) {
      const [tx,ty]=viewTile(world,u,v,turns);
      items.push({tx,ty,kind:"walker",sprite:crossingImpact(Math.floor(t*12/.96),scale,rail),
        z:1000,ambientScale:scale,liftY:0,alpha:Math.min(1,(.96-t)*5)});
    }
  }
  for (const scene of world.incidents||[]) add(scene,(fraction+1)*MONTH-scene.at);
  for (const scene of crossingPlan(world).crashes) add(scene,fraction*MONTH-scene.at);
  return scenes;
}
