// Water gardens. Render the same plates for the 1x index sprite and for the
// full-colour architecture cache. Coordinates are screen units about the centre
// of the paving. Ground plans use world tiles, quarter-turned before projection.
import { defineSprite } from "./format.js";
import { KEYS, colourOf } from "./palette.js";
import { CIVIC_SIDE } from "../sim/world.js";

const {abs,cos,sin,sqrt,ceil,floor,max,min,PI,round}=Math, tau=2*PI;
const clamp=x=>min(1,max(0,x));
const rgb=(r,g,b)=>(r<<16)|(g<<8)|b;
function blend(c,d,t) {
  if (t<=0) return c;
  if (t>=1) return d;
  const p=1-t;
  return rgb((c>>16)*p+(d>>16)*t, (c>>8&255)*p+(d>>8&255)*t, (c&255)*p+(d&255)*t);
}
function random(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
const ink=0x25282a, brass=0xd9a553, ivory=0xffebac;

// The scan converter accepts either a paint colour or a material function.
// Work above display resolution on the distant maps to retain fine railings.
function plate(side,turn,scale,night) {
  const ox=32*side+2, oy=side===3?107:59;
  const s=max(2,scale), w=2*ox*s,h=(oy+16*side+3)*s;
  const pixels=new Uint32Array(w*h);
  const project=(x,y,z=0)=>{
    for(let i=0;i<turn;i++) [x,y]=[-y,x];
    return [(x-y)*32,(x+y)*16-z];
  };
  const ix=x=>ceil((ox+x)*s-.5), iy=y=>ceil((oy+y)*s-.5);
  function span(j,left,right,c,a) {
    const end=min(w,ix(right)), y=(j+.5)/s-oy;
    for (let i=max(0,ix(left)); i<end; i++) {
      const k=i+w*j, d=typeof c==="number"?c:c((i+.5)/s-ox,y);
      pixels[k]=a===1?d:blend(pixels[k],d,a);
    }
  }
  function poly(points,c,a=1) {
    const ys=points.map(p=>p[1]);
    const end=min(h,iy(max(...ys)));
    for(let j=max(0,iy(min(...ys)));j<end;j++){
      const y=(j+.5)/s-oy,xs=[];
      let [l,t]=points.at(-1);
      for(const [r,b] of points) {
        if ((t>y)!==(b>y)) xs.push(l+(r-l)*(y-t)/(b-t));
        l=r;t=b;
      }
      xs.sort((x,y)=>x-y);
      for(let k=0;k<xs.length;k+=2) span(j,xs[k],xs[k+1],c,a);
    }
  }
  function oval(x,y,rx,ry,c,a=1) {
    for(let j=max(0,iy(y-ry)),end=min(h,iy(y+ry));j<end;j++){
      const d=((j+.5)/s-oy-y)/ry, r=rx*sqrt(max(0,1-d*d));
      span(j,x-r,x+r,c,a);
    }
  }
  function line(x,y,u,v,width,c,a=1){
    const dx=u-x, dy=v-y,k=width*.5/(sqrt(dx*dx+dy*dy)||1);
    const l=dy*k,b=-dx*k;
    poly([[x-l,y-b],[x+l,y+b],[u+l,v+b],[u-l,v-b]],c,a);
  }
  function stroke(path,width,c,a=1,closed=false) {
    for(let i=1;i<path.length;i++) line(...path[i-1],...path[i],width,c,a);
    if (closed) line(...path.at(-1),...path[0],width,c,a);
  }
  // Emissive highlights fall off into the stone, pool and nearby paving.
  function light(x,y,r,energy,colour=0xffb74b,ratio=1) {
    if (!night) return;
    const b=r*ratio;
    for(let j=max(0,iy(y-b)),end=min(h,iy(y+b));j<end;j++){
      const v=((j+.5)/s-oy-y)/b;
      for(let i=max(0,ix(x-r)),edge=min(w,ix(x+r));i<edge;i++){
        const k=i+j*w,c=pixels[k];
        if(!c) continue;
        const u=((i+.5)/s-ox-x)/r, d=u*u+v*v;
        if(d>=1) continue;
        const f=night*energy*.76*(1-d)**2/(1+6*d);
        pixels[k]=rgb(min(255,(c>>16)+(colour>>16)*f),min(255,(c>>8&255)+(colour>>8&255)*f),min(255,(c&255)+(colour&255)*f));
      }
    }
  }
  const tone=(c,lit=0)=>blend(c,lit||rgb((c>>16)*.33,(c>>8&255)*.4,(c&255)*.62),night);
  function finish(){
    const step=s/scale,W=w/step,H=h/step, data=new Uint8ClampedArray(4*W*H);
    const rng=random(819);
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){
      let r=0,g=0,b=0,n=0;
      for(let v=0;v<step;v++) for(let u=0;u<step;u++){
        const c=pixels[(y*step+v)*w+x*step+u];
        if(!c)continue;
        n++;r+=c>>16;g+=c>>8&255;b+=c&255;
      }
      if(!n)continue;
      const k=(y*W+x)*4;
      const grain=((rng()+rng()-1)*19+2.6*sin((x+y*.6)*.51/scale))*(1-.48*night);
      data[k]=r/n+grain;data[k+1]=g/n+grain;data[k+2]=b/n+grain;data[k+3]=255*n/(step*step);
    }
    return {w:W,h:H,data,anchor:[ox*scale,oy*scale]};
  }
  return {turn,night,project,poly,oval,line,stroke,light,tone,finish,s,w,ox,oy,pixels};
}

