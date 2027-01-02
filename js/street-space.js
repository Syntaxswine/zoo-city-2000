// World-space contact checks for actors that use different clocks.
// These reservations are presentation only. The monthly crossing plan
// owns injuries, clearances and damage even when the street is off screen.
const HALF = .315, SIDE = .125;
export function overlaps(a,b,pad=0) {
  const x=b.tx-a.tx,y=b.ty-a.ty;
  if (Math.abs(x)>.85+pad || Math.abs(y)>.85+pad) return false;
  const c=Math.abs(a.cos*b.cos+a.sin*b.sin),s=Math.abs(a.cos*b.sin-a.sin*b.cos);
  const length=HALF*(1+c)+SIDE*s+pad, width=SIDE*(1+c)+HALF*s+pad;
  return Math.abs(x*a.cos+y*a.sin)<length && Math.abs(y*a.cos-x*a.sin)<width &&
    Math.abs(x*b.cos+y*b.sin)<length && Math.abs(y*b.cos-x*b.sin)<width;
}
function foot(w) {
  const offset=w.legs ? .5 : 0;
  return {tx:w.tx-offset,ty:w.ty-offset};
}
function onRoad(world,p) {
  const x=Math.round(p.tx),y=Math.round(p.ty);
  return x>=0 && x<world.w && y>=0 && y<world.h && world.road[x+y*world.w];
}
function atBumper(p,q,reach) {
  const x=q.tx-p.tx,y=q.ty-p.ty;
  if (Math.abs(x)>1 || Math.abs(y)>1) return false;
  const f=x*p.cos+y*p.sin;
  return f>-.35 && f<reach && Math.abs(y*p.cos-x*p.sin)<.168;
}
// A pedestrian approaching a stopped vehicle waits at its side. Trace
// the short missed distance after it moves, without changing their trip.
function stepAround(p,prev,bodies,dt) {
  if (!prev) return p;
  const d=distance(prev,p);
  if(d<.00001 || d>1.5)return p;
  const end=prev.held ? Math.min(d,dt*3.25) : d;
  let q=prev;
  for(let k=0;k<end;k+=.04){
    const f=Math.min(k+.04,end)/d;
    const next={tx:prev.tx+(p.tx-prev.tx)*f,ty:prev.ty+(p.ty-prev.ty)*f};
    if(bodies.some(b=>atBumper(b,next,.35)&&!atBumper(b,prev,.35)))return {tx:q.tx,ty:q.ty,held:true};
    q=next;
  }
  return end>=d ? p : {tx:q.tx,ty:q.ty,held:true};
}
function between(a,b,t) {
  const delta=b.angle-a.angle;
  const angle=a.angle+Math.atan2(Math.sin(delta),Math.cos(delta))*t;
  const liftY=(a.liftY??0)+((b.liftY??0)-(a.liftY??0))*t;
  return {tx:a.tx+(b.tx-a.tx)*t,ty:a.ty+(b.ty-a.ty)*t,angle,liftY,cos:Math.cos(angle),sin:Math.sin(angle)};
}
function hull(p) {
  const angle=p.angle??Math.atan2(p.sin,p.cos);
  return {tx:p.tx,ty:p.ty,angle,liftY:p.liftY??0,cos:Math.cos(angle),sin:Math.sin(angle)};
}
const distance=(a,b)=>Math.hypot(a.tx-b.tx,a.ty-b.ty);

export function createStreetSpace(world) {
  const feet=new Map();
  let lanes=[], last=new Map(), queues=new Map(), next=new Map();
  function start(people,scenes,dt,cars=[]) {
    feet.clear();
    lanes=scenes.bodies.slice();
    next=new Map();
    const points=new Map();
    const bodies=lanes.concat(cars.map(c=>c.pose),Array.from(queues.values(),q=>q.pose));
    for (const w of people) {
      if (w.riding || w.penSide || w.reading || w.done || scenes.victims.has(w.citizen) || world.patients?.has(w.citizen)) continue;
      const pos=foot(w),prev=last.get(w.id);
      if (!onRoad(world,pos) && !prev?.held) continue;
      const p=stepAround(pos,prev,bodies,dt);
      points.set(w.id,p);
      // A crossing can start between two frames. Predict a fraction of a
      // second of travel, never the whole length of a resampled journey.
      if (prev && !p.held && dt>0) {
        const d=distance(prev,p);
        if (d>0 && d<.55){
          const t=Math.min(.24/d,.18/dt);
          p.ahead={tx:p.tx+(p.tx-prev.tx)*t,ty:p.ty+(p.ty-prev.ty)*t};
        }
      }
      const i=Math.round(p.tx)+world.w*Math.round(p.ty);
      if (!feet.has(i)) feet.set(i,[]);
      feet.get(i).push(p);
    }
    last=points;
  }
  function crossing(p,reach=.49) {
    if (!feet.size) return false;
    const i=Math.round(p.tx)+world.w*Math.round(p.ty);
    for(let y=i-world.w;y<=i+world.w;y+=world.w)for(let j=y-1;j<=y+1;j++){
      const near=feet.get(j);
      if (!near) continue;
      for(const q of near)if(atBumper(p,q,reach) || (q.ahead && atBumper(p,q.ahead,reach+.10)))return true;
    }
    return false;
  }
  function blocked(p,prior) {
    if (crossing(p)) return true;
    for (const other of lanes) {
      if (!overlaps(p,other,.024)) continue;
      // An emergency or recorded wreck can appear beside a moving car.
      // A vehicle already clearing that space may continue away from it.
      if (!prior || !overlaps(prior,other,.024) || distance(p,other)<=distance(prior,other)) return true;
    }
    return false;
  }
  // A delivery or emergency trip must keep its original appointment.
  // Follow its sampled track when clear. Keep bends in order while
  // waiting, then ease back onto the live service clock after release.
  function service(key,target,cars,dt,incident=false) {
    const desired=hull(target);
    const old=queues.get(key);
    queues.delete(key);
    const free=p=>{
      if (blocked(p) || cars.some(c=>overlaps(c.pose,p,.014))) return false;
      for(const v of queues.values())if(overlaps(v.pose,p,.024))return false;
      return true;
    };
    let state=old;
    if(incident || !state || distance(state.goal,desired)>2.5 || state.path.length>=192){
      if(!incident && !free(desired))return null;
      state={pose:desired,goal:desired,path:[]};
    }else if(dt>0){
      const path=state.path,delta=distance(state.goal,desired);
      if(delta>.00001 || path.length===0) {
        if (path.length>1 && Math.abs(state.goal.angle-desired.angle)<.02 &&
            Math.abs(path.at(-2).angle-desired.angle)<.02) path.pop();
        path.push(desired);
      }
      state.goal=desired;
      let remaining=Math.max(delta*1.25,dt*4.5);
      while(path.length && remaining>0){
        const b=path[0],d=distance(state.pose,b),step=Math.min(remaining,.04,d);
        const p=d<=step ? b : between(state.pose,b,step/d);
        if(!free(p))break;
        state.pose=p;remaining-=step;
        if(d<=step)path.shift();
      }
    }
    next.set(key,state);
    lanes.push(state.pose);
    return state.pose;
  }
  function finish(){queues=next}
  function onFoot(w) { return last.get(w.id)??foot(w); }
  return {start,blocked,crossing,service,finish,onFoot};
}
