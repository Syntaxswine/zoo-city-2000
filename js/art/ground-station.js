// Three through tiles, one continuous platform. The rail bed and all
// rolling stock are separate, as at the historic one-tile stops.
import { solidSprite } from "./buildings.js";
import { box,flatSkin } from "./solid.js";
import { vault,turned } from "./foundry-detail.js";
import { hash } from "./terrain.js";
import { brass,copper,dark,frac,gold,iron,lamp,patina,pewter,preserve,
  steel,stone,timber,tone } from "./utility-detail.js";

const {abs,atan2,floor,hypot,min,sin}=Math;
const deck=1.6,cache=new Map();
const lacquer={...flatSkin("~",")",","),detail:preserve};

// u is always across the platform away from the rails, v along its
// length. Transpose the materials and dimensions together for E–W.
function plan(ew,wine){
  const boxes=[];
  function put(u,v,w,d,z,h,skin){
    const p=ew?box(v,v+d,u,u+w,z,z+h,{
      ...skin,side:skin.end,end:skin.side,left:skin.back,back:skin.left,
      top:skin.top&&((x,y,i,j)=>skin.top(y,x,i,j))
    }):box(u,u+w,v,v+d,z,z+h,skin);
    boxes.push(p);
    return p;
  }
  function drum(u,v,r,z,h,ramp,start=1,end=1,cap=false){
    const p=put(u-r,v-r,2*r,2*r,z,h,{});
    p.faces.trace=turned(p,(lid,l)=>tone(ramp,lid ? .86:l),start,end,cap);
  }
  return {boxes,put,drum,ew,wine,enamel:wine?lacquer:copper};
}

function paving({put}){
  const top=(u,v)=>{
    const speck=hash(floor(u*5),floor(v*5),371);
    const joint=frac(v/2.4);
    if(u<.83){
      if(joint<.05)return "Q";
      if(u<.18)return "V";
      return speck<.13?"S":"v";
    }
    if(u<1.14)return speck<.15?"[":"]";
    if(u>4.46)return joint<.06?"Q":"R";
    const row=floor((u-1.14)/1.14);
    if(frac((u-1.14)/1.14)<.075 || frac(joint+row*.5)<.056)return "R";
    if(speck<.055)return "O";
    return speck>.93?"(":"S";
  };
  const riser=(v,k)=>k<.35?"V":k>1.24?"%":v%2.4<.13?"Q":"U";
  put(11.2,0,4.8,48,0,deck,{...pewter,top,end:riser,left:riser});
}

// A gilded double-faced clock at ten past ten. A square plan keeps
// the dial facing the viewer as the station rotates around it.
function dial({put,ew,wine}){
  const x=ew?12:13.5,y=ew?13.5:12;
  const traceAt=scale=>(h,Y)=>{
    const u=2*(h-x+y),v=Y-x-y+23.5,r=hypot(u,v);
    if(r>4.55)return;
    let key;
    if(r>4.13)key=wine?",":"j";
    else if(r>3.82+(scale===1 ? .21:0))key=u+v<0?"V":"[";
    else if(r>3.45)key="-";
    else if(r>3.12)key="_";
    else if(scale===1)key=r<.46||v===-1&&(abs(u)===1||u===2)?"<":"v";
    else if(r<.46||u>0&&r<2.78&&abs(v+.57*u)<.26 ||
      u<=0&&r<2.16&&abs(v-.57*u)<.33)key="<";
    else if(r>2.39&&abs(sin(atan2(v,u)*6))<.36)key="r";
    else key="v";
    return {depth:Y+3*(24.1-v),key,face:2,light:.6-u*.023};
  };
  put(12.35,10.85,2.3,2.3,18.81,9.28,{trace:traceAt(1),traceAt});
}

