// Public motor court. The street simulation owns every car, including
// those at rest. Only the bitumen, gates and fixed fittings live here.
import { renderRecipe, solidSprite } from "./buildings.js";
import { defineSprite } from "./format.js";
import { buildingView } from "./building-view.js";
import { RECIPES } from "./solid.js";
import { hash } from "./terrain.js";
import { bayRows, courtInset } from "../parking-layout.js";
import { yard, brass, copper, dark, frac, gold, iron, nickel,
  patina, pewter, steel, stone } from "./utility-detail.js";

const {abs,floor,hypot,min,sin}=Math;
const floorZ=.4, pitch=.59*16, first=.41*16, start=first-pitch*.5;
const last=start+4*pitch, throat=16.4;

function pavement(x,y){
  const a=min(x,48-x),d=abs(x-24),dist=min(a,y);
  const grit=hash(floor(x*4),floor(y*4),531);
  const old=hash(floor(x*1.3),floor(y*1.3),811);
  const wear=grit*.61+old*.39;
  // Broken concrete at the street, leaving a single wide carriage cut.
  if(y>last+.3&&a<throat){
    const joint=frac(x/3.72)<.044 || frac((y-last)*.362)<.045;
    if(a>throat-.52 || y<last+.86)return wear<.12?"Q":"&";
    return joint?"Q":wear>.83?"R":wear<.15?"^":"4";
  }
  if(dist<1.34)return wear<.18?"T":"%";
  const line=()=>wear<.077?"3":wear<.19?"S":"v";
  // The bays are .59 tile apart. Tee ends at the aisle leave each
  // mouth open, with a little paint lost where the wheels cross it.
  if(a<throat && y>start-.34 && y<last+.34){
    const dy=abs(frac((y-start)/pitch+.5)-.5)*pitch;
    if(dy<.305 || (dy<1.18&&a>throat-.57))return line();
    if(a<2.01)return wear<.3?"^":"S";
  }
  if(d<.225 && y>5.12 && y<44.19 && y%5.2<2.68 && wear>.11)return wear<.29?"[":"]";
  if(y>45.43 && y<46.04 && x>24.72 && x<31.4)return line();
  // Half-round drain grates at the ends of the crossfall.
  if(a>16.71&&a<18.16 && (abs(y-5.57)<1.17 || abs(y-40.9)<1.17)){
    if(a<16.91 || a>17.96)return ";";
    return frac(y*2.17)<.48?"1":"_";
  }
  // Two directions of tyre polish, damp oil spots and trowelled repairs.
  const centre=frac((y-start)/pitch)-.5, bay=floor((y-start)/pitch);
  const patch=hash(bay,x<24?1:2,37);
  const u=a-7.17+sin(bay*21+x*.11);
  if(y>start&&y<last&&a<throat && u*u+centre*centre*138<patch*2.2+grit*.67-.6)
    return wear>.64?"%":wear<.22?"1":">";
  const wheel=a<throat ? abs(abs(centre)*pitch-1.68) : abs(abs(d-3.11)-1.59);
  const repair=abs(y-27.13+x*.16+sin(x*.53)*.45);
  if(repair<.124 && x>11&&x<34)return "1";
  if(repair<1.73 && x>13&&x<32)return wear<.16?"2":"?";
  if(wheel<.45+old*.18 && wear>.41)return wear>.74?"%":"2";
  if(grit<.021)return "1";
  if(grit>.978)return "4";
  return wear<.23 || dist<2.49?">":"3";
}

// Cool seal coat, paired yellow end marks and a chequered threshold.
// The same joints, tyre paths and stall mouths serve both motor courts.
function visitorPavement(x,y){
  const key=pavement(x,y),a=min(x,48-x);
  if(a>throat&&y>46.57&&y<47.63){
    const i=floor((x-throat)/1.52);
    return (i+floor((y-46.57)*1.89))%2?"S":"2";
  }
  if(a>12.78&&a<throat&&y>start&&y<last){
    const dy=abs(frac((y-start)/pitch+.5)-.5)*pitch;
    if(dy>.55&&dy<.97 || a>throat-.56&&dy>1.14&&dy<2.17)return "]";
  }
  return key==="3"?";":key===">"?"?":key==="2"?":":key;
}