function paving(p,side) {
  const {project,poly,stroke,line,tone}=p;
  const rim=side/2,rng=random(828);
  const square=d=>[[-d,-d],[d,-d],[d,d],[-d,d]].map(([x,y])=>project(x,y));
  poly(square(rim),tone(0x564b3f));
  const n=side*6;
  for(let u=0;u<n;u++) for(let v=0;v<n;v++){
    const x=u/6-rim,y=v/6-rim;
    const tint=rng();
    const tile=[[.004,.004],[.166,.004],[.166,.166],[.004,.166]].map(([i,j])=>project(x+i,y+j));
    const face=tone(blend(0x9d8f78,0xd8c5a4,tint));
    poly(tile,face);
    line(...tile[0],...tile[1],.28,tone(0xf4e6ca),.69);
  }
  for(const [gap,colour,size] of [[.034,0xe0cda7,1.7],[.062,ink,.6],[.23,0x4a3c2b,1.7],[.23,brass,.55]])
    stroke(square(rim-gap),size,tone(colour),1,true);
}

function lamp(p,x,y,h) {
  const {oval,line,tone,light,night}=p;
  oval(x+1,y,3.4,1.25,tone(0x6d614f),.8);
  line(x,y,x,y-h,2.1,tone(ink));
  line(x-.5,y,x-.5,y-h,.55,tone(brass));
  for(const [z,r] of [[.6,2.1],[1.65,1.6],[h-1,1.2],[h,2.1]]){
    oval(x,y-z,r,.9,tone(0x403732));
    oval(x,y-z-.4,r,.41,tone(brass));
  }
  oval(x,y-h-2.4,2.16,2.65,tone(0x614939));
  oval(x,y-h-2.4,1.8,2.42,tone(0xfff8d9,0xffeca4));
  oval(x-.35,y-h-2.9,1,1.75,0xffffec);
  if(night){
    light(x,y-h-2.5,10,1.15);
    light(x,y,12,.68,0xffb64a,.55);
  }
}