function ticketOffice(ctx){
  const {put,drum,enamel}=ctx;
  const tile=(v,k)=>{
    if(k<.46||k>3.29)return "T";
    if(k<.76||k>3.02)return "[";
    return frac(v/.87)<.19?"U":"V";
  };
  put(12.43,7.81,3.32,8.38,deck,3.84,{...stone,end:tile,left:tile});
  put(12.06,7.62,3.93,8.76,5.44,.53,brass);
  const windows=(v,k)=>{
    const gap=min(v,8.26-v),pane=frac(v/2.065);
    if(gap<.29||k<.26||k>5.68||pane<.092)return "_";
    if(abs(k-1.64)<.14||pane<.15)return "[";
    if(k<1.64)return "-";
    if(gap>2.12&&gap<3.78&&k>4.01)return "r";
    return pane<.35?"H":v<2||v>6.27?"=":"-";
  };
  const end=(u,k)=>abs(u-1.62)<.15||k<.4||k>5.62?"j":k<1.69?"-":"=";
  put(12.45,7.87,3.26,8.26,5.97,6.04,{...steel,side:end,back:end,end:windows,left:windows,uplit:true});
  for(const v of [7.65,15.81])for(const u of [12.23,15.38]){
    put(u,v,.54,.54,deck,10.48,enamel);
    put(u-.06,v-.06,.66,.66,10.86,.75,brass);
  }
  // The projecting cornice steps back to the little clock tower.
  put(11.61,7.36,4.38,9.28,12.01,.88,enamel);
  put(11.43,7.23,4.56,9.54,12.89,.5,brass);
  put(11.66,7.44,4.31,9.12,13.39,.85,enamel);
  for(let i=0;i<3;i++){
    put(11.78+.23*i,7.91+.96*i,3.78-.46*i,8.18-1.92*i,14.24+i*.92,.92,i===1?brass:enamel);
  }
  put(12.49,10.64,2.02,2.72,17,2.36,stone);
  put(12.28,10.49,2.44,3.02,19.36,.71,brass);
  drum(13.5,12,.35,19.99,8.61,dark);
  drum(13.5,12,.68,28.25,.91,gold,1,1,true);
  dial(ctx);
}

function shelter({put,drum,wine,enamel}){
  // Recessed ribs and brass capitals above an open walk. Pierced
  // spandrels carry the overhang on each side of the central post.
  const arch=(u,k)=>{
    const span=abs(u-2.21);
    if(k<.33||span<.32||abs(k+span-2.45)<.23)return "k";
    if(abs(hypot(span-1.06,k-1.07)-.63)<.14)return "]";
  };
  for(const v of [17.52,27.01,36.5]){
    drum(14.21,v,.77,deck,1.98,patina,1,.79);
    drum(14.21,v,.69,3.58,.44,gold);
    drum(14.21,v,.45,4.02,6.91,dark);
    drum(14.21,v,.66,10.93,.72,gold);
    put(11.48,v-.26,4.42,.52,9.57,2.68,{side:arch,back:arch,detail:preserve});
    put(11.43,v-.34,4.51,.68,12.25,.59,enamel);
  }
  for(const v of [22.28,31.74]){
    put(13.94,v-.14,.36,.28,10.71,2.13,iron);
    put(13.46,v-.68,1.32,1.36,10.46,.47,brass);
    put(13.58,v-.53,1.08,1.06,9.04,1.42,lamp);
    put(13.67,v-.45,.9,.9,8.68,.36,steel);
  }
  put(11.29,16.49,4.66,21.06,12.84,.53,brass);
  put(11.32,16.52,4.6,21,13.37,.72,enamel);
  const roof=put(11.28,16.5,4.68,21.04,14.09,3.11,{});
  const finish=(u,v,q,gable,l)=>{
    if(gable){
      const r=hypot((u-2.34)/2.34,q/3.11);
      if(r>.83)return "V";
      if(abs(u-2.34)<.13||abs(q-1.23)<.11)return "_";
      return abs(u-2.34)<1.14?"-":"H";
    }
    const rib=frac(v*9/21.04);
    if(rib<.05||v<.19||v>20.84)return wine?",":"j";
    if(rib<.12)return wine?"$":"|";
    if(abs(u-2.34)<.19)return "]";
    return tone(wine?",)~$":patina,l+.055*sin(v*2.13+u)+.09*(hash(floor(u*4),floor(v*4))-.5));
  };
  roof.faces={trace:vault(roof,1,finish),axial:true};
}