function stops({put}){
  for(const x of [3.37,43.39])for(let row=0;row<4;row++){
    const y=first+row*pitch;
    const top=(u,v)=>{
      const f=min(v,5.34-v);
      if(hypot(u-.62,f-.49)<.18)return "_";
      if(f<.94)return f<.17?"[":"]";
      return u<.17 || u>1.07?"&":"(";
    };
    put(x,y-2.67,1.24,5.34,floorZ,.84,{...pewter,top});
  }
}

// A single low iron rail, with milk glass lamps let into the piers.
function perimeter({put,drum}){
  function edge(x,y,span,across){
    const w=across?1.01:span,d=across?span:1.01;
    const stoneCap=(u,v)=>frac((across?v:u)/3.14)<.065?"%":"&";
    put(x,y,w,d,floorZ,.81,{...steel,top:stoneCap});
    put(x+(across ? .34:0),y+(across?0:.34),across ? .33:span,across?span:.33,2.32,.37,iron);
    for(let i=1;i<12;i++){
      const k=span*i/12;
      put(x+(across ? .32:k),y+(across?k:.32),.37,.37,1.21,1.13,steel);
    }
  }
  edge(.47,.37,46.06,false);
  for(const x of [.43,46.56])edge(x,1.44,37.92,true);
  for(const x of [1.16,46.84])for(const y of [1.21,20.72,39.06]){
    put(x-.91,y-.91,1.82,1.82,.4,2.81,steel);
    put(x-1.04,y-1.04,2.08,2.08,3.21,.49,brass);
    if(y<2 || y>34){
      drum(x,y,.76,3.7,1.37,() => "-");
      drum(x,y,.89,5.07,.56,patina,1,.48);
    }
  }
}

// A fluted ticket office, with a walk-up window, a pair of brass
// writing shelves and a ribbed, cantilevered copper sunshade.
function office({put,drum}){
  const x=3.53,y=40.98,w=7.66,d=5.54;
  put(x-.55,y-.44,w+1.1,d+.88,.4,.78,pewter);
  const lower=span=>(u,k)=>{
    if(k<.41 || k>3.87)return "j";
    if(k<.71 || k>3.51)return "]";
    if(abs(u-span*.5)<span*.29 && k>1 && k<3.18){
      return u%.72<.13?"k":"j";
    }
    return frac(u/1.17)<.13?"k":"l";
  };
  put(x,y,w,d,1.18,4.27,{...copper,side:lower(w),end:lower(d)});
  put(x-.28,y-.23,w+.93,d+.46,5.45,.55,brass);
  const glass=span=>(u,k)=>{
    const a=min(u,span-u),bar=abs(frac(u*3/span+.5)-.5);
    if(a<.34 || k<.42 || k>5.4)return "j";
    if(bar<.057 || abs(k-1.54)<.14)return "_";
    if(k<1.62)return bar<.17?"V":"-";
    if(k>4.63 && bar>.19)return "T";
    return u<span*.34?"=":bar<.14?"H":"-";
  };
  put(x+.11,y+.12,w-.22,d-.24,6,5.81,{...copper,side:glass(w-.22),end:glass(d-.24),uplit:true});
  for(const a of [x-.12,x+w-.42])for(const b of [y-.14,y+d-.43]){
    put(a,b,.54,.57,1.27,10.56,stone);
  }
  put(x+w-.09,y+.84,1.66,d-1.68,5.53,.46,stone);
  put(x+.92,y+d-.12,w-1.84,1.09,5.52,.46,stone);
  // A printed rate card on a navy enamel frame.
  const card=(u,k)=>u<.19 || u>1.49 || k<.21 || k>2.37?"_":
    k<.88?"~":k%.53<.17?"Q":"v";
  put(x+w-.07,y+1.17,.26,1.69,6.31,2.59,{...steel,end:card});
  put(x-.68,y-.68,w+1.95,d+1.36,11.81,.66,brass);
  put(x-.79,y-.77,w+2.15,d+1.54,12.47,.85,copper);
  put(x-.54,y-.51,w+1.66,d+1.02,13.32,.46,stone);
  put(x-.38,y-.28,w+1.34,d+.56,13.78,.64,{...copper,top:(u,v)=>u%1.46<.14?"k":"l"});
  put(x+.16,y+.18,w-.32,d-.36,14.42,.47,copper);
  drum(x+1.73,y+1.47,.87,14.89,.7,dark);
  drum(x+1.73,y+1.47,1.08,15.59,.44,nickel,1,.58);
}

