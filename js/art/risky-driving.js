// A brief trace of rubber and two wisps of road dust. Work in the car's
// frame, with +u toward the bonnet and +v to the driver's right.
import { blank, defineSprite, toRows } from "./format.js";
import { HEADINGS } from "./motorcars.js";
import { TO_X, TO_Y } from "./solid.js";
import { hash } from "./terrain.js";

const duration=.7, frames=8;
const cache=new Map();
const {ceil,cos,floor,hypot,max,min,round,sin}=Math;

function drawWake(heading,scale,frame) {
  const angle=heading*(2*Math.PI/HEADINGS),c=cos(angle),s=sin(angle);
  const point=(u,v,z)=>{
    const a=u*c-v*s,b=u*s+v*c;
    return [TO_X(a,b)*scale, TO_Y(a,b,z)*scale];
  };
  // Keep the anchor at the car centre but crop the unused half of the
  // sheet. Most headings put the entire mark to one side of the axle.
  const dots=[];
  let left=0,right=0,top=0,bottom=0;
  function ink(x,y,key){
    left=min(left,x); right=max(right,x); top=min(top,y); bottom=max(bottom,y);
    dots.push([x,y,key]);
  }
  const t=frame/(frames-1);
  const length=2.3+min(1,t*3.1)*3.53;
  for(const side of [-1,1]){
    // Rear contacts in motorcars.js sit at (-3.1, ±1.64). The two
    // tracks ease off together, breaking up towards the loose end.
    const steps=ceil(length*scale*3.4);
    for(let i=0;i<=steps;i++){
      const f=i/steps, distance=length*f;
      if(f>.53 && hash(floor(distance*5),side,35)<(f-.53)*1.47)continue;
      const u=-3.1-distance,v=side*1.64+.024*distance*distance;
      const [x,y]=point(u,v,0);
      const width=(1-.67*f)*.22;
      if(scale>1){
        const [a,b]=point(u,v+side*width,0);
        ink(round(a),round(b),"1");
      }
      const key=f<.73?"+":"1";
      ink(round(x),round(y),key);
      if(scale===4){
        const [a,b]=point(u,v-side*width,0);
        ink(round(a),round(b),key);
      }
    }
  }

  // The thin end of each curl points at its wheel. Smoke rises from
  // the tailpipe first, then a smaller puff of dust on the opposite side.
  const aft=(s-c)*.67;
  function puff(u,v,z,size,seed){
    const [x,y]=point(u,v,z),r=size*scale;
    for(let j=floor(y-r*1.4);j<=ceil(y+r*1.4);j++)for(let i=floor(x-1.7*r);i<=ceil(x+1.7*r);i++){
      const a=(i-x)/r,b=(j-y)/r+.27*a*aft;
      const edge=hash(round(a*8),round(b*8),seed);
      const d=min(hypot(a+.47,b-.03),hypot(a-.09,b+.31)*.86,hypot(a-.61,b+.07)*1.19);
      if(d>.46+edge*.24 || d>.27 && edge<t*.54)continue;
      ink(i,j,b<-.56?"(":b<-.26?"S":b<.09?"*":b<.29?"R":"&");
    }
    if(frame>1){
      ink(round(x+aft*r*1.44),round(y-r*(.48+t*.39)),"*");
      ink(round(x-aft*r*1.28),round(y+.28*r),"R");
    }
  }
  puff(-5.48-5.1*t,-1.97-t*.68,1.24+3.9*t,1.44+t*1.25,71);
  if(frame>0)puff(-4.63-4.72*t,2.04+t*.92,.31+2.26*t,1.13+t*1.17,43);
  const grid=blank(right-left+1,bottom-top+1);
  for(const [x,y,key] of dots)grid[y-top][x-left]=key;
  return defineSprite({name:`risk-wake-${heading}-${scale}-${frame}`,
    anchor:[-left,-top],rows:toRows(grid),tags:["risk-wake"]});
}

// Called immediately before the car. Matching placement and depth keeps
// marks under the wheels on bridges, in driveways and through a turn.
// The cache is bounded by heading × detail level × animation frame.
// Opacity changes continuously without generating an extra raster.
export function appendRiskWake(items,item,heading,age,night){
  if(!(age>0 && age<duration))return;
  const scale=item.ambientScale===4?4:item.ambientScale===2?2:1;
  const direction=((heading%HEADINGS)+HEADINGS)%HEADINGS | 0;
  const frame=min(frames-1,floor(age*frames/duration));
  const id=(direction*frames+frame)*8+scale;
  if(!cache.has(id))cache.set(id,drawWake(direction,scale,frame));
  const fade=max(0,(age-.14)/(duration-.14));
  const alpha=(night ? .39 : .54)*min(1,age/.068)*(1-fade*fade*(3-2*fade));
  items.push({...item,sprite:cache.get(id),alpha,tint:null});
}
