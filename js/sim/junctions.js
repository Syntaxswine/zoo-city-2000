// The street clock advances at 24 Hz even if the map is paused between
// paints or the intersection is outside the camera. Fractions are in tiles.
import { chance, driverRisk, gateAt, impatient, marked, MONTH, streetTime, stopCars, crossingChoice } from "./signals.js";
import { walkClock } from "./walks.js";
import { isRiskTaker } from "./risk.js";
import { brake, closures, queueGap } from "./road-wrecks.js";
import { ROAD } from "./world.js";

const HZ=24, FRAMES=HZ*MONTH, CLOCK=1e6, GAP=.72, LANE=.18;
// Match street-space.js. The first corner contact of two perpendicular
// vehicles is at half the length of one plus half the width of the other.
const HALF=.315, REACH=HALF+.125;
const sign=(i,from)=>i>from?1:-1;
const offset=(i,a,b)=>(Math.abs(i-a)===1 ? -1:1)*sign(i,a)*sign(i,b)*LANE;

function add(map,i,value) {
  const row=map.get(i);
  if (row) row.push(value);
  else map.set(i,[value]);
}

// Someone who left the kerb late last month may only reach the driver's
// lane this month. Reconstruct that half step without a second walker save.
export function onCrossing(w,id,walk) {
  const {path,start,speed,stop}=walk;
  const {times,duration,period}=walkClock(path,speed,stop);
  const back=start>=duration+stop;
  if (back ? start>period-1 : start>duration) return;
  const q=(back ? period-1-start : start)*speed;
  let k=Math.floor(q+.5);
  if (times) {
    let lo=0,hi=path.length;
    while (lo<hi) {
      const mid=(lo+hi)>>>1;
      if (times[mid]<q-.5) lo=mid+1;
      else hi=mid;
    }
    k=lo;
  }
  const prev=k+(back ? 1:-1);
  if (k>=path.length || prev<0 || prev>=path.length) return;
  const tile=path[k], from=path[prev];
  if (w.road[tile]!==ROAD.ROAD || w.rail[tile] || from>=w.road.length) return;
  const at=((back?-1:1)*((times?times[k]:k)-q)-.5)/speed;
  if (at>=-1e-7 || at*speed<-.7) return;
  const choice=crossingChoice(w,id,tile);
  if (choice) return {tile,from,at,jay:choice===2,back};
}

// Crosswalks intersect the perpendicular traffic stream. On an unmarked
// block a jaywalker deliberately switches sides of that same street.
function laneTime(i,from,foot,inner=false) {
  const e=foot.entry;
  if (Math.abs(i-from)===Math.abs(i-e.from)) return foot.cut ? e.at+.45/foot.speed : Infinity;
  return e.at+(.5+offset(i,e.from,from)*(inner?-1:1))/foot.speed;
}

function straight(w,route,k) {
  const n=route.length, i=route[k].i;
  const prev=route[(k+n-1)%n].i, next=route[(k+1)%n].i;
  const axis=Math.abs(i-prev);
  return (axis===1 || axis===w.w) && next-i===i-prev &&
    !route[k].home && !route[k].visit && !route[k].flow &&
    w.road[i]===ROAD.ROAD && !w.wall[i] && !w.flooded[i] && !w.burning[i] && !w.rail[i];
}

function yields(w,d,k,at,near,feet) {
  const {trip,speed,position}=d, route=trip.route, n=route.length;
  const i=route[k].i, from=route[(k+n-1)%n].i;
  const p=position[at], clock=at/HZ;
  const t=clock+(1-p%1)/speed;
  for (const foot of feet.get(i)||[]) {
    if (foot.c.id===trip.driverId) continue;
    const crossing=laneTime(i,from,foot,route[k].inner);
    if (Math.abs(crossing-t)*speed<=.45) return true;
  }
  for (const o of near.get(i)||[]) {
    if (o.drive===d || Math.abs(i-from)===Math.abs(i-o.from)) continue;
    const lag=offset(i,from,o.from), other=o.drive;
    const a=t+(o.inner?-lag:lag)/speed, b=clock+(o.left+(route[k].inner?lag:-lag))/other.speed;
    if (Math.abs(a-b)>REACH/speed+REACH/other.speed) continue;
    // A committed car clears first. Break exact ties by the stable
    // address rather than the order in which trips were generated.
    const left=1-p%1;
    if (o.left<left || o.left===left && other.trip.origin<trip.origin ||
      impatient(w,i,other.trip)) return true;
  }
  return false;
}

