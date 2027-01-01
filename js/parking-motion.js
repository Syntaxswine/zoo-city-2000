// A gate remains a single road address for routing and traffic signals.
// Inside it the motorist follows a private drive, measured in tile lengths.
// Keep the heading of the chassis while backing out of a space.
import { bookVisitor } from "./sim/parking.js";
import { viewVector } from "./iso/rotation.js";
import { bayRows, courtDrive, courtInset } from "./parking-layout.js";

const Q=Math.PI/2;

function local(space,w,x,y,angle) {
  const {side,anchor,facing}=space, mid=side/2;
  const [dx,dy]=viewVector(x-mid,y-mid,facing);
  return {tx:anchor%w+mid-.5+dx,ty:Math.floor(anchor/w)+mid-.5+dy,angle:angle+Q*facing};
}

// Matches the painted wheel stops in art/parking.js. Number opposite
// bays together so both rows fill from the far end of the aisle.
export function parkedPose(space,w) {
  if (space.strip) {
    // Five nose-in bays share a three-tile kerb. Rotate around the
    // middle cell of the actual strip, including on a west/east road.
    const {anchor,width,height,facing,bay}=space;
    const [dx,dy]=viewVector((bay-2)*.58,0,facing);
    return {tx:anchor%w+(width-1)/2+dx,ty:Math.floor(anchor/w)+(height-1)/2+dy,angle:Q*(facing-1)};
  }
  if (space.side===1) return local(space,w,.5,.5,-Q);
  const right=space.bay&1;
  if (space.court) return local(space,w,right ? 3-courtInset : courtInset,bayRows(space.court)[space.bay>>1],right ? 0 : Math.PI);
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
  const drive=space.court && courtDrive(space.court,w);
  // Give right angles circular tangents and straight sections equal spacing.
  function follow(p) {
    const a=samples.at(-1), distance=Math.hypot(p.tx-a.tx,p.ty-a.ty);
    const handle=distance*(Math.cos(p.angle-a.angle)<.5 ? .39 : .33);
    bend(p,handle,handle);
  }
  if (space.strip) {
    // Some bays are half a car length past the gate centre. Complete
    // the lateral part of the turn on the street, clear of the next bay.
    const along=(stall.tx-entry.tx)*Math.cos(entry.angle)+(stall.ty-entry.ty)*Math.sin(entry.angle);
    bend(stall,Math.max(.07,along*.62),.68);
  } else if (side===1) {
    bend(stall,.42,.46);
  } else if (drive) {
    bend(drive[0],.38,.34);
    for (let i=1;i<drive.length;i++) follow(drive[i]);
    const y=bayRows(space.court)[space.bay>>1];
    if (y<2.3) follow(at(1.5,y+.4,-Q));
    bend(stall,y<2.3 ? .27 : .08,.43);
  } else {
    bend(at(1.5,2.82,-Q),.38,.34);
    const y=.41+.59*(space.bay>>1);
    bend(at(1.5,y+.47,-Q),.05,.05);
    bend(stall,.35,.43);
  }
  const rest=samples.at(-1).s;
  if (space.strip) {
    const dx=Math.cos(exit.angle),dy=Math.sin(exit.angle);
    const dot=dx*Math.cos(stall.angle)+dy*Math.sin(stall.angle);
    if (dot<-.75) {
      // A boulevard crossover or a side street lies directly behind
      // us. Back out at right angles, then turn into that street.
      const sign=(exit.tx-stall.tx)*dy<(exit.ty-stall.ty)*dx ? 1 : -1;
      const a=sign*dy,b=-sign*dx;
      bend({tx:exit.tx-.5*dx-.34*a,ty:exit.ty-.5*dy-.34*b,angle:Math.atan2(b,a)},.72,.21,true);
      bend(exit,.22,.25);
    } else {
      // Back towards the far side of our lane before driving forward.
      const span=(exit.tx-stall.tx)*dx+(exit.ty-stall.ty)*dy;
      const pull=Math.min(1.13,span+.32);
      bend({tx:exit.tx-pull*dx,ty:exit.ty-pull*dy,angle:exit.angle},.68,.19,true);
      bend(exit,pull/3,pull/3);
    }
  } else if (side===1) {
    // Reverse onto the correct side of the street, then drive off.
    const dx=Math.cos(exit.angle),dy=Math.sin(exit.angle);
    bend({tx:exit.tx-.53*dx,ty:exit.ty-.53*dy,angle:exit.angle},.48,.31,true);
    bend(exit,.17,.17);
  } else if (drive) {
    const y=bayRows(space.court)[space.bay>>1];
    bend(at(1.5,Math.max(.35,y-.39),Q),.48,.26,true);
    const outward=courtDrive(space.court,w,true);
    for (let i=outward.length-1;i>=0;i--) follow({...outward[i],angle:outward[i].angle+Math.PI});
    bend(exit,.34,.38);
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
    if (holdsVisitorBay(c)) bookVisitor(counts,visit);
  }
  return counts;
}

export function reserveVisitor(run,cars,spaces,reserved) {
  const visit=run.parking;
  if (!visit) return true;
  visit.index=run.route.findIndex(leg=>leg.visit);
  // A strip bay fixes the street tile, so routing already selected it.
  if (visit.strip) return true;
  const busy=new Set();
  for (const c of cars) {
    const other=c.run?.parking;
    if (other?.anchor===visit.anchor && holdsVisitorBay(c)) busy.add(other.bay);
  }
  for (let bay=spaces-1;bay>=reserved;bay--) {
    if (busy.has(bay)) continue;
    visit.side=3;
    visit.bay=bay;
    return true;
  }
  return false;
}
