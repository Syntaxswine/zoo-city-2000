// The keys are pool levels, counted from the lowest pool (0). A level
// has at most one plinth. Coordinates share the spring's unrotated plan.
export const FOUNTAIN_PIGS=Object.freeze({
  4:{x:-21,y:-19,yaw:33,scale:1.25,lift:5.6,tilt:-.04},
  2:{x: 37,y:  6,yaw:158,scale:.84,lift:3.7,tilt:.07},
  1:{x: 12,y: 36,yaw:68,scale:.76,lift:3.2,tilt:-.23}
});

const {sin,cos,max,min,PI,floor,ceil,sqrt,abs}=Math;
const tau=2*PI;

// Cross sections from the haunch to the muzzle. Each ring gives the
// longitudinal station, half breadth, crest and underside of the casting.
const profile=[
  [-14,.12,12.7,12],[-13.6,2.2,15.4,9.4],[-12,4.55,17.6,7.6],
  [-9.3,5.9,18.55,6.8],[-6.5,6.05,18.3,5.98],[-2,6.65,17.84,5.03],
  [2,6.53,17.77,5.24],[5,6.12,18.15,5.8],[7.5,5.41,17.83,6.33],
  [9.1,4.64,16.84,6.98],[11,4.37,16.51,6.74],[13,3.67,15.26,7.18],
  [14.6,3.06,13.55,8.06],[16,2.57,12.78,8.46],[18,2.02,12.19,9.12],
  [19.45,1.87,12.21,9.84],[19.96,1.67,12,10.04]
];
function spline(rows,n=3){
  const result=[];
  for(let i=1;i<rows.length;i++){
    const a=rows[max(0,i-2)],b=rows[i-1],c=rows[i],d=rows[min(i+1,rows.length-1)];
    for(let j=0;j<n;j++){
      const t=j/n;
      result.push(b.map((v,k)=>v+.5*t*(c[k]-a[k]+t*(2*a[k]-5*v+4*c[k]-d[k]+t*(3*v-3*c[k]+d[k]-a[k])))));
    }
  }
  result.push(rows.at(-1));
  return result;
}

