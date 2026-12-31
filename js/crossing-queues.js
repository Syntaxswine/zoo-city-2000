// Presentation of the walkers already sampled for the street. A line
// belongs to one incoming pavement. The signal timetable, accidents and
// routes still use the shared walking clock, independent of the camera.
import { crossingChoice, marked, WALK, MONTH } from "./sim/signals.js";
import { boulevardMap } from "./boulevards.js";
import { isWalkway } from "./sim/world.js";

const GAP = .34, FRONT = .07, MAX_RUN = 4;
const stepKey = (to,from,width,left) =>
  8*to + (from<to ? 0 : 2) + (Math.abs(to-from)===width ? 1 : 0) + (left ? 4 : 0);

function approach(world,from,to,left) {
  const width=world.w, dx=to%width-from%width, dy=(to-from-dx)/width;
  const nx=-dy, ny=dx, inward=boulevardMap(world)[from]&15;
  // Keep the same pavement as walkers using the outside of a boulevard.
  const side=inward===2 ? -nx : inward===8 ? nx :
    inward===4 ? -ny : inward===1 ? ny : left ? -1:1;
  const extra=(inward===5 && !dy || inward===10 && !dx) ? 1 : 0;
  let length=1;
  while (length<MAX_RUN) {
    const x=from%width-length*dx, i=from-length*(to-from);
    if (x<0 || x>=width || i<0 || i>=world.road.length || !isWalkway(world,i) ||
        world.rail[i] || world.wall[i] || marked(world,i) ||
        !!world.road[i]!==!!world.road[from] || (boulevardMap(world)[i]&15)!==inward) break;
    length++;
  }
  return {x:to%width+.5-dx*.5, y:Math.floor(to/width)+.5-dy*.5,
    dx,dy,nx:nx*side,ny:ny*side,extra,length,people:[],until:0};
}

export function createCrossingQueues() {
  const places=new WeakMap();
  const lines=new Map();
  let clearAt=-1;

  return function arrange(world,active,clock,dt,sidewalkStep) {
    if (clock==null) return;
    lines.clear();
    let reach=0;
    // Retain the order across month boundaries. On a freshly loaded
    // street use the stored waiting time and a stable citizen tie-break.
    for (const w of active) {
      if (!w.waiting || !w.routine || w.release) continue;
      const leg=w.legs[w.leg], from=leg.path[w.seg], to=leg.path[w.seg+1];
      if (to!==w.waitTile || w.riding || w.standUntil>0) continue;
      const left=!!leg.across?.has(w.seg), key=stepKey(to,from,world.w,left);
      let line=lines.get(key);
      if (!line) lines.set(key,line=approach(world,from,to,left));
      const old=places.get(w);
      const since=old?.key===key && old.until>=clock-MONTH ? old.since : w.waitAt;
      line.until=Math.max(line.until,w.waitEnd);
      line.people.push({w,since,key,remaining:0});
      reach=Math.max(reach,Math.min(line.length,FRONT+line.people.length*GAP));
    }
    // Let the next walker stop at the tail before reaching the light.
    // Look ahead only on visible walking legs, never through a train ride.
    if (!lines.size && clock>clearAt) return;
    if (lines.size) for (const w of active) {
      if (!w.routine || w.release || w.riding || w.standUntil>0 || w.waiting || w.trainWait || w.benchBreak) continue;
      const leg=w.legs[w.leg];
      for (let j=w.seg;j+1<leg.path.length;j++) {
        const remaining=j+.5-w.seg-w.t;
        if (remaining>reach || leg.ride?.[j] || leg.ride?.[j+1]) break;
        if (remaining<0) continue;
        const to=leg.path[j+1],key=stepKey(to,leg.path[j],world.w,!!leg.across?.has(j));
        const line=lines.get(key);
        if (!line || crossingChoice(world,w.id,to)!==1) continue;
        line.people.push({w,since:clock+remaining/w.speed,key,remaining});
        break;
      }
    }
    for (const line of lines.values()) {
      const {x,y,dx,dy,nx,ny,extra,length,people}=line;
      clearAt=Math.max(clearAt,line.until+4);
      people.sort((a,b)=>a.since-b.since || a.w.id-b.w.id);
      const gap=Math.min(GAP,(length-2*FRONT)/Math.max(1,people.length-1));
      for (let i=0;i<people.length;i++) {
        const {w,key,since,remaining}=people[i];
        const back=FRONT+i*gap;
        if (remaining>back) continue;
        const lane=extra+(gap<.28 ? i%2 ? .35 : .44 : w.lane);
        const old=places.get(w);
        // Rail gates are sampled in eighths of a second. Keep the last
        // places when the front is cleared one sample before the tail.
        if (old?.key===key && old.back>back && old.until>=clock &&
            old.until-clock<.125 && line.until-clock<.125 && world.rail[w.waitTile]) continue;
        const q={key,since,until:line.until,leg:w.leg,delay:Math.min(.32,i*.055),
          back:back-remaining, dx,dy,
          trail:Math.min(.23,Math.max(0,WALK*w.speed-1.05)/Math.max(1,people.length-1))*i,
          x:x-dx*back+nx*lane, y:y-dy*back+ny*lane,
          facing:dx ? dx>0 ? "se":"nw" : dy>0 ? "sw":"ne"};
        // Loading can populate several batches at the same instant.
        // Assign revised slots immediately while preserving a paused pose.
        if (!dt && (old?.x!==q.x || old.y!==q.y)) w.lastX=null;
        places.set(w,q);
      }
    }
    // A ripple through the line, followed by a short catch-up on the
    // pavement. Use absolute time so pausing or a second draw cannot move it.
    for (const w of active) {
      const q=places.get(w);
      if (!q) continue;
      const elapsed=clock-q.until-q.delay;
      if (q.leg!==w.leg || w.trainWait || w.benchBreak || w.release || w.riding || w.standUntil>0 || elapsed>=3.5 || q.until-clock>MONTH) {
        places.delete(w);
        continue;
      } else if (elapsed<=0) {
        w.tx=q.x;
        w.ty=q.y;
        w.frame=0;
        w.facing=q.facing;
      } else {
        // Keep a gap through the crossing, then ease back onto the normal
        // path. Sampling the pavement avoids cutting across a turn.
        const t=Math.min(1,elapsed/1.72);
        const gap=q.trail*Math.min(1,(3.5-elapsed)/1.65);
        const lag=(q.back+q.delay*w.speed)*(1-t)+gap*t;
        const along=w.seg+w.t-lag;
        const blend=Math.max(0,Math.min(1,(elapsed*w.speed+q.back-lag)*2));
        const run=elapsed*w.speed+q.back+q.delay*w.speed-lag;
        w.tx=q.x+q.dx*run;
        w.ty=q.y+q.dy*run;
        if (blend && along>=0) {
          const i=Math.floor(along);
          const {ax,ay,dx,dy,xt,yt}=sidewalkStep(w.legs[w.leg],i,w.lane,along-i);
          w.tx+=(ax+dx*xt-w.tx)*blend;
          w.ty+=(ay+dy*yt-w.ty)*blend;
        }
      }
      // Ease into a newly opened place instead of jumping ahead when
      // a neighbour turns off or the next corner already has a queue.
      if (w.lastX!=null) {
        const dx=w.tx-w.lastX,dy=w.ty-w.lastY,d=Math.hypot(dx,dy);
        const step=dt*2.65;
        if (d>step) {
          w.tx=w.lastX+dx*step/d;
          w.ty=w.lastY+dy*step/d;
        }
      }
    }
  };
}
