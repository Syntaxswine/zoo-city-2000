// Small municipal sites, including the separate open rotor used when a
// wind generator is running.
import { box } from "./solid.js";
import { brass,brick,copper,dark,frac,gold,hall,insignia,iron,lamp,lattice,
  nickel,patina,pewter,preserve,steel,stone,timber,tone } from "./utility-detail.js";

const {abs,atan2,cos,floor,hypot,PI,sin}=Math;

export function well({put,drum,arch,shrub}) {
  const centre=8;
  drum(centre,centre,6.32,.5,1.13,nickel);
  drum(centre,centre,5.34,1.63,4.92,(cap,l,t,c,k)=>{
    const row=floor(k/1.53),joint=frac(t*2.73+(row&1)*.5);
    if(k%1.53<.18||joint<.061)return "Q";
    return tone("UVV(*",l-.11*sin(floor(t*2.73)+row*.6));
  });
  drum(8,8,5.84,6.55,.97,(cap,l,t,c,k,r)=>{
    if(!cap)return tone("TVV(",l);
    if(r>.68)return frac(t*2.31)<.053?"U":"(";
    if(r>.57)return "F";
    return sin(t*3+r*41)>.61?"|":r>.42?"I":"K";
  });
  for(const x of [2.95,13.05]){
    put(x-.73,7.18,1.46,1.62,2,21.16,timber);
    put(x-.89,7.06,1.78,1.88,7.54,.74,iron);
    put(x-1.07,6.98,2.14,2.04,21.71,.83,brass);
    put(x-.72,3.83,1.44,8.34,22.54,.68,timber);
  }
  put(1.03,7.51,13.91,1.04,10.91,1.34,timber);
  put(6.41,7.18,3.18,1.65,10.62,1.87,{...timber,side:u=>u%.44<.18?"u":"r"});
  put(7.83,8.42,.34,.35,4.8,6.3,brass);
  put(14.48,7.64,.51,.86,8.49,3.68,iron);
  put(14.61,7.69,1.11,.81,8.37,.77,brass);
  put(2.12,8.67,1.65,1.19,11.91,2.48,lamp);
  // Water pail with oak staves and a brass handle on the front coping.
  drum(10.43,11.71,1.23,7.52,2.47,(cap,l,t,c,k,r)=>
    cap?(r<.7?"G":"]"):k<.42||k>1.94?"_":frac(t*2.83)<.14?"r":tone("MNOu",l),.78,1);
  put(10.31,10.69,.22,2.21,10.06,.54,brass);
  arch(.81,3.67,14.38,8.66,23.07,5.79);
  put(.57,7.71,14.86,.58,28.76,.68,brass);
  for (const y of [3.68,12.02])put(.76,y-.12,14.48,.47,22.93,.94,copper);
  for(const [x,y] of [[2,3],[4,2],[13,3],[3,13]])shrub(x,y,1.51);
}

function waterTower({put,drum,pipe},x,y) {
  const truss=(u,k)=>lattice(u,k,10.69,9.4);
  const f={side:truss,end:truss,detail:preserve};
  for(const sign of [-1,1]){
    const at=sign*5.35;
    put(x-5.35,y+at-.14,10.7,.28,2,28.2,f);
    put(x+at-.14,y-5.35,.28,10.7,2,28.2,f);
    for(const side of [-1,1]){
      const u=x+at,v=y+5.35*side;
      put(u-1.25,v-1.25,2.5,2.5,.51,1.77,stone);
      put(u-.62,v-.62,1.24,1.24,2.28,28.47,steel);
      put(u-.98,v-.98,1.96,1.96,28.66,1.76,brass);
    }
  }
  drum(x,y,1.38,.5,30.1,patina);
  pipe(x,y,13.42,6.93);
  drum(x,y,9.84,25.33,6.28,dark,.27,1);
  drum(x,y,10.46,31.61,1.46,nickel);
  drum(x,y,9.59,33.07,19.27,(cap,l,t,c,k)=>{
    const u=frac(t*2/PI)-.5;
    const sign=insignia(u*3.87,(9.52-k)/6.16,"water");
    if(sign)return sign;
    if(k<.72||k>18.5)return tone(gold,l);
    if(k%4.49<.27)return tone(dark,l);
    if(k%4.49<.49)return "|";
    const seam=frac(t*4.6);
    if(seam<.056)return "k";
    if(seam<.17 && k%1.43<.34)return "*";
    return tone("jkl||",l+.038*sin(t*53));
  });
  drum(x,y,10.07,52.34,.97,gold);
  drum(x,y,10.12,53.31,6.26,(cap,l,t,c,k,r)=>{
    if(frac(t*3.19)<.063)return ";";
    return tone(nickel,l*.82+.09);
  },1,.036);
  drum(x,y,.88,59.57,1.58,gold);
  // Ladder and a fixed safety rail on the annular service platform.
  const rungs=(u,k)=>u<.38||u>2.19?";":k%1.71<.29?"*":null;
  put(x+5.73,y+5.39,2.57,.19,.53,33.42,{side:rungs});
  for(let i=0;i<16;i++){
    const a=PI*i/8;
    put(x+cos(a)*10.14-.16,y+sin(a)*10.14-.16,.32,.32,32,3.45,steel);
  }
  drum(x,y,10.34,35.22,.34,(cap,l,t,c,k,r)=>r>.966?"]":null);
}

