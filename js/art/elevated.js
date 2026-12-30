// A riveted elevated railway. Plan coordinates use the game's 16 units
// per tile. Heights are screen pixels at 1×, including the 24-pixel lift
// shared by the running rails and the rolling stock.
import { box, flatSkin, RECIPES, render } from "./solid.js";
import { defineSprite } from "./format.js";
import { hash } from "./terrain.js";
import { railKey } from "./track-bed.js";
import { vault } from "./foundry-detail.js";
import { R, LEAD } from "../sim/rail-fleet.js";

import { deckHeight } from "../sim/elevated.js";

export const ELEVATED_HEIGHT=deckHeight;
const Z=ELEVATED_HEIGHT, half=4.54, girder=5.63;
const {abs,min,max,hypot,floor,sin,cos,PI}=Math;
const clear=(face,u,v,x,y,key)=>key;
const beam=flatSkin(";","_","<"), trim=flatSkin("/",";",":");
const brass=flatSkin("V","]","["), pillar=flatSkin("l","k","j");
const concrete=flatSkin("S","R","Q"), dark=flatSkin("1","<","_");
const lamp=flatSkin("v","-","-");
const tracks=new Map(), stations=new Map();
const hit=(Y,c,key,face=1,light)=>key ? {depth:Y+3*c,key,face,light}:null;

function sprite(name,boxes,side,seed=name) {
  const hub=8*side, footprint=[side,side], extent=[box(hub,hub,hub,hub,0,0,{})];
  const {rows,anchor}=render([...boxes,...extent],{hub});
  const tags=["civic","elevated",side===3?"station":"rail"];
  const result=defineSprite({name,rows,anchor,footprint,tags});
  RECIPES.set(result,{name:seed,boxes,hub,footprint,extent,stamps:[]});
  return result;
}

// A pierced Warren web with a bolted fishplate at each panel point.
// The same ironwork is used under the platforms and the track itself.
function lattice(u,k) {
  const t=u*3/16, f=t-floor(t), post=min(f,1-f);
  const span=abs(f-.5)*2;
  if (k<.26 || k>girder-.25) return ";";
  if (k<1.19 || k>girder-.98) {
    if(post<.18 && abs((k<1.19 ? k:girder-k)-.61)<.18) return "*";
    return post<.2 ? ":" : "_";
  }
  if (post<.054) return ":";
  const d=abs((k-1.08)-3.68*span);
  if (d<.56) return d<.21 ? ";":"_";
  return null;
}
const truss={top:()=>";",side:lattice,end:lattice,detail:clear};

// Horizontal distance to the centre line. The radii and straight leads
// are those in track-bed.js. This additional measurement supplies the
// cut edge of the continuous steel deck outside the sleepers.
const radius=16*R, lead=16*LEAD;
function bend(x,y) {
  const a=8+radius-x,b=y-lead;
  if(b<=0) return abs(x-8);
  if(a<=0) return abs(y-8);
  return abs(hypot(a,b)-radius);
}
function distance(m,a,b) {
  if (m===0) return max(abs(a-8),abs(b-8)-2.47);
  if (m===5) return abs(a-8);
  if (m===10) return abs(b-8);
  if (m===15) return min(abs(a-8),abs(b-8));
  if (!(m&(m-1))) {
    const along=m===1?b:m===2?16-a:m===4?16-b:a;
    return max(abs((m&5?a:b)-8),along-10.47);
  }
  let d=(m&5)===5 ? abs(a-8):(m&10)===10 ? abs(b-8):Infinity;
  if ((m&3)===3) d=min(d,bend(a,b));
  if ((m&6)===6) d=min(d,bend(b,16-a));
  if ((m&12)===12) d=min(d,bend(16-a,16-b));
  if ((m&9)===9) d=min(d,bend(16-b,a));
  return d;
}
function trackTop(mask,a,b,x,y,d) {
  // A newly placed, isolated deck gets buffer stops at both ends.
  const key=railKey(mask || (b>=8 ? 1:4),a,b,x,y);
  if (key) return key;
  if (d>half) return null;
  const along=abs(a-8)>abs(b-8) ? a:b;
  if(d>half-.18) return "/";
  return along%1.92<.23 ? "*" : d>half-.48 ? ":" : "_";
}