// A porcelain roundel on a turned cast-iron post. The letter reads
// upright from all four approaches, like a petrol station globe.
function roundel({put,drum},x,y,z,s,post=s){
  const base=z-8.31*s-floorZ;
  drum(x,y,1.96*post,floorZ,.23*base,nickel);
  drum(x,y,1.35*post,floorZ+.23*base,.48*base,patina,1,.67);
  drum(x,y,.76*post,floorZ+.71*base,.4*base,dark);
  drum(x,y,.98*post,floorZ+.67*base,.49*post,gold);
  const trace=(h,Y)=>{
    const u=(h-x+y)*2/s,v=(Y-x-y+z)/s,r=hypot(u,v);
    if(r>8.48)return;
    let key;
    if(r>8.06)key="_";
    else if(r>7.42)key=u+v<0?"V":"[";
    else if(r>6.87)key="-";
    else if(r>6.31)key="j";
    else {
      const bowl=hypot(u-.51,v+1.47);
      const stem=u> -2.92&&u< -1.05&&abs(v)<4.55;
      const loop=u>=.51?bowl<3.07&&bowl>1.24:
        u> -1.42 && (abs(v+3.62)<.93 || abs(v-.68)<.93);
      key=stem||loop?"9":v< -3.56?"k":"j";
    }
    return {key,face:2,depth:Y+3*(z+(1-v)*s),light:.59-u*.012};
  };
  put(x-2.25*s,y-2.25*s,4.5*s,4.5*s,z-8.5*s,18*s,{trace});
}

function entrance({put,drum,shrub}){
  for(const x of [15.54,32.46]){
    put(x-.79,42.77,1.58,2.09,.4,1.23,steel);
    const stripe=(u,k)=>k<.54?"j":k<1.71?"-":k<2.25?"[":k>4.2?"_":"k";
    put(x-.67,43.09,1.34,1.46,1.63,5.13,{...copper,side:stripe,end:stripe});
    put(x-.74,43.02,1.48,1.59,6.76,.49,brass);
    // Brass corner guards at the gate.
    drum(x,46.76,.59,.4,2.34,dark);
    drum(x,46.76,.63,2.74,.54,gold);
  }
  for(const x of [42.01,45.21]){
    put(x-1.34,42.64,2.68,3.23,.4,1.41,stone);
    shrub(x,44.3,1.62);
  }
}

// A private drive with a pair of poured wheel strips, gravel down
// the middle, edging bricks and a narrow bed of flowering begonias.
function driveway(x,y){
  const grit=hash(floor(x*2.5),floor(y*2.5),392);
  const d=abs(x-8),edge=min(x,16-x,y);
  if(edge<2.33){
    if(edge<.32 || edge>2.02)return "Q";
    const seam=frac((d>8-y?y:x)/2.14+(edge<1?0:.5));
    if(seam<.09 || abs(edge-1.16)<.097)return "U";
    return grit>.63?"$":"#";
  }
  if(y<3.4 || y>14.72)return grit<.12?"4":"*";
  if(abs(d-2.14)<1.55){
    if(frac(y/3.67)<.033)return "Q";
    if(abs(d-1.8)<.64 && grit<.69)return "4";
    return grit>.96?"4":"*";
  }
  return grit<.23?"Q":grit<.94?"R":"S";
}

