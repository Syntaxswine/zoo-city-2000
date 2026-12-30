// The working site advances to the next unfinished elevation. Hoists
// travel with their stone, and the finished forecourt stays accessible.
import { flatSkin } from "./solid.js";
import { hash } from "./terrain.js";
import { stone, bronze, iron, shade, roof, bulb, preserve, flute } from "./great-work-stone.js";

const {floor,abs,min,max,round}=Math;
const wood=flatSkin("u","s","r"),pile=flatSkin("N","M","L"),wire=flatSkin(";","_",":");
const red=flatSkin("E","D","B");
const timber={top:(u,v)=>v%1.23<.12?"r":"u",side:()=>"s",end:()=>"M",detail:preserve};
const rough={
  top:(u,v)=>hash(floor(u),floor(v),5)>.86?"V":"*",
  side:(u,v)=>v%4<.21 || u%7<.23?"^":hash(floor(u*2),floor(v*2),75)<.21?"*":"V",
  end:(u,v)=>v%4<.21 || u%7<.23?"T":"&",detail:preserve
};
const hut={
  top:()=>"s",
  side:(u,k)=>{
    if(k>2&&k<9 && u%7>1.17&&u%7<5.84)
      return abs(u%7-3.5)<.21||abs(k-5.69)<.22?"q":"-";
    return u%1.28<.17?"M":"s";
  },
  end:(u,k)=>u>4&&u<10&&k>2?(k<8?"j":"L"):u%1.26<.24?"q":"M",
  detail:preserve
};

function stock(put,x,y,z,n,blocks=true) {
  for(let i=0;i<n;i++) {
    const a=x+floor(i/2)*9.41,b=y+i%2*6.5;
    put(a,b,8.84,5.61,z,.76,pile);
    const h=3.97+2.46*(i%3);
    put(a+.17,b+.23,8.46,5.16,z+.76,h,blocks?rough:timber);
    for(const u of [1.67,6.79])put(a+u,b+.07,.43,5.43,z+.79,h+.08,wire);
  }
}

function office({put,lamp},x,y,z) {
  put(x,y,23,14,z,1.48,shade);
  put(x+1,y+.56,21,13,z+1.48,13.56,hut);
  for(let i=0;i<4;i++) put(x-.69,y-.5+i*1.46,24.38,15-i*2.92,z+15.04+i*1.24,1.24,i===3?red:roof);
  put(x-.91,y+6.03,24.82,1.37,z+20,1,bronze);
  put(x+16,y+3,1.69,1.69,z+17,9,iron);
  put(x+15.76,y+2.76,2.17,2.17,z+26,1,shade);
  put(x+22,y+3,4,8,z,.68,wood);
  put(x+22,y+3,2,8,z+.68,.8,wood);
  lamp(x+24,y+12,z);
}