// A twisting inlet with a shallow ochre shelf, hand-laid boulders,
// lily pads, flowering rushes and a pair of long-tailed carp.
function pond(p) {
  const {project,poly,oval,line,stroke,tone}=p, rng=random(41);
  const point=(t,k=1)=>{
    const d=(.735+.068*cos(3*t)+.054*sin(5*t-.3)-.031*cos(7*t))*k;
    return project(d*cos(t),d*sin(t)*.93);
  };
  const border=k=>Array.from({length:96},(_,i)=>point(i*tau/96,k));
  poly(border(1.13),tone(0x525a35));
  stroke(border(1.08),2.4,tone(0x2d412f),1,true);
  poly(border(1),tone(0x2a3d32));
  for (const [radius,shallow,deep] of [[.975,0x81a595,0x4d7562],[.89,0x6ca596,0x275447],[.81,0x478883,0x204a49]]) {
    poly(border(radius),(x,y)=>{
      const t=clamp(.48+y/41+sin(x*.07+y*.31)*.06);
      return tone(blend(deep,shallow,t),blend(0x112136,0x35717a,t*.8));
    });
  }
  for(let i=0;i<216;i++){
    const [x,y]=point(tau*rng(),sqrt(rng())*.85);
    line(x-1,y,x+rng()*3,y-.18,.18+rng()*.39,tone(i%3?0xbad7bb:0x092929),.16+rng()*.36);
  }
  function koi(x,y,dir,c){
    const f=(u,v)=>[x+u*dir,y+v+u*.12*dir];
    poly([f(2,0),f(5,-.9),f(4,.4),f(4.4,1.3)],tone(c));
    oval(x+1,y+1.1,3.5,1.2,tone(0x133835),.5);
    oval(x,y,2.9,1.1,tone(c));
    oval(...f(-1.1,0),1.15,.91,tone(0xe66324));
    oval(...f(-1.9,-.5),.68,.34,tone(ivory));
  }
  koi(...project(-.17,-.03),-1,0xffc168);
  koi(...project(.15,-.13),1,0xffe2c2);
  // Depth order belongs to the bank. Rotating the view swaps the two shores.
  const plants=[];
  for(let i=0;i<48;i++){
    const t=tau*(i+rng()*.32)/48,[x,y]=point(t,1.014);
    const r=2.1+rng()*2.05, height=.55*r+rng()*2;
    const rock=tone(blend(0x695541,0xa8a18b,rng()));
    plants.push([y,()=>{
      oval(x,y+.3,r*1.3,r*.6,tone(0x344134),.77);
      const q=[[x-r,y-.2],[x-r*.7,y-height*.77],[x+r*.25,y-height],[x+r,y-height*.48],[x+r*.8,y+.55],[x-r*.3,y+1]];
      poly(q,blend(rock,tone(ink),.39));
      poly([q[0],q[1],q[2],[x+.5,y-.5]],rock);
      poly([q[1],q[2],q[3],[x-.4,y-height*.47]],blend(rock,tone(0xe8d9b7),.45));
      line(...q[1],...q[2],.38,tone(0xecdbb9));
    }]);
    if(i%9<4){
      const [u,v]=point(t,1.047);
      const blades=Array.from({length:12},(_,a)=>[rng()*7-3.5,3+rng()*8,rng(),a===3 && i%2]);
      plants.push([v+1,()=>{
        for(const [bend,h,c,tip] of blades){
          const k=tone(blend(0x274422,0xa9b946,c));
          poly([[u-.65,v],[u+bend*.22-.55,v-h*.66],[u+bend,v-h],[u+bend*.27+.5,v-h*.64],[u+.6,v]],k);
          if(tip)line(u+bend*.6,v-h*.8,u+bend,v-h-2,1.1,tone(0xac592d));
        }
      }]);
    }
    if(i%19<5){
      const [u,v]=point(t,.65+rng()*.18);
      oval(u,v+1,2.8,1.2,tone(0x163631));
      oval(u,v,2.6,1.4,tone(0x86ab4b));
      line(u-1.9,v-.6,u-.5,v-.15,.53,tone(0x346440));
      if(i%19===2) for(let k=-2;k<=2;k++) line(u,v,u+k,v-2.5+.3*k*k,1.17,tone(k%2?0xf2a5a8:0xffedcd));
    }
  }
  for(const x of [-.82,.82]) {
    const [a,b]=project(x,x);
    plants.push([b,()=>{
      lamp(p,a,b,8);
      p.light(a*.75,b*.75,14,.39,0xffb453,.55);
    }]);
  }
  plants.sort((a,b)=>a[0]-b[0]).forEach(([,paint])=>paint());
}

