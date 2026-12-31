// Pavement fittings. Like the benches, these live at street scale with
// the origin at the centre of the base, projected on to the ground.
import { coachwork } from "./motorcars.js";
import { defineSprite, toRows } from "./format.js";
import { hash } from "./terrain.js";

const {abs,atan2,ceil,cos,floor,hypot,max,min,PI,round,sin,sqrt}=Math;
const tau=2*PI;
const headings={se:0,sw:8,nw:16,ne:24};
const flowers=new Map(),fountains=new Map(),castings=new Map();
const tone=(ramp,v)=>ramp[round(max(0,min(1,v))*(ramp.length-1))];
const frac=v=>v-floor(v);

// A curved leaf, blossom or droplet has a small screen footprint but a
// real position in the z-buffer. Keep a fresh copy for each water frame.
function surface(fixed,s){
  const {anchor:[ox,oy],rows,w}=fixed.shape;
  const grid=rows.map(r=>r.split("")),depth=fixed.depth.slice();
  function pixel(i,j,z,key){
    const x=i+ox,y=j+oy,n=y*w+x;
    if(!key||x<0||x>=w||y<0||y>=grid.length||depth[n]>z+.0001)return;
    grid[y][x]=key;
    depth[n]=z;
  }
  function oval(x,y,z,rx,ry,skin){
    for(let j=ceil((y-ry)*s);j<=(y+ry)*s;j++){
      const v=(j/s-y)/ry;
      const r=rx*sqrt(max(0,1-v*v));
      for(let i=ceil((x-r)*s);i<=(x+r)*s;i++){
        const u=(i/s-x)/rx;
        pixel(i,j,z+y-j/s,skin(u,v));
      }
    }
  }
  function finish(name,kind){
    return defineSprite({name,rows:toRows(grid),anchor:[ox,oy],tags:["street",kind]});
  }
  return {s,pixel,oval,finish};
}

// A trough of dressed limestone with a recessed enamel front, gilt
// corner straps and fluted pilasters on each long side.
function planter(facing,s){
  const {panel,shell,disc,finish,depth}=coachwork(headings[facing],s,15,19,8);
  shell("S",[-1.52,1.52,4.29,.04,.24],[-1.52,1.52,4.29,.43,.24,"TQT"],
    [-1.62,1.62,4.38,.74,.22,"VSu"],[-1.58,1.58,4.32,.96,.22,"uOU"]);
  shell("k",[-1.37,1.37,4.05,.96,.16],[-1.61,1.61,4.29,3.61,.16,"kjj"]);
  for(const a of [-1,1]){
    for(const b of [-1,1]){
      panel("[",[1.39*a,3.62*b,.92],[1.39*a,3.98*b,.92],
        [1.62*a,4.12*b,3.58],[1.62*a,3.68*b,3.58]);
      panel("]",[1.19*a,4.08*b,.92],[1.31*a,4.08*b,.92],
        [1.54*a,4.31*b,3.58],[1.19*a,4.31*b,3.58]);
    }
    for(const v of [-3.53,-2.75,-1.97,-1.19,1.19,1.97,2.75,3.53]){
      panel("l",[a*1.43,v,1.29],[a*1.43,v+.16,1.29],
        [a*1.62,v+.16,3.23],[a*1.62,v,3.23]);
    }
    disc("[",a*1.63,0,2.19,.51,true);
    disc("V",a*1.65,0,2.19,.37,true);
    disc("j",a*1.68,0,2.19,.18,true);
    disc("]",0,a*4.32,2.1,.39);
    disc("j",0,a*4.34,2.1,.18);
  }
  shell("v",[-1.64,1.64,4.32,3.34,.16],[-1.76,1.76,4.54,3.83,.19,"VSu"],
    [-1.76,1.76,4.54,4.18,.19,"]V["]);
  shell("q",[-1.54,1.54,4.33,4.21,.12]);
  // Leaves are folded along a midrib. Each cluster is planted in the
  // same place in the trough when the view turns.
  const heads=[];
  for(const sign of [-1,1])for(let j=0;j<25;j++){
    const v=-4.05+j*.34,f=sign*.91,k=hash(j,sign,42);
    const stem=[f,v,4.24],mid=[sign*1.41,v+.18,4.96+k*.41];
    const tip=[sign*(1.49+.61*k),v+.54*sin(j),4.63+.73*sin(j*8.53)];
    const left=[sign*1.46,v-.25,4.54+k*.38];
    const right=[sign*1.35,v+.44,4.69+k*.39];
    panel("a",stem,left,right);
    panel(k>.72?"d":"b",stem,mid,left);
    panel(k>.57?"e":"c",left,mid,tip);
    panel("a",stem,mid,right);
    panel(k>.65?"c":"b",right,mid,tip);
    if(j%5===2)heads.push({x:sign*1.56,y:v,h:5.45+k*.47,i:(j*3)%7,small:true});
  }
  for(let i=0;i<15;i++){
    const f=(i%2===0?-.64:.64)+.27*(hash(i,1,383)-.5);
    const v=-3.75+i*.538;
    const h=5.67+hash(i,1,319)*1.89;
    const root=[f,v,4.25];
    for(let j=0;j<8;j++){
      const t=tau*(j/8+hash(i,2,778)),r=.58+.69*hash(i,j,325);
      const a=cos(t),b=sin(t),k=4.78+hash(i,j,18)*1.32;
      const tip=[f+r*a,v+r*b,k],crease=[f+r*a*.58,v+r*b*.58,k+.17];
      const left=[crease[0]-.23*b,crease[1]+.23*a,k-.21];
      const right=[crease[0]+.23*b,crease[1]-.23*a,k-.18];
      const sun=hash(i,j,71);
      panel(sun<.73?"a":"b",root,left,crease);
      panel(sun<.54?"c":"d",left,tip,crease);
      panel(sun<.4?"b":"c",root,right,crease);
      panel(sun<.27?"c":sun<.72?"d":"e",right,tip,crease);
    }
    const x=f+.29*sin(i*1.9),y=v+.17*cos(i*2.3);
    panel("c",root,[f+.14,v,4.25],[x+.15,y,h],[x,y,h]);
    heads.push({x,y,h,i});
  }
  const image=surface({shape:finish("planter"),depth},s);
  const sx=facing[1]==="e"?1:-1,sy=facing[0]==="s"?1:-1;
  const petals=[",)~`", "}[]Vv", "@#$z", ")~`z"];
  for(const {x,y,h,i,small} of heads){
    const x0=2*(sx*x-sy*y),y0=sy*x+sx*y-h;
    const r=small ? .94:1.23+.35*hash(i,2,163),tint=petals[[0,2,0,1,3,1,0][i%7]];
    image.oval(x0,y0,h,r,r*.89,(u,v)=>{
      const angle=atan2(v,u)*5+i,d=hypot(u,v);
      if(d>.873+.124*cos(angle))return;
      if(d<.263)return i%3===0?"v":v<0?"]":"[";
      const light=.61-.33*v-.21*u+.18*cos(angle);
      return tone(tint,light);
    });
  }
  return image.finish("plaza-flowers-"+facing+"-"+s,"flowers");
}