// Mesh vertices are in the animal's local frame. The same bronze cast
// is turned and foreshortened for each camera, down to the cloven feet.
function pigMesh(tilt){
  const faces=[];
  function surface(rows,material="bronze") {
    const n=rows[0].length;
    for(let i=0;i<rows.length;i++)for(let j=0;j<n;j++){
      const p=rows[i][j];
      const a=rows[max(0,i-1)][j],b=rows[min(i+1,rows.length-1)][j];
      const c=rows[i][(j+n-1)%n],d=rows[i][(j+1)%n];
      const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],l=d[0]-c[0],m=d[1]-c[1],r=d[2]-c[2];
      const x=v*r-w*m,y=w*l-u*r,z=u*m-v*l,k=1/(sqrt(x*x+y*y+z*z)||1);
      p.push(x*k,y*k,z*k);
    }
    for(let i=1;i<rows.length;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n, a=rows[i-1][j],b=rows[i-1][k],c=rows[i][j],d=rows[i][k];
      faces.push([a,b,c,material],[b,c,d,material]);
    }
  }
  const ring=(f,n=12)=>Array.from({length:n},(_,j)=>f(j*tau/n));
  // Pitch the head gradually from the shoulder, retaining a continuous neck.
  function head(x,y,z){
    const q=tilt*max(0,min(1,(x-7)*.22));
    return [8+(x-8)*cos(q)-(z-12)*sin(q),y,12+(x-8)*sin(q)+(z-12)*cos(q)];
  }
  function bead(x,y,z,l,m,r,material){
    surface(Array.from({length:8},(_,i)=>ring(t=>{
      const f=.01+(PI-.02)*i/7;
      return head(x+l*sin(f)*cos(t),y+m*sin(f)*sin(t),z+r*cos(f));
    },10)),material);
  }
  surface(spline(profile).map(([x,r,top,bottom])=>ring(t=>{
    const z=sin(t);
    const cheek=1+.11*max(0,1-abs(x-12)/3)*max(0,1-abs(z+.39)*2.4);
    const jaw=x>13&&x<19.5?.19*max(0,1-abs(z+.5)*6):0;
    return head(x,(r-jaw)*cos(t)*(1-.11*z)*cheek,bottom+(top-bottom)*(.5+.5*z));
  },24)));
  for(const side of [-1,1]){
    // The rounded ham tapers into a forward knee and a narrow rear hock.
    // Offset the far feet slightly to open up the stance in profile.
    for(const hind of [false,true]){
      const stride=side*(hind?-.95:.64);
      const section=hind?[
        [15.8,-9,3.28,.4,.28],[13.5,-9.28,3,3.65,2.46],[10,-9.31,3.42,4.13,2.72],
        [7.6,-9.2,3.47,3.31,2.32],[6,-8.69,3.53,2.32,1.81],[4.21,-10.2,3.55,1.49,1.26],
        [3.4,-10.55,3.5,1.14,.96],[1.1,-10.03,3.65,.92,.81]
      ]:[
        [14.2,6.5,3.5,1,.65],[11.8,6.6,3.45,2.98,2.16],[8,6.9,3.45,2.63,2.11],
        [5.95,6.78,3.58,1.72,1.56],[4.18,7.4,3.53,1.33,1.32],
        [3.3,7.34,3.63,1.02,.98],[1,7.93,3.58,.87,.79]
      ];
      surface(spline(section).map(([z,x,y,l,m])=>ring(t=>[
        x+l*cos(t)+stride*max(0,1-z/8),side*y+m*sin(t),z
      ])));
      for(const split of [-1,1]){
        const foot=(hind?-10.03:7.93)+stride;
        surface([[1.55,.06,.63,.41],[1.08,.22,.98,.56],[.22,.61,1.29,.61],[0,.61,1.28,.6]]
          .map(([z,x,l,m])=>ring(t=>[foot+x+l*cos(t),side*3.58+split*.53+m*sin(t),z])),"hoof");
      }
    }
    // Folded ears with a rolled leading edge and a shadow in each fold.
    surface(spline([[8.3,1.7,14.56,.68,.48],[9.47,3.38,15.9,1.78,1.28],
      [10.9,4.8,16.94,2.11,.78],[12.24,6.21,16.34,1.42,.56],
      [13.22,7.48,15.17,.18,.14]]).map(([x,y,z,r,h])=>ring(t=>
        head(x-r*cos(t)*.87,side*(y+.51*r*cos(t)),z+h*sin(t)-.31*r*cos(t)**2))));
    bead(13.2,side*3.19,12.51,.55,.39,.42,"eye");
    bead(12.74,side*2.99,13.01,.93,.42,.26,"bronze");
  }
  // A flat wet nose with a rolled rim and two small recessed nostrils.
  surface([[18.72,1.85,1.39],[19.75,2.13,1.76],[20.24,2.05,1.73],[20.36,.1,.11]]
    .map(([x,l,r])=>ring(t=>head(x-.22*sin(t),l*cos(t),10.97+r*sin(t)),16)),"nose");
  for(const side of [-1,1])bead(20.33,side*.93,11.29,.28,.49,.57,"eye");
  // The tail curls away from the back before turning in at the tip.
  const curl=spline([[-13,0,13.4],[-14.8,0,14.4],[-15.8,.4,16.5],[-17.9,1,16.7],
    [-18.62,1.6,15],[-17.5,1.94,13.85],[-16.25,1.98,14.66],[-16.8,2,15.46]],4);
  surface(curl.map(([x,y,z],i)=>{
    const a=curl[max(0,i-1)],b=curl[min(curl.length-1,i+1)];
    const t=Math.atan2(b[2]-a[2],b[0]-a[0]),r=.53-.28*i/curl.length;
    return ring(f=>[x-r*sin(t)*cos(f),y+r*sin(f),z+r*cos(t)*cos(f)],8);
  }));
  return faces;
}

// An octagonal footing and two fine courses under the coping. Keep
// the edges crisp so the cast has a clear contact surface in each view.
export function plinthOutline({x,y,scale,yaw}) {
  const a=cos(yaw*PI/180),b=sin(yaw*PI/180);
  return Array.from({length:8},(_,j)=>{
    const u=16.6*scale*cos((j+.5)*PI/4),v=10.7*scale*sin((j+.5)*PI/4);
    return [x+a*u-b*v,y+b*u+a*v];
  });
}
const octagon=plinthOutline({x:0,y:0,scale:1,yaw:0});
function plinth(faces,height) {
  const courses=[[-height-.3,1],[-height+.7,1],[-height+1,.94],[-1.35,.94],
    [-1,1],[-.41,1],[0,.96]];
  const rim=(j,[z,s])=>[octagon[j%8][0]*s,octagon[j%8][1]*s,z];
  for(let j=0;j<8;j++){
    const end=courses.at(-1);
    faces.push([[0,0,0],rim(j,end),rim(j+1,end),"top",true]);
    for(let k=1;k<courses.length;k++){
      const a=rim(j,courses[k-1]),b=rim(j+1,courses[k-1]),c=rim(j,courses[k]),d=rim(j+1,courses[k]);
      const material=k===2||k===4?"gold":"stone";
      faces.push([a,b,c,material,true],[b,d,c,material,true]);
    }
  }
}