// Plan the travertine as connected pools. Each entry is a bed of
// overlapping disks in the ground plane, with one common water level.
// The visible arcs form a single scalloped shelf over the lower pool.
const terraces=[
  [9, [[-39,-1,22],[-25,-14,25],[-21,18,25],[1,28,27],[23,14,24],[38,-2,22],[19,-17,26],[0,-25,28],[0,0,33]]],
  [15, [[-39,-1,17],[-23,-16,22],[-20,11,23],[-4,30,10],[1,6,18],[16,16,16],[26,6,13],[36,-4,16],[16,-14,23],[0,-20,26]]],
  [22, [[-33,-5,18],[-14,-16,26],[-16,4,17],[0,1,12],[10,13,9],[7,-17,17],[24,-8,20],[33,3,12]]],
  [30, [[-26,-13,20],[-13,-19,21],[8,-14,14],[24,-11,11],[-29,1,10]]],
  [37, [[-25,-18,14],[-17,-24,14],[-10,-12,12],[-5,-9,9]]]
];
const flows=[];
// Split at circle intersections. A section that lies in the next disk
// is open water, so it has no retaining wall or wake.
function rims(bed) {
  const arcs=[];
  for(const disk of bed) {
    const [x,y,r]=disk,cuts=[0,PI,tau];
    const others=bed.filter(d=>d!==disk);
    for(const [u,v,s] of others){
      const d=Math.hypot(u-x,v-y);
      if(d>=r+s||d<=abs(r-s))continue;
      const direction=Math.atan2(v-y,u-x),delta=Math.acos((d*d+r*r-s*s)/(2*r*d));
      cuts.push((direction+delta+tau)%tau,(direction-delta+tau)%tau);
    }
    cuts.sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i],t=(a+b)/2;
      const u=x+r*cos(t),v=y+r*sin(t);
      if(b-a<.001 || others.some(([cx,cy,s])=>(u-cx)**2+(v-cy)**2<s*s))continue;
      arcs.push({x,y,r,a,b,depth:v});
    }
  }
  return arcs.sort((a,b)=>a.depth-b.depth);
}