export function flowerSprite(facing,scale){
  const key=headings[facing]*8+scale;
  if(!flowers.has(key))flowers.set(key,planter(facing,scale));
  return flowers.get(key);
}

// Turn an architectural profile through the plan, cutting shallow
// grooves into the drum and scallops into the outside of the upper bowl.
// The basin and bronze casting are immutable across all twelve frames.
function fountainStone(s){
  if(castings.has(s))return castings.get(s);
  const {panel,finish,depth}=coachwork(0,s,15,19,8);
  const stone="TQOSVv",brass="{}[]Vv",copper="jkl|";
  function course(n,rings){
    function cut([r,z,,flutes=0,wave=0],t){
      const lobe=cos(12*t);
      const radius=r-flutes*(1-lobe);
      return [radius*cos(t),radius*sin(t),z+wave*lobe];
    }
    for(let j=0;j<n;j++){
      const a=tau*j/n,b=tau*(j+1)/n,t=(a+b)*.5;
      const light=.46+.47*sin(t)-.49*cos(t);
      for(let k=1;k<rings.length;k++){
        const prev=rings[k-1],next=rings[k];
        const [r,z,ramp,groove]=next;
        const dr=prev[0]-r,dz=z-prev[1];
        const norm=hypot(dr*2,dz);
        const relief=groove ? .17*sin(12*t):0;
        const l=.45+((light-.45)*abs(dz)+dr*.89)/norm+relief;
        panel(tone(ramp,l),cut(prev,a),cut(prev,b),cut(next,b),cut(next,a));
      }
    }
  }
  // Stepped stone foot, carved drum, gold band, coping and inner lip.
  course(16,[[4.04,.06],[4.04,.39,"TQO"],[3.88,.66,stone],
    [3.84,.96,"UOSV"],[3.75,1.11,brass]]);
  course(48,[[3.77,.91],[3.79,1.25,"{}[]V"],[3.75,1.33,"jkl"],
    [3.76,2.36,stone,.08],[3.83,2.49,brass]]);
  course(16,[[3.79,2.37],[3.96,2.59,brass],[3.96,2.84,"}[]v"],
    [3.88,3.05,stone],[3.42,3.05,"OSv"],[3.3,2.87,brass],[3.26,1.92,"FHI"]]);
  // Patinated bronze column with flutes and a tiered brass capital.
  course(48,[[1.37,1.95],[1.37,2.99,copper],[1.22,3.37,brass],
    [.91,3.61,copper],[.91,4.01,brass],[.72,4.31,copper],
    [.57,7.71,copper,.081],[.78,7.88,brass],[.78,8.19,brass],
    [.67,8.29,copper],[.89,8.79,copper,.057],[1.14,9.09,brass]]);
  course(48,[[.82,8.79],[1.73,9.84,brass,.097,.13],[2.09,10.57,brass,.1,.17],
    [2.13,10.99,"[Vv",.094,.17],[1.72,10.92,brass,.068,.17],[1.48,10.17,copper,.053]]);
  course(16,[[.46,10.21],[.54,11.04,brass],[.36,11.46,copper],
    [.58,12.12,copper],[.61,12.49,brass],[.36,12.83,brass],[.04,12.85,copper]]);
  const cast={shape:finish("fountain"),depth};
  castings.set(s,cast);
  return cast;
}