function home({put,drum}){
  put(5.32,1.7,5.36,1.11,floorZ,.86,pewter);
  roundel({put,drum},1.5,3,6,.5);
  for(const x of [1.27,14.73]){
    put(x-.89,4.94,1.78,7.79,floorZ,.54,stone);
    for(let i=0;i<5;i++){
      const y=5.73+i*1.54;
      drum(x,y,.86,.92,1.24,"acde",1,1,true);
      drum(x+sin(i*5)*.47,y+.19,.34,1.92,.61,i%2?"~$":"Vv",1,1,true);
    }
  }
}

// Five head-in spaces, all entered directly from the long edge
// at b=16. The strip rotates as one rectangular plan about [24,8].
const stripPitch=.58*16, stripFirst=.34*16;
function stripSurface(x,y){
  const u=frac((x-stripFirst)/stripPitch+.5),d=abs(u-.5)*stripPitch;
  const edge=min(x,48-x), grit=hash(floor(x*4),floor(y*4),152);
  const wear=.59*grit+.41*hash(floor(x*1.76),floor(y*1.76),82);
  if(y<1.21)return x%2.72<.14?"Q":wear>.41?"R":"S";
  // Ribbed iron grates at the foot of the third and fourth dividers.
  if(y>14.91){
    if(y>15.87)return "1";
    if(abs(abs(x-24)-stripPitch*.5)<1.38)
      return y<15.09 || y>15.72?";":frac(x*2.13)<.54?"1":"&";
    return frac(x/2.17)<.061?"1":wear>.69?"^":"2";
  }
  if(edge<.47)return wear>.59?"R":"&";
  // Narrow cream enamel lines with yellow end caps and turning wear.
  if(y<14.36 && (d>stripPitch*.5-.32 || y>13.72 && d>3.26 || y<1.87)){
    if(wear<.077)return "3";
    return y>13.72?"]":wear<.23?"S":"v";
  }
  if(edge<1.43)return "2";
  const bay=floor((x-stripFirst)/stripPitch+.5);
  const patch=hash(bay,2,38);
  const oil=(u-.47)*stripPitch+sin(bay*7.2)*.66;
  if(oil*oil+(y-5.87)**2<patch*1.87+grit*.64-.45)return grit>.74?"2":"<";
  if(abs(d-1.69)<.57 && wear>.38)return wear>.83?"%":"2";
  const crack=abs(x-27.41+.27*y+.43*sin(y*1.62));
  if(crack<.14&&y<8.46)return "1";
  if(grit<.02)return "1";
  if(grit>.973)return "4";
  return wear<.18 || y<2.71?">":"3";
}

// Die-cast coin meter with an arched dial, a brass winding handle
// and a little glass pane over the red expiry flag.
function meter({put,drum},x,y=1.7,across=false){
  drum(x,y,.74,floorZ,.58,nickel);
  drum(x,y,.33,.98,4.37,dark);
  drum(x,y,.48,4.89,.46,gold);
  const dial=(u,k)=>{
    if(k>2.42)return min(u,1.94-u)<.38?"j":"k";
    if(k>2.03)return "[";
    const d=hypot(u-.97,k-1.66);
    if(k>1.69 || d>.88)return "j";
    if(d>.69)return "V";
    if(abs(u-.57-k*.24)<.096)return "_";
    return u>1.32?"~":u<.54?"=":"-";
  };
  const rim=(u,k)=>k<.26?"V":k<1.93?"k":k<2.3?"[":"j";
  if(across)put(x-.52,y-.97,1.04,1.94,5.35,3.37,{...copper,side:rim,end:dial,left:dial});
  else put(x-.97,y-.52,1.94,1.04,5.35,3.37,{...copper,side:dial,back:dial,end:rim});
  drum(x,y,.93,8.72,.84,patina,1,1,true);
  if(across)put(x+(x<24?.52:-.76),y-.45,.24,.91,5.77,.39,brass);
  else put(x-.45,y+.52,.91,.24,5.77,.39,brass);
}