function hoist({put},x,y,z,rise,long,reach,drop) {
  const jib=long?reach:-reach;
  const axis=(a,b,w,d,h,k,skin)=>long?put(x+a,y+b,w,d,z+h,k,skin)
    :put(x+b,y+a,d,w,z+h,k,skin);
  const cross=(u,k)=>{
    const a=u%7.28,b=k%10;
    if(a<.76||a>6.52)return b<1.17?"V":a<.4?"D":"[";
    if(b<.69||b>9.49)return "}";
    if(abs(a*.73-b*.54)<.46)return "D";
    if(abs(a*.73+b*.54-5.34)<.4)return "{";
    return null;
  };
  const web={side:cross,end:cross,detail:preserve};
  axis(-6,-6,12,12,0,3,shade);
  axis(-4,-4,8,8,3,2,iron);
  for (const i of [-3.64,3.16]){
    axis(-3.64,i,7.28,.48,5,rise-5,web);
    axis(i,-3.64,.48,7.28,5,rise-5,web);
  }
  // Revolving cabin, counterweight, cross bracing and reeving cables.
  axis(-5.69,-5,11.38,10,rise,2,iron);
  axis(-5.03,-4.13,10.06,8.26,rise+2,1.14,bronze);
  axis(-4,-4,8,8,rise+3.14,4.7,red);
  axis(-4,-4,8,8,rise+7.84,4.73,{...bulb,side:(u,k)=>u%2.66<.38?"_":"-",detail:preserve});
  axis(-4.56,-4.56,9.12,9.12,rise+12.57,1.08,red);
  const start=long?-14:jib-3, length=reach+17;
  for(const y of [-1.41,.68])axis(start,y,length,.73,rise+13.65,10,web);
  for(const h of [13.4,23.65])axis(start-.41,-1.67,length+.82,3.34,rise+h,.71,bronze);
  axis(long?-14:7,-3.45,7,6.9,rise+8,7,iron);
  axis(long?-13:8,-3.07,5,6.14,rise+15.11,9.68,shade);
  axis(-.58,-.58,1.16,1.16,rise+24,14,red);
  const rope=(u,k)=>abs(k-u*13/reach)<.45?"_":null;
  const tie=(u,k)=>rope(long?u:reach-u,k);
  axis(min(0,jib),-.14,reach,.28,rise+24,13,{side:tie,end:tie,detail:preserve});
  axis(jib-2,-2,4,4,rise+11,2.39,iron);
  for(const j of [-.95,.95])axis(jib+j,-.19,.32,.38,rise+11-drop,drop,wire);
  axis(jib-1.58,-.74,3.16,1.48,rise+9-drop,2.17,red);
  axis(jib-.42,-.51,.84,1.02,rise+6-drop,3.29,iron);
  for(const i of [-3.26,2.88])axis(jib+i,-.19,.38,.38,rise+3.35-drop,3,wire);
  axis(jib-3.17,-.33,6.34,.66,rise+5.95-drop,.41,iron);
  axis(jib-4.5,-2.76,9,5.52,rise-2.56-drop,6,rough);
  for(const i of [-3.29,2.83])axis(jib+i,-2.91,.46,5.82,rise-2.67-drop,6.23,iron);
  axis(-.46,-.46,.92,.92,rise+38,1.45,bulb);
}

function scaffold({put},x,y,z,run,levels,along=true) {
  const p=(u,v,w,d,a,h,faces)=>along?put(x+u,y+v,w,d,z+a,h,faces)
    :put(x+v,y+u,d,w,z+a,h,faces);
  const n=round(run/8),span=run/n;
  const brace=(u,k)=>{
    const a=(u%span)/span,b=(k%12)/12;
    if(a<.063||a>.936)return (k%3<.44)?"<":"u";
    if(k%12<1.05)return "r";
    if(abs(a-b)<.044)return "N";
    if(abs(1-a-b)<.037)return "M";
    return null;
  };
  for (const offset of [0,4.14])p(0,offset,run,.37,0,12*levels,
    {side:brace,end:brace,detail:preserve});
  for(let level=1;level<=levels;level++){
    const h=level*12;
    p(-.39,-.39,run+.78,5.28,h,.73,timber);
    p(0,4.26,run,.26,h+3,.34,iron);
    for(let i=0;i<n;i+=3)p(i*span,4.14,.46,.46,h,.34+3,wood);
  }
  const rungs=(u,k)=>u<.39||u>2.6?"u":k%1.84<.52?"s":null;
  p(run-5,4.82,3,.3,0,12*levels+3.27,{side:rungs,end:rungs,detail:preserve});
}