function furniture({put,drum,enamel}){
  // Open iron end frames, three varnished seat boards and two back slats.
  for(const v of [19.28,38.58]){
    for(const y of [v+.46,v+5.71]){
      put(13.17,y,2.31,.3,deck,2.21,iron);
      put(15.14,y,.31,.3,3.81,3.11,steel);
      put(13.43,y,.27,.28,3.81,1.48,iron);
      put(13.24,y,2.06,.3,5.29,.29,brass);
    }
    for(let i=0;i<3;i++)put(13.13+i*.73,v,.6,6.46,3.81,.43,timber);
    for(const z of [4.76,5.93])put(15.29,v,.38,6.46,z,.89,timber);
  }
  // Leather trunks, binding straps, gilt catches and arched handles.
  function suitcase(v,z,d,h,skin){
    const face=(u,k)=>{
      if(k<.15||abs(k-h*.31)<.12||k>h-.2)return "r";
      if(abs(u-d*.5)<.21&&abs(k-h*.31)<.29)return "V";
      if(abs(min(u,d-u)-.56)<.16)return "T";
      return skin.end();
    };
    put(13.21,v,2.13,d,z,h,{...skin,end:face,left:face});
    for(const y of [v+.46,v+d-.71])put(13.19,y,2.17,.24,z+h,.14,iron);
    put(14.08,v+d*.5-.56,.39,1.12,z+h,.43,brass);
  }
  suitcase(3.06,deck,3.93,2.34,lacquer);
  suitcase(3.48,3.94,3.07,2.26,timber);
  suitcase(29.12,deck,3.37,3.19,timber);
  suitcase(32.87,deck,2.46,2.32,enamel);
  // Two columns of departures on a glazed timetable beside the office.
  const timetable=(u,k)=>{
    if(min(u,4.1-u,k,4.52-k)<.23)return "_";
    if(k<1.13)return abs(k-.71)<.16&&abs(u-2.05)<1.13?"V":")";
    if(abs(u-2.05)<.13)return "[";
    if(frac((k-1.25)/.54)<.32&&frac(u/2.05)<.76)return "Q";
    return "v";
  };
  for(const v of [3.16,6.83])put(15.44,v,.33,.33,deck,8.47,iron);
  put(15.39,3.11,.49,4.1,6.38,4.52,{...steel,end:timetable,left:timetable});
  put(15.33,3.02,.61,4.28,10.9,.27,brass);
  for(const v of [1.38,46.62]){
    drum(14.63,v,.84,deck,1.84,patina,1,.8);
    drum(14.63,v,.76,3.44,.44,gold);
    drum(14.63,v,.37,3.88,7.54,dark);
    drum(14.63,v,1.13,11.42,.47,gold);
    drum(14.63,v,.95,11.89,2.44,"---v");
    drum(14.63,v,1.15,14.33,1.04,patina,1,.49);
    drum(14.63,v,.42,15.37,.68,gold,1,1,true);
  }
}

export function groundStation(axis="ns",variant=0){
  if(axis!=="ns"&&axis!=="ew")throw new RangeError("Expected ns or ew");
  const ew=axis==="ew",wine=variant&1;
  const footprint=ew?[3,1]:[1,3];
  const name=`ground-station-${axis}-${footprint.join("x")}${wine?"-wine":""}`;
  if(!cache.has(name)){
    const ctx=plan(ew,wine);
    paving(ctx);
    ticketOffice(ctx);
    shelter(ctx);
    furniture(ctx);
    cache.set(name,solidSprite(name,ctx.boxes,{
      hub:footprint.map(n=>n*8),footprint,tags:["building","station"]
    }));
  }
  return cache.get(name);
}
