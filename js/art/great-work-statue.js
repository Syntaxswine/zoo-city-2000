// Hand-hewn keystone boar. Positions are measured from the top of the
// plinth. Broad cut planes hold together at map scale, while the fitted
// ears, eyes, tusks and split hooves resolve at street level.
import { box } from "./solid.js";

const {sin,cos,PI,floor,min,max,hypot}=Math;
const ring=(n,fn)=>Array.from({length:n},(_,i)=>fn(2*PI*i/n));
function sculpture() {
  const triangles=[];
  const join=(rings,ink)=>{
    const n=rings[0].length;
    for(let j=1;j<rings.length;j++) for(let i=0;i<n;i++){
      const k=(i+1)%n,a=rings[j-1],b=rings[j];
      triangles.push([a[i],b[i],b[k],ink],[a[i],a[k],b[k],ink]);
    }
    for(const r of [rings[0],rings[rings.length-1]]) for(let i=2;i<n;i++)
      triangles.push([r[0],r[i-1],r[i],ink]);
  };
  const along=(profiles,n=12,ink)=>join(profiles.map(([y,x,z,w,h])=>
    ring(n,t=>[x+w*sin(t),y,z+h*cos(t)])),ink);
  const upright=(profiles,n=8,ink)=>join(profiles.map(([z,x,y,w,d])=>
    ring(n,t=>[x+w*sin(t),y+d*cos(t),z])),ink);
  // Round a narrow vein of the stone through a three-dimensional curve.
  const rod=(path,ink)=>{
    join(path.map(([x,y,z,r],j)=>{
      const p=path[max(0,j-1)],q=path[min(path.length-1,j+1)];
      const dx=q[0]-p[0],dy=q[1]-p[1],dz=(q[2]-p[2])*.5;
      const a=Math.atan2(dy,dx),s=sin(a),c=cos(a),n=hypot(dx,dy,dz);
      return ring(7,t=>[x+r*(s*cos(t)+c*sin(t)*dz/n),
        y+r*(-c*cos(t)+s*sin(t)*dz/n),z-2*r*sin(t)*hypot(dx,dy)/n]);
    }),ink);
  };

  // Haunch, belly, high shoulder and brow in one continuous marble block.
  along([[-27,0,34,2.2,7],[-25.2,0,35,6.2,12.6],[-21,0,35,10.6,16.3],
      [-16,0,35,11.7,17.3],[-6,0,35,12.1,19.5],[4,0,38,13.2,22.6],
      [10,.4,40,12.7,22.4],[15,.4,40,11.1,18.6],[19,1,39,9.9,16.5],
      [23,1.9,37,8.71,14.9],[26,2.6,36,7.2,11.7],[30,3.2,35,5.5,8.2],
      [34.2,4,36.1,5.4,7.1]]);
  along([[33.6,4,36.2,5.25,7.2],[34.8,4,36.2,5.6,7.5],
    [35.6,4,36.1,5.2,6.9]],12,"V");
  // A raised crest throws a broken shadow across the broad shoulder.
  for(let i=0;i<5;i++) {
    const y=-2+i*3.45,z=56+sin(i*.55)*5.6;
    upright([[z-4,0,y+1,4.68,4.2],[z+1.8,0,y,2.76,3.3],
      [z+4.4,0,y-2.86,.48,1.08]],7);
  }
  for(const side of [-1,1]){
    const crest=side*6;
    // Both cheeks carry a hooked ivory tusk. The socket projects past
    // the cheek plane so the pupil remains legible in profile.
    along([[35.55,4+2.2*side,36.5,1.16,2.25],[35.72,4+2.2*side,36.4,1.09,2.13]],7,"T");
    along([[19,side*8.5,43.1,2.1,4],[22,1.76+side*8.5,42.6,1.66,3.18],
      [24.6,2.2+side*7.5,40.3,.97,2.5]],8,"V");
    upright([[39.3,1.6+side*9.2,22.12,.41,.63],[41.26,1.6+side*9.65,22.1,.91,1.43],
      [43.27,1.6+side*9.4,21.88,.63,.77]],7,"+");
    rod([[side*5.1+2.9,26,29,2.31],[side*7.3+3,28.63,29,2.07],
      [side*9.47+3,30.2,32,1.71],[side*10.2+3,30.5,38,1.3],
      [side*10.19+3,29.9,43,.88],[side*9.01+3,27.46,48.5,.02]],"v");
    // Broad pointed ears fold back away from the face.
    upright([[45,crest,16.4,2.2,3.2],[53.4,crest*1.37,16.5,4.1,3.94],
      [58,crest*1.67,15.9,3.4,2.79],[65.5,crest*2.13,14.6,.25,.37]],7);
    triangles.push([[crest*1.1,18.5,53],[crest*2.02,17.6,55.4],
      [crest*2.04,15.43,64.4],"U"]);
    for (const fore of [false,true]) {
      const c=side*7.8,y=(fore?11:-17)+(fore?1:-1)*side*1.36;
      const heel=fore?y+.2:y-2.82;
      upright([[2.6,c,heel,2.1,2.42],[6.3,c,heel-.4,2.17,2.1],
        [11,c,heel+.45,2.12,2.09],[15.8,c,heel+.36,2.77,2.85],
        [22.4,c,y+1.1,3.96,fore?4.9:5.8],[31.5,c,y,5.18,fore?6.3:7.4],
        [39.8,c,y-1.25,fore?6.8:5.24,7.1],[fore?55.6:48.6,c*.78,y-1.8,3.57,3.7]]);
      for(const toe of [-1,1])upright([[0,c+toe*1.22,heel+.74,1.14,2.99],
        [1.27,c+toe*1.2,heel+.8,1.15,2.83],[4.8,c+toe*.86,heel+.08,.89,1.7]],7,"V");
    }
  }
  // The carved curl is an open loop even at the smallest raster.
  rod([[1,-24,42,1.34],[2,-27.8,45.3,1.14],[3,-30.75,51.7,.87],
    [3.5,-30.4,57.6,.82],[3,-28.5,60.4,.86],[2.5,-26.2,59.2,.98],
    [2,-25.8,55.4,.81],[2.1,-27,53.3,.41]]);
  return triangles;
}