function deck(mask) {
  const trace=(h,Y,x,y)=>{
    const a=(Y+h+Z)/2,b=(Y-h+Z)/2;
    if (a<0 || b<0 || a>16+girder/2 || b>16+girder/2) return null;
    const d=distance(mask,a,b);
    if (d<=half) return a<=16 && b<=16 ? hit(Y,Z,trackTop(mask,a,b,x,y,d)):null;
    // March down the ray only near a possible lip. A short bisection
    // resolves the curved fascia well within a close-up pixel.
    if (d>half+girder*.708) return null;
    let lo=0,hi=0;
    do {
      lo=hi;
      hi=min(girder,lo+.74);
      if (distance(mask,a-hi/2,b-hi/2)<=half) break;
      if (hi===girder) return null;
    } while (true);
    for(let j=0;j<5;j++) {
      const mid=(lo+hi)/2;
      if (distance(mask,a-mid/2,b-mid/2)>half) lo=mid;
      else hi=mid;
    }
    const A=a-hi/2,B=b-hi/2;
    if (A<0 || B<0 || A>16 || B>16) return null;
    const side=distance(mask,A,B+.05)>distance(mask,A+.05,B);
    return hit(Y,Z-hi,lattice(side?A:B,hi),side?2:3);
  };
  return box(0,16,0,16,Z-girder,Z,{trace});
}

// An inclined slab, optionally open through the vertical web. Intersect
// the ray analytically so the sloped rail and stair roofs have no steps.
// x is the cross-section, y the length, z0 and z1 the two top elevations.
function slope(ew,x,y,w,d,z0,z1,depth,top,wall,cap) {
  const grade=(z1-z0)/d, lower=max(0,min(z0,z1)-depth);
  const trace=(h,Y,i,j)=>{
    const k=ew ? -h:h;
    const v=(Y-k+z0-2*y)/(2-grade);
    const u=k+y+v-x;
    if (u>=0 && u<=w && v>=0 && v<=d)
      return hit(Y,z0+grade*v,top(u,v,i,j),1,grade<0 ? .73:.44);
    if (u>w) {
      const b=x+w-k-y;
      const c=2*(x+w)-k-Y, below=z0+grade*b-c;
      if (c>=0 && b>=0 && b<=d && below>=0 && below<=depth)
        return hit(Y,c,wall(b,below),ew?2:3);
    }
    if (cap && v>d) {
      const a=y+d+k-x, c=2*(y+d)+k-Y;
      if (a>=0 && a<=w && c>=0 && c<=z1 && c>=z1-depth)
        return hit(Y,c,cap(a,z1-c),ew?3:2);
    }
    return null;
  };
  return ew ? box(y,y+d,x,x+w,lower,max(z0,z1),{trace})
    :box(x,x+w,y,y+d,lower,max(z0,z1),{trace});
}

function rampDeck(down) {
  const ew=!!(down&10), positive=!!(down&6), x=8-half;
  const run=(a,w,top)=>slope(ew,a,0,w,16,positive?Z:0,positive?0:Z,girder,top,lattice);
  return [run(x,half*2,(u,v,i,j)=>trackTop(ew?10:5,ew?v:u+x,ew?u+x:v,i,j,abs(u-half))),
    run(x,.34,()=>":")];
}

