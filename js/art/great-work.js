// The Great Work, a garden of animals above an open-air basilica.
// Seven persistent plans share one gate, one pool and one street level.
// A completed terrace keeps its coordinates as the next one goes up.
import { box,RECIPES,render } from "./solid.js";
import { PLANS } from "./buildings.js";
import { defineSprite } from "./format.js";
import { hash } from "./terrain.js";
import { stoneBoar } from "./great-work-statue.js";
import { grove } from "./great-work-gardens.js";
import { construction } from "./great-work-site.js";
import { plaster, chalk, shade, bronze, copper, iron, bulb, soil, stone,
  flute, carving, gallery, portal, pinnacle, preserve, westDoors, buttress } from "./great-work-stone.js";

const {abs,floor,hypot,max,min,sin}=Math;
const water={x:126,y:104,width:18,top:78,bottom:14,pool:[147,104,14],radius:12};
const workers=[
  [[179,99,1],[163,136,13.73],[106,18,1],[23,184,1],[87,162,25.73],[192,61,1]],
  [[156,57,13],[92,16,1],[25,180,1],[151,144,13],[182,108,13],[181,66,13]],
  [[132,98,13],[124,104,49.73],[119,139,40],[54,82,54],[175,109,13],[50,124,54]],
  [[44,86,97],[71,128,78],[133,164,32],[159,45,32],[178,107,13],[112,67,40]],
  [[36,91,130],[39,139,140.73],[111,68,68],[154,52,32],[173,100,13],[18,111,6]],
  [[65,95,210.73],[54,133,205.73],[48,105,208],[74,107,157],[185,98,13],[184,115,13]],[]
];
const details=workers.map((points,i)=>({workers:points,water:i>=3?water:null}));
const stages=[];
const phase=n=>max(0,min(6,n|0));
export function greatWorkDetails(stage=6){return details[phase(stage)];}

function builder(stage) {
  const boxes=[], plant=grove(boxes);
  const put=(x,y,w,d,z,h,faces=stone)=>boxes.push(box(x,x+w,y,y+d,z,z+h,faces));
  const lamp=(x,y,z,tall=1)=>{
    const h=9*tall;
    put(x-1.21,y-1.21,2.42,2.42,z,1.35,plaster);
    put(x-.49,y-.49,.98,.98,z+1.35,h-1.35,iron);
    put(x-1.43,y-1.43,2.86,2.86,z+h,.8,bronze);
    put(x-1,y-1,2,2,z+h+.8,3.39,bulb);
    put(x-1.2,y-1.2,2.4,2.4,z+h+4.19,.83,copper);
    put(x-.41,y-.41,.82,.82,z+h+5.02,.96,bronze);
  };
  const bed=(x,y,w,d,z,kind="flowers")=>{
    put(x,y,w,d,z,1.96,plaster);
    put(x+.61,y+.61,w-1.22,d-1.22,z+1.96,.42,soil);
    const n=Math.ceil(max(w,d)/5);
    for(let i=0;i<n;i++){
      const t=(i+.5)/n;
      plant(x+w*(w>d?t:.5),y+d*(w>d?.5:t),z+2.38,.29+hash(x,i,3)*.26,kind);
    }
  };
  const stair=(x,y,w,n,z,up,run,side=false)=>{
    const step=run/n,rise=up/n;
    for(let i=0;i<n;i++){
      const u=(n-1-i)*step;
      const skin=i%7===6?plaster:chalk;
      if(side) put(x,y+u,w,step+.01,z,rise*(i+1),skin);
      else put(x+u,y,step+.01,w,z,rise*(i+1),skin);
    }
    for(const v of [0,w-1.89])for(let i=0;i<n;i+=3) {
      const d=min(3,n-i),u=(n-i-d)*step,h=rise*(i+d)+1.12;
      if(side) put(x+v,y+u,1.89,d*step,z,h,plaster);
      else put(x+u,y+v,d*step,1.89,z,h,plaster);
    }
  };
  const cornice=(x,y,w,d,z)=>{
    put(x-.47,y-.47,w+.94,d+.94,z,.86,shade);
    put(x-1.04,y-1.04,w+2.08,d+2.08,z+.86,1.51,chalk);
    put(x-.73,y-.73,w+1.46,d+1.46,z+2.37,.84,bronze);
    put(x-1.2,y-1.2,w+2.4,d+2.4,z+3.21,.79,plaster);
  };
  return {stage,boxes,plant,put,stair,lamp,cornice,bed};
}

