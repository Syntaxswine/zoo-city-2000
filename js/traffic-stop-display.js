// The red lamp and both cars follow the recorded sighting. A month
// boundary, a rotated camera or a replay never starts a second chase.
import { stopProgress } from "./sim/traffic-stops.js";
import { MONTH } from "./sim/signals.js";
import { motorcar, roadPatch, carPaint, HEADINGS } from "./art/motorcars.js";
import { emergencyVehicle } from "./art/emergency.js";
import { appendStopArt } from "./art/traffic-stop.js";
import { appendImpact } from "./art/pursuit-impact.js";
import { viewTile } from "./iso/rotation.js";

const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));

// Align the fleeing car's bonnet with the site of contact, then turn
// around the front axle. The other motorist comes from the sampled trip,
// never a randomly chosen parked car or an emergency responder.
function collide(w,vehicles,hit,t,fade) {
  const [,car]=vehicles, s=car.stop, k=hit.k??s.end;
  const tile=s.path[k], x=tile%w.w, y=Math.floor(tile/w.w);
  const step=tile-s.path[k-1], dx=step%w.w, dy=Math.trunc(step/w.w);
  const side=(tile^s.driverId)&1 ? 1 : -1, both=hit.kind==="car";
  const turn=ease((t+.38)/.38), skid=1-Math.exp(-6*Math.max(0,t));
  const along=(both ? -.32 : -.29)+skid*.08, lane=both ? side*(.04+.12*skid) : .18;
  const incoming=Math.atan2(dy,dx);
  // Keep the approach moving right up to contact, including at bends.
  const d=along+Math.min(0,t)*1.4;
  car.tx+=(x+dx*d-dy*lane-car.tx)*turn;
  car.ty+=(y+dy*d+dx*lane-car.ty)*turn;
  const a=incoming-car.angle;
  car.angle+=Math.atan2(Math.sin(a),Math.cos(a))*turn+
    side*((both ? -.32 : -.12)*turn+skid*(both ? 1.31 : .56));
  car.cos=Math.cos(car.angle);car.sin=Math.sin(car.angle);
  car.impactTime=t;
  car.incoming=incoming;
  car.carHit=both;
  car.alpha=fade;
  car.wreck=t>=0;
  if (!both || t<-.72) return;
  // Separate on recoil. Both cars are held for the same clearance interval.
  const other=hit.car||hit, way=tile-other.from;
  const bx=way%w.w, by=Math.trunc(way/w.w);
  const angle=Math.atan2(by,bx)-side*skid*.65;
  const drift=.3+.26*skid, drive=Math.min(0,t)*(other.speed||0);
  vehicles.push({r:car.r,stop:s,other,angle,cos:Math.cos(angle),sin:Math.sin(angle),
    tx:x+dx*drift+dy*side*.09+bx*drive,ty:y+dy*drift-dx*side*.09+by*drive,
    liftY:car.liftY,alpha:fade*clamp((t+.72)*6),lights:false,wreck:t>=0});
}

// Reuse the station route's corners and boulevard tapers. Turn toward
// the pavement as the driver brakes, then settle parallel to the kerb.
export function stopVehicles(w,r,fraction,approach,point,pending=null) {
  const s=approach?.stop || r.stop;
  const {phase,path,end}=s;
  const hit=s.impact||pending;
  const since=hit ? (w.tick-(hit.tick??w.tick)+fraction)*MONTH-hit.at : 0;
  const clearing=s.impact && w.tick-s.impact.tick===2 ? ease((fraction-.56)/.44) : 0;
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
  const police=approach ? s.start : !s.impact ? clock.police :
    Math.min(clock.police,s.impact.police+Math.max(0,since)*3);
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
  const slide=s.slipped || hit ? 0 : ease(1-(end-driver)/1.55);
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
  if (clearing) squad.angle+=Math.PI*clearing;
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
  const vehicles=[squad,car];
  if (hit) collide(w,vehicles,hit,since,1-clearing);
  return vehicles;
}

export function paintStopVehicle(items,w,v,scale,turns,night,still) {
  const {stop:s,lights,age,angle,offender,alpha=1}=v;
  if (alpha<=0) return;
  const [tx,ty]=viewTile(w,v.tx,v.ty,turns);
  const heading=(Math.round(angle*HEADINGS/(2*Math.PI))+turns*HEADINGS/4+HEADINGS)%HEADINGS;
  const flash=lights && (still || Math.floor(age*4)%2===0);
  const trip=v.other || (offender ? s : null);
  const sprite=trip ? motorcar(trip.model,heading,scale) : emergencyVehicle("police",heading,scale,flash);
  const item={sprite,tx,ty,kind:"walker",ambientScale:scale,liftY:v.liftY,alpha};
  items.push({...item,sprite:roadPatch(heading,scale),alpha:.5*alpha});
  if (night) items.push({...item,sprite:roadPatch(heading,scale,true),alpha:.36*alpha});
  if (trip) item.tint=carPaint(trip.origin,night);
  items.push(item);
  if (offender && v.impactTime!=null && v.impactTime>=-.5) {
    const direction=(Math.round(v.incoming*HEADINGS/(2*Math.PI))+turns*HEADINGS/4+HEADINGS)%HEADINGS;
    const start=items.length;
    appendImpact(items,tx,ty,heading,scale,v.impactTime,night,still,v.carHit,v.liftY,direction);
    if (alpha<1) for (let k=start;k<items.length;k++) items[k].alpha=(items[k].alpha??1)*alpha;
  } else if (lights && !(offender && s.phase==="ticket" && age>=3))
    appendStopArt(items,item,heading,offender?"driver":"police",s.phase,Math.max(0,age),night,still);
}
