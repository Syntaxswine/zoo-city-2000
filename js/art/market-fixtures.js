// The two municipal meat markets share the guild's ironwork, paving and
// gas fittings. Coordinates are sixteenths of a tile from the rear corner.
import { box, flatSkin, litSkin } from "./solid.js";
import { KIT } from "./buildings.js";
import { hash } from "./terrain.js";
import { turned } from "./foundry-detail.js";
import { crateSkin } from "./freight-yard.js";

const { abs, floor, min, max, hypot } = Math;
const { BRICK, brickGrain, LAMP } = KIT;
export const brick=h=>litSkin(BRICK,{grain:brickGrain,height:h});
export const brass=flatSkin("V","]","[");
export const iron=flatSkin(";","_","<");
export const steel=flatSkin("/",";",":");
export const slate=flatSkin("?",">","<");
export const oak=flatSkin("u","s","r");
export const ivory=flatSkin("v","V","U");
export const stone=flatSkin("V","O","U");
export const enamel=flatSkin("l","k","j");
export const wine=flatSkin("~",")",",");
export const clear=(face,u,v,x,y,key)=>key;

const courts = {
  3:[[26,17,46,41]],
  9:[[8,99,35,131],[39,99,66,131],[78,99,105,131],[109,99,136,131]],
};
const slots={};
for(const side of [3,9]) {
  const points=[];
  // Leave headroom behind the high bars from every angle. The first
  // pair take the centre, then stagger the remaining rows on either side.
  const seats=[[.355,.497],[.655,.516],[.49,.245],[.51,.764],
    [.235,.225],[.76,.743],[.752,.231],[.24,.754]];
  for (const [u,v] of seats) for(const [x,y,a,b] of courts[side]) {
    const across = x % 2 ? 1-u : u;
    points.push(Object.freeze([x+(a-x)*across,y+(b-y)*v]));
  }
  slots[side]=Object.freeze(points);
}
export const marketPenSlots=side=>slots[side];

function forecourt(n) {
  const lane=n/2;
  return {...stone,detail:clear,top(x,y) {
    const edge=min(x,y,n-x,n-y), centre=abs(x-lane);
    const grit=hash(floor(3*x),floor(3*y),16);
    if (edge<1.65) return edge<.3 ? "^" : "R";
    if (n>48 && (abs(y-91.5)<.55 || abs(y-48.5)<.55) && centre>8)
      return x%.68<.24 ? "&":"<";
    if (n>48 && centre<6.58 && y>33) {
      if (centre>6.22) return "U";
      if (centre>5.24) return "k";
      if (abs(y-64)<12 && hypot(centre,y-64)<4.51) return "N";
      return abs((x+y)%4-2)<.14 || abs((x-y+n)%4-2)<.14 ? "Q":grit>.85?"u":"O";
    }
    const row=floor(y/3.2), u=x+row%2*2.31, col=floor(u/4.62);
    if (u%4.62<.17 || y%3.2<.17) return "Q";
    if (y%3.2<.32) return "S";
    const t=hash(col,row,77);
    return grit>.965 ? "N" : t<.12 ? "N":t>.86 ? "O":"R";
  }};
}

const straw={...oak,detail:clear,top(u,v) {
  const s=hash(floor(u*2),floor(v*2),99);
  const r=(u+v*.39)%1.59;
  return s<.13 || (s>.77 && r<.25) ? "s" : s>.94 ? "V" : s<.32 ? "u":"t";
}};

// Each screen is a pierced panel. Unlike repeated square posts the finials
// remain centred over the bars and their spacing survives every rotation.
function grille(length,high,gate) {
  const count=Math.round(length/(high?1.67:1.38)), span=length/count;
  return (u,k)=>{
    const p=abs(u/span-Math.round(u/span))*span;
    const x=abs(u-length/2);
    if (high) {
      if (k<.42 || k>10.44) return "j";
      if (k<.72 || k>10.18) return "]";
      if (k<2.15 && abs(hypot(p,k-.83)-.62)<.16) return ";";
      if (k>7.53 && k<7.95) return ":";
      if (gate && x<2.98) {
        if (x>2.58 || k<1.25 || k>9.89) return "j";
        if (k>3.74 && k<5.62 && x<1.17) return x<.31 && k>4.19 ? "<":"]";
        if (k<1.55 || abs(x-2.41)<.11) return "V";
      }
    } else if (k<.36 || k>2.8 || (p<.47 && k<.83)) return "j";
    if (p<.24) return p<.125 ? "_":":";
    return null;
  };
}