// Record the time at which the centre actually passed a point. Extend
// only the leading and trailing body at the two interval boundaries.
function reach(d,p) {
  const row=d.position;
  if (p<row[0]) return (p-row[0])/d.speed;
  if (p>row[FRAMES]) return MONTH+(p-row[FRAMES])/d.speed;
  let lo=0,hi=FRAMES;
  while (lo<hi) {
    const mid=(lo+hi)>>>1;
    if (row[mid]<p) lo=mid+1;
    else hi=mid;
  }
  if (!lo) return 0;
  return (lo-1+(p-row[lo-1])/(row[lo]-row[lo-1]))/HZ;
}

// A late brake catches the bumper. A driver who pulls left but cuts
// back before clearing the queue catches the side. A moving leader,
// a different lane or a car already waiting safely cannot start a hit.
function closing(w,d,leader,f,gap,attempts) {
  if (!d.bold || d.tried || !f && gap<=GAP+1e-6 || gap<GAP-1e-6 || gap>GAP+d.speed/HZ ||
      f && d.position[f]-d.position[f-1]<1e-7 || leader===d ||
      leader.trip.driverId===d.trip.driverId || leader.block || d.block) return;
  const q=leader.position[f], r=leader.trip.route, n=r.length;
  if(f && q>leader.position[f-1]+1e-7) return;
  const k=Math.round(q)%n, i=r[k].i, from=r[(k+n-1)%n].i;
  const a=d.trip.route, j=Math.floor(d.position[f])%a.length;
  if(!straight(w,r,k) || !straight(w,a,j) || a[(j+1)%a.length].i-a[j].i!==i-from ||
     r[k].inner || a[j].inner || marked(w,i)) return;
  d.tried=true;
  // The decision is stable across frames and reloads. Most drivers
  // still wait, even among the risk-takers.
  const draw=chance(d.trip.driverId^w.seedNum,i,0x9c21+w.tick);
  const odds=.36+.22*driverRisk(w,i);
  if(draw>=odds) return;
  const kind=draw<odds*.5 ? "rear-end":"sideswipe";
  const at=f/HZ+(gap-queueGap(kind))/d.speed;
  if (at>=MONTH) return;
  const tail=q-Math.round(q);
  function vehicle(v,offset) {
    return {origin:v.trip.origin,driverId:v.trip.driverId,from,axis:Math.abs(i-from),
      model:v.trip.freight?"lorry":"saloon",speed:v.speed,at:at-offset/v.speed,inner:false};
  }
  attempts.push({leader,q,hit:{tile:i,at,kind,car:vehicle(d,tail-queueGap(kind)),other:vehicle(leader,tail)}});
}

