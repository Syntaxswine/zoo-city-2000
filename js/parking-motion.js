// A gate remains a single road address for routing and traffic signals.
// Inside it the motorist follows a private drive, measured in tile lengths.
// Keep the heading of the chassis while backing out of a space.
import { viewVector } from "./iso/rotation.js";

const Q=Math.PI/2;

function local(space,w,x,y,angle) {
  const {side,anchor,facing}=space, mid=side/2;
  const [dx,dy]=viewVector(x-mid,y-mid,facing);
  return {tx:anchor%w+mid-.5+dx,ty:Math.floor(anchor/w)+mid-.5+dy,angle:angle+Q*facing};
}

// Matches the painted wheel stops in art/parking.js. Number opposite
// bays together so both rows fill from the far end of the aisle.
export function parkedPose(space,w) {
  if (space.side===1) return local(space,w,.5,.5,-Q);
  const right=space.bay&1;
  return local(space,w,right ? 2.40 : .60,.41+.59*(space.bay>>1),right ? 0 : Math.PI);
}

export function parkingFlow(space,w,entry,exit) {
  const samples=[{...entry,s:0}], {side}=space;
  const at=(x,y,angle)=>local(space,w,x,y,angle);
  // Control points lie along the front wheels' tangents. Limit the
  // angular rate on the tighter turn out of a back-row stall.
  function bend(end,from,to,reverse=false) {
    const start=samples.at(-1);
    const sign=reverse ? -1 : 1;
    const a=start.tx+sign*from*Math.cos(start.angle), b=start.ty+sign*from*Math.sin(start.angle);
    const c=end.tx-sign*to*Math.cos(end.angle), d=end.ty-sign*to*Math.sin(end.angle);
    for (let k=1;k<=20;k++) {
      const t=k/20,u=1-t;
      const tx=u*u*u*start.tx+3*t*u*u*a+3*t*t*u*c+t*t*t*end.tx;
      const ty=u*u*u*start.ty+3*t*u*u*b+3*t*t*u*d+t*t*t*end.ty;
      const dx=u*u*(a-start.tx)+2*u*t*(c-a)+t*t*(end.tx-c);
      const dy=u*u*(b-start.ty)+2*u*t*(d-b)+t*t*(end.ty-d);
      const last=samples.at(-1),delta=Math.atan2(dy*sign,dx*sign)-last.angle;
      const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
      const s=last.s+Math.max(Math.hypot(tx-last.tx,ty-last.ty),Math.abs(turn)*.21);
      samples.push({tx,ty,s,angle:last.angle+turn});
    }
  }
  const stall=parkedPose(space,w);
  if (side===1) {
    bend(stall,.42,.46);
  } else {
    bend(at(1.5,2.82,-Q),.38,.34);
    const y=.41+.59*(space.bay>>1);
    bend(at(1.5,y+.47,-Q),.05,.05);
    bend(stall,.35,.43);
  }
  const rest=samples.at(-1).s;
  if (side===1) {
    // Reverse onto the correct side of the street, then drive off.
    const dx=Math.cos(exit.angle),dy=Math.sin(exit.angle);
    bend({tx:exit.tx-.53*dx,ty:exit.ty-.53*dy,angle:exit.angle},.48,.31,true);
    bend(exit,.17,.17);
  } else {
    const y=.41+.59*(space.bay>>1);
    bend(at(1.5,Math.max(.36,y-.49),Q),.59,y<.5 ? .09 : .32,true);
    bend(at(1.5,2.82,Q),.37,.35);
    bend(exit,.34,.38);
  }
  const length=samples.at(-1).s;
  return {samples,length,parkAt:rest/length,space};
}

// Release the visitor space as the car backs out. The driveway stays
// exclusive until that car clears the gate. Count a bay the same way
// in the inspector and when dispatching another visitor.
export function holdsVisitorBay(c) {
  const visit=c.run?.parking;
  return !!visit && (c.trip<visit.index ||
    (c.trip===visit.index && c.t<=c.road.flow.parkAt));
}

// Per refresh and dispatch, never per simulation tile or per road sample.
export function visitorLoads(cars) {
  const counts=new Map();
  for (const c of cars) {
    const visit=c.run?.parking;
    if (holdsVisitorBay(c)) counts.set(visit.anchor,(counts.get(visit.anchor)||0)+1);
  }
  return counts;
}

export function reserveVisitor(run,cars,spaces,reserved) {
  const visit=run.parking;
  if (!visit) return true;
  const busy=new Set();
  for (const c of cars) {
    const other=c.run?.parking;
    if (other?.anchor===visit.anchor && holdsVisitorBay(c)) busy.add(other.bay);
  }
  for (let bay=spaces-1;bay>=reserved;bay--) {
    if (busy.has(bay)) continue;
    visit.side=3;
    visit.bay=bay;
    visit.index=run.route.findIndex(leg=>leg.visit);
    return true;
  }
  return false;
}
