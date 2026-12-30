// Common fittings of the municipal utilities. The architectural materials
// are in world units, so at close range the same joints acquire rivets
// and each bay of leaded glass resolves into its individual panes.
import { box,flatSkin } from "./solid.js";
import { turned,vault } from "./foundry-detail.js";
import { hash } from "./terrain.js";

const {abs,cos,floor,hypot,max,min,PI,round,sin}=Math;
export const preserve=(face,u,v,x,y,key)=>key;
export const frac=x=>x-floor(x);
export const tone=(r,l)=>r[round(max(0,min(1,l))*(r.length-1))];
const solid=(a,b,c)=>({...flatSkin(a,b,c),detail:preserve});
export const steel=solid("/",";","_"),iron=solid(";","_", "<"),pewter=solid("(","*","&");
export const stone=solid("(","V","U"),brass=solid("V","]","["),copper=solid("|","l","k");
export const brick=solid("$","#","@"),timber=solid("u","s","r"),lamp=solid("v","-","-");
export const dark="_:;/",patina="jkl|",nickel="%^&*(",gold="{}[]V",red="!@#$";

function ground(n,garden) {
  const top=(x,y)=>{
    const edge=min(x,y,n-x,n-y),grit=hash(floor(x*3),floor(y*3),73);
    if(edge<.57)return grit>.18?"R":"Q";
    if(garden && abs(x-n*.5)>1.86 && abs(y-n*.5)>1.86){
      const spot=hash(floor(x),floor(y),84)*.41+grit*.59;
      return spot<.18?"m":spot<.42?"n":spot<.83?"o":"p";
    }
    if(edge<2.27 || garden)return max(frac(x/2.3),frac(y/2.3))>.94?"Q":"S";
    if(edge<2.67)return "1";
    if(x%6.4<.1||y%6.4<.1)return "2";
    const oil=hash(floor(x/5.7),floor(y/5.7),19);
    return grit<.047?"2":oil>.68?"?":grit>.86?"^":"3";
  };
  return {...steel,top};
}

export function yard(n,garden=false) {
  const boxes=[box(0,n,0,n,0,.5,ground(n,garden))];
  function put(x,y,w,d,z,h,skin) {
    const part=box(x,x+w,y,y+d,z,z+h,skin);
    boxes.push(part);
    return part;
  }
  function drum(x,y,r,z,h,material,start=1,end=1,dome=false){
    const b=put(x-r,y-r,r*2,r*2,z,h,{});
    const fn=typeof material==="string" ? (cap,l)=>tone(material,cap ? .84:l):material;
    b.faces.trace=turned(b,fn,start,end,dome);
    return b;
  }
  function arch(x,y,w,d,z,h,ramp=patina) {
    const p=put(x,y,w,d,z,h,{});
    const finish=(u,v,q,gable,l)=>{
      if(gable){
        if(q<.48)return "[";
        const r=hypot((u/min(w,d)-.5)*2,q/h);
        if(r>.91)return "V";
        if(r>.78 || u%1.93<.19 || q%2.3<.26)return "_";
        return (floor(u/1.93)%3===1) ? "-":"H";
      }
      const seam=frac(v/2.71);
      if(seam<.06)return ":";
      if(seam<.14)return ramp===patina?"|":"*";
      if(q<.31)return "[";
      return tone(ramp,l+.06*sin(u*3+v*.61));
    };
    p.faces={trace:vault(p,1,finish),axial:true};
  }
  function shrub(x,y,r) {
    drum(x,y,r,.51,r*2.14,(cap,l,t,z,k)=>{
      const m=hash(floor(t*r*4),floor(z*3),6);
      if(m<.065&&k<r*.17)return null;
      return tone("abcde",l*.67+m*.37);
    },1,1,true);
  }
  function lantern(x,y,z=.5){
    put(x-.73,y-.73,1.46,1.46,z,1.43,steel);
    put(x-.33,y-.33,.66,.66,z+1.43,7.28,iron);
    put(x-.96,y-.96,1.92,1.92,z+8.71,.53,brass);
    put(x-.72,y-.72,1.44,1.44,z+9.24,2.38,lamp);
    put(x-.91,y-.91,1.82,1.82,z+11.62,.49,copper);
  }
  // A horizontal pipe has a bright top, deep underside and cast joints.
  function pipe(x,y,length,z,across=false,r=.68,ramp=gold){
    const f=(u,k)=>{
      const joint=frac(u/4.36);
      if(joint<.06)return "_";
      if(joint<.14)return tone(nickel,1-k/(r*4.3));
      return tone(ramp,1-k/(r*3.25));
    };
    const skin={side:f,end:f,top:(u,v)=>frac((across?v:u)/4.36)<.14?"*":tone(ramp,.85),detail:preserve};
    if(across)put(x-r,y,r*2,length,z-r*1.55,r*3.1,skin);
    else put(x,y-r,length,r*2,z-r*1.55,r*3.1,skin);
  }
  function fence(x,y,length,across=false,z=.5){
    const rail=(u,k)=>{
      if(k<.42 || k>3.41)return ":";
      if(u%1.66<.19 || abs(k-1)<.12)return "_";
    };
    const f={side:rail,end:rail,detail:preserve};
    put(x,y,across ? .36:length,across?length:.36,z,4,f);
    const n=max(1,round(length/9));
    for(let i=0;i<=n;i++) {
      const u=length*i/n;
      put(x-.31+(across?0:u),y-.31+(across?u:0),.98,.98,z,4.46,steel);
    }
  }
  return {boxes,put,drum,arch,shrub,lantern,pipe,fence};
}