export function roadClock(w,moving,feet,meters,wrecks=[]) {
  const {blocks,drivers}=closures(w,wrecks), attempts=[];
  const cars=new Map(), lanes=new Map(), near=new Map(), passes=new Map();
  const saved={};
  for (const {trip,speed,begin} of moving) {
    const {origin,driverId,route}=trip, n=route.length;
    const key=origin+"-"+driverId+"-"+route[n>>1].i+"-"+n;
    const old=w.motorPositions?.[key]/CLOCK;
    const position=new Float64Array(FRAMES+1);
    position[0]=old>=0 && old<n ? old : begin%n;
    cars.set(origin,{trip,speed,key,position,bold:isRiskTaker(w,driverId),block:drivers.get(origin)});
  }
  if (!cars.size) return {cars,passes,saved};
  // Resolve reservations against a common snapshot, never against
  // positions already advanced earlier in this frame.
  const N=w.road.length;
  for (let f=0;f<FRAMES;f++) {
    lanes.clear();near.clear();
    for (const d of cars.values()) {
      const p=d.position[f], route=d.trip.route,n=route.length;
      const j=Math.floor(p)%n,k=(j+1)%n,from=route[j].i,to=route[k].i;
      if (d.block && f/HZ>=d.block.start && (f/HZ<d.block.until || !d.block.prior)) continue;
      add(lanes,from*N+to,d);
      if (straight(w,route,k)) add(near,to,{drive:d,from,left:1-p%1,inner:route[k].inner});
      if (p%1<REACH+LANE && straight(w,route,j))
        add(near,from,{drive:d,from:route[(j+n-1)%n].i,left:-(p%1),inner:route[j].inner});
    }
    for (const d of cars.values()) {
      const {trip,speed,position}=d, route=trip.route,n=route.length;
      const p=position[f], u=p%1;
      const j=Math.floor(p)%n,k=(j+1)%n,from=route[j].i,to=route[k].i;
      let delta=speed/HZ;
      const at=f/HZ;
      if (d.block && at>=d.block.start && (at<d.block.until || !d.block.prior)) {
        position[f+1]=p;
        continue;
      }
      if (blocks.size) {
        if (d.block && !d.block.prior) delta=Math.min(delta,Math.max(0,d.block.start-at)*speed);
        const next=route[(k+1)%n].i;
        delta=brake(blocks,to,to-from,1-u,at,delta);
        if(next!==from) delta=brake(blocks,next,next-to,2-u,at,delta);
      }
      if (!w.rail[from]) {
        const rail=w.rail[to]===1;
        const left=(rail ? .30 : .15)-u;
        if (left>=-1e-7 && left<=delta) {
          const when=f/HZ+Math.max(0,left)/speed;
          const stop=rail ? gateAt(w,to,when)>0 :
            !impatient(w,to,trip) && ((w.citizens.length && stopCars(streetTime(w)+when) &&
              marked(w,to) && !marked(w,from)) || (straight(w,route,k) && yields(w,d,k,f,near,feet)));
          if (stop) delta=Math.max(0,left);
        }
        let gap=Infinity, leader;
        for (const car of lanes.get(from*N+to)||[]) {
          const left=car.position[f]%1-u;
          if (left>0 && left<gap) {gap=left;leader=car;}
        }
        const next=route[(k+1)%n].i;
        if (u>.18 && next!==from) for (const car of lanes.get(to*N+next)||[]) {
          const left=1+car.position[f]%1-u;
          if (left<gap) {gap=left;leader=car;}
        }
        if (leader) {
          if (delta>1e-7 && gap<=GAP+delta) closing(w,d,leader,f,gap,attempts);
          delta=Math.min(delta,Math.max(0,gap-GAP));
        }
      }
      position[f+1]=p+delta;
    }
  }
  for (const d of cars.values()) {
    const {key,trip,position,speed}=d, {origin,driverId,route,freight,parking}=trip,n=route.length;
    const end=position[FRAMES];
    saved[key]=d.block && !d.block.prior ? 0 : Math.round((end%n)*CLOCK)%(n*CLOCK);
    for (let s=Math.ceil(position[0]-REACH-LANE);s<=end+REACH+LANE;s++) {
      const k=(s+n)%n,leg=route[k],i=leg.i;
      if (meters && (parking?.strip || parking?.publicLot) && leg.visit && s>=position[0] && s<end)
        meters.push({origin,site:parking.anchor,at:reach(d,s)});
      if (!straight(w,route,k)) continue;
      const from=route[(k+n-1)%n].i;
      const car={at:reach(d,s),origin,driverId,from,model:freight?"lorry":"saloon",speed,axis:Math.abs(i-from),inner:!!leg.inner};
      add(passes,i,{d,s,car});
    }
  }
  const queue=attempts.filter(({leader,q,hit})=>
    leader.position[Math.ceil(hit.at*HZ)]<=q+1e-7).map(a=>a.hit);
  return {cars,passes,saved,queue};
}

export function pedestrianContact(foot,scheduled,rows,drivers) {
  const {c,entry}=foot, i=entry.tile;
  let best;
  function consider(car,at,distance) {
    if (at<0 || at>=MONTH || Math.abs(distance)>HALF || car.driverId===c.id ||
        drivers.has(car.origin) || best && at>=best.at) return;
    best={car,at};
  }
  for (const car of scheduled||[]) if (car.scheduled) {
    const at=laneTime(i,car.from,foot,car.inner);
    consider(car,at,(at-car.at)*car.pace);
  }
  for (const {d,s,car} of rows||[]) {
    const at=laneTime(i,car.from,foot,car.inner);
    if (!(at>=0 && at<MONTH)) continue;
    const q=at*HZ, f=Math.min(FRAMES-1,Math.floor(q)), a=d.position[f], b=d.position[f+1];
    if (b>a) consider(car,at,a+(b-a)*(q-f)-s);
  }
  return best;
}

export function roadContacts(clock,drivers,locations) {
  const candidates=[...(clock.queue||[])],hits=[];
  for (const [tile,row] of clock.passes) {
    for (let k=0;k<row.length;k++) for (let j=k+1;j<row.length;j++) {
      const a=row[k],b=row[j], car=a.car,other=b.car;
      if (car.origin===other.origin || car.axis===other.axis || car.driverId && car.driverId===other.driverId) continue;
      const shift=offset(tile,car.from,other.from);
      const x=a.s+(other.inner?-shift:shift),y=b.s+(car.inner?shift:-shift);
      const at=Math.max(reach(a.d,x-REACH),reach(b.d,y-REACH));
      if (at<0 || at>=MONTH || at>Math.min(reach(a.d,x+REACH),reach(b.d,y+REACH))) continue;
      candidates.push({tile,at,kind:"junction",car,other});
    }
  }
  for (const event of candidates.sort((a,b)=>a.at-b.at || a.tile-b.tile || a.car.origin-b.car.origin || a.other.origin-b.other.origin)) {
    const {tile,car,other}=event;
    if (locations.has(tile) || drivers.has(car.origin) || drivers.has(other.origin)) continue;
    drivers.add(car.origin);drivers.add(other.origin);locations.add(tile);
    hits.push(event);
  }
  return hits;
}
