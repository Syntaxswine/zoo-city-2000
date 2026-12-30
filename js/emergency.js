// Emergency motion follows the simulation's road path and month clock.
// A street edit or a camera turn never resolves an incident.
import { ROAD } from "./sim/world.js";
import { crossingPlan } from "./sim/crossings.js";
import { MONTH } from "./sim/signals.js";
import { impactResponse } from "./sim/pursuit-crashes.js";
import { stopVehicles, paintStopVehicle } from "./traffic-stop-display.js";
import { responseProgress, routeOpen } from "./sim/responses.js";
import { viewTile } from "./iso/rotation.js";
import { toScreen } from "./iso/iso.js";
import { boulevardMap, section, taperMap, taperProgress } from "./boulevards.js";
import { DECK_TOP } from "./art/roads.js";
import { HEADINGS, roadPatch } from "./art/motorcars.js";
import { emergencyNozzle, emergencyVehicle } from "./art/emergency.js";
import { aidVehicle, aidMarker } from "./art/ambulance.js";
import { aidPosition } from "./sim/aid.js";
import { aidRouteOpen } from "./sim/aid-routes.js";

const clamp=n=>Math.max(0,Math.min(1,n));

// Round a corner inside its own intersection. Where a boulevard ends,
// the response lane converges with the same eased curve as the pavement.
function point(w,path,s) {
  const k=Math.round(s), i=path[k], u=s-k;
  const out=path[k+1]===undefined ? i-path[k-1] : path[k+1]-i;
  const into=k===0 ? out : i-path[k-1];
  const dx=d=>Math.abs(d)===1 ? d : 0, dy=d=>Math.abs(d)===w.w ? Math.sign(d) : 0;
  const radius=.38, q=clamp(.5+u/(2*radius));
  const a=Math.abs(u)<radius ? -radius*(1-q)**2 : Math.min(0,u);
  const b=Math.abs(u)<radius ? radius*q*q : Math.max(0,u);
  let x=i%w.w+a*dx(into)+b*dx(out), y=Math.floor(i/w.w)+a*dy(into)+b*dy(out);
  const t=taperMap(w).get(i);
  if (t) {
    const ew=!!(t.end&10), lateral=ew ? y : x;
    const row=section(w,i,boulevardMap(w)[i]);
    const first=ew ? Math.floor(row[0]/w.w) : row[0]%w.w;
    const along=ew ? x-i%w.w : y-Math.floor(i/w.w);
    const p=taperProgress(t,t.end&6 ? along : -along);
    const remaining=t.toTwo ? 1 : 2;
    const start=first+(!t.drop ? 1 : t.drop&9 ? row.length-remaining : 0);
    const end=start+(t.toTwo ? 0 : 1);
    const shift=(Math.max(start,Math.min(end,lateral))-lateral)*p;
    if (ew) y+=shift;
    else x+=shift;
  }
  const lift=j=>w.road[j]===ROAD.BRIDGE ? DECK_TOP : 0;
  const edge=path[k+Math.sign(u)];
  const liftY=lift(i)+(lift(edge)-lift(i))*Math.max(0,2*Math.abs(u)-.5);
  return {x,y,liftY};
}

export function responsePose(w,r,fraction) {
  const distance=responseProgress(r,fraction), last=r.path.length-1;
  const at=point(w,r.path,distance);
  const back=point(w,r.path,Math.max(0,distance-.01));
  const next=point(w,r.path,Math.min(last,distance+.01));
  const i=r.path[0];
  let angle=last ? Math.atan2(next.y-back.y,next.x-back.x)
    : w.road[i+w.w] || w.road[i-w.w] ? Math.PI/2 : 0;
  if (r.phase==="return") angle+=Math.PI;
  if (r.phase==="scene" && (!r.traffic || r.watched)) angle+=Math.PI*clamp((fraction-.76)/.24);
  // Keep the centre clear of both queues when overtaking. Pull to the
  // side at the call, then swing round for the trip home.
  const curb=(r.traffic ? .29 : .17)*clamp(1-(last-distance)*2);
  const cos=Math.cos(angle), sin=Math.sin(angle);
  const spraying=r.kind==="fire" && (r.phase==="scene" && fraction<.76 ||
    r.phase==="outbound" && distance===last);
  const priority=!r.patrol && r.phase==="outbound" && distance<last;
  return {r,tx:at.x-sin*curb,ty:at.y+cos*curb,angle,cos,sin,liftY:at.liftY,spraying,priority,
    steam:r.phase==="scene" ? clamp((1-fraction)*3) : 0};
}

// A route can be severed between ticks. Recheck on edits, never flood
// the network per frame, and leave the actual decision to the simulation.
const checked=new WeakMap();
function visible(w,v) {
  const entry=checked.get(v);
  if (entry && entry.tick===w.tick && entry.revision===w._roadRevision && entry.edits===w.log.length)
    return entry.open;
  const open=aidRouteOpen(w,v);
  checked.set(v,{tick:w.tick,revision:w._roadRevision,edits:w.log.length,open});
  return open;
}