function pit({put,plant,stage}) {
  const w=stage===0?119:61;
  // Retaining walls, a stepped perimeter cut, service plankways and
  // exposed lines of footings laid out below the galleries.
  for(let i=0;i<4;i++){
    const skin=i===3?timber:i%2?wood:pile, edge=3.7;
    const x=34+i*edge,y=48+i*edge,d=112-i*edge*2,l=w-i*edge*2;
    put(x,y,l,edge,1,9-i*2,skin);
    put(x,y+d-edge,l,edge,1,9-i*2,skin);
    put(x,y+edge,edge,d-2*edge,1,9-i*2,skin);
    put(x+l-edge,y+edge,edge,d-2*edge,1,9-i*2,skin);
  }
  for(let i=0;i<6;i++){
    const y=62+i*16;
    put(48,y,w-28,3,1,2,shade);
    for(let j=0;j<(stage?2:5);j++){
      const x=50+j*17,h=2+floor(hash(i,j,65)*7);
      put(x,y-1.5,6,6,1,h,rough);
      for(const v of [0,1.5])put(x+1.7+v,y,.28,.28,1+h,5.7,iron);
    }
  }
  for(let i=0;i<34;i++) {
    const x=29+hash(i,42,16)*114,y=i%2===0?29:171;
    const k=x<54?0:1;
    if(k && i%3===1)plant(x,y+9,1,.63,"bush");
    put(x,y+hash(i,17)*8,3+3.2*hash(i,9),4.35,1,1.5+hash(i,3)*4.74,i%2?pile:rough);
  }
}

function boundary({put,stage}) {
  const h=(u,k)=>k<.53 || k>6.41?"U":u%1.19<.16?"r":u%8<.56?"_":"s";
  const hoard={side:h,end:h,detail:preserve};
  for(const y of [15,193])for(const x of [16,85,148])put(x,y,54,.61,1,7,hoard);
  for(const x of [15,193])for(const y of [16,138]){
    if(stage===1 && x===193)continue;
    put(x,y,.61,54,1,7,hoard);
  }
}

// Temporary narrow-gauge tram. A pair of tip wagons carries spoil to
// the south end of the cut, where the paved forecourt will eventually be.
function quarry({put,lamp}) {
  const rim=flatSkin("/",";",":");
  for(let y=41;y<162;y+=3.26)put(169,y,7,.84,1,.32,pile);
  for(const x of [170.16,174.36])put(x,40,.48,125,1.32,.43,rim);
  const wheel=(u,k)=>{
    const d=Math.hypot(u-1.25,(k-2.19)*.57);
    return d>1.25?null:d>1?"_":d<.36?"]":":";
  };
  for(const y of [50,109,123]){
    for(const x of [169.84,174.2])for(const dy of [1.06,7.16])
      put(x,y+dy,.66,2.5,1.69,4.38,{end:wheel,detail:preserve});
    put(169.43,y,5.84,10.87,4.27,1.41,iron);
    put(169.01,y+.54,6.68,9.79,5.68,3.59,red);
    put(168.37,y,7.96,10.87,9.27,3.08,red);
    put(168.13,y-.23,8.44,11.33,12.35,.68,bronze);
    put(168.71,y+.42,7.28,10.03,13.03,.17,pile);
    if(y>70)put(169.24,y+.86,6.26,8,13.2,1.89,rough);
    for(const v of [1.85,8.58])put(168.19,y+v,8.32,.56,9.21,3.91,iron);
  }
  for (const [x,y] of [[181,47],[180,131],[28,105],[57,40],[133,42],[51,181]])
    lamp(x,y,1,1.76);
}

function spoil(put,x,y,z,n){
  for(let i=0;i<n;i++){
    const a=x+hash(i,x,2)*14,b=y+hash(i,y,97)*12;
    const h=1.8+hash(floor(a),floor(b))*max(0,7.6-Math.hypot(x+7-a,y+6-b));
    const j=hash(i,x,72),w=1+4*j,d=1+hash(i,y,28)*4;
    put(a,b,w,d,z,h,j>.67?rough:j<.26?pile:wood);
  }
}