// Three small castings on fluted drums. Work in the local coordinates of
// each pig, then intersect a camera ray with each part of the sculpture.
// The depth buffer is shared so snouts, ears and tails occlude correctly
// from every side. This pass only runs when baking a new sprite.
function bronzePigs(p,cx,cy) {
  const {s,w,ox,oy,pixels,turn,project,tone,oval,light,line}=p;
  const depth=new Float32Array(80*s*64*s).fill(-Infinity);
  const left=floor((cx+ox-40)*s),top=floor((cy+oy-49)*s);
  const dark=tone(0x1e2926,0x1f1917), gold=tone(0xefa55b,0xffbf5e);
  const castings=[
    // Ground offsets, heading, scale, plinth, neck angle and pose
    [0,-11,68,1.24,10,.23,true],[-13,0,150,.93,4,.06,false],[11,10,34,.88,5,-.26,false]
  ];
  for (const [dx,dy,angle,k,height,tilt,seated] of castings){
    const [fx,fy]=project((dx+dy)/64,(dy-dx)/64);
    const x0=cx+fx, y0=cy+fy-height;
    const yaw=angle*PI/180+turn*PI*.5, a=cos(yaw),b=sin(yaw);
    const r=6.35*k;
    // Concentric bronze bands on a patinated, reeded plinth.
    for(let z=0;z<=height;z+=.5){
      const ring=z<1||height-z<1.4;
      oval(x0,y0+height-z,r+(ring?.8:0),r*.44,ring?(z%1?gold:dark):tone(0x396155,0x30534b));
    }
    for(let i=-6;i<=6;i++){
      const x=x0+i*r/7,y=y0+.44*r*sqrt(1-(i/7)**2);
      line(x,y+1,x,y+height-.5,.57,i%2?dark:tone(0x986643,0xd88c47));
    }
    oval(x0,y0,r,.45*r,gold);
    oval(x0,y0-.1,r-.66,.44*r-.35,tone(0x36564a,0x564433));
    light(x0,y0+height,13,.68,0xffbf61,.5);

    // Rotate the casting around its shoulders. Normalise the ray by the
    // three radii to solve a unit sphere, then unscale the normal for light.
    function cast(x,y,z,l,m,n,pitch=0,roll=0,finish="bronze"){
      const C=cos(pitch),S=sin(pitch),V=cos(roll),U=sin(roll);
      const u=x0+k*(a*x-b*y),v=y0+k*((b*x+a*y)*.5-z);
      const base=2*fy+k*(b*x+a*y);
      const radius=max(l,m,n)*k*1.18;
      const basis=(i,j,h,R)=>{
        const r=1/(k*R);
        return [(i*a-j*b)*r,-h*r,(i*b+j*a+h*.5)*r,r];
      };
      const X=basis(C,0,S,l),Y=basis(-S*U,V,C*U,m),Z=basis(-S*V,-U,C*V,n);
      const A=X[2]**2+Y[2]**2+Z[2]**2;
      const j1=ceil((v+oy+radius)*s),i1=ceil((u+ox+radius)*s);
      for(let j=floor((v+oy-radius)*s);j<j1;j++){
        const ty=(j+.5)/s-oy-v;
        for(let i=floor((u+ox-radius)*s);i<i1;i++){
          const tx=(i+.5)/s-ox-u;
          let g=tx*X[0]+ty*X[1],h=tx*Y[0]+ty*Y[1],q=tx*Z[0]+ty*Z[1];
          const B=g*X[2]+h*Y[2]+q*Z[2],D=B*B-A*(g*g+h*h+q*q-1);
          if(D<0)continue;
          const d=(sqrt(D)-B)/A,idx=(j-top)*80*s+i-left;
          if(base+d<depth[idx])continue;
          depth[idx]=base+d;
          g+=d*X[2];h+=d*Y[2];q+=d*Z[2];
          const nx=g*X[0]+h*Y[0]+q*Z[0],nz=-(g*X[1]+h*Y[1]+q*Z[1]);
          const ny=g*X[2]+h*Y[2]+q*Z[2]-nz*.5;
          const mag=1/sqrt(nx*nx+ny*ny+nz*nz);
          const diffuse=(-.58*nx+.43*ny+.7*nz)*mag;
          const facing=(ny+nz*.5)*mag*.894;
          const fleck=sin(g*9+h*6+q*3)*.19+sin(g*22-h*11)*.09+sin(i*12.7+j*4.3)*.085;
          const patina=clamp(1.08+fleck-1.03*diffuse-.19*g+.25*h);
          let colour=blend(0x503023,0x0e453e,patina);
          const mid=blend(0xba783a,0x5fc2a3,patina);
          colour=blend(colour,mid,.43+.57*diffuse);
          if(finish==="gilt")colour=blend(0x6d4128,0xe1a663,.53+.45*diffuse);
          if(finish==="ear")colour=blend(0x34251d,0x916040,.45+.3*diffuse);
          const flash=max(0,(-.35*nx+.72*ny+.59*nz)*mag)**13;
          colour=blend(colour,0xffdf97,flash*.93);
          colour=blend(colour,0xffbf62,p.night*clamp(.13-.61*nz*mag)*.71);
          if(facing<.34)colour=blend(colour,diffuse>.2?gold:dark,.88);
          pixels[j*w+i]=finish==="black"?0x181917:colour;
        }
      }
    }
    const rump=seated?4:6.6,head=seated?13.2:10+tilt*6;
    cast(-.9,0,seated?6.4:6.8,seated?6.8:7.3,4.6,4.6,seated?.94:.03);
    for(const k of [-1,1]){
      cast(-4,k*2.57,rump,3.4,2.45,seated?3.88:3.23);
      for(const leg of [-1,1]){
        const x=leg===1?3.6:seated?-2:-4.6, y=k*2.86;
        cast(x,y,3.75,1.31,1.24,3.73,leg>0?.04:-.11);
        cast(x+.29,y,.78,1.58,1.28,1,0,0,"ear");
      }
    }
    // Snug corkscrew, tapering at the tip.
    for(let j=0;j<=26;j++){
      const t=j/26,r=1.9-1.28*t,A=t*7.45-1.4,d=.46-.17*t;
      cast(-7.15-1.95*t,r*cos(A),rump+2.4+r*sin(A),d,d,d,0,0,"gilt");
    }
    const hx=seated?2.8:5.2, C=cos(tilt),S=sin(tilt);
    const face=(x,y,z,l,m,n,pitch=0,roll=0,finish)=>
      cast(hx+C*x-S*z,y,head+S*x+C*z,l,m,n,tilt+pitch,roll,finish);
    face(0,0,0,4.51,4.4,4.37);
    face(2.18,0,-.9,3.47,3.11,2.38);
    for(const k of [-1,1]){
      face(1.39,k*2.45,-1.08,2.48,2.1,2.42);
      // Taper the ear to a swept-back point. A dark hollow sits just
      // inside the raised bronze edge.
      for(let j=0;j<9;j++){
        const t=j/9;
        face(-1.1-.94*t,k*(2.35+1.75*t),3+3.65*t,1.28-t,2*(1-t)+.16,1.52-t,0,-k*.34);
      }
      face(-.33,k*3.11,4.1,.66,1.02,1.69,-.22,-k*.36,"ear");
      face(3.18,k*2.77,.77,.57,.66,.67,0,0,"black");
      face(3.1,k*2.71,1.65,.76,1.05,.37,-.28,k*.1,"gilt");
    }
    face(5.3,0,-.61,1.41,2.72,1.87,.16,0,"gilt");
    for(const k of [-1,1])face(6.53,k*1.04,-.41,.32,.47,.66,.15,0,"black");
  }
}

