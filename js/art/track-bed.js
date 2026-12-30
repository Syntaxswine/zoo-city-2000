// Track is painted in the train's local coordinates. The locomotive,
// ties and both steel rails turn about the same quarter-circle.
import { R, LEAD, ARC } from "../sim/rail-fleet.js";
import { hash } from "./terrain.js";

const radius=16*R, lead=16*LEAD, bendLength=16*(2*LEAD+ARC);
const gauge=2, shoulder=3.8;
const NS=5, EW=10, FAN=16, LEFT=17, RIGHT=18;

// A T has a through road and a pair of turnouts. The diamond crossing
// has two straight routes. Dead ends have a short headshunt.
const routes=Array.from({length:16},(_,m)=>{
  const paths=[NS,EW,3,6,12,9].filter(p=>(p&m)===p);
  return !paths.length ? [m] : m===15 ? [NS,EW] : paths;
});
const fan=[FAN,LEFT,RIGHT];

function bend(a,b) {
  // North to east. Seven ties on the bend, both ends on an even pitch.
  const x=8+radius-a, y=b-lead;
  if (y<=0) return [a-8,b];
  if (x<=0) return [b-8,14-(16-a)];
  const arc=radius*Math.atan2(y,x);
  return [Math.sqrt(x*x+y*y)-radius,lead+arc*(14-2*lead)/(bendLength-2*lead)];
}

// The two staggered reverse curves end tangent to the centre siding.
// A tie lies across the local tangent, including on the sloping section.
function siding(a,b,sign,end) {
  const t=Math.max(0,(b-96)/(end-96));
  const x=a-56-sign*19*(1-t*t*(3-2*t));
  const slope=-sign*114*t*(1-t)/(end-96);
  const length=Math.sqrt(1+slope*slope);
  return [x/length,b+x*slope/(length*length)];
}

function local(path,a,b) {
  switch(path) {
    case NS: return [a-8,b];
    case EW: return [b-8,a];
    case 3: return bend(a,b);
    case 6: return bend(b,16-a);
    case 12: return bend(16-a,16-b);
    case 9: return bend(16-b,a);
    case 1: return b<14 ? [a-8,b] : null;
    case 2: return a>2 ? [b-8,16-a] : null;
    case 4: return b>2 ? [a-8,16-b] : null;
    case 8: return a<14 ? [b-8,a] : null;
    case FAN: return [a-56,b];
    case LEFT: return b<122 ? siding(a,b,-1,122) : null;
    case RIGHT: return b<134 ? siding(a,b,1,134) : null;
    default: return null;
  }
}

function surface(paths,a,b,px,py,paved=false) {
  // At a frog keep both running edges, then choose the closest set
  // of sleepers. Draw the ballast only once, beneath the whole switch.
  let edge=Infinity, centre=Infinity, along=0, outer=false;
  for (const path of paths) {
    const pair=local(path,a,b);
    if (!pair) continue;
    const across=pair[0], d=Math.abs(across), flange=Math.abs(d-gauge);
    if (flange<edge) { edge=flange; outer=d>gauge; }
    if (d<centre) { centre=d; along=pair[1]; }
  }
  if (centre>=shoulder) return null;
  const grain=hash(Math.floor(a*4),Math.floor(b*4),83);
  const end=paths.length===1 && paths[0]!==NS && paths[0]!==EW && !(paths[0]&(paths[0]-1));
  if (end && !paved && along>12.65 && centre<3.1) {
    if (along>13.5) return "<";
    return centre<.55 || centre>2.5 ? "V" : "#";
  }
  // Polished crown over a dark web, rust along the outside flange.
  if (edge<.255) return outer ? "*" : grain<.17 ? "4" : "&";
  if (edge<.46) return paved || !outer ? "<" : grain<.4 ? "q" : "M";
  if (paved) return null;
  const tie=Math.floor(along/2), phase=along-tie*2;
  const timber=hash(tie,Math.floor(centre*1.5),19);
  if (phase>.38 && phase<1.61 && centre<3.04+timber*.12) {
    if (edge<.78 && Math.abs(phase-1)<.32) return grain>.64 ? "4" : "1"; // dog spikes
    if (phase>1.36 || centre>2.96) return "q";
    if (phase<.59) return timber<.55 ? "N" : "U";
    return grain<.15 ? "M" : timber<.3 ? "r" : timber<.82 ? "s" : "N";
  }
  // Uneven stones and a cinder shoulder, fixed in world units at every zoom.
  const rock=grain*.77+hash(px,py,12)*.23;
  if (centre>3.26) return rock<.25 ? "M" : rock<.66 ? "P" : rock<.88 ? "Q" : "N";
  return rock<.18 ? "<" : rock<.39 ? "1" : rock<.72 ? ">" : rock<.91 ? "2" : "?";
}

export function onRail(mask,a,b) {
  if (!mask) return Math.abs(a-8)<3 && Math.abs(b-8)<3;
  return routes[mask].some(p=>{
    const pos=local(p,a,b);
    return pos && Math.abs(pos[0])<shoulder;
  });
}

export function railKey(mask,a,b,px,py) {
  if (!mask) return onRail(mask,a,b) ? hash(px,py,21)<.5 ? "P" : "M" : null;
  return surface(routes[mask],a,b,px,py);
}
export function pavedRail(mask,a,b,px,py) {
  return mask ? surface(routes[mask],a,b,px,py,true) : railKey(mask,a,b,px,py);
}
export function yardBed(a,b,px,py) {
  return a>32 && a<80 ? surface(fan,a,Math.max(b,144-b),px,py) : null;
}