// A sculpted sunburst or the insignia of the water/electricity board.
export function insignia(x,y,kind) {
  const r=hypot(x,y);
  if(r>1)return null;
  if(r>.88)return "V";
  if(r>.79)return "[";
  if(kind==="water" || kind==="oil") {
    const fill=kind==="water"?"|":"<";
    if(y>.13 && y<.7 && abs(x)<(.7-y)*.61 || hypot(x,y+.13)<.38)
      return (x+.18)**2+(y+.16)**2<.018?"v":fill;
    return kind==="water"?"j":"]";
  }
  if(kind==="atom"){
    if(r<.156)return "-";
    for(let i=0;i<3;i++){
      const c=cos(PI*i/3),s=sin(PI*i/3);
      if(abs(hypot((x*c+y*s)/.72,(y*c-x*s)/.29)-1)<.11)return "|";
    }
    return "_";
  }
  if(kind==="sun"){
    if(r<.38 || r<.69 && abs(sin(Math.atan2(y,x)*8))<.34)return "9";
    return "j";
  }
  const u=x-y*.62;
  if((y>=-.06 && y<.66&&u>-.38&&u<.03) ||
     (y<=.06&&y>-.66&&u<.32&&u>-.08) || abs(y)<.12&&abs(x)<.37)return "9";
  return "_";
}