function deco(p,layer) {
  const {turn,tone,poly,oval,line,stroke,project,light}=p;
  const rng=random(1851), streams=[];
  const obsidian=tone(0x253b39,0x111c26),deep=tone(0x162823,0x0c161b);
  const edge=tone(0xd9a555,0xf1aa48),high=tone(0xffebb0,0xffd887);
  const glint=tone(0xeafffb,0xffefbe),reef=tone(0xa2d5c0,0xefba64);
  const diamond=(r,h)=>[[-r,-h],[0,-h-r*.5],[r,-h],[0,-h+r*.5]];
  const vee=(r,h)=>[[-r,-h],[0,r*.5-h],[r,-h]];
  if(layer!=="basins") {
    // Steps at grade, reflected light along the promenade.
    poly(diamond(80,-1),deep,.38);
    poly(diamond(76,0),deep);
    poly(diamond(76,1.5),tone(0xcbb795));
    stroke(vee(74,1.5),.71,edge);
    poly(diamond(72,1.5),obsidian);
    poly(diamond(71,2.75),tone(0x404a41));
    stroke(diamond(69,2.8),.76,edge,1,true);
    for(const k of [-1,1]){
      const [x,y]=project(1.21*k,-1.21*k);
      lamp(p,x,y,12);
      for(const u of [8,26,43,57])light(u*k,(69-u)/2,24,.58,0xffac44,.58);
    }
  }
  if(layer==="walk")return;
  const beds=terraces.map(([h,disks])=>[h,disks.map(([x,y,r])=>{
    const [u,v]=project((y+x)/64,(y-x)/64);
    return [u,v*2,r];
  })]);
  for(let i=0;i<beds.length;i++){
    const [height,bed]=beds[i], bottom=i?beds[i-1][0]:2.8;
    const drop=height-bottom;
    const arcs=rims(bed);
    const surface=(x,y)=>{
      const stripe=sin(y*2.74+sin(x*.41+y*1.26)*1.67)+.71*sin(5.9*y+sin(x*.53+y*.61)*1.8);
      const shine=.5+.5*sin(.27*x+i+stripe*.31);
      const wet=blend(tone(0x164749,0x102633),tone(0x96bfb1,0x44787e),.46+.1*stripe+.22*sin(y*.36+x*.09));
      return blend(wet,reef,.33*shine**4+.1*stripe);
    };

    // The back face of a low shelf may be visible through a notch
    // under the next shelf. Fill the body before painting its lip.
    for(const [x,y,r] of bed){
      poly([[x-r,y*.5-height],[x+r,y*.5-height],[x+r,y*.5-bottom],[x-r,y*.5-bottom]],i?tone(0x886f52):obsidian);
      oval(x,y*.5-bottom,r,r*.5,i?tone(0x997857):obsidian);
    }

    for(const [x,y,r] of bed)oval(x,y*.5-height,r+.1,r*.5+.1,surface);
    for(const arc of arcs){
      const {x,y,r,a,b}=arc;
      const rim=(t,z=0,s=r)=>[x+s*cos(t),.5*(y+s*sin(t))-height+z];
      const trace=(z,s=r,m=a,n=b)=>{
        const count=ceil((n-m)*s*1.45);
        return Array.from({length:count+1},(_,j)=>rim(m+j*(n-m)/count,z,s));
      };
      const lip=trace(0), length=(b-a)*r;
      if(a>=PI) {
        stroke(lip,1.4,tone(0xecd8ad,0xbb9064));
        stroke(trace(.6,r-.72),.5,glint,.86);
        continue;
      }
      // Travertine is streaked vertically under a chalk-white, wet lip.
      // Keep a darker, fluted stone plinth at ground level.
      const face=(u,v)=>{
        const c=max(-1,min(1,(u-x)/r)),n=sqrt(1-c*c);
        const z=(v+height-(y+r*n)*.5)/drop;
        const vein=.13*sin(u*2.95+v*.37)+.13*cos(u*.87-v*.18)+.13*cos(u*7.21+v*2.9);
        const luma=.61-.26*c+.19*n+vein-.36*z;
        return i?blend(tone(0x634932,0x392325),tone(0xfff1d9,0xcc9257),luma):
          blend(deep,tone(0x53716b,0x385051),.1+.46*luma);
      };
      poly([...lip,...trace(drop+.24).reverse()],face);
      stroke(trace(drop-.19),.98,deep,.86);
      for(let t=a;t<b;t+=.38/r){
        const d=rng(),z=drop*(.1+(.9-d*.8)*rng());
        line(...rim(t,.3),...rim(t,z),.47,i?tone(0xffefcf):tone(0x9e7951,0xb48439),.23+d*.41);
        if(i){
          oval(...rim(t,.13+rng()*.51),.32+rng()*.48,.34+rng()*.8,tone(0xfff0cb,0xe2c184),.77);
          for(let k=0;k<3;k++)oval(...rim(t,.5+rng()*(drop-1)),.32+rng()*.52,.34+rng()*.53,
            k?tone(0xffe9c8,0xe2b875):deep,.17+rng()*.24);
        }
      }
      // Double inlaid chevrons bend around the two lowest parapets.
      if(i<2){
        for(let j=0,k=max(1,round(length/9));j<k;j++){
          const m=a+(b-a)*j/k,n=a+(b-a)*(j+1)/k;
          for(const off of [.19,.44]){
            const z=drop*off;
            stroke([rim(m,z),rim((m+n)/2,z+drop*.35),rim(n,z)],.73,i?obsidian:high);
          }
        }
        stroke(trace(drop-.72),.43,edge);
      }
      stroke(lip,i?.7:1.12,i?tone(0xffefda,0xdcb37a):edge);
      stroke(trace(-.47,r-.5),.45,i?glint:high,.9);
      if(!i||length<5)continue;
      // Break the sheets into unequal curtains with dry stone between.
      const n=max(1,round(length/28));
      for(let j=0;j<n;j++){
        const t=a+(j+.41+.2*rng())*(b-a)/n;
        if(sin(t)<.31)continue;
        const span=(b-a)/n*(.17+.39*rng());
        const [u,v]=rim(t);
        for(let q=t-span/2;q<t+span/2;q+=.32/r){
          const [sx,sy]=rim(q),kick=.67*cos(q)+rng()*.51-.25;
          const c=blend(tone(0x468488,0x357476),glint,.08+rng()*.87);
          const fx=sx+kick,fy=sy+drop+.21+rng()*.49;
          line(...rim(q,0,r-2),sx,sy+.45,.77,c,.85);
          line(sx,sy,fx,fy,.79,c,.53+rng()*.43);
          if(rng()<.55)line(sx,sy-.25,fx,fy-rng()*1.3,.37,glint,.85);
          oval(fx,fy,.77+rng()*.56,.2+rng()*.45,glint,.82);
          if(rng()<.27)oval(fx,fy+rng()*1.46,1+rng()*.9,.21,glint,.56);
        }
        const size=max(6,min(14,r*span));
        light(u,v+drop,size*1.63,.71,0xffae48,.56);
        light(u,v+drop,size*.82,.65,0xffcf81,.48);
        light(u,v,size,.43,0xffba57,.61);
        for(let m=0;m<6;m++){
          const q=t+span*((m+.5)/6-.5);
          streams.push([...rim(q),.73*cos(q),drop,i]);
        }
      }
    }
  }
  // The smallest terrace holds the bronze group and the spring.
  const [h]=beds.at(-1),[x,y]=project(-36/64,0);
  bronzePigs(p,x,y-h);
  // Cull highlights behind a higher shelf once per view. The same
  // projected drops are reused at all zoom levels and times of day.
  flows[turn]??=streams.filter(([u,v,kick,drop,level])=>!beds.some(([top,circles],i)=>
    i>level && circles.some(([cx,cy,r])=>{
      const offset=u+kick*.5-cx;
      if(abs(offset)>=r)return false;
      const half=.5*sqrt(r*r-offset*offset);
      return v+drop*.5>=cy*.5-top-half && v+drop*.5<=cy*.5-beds[i-1][0]+half;
    })));
}