function site({stage,put,plant}) {
  const lawn=(a,b)=>{
    const i=floor(a),j=floor(b),grit=hash(i,j,315);
    const edge=min(a,208-a,b,208-b);
    if(edge<.56)return grit>.52 ? "*":"&";
    const walk=abs(edge-9.6), lane=abs(b-104);
    if(walk<2.7 || lane<6 && a<22 || (b>180&&abs(a-45)<4)){
      if (walk>2.31 && lane>6)return "R";
      return a%3.6<.11||b%3.6<.11?"N":grit<.07?"u":"S";
    }
    const worn=hash(i>>2,j>>2,3)*.36+.52*grit;
    if(edge<16 || stage>=2) return worn<.18?"m":worn<.42?"n":worn<.72?"o":"p";
    if(abs(b-104)<58 && abs(a-94)<67) {
      const cut=min(58-abs(b-104),67-abs(a-94));
      return cut<2?"Q":cut<12?"N":cut<14?"q":worn<.32?"M":"r";
    }
    return worn<.42?"s":worn<.73?"t":"u";
  };
  put(0,0,208,208,0,1,{...soil,top:lawn,detail:preserve});
  for(let i=0;i<19;i++){
    const a=15+i*10.18;
    for (const [x,y] of [[a,4.15],[a,203.85],[4.15,a],[203.85,a]]) {
      if(abs(y-104)<31 || (x>38 && x<52 && y>190))continue;
      const v=hash(x,y,11);
      if(v<.24)continue;
      plant(x,y,1,.23+.41*hash(i,x,9),v>.91?"acacia":v>.7?"flowers":"bush");
    }
  }
}

function plaza({put,stair,bed,lamp,plant,stage}) {
  // West stair and landing, the first public section of the site.
  for(let i=0;i<8;i++){
    put(11+i*1.5,88,1.51,32,1,i+1,chalk);
    for(const v of [87,119]) put(11+i*1.5,v,1.51,2,1,i+3,plaster);
  }
  put(23,87,14,34,1,8,stone);
  for(const v of [86.6,121.4])lamp(23,v,9);
  put(86,46,101,116,1,10,stone);
  put(85,45,102,118,11,2,stone);
  stair(187,76,56,12,1,12,20);
  for(const y of [48,143]){
    put(183,y,4,17,13,2.4,carving);
    bed(163,y+5,19,6,13);
    lamp(181,y+2,13);
    plant(177,y+11,13,.75);
  }
  for(const y of [79,122]){
    bed(158,y,24,6.8,13);
    lamp(154,y+3.4,13,1.42);
  }
  for(const y of [71,132]){
    put(186,y,5,5,1,16,plaster);
    put(185.5,y-.5,6,6,17,1,carving);
    lamp(188.5,y+2.5,18,.73);
    put(191,y+.5,4,4,1,10,stone);
    put(195,y+1,5,3,1,6.6,stone);
  }
  for(const x of [170,176])put(x,88,.56,32,13,.04,bronze);
  put(160,88,24,32,13,.025,{top:(u,v)=>{
    const a=u-12,b=v-16, d=hypot(a,b);
    if(d>10)return null;
    if(d>9.35 || d>6.5&&d<6.91)return "[";
    if(d>7.51)return (floor(Math.atan2(b,a)*12/Math.PI)&1)?"l":"k";
    if(d<1.97)return "V";
    if(abs(sin(Math.atan2(b,a)*4))<1-d/7.9)return "U";
    return null;
  },detail:preserve});
  if(stage<2)return;
  for(const [x,y,w,d] of [[15,23,152,23],[15,162,152,23],[15,46,71,41],
    [15,121,71,41],[37,87,49,34]]){
    put(x,y,w,d,1,8,stone);
    for(let i=x+4;i<x+w-2;i+=17)put(i,y+d-.24,3,1.04,1,7.91,flute);
  }
  stair(167,23,13,8,1,8,16);
  stair(167,172,13,8,1,8,16);
  stair(34,185,23,8,1,8,15,true);
  for(const y of [17.3,191.7])for(let x=25;x<174;x+=12) {
    if(y>190 && abs(x-45)<18)continue;
    plant(x,y,1,.35+hash(x,y,71)*.69,x%5===0?"acacia":"palm");
    plant(x+4,y+2,1,.53,"flowers");
  }
  for(const x of [188,196])for(const y of [26,41,57,149,161,181]) {
    plant(x,y,1,.78+hash(x,y)*.43,x===188?"acacia":"palm");
    plant(x+1,y-3,1,.66,"bush");
  }
}