export function construction(ctx) {
  const {put,stage,lamp}=ctx;
  if(stage<2) {
    boundary(ctx);
    pit(ctx);
    office(ctx,122,169,1);
    stock(put,55,173,8,7);
    stock(put,31,25,1,7,false);
    stock(put,166,20,1,4);
    stock(put,166,173,1,5,false);
    hoist(ctx,77,41,1,93,false,24,61);
    hoist(ctx,30,145,1,58,true,44,37);
  }
  if(stage===0) {
    quarry(ctx);
    spoil(put,20,165,1,32);
    spoil(put,134,21,1,24);
    spoil(put,128,84,1,18);
    spoil(put,178,67,1,17);
    put(154,51,6,109,1,12,rough);
    scaffold(ctx,161,53,1,97,1,false);
    scaffold(ctx,49,160,1,64,2);
    hoist(ctx,105,169,1,72,true,54,42);
  }
  if(stage===1) {
    spoil(put,20,165,1,28);
    spoil(put,142,21,1,25);
    stock(put,101,57,13,6);
    stock(put,118,133,13,6,false);
    for(const y of [78,133]) lamp(99,y,13,1.6);
    for(const y of [72,133]) lamp(28,y,1,1.6);
    put(48,56,35,93,1,14,rough);
    put(51,68,22,61,15,12,rough);
    put(83,86,43,35,13,8,rough);
    scaffold(ctx,84,65,13,76,2,false);
    scaffold(ctx,39,150,1,54,3);
    hoist(ctx,104,151,13,76,false,46,48);
  }
  if(stage===2) {
    put(83,89,38,30,13,21,rough);
    put(85,92,26,24,34,11,rough);
    scaffold(ctx,122,89,13,31,3,false);
    scaffold(ctx,82,83,13,44,4);
    scaffold(ctx,82,120,13,44,4);
    hoist(ctx,83,49,32,83,true,49,44);
    hoist(ctx,55,156,32,71,false,46,33);
    office(ctx,84,161,32);
    stock(put,137,132,13,3);
    stock(put,66,78,54,4,false);
    stock(put,28,99,54,5);
    stock(put,41,77,54,2);
    lamp(51,113,54,1.5);
    lamp(60,94,54,1.5);
  }
  if(stage===3) {
    put(25,75,39,56,78,12,rough);
    put(28,76,23,36,90,7,rough);
    scaffold(ctx,23,133,78,58,2);
    scaffold(ctx,84,63,40,17,3,false);
    scaffold(ctx,44,152,32,61,3);
    hoist(ctx,41,51,32,100,true,36,27);
    hoist(ctx,65,169,32,66,false,43,35);
    office(ctx,84,161,32);
    stock(put,71,157,32,4);
    stock(put,119,48,32,4,false);
    stock(put,53,103,90,2);
    lamp(28,110,97,1.5);
    lamp(62,120,90,1.5);
  }
  if(stage===4) {
    put(86,33,16,16,32,78,stone);
    put(88,35,12,12,110,24,rough);
    for(const x of [85,100]) put(x,47,2,2,32,111,flute);
    scaffold(ctx,82,52,32,29,9);
    scaffold(ctx,104,32,32,20,8,false);
    put(26,78,22,56,116,14,rough);
    put(47,78,18,56,116,9,rough);
    scaffold(ctx,22,137,68,45,6);
    scaffold(ctx,74,74,78,60,5,false);
    hoist(ctx,52,157,32,128,false,56,19);
    hoist(ctx,39,36,32,105,true,38,52);
    stock(put,81,155,32,5);
    stock(put,114,38,32,3,false);
  }
  if(stage===5) {
    // Selective roughing-out. The legs are still joined by a waste
    // bridge, the head and hindquarters blocked in from separate courses.
    put(32,74,39,58,157,5,rough);
    put(41,81,21,43,162,19,rough);
    put(40,80,23,42,181,19,rough);
    put(44,83,16,34,200,8,rough);
    put(44,121,16,10,175,21,rough);
    put(47,131,11,4,176,13,rough);
    scaffold(ctx,63,77,162,58,4,false);
    scaffold(ctx,39,132,157,26,4);
    scaffold(ctx,34,80,162,48,4,false);
    hoist(ctx,28,72,157,69,true,25,12);
    stock(put,44,126,157,2,false);
  }
}