const views=new Map(), colours=KEYS.map(k=>[k,...colourOf(k)]);
const recipes=new WeakMap();
function draw(kind,turn,scale,night,layer) {
  const side=CIVIC_SIDE[kind];
  const p=plate(side,turn,scale,night);
  if(layer!=="basins")paving(p,side);
  if (kind==="pond") pond(p); else deco(p,layer);
  return p.finish();
}
export function waterGarden(kind,turn=0,layer="") {
  const key=kind+turn+layer;
  if(views.has(key))return views.get(key);
  const {data,w,h,anchor}=draw(kind,turn,1,0,layer);
  // Keep a real indexed silhouette for picking, shadows and fallback art.
  const rows=[], side=CIVIC_SIDE[kind];
  for(let j=0;j<h;j++){
    let row="";
    for(let i=0;i<w;i++){
      const n=4*(j*w+i);
      if(data[n+3]<64){row+=".";continue;}
      let best=Infinity,ch=".";
      for(const [k,r,g,b] of colours){
        const d=(r-data[n])**2+(g-data[n+1])**2+(b-data[n+2])**2;
        if(d<best){best=d;ch=k;}
      }
      row+=ch;
    }
    rows.push(row);
  }
  const name="civic-"+kind+"-"+side+"x"+side+(turn?"@view"+turn:"")+(layer?"-"+layer:"");
  const sprite=defineSprite({name,rows,anchor,footprint:[side,side],tags:["civic","water-garden",kind]});
  recipes.set(sprite,{kind,turn,layer});
  views.set(key,sprite);
  return sprite;
}
export function turnGarden(sprite,t) {
  const {kind,turn,layer}=recipes.get(sprite);
  return waterGarden(kind,(turn+t)&3,layer);
}
export function paintGarden(sprite,scale,dusk) {
  const {kind,turn,layer}=recipes.get(sprite);
  return draw(kind,turn,scale,dusk,layer);
}