function gardens({put,stair,bed,plant,lamp,stage,cornice}) {
  for(const right of [false,true]){
    const y=right?143:31;
    put(31,y,96,34,9,19,gallery(96,34,19,10.67));
    cornice(31,y,96,34,28);
    put(127,y,31,34,9,21,stone);
    put(127,y,31,34,30,2,plaster);
    put(158,y+6,27.7,23,1,8,plaster);
    stair(158,y+6,23,18,9,23,27.7);
    for(const x of [35,69,137]){
      bed(x,y+2,16,6,32);
      plant(x+9,y+5,34,.88,x===69?"acacia":"palm");
    }
    for(const x of [132,155])lamp(x,y+31,32);
    // Shady loggia and a raised garden at the end of the balustrade.
    const court=right?y+11:y+10;
    const hut=stage<4&&right;
    put(hut?112:85,court,hut?18:45,18,32,2.2,carving);
    for(const i of (hut ? [119,127]:[91,105,119,127])) {
      plant(i,court+6,34.2,i%3===0?1.16:.89,i%3===0?"acacia":"palm");
      plant(i-3,court+9,34.2,.66,"bush");
      plant(i+1,court+13,34.2,.5,"flowers");
    }
    for(const x of [52,69,81,133,146]){
      if(stage===3 && right && x===69)continue;
      plant(x,court+16,32,.81+hash(x,y,5)*.18,x===69?"acacia":"palm");
      plant(x+3,court+15,32,.47,"bush");
    }
    const b=right?126:58;
    put(31,b,81,24,32,6,stone);
    put(30,b-1,83,26,38,2,plaster);
    put(39,b+2,35,20,40,11,gallery(35,20,11,7));
    put(38,b+1,37,22,51,3,stone);
    put(111,b+1,12,22,13,24,flute);
    put(110,b,14,24,37,3,plaster);
    stair(123,b+2,20,20,13,27,29);
    lamp(121,b+3,40);
    lamp(121,b+21,40);
    if(stage<4) {
      bed(77,b+3,28,6,40);
      plant(86,b+5,42,.83,"acacia");
    }
    if(stage<4)for (const x of [47,59,68])
      plant(x,b+18,54,.49+hash(x,b,4)*.45,x===59?"acacia":"palm");
    for(const x of [112,120])plant(x,b+4,40,.48,"flowers");
    for(const x of [97,106]) {
      plant(x,b+8,stage>=4?68:40,.79,x===97?"acacia":"palm");
      plant(x-3,b+4,stage>=4?68:40,.53,"bush");
    }
  }
  put(22,72,59,64,9,41,{...stone,left:westDoors});
  for(const y of [88,117]){
    put(20,y,2,3,9,33,flute);
    put(19.6,y-.42,2.8,3.84,42,2,carving);
    lamp(18.72,y+1.5,8);
  }
  put(20,89,2,30,44,4,carving);
  put(18,90,4,28,27,1.38,bronze);
  put(19,90.58,3,26.84,28.38,1.64,copper);
  cornice(22,72,59,64,50);
  for(let y=37;y<176;y+=16) {
    if(abs(y-104)<21)continue;
    plant(19,y,9,.87,y%3?"acacia":"palm");
    plant(25,y+2,9,.63,"flowers");
  }
}