export function aidPose(w,call,v,fraction) {
  const {distance,turn,arrived,home}=aidPosition(call,v,fraction);
  const last=v.path.length-1, i=v.path[0];
  // Stop short of the stretcher. The ambulance passes down the middle,
  // while the cart keeps to the outer edge even on a shared approach.
  const pos=distance-.32*Math.min(1,distance / Math.max(last,1));
  const at=point(w,v.path,pos), a=point(w,v.path,Math.max(0,pos-.01));
  const b=point(w,v.path,Math.min(last,pos+.01));
  const tangent=last ? Math.atan2(b.y-a.y,b.x-a.x)
    : w.road[i+w.w] || w.road[i-w.w] ? Math.PI/2 : 0;
  const angle=tangent+Math.PI*turn;
  const ambulance=v.kind==="ambulance", lane=(ambulance ? -.08 : .25)*Math.cos(turn*Math.PI);
  const r={kind:v.kind,station:v.station,target:call.tile,phase:call.phase,path:v.path,progress:distance};
  return {r,call,home,angle,tx:at.x-Math.sin(tangent)*lane,ty:at.y+Math.cos(tangent)*lane,
    cos:Math.cos(angle),sin:Math.sin(angle),liftY:at.liftY,
    priority:ambulance && !arrived && call.phase==="outbound",
    loaded:call.phase==="return" && (ambulance ? call.winner==="ambulance" && !call.fatal : call.collected)};
}

export function responding(w,fraction) {
  const vehicles=[];
  const plan=w.responses.some(r=>r.patrol && !r.offDuty && (!r.stop || r.stop.phase==="chase"))
    ? crossingPlan(w) : null;
  for (const r of w.responses) if (routeOpen(w,r)) {
    const approach=plan?.sightings?.get(r.station), hit=plan?.collisions.get(r.station);
    if (hit && fraction*MONTH>=hit.at) vehicles.push(...stopVehicles(w,impactResponse(w,r,hit),fraction,null,point));
    else if (r.stop || approach) vehicles.push(...stopVehicles(w,r,fraction,approach,point,hit));
    else vehicles.push(responsePose(w,r,fraction));
  }
  for (const call of w.aid?.calls || []) {
    for (const v of [call.ambulance,call.cart]) if (v && visible(w,v)) {
      const pose=aidPose(w,call,v,fraction);
      if (!pose.home) vehicles.push(pose);
    }
  }
  return vehicles;
}

export function appendResponses(items,w,vehicles,scale,turns,night,time,still) {
  for (const vehicle of vehicles) {
    if (vehicle.stop) {
      paintStopVehicle(items,w,vehicle,scale,turns,night,still);
      continue;
    }
    const {r,tx:x,ty:y,angle,liftY,spraying,call,loaded}=vehicle;
    const [tx,ty]=viewTile(w,x,y,turns);
    const heading=(Math.round(angle*HEADINGS/(2*Math.PI))+turns*HEADINGS/4+HEADINGS)%HEADINGS;
    const flash=!r.patrol && r.phase!=="return" && (still || (Math.floor(time*4)+r.station)%2===0);
    const sprite=call ? aidVehicle(r.kind,heading,scale,flash,loaded)
      : emergencyVehicle(r.kind,heading,scale,flash);
    const item={sprite,tx,ty,kind:"walker",ambientScale:scale,liftY};
    items.push({...item,sprite:roadPatch(heading,scale),alpha:.5});
    if (night && !w.wall[r.path[Math.round(r.progress)]])
      items.push({...item,sprite:roadPatch(heading,scale,true),alpha:.32});
    if (spraying) {
      const [x1,y1]=viewTile(w,r.target%w.w,Math.floor(r.target/w.w),turns);
      const nozzle=emergencyNozzle(heading);
      const [sx,sy]=toScreen(nozzle.dx,nozzle.dy);
      const [ex,ey]=toScreen(x1-tx,y1-ty);
      item.hose={sx,sy:sy-nozzle.height,ex,ey:ey+liftY-10-4*w.tier[r.target]};
    }
    items.push(item);
  }
  for (const call of w.aid?.calls || []) {
    if (call.phase==="return") continue;
    const [tx,ty]=viewTile(w,call.tile%w.w,Math.floor(call.tile/w.w),turns);
    const sprite=aidMarker(scale,still || Math.floor(time*3)%2===0);
    // The incident flag needs to clear a WALK post on the next corner.
    items.push({sprite,tx:tx+.23,ty:ty+.23,keyAt:[tx+.6,ty+.6],
      kind:"walker",ambientScale:scale,liftY:0,z:1000});
  }
}

// Paint in the engine's depth pass, so a nearer roof hides the spray.
export function spray(ctx,item,time) {
  const {sx,sy,ex,ey}=item.hose, scale=item.ambientScale;
  const height=11+Math.abs(ex-sx)*.12;
  ctx.save();
  ctx.scale(scale,scale);
  ctx.lineCap="round";
  ctx.strokeStyle="#9fd6e3c0";
  ctx.lineWidth=1.2;
  ctx.beginPath();
  ctx.moveTo(sx,sy);
  ctx.quadraticCurveTo((sx+ex)/2,(sy+ey)/2-2*height,ex,ey);
  ctx.stroke();
  ctx.fillStyle="#ebffff";
  for (let k=0;k<20;k++) {
    const q=(time*1.7+k/20)%1;
    ctx.fillRect(sx+(ex-sx)*q,sy+(ey-sy)*q-4*q*(1-q)*height,.85,.65);
    const a=k*2.4, d=6*((time*2+k/20)%1);
    ctx.fillRect(ex+d*Math.cos(a),ey-d*Math.abs(Math.sin(a)),.68,.8);
  }
  ctx.restore();
}