export function pump(ctx) {
  const {put,drum,arch,pipe,fence,lantern,shrub}=ctx;
  waterTower(ctx,13.46,14.72);
  hall(ctx,26.31,5.5,16.65,27.62,21,"water",stone);
  arch(26.92,6.21,15.36,26.2,23.79,6.7);
  put(4,28.3,18.95,13.28,.51,2.81,stone);
  put(4.82,29.15,17.31,11.58,3.33,.19,{top:(u,v)=>{
    const d=hypot(u-6.18,v-4.43);
    if(d<1 || sin(d*4+.23*sin(u*2.4))>.87)return "|";
    return v<1.24?"I":sin(u+v*2.8)>.72?"K":"J";
  }});
  for(const y of [31.6,36.36]){
    pipe(16.18,y,11.85,7.28,false,.74);
    drum(16.18,y,.83,3.5,4.64,patina);
  }
  for(const x of [28,35,40]){
    drum(x,39.56,2.12,.51,4.88,dark);
    drum(x,39.56,2.23,5.39,1.18,gold);
    drum(x,39.56,1.51,6.57,1.87,patina,1,1,true);
  }
  fence(4,43.61,19.21);
  fence(45.46,6.33,30.67,true);
  lantern(24.16,41.49);
  for(const x of [5,8.3,11.59])shrub(x,4.21,1.88);
}

// The rotor occupies a real vertical plane. Its foreshortening and the
// reversal of the coloured tips follow the view transform automatically.
export function rotor(frame=0) {
  const blade=(u,k)=>{
    const x=u-14,y=(k-28)*.5,r=hypot(x,y);
    if(r<1.56)return r<.51?"v":r<1.2?"]":"_";
    if(r>13.84)return;
    const turn=atan2(y,x)*1.5/PI-frame/24;
    const offset=(frac(turn+.5)-.5)*r*2.094+.21-.066*r;
    const half=r<3?.57:r<5?.89:1.09-.063*(r-5);
    const f=offset/half;
    if(abs(f)>1 || (r>13.52 && abs(f)>.57))return;
    if(r>12.19 || r>10.21 && r<10.88)return f>.36?"C":"E";
    if(r<3.13)return f>.23?":":"&";
    return f<-.73?"*":f<.23?"(":f<.72?"v":"&";
  };
  return box(2,30,21.64,21.84,27,83,{side:blade,rotor:true,detail:preserve});
}

export function wind(ctx) {
  const {put,boxes,shrub,lantern}=ctx;
  // The four lattice faces narrow towards the generator's axle.
  const brace=(x,k)=>{
    const width=1.19+k*.097,edge=abs(x)-width;
    if(edge>.29)return;
    if(edge>-.43)return k%2.04<.28?"*":x<0?";":":";
    const f=frac(k/7.67);
    if(f<.074)return "_";
    if(abs(abs(x)/width-abs(2*f-1))<.43/width)return ":";
    if(abs(x)<.16)return "]";
  };
  // Intersect both sides of a tapered square. Where the nearest side
  // has a gap the back braces of the tower must remain visible.
  const trace=(h,Y)=>{
    const a=abs(h-1),b=Y-31,w=2*(1.19+.097*51.94);
    for(const sign of [1,-1]){
      const z=(sign*(w-a)-b)/(1+sign*.194);
      if(z<1.94||z>51.94)continue;
      const key=brace((b-sign*a+z)*.5,51.94-z);
      if(key)return {depth:Y+3*z,key,face:h>1?3:2};
    }
  };
  put(9.56,8.56,12.88,12.88,1.94,50,{trace});
  for(const a of [-5.92,5.92])for(const b of [-5.92,5.92]){
    put(16+a-1.16,15+b-1.16,2.32,2.32,.51,1.43,pewter);
    put(16+a-.84,15+b-.84,1.68,1.68,1.94,1.26,iron);
  }
  put(13.81,12.82,4.38,4.36,49.76,2.4,brass);
  put(13.41,10.13,5.18,9.32,52,5.94,copper);
  put(13.84,10.06,4.32,9.46,57.94,.7,pewter);
  put(15.18,18.41,1.64,3.17,53.57,2.86,steel);
  put(15.56,10.94,.88,.88,58.64,1.47,lamp);
  put(15.65,4.09,.7,6.34,54.03,.79,iron);
  const fin=(u,k)=>{
    const d=abs(k-4.73);
    if(d>4.68-u*.71)return;
    return u<1.12?"D":d<.48?"]":"(";
  };
  put(15.82,3.38,.36,5.57,49.71,9.46,{end:fin});
  hall(ctx,17.38,22.76,10.37,5.44,10,"power",brick);
  for (const [x,y] of [[6,6],[10,5],[6,25],[11,26],[25,14],[25,10],[27,5]])shrub(x,y,1.96);
  lantern(6.11,14.71);
  boxes.push(rotor());
}
