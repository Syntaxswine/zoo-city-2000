// Hand-placed leaf masses and forks. Every raster uses the same crown,
// with successively smaller sprays of leaves, bark and twigs at close range.
import { defineSprite } from "./format.js";

const OAK = [
  [-3,19,7.5,5.5], [4,19,7.1,5.5], [0,24,6.8,5.2], [-6,22,5.3,5.1],
  [6,22,5,4.5], [3,26,5.2,4.3], [-2.3,27.2,5.4,4.7], [-1,20.8,5.6,5],
  [-8,18,4.6,4.1], [7.5,18,4.8,4], [2.2,16.7,5.9,4.4], [-4.5,17.3,4.7,4.1],
];
const ELM = [
  [-4,16,5,5],[5,17,5,5],[0,20,7.4,7.2],[4,24.8,4.6,5.8],[-3,25.2,5.5,5.8],
  [0,29,5,4.8],[-5.2,21.7,5,4.7],[4.1,20.7,5.2,5],[0,17,5.4,4.8],
];
const WILLOW = [
  [-4.8,20,6.7,6.4],[5,21,6.2,7.2],[0,23.8,6.8,5.8],[-5.9,23,5.8,5.2],
  [6.5,22,5.5,5],[1.7,21.1,5.6,5.3],[-1.5,24.5,5.9,5],
];
const BARK = "qrst", CROWNS = ["abcde", "abccd", "ajkle", "abchi"];
const details = new WeakMap();
const clamp = v => Math.max(0,Math.min(4,Math.floor(v)));
function draw(kind, variant, name, hash, scale) {
  const fir = kind==="tall", willow = kind==="willow";
  const base = variant===0;
  const sx = (base ? 0.75 : [1,0.95,1.12,0.91][variant]) * (fir ? 0.84 : 1);
  const sy = base ? 0.89 : [1,1,1.08,0.95][variant];
  const sw=34*scale, sh=42*scale, ax=17*scale, ay=39*scale;
  const grid = Array.from({length:sh},()=>Array(sw).fill("."));
  const seed = 131 + variant*67 + (willow ? 37 : fir ? 22 : 0);
  const rand = (x,y,i=0)=>hash(x,y,i+seed);
  const set = (x,h,key) => {
    const px = Math.floor(ax+x*sx*scale), py = Math.floor(ay-h*sy*scale);
    if (px>=0 && px<sw && py>=0 && py<sh) grid[py][px]=key;
  };
  const patch = (cx,cy,rx,ry,fn) => {
    const dx=sx*scale,dy=sy*scale;
    for(let j=Math.max(0,Math.floor(ay-(cy+ry)*dy));j<=Math.min(sh-1,Math.ceil(ay-(cy-ry)*dy));j++){
      for(let i=Math.max(0,Math.floor(ax+(cx-rx)*dx));i<=Math.min(sw-1,Math.ceil(ax+(cx+rx)*dx));i++){
        const x=(i+.5-ax)/dx, y=(ay-j-.5)/dy;
        const key=fn((x-cx)/rx,(y-cy)/ry,x,y,i,j);
        if (key) grid[j][i]=key;
      }
    }
  };
  // Roots and a few clumps at the foot, then a tapering trunk and boughs.
  patch(0,0,6,1.7,(x,y,u,v,i,j)=>x*x+y*y<0.63+0.33*rand(i,j) ? (y<0?"q":"b") : null);
  const branch = (x0,y0,x1,y1,r0,r1)=>{
    const len=Math.ceil(Math.hypot(x1-x0,y1-y0)*scale*2);
    for(let i=0;i<=len;i++){
      const t=i/len, r=r0+(r1-r0)*t;
      const x=x0+(x1-x0)*t, y=y0+(y1-y0)*t;
      for(let j=-Math.ceil(r*sx*scale);j<=Math.ceil(r*sx*scale);j++){
        const u=j/(scale*sx), light=(1-u/r)*1.6;
        if(Math.abs(u)<=r) set(x+u,y,BARK[Math.min(3,Math.max(0,Math.floor(light+rand(j,i>>3)*0.64)))]);
      }
    }
  };
  const bend = variant===2?1.3:variant===3?-1.6:0.42;
  branch(-3,0,0,3,0.45,1.35);branch(3,0,0,3,0.35,1.25);
  branch(0,0,bend,10,1.88,1.15);branch(bend,10,-bend,26,1.22,0.4);
  if(!fir)for(const sign of [-1,1]){
    branch(bend,9+sign,bend+sign*5,15,1.02,0.52);
    branch(bend+sign*5,15,sign*8,21,0.66,0.2);
    branch(bend+sign*5,15,sign*4,19,0.54,0.18);
  }
  const ramp = willow ? "abcde" : fir ? (variant%2 ? "ajkl|" : "abcdd") : CROWNS[variant];
  // Directional shading on a crown and on each of its overlapping sprays.
  // The broad clumps survive at 1×. Fine specks break up their rims at 4×.
  const shade=(x,y,i,j,bias)=>{
    const tuft=rand(Math.floor(x*0.9),Math.floor(y*0.93));
    const speck=rand(i,j,53);
    return ramp[clamp(bias+tuft*1.3+(scale>1?speck*0.92:0.42)-1.04)];
  };
  if(fir) {
    for(let i=0;i<8;i++){
      const cy=12.5+i*2.76, radius=11.3-i*1.16;
      patch(0,cy,radius,6.2,(x,y,u,v,a,b)=>{
        const edge=0.47+rand(a>>1,i)*0.17+0.11*Math.sin(u*3.5);
        if(Math.abs(x)>0.62-y*0.65 || y < -edge + Math.abs(x)*0.18 || y>1) return;
        return shade(u,v,a,b,2.15-1.7*x+1.62*y+0.35*Math.sin(u*2.2));
      });
    }
  } else {
    const masses = willow?WILLOW:variant%2?ELM:OAK;
    for(let i=0;i<masses.length;i++){
      const [x,h,w,d]=masses[i];
      const cx=x+(rand(i,13)-.5)*2, cy=h+(rand(i,5)-.5)*1.6;
      patch(cx,cy,w*1.12,d*1.12,(u,v,a,b,px,py)=>{
        const fringe = rand(Math.round(a*1.45),Math.round(b*1.45),i);
        if(u*u+v*v>0.64+0.27*fringe+0.13*rand(px,py,i)) return;
        const key=shade(a,b,px,py,2.18-u*1.15+v*1.45-a*.045+(cy-21)*.045);
        return variant===3 && v>0.33 && rand(px,py,i+39)>.82 ? "e" : key;
      });
    }
    if(willow)for(let i=-11;i<=11;i++){
      const length=6+rand(i,9)*9, top=21+rand(i,20)*3-Math.abs(i)*0.25;
      for(let h=0;h<length;h+=0.35/scale){
        const x=i+Math.sin(i+h*.55)*.45;
        const c = ramp[clamp(2.7-i*.1-h*.12+rand(i,Math.floor(h)))];
        set(x,top-h,c);
        if (h<length-1.5) {
          if(scale>1)set(x+0.23,top-h,c);
          set(x+0.51,top-h,"b");
        }
      }
    }
  }
  for(let j=0;j<21;j++){
    const x=(rand(j,4)-.5)*9, y=rand(j,7)*2-.7;
    set(x,y,rand(j,16)<0.23?"d":"c");
  }
  const sprite=defineSprite({name,anchor:[ax,ay],tags:["tree"],rows:grid.map(row=>row.join(""))});
  return scale===1 ? sprite : Object.freeze({...sprite,scale});
}

export function treeFamily(kind, hash) {
  return Array.from({length:4},(_,index)=>{
    const name="tree-"+kind+(index?"-"+index:"");
    const tree=draw(kind,index,name,hash,1);
    details.set(tree,scale=>draw(kind,index,name+"@"+scale+"x",hash,scale));
    return tree;
  });
}
const twins=new WeakMap();
export function treeDetail(sprite, scale) {
  const build=details.get(sprite);
  if (!build) return null;
  if (!twins.has(sprite)) twins.set(sprite,new Map());
  const cache=twins.get(sprite);
  if (!cache.has(scale)) cache.set(scale,build(scale));
  return cache.get(scale);
}
