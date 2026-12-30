// Fan palms, acacias and flowering shrubs. Individual branches and leaf
// sprays are grown once at each detail level. Their world-space roots
// keep a fixed depth among the tiers of stone as the viewer turns.
import { box } from "./solid.js";
import { hash } from "./terrain.js";

const gardens=new Map();
const {abs,cos,floor,min,max,sin,PI}=Math;
function plant(kind,variant,s) {
  const key=kind+":"+variant+":"+s;
  if(gardens.has(key)) return gardens.get(key);
  const w=48*s,h=60*s,pixels=Array(h*w);
  const rand=(x,y)=>hash(x,y,variant*43+9);
  const pin=(x,y,r,c)=>{
    const left=max(0,floor((24+x-r)*s)),right=min(w-1,floor((24+x+r)*s));
    const low=max(0,floor((y-r)*s)),high=min(h-1,floor((y+r)*s));
    for(let j=low;j<=high;j++)for(let i=left;i<=right;i++){
      if(((i+.5)/s-24-x)**2+((j+.5)/s-y)**2<=r*r+.15/(s*s))pixels[i+j*w]=c;
    }
  };
  const stroke=(x,y,u,v,r,k,t=0)=>{
    const n=Math.ceil(s*Math.hypot(u-x,v-y)*1.26)+1;
    for(let i=0;i<=n;i++){
      const q=i/n;
      pin(x+(u-x)*q,y+(v-y)*q,r+(t-r)*q,k);
    }
  };
  const tuft=(x,y,rx,ry,bias,bloom)=>{
    for(let j=max(0,floor((y-ry)*s));j<min(h,(y+ry)*s);j++)
      for(let i=max(0,floor((x+24-rx)*s));i<min(w,(x+24+rx)*s);i++){
        const u=((i+.5)/s-24-x)/rx,v=((j+.5)/s-y)/ry;
        const m=rand(floor(i/s),floor(j/s)),l=rand(i,j);
        if(u*u+v*v>.63+m*.42+l*.11)continue;
        const light=2.53+v*1.62-u*.91-l*.87-m*.96+bias;
        const ink=variant%2 ? "abcdef" : "abcdi";
        pixels[i+j*w]=bloom && m>.88 && v>.03 ? (l<.33 ? "D" : l<.7 ? "8":"]")
          :ink[min(4,max(0,floor(light)))];
      }
  };
  const lean=(rand(5,4)-.5)*8;
  if(kind==="palm") {
    for(let y=0;y<37;y+=.3){
      const x=lean*sin(y/37*PI*.7),r=1.24+max(0,(4-y)*.37)-y*.012;
      pin(x,y,r,"q");
      pin(x-.28,y,r*.65,y%1.48<.56?"M":"s");
      pin(x-.72,y,r*.19,y%1.48<.56?"N":"u");
    }
    const x=lean*sin(PI*.7);
    for(let i=0;i<17;i++){
      const a=i*2.395+variant*.54,dx=cos(a)*(18.9+rand(i,9)*3.64);
      const dy=sin(a)*8.7-6+rand(i,2)*5.2+(i%4===0?9:0);
      const slope=10+rand(i,3)*6.6;
      const light=dx<0 || dy>1;
      let start=x,end=36;
      for(let f=1;f<=22;f++) {
        const t=f/22, u=x+dx*t,v=36+dy*t+slope*t*(1-t)*3;
        const size=sin(t*PI)*(.92+rand(i,f)*.38);
        const k=light ? "c":"b";
        stroke(start,end,u,v,size*.69+.12,k,size*.49);
        if(f>2) {
          const r=min(1,size), drift=dx*.143;
          const frond=4.2*size*(.75+rand(i,f)*.5);
          stroke(u,v,u+drift-r*1.8,v-frond,r*.48,k);
          stroke(u,v,u+drift+r*1.8,v-frond*.83,r*.47,light ? "d":"c");
          stroke(u,v,u+drift,v-frond*.48,r*.29,light && f%3===0 ? "e":"d");
        }
        stroke(start,end,u,v,.17,light?"e":"d",.14);
        start=u; end=v;
      }
    }
    for(const [dx,dy] of [[-1,-.4],[.4,1.38],[1.1,0],[0,-1.76]])
      pin(x+dx,34+dy,.71,"N");
  } else if(kind==="acacia") {
    stroke(0,0,lean,24,2.6,"q",1.34);
    stroke(-1,0,lean-1,21,.78,"N",.39);
    for(let i=0;i<7;i++){
      const x=rand(i,24)*32-16;
      stroke(lean*.63,17,x,32+i,1.17,"r",.32);
    }
    for(let i=0;i<17;i++){
      const a=i*2.395, r=17-i*.69,x=cos(a)*r;
      tuft(x,35+sin(a)*r+rand(i,12)*6,6.3+rand(i,14)*3,6.2+rand(i,15)*4,
        -x*.056+sin(a)*r*.055+rand(i,57)*.7,false);
    }
  } else {
    for (let i=0;i<16;i++){
      const dx=-18+rand(i,56)*36;
      const y=9+rand(i,23)*8-abs(dx)*.29;
      tuft(dx,y,5.3+rand(i,18)*4.4,y,rand(i,56)*.94,kind==="flowers");
    }
    for(let i=0;i<12;i++){
      const x=rand(i,23)*32-16;
      stroke(x,7,x+rand(i,64)*8-4,9+rand(i,75)*16,.94,i%2?"d":"e");
    }
  }
  const plant={w,h,pixels};
  gardens.set(key,plant);
  return plant;
}

export function grove(boxes) {
  return (a,b,z,size=1,kind="palm")=>{
    const variant=(floor(3*a+b)+floor(z))&3;
    const r=min(6.01*size,a,b,208-a,208-b);
    const magnify=r/6.01;
    const traceAt=s=>{
      const {w,h,pixels}=plant(kind,variant,s),q=s/magnify;
      return (u,Y)=>{
        const above=a+b-z-Y;
        const x=floor((u-a+b)*2*q+w*.5),y=floor(above*q);
        if(x<0||x>=w||y<0||y>=h)return null;
        const key=pixels[x+y*w];
        return key ? {key,depth:a+b+2*(z+above),face:1,light:.54}:null;
      };
    };
    const height=(kind==="acacia"?60:kind==="palm"?56:35)*magnify;
    boxes.push(box(a-r,a+r,b-r,b+r,z,z+height,{trace:traceAt(1),traceAt}));
  };
}