// Project a small triangle mesh into short lists of candidate facets.
// Each ray visits only its own local bucket. Reproject the vertices when
// the lot turns, keeping the sun in the same part of the sky.
function facets(triangles,t) {
  const tiles=new Map();
  const project=([a,b,z])=>{
    for(let i=0;i<t;i++) [a,b]=[-b,a];
    return [a-b,a+b-z,a+b+2*z,a,b,z/2];
  };
  for (const [p,q,r,ink] of triangles){
    const a=project(p),b=project(q),c=project(r);
    const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1];
    const det=ux*vy-uy*vx;
    if(Math.abs(det)<1e-6) continue;
    const [x,y,z]=[b[3]-a[3],b[4]-a[4],b[5]-a[5]];
    const [u,v,w]=[c[3]-a[3],c[4]-a[4],c[5]-a[5]];
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
    const sun=(-.5*nx+.53*ny+.75*nz)*Math.sign(nx+ny+nz)/hypot(nx,ny,nz);
    const leg=a[5]+b[5]+c[5]<31;
    const light=min(1,max(.01,(ink==="v"?.56:leg?.15:.215)+sun*.277));
    const key=ink || (sun<-.68 ? "U":sun<-.14||leg?"V":"(");
    const f={x:a[0],y:a[1],d:a[2],xx:vy/det,xy:-vx/det,yx:-uy/det,yy:ux/det,
      du:b[2]-a[2],dv:c[2]-a[2],light,key};
    for(let j=floor(min(a[1],b[1],c[1])/6);j<=floor(max(a[1],b[1],c[1])/6);j++)
      for(let i=floor(min(a[0],b[0],c[0])/4);i<=floor(max(a[0],b[0],c[0])/4);i++){
        const id=j*64+i;
        if(!tiles.has(id)) tiles.set(id,[]);
        tiles.get(id).push(f);
      }
  }
  return tiles;
}

export function stoneBoar(a,b,z) {
  const sculptureData=sculpture(), views=[];
  // Compress the longitudinal axis without rescaling the feet or snout
  // a second time where adjacent triangles share a vertex.
  const vertices=new Set();
  for(const [a,b,c] of sculptureData)for(const p of [a,b,c])vertices.add(p);
  for(const p of vertices)p[1]*=.88;
  const trace=(h,Y,i,j,t=0)=>{
    const tiles=views[t] ||= facets(sculptureData,t);
    const x=h-a+b,y=Y-a-b+z;
    const list=tiles.get(floor(y/6)*64+floor(x/4));
    if(!list) return null;
    let best=-Infinity, face;
    for(const f of list) {
      const u=x-f.x, v=y-f.y, s=u*f.xx+v*f.xy;
      if(s<-.00001 || s>1.00001) continue;
      const r=u*f.yx+v*f.yy;
      if (r<-.00001 || r+s>1.00001) continue;
      const depth=f.d+s*f.du+r*f.dv;
      if(depth>best) {best=depth;face=f;}
    }
    return face ? {depth:best+a+b+2*z,key:face.key,light:face.light,face:1}:null;
  };
  // A square housing keeps the ray in the local view on quarter turns.
  return box(a-32,a+32,b-32,b+32,z,z+67,{trace});
}
