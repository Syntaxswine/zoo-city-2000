// An overtaking car follows the same route and its original stops. Between
// two points on a straight, move across one lane and steer back. The swept
// body, the actual car and a reversing driver all use this same curve.
import { ROAD } from "./sim/world.js";
import { isRiskTaker } from "./sim/risk.js";
import { chance, impatient, marked } from "./sim/signals.js";
import { RIGHT } from "./motor-trips.js";

const SWEEP=.78, OFFSET=2*RIGHT;
export const along=(path,p)=>(p.tx-path.tx)*path.cos+(p.ty-path.ty)*path.sin;

export function passingPose(path,p) {
  if (!path) return p;
  const d=along(path,p), edge=Math.min(d,path.end-d);
  if (edge<=0) return p;
  const u=Math.min(1,edge/SWEEP);
  const left=OFFSET*u*u*(3-2*u);
  const slope=(d<path.end/2 ? -1 : 1)*OFFSET*6*u*(1-u)/SWEEP;
  const angle=path.angle+Math.atan(slope);
  return {tx:p.tx+path.sin*left,ty:p.ty-path.cos*left,
    angle,cos:Math.cos(angle),sin:Math.sin(angle)};
}

// Try once on approach to a stopped vehicle, while there's still space
// for a car length of steering. A driver already nose to tail must wait.
export function tryPass(w,car,leader,cars,step,wide,priority) {
  if (car.pass || !car.run || car.run.drive || car.road.turn || car.road.flow ||
      car.road.inner || car.backing>0 || car.force>0 || car.drive<.45 ||
      !(leader.hold>.24 || leader.atLight || leader.wait>.3) ||
      !isRiskTaker(w,car.run.driverId)) return;
  const p=car.pose, b=leader.pose, gap=along(p,b);
  if (gap<1.45 || gap>1.73 || Math.abs((b.ty-p.ty)*p.cos-(b.tx-p.tx)*p.sin)>.07 ||
      p.cos*b.cos+p.sin*b.sin<.98 || leader.passedBy ||
      (car.triedAt===car.trip && car.triedId===leader.id)) return;
  car.triedAt=car.trip;
  car.triedId=leader.id;
  if (chance(car.run.driverId^w.seedNum,leader.road.i,0x9512+car.trip)>.8) return;

  // Require room to merge before any bend, stop, railway, tunnel, bridge
  // or change of width. Only cut across a junction to run its red light.
  const route=car.run.route, end=gap+1.3+SWEEP;
  const stride=step[car.road.outgoing], last=Math.floor(car.t+end);
  let red=-1;
  for (let j=0;j<=last;j++) {
    const k=car.index+j, part=route[k];
    if (!part || part.home || part.visit || part.inner || part.flow || part.curb ||
        route[k+1]?.i-part.i!==stride) return;
    const i=part.i;
    if (w.road[i]!==ROAD.ROAD || w.rail[i] || w.wall[i] || wide[i]!==wide[car.road.i]) return;
    if (marked(w,i)) {
      if (!leader.atLight || i!==leader.road.i+stride || !impatient(w,i,car.run)) return;
      red=i;
    }
  }
  // Check the opposing lane, intersecting streets, the space ahead of
  // the queue and priority vehicles. Never reserve a gap through a car.
  for (const other of cars) {
    if (other===car || other===leader) continue;
    const q=other.pose, d=along(p,q);
    if (d<-.4 || d>end+5) continue;
    const side=Math.abs((q.ty-p.ty)*p.cos-(q.tx-p.tx)*p.sin);
    const heading=q.cos*p.cos+q.sin*p.sin;
    if (side<.86 && (d<end+.75 || heading<0) || side<4 && Math.abs(heading)<.5 && d<end+1) return;
  }
  for (const q of priority) if (Math.hypot(q.tx-p.tx,q.ty-p.ty)<end+2) return;
  return {tx:p.tx,ty:p.ty,cos:p.cos,sin:p.sin,angle:p.angle,end,red,target:leader.id};
}