// An attendant's circular kiosk with a waist-high brass shelf, curved
// leaded windows and a fluted enamel canopy over the whole counter.
function pavilion({drum}){
  const x=8.08,y=43.9;
  drum(x,y,3.43,floorZ,.87,nickel);
  drum(x,y,2.86,1.27,4.41,(cap,l,t,z,k)=>{
    if(k<.33||k>3.89)return "T";
    if(k<.88||k>3.4)return "~";
    return abs(sin(t*12))<.23?"U":l>.63?"v":l>.32?"V":"U";
  });
  drum(x,y,3.29,5.68,.35,dark);
  drum(x,y,3.33,6.03,.41,gold);
  drum(x,y,2.74,6.44,5.23,(cap,l,t,z,k)=>{
    const pane=frac(t*6/Math.PI);
    if(k<.36||k>4.89||pane<.106)return "_";
    if(pane<.19||abs(k-1.61)<.12)return "]";
    if(k<1.61)return "-";
    if(pane<.39)return "H";
    return frac(t*.72)<.27?"=":k>4.16?"T":"-";
  });
  drum(x,y,3.91,11.67,.36,dark);
  drum(x,y,3.98,12.03,1.41,(cap,l,t,z,k)=>{
    if(k<.25||k>1.13)return "V";
    return abs(sin(t*15))<.36?"-":")";
  });
  drum(x,y,3.98,13.44,2.36,(cap,l,t)=>{
    const seam=sin(t*9);
    if(abs(seam)<.11)return "V";
    return l>.65?"$":l>.33?"~":")";
  },1,.64);
  drum(x,y,2.64,15.8,.47,gold);
  drum(x,y,2.34,16.27,.78,"!)~$");
  drum(x,y,1.47,17.05,.37,gold);
  drum(x,y,1.08,17.42,1.38,()=>"-");
  drum(x,y,1.21,18.8,.71,gold,1,1,true);
}

// Each panel is lettered in enamel on both approaches. Keep the face
// square to the camera like the porcelain P, including on quarter turns.
const publicLetters=[
  "##. #.# ##. #.. ### .##",
  "#.# #.# #.# #.. .#. #..",
  "##. #.# ##. #.. .#. #..",
  "#.. #.# #.# #.. .#. #..",
  "#.. ### ##. ### ### .##"
];
function publicSign({put,drum}){
  const x=38,y=44.5,z=16.5;
  drum(x,y,2.09,floorZ,.76,nickel);
  drum(x,y,1.48,1.16,3.54,dark,1,.67);
  drum(x,y,.78,4.7,3.17,dark);
  for(const c of [3.75,4.57,6.61])drum(x,y,1.1,c,.4,gold);
  const trace=(h,Y)=>{
    const u=(h-x+y)*2,v=Y-x-y+z,d=abs(u);
    const r=hypot(u,v-1.18);
    let key;
    if(v< -5.6&&v> -14.5&&d<13.5){
      const rim=min(13.5-d,v+14.5,-5.6-v);
      if(rim<.5)return;
      if(rim<1.27)key=u<0?"V":"]";
      else key=publicLetters[floor(v+12.5)]?.[floor(u+11.5)]==="#"?"9":")";
    }else if(r<8.34){
      const bowl=hypot(u-.48,v+.48);
      const stem=u> -3.05&&u< -1.05&&v> -3.63&&v<5.83;
      const loop=u>.48?bowl<3.12&&bowl>1.17:
        u> -1.42&&(abs(v+2.62)<1.01||abs(v-1.67)<1.01);
      if(r>7.88)key="_";
      else if(r>7.22)key=v+u<0?"V":"[";
      else if(r>6.49)key="-";
      else key=stem||loop?"9":v< -2?":":"_";
    }else if(v> -4.6&&v<3.42&&d<13.8-1.86*floor((v+4.6)/2.7)){
      // Three brass speed lines, stepped back towards the shaft.
      const row=frac((v+4.6)/2.7);
      key=row<.23?"V":row<.61?"]":row<.84?"[":"_";
    }else return;
    return {key,face:2,depth:Y+3*(z-v+.6),light:.56-u*.008};
  };
  put(x-3.5,y-3.5,7,7,z-9.75,24.5,{trace});
}