const columnSkin=(u,k)=>{
  if (u<.19 || u>1.02) return ":";
  if (k%3.41<.19) return u<.47 ? "/":";";
  return u<.34 ? ";" : u<.68 ? "_":"j";
};
function column(put,x,y,H) {
  put(x-1.14,y-1.14,2.28,2.28,0,.93,concrete);
  put(x-.87,y-.87,1.74,1.74,.93,1.08,trim);
  put(x-.6,y-.6,1.2,1.2,2.01,H-2.01,{...beam,side:columnSkin,end:columnSkin,detail:clear});
  put(x-.81,y-.81,1.62,1.62,H-1.38,.45,brass);
  put(x-.94,y-.94,1.88,1.88,H-.78,.78,trim);
}
function portal(boxes,ew,along,outer,height,top=Z) {
  const put=(x,y,w,d,z,h,skin)=>boxes.push(ew ?
    box(y,y+d,x,x+w,z,z+h,skin):box(x,x+w,y,y+d,z,z+h,skin));
  const span=16-2*outer;
  for(const x of [outer,16-outer]) column(put,x,along,height);
  put(outer-.87,along-.66,span+1.74,1.32,height,1.06,beam);
  put(outer-1,along-.72,span+2,1.44,height+1.06,.32,trim);
  for(const x of [4.03,11.97]) {
    put(x-.56,along-.55,1.12,1.1,height+1.38,top-height-2.64,beam);
    put(x-.62,along-.62,1.24,1.24,top-1.26,.38,trim);
  }
  put(3.86,along-.36,8.28,.72,top-1.48,.93,beam);
  // Small triangular knee plates, above the passage for a train below.
  const width=outer<2 ? 1.47:2.69;
  for (const high of [false,true]) {
    const knee=(u,k)=>{
      const d=(high ? width-u:u)*2.69/width;
      if (d+k>2.69) return null;
      return d+k>2.28 ? ";" : d<.61 || k<.51 ? "_":":";
    };
    put(high ? 16-outer-width:outer,along-.41,width,.82,height-2.69,2.69,
      {...beam,top:()=>null,side:knee,end:knee,detail:clear});
  }
}

/** Masks are already in viewer coordinates. A non-zero ramp value
 * is the single direction in which the line descends to ground level. */
export function elevatedTrack(mask,under=0,ramp=0,across=0) {
  mask&=15; under&=15;
  const name="elevated-track-"+mask+"-"+under+(ramp?"-down-"+ramp:"")+(across?"-span-"+across:"");
  if (!tracks.has(name)) {
    const boxes=ramp ? rampDeck(ramp):[deck(mask)];
    const ew=ramp ? !!(ramp&10) : (mask&10)===10 || !(mask&5) && !!mask;
    if (ramp) {
      portal(boxes,ew,ramp&6 ? 1.42:14.58,3.79,16.14,Z-1.42*1.5);
    } else if (across) {
      // One uninterrupted truss across the full street. The boulevard
      // code points inward, so put the feet against the opposite kerb.
      const axis=across&mask;
      if (axis===1 || axis===2 || axis===4 || axis===8)
        portal(boxes,ew,axis&6 ? 1.43:14.57,1.39,18.47);
    } else if (under || (mask && (mask&5)!==5 && (mask&10)!==10)) {
      // Corner shoes leave the ten-unit carriageway free in both axes.
      // A span has a portal at its trailing end, including over junctions.
      const near=mask && !(mask & (ew?8:1));
      portal(boxes,ew,near ? 14.57:1.43,under ? 1.39:3.82,18.47);
    } else {
      const r=ew ? box(0,16,8-half,8-half+.31,Z-girder,Z-.05,truss)
        :box(8-half,8-half+.31,0,16,Z-girder,Z-.05,truss);
      boxes.push(r);
      portal(boxes,ew,8,3.82,18.47);
    }
    tracks.set(name,sprite(name,boxes,1));
  }
  return tracks.get(name);
}

const PLATFORM=Z+1.2;
const palette={...flatSkin("~",")",","),detail:clear};
const deckTiles=(right,ew)=>{
  const top=(u,v)=>{
    const x=ew?v:u, y=ew?u:v, curb=right?x:13.14-x;
    if(curb<.29) return "Q";
    if(curb<1.07) return y%1.34<.11 ? "U":"v";
    if(curb<1.44) return "j";
    if(curb<1.73) return "]";
    if(curb%2.67<.14 || (y+floor(curb/2.67)*1.62)%3.21<.12) return "Q";
    if(curb>12.58) return ":";
    return hash(floor(curb*4),floor(y*4),171)<.18 ? "S":"R";
  };
  return {...trim,top,detail:clear};
};