const saturate=x=>max(0,min(1,x));
const channel=n=>max(0,min(255,Math.round(n)));
const colour=(r,g,b)=>channel(r)<<16|channel(g)<<8|channel(b);
function mix(a,b,t){
  return colour((a>>16)*(1-t)+(b>>16)*t,(a>>8&255)*(1-t)+(b>>8&255)*t,(a&255)*(1-t)+(b&255)*t);
}

// A mottled oxide crust with worn-through patches of metal. The two
// frequencies follow the surface instead of moving with the screen.
function fleck(x,y,z){
  const i=floor(x),j=floor(y),k=floor(z);
  const seed=i+631*j+1399*k;
  function value(n){
    const hash=Math.imul(n^(n>>>16),0x45d9f3b);
    return ((Math.imul(hash^(hash>>>16),0x45d9f3b)>>>8)/16777216)-.5;
  }
  const row=n=>value(n)*(1-x+i)+value(n+1)*(x-i);
  const layer=n=>row(n)*(1-y+j)+row(n+631)*(y-j);
  return layer(seed)*(1-z+k)+layer(seed+1399)*(z-k);
}
function shade(material,x,y,z,nx,ny,nz){
  // The camera sees the fronts of both inward and outward swept rings.
  const k=(ny+nz*.5<0?-1:1)/(sqrt(nx*nx+ny*ny+nz*nz)||1);
  nx*=k;ny*=k;nz*=k;
  const diffuse=saturate(-.52*nx+.36*ny+.78*nz);
  const lit=saturate(.48*nx+.52*ny-.74*nz);
  if(material==="top"){
    const side=y>0?1:-1,foot=x<0?-9.42-side*.95:8.54+side*.64;
    const contact=1-((x-foot)/3)**2-((abs(y)-3.58)/1.85)**2;
    const shadow=saturate(max(contact,1.09-(x/15)**2-((y+.8)/7)**2)+.24*fleck(x,y,z));
    return [mix(0xb29d7b,0x30251b,shadow),mix(0xe7aa59,0x392019,shadow)];
  }
  if(material==="gold")return [mix(0x6f4624,0xffdb81,diffuse),0xffbc58];
  if(material==="stone")return [mix(0x494237,0xe7d5ac,diffuse),mix(0x34241e,0xe1a455,lit)];
  if(material==="eye")return [0x211911,0x1e1510];

  // Patina gathers under the belly, around the feet and in hollows.
  // Exposed ridges are rubbed back to warm bronze. Use model space
  // for the mottling so it stays in place when the city turns.
  const mottle=.53*fleck(x*1.7,y*1.7,z*1.7)+.37*fleck(x*.71,y*.71,z*.71);
  const patina=saturate(.66+.8*fleck(x*.22,y*.22,z*.22)-.34*nz+mottle);
  const flash=saturate(-.32*nx+.73*ny+.60*nz)**25;
  const edge=(1-saturate(.894*(ny+.5*nz)))**3;
  const day=saturate(.04+.86*diffuse+.22*edge+mottle*.4);
  const night=saturate(.07+.76*lit+.42*diffuse+.22*edge+mottle*.37);
  const verdigris=material==="hoof"?.31:material==="nose"?patina*.28:patina;
  const dayBase=mix(mix(0x34251f,0xc08a54,day),mix(0x0c2c29,0x62ac94,day),verdigris);
  const nightBase=mix(mix(0x291d20,0xffab51,night),mix(0x09242a,0x63b292,night),verdigris);
  const recess=material==="hoof"?.48:.32*saturate(-nz*2)*saturate((14-z)*.2);
  return [mix(mix(dayBase,0xffedb3,.66*flash),0x1b1917,recess),
    mix(mix(nightBase,0xffdc84,.59*flash+.37*lit**9),0x1c160e,recess*.7)];
}

// A ray through a projected sample can intersect a higher terrace in
// front of a lower pig. Clip against the same disks used for the pools.
function hidden(beds,x,y,depth){
  let bottom=2.8;
  for(const [top,circles] of beds){
    if(2*(y+top)>depth+.03)for(const [u,v,r] of circles){
      if(abs(x-u)>=r)continue;
      const half=sqrt(r*r-(x-u)**2);
      const front=min(v+half,2*(y+top));
      if(front>depth+.03&&front>=max(v-half,2*(y+bottom)))return true;
    }
    bottom=top;
  }
  return false;
}