// Gravity accelerates tiny flecks over the weirs. Only the highlights
// move. All the masonry, splash beds and softly lit water remain cached.
export function animateGarden(ctx,sprite,x,y,base,time,dusk) {
  if(base.z<.7)return;
  const {kind,turn,layer}=recipes.get(sprite);
  if(layer==="walk")return;
  const opacity=ctx.globalAlpha;
  ctx.save();
  ctx.setTransform(base.z,0,0,base.z,base.tx+x*base.z,base.ty+y*base.z);
  if(kind==="pond"){
    ctx.strokeStyle=dusk?"#addcd95e":"#fffdd89d";
    ctx.lineWidth=.46;
    for(let i=0;i<3;i++){
      const phase=(time*.37+i*.371)%1;
      const angle=turn*PI/2+i*2+.44;
      ctx.globalAlpha=opacity*sin(phase*PI);
      ctx.beginPath();ctx.ellipse(12*cos(angle),6*sin(angle),1+6*phase,.5+3*phase,0,0,tau);ctx.stroke();
    }
  }else{
    ctx.fillStyle=dusk?"#fff9cb":"#f2ffff";
    // Keep ripples at the foot of each spill, clear of the three drums.
    const falls=flows[turn];
    for(let j=0;j<falls.length;j++){
      const [x,y,kick,drop]=falls[j];
      const t=(time*1.53+j*.37+abs(x)*.041)%1;
      const u=x+kick*t;
      const v=y+drop*t*t;
      ctx.fillRect(u-.24,v-.55,.45,.56+t);
      if (j%2===0) {
        ctx.globalAlpha=opacity*.74*sin(PI*t);
        ctx.fillRect(u-2*t,y+drop+1.8*t,4*t,.39);
        ctx.globalAlpha=opacity;
      }
    }
  }
  ctx.restore();
}
