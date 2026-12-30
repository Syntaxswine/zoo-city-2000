// The oldest masonry has dressed stone on the piers and deep bronze
// rebates around the windows. All the tracery is laid out in bay-local
// world units, down to the lead cames surrounding each piece of glass.
import { box,flatSkin } from "./solid.js";
import { hash } from "./terrain.js";

const {abs,atan2,cos,floor,hypot,max,min,PI,sin}=Math;
export const preserve=(face,u,v,x,y,key)=>key;
const trim=(top,side,end)=>({...flatSkin(top,side,end),detail:preserve});
export const plaster=trim("(","V","V"), chalk=trim("v","(","V"), shade=trim("*","U","&");
export const bronze=trim("]","[","}"), copper=trim("|","l","k"), iron=trim(";","_","<");
export const bulb=trim("v","-","-"), soil=trim("b","q","a");
export const roof=trim("E","D","C");

const cracks=(u,k,key)=>{
  const i=floor(u/2.7);
  if(k<14*hash(i,3,35) && hash(i,6,32)>.87 && (u+.09*k)%1.29<.22)return "*";
  if(hash(floor(u*3),floor(k*3),9)<.031) return "&";
  return key;
};
const paving=(x,y)=>{
  const i=floor(y/3), a=x+(i&1)*2.74,r=hash(floor(a/5.48),i,56);
  if(a%5.48<.119||y%3<.115)return r>.56?"U":"*";
  if(r<.04)return "*";
  return r<.16?"V":"(";
};
export const stone={top:paving,side:(u,k)=>cracks(u,k,"("),end:(u,k)=>cracks(u,k,"V"),
  uplit:true,detail:preserve};
function keyband(u,k) {
  const x=abs(u%5-2.5),y=abs(k-2.01);
  if(y>1.71) return "v";
  if(y>1.45) return "U";
  if(x+y<1.37)return x+y<.89?"V":"U";
  return x+y<1.72?"(":(x>1.88 && y<.24 ? "U":"*");
}
export const carving={top:()=>"(",side:keyband,end:keyband,detail:preserve};
const reed=(u,k)=>{
  if(k<.58)return "U";
  const p=u%1.13;
  if(p<.19)return "U";
  return p<.47?"(":"V";
};
export const flute={top:()=>"(",side:reed,end:reed,uplit:true,detail:preserve};

// Deeply rebated bronze doors at the west stair. Narrow lights and a
// gilded sunburst occupy the same arch between the carved flank panels.
export function westDoors(u,k) {
  const x=abs(u-32), y=(19-k)*.61, r=hypot(x,max(0,y));
  if(x>15){
    const ox=x-23,oy=(k-16)*.61;
    const mark=beast(ox/6.31,oy/6.31+(x>28?.04:0),u>32?0:2);
    if(mark)return mark;
    if(abs(ox)>6.46)return reed(u,k);
    if(k>29 && abs(ox)<4.77)return floor(ox*1.1)%2?"T":"-";
    return cracks(u,k,"V");
  }
  if(r>12.47)return cracks(u,k,"(");
  if(r>11.84)return "U";
  if(r>10.43)return k%4.76<.17?"U":"(";
  if(r>10.08)return "T";
  if(y>0){
    if(abs(sin(10*atan2(y,x)))*r<.81 || r<2.43 || abs(r-6.91)<.34)return "]";
    return sin(5*atan2(y,x))>0?"-":"l";
  }
  if(k<20.04 || k>39.78 || x%5.06<.45)return "[";
  if(k<25.71)return x%1.68<.23?"j":"-";
  if(x%5.06<.93 && k>30 && k<34)return "]";
  return x%5.06<1.11 || x%5.06>4.28 || k<27.1 || k>38.6?"j":"k";
}

// Recessed bronze fins and a tiered chevron in the great buttresses.
export function buttress(width,depth,height) {
  const face=w=>(u,k)=>{
    const x=abs(u-w/2),y=k+1.46*x,row=y%6.1;
    if(x>w*.39)return reed(u,k);
    if(y>4 && y<21 && row<1.69)return row<.54?"U":"(";
    if(k>21 && k<height-4 && x<w*.198) {
      if(x>w*.128)return x>w*.16?"(":"U";
      if(x<.24 || k%9<.52)return "[";
      if(k<23.6 || k>height-6.3)return "T";
      return k%9>6.82?"-":"k";
    }
    return cracks(u,k,"V");
  };
  return {top:paving,side:face(width),end:face(depth),uplit:true,detail:preserve};
}

function rose(x,y,r) {
  const d=hypot(x,y)/r;
  if(d>1)return;
  if(d>.93)return "*";
  if(d>.89 || d<.18)return d<.132 ? "-":"]";
  if(d>.83 || abs(d-.35)<.04 || abs(d-.76)<.037)return "_";
  const a=atan2(y,x), ray=sin(a*6);
  if(d<.32)return abs(ray)<.29?"{":"|";
  if(abs(ray)<.15)return "_";
  if(d>.8)return (floor(a*12/PI)&1) ? "-":"~";
  const petal=(d-.55)**2*23+(1-ray*ray)*1.17;
  if(petal<.73)return petal<.26?"-":abs(cos(a*3))>.6?"#":"l";
  return petal<1?"j":(d<.45?"D":"6");
}