// Scan convert the small castings once per orientation and resolution.
// Only the visible samples and their two lighting endpoints are retained.
const casts=new Map();
function build(p,beds){
  const {ox,oy,s,w,turn,project}=p;
  const depths=new Float32Array(p.pixels.length).fill(-Infinity);
  const visible=new Map();
  const lights=[];
  for(const [level,{x,y,yaw,scale,lift,tilt}] of Object.entries(FOUNTAIN_PIGS)){
    const [cx,cy]=project((y+x)/64,(y-x)/64);
    const h=beds[level][0], angle=yaw*PI/180+turn*PI/2;
    const a=cos(angle),b=sin(angle);
    lights.push([cx,cy-h,18*scale]);
    const faces=pigMesh(tilt);
    plinth(faces,lift/scale);
    const projected=new Map();
    function screen(vertex) {
      if(projected.has(vertex))return projected.get(vertex);
      const [u,v,z,nx=0,ny=0,nz=0]=vertex;
      const X=cx+scale*(a*u-b*v),D=2*cy+scale*(b*u+a*v);
      const Y=D*.5-h-lift-scale*z;
      const q=[(X+ox)*s,(Y+oy)*s,D,u,v,z,a*nx-b*ny,b*nx+a*ny,nz];
      projected.set(vertex,q);
      return q;
    }
    for(const [A,B,C,material,flat] of faces){
      const l=screen(A),m=screen(B),n=screen(C);
      const dx=m[0]-l[0],dy=m[1]-l[1],ex=n[0]-l[0],ey=n[1]-l[1];
      const det=dx*ey-dy*ex;
      if(abs(det)<1e-7)continue;
      let nx,ny,nz;
      if(flat){
        const u=B[0]-A[0],v=B[1]-A[1],z=B[2]-A[2];
        const r=C[0]-A[0],t=C[1]-A[1],f=C[2]-A[2];
        const i=v*f-z*t,j=z*r-u*f;
        nx=a*i-b*j;ny=b*i+a*j;nz=u*t-v*r;
      }
      const left=ceil(min(l[0],m[0],n[0])-.5),right=floor(max(l[0],m[0],n[0])-.5);
      const start=ceil(min(l[1],m[1],n[1])-.5),end=floor(max(l[1],m[1],n[1])-.5);
      for(let j=start;j<=end;j++)for(let i=left;i<=right;i++){
        const u=i+.5-l[0],v=j+.5-l[1];
        const g=(u*ey-v*ex)/det,k=(v*dx-u*dy)/det,r=1-g-k;
        if(min(g,k,r)<-1e-7)continue;
        const at=d=>r*l[d]+g*m[d]+k*n[d];
        const idx=j*w+i,depth=at(2);
        if(depth<=depths[idx])continue;
        if(depths[idx]===-Infinity&&hidden(beds,(i+.5)/s-ox,(j+.5)/s-oy,depth))continue;
        depths[idx]=depth;
        if(!flat){nx=at(6);ny=at(7);nz=at(8);}
        visible.set(idx,shade(material,at(3),at(4),at(5),nx,ny,nz));
      }
    }
  }
  // Keep a compact table across dusk frames and a one-bit coverage
  // mask for the moving highlights. Drop the depth buffer and mesh.
  const samples=new Uint32Array(visible.size*3), mask=new Uint8Array(ceil(depths.length/8));
  let offset=0;
  for(const [idx,[day,night]] of visible){
    mask[idx>>3]|=1<<(idx&7);
    samples[offset++]=idx;samples[offset++]=day;samples[offset++]=night;
  }
  return {samples,mask,lights};
}

export function drawFountainPigs(p,beds) {
  const key=p.turn+":"+p.s;
  if(!casts.has(key))casts.set(key,build(p,beds));
  const {samples,mask,lights}=casts.get(key);
  for(const [x,y,r] of lights)p.light(x,y,r,.68,0xffb752,.54);
  for(let i=0;i<samples.length;i+=3)p.pixels[samples[i]]=p.tone(samples[i+1],samples[i+2]);
  return (x,y)=>{
    const idx=floor((x+p.ox)*p.s)+floor((y+p.oy)*p.s)*p.w;
    return !!(mask[idx>>3]&(1<<(idx&7)));
  };
}