// A bit for each camera angle in which the fitting stands between
// the viewer and its neighbouring car, in local quarter-turn order.
function foreground(ctx,above=0){
  return (mask,draw)=>{
    const first=ctx.boxes.length;
    draw();
    for(let j=first;j<ctx.boxes.length;j++){
      if(ctx.boxes[j].c0>above)ctx.boxes[j].frontMask=mask;
    }
  };
}

function strip(ctx,residential){
  const {put,drum}=ctx,inFront=foreground(ctx);
  inFront(0b0110,()=>put(.27,.11,47.46,.72,floorZ,.64,{...steel,top:x=>x%3.1<.16?"Q":"&"}));
  for(let i=0;i<5;i++){
    const x=stripFirst+stripPitch*i;
    const cap=(u,v)=>{
      const f=min(u,5.04-u);
      if(hypot(f-.51,v-.53)<.17)return "_";
      if(f<.83)return f<.21?"[":"]";
      return v>.86?"&":"(";
    };
    put(x-2.52,1.83,5.04,1.06,floorZ,.83,{...pewter,top:cap});
    if (!residential) inFront(0b0110,()=>meter(ctx,x-3.77));
  }
  // A continuous brick planter and gilt rail mark the private row.
  // Keep it behind the wheel stops, clear of the reversing cars.
  if (residential) inFront(0b0110,()=>{
    const brick=(u,k)=>k%1.12<.1 || frac((u+floor(k/1.12)*1.3)/2.6)<.06 ? "Q" : "$";
    put(.5,.12,47,1.32,1.04,2.34,{...stone,side:brick,back:brick});
    put(.4,.04,47.2,1.54,3.38,.4,stone);
    for(let j=0;j<25;j++){
      const x=1.4+1.88*j;
      drum(x,1,.97,3.78,1.64+sin(j)*.35,"acde",1,1,true);
      drum(x+.36,.94,.42,5+sin(j)*.35,.74,j%3?"~$":"Vv",1,1,true);
    }
    for(let j=0;j<=5;j++){
      const x=.8+stripPitch*j;
      put(x-.53,.23,1.06,1.14,3.78,2.52,patina);
      drum(x,.8,.75,6.3,.7,gold,1,1,true);
    }
    put(.8,.65,46.4,.34,5.88,.34,brass);
  });
  // The pole stands outside the first bay. Its enamel face is above the
  // adjacent saloon roofs even in a fully occupied row on the far side.
  inFront(0b1100,()=>{
    roundel(ctx,1.5,8.5,24.5,.64,.47);
    for(const z of [5.34,6.14,15.52,16.32])drum(1.5,8.5,.63,z,.43,gold);
  });
  for(const y of [2.18,12.89])inFront(y<8?0b0010:0b0001,()=>{
    drum(46.61,y,.96,floorZ,.73,nickel);
    drum(46.61,y,.67,1.13,2.07,patina);
    drum(46.61,y,.78,3.2,.53,gold);
    drum(46.61,y,.63,3.73,1.06,()=>"-");
    drum(46.61,y,.74,4.79,.44,dark,1,.61);
  });
}