function cascade({put,plant,lamp}) {
  const basin=(u,v)=>{
    const y=v-15,x=max(0,u-22),d=hypot(x,y);
    if(d>14.16)return;
    if(d>13.69)return "U";
    if(d>12.82)return "(";
    if(d>12)return "[";
    const foam=hash(floor(u*4),floor(v*4),6);
    if(u<5+foam*4 && abs(y)<10.4) return foam>.77?"Z":foam>.42?"|":"l";
    if(abs(sin(d*1.6))<.16 && foam>.68)return "|";
    return d>11?"I":foam>.79?"l":foam>.44?"K":"J";
  };
  put(125,89,37,30,13,1,{top:basin,detail:preserve});
  put(22,72,59,64,54,23,stone);
  put(21,71,60,66,77,1,plaster);
  put(79,89,46,30,13,64,stone);
  const course=(u,v)=>{
    const h=hash(floor(u*1.6),floor(v*5),82);
    if(min(v,18-v)<.54)return "I";
    if(u>50)return h<.26?"|":"l";
    return h<.06?"|":h<.42?"K":"J";
  };
  const fall=(u,k)=>{
    const x=u*3+.41*sin(k*.224+u*3.89),stream=hash(floor(x),0,73);
    const ripple=hash(floor(x*1.78),floor(k/2.65),9), mist=k>51+ripple*9;
    if(k<.86 || mist && stream+ripple>1.18)return "Z";
    if(k<3.6 || mist || stream>.85 && ripple>.43)return "|";
    return stream>.51?"l":stream>.25?"K":ripple>.67?"J":"I";
  };
  put(71,95,55,18,14,64,{top:course,side:()=> "k",end:fall,left:()=>"k",detail:preserve});
  for (const y of [86,113]) {
    put(75,y,50,9,13,55,stone);
    put(75,y,50,9,68,4,carving);
    put(74,y-.03,52,9,72,7,plaster);
    put(74,y+2,52,5,79,1.43,chalk);
    for(const x of [85,105,121]){
      put(x-1,y-.47,7,9.94,13,43,flute);
      put(x-1.42,y-.73,7.84,10.46,56,2,carving);
      put(x-.75,y-.39,6.5,9.78,58,22,stone);
      put(x-1.42,y-.83,7.84,10.66,80,1.97,chalk);
      lamp(x+2.4,y+4.5,81.97,.36);
    }
    bedOfReeds(y);
  }
  function bedOfReeds(y) {
    for(const x of [129,133,137])plant(x,y+3.62,13,.32,"bush");
  }
  for(const y of [94,114]){
    put(147,y-1.56,3.12,3.12,14,5.16,copper);
    put(146.69,y-1.87,3.74,3.74,19.16,.64,bronze);
    lamp(148.55,y,19.8,.35);
  }
}

function bestiary(ctx) {
  const {put,bed,cornice,plant,stage}=ctx;
  for (const y of [58,126]){
    put(39,y,73,24,40,24,gallery(73,24,24,12,true));
    cornice(39,y,73,24,64);
    for(let i=0;i<=6;i++) {
      const a=39+73*i/6;
      for(const b of [y-.37,y+24.37])put(a-.75,b-.51,1.5,1.02,40,24,flute);
    }
    if(stage<5)bed(57,y+4,21,7,68);
    for(const x of [102,94])plant(x,y+6,68,.47,"palm");
  }
  if(stage===4){
    put(22,72,50,64,78,34,gallery(50,64,34,14.75,true));
    cornice(22,72,50,64,112);
    for (const y of [72,130])plant(27,y,116,.52,"bush");
  }
}

function tower(ctx,x,y,z,top,w,tall) {
  const {put,boxes,cornice}=ctx;
  const h=top-30-z,r=w/2;
  put(x-r,y-r,w,w,z,h,stone);
  for(const dx of [-1,1])for (const dy of [-1,1]){
    const a=x+dx*r,b=y+dy*r;
    put(a-2.55,b-2.55,5.1,5.1,z,h*.46,plaster);
    put(a-2.07,b-2.07,4.14,4.14,z+h*.46,h*.54,flute);
    put(a-1.42,b-1.42,2.84,2.84,z+h,17,stone);
    put(a-1.78,b-1.78,3.56,3.56,z+h+17,1.69,bronze);
    pinnacle(boxes,a,b,z+h+18.69,1.79,8.1);
  }
  const face=(u,k)=>{
    const x=abs(u-r),hollow=abs(x-3.1);
    if(k<5 || k>h-7)return "V";
    if(hollow<.43)return "U";
    if(x<2.28 && k>12) {
      if(k%11<.58 || x<.27)return "T";
      return k%11<2.8?"-":x<1.67?"j":"k";
    }
    const chevron=(k+1.61*x)%9;
    if(k<35 && chevron<1.06)return chevron<.54?"*":"U";
    return x>.5*r? "V":"(";
  };
  const tympanum={top:()=>"(",side:face,end:face,detail:preserve,uplit:true};
  put(x-r,y-r-.33,w,w+.66,z,h,tympanum);
  put(x-r-.33,y-r,w+.66,w,z,h,tympanum);
  const level=z+h;
  cornice(x-r,y-r,w,w,level);
  put(x-r+1,y-r+1,w-2,w-2,level+4,21,gallery(w-2,w-2,21,8.3));
  cornice(x-r+.6,y-r+.6,w-1.2,w-1.2,level+25);
  const peak=tall?36:17;
  pinnacle(boxes,x,y,top-1,r+.69,peak,!tall);
  put(x-.64,y-.64,1.28,1.28,top+peak-2,7.1,bronze);
  put(x-1.19,y-1.19,2.38,2.38,top+peak+3.49,2.43,bulb);
}