function fence(u,k) {
  const bar=abs((u/1.29)%1-.5);
  if (k<.38 || k>4.02 || abs(k-1.18)<.14) return "j";
  if (bar<.096) return ":";
  if (bar<.19 && k<1.43) return "[";
  return null;
}
const railings={side:fence,end:fence,detail:clear};

// Glazed dials are read from either end of the halt.
function clockFace(u,k) {
  const x=(u-2.31)/2.31,y=(k-4.36)/4.36,d=hypot(x,y);
  if(d>1) return null;
  if(d>.91) return "j";
  if(d>.79) return y<0 ? "V":"[";
  if(d<.11 || d<.64 && abs(y+abs(x)*.61)<.09) return "<";
  if(d>.61 && abs(sin(6*Math.atan2(x,y)))<.31) return "r";
  return "v";
}

function canopy(p) {
  const w=min(p.a1-p.a0,p.b1-p.b0), d=max(p.a1-p.a0,p.b1-p.b0), H=p.c1-p.c0;
  const finish=(u,v,q,gable,l)=>{
    const x=u/w-.5;
    if (gable) {
      const r=hypot(2*x,q/H);
      if(r>.91) return r>.967 ? ";":"_";
      if(r>.87) return "]";
      if(q<.53) return "j";
      if(q<.82 || abs(x)<.013 || abs(abs(x)*2-q/H)<.059) return ":";
      return null;
    }
    // Eight steel bands around rolled, sun-faded vermilion sheet.
    const seam=abs(v-d/8*Math.round(v/(d/8)));
    if(seam<.26) return (u*1.8)%2.3<.28 ? "V":seam<.13 ? "_":";";
    if(seam<.43) return ")";
    if(abs(x)>.497 || abs(x)<.012) return "D";
    const flake=hash(floor(4*u),floor(3*v),31);
    if(flake<.085 && hash(floor(u),floor(v),9)<.29) return l>.47 ? "`":"#";
    return l<.27 ? ")":l<.36 && flake<.23 ? "#":"~";
  };
  p.faces={trace:vault(p,1,finish),axial:true};
}

function stairway(put,ew,right) {
  const x=right?44:4, start=.55, step=.89, flight=step*8, landing=1.16;
  const run=2*flight+landing, rise=(PLATFORM-.24)/2;
  const near=(u,d)=>right ? 48-start-u-d:start+u;
  const part=(a,u,w,d,z,h,m)=>put(a,near(u,d),w,d,z,h,m);
  const roof=(u,v)=>abs(u-3)<.12 || v%3.56<.14 ? ")":"~";
  const panel=(a,u,w,d,low,high,thick,top,edge)=>{
    const p=part(a,u,w,d,min(low,high)-thick,abs(high-low)+thick,{});
    const y=ew ? p.a0:p.b0, swap=right!==ew;
    const sloped=slope(ew,a,y,w,d,swap?high:low,swap?low:high,thick,top,edge,edge);
    p.faces=sloped.faces;
  };
  // A street landing, two eight-tread flights and the level half-landing.
  part(x-2.93,-.49,5.86,1.91,0,.24,concrete);
  for(let j=0;j<2;j++) {
    const at=j*(flight+landing), z=.24+j*rise;
    for(let i=0;i<8;i++) {
      const h=z+i*rise/8;
      part(x-2.41,at+i*step,4.82,step+.02,h,rise/8,{...trim,
        top:(u,v)=>((ew?u:v)<.19 ? "V":"S"),detail:clear});
    }
    for(const side of [-1,1]) {
      const a=x+side*2.47;
      panel(a-.19,at,.38,flight,z+1.61,z+rise+1.61,1.55,()=>";",()=>"_");
      panel(a-.12,at,.24,flight,z+5.18,z+rise+5.18,.45,()=>"]",()=>"[");
      for(let i=1;i<8;i+=2) {
        part(a-.12,at+i*step-.1,.24,.2,z+i*rise/8,5.3,beam);
      }
    }
    // The red stair cover follows both inclines, with a level section
    // above the landing. Folded fascia, joints and a pair of dark gutters.
    panel(x-3,at,6,flight,z+11.14,z+rise+11.14,.94,roof,()=>")");
    for (const side of [-1,1]) {
      const a=x+side*2.86;
      panel(a-.13,at,.26,flight,z+11.24,z+rise+11.24,.54,()=>":",()=>"_");
    }
  }
  for(const [u,d,z] of [[flight,landing,.24+rise],[run,3.7,PLATFORM]]) {
    part(x-2.72,u,5.44,d,z-1.05,1.05,trim);
    part(x-3,u,6,d,z+10.2,.94,palette);
    const a=x+(right?2.47:-2.47);
    part(a-.09,u,.18,d,z,5.18,railings);
    part(a-.14,u,.28,d,z+4.74,.45,brass);
  }
  // Supports are in the corner tile, never under the middle street.
  for(const side of [-1,1]) {
    const a=x+side*2.43;
    for(const [u,z] of [[.36,.24],[flight+landing/2,.24+rise],[run-.44,PLATFORM]]) {
      if(z>2) {
        part(a-.64,u-.48,1.28,.96,0,.87,concrete);
        part(a-.39,u-.34,.78,.68,.87,z-.87,beam);
      }
      part(a-.21,u-.18,.42,.36,z,10.84,pillar);
      part(a-.38,u-.32,.76,.64,z+8.97,.47,brass);
    }
    part(a-.47,0,.94,.72,5.81,2.07,lamp);
    part(a-.53,-.05,1.06,.82,7.88,.48,brass);
  }
  part(x-3,-.31,6,.69,10.17,1.11,palette);
  part(x-2.69,run+3.38,5.38,.28,PLATFORM,4.32,railings);
  part(x-2.79,run+3.29,5.58,.4,PLATFORM+4.32,.3,brass);
}