// Cut the low iron railing wherever a street or another lot joins the
// drive. Each street gets a chequered threshold and two striped posts.
function joinedCourt(ctx,publicLot,court,openings) {
  const {put,drum,shrub}=ctx, inFront=foreground(ctx,floorZ);
  const rows=bayRows(court).map(t=>16*t), x0=16*courtInset, pitch=rows[1]-rows[0];
  const edge=(x,y,w,d)=>{
    put(x,y,w,d,floorZ,.84,pewter);
    put(x+.25,y+.25,w-.5,d-.5,2,.38,iron);
    for(let k=0;k<5;k++){
      const a=x+.6+(w-1.2)*k/4,b=y+.6+(d-1.2)*k/4;
      drum(a,b,.49,1.24,1.37,dark);
      drum(a,b,.61,2.61,.27,gold);
      if(k===0 || k===4) {
        drum(a,b,.57,2.88,1.29,()=>"-");
        drum(a,b,.66,4.17,.56,patina,1,.57);
      }
    }
  };
  const [front,left,back,right]=[0,3,6,9].map(shift=>(court.edges>>shift)&7);
  const hedge=openings===2 && !front && !left && !right;
  for(let side=0;side<4;side++){
    const across=!(side&1),far=side===0 || side===3;
    const cut=((openings|court.edges)>>(3*side))&7, gates=(openings>>(3*side))&7;
    const line=far?46.58:.22, post=far?47.27:.73;
    for(let k=0;k<3;){
      if(cut&(1<<k)){
        if(gates&(1<<k))inFront([0b1001,0b1100,0b0110,0b0011][side],()=>{
          for(const p of [16*k+.93,16*k+15.07]){
            const x=across?p:post,y=across?post:p;
            drum(x,y,.65,.4,1.22,patina);
            drum(x,y,.47,1.62,3.34,(cap,l,t,z,k)=>k%1.5<.7?"[":"j");
            drum(x,y,.56,4.96,.69,()=>"-");
            drum(x,y,.61,5.65,.48,gold,1,.54);
          }
        });
        k++;
      }else{
        const start=k;
        while(k<3 && !(cut&(1<<k))) k++;
        if(hedge && !side && !start) continue;
        const a=start*16+1.34,span=(k-start)*16-2.68;
        if(across)edge(a,line,span,1.2);
        else edge(line,a,1.2,span);
      }
    }
  }
  if(openings)inFront(0b1001,()=>roundel(ctx,41.05,38.4,17.6,.86,.32));
  if(hedge){
    put(2.8,46.45,11.96,1.48,floorZ,1.32,stone);
    for(let k=0;k<7;k++)shrub(3.79+1.62*k,47.18,.76);
  }
  for (const x of [x0-5.8,48-x0+5.8]) {
    for (const y of rows) {
      put(x-.48,y-2.28,.96,4.56,floorZ,.73,{...pewter,top:(u,v)=>v<.81 || v>3.75?"]":"&"});
    }
    if(publicLot) for (const y of [rows[0]+pitch/2,24,rows.at(-1)-pitch/2])
      inFront(x<24?0b1100:0b0011,()=>meter(ctx,x,y,true));
  }
  ctx.boxes[0].faces.top=(x,y)=>{
    const a=min(x,48-x),b=min(y,48-y), grit=hash(floor(x*4),floor(y*4),531);
    const wear=grit*.55+.45*hash(floor(x*1.6),floor(y*1.6),311);
    const paint=wear<.14?"3":wear>.61?"v":"S";
    if(a>7.72 && a<19.69 && b>rows[0]-pitch/2-.26) {
      const u=abs(frac((y-rows[0])/pitch+.5)-.5)*pitch;
      if(u>pitch/2-.24 || a<8.2)return paint;
      if(a>19.08 && u>pitch/2-1.12)return publicLot?"]":paint;
      if(publicLot && u>2.53 && u<2.8 && a>14.44)return "]";
      if((a-x0+2)**2+u*u<grit*2.56)return wear<.4?"1":">";
      if(abs(u-1.56)<.41 && wear<.73)return "2";
    }
    // One lane per lot. Paint half the dashed yellow line on each side
    // of a shared boundary, in phase even when the next lot is rotated.
    if((a<.4 && ((x<24?left:right)&(1<<floor(y/16))) && abs(y%8-4)<2.48) ||
       (b<.4 && ((y<24?back:front)&(1<<floor(x/16))) && abs(x%8-4)<2.48))return "]";
    if(a>18.89 && a<20.32 && b>17.12 && b<19.58)return frac(y*1.83)<.47?"1":"_";
    if(openings && min(a,b)<1.74 && min(a,b)>.51){
      const face=a<b ? (x<24 ? 1 : 3) : (y<24 ? 2 : 0), t=a<b?y:x;
      if((openings&(1<<(3*face+floor(t/16)))) && abs(t%16-8)<6.34)
        return (floor(t/1.53)+floor((min(a,b)-.51)*1.62))%2?"S":"2";
    }
    if(a<.38 || b<.38)return wear<.6?"2":"?";
    if(grit<.023)return "1";
    if(grit>.973)return "4";
    return wear<.21?">":publicLot?";":"3";
  };
}