function cathedral(ctx) {
  const {put,cornice,plant,bed}=ctx;
  // The great gate is cut through a deep lintel. Its two rose windows
  // finish separate elevations, with a short stone channel between.
  put(27,79,45,50,78,73,portal(true));
  put(20,79,7,50,78,73,portal());
  put(72,79,6,50,78,73,portal());
  for(const y of [68,129]){
    put(20,y,58,11,78,73,gallery(58,11,73,14.5));
    for(let i=0;i<=4;i++) {
      const x=20+i*14.5,b=y===68?y:y+11;
      put(x-1.92,b-1.92,3.84,3.84,78,69,flute);
      put(x-2.26,b-2.26,4.52,4.52,144,3,carving);
    }
    for(const x of [19.4,78.6]){
      put(x-2,y+1,4,9,78,68,flute);
      put(x-2.37,y+.61,4.74,9.78,146,5,carving);
    }
  }
  put(19,66,60,76,147,4,carving);
  cornice(18,66,62,76,151);
  put(20,68,58,72,155,2,plaster);
  for(const y of [52,133]){
    put(51,y,41,23,68,26,gallery(41,23,26,10));
    cornice(51,y,41,23,94);
    bed(53,y+2,36,6,98);
    plant(60,y+4,100,.68);
    plant(78,y+5,100,.52,"acacia");
    plant(85,y+4,100,.63);
  }
  tower(ctx,94,41,32,172,20,true);
  tower(ctx,143,43,32,102,15,false);
  tower(ctx,47,166,32,103,16,false);
  tower(ctx,24,48,9,104,14,false);
  bed(91,141,18,6,68);
  bed(97,59,13,7,68);
  // A stepped shoulder to the main tower, with hanging gardens to
  // soften its sheer outer wall at each setback.
  for (const [x,y,w,d,h] of [[68,33,15,18,107],[106,28,14,24,97],
    [103,36,10,14,141],[85,25,13,8,133]]) {
    put(x,y,w,d,32,h-36,buttress(w,d,h-36));
    cornice(x,y,w,d,h-4);
    plant(x+w*.49,y+d*.45,h,.78);
    plant(x+w*.34,y+d*.66,h,.42,"flowers");
  }
  for (const [x,y,w,d,h] of [[39,138,18,16,89],[49,140,18,13,114],
    [72,144,15,14,124],[84,140,9,15,96]]) {
    put(x,y,w,d,68,h-72,buttress(w,d,h-72));
    cornice(x,y,w,d,h-4);
    plant(x+w*.47,y+d*.42,h,.58,"palm");
    plant(x+w*.61,y+d*.66,h,.41,"bush");
  }
}

function crown({put,boxes,plant,bed}) {
  put(31,72,41,65,157,3,carving);
  put(30.3,71,42.4,67,160,1.77,chalk);
  put(33,74,37,61,161.77,1.23,{...stone,top:(u,v)=>{
    const edge=min(u,v,37-u,61-v);
    if(edge<.72)return "V";
    if(edge<1.87)return "k";
    if(edge<2.38)return "]";
    if(edge<3.07)return "l";
    const p=(floor(v/4)&1)*3+u;
    return p%6<.11 || v%4<.11?"^":hash(floor(p/6),floor(v/4),7)>.81?"&":"*";
  }});
  for (const x of [22.3,75.8]) {
    bed(x-2.63,73,5.26,61,157,"bush");
    for(const y of [73,85,103,119,134])plant(x,y,159,.32,y===103?"acacia":"palm");
  }
  for(const y of [68,140])for(const x of [28,38,48,58,68])
    plant(x,y,157,.32,"flowers");
  boxes.push(stoneBoar(51,102,163));
}

export function greatWork(stage=6) {
  const n=phase(stage);
  if(!stages[n]){
    const ctx=builder(n);
    [site,plaza,gardens,cascade,bestiary,cathedral,crown].slice(0,n+1).forEach(fn=>fn(ctx));
    if(n<6)construction(ctx);
    // This landmark has no tenant marks. Avoid baking a second full
    // raster just to look for mark sockets on all thirteen rows.
    const {boxes}=ctx,name="great-work-"+n,hub=104,footprint=[13,13];
    const {rows,anchor}=render(boxes,{hub});
    const sprite=defineSprite({name,rows,anchor,footprint,tags:["civic","great-work"]});
    RECIPES.set(sprite,{boxes,name,hub,footprint,extent:[],stamps:[]});
    PLANS.push({name,footprint,boxes});
    stages[n]=sprite;
  }
  return stages[n];
}