function platform(put,ew,right) {
  const x=right ? 27.96:6.9, stop=right ? 41.1:6.9;
  put(x,0,13.14,48,23.34,1.86,deckTiles(right,ew));
  for(const a of [x+.44,x+12.7]) {
    put(a-.38,0,.76,48,18.5,5.57,truss);
    put(a-.52,0,1.04,48,18.36,.44,trim);
  }
  // Keep the main roof and the waiting-room ironwork out of the broad
  // middle slot. The central gauge stays open to a steam locomotive.
  const canopyX=x+(right ? 2.6:0);
  const roof=put(canopyX-.22,1.46,10.98,45.08,39.61,5.93,{});
  canopy(roof);
  for (const a of [canopyX+.09,canopyX+9.74]) {
    put(a-.25,1.37,1.17,45.26,38.37,1.44,beam);
    put(a-.32,1.29,1.31,45.42,39.58,.3,trim);
    put(a-.2,1.42,1.11,45.16,38.08,.29,brass);
    for (const b of [2.21,12.59,23.89,35.19,45.26]) {
      put(a,b,.73,.73,PLATFORM,13.17,beam);
      put(a-.23,b-.23,1.19,1.19,PLATFORM,2.29,pillar);
      put(a-.24,b-.24,1.21,1.21,PLATFORM+2.29,.42,brass);
      put(a-.46,b-.46,1.65,1.65,37.71,.71,trim);
      put(a-.21,b-.2,1.15,1.13,37.16,.55,brass);
    }
    for (const b of [7.28,18.37,29.63,40.72]) {
      put(a+.26,b-.14,.22,.28,36.64,1.57,beam);
      put(a-.38,b-.71,1.49,1.42,36.41,.51,brass);
      put(a-.21,b-.55,1.15,1.1,34.99,1.42,lamp);
      put(a-.31,b-.6,1.27,1.2,34.69,.3,pillar);
    }
  }
  for(const [start,end] of (right ? [[0,28.41],[32.2,48]] : [[0,15.8],[19.59,48]])) {
    put(stop-.12,start,.24,end-start,PLATFORM,4.32,railings);
    put(stop-.21,start,.42,end-start,PLATFORM+4.32,.36,brass);
  }
  for (const b of [.31,47.39]) {
    put(x+.3,b,12.54,.28,PLATFORM,4.32,railings);
    put(x+.17,b-.04,12.8,.36,PLATFORM+4.32,.31,brass);
    const wall=clockFace;
    put(canopyX+2.96,b,4.62,.31,33.24,8.72,{side:wall,end:wall,detail:clear});
    put(canopyX+5.02,b,.49,.58,41.96,2.61,beam);
  }
  // Two varnished slat benches with iron end frames.
  for (const y of [5.24,36.14]) {
    const u=right?x+9.3:x+1.64;
    for(const b of [y+.27,y+5.79])put(u,b,2.35,.37,PLATFORM,2.88,beam);
    for(let i=0;i<3;i++)put(u+i*.85,y,.73,6.61,27.92,.42,flatSkin("u","s","r"));
    put(u+(right?2.23:0),y,.27,6.61,28.36,2.39,flatSkin("V","s","r"));
  }
  stairway(put,ew,right);
}

