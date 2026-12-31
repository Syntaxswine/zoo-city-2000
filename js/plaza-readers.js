// The walk plan owns the pause. Animate its detour without altering the
// original route or the saved clock. Train passengers use spare seats.
import { BENCH_OFFSET, nearbyBenches, plazaLayout, skirtFurniture } from "./plaza-layout.js";

function paperPhase(sitting,left) {
  if (left<.22 || sitting<.17) return 0; // folded
  if (left<.5 || sitting<.36) return 1;
  const t=sitting%4.8;
  if (left<.9 || t>4.22) return 4;        // glance at the platform
  return t>2 && t<2.32 ? 3 : 2;          // turn a page
}

function restPhase(sitting,left) {
  if (sitting<.45 || left<.45) return 5;  // hands on knees
  if (left<1.25) return 7;                  // stretch before setting off
  return sitting%2.3<1.32 ? 6 : 5;        // breathe and glance up
}

function pose(world,w,trip,now) {
  const {seat,start,speed,distance}=trip;
  const stop=w.benchBreak || w.trainWait;
  const elapsed=now-start, left=stop.release-now;
  const along=Math.min(elapsed,left)*speed;
  if (along>=distance) {
    w.tx=seat.tx;
    w.ty=seat.ty;
    w.facing=seat.facing;
    w.frame=0;
    const walk=distance/speed;
    const phase=stop.resting ? restPhase : paperPhase;
    w.reading={i:seat.i,phase:phase(elapsed-walk,left-walk),resting:!!stop.resting};
    return;
  }
  // Run the same path backwards after folding the paper. The final
  // fraction of a step moves from the centre of the tile to the seat.
  const k=Math.max(0,Math.floor(along)), i=seat.path[k], j=seat.path[k+1];
  const kerb=world.road[i];
  const x=kerb ? w.tx : i%world.w+.5, y=kerb ? w.ty : Math.floor(i/world.w)+.5;
  const dx=(j==null ? seat.tx : j%world.w+.5)-x;
  const dy=(j==null ? seat.ty : Math.floor(j/world.w)+.5)-y;
  const f=Math.max(0,along-k)/(j==null ? distance-k : 1), dir=left<elapsed ? -1 : 1;
  w.tx=x+dx*f;
  w.ty=y+dy*f;
  if (j!=null) skirtFurniture(world,w,i,j,f);
  w.facing=dx ? dx*dir>0 ? "se" : "nw" : dy*dir>0 ? "sw" : "ne";
  w.frame=1+(Math.floor(along*4)&1);
}

export function createPlazaReaders() {
  const trips=new WeakMap();
  return function arrangeReaders(world,active,now,breaks) {
    const occupied=new Set(), waiting=[];
    if (breaks?.size) for (const stop of breaks.values()) {
      if (now>=stop.startAt && now<stop.release) occupied.add(stop.seat);
    }
    for (const w of active) {
      if (w.reading) w.reading=null;
      const visit=w.benchBreak;
      if (visit && !w.release) {
        trips.delete(w);
        const piece=plazaLayout(world).benches.get(visit.seat);
        if (!piece) continue;
        const path=visit.tile===visit.seat ? [visit.seat] : [visit.tile,visit.seat];
        const seat={...piece,path};
        pose(world,w,{seat,start:visit.startAt,speed:w.speed,distance:path.length-1+BENCH_OFFSET},now);
        continue;
      }
      const stop=w.trainWait;
      if (!stop || now==null || now>=stop.release || w.release) {
        if (trips.has(w)) trips.delete(w);
        continue;
      }
      const options=nearbyBenches(world,stop.tile), old=trips.get(w);
      // Existing readers keep priority across month boundaries. Demolishing
      // a path, a seat or the service also cancels the detour immediately.
      if (old && old.start<=now && Math.abs(old.release-stop.release)<1e-5 &&
          old.tile===stop.tile && old.station===stop.station && !occupied.has(old.seat.i) &&
          options.some(s=>s.i===old.seat.i && s.facing===old.seat.facing &&
            s.steps===old.seat.steps && s.path.every((p,k)=>p===old.seat.path[k]))) {
        occupied.add(old.seat.i);
        pose(world,w,old,now);
      } else {
        trips.delete(w);
        waiting.push({w,stop,options});
      }
    }
    if (!waiting.length) return;
    const standing=new Map();
    waiting.sort((a,b)=>a.stop.at-b.stop.at || a.w.id-b.w.id);
    for (const {w,stop,options} of waiting) {
      const seat=options.find(s=>!occupied.has(s.i));
      const speed=w.speed, tile=stop.tile;
      if (seat) {
        const distance=seat.steps+BENCH_OFFSET;
        if (stop.release-now>=2*distance/speed+1.5) {
          const trip={seat,speed,distance,tile,station:stop.station,start:now,release:stop.release};
          occupied.add(seat.i);
          trips.set(w,trip);
          pose(world,w,trip,now);
          continue;
        }
      }
      // Short connections and a full bench leave passengers on the apron.
      const slot=standing.get(tile)||0;
      standing.set(tile,slot+1);
      const dx=(slot%3-1)*.22, dy=(Math.floor(slot/3)%3-1)*.22;
      const face=options.find(s=>s.i===tile)?.facing;
      w.tx=tile%world.w+.5+(face==="se" ? .19+dx*.7 : face==="nw" ? -.19+dx*.7 : dx);
      w.ty=Math.floor(tile/world.w)+.5+(face==="sw" ? .19+dy*.7 : face==="ne" ? -.19+dy*.7 : dy);
      w.frame=0;
    }
  };
}