function beast(x,y,kind) {
  // Three reliefs, the watchful owl, a long-eared hare and a lion mask.
  const d=hypot(x,y);
  if(d>1)return null;
  if(d>.92)return "v";
  if(d>.84)return "[";
  if(d>.77)return "k";
  const u=abs(x);
  if(kind===0){
    const eye=hypot(u-.26,y-.13);
    if(eye<.095)return "<";
    if(eye<.22)return "V";
    if(eye<.286)return "[";
    if(u<.105+y*.25&&y<.07)return "]";
    if(y<.39 && y>-.58 && u<.42+.4*y) return ((y+.69)*9)%1<.26?"U":"V";
  }else if(kind===1){
    if(hypot(u-.24,y+.19)<.08)return "T";
    if(hypot(x*1.17,y+.25)<.43 || abs(u-.17-.22*y)<.129 && y>0 && y<.67)
      return y<-.37?"V":"(";
  }else{
    if(abs(y-.13-.17*u)<.054&&u<.33&&u>.087)return "{";
    if(y<-.04&&y>-.23&&u<.174)return "T";
    if(hypot(u-.111,y+.29)<.173)return "(";
    if(d<.41)return "V";
    if(d<.63+.084*sin(11*atan2(y,x)))return "U";
  }
  return "j";
}

// Pointed lights, recessed by a double reveal. The innermost foils
// enclose a coloured wheel or a gilt carving of one of the city's animals.
export function gallery(w,d,H,span=12,animals=false) {
  const elevation=width=>{
    const n=max(1,Math.round(width/span)),pitch=width/n,r=pitch*.366;
    const start=min(H*.15,4.1),top=start+r*2.06;
    return (u,k)=>{
      const i=floor(u/pitch),f=u-i*pitch-pitch/2,x=abs(f);
      if(k<.42 || k>H-.61)return "U";
      if(k>H-1.14 || k<.84)return "(";
      if(k<start-1.07 || k>H-2.3)return cracks(u,k,"V");
      const edge=k>=top ? x-r:hypot(x+r*.45,(top-k)*.67)-r*1.45;
      if(edge>1.01)return cracks(u,k,"V");
      if(edge>.67)return "(";
      if(edge>.39)return "U";
      if(edge>-.18)return "v";
      if(edge>-.61)return "T";
      if(edge>-.95)return "[";
      const cy=top-1.58;
      if(animals){
        const y=(cy-k)/(1.71*r);
        const creature=beast(f/(r*.8),y,i%3);
        if(creature)return creature;
        if(k<cy+1.48*r)return "j";
      }else{
        const pane=rose(f,(cy-k)*.56,r*.79);
        if(pane)return pane;
      }
      if(k<cy)return "j";
      const divider=abs(f+r*.39)<.17 || abs(f-r*.39)<.17;
      if(divider||k%6<.26)return "T";
      if(k%4<.17)return "l";
      if(animals)return x<r*.27?"-":(i&1)?"k":"l";
      if(abs(cos(f*1.86+k*.65))<.23)return "[";
      return (i+floor(x*1.38))%5<2?"-":x>r*.61?"~":"k";
    };
  };
  return {top:paving,side:elevation(w),end:elevation(d),detail:preserve,uplit:true};
}

// The zodiac rose sits in a real recess several units behind the
// voussoirs. The surrounding wall is stepped out in independently
// carved courses so a change of view also changes the reveal.
export function portal(back=false) {
  const face=(u,k)=>{
    const f=u-25, x=abs(f),y=(k-35)*.564;
    const radius=y<0?hypot(f,y):x;
    if(radius>21.6){
      if(k>5 && k<49 && (u<3 || u>47))return reed(u,k);
      return cracks(u,k,"(");
    }
    if(radius>20.74)return "*";
    if(radius>20.05)return "v";
    if(radius>16.23){
      const a=y<0? atan2(y,f)*16/PI :k*.211;
      return abs(a-Math.round(a))<.052 ? "U":radius<17?"*":"V";
    }
    if(radius>15.81)return "T";
    if(radius>15.17)return "v";
    if(!back)return null;
    const key=rose(f,(k-34)*.578,13.3);
    if(key)return key;
    if(k<56)return y<0?"j":"k";
    return (abs(f)%3.11<.35 || k%8<.43) ? "T":abs(f)%6.22<2.73?"-":"j";
  };
  return {top:paving,end:face,left:face,side:reed,detail:preserve,uplit:true};
}

export function pinnacle(boxes,x,y,z,r,height,terracotta=false) {
  const edge=height/(height+2*r);
  const trace=(h,Y)=>{
    const u=h-x+y, v=Y-x-y+z, k=(2*r-v-abs(u))*edge;
    if(k<0 || k>height)return null;
    const a=(v+k+u)*.5,b=(v+k-u)*.5;
    const e=r*(1-k/height),f=u>0?b:a;
    if(abs(f)>e+1e-5)return null;
    const p=f/(e+.001), rib=abs(p*4-Math.round(p*4));
    let key;
    if(abs(u)<.23 || abs(p)>.941)key="]";
    else if(k%2.6<.21)key=terracotta?"C":"j";
    else if(rib<.042)key=terracotta?"E":"|";
    else key=terracotta ? (u>0?"C":"E"):(u>0?"k":"l");
    return {depth:Y+3*(z+k),key,face:u>0?3:2};
  };
  boxes.push(box(x-r,x+r,y-r,y+r,z,z+height,{trace}));
}
