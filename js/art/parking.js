// Public motor court. The street simulation owns every car, including
// those at rest. Only the bitumen, gates and fixed fittings live here.
import { renderRecipe, solidSprite } from "./buildings.js";
import { defineSprite } from "./format.js";
import { buildingView } from "./building-view.js";
import { RECIPES } from "./solid.js";
import { hash } from "./terrain.js";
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

// Five head-in, metered spaces, all entered directly from the long edge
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
function meter({put,drum},x){
  const y=1.7;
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
  put(x-.97,y-.52,1.94,1.04,5.35,3.37,{...copper,side:dial,back:dial,end:rim});
  drum(x,y,.93,8.72,.84,patina,1,1,true);
  put(x-.45,y+.52,.91,.24,5.77,.39,brass);
}

function strip(ctx){
  const {put,drum}=ctx;
  // A bit for each camera angle in which the fitting stands between
  // the viewer and its neighbouring car, in local quarter-turn order.
  function inFront(mask,draw){
    const first=ctx.boxes.length;
    draw();
    for(let j=first;j<ctx.boxes.length;j++)ctx.boxes[j].frontMask=mask;
  }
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
    inFront(0b0110,()=>meter(ctx,x-3.77));
  }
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

const cache=new Map();
export function parkingSprite(kind){
  if(cache.has(kind))return cache.get(kind);
  const privateDrive=kind==="parkingSpot",row=kind==="parkingStrip";
  const width=privateDrive?1:3,depth=row?1:width,ctx=yard(width*16);
  Object.assign(ctx.boxes[0],{b1:depth*16,c1:floorZ,
    faces:{...iron,top:privateDrive?driveway:row?stripSurface:pavement}});
  if(privateDrive)home(ctx);
  else if(row)strip(ctx);
  else{
    stops(ctx);
    perimeter(ctx);
    office(ctx);
    roundel(ctx,38.36,45.62,12.1,.96);
    entrance(ctx);
  }
  const name=`civic-${kind}-${width}x${depth}`;
  const hub=row?[width*8,depth*8]:width*8;
  const site=solidSprite(name,ctx.boxes,{hub,footprint:[width,depth],tags:["civic","parking"]});
  cache.set(kind,site);
  return site;
}

// Redraw only the near fittings over the street layer. The blank
// extents reserve the full site's crop at every scale and orientation.
const fronts=[];
export function parkingFront(sprite,turns=0){
  if(!sprite || sprite!==cache.get("parkingStrip"))return null;
  const t=turns&3;
  if(fronts[t])return fronts[t];
  const plan=RECIPES.get(sprite);
  const parts=plan.boxes.filter(p=>p.frontMask & (1<<t));
  if(!parts.length)return null;
  const extent=plan.boxes.map(p=>({...p,faces:{}}));
  const name=sprite.name+"-front-"+t,footprint=sprite.footprint;
  const source={name,boxes:parts,extent,hub:plan.hub,footprint,stamps:[]};
  const {rows,anchor}=renderRecipe(source);
  const face=defineSprite({name,rows,anchor,footprint,tags:["civic","parking-front"]});
  RECIPES.set(face,source);
  return fronts[t]=buildingView(face,t);
}