// On the near side an occluder can cover a train only where 2x-z
// lies within the train's projected strip (x across the platform).
// This quantity is constant on each camera ray. Clip the near canopy
// to that strip so a passing train cannot repaint the lower piers.
function aboveTrain(p,ew) {
  const a=ew?p.b0:p.a0, b=ew?p.b1:p.a1;
  const limit=31.5;
  if (2*a-p.c1>limit) return null;
  if (2*b-p.c0<=limit) return p;
  const f={...p.faces};
  if (f.trace) {
    f.trace=(h,Y,x,y)=>Y+(ew?-h:h)<=limit ? p.faces.trace(h,Y,x,y):null;
  } else {
    for (const face of ["top","side","end"]) {
      const fn=f[face];
      if (!fn) continue;
      f[face]=(u,v,x,y)=>{
        const z=face==="top" ? p.c1:p.c1-v;
        const across=face===(ew?"side":"end") ? b:a+(ew && face==="top" ? v:u);
        return 2*across-z<=limit ? fn(u,v,x,y):null;
      };
    }
  }
  return {...p,faces:f};
}

function buildStation(axis) {
  const ew=axis==="ew", all=[], front=[];
  let near=false;
  const put=(x,y,w,d,z,h,skin)=>{
    const part=ew ? box(48-y-d,48-y,x,x+w,z,z+h,skin)
      :box(x,x+w,y,y+d,z,z+h,skin);
    all.push(part);
    if (near) front.push(part);
    return part;
  };
  // Foundation pads and knees straddle a clear 16-unit cross street.
  for(const y of [2.29,13.73,34.27,45.71]) {
    for(const x of [8.89,39.11]) column(put,x,y,18.57);
    put(7.04,y-.52,33.92,1.04,18.47,5.6,truss);
    put(6.83,y-.66,34.34,1.32,18.36,.54,trim);
    put(6.81,y-.61,34.38,1.22,23.26,.41,beam);
  }
  // Recover the original coordinate before subtracting the first tile.
  // Rounding down at the exact gauge would swap polished steel for rust.
  const trackEdge=24-half;
  const top=(u,v,i,j)=>ew ? trackTop(10,u,v+trackEdge-16,i,j,abs(v-half))
    :trackTop(5,u+trackEdge-16,v,i,j,abs(u-half));
  put(trackEdge,0,2*half,48,Z-1.51,1.51,{...beam,top,detail:clear});
  platform(put,ew,false);
  near=true;
  platform(put,ew,true);
  const name="elevated-station-"+axis;
  const overhead=front.map(p=>aboveTrain(p,ew)).filter(Boolean);
  return [sprite(name,all,3),sprite(name+"-front",overhead,3,name)];
}

/** Viewer-oriented station. When the line is occupied, repeat just the
 * near platform, canopy and staircase after the rolling stock. */
export function elevatedStation(axis="ns",front=false) {
  if (axis!=="ns" && axis!=="ew") throw new RangeError("Expected ns or ew");
  if (!stations.has(axis)) stations.set(axis,buildStation(axis));
  return stations.get(axis)[front ? 1:0];
}