const cache=new Map();
export function parkingSprite(kind,court){
  const openings=court?.openings ?? (court?.parent ? 0 : 2);
  const suffix=court ? `-${bayRows(court).length}-${openings}-${court.edges}` : "";
  const key=kind+suffix;
  if(cache.has(key))return cache.get(key);
  const privateDrive=kind==="parkingSpot",row=kind==="parkingStrip" || kind==="residentStrip",publicLot=kind==="publicParking";
  const width=privateDrive?1:3,depth=row?1:width,ctx=yard(width*16);
  Object.assign(ctx.boxes[0],{b1:depth*16,c1:floorZ,
    faces:{...iron,top:privateDrive?driveway:row?stripSurface:publicLot?visitorPavement:pavement}});
  if(privateDrive)home(ctx);
  else if(row)strip(ctx,kind==="residentStrip");
  else if(court)joinedCourt(ctx,publicLot,court,openings);
  else{
    stops(ctx);
    perimeter(ctx);
    if(publicLot){
      // The plinths sit behind the low rail and flower boxes.
      const inFront=foreground(ctx,floorZ);
      inFront(0b1001,()=>{pavilion(ctx);publicSign(ctx);});
      for(const x of [2.39,45.61])for(const i of [1,3]){
        inFront(x<24?0b1100:0b0011,()=>meter(ctx,x,start+i*pitch,true));
      }
    }else{
      office(ctx);
      roundel(ctx,38.36,45.62,12.1,.96);
    }
    entrance(ctx);
  }
  const name=`civic-${kind}-${width}x${depth}${suffix}`;
  const hub=row?[width*8,depth*8]:width*8;
  const site=solidSprite(name,ctx.boxes,{hub,footprint:[width,depth],tags:["civic","parking"]});
  cache.set(key,site);
  return site;
}

// Redraw only the near fittings over the street layer. The blank
// extents reserve the full site's crop at every scale and orientation.
const fronts=new Map();
export function parkingFront(sprite,turns=0){
  if(!sprite || !sprite.tags?.includes("parking"))return null;
  const t=turns&3,name=sprite.name+"-front-"+t;
  if(fronts.has(name))return fronts.get(name);
  const plan=RECIPES.get(sprite);
  const parts=plan.boxes.filter(p=>p.frontMask & (1<<t));
  if(!parts.length)return null;
  const extent=plan.boxes.map(p=>({...p,faces:{}}));
  const footprint=sprite.footprint;
  const source={name,boxes:parts,extent,hub:plan.hub,footprint,stamps:[]};
  const {rows,anchor}=renderRecipe(source);
  const face=defineSprite({name,rows,anchor,footprint,tags:["civic","parking-front"]});
  RECIPES.set(face,source);
  const view=buildingView(face,t);
  fronts.set(name,view);
  return view;
}
