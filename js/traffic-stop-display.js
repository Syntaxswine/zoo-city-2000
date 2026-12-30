// The red lamp and both cars follow the recorded sighting. A month
// boundary, a rotated camera or a replay never starts a second chase.
import { stopProgress } from "./sim/traffic-stops.js";
import { MONTH } from "./sim/signals.js";
import { motorcar, roadPatch, carPaint, HEADINGS } from "./art/motorcars.js";
import { emergencyVehicle } from "./art/emergency.js";
import { appendStopArt } from "./art/traffic-stop.js";
import { viewTile } from "./iso/rotation.js";

const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));

// Reuse the station route's corners and boulevard tapers. Turn toward
// the pavement as the driver brakes, then settle parallel to the kerb.
export function stopVehicles(w,r,fraction,approach,point) {
  const s=approach?.stop || r.stop;
  const {phase,path,end}=s;
  const witnessed=!approach || fraction*MONTH>=approach.at;
  const clock=approach ? null : stopProgress(r,fraction);
  const time=approach ? fraction*MONTH-approach.at : clock.t;
  const squadPath=approach ? approach.path : r.path;
  const chase=phase==="chase" || phase==="pulling";
  const leaving=phase==="escape" || (phase==="ticket" && time>=3);
  const out=phase==="escape" ? fraction : leaving ? clamp((time-3)/MONTH) : 0;
  let driver=approach ? Math.max(0,s.cross+time*approach.speed) :
    leaving ? Math.min(path.length-1,end+out*(phase==="escape"?4:2.6*out)) : clock.driver;
  // They can pass one another on the same tile. Let the civilian clear
  // the bonnet before the patrol swings across the centre line.
  if (squadPath[s.start]===s.tile && chase && s.head<1) {
    const separation=approach ? ease(fraction*2) : 1-ease(time);
    driver+=(1-s.head)*separation;
  }
  const police=approach ? s.start : clock.police;
  function body(route,d,lane) {
    const at=point(w,route,d);
    const a=point(w,route,Math.max(0,d-.012)), b=point(w,route,Math.min(route.length-1,d+.012));
    let angle=Math.atan2(b.y-a.y,b.x-a.x);
    const cos=Math.cos(angle),sin=Math.sin(angle);
    return {r,tx:at.x-sin*lane,ty:at.y+cos*lane,liftY:at.liftY,
      angle,cos,sin,priority:witnessed && chase,stop:s,age:time,lights:witnessed};
  }
  // An officer can be facing the opposite way. Park in the original
  // lane, swing round while the offender passes, then follow the new
  // road. A hairpin in the combined route has no tangent at its tip.
  const slide=s.slipped ? 0 : ease(1-(end-driver)/1.55);
  const squad=body(squadPath.slice(s.start),police-s.start,.08+slide*.19);
  if (approach) {
    const now=fraction*MONTH, turn=Math.min(approach.at,MONTH-.47);
    const u=ease((now-turn)/(MONTH-turn));
    const d=r.progress+(s.start-r.progress)*clamp(now/Math.max(.06,approach.at));
    const start=body(r.path,d,0);
    if (r.phase==="return") start.angle+=Math.PI;
    const delta=squad.angle-start.angle;
    squad.angle=start.angle+u*Math.atan2(Math.sin(delta),Math.cos(delta));
    const curb=(r.phase==="return" ? -1 : 1)*(.19+.1*ease(1-Math.abs(d-s.start)));
    const sx=start.tx-start.sin*curb,sy=start.ty+start.cos*curb;
    squad.tx=sx+(squad.tx-sx)*u;
    squad.ty=sy+(squad.ty-sy)*u;
  }
  if (leaving) squad.angle+=Math.PI*ease((out-.26)/.74);
  squad.cos=Math.cos(squad.angle); squad.sin=Math.sin(squad.angle);
  let weave=s.reason==="reckless" && approach ? .34*ease(1-Math.abs(time)/.6) : 0;
  const car=body(path,driver,.18+.11*slide*(1-ease(out*1.6)));
  if (approach) {
    // Leave the oncoming patrol's lane clear. If overtaking a parked
    // squad in the same direction, steer fully around its rear wing.
    const x=squad.tx-car.tx, y=squad.ty-car.ty, along=x*car.cos+y*car.sin;
    const side=y*car.cos-x*car.sin;
    if (Math.abs(side)<.64) {
      const nearby=ease((1.45-Math.abs(along))/.78);
      if (side<-.2) weave*=1-nearby;
      else weave=Math.max(weave,.36*nearby);
    }
  }
  car.tx+=car.sin*weave;car.ty-=car.cos*weave;
  car.offender=true;
  car.angle+=.10*Math.sin(slide*Math.PI)+(weave ? Math.sign(time)*.36*Math.sin(weave/.36*Math.PI) : 0);
  car.cos=Math.cos(car.angle);car.sin=Math.sin(car.angle);
  car.alpha=leaving ? clamp((1-out)*5) : approach ? clamp(fraction*10) : 1;
  return [squad,car];
}

export function paintStopVehicle(items,w,v,scale,turns,night,still) {
  const {stop:s,lights,age,angle,offender,alpha=1}=v;
  if (alpha<=0) return;
  const [tx,ty]=viewTile(w,v.tx,v.ty,turns);
  const heading=(Math.round(angle*HEADINGS/(2*Math.PI))+turns*HEADINGS/4+HEADINGS)%HEADINGS;
  const flash=lights && (still || Math.floor(age*4)%2===0);
  const sprite=offender ? motorcar(s.model,heading,scale) : emergencyVehicle("police",heading,scale,flash);
  const item={sprite,tx,ty,kind:"walker",ambientScale:scale,liftY:v.liftY,alpha};
  items.push({...item,sprite:roadPatch(heading,scale),alpha:.5*alpha});
  if (night) items.push({...item,sprite:roadPatch(heading,scale,true),alpha:.36*alpha});
  if (offender) item.tint=carPaint(s.origin,night);
  items.push(item);
  if (lights && !(offender && s.phase==="ticket" && age>=3))
    appendStopArt(items,item,heading,offender?"driver":"police",s.phase,Math.max(0,age),night,still);
}