// The eye is fixed, so a plan circle projects to an ellipse. Animated
// highlights follow the ripples radiating from each landing jet.
function water(image,phase){
  const {s,pixel}=image,time=phase/12;
  const jets=[-.224*tau,.276*tau];
  function pool(z,r){
    const big=r>2;
    for(let j=ceil((-z-r*Math.SQRT2)*s);j<=(-z+r*Math.SQRT2)*s;j++){
      for(let i=ceil(-r*2*Math.SQRT2*s);i<=r*2*Math.SQRT2*s;i++){
        const x=i/(2*s),y=j/s+z,a=(y+x)*.5,b=(y-x)*.5;
        const d=hypot(a,b);
        if(d>r)continue;
        const crease=a*.47+sin(b*3.71)*.091;
        const ripple=cos(d*9.61+crease-time*tau);
        let key=ripple>.58?"l":ripple<-.63?"J":"K";
        if(d>r-.21 || x>.46 && abs(y)<.79)key="H";
        if(ripple>.76 && sin(y*6.2+time*tau)>.16)key="|";
        if(big)for(const t of jets){
          const dist=hypot(a-2.93*cos(t),b-2.93*sin(t));
          if(dist<1.13 && frac(dist*1.59-time)<.21)key=dist<.77?"=":"|";
        }
        pixel(i,j,z,key);
      }
    }
  }
  pool(2.48,3.34);
  pool(10.44,1.57);

  function drop(x,y,z,r,key){
    const u=x*s,v=y*s,R=max(.71,r*s);
    for(let j=ceil(v-R);j<=v+R;j++)for(let i=ceil(u-R);i<=u+R;i++){
      if((i-u)**2+(j-v)**2<=R*R)pixel(i,j,z+y-j/s,key);
    }
  }
  function jet(angle,offset){
    const a=cos(angle),b=sin(angle);
    const f=2*(a-b),g=a+b;
    const steps=ceil(32*s);
    for(let j=0;j<=steps;j++){
      const u=j/steps,r=.22+2.71*u;
      const z=12.71-10.23*u+(24.9+sin(tau*(time+offset)))*u*(1-u);
      const run=frac(u*4.4-time*2+offset);
      if(u>.66 && run>.836)continue;
      const key=run<.21?"Z":run<.56?"(":"|";
      const x=r*f,y=r*g-z;
      if(s>1)drop(x+.19,y+.18,z-.05,.19,"I");
      drop(x,y,z,.18,key);
    }
    // Flecks thrown from the pool at the foot of the arc. They return
    // to the same water level, even as the sprite wraps at frame zero.
    for(let j=0;j<5;j++){
      const u=frac(time*2+j*.2+offset),r=2.93;
      const z=2.48+u*(1-u)*(j%2?6.72:4.24);
      const x=r*f+sin(j*3.71+offset)*1.43*u;
      drop(x,r*g-z,z,.23,j%2?"Z":"=");
    }
    drop(2.93*f,2.93*g-2.48,2.54,.43,"|");
  }
  jets.forEach((angle,i)=>jet(angle,.34*i));
  // Central plume, broken tip and a little spray falling back into
  // the scalloped shell. Leave a clear margin for the highest drop.
  const high=16.96+sin(time*tau)*.39;
  for(let j=0;j<=5*s;j++){
    const u=j/(5*s),z=12.74+(high-12.74)*u;
    const x=.14*sin(tau*(u-time))*u;
    drop(x+.18,-z,z,.38-u*.18,"K");
    drop(x-.09,-z,z+.04,.24,frac(u*2-time*2)<.36?"Z":"=");
  }
  for(let j=0;j<7;j++){
    const t=j*tau/7,u=frac(time+j*.37);
    const z=16.48+3.27*u-8.89*u*u;
    drop(2.45*u*cos(t),u*sin(t)-z,z,.216,j%3?"(":"Z");
  }
  drop(0,-high-.49,high+.49,.233,"Z");
}

export function fountainSprite(scale,phase=0){
  const k=((floor(phase)%12)+12)%12,id=scale*12+k;
  if(!fountains.has(id)){
    const image=surface(fountainStone(scale),scale);
    water(image,k);
    fountains.set(id,image.finish("plaza-fountain-"+scale+"-"+k,"fountain"));
  }
  return fountains.get(id);
}