// A setback generator hall with sash windows between projecting piers.
// A letter-free sign marks the public entrance on each long elevation.
export function hall(ctx,x,y,w,d,h,kind,clad=brick,z=.5){
  const {put}=ctx;
  const elev=(span,shade)=>{
    const count=max(2,round(span/5.79)),pitch=span/count;
    return (u,k)=>{
      const bay=floor(u/pitch),dx=frac(u/pitch),a=abs(dx-.5)*pitch;
      if(k<.44)return "U";
      if(k<1.06||k>h-1.93)return k>h-1.78?"&":"V";
      if(a>pitch*.413)return a>pitch*.477?"U":"V";
      if(k<2.34||k>h-4.16||a>pitch*.349)return shade;
      if(a>pitch*.309 || k<2.84 || k>h-4.59)return "_";
      if(frac(dx*4)<.094 || k%3.02<.27)return ":";
      if(k%3.02<.48)return ";";
      const row=floor(k/3.02);
      if((row+bay*7)%5===2 || (row+bay*5)%7===0)return "-";
      return dx<.36 && k<h*.61?"=":"H";
    };
  };
  put(x,y,w,d,z,h,{top:()=>"2",side:elev(w,clad.side()),end:elev(d,clad.end()),detail:preserve,uplit:true});
  put(x-.55,y-.55,w+1.1,d+1.1,z+h,1.27,stone);
  put(x-.33,y-.33,w+.66,d+.66,z+h+1.27,.72,copper);
  put(x+.43,y+.43,w-.86,d-.86,z+h+1.99,.3,steel);
  for(const a of [x,x+w-1.31])for(const b of [y,y+d-1.31]){
    put(a-.38,b-.38,2.07,2.07,z,2.8,pewter);
    put(a-.18,b-.18,1.67,1.67,z+2.8,h-.22,stone);
    put(a-.26,b-.26,1.83,1.83,z+h+2.58,.55,brass);
  }
  const m=x+w*.5,H=min(13,h*.78);
  const entrance=(u,k)=>{
    if(k<.49 || k>H-.46)return "[";
    if(abs(u-3.18)<.18 || u<.29 || u>6.07 || k%4<.26)return "_";
    return k>H*.61?"k":abs(u-3.18)<.69?"H":"-";
  };
  put(m-3.18,y+d,6.36,1.37,z,H,{...copper,side:entrance});
  put(m-4.18,y+d-.09,8.36,2.3,z+H,1,copper);
  put(m-3.73,y+d,7.46,2.66,z,.73,pewter);
  for(const a of [-4.06,3.29]){
    put(m+a,y+d,.77,1.62,z,H,stone);
    put(m+a-.14,y+d+1.59,1.05,.37,z+H*.54,2.67,lamp);
  }
  // On small service kiosks the enamel sign sits above the canopy,
  // rather than being cut in half by it at the entrance.
  const short=h<17,rx=short?1.97:3.2,ry=short?3.15:5.25;
  const medallion=(u,k)=>insignia(u/rx-1,1-k/ry,kind);
  const face={side:medallion,end:medallion,detail:preserve};
  const level=z+(short ? H+1 : h-7.27);
  put(m-rx,y+d+1.49,rx*2,.28,level,ry*2,face);
  put(x+w+.58,y+d*.5-rx,.28,rx*2,level,ry*2,face);
}

// Fine ironwork around elevated vessels. Empty areas between the braces
// remain transparent to the pump house and turbine buildings behind.
export function lattice(u,k,span,pitch=9) {
  const x=frac(u/span),y=frac(k/pitch);
  if(y<.08)return y<.03?";":"_";
  if(abs(x-y)<.061)return x<y?"_":":";
  if(abs(x+y-1)<.059)return x+y<1?":":";";
}

// Ribbed porcelain insulators, oil-filled switchgear and transverse bus.
export function substation(ctx,x,y,n) {
  const {put,drum}=ctx;
  put(x,y,9.4,n*8+1,.5,.68,pewter);
  for(let i=0;i<n;i++){
    const v=y+1.2+i*8;
    put(x+1.22,v,6.96,6.31,1.18,6.39,copper);
    for (const a of [x+.89,x+7.95]){
      const fins=(u,k)=>u%1<.36?"_":u%1<.69?";":"k";
      put(a,v+.23,.73,5.84,1.49,5.42,{...steel,end:fins});
    }
    put(x+.91,v-.13,7.58,6.57,7.57,.84,steel);
    for(const u of [2.13,4.71,7.29]){
      drum(x+u,v+2.97,.75,8.41,4.11,(cap,l,t,c,k)=>k%1.31<.57?"V":"q");
    }
  }
  for(const a of [x+2.13,x+4.71,x+7.29])put(a-.17,y+2,.34,n*8-4,12.52,.38,brass);
}