function rail(port,a,b,len,axis,high,gate=false) {
  const {put}=port;
  const run=(z,h,w,m)=>axis ? put(a-w/2,b,w,len,z,h,m):put(a,b-w/2,len,w,z,h,m);
  run(.56,high ? .87:1.29,high ? 1:1.22,brick(1.29));
  run(high ? 1.43:1.85,.39,high ? 1.1:1.34,stone);
  const skin=grille(len,high,gate);
  const faces=axis ? {end:skin,left:skin} : {side:skin,back:skin};
  const height=high?11.1:3.14, z=high ? 1.82:2.24;
  run(z,height,.34,{...faces,detail:clear});
  run(z+height,.53,.82,enamel);
  run(z+height+.53,.16,.67,brass);
}

function fence(port,high,x,y,a,b) {
  const {put,lantern,stage}=port;
  const cap=(i,j,lit)=>{
    if(high){
      put(i-.57,j-.57,1.14,1.14,.7,13.1,iron);
      put(i-.76,j-.76,1.52,1.52,.69,2.3,steel);
      put(i-.82,j-.82,1.64,1.64,12.97,.68,brass);
      put(i-.67,j-.67,1.34,1.34,13.65,.82,enamel);
    } else {
      put(i-.86,j-.86,1.72,1.72,.54,5.86,brick(5.86));
      put(i-1,j-1,2,2,6.4,.56,stone);
      if(lit) lantern(i,j,6.96);
    }
  };
  for(const axis of [false,true]) for(const edge of (axis ? [x,a]:[y,b])) {
    const [u,v]=axis?[y,b]:[x,a];
    const mid=(u+v)/2, gap=port.large ? 6.61 : 4.43;
    const runs=high ? [[u,mid],[mid,v]]:[[u,mid-gap],[mid+gap,v]];
    for(const [lo,hi] of runs) {
      // Break the masonry into short lengths, including where small
      // cast piers reinforce the long outer fence.
      const count=high ? 1 : Math.ceil((hi-lo)/19);
      for(let i=0;i<count;i++) {
        const p=lo+(hi-lo)*i/count, len=(hi-lo)/count;
        rail(port,axis?edge:p,axis?p:edge,len,axis,high,high && !axis && i===0 && lo===u);
        if(i)cap(axis?edge:p,axis?p:edge,false);
      }
    }
    for(const p of (high?[mid]:[mid-gap,mid+gap]))cap(axis?edge:p,axis?p:edge,!axis || stage>=3);
  }
  for(const i of [x,a]) for(const j of [y,b])cap(i,j,!high);
}

export function marketSite(side,stage) {
  const large=side===9, n=side*16;
  const shapes=[], stock=[[],[],[],[]];
  const put=(x,y,w,d,z,h,material)=>{
    const p=box(x,x+w,y,y+d,z,z+h,material);
    shapes.push(p);
    return p;
  };
  const round=(x,y,r,z,h,keys,start=1,end=1,dome=false)=>{
    const p=put(x-r,y-r,r*2,r*2,z,h,{});
    const ink=(top,light)=>keys[min(keys.length-1,floor(light*keys.length))];
    p.faces.trace=turned(p,typeof keys==="string" ? ink:keys,start,end,dome);
    return p;
  };
  const lantern=(x,y,z)=>{
    put(x-.79,y-.79,1.58,1.58,z,.43,brass);
    put(x-.62,y-.62,1.24,1.24,z+.43,2.76,LAMP);
    put(x-.84,y-.84,1.68,1.68,z+3.19,.41,enamel);
    round(x,y,.76,z+3.6,.95,"jkl|",1,.22);
  };
  const post=(x,y,h)=>{
    round(x,y,1.07,.64,1.42,"_:;/");
    round(x,y,.69,2.06,h-2.06,"jkl|",1,.62);
    round(x,y,.72,h-1.15,.38,"}[]V");
    lantern(x,y,h);
  };
  const crates=(x,y,stack=false,z=.62)=>{
    put(x,y,3.41,3.1,z,3,crateSkin(3.41,3.1,3,0));
    put(x,y+3.22,3.41,3.1,z,2.46,crateSkin(3.41,3.1,2.46,1));
    if(stack)put(x+.1,y+.15,3.21,2.81,z+3,2.64,crateSkin(3.21,2.81,2.64,2));
  };
  const port={put,round,lantern,post,crates,large,stage,shapes,stock};
  put(0,0,n,n,0,.6,forecourt(n));
  fence(port,false,1.08,1.08,n-1.08,n-1.08);
  for(const [x,y,a,b] of courts[side]) {
    put(x,y,a-x,b-y,.6,.2,straw);
    fence(port,true,x,y,a,b);
  }
  return port;
}
