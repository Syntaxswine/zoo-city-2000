// Pursuit collision dressing. The caller owns all people and vehicles.
// Coordinates are local to the offender, +u toward the radiator and
// +v to the right. Only the lamp and steam follow the spinning bonnet.
import { blank, defineSprite, toRows } from "./format.js";
import { HEADINGS } from "./motorcars.js";
import { TO_X, TO_Y } from "./solid.js";
import { hash } from "./terrain.js";
import { walkerZ } from "../iso/painter.js";

const {abs,atan2,ceil,cos,floor,hypot,max,min,PI,round,sin}=Math;
const clamp=n=>min(1,max(0,n));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const quantize=h=>((round(h)%HEADINGS)+HEADINGS)%HEADINGS;
const sheets=new Map();

// Small indexed rasters anchored to the source of each effect. Only the
// tyre marks need one sheet per heading. The rest travel with the scene.
function sprite(kind,s,frame,w,top,bottom,paint){
  const name=`pursuit-${kind}-${s}-${frame}`;
  if(sheets.has(name))return sheets.get(name);
  const ox=w*s,oy=top*s,grid=blank(2*ox+1,oy+bottom*s+1);
  function patch(x,y,a,b,fn){
    for(let j=ceil((y-b)*s);j<=(y+b)*s;j++)for(let i=ceil((x-a)*s);i<=(x+a)*s;i++){
      const ink=fn(i/s-x,j/s-y);
      if(ink && grid[oy-j] && i+ox>=0 && i+ox<=2*ox)grid[oy-j][i+ox]=ink;
    }
  }
  const pin=(x,y,key)=>{
    const i=ox+round(x*s),j=oy-round(y*s);
    if(grid[j] && i>=0 && i<=2*ox)grid[j][i]=key;
  };
  paint(patch,pin);
  const sp=defineSprite({name,anchor:[ox,oy],rows:toRows(grid),tags:["effect","pursuit-impact",kind]});
  sheets.set(name,sp);
  return sp;
}

function rubber(s,heading) {
  return sprite("skid",s,heading,36,18,18,(_,pin)=>{
    const angle=heading*2*PI/HEADINGS,c=cos(angle),d=sin(angle);
    for(const side of [-1,1])for(let i=0;i<31*s;i++) {
      const t=i/(31*s),u=-3.1-8.44*t;
      const wear=hash(floor(37*t),side,88);
      if(t>.56 && wear<(t-.56)*1.68)continue;
      // Two tapering rubber ribbons, picked out at close range by a
      // narrow tread groove and flecks of grit on the outside shoulder.
      const width=.31*(1-.63*t);
      for(let j=-s;j<=s;j++){
        if(s>1 && !j)continue;
        const v=1.64*side+1.47*t*t+j*width/s;
        const a=u*c-v*d,b=u*d+v*c;
        pin(TO_X(a,b),-TO_Y(a,b,0),abs(j)===s && wear<.22?"1":"+");
      }
    }
  });
}

// The star opens only once. Brass and cold glass follow different arcs
// as the core dies away. No vehicle or person is baked into this sprite.
function strike(s,frame){
  return sprite("strike",s,frame,19,20,9,(patch,pin)=>{
    const t=frame/11;
    if(frame<4) {
      const r=[5.8,8.9,6.7,3.4][frame];
      patch(0,1,r,r,(x,y)=>{
        const a=atan2(y,x), arm=abs(cos(a*4+.23));
        const reach=.27+.73*arm**9*(.85+.15*sin(a*3));
        const d=hypot(x,y)/r;
        if(d>reach)return;
        return d>reach-.076 ? "8":d>.42?"9":d>.22?"-":"v";
      });
    }
    for(let i=0;i<14;i++){
      const dir=i%2?1:-1, phase=t*(.92+hash(i,43)*.72);
      if(phase>=1)continue;
      const x=dir*(2.77+phase*(5+9*hash(i,20)));
      const v=12+hash(i,53)*28, z=2+(v-(v+7)*phase)*phase;
      if(z< -3)continue;
      const glass=i%4===1;
      for(let j=5;j>=0;j--){
        const q=j*.034*(1-phase);
        pin(x*(1-q),z-q*(v-2*(v+7)*phase),glass?(j<2?"Z":";"):j<1?"v":j<3?"9":"8");
      }
      if(s>1)pin(x+.25,z+.21,glass?"*":"-");
    }
  });
}

function cloud(s,k,steam=false){
  return sprite(steam?"steam":"dust",s,k,7,7,6,(patch)=>{
    const r=(steam?2.25:1.87)+k*.37;
    patch(0,0,1.51*r,1.39*r,(x,y)=>{
      const a=x/r,b=y/r;
      const d=min(hypot(a+.58,b+.04)*1.56,hypot(a+.1,b-.34)*1.14,
        hypot(a-.48,b-.08)*1.43,hypot(a-.02,b+.32)*1.79);
      const f=hash(round(9*a),round(9*b),124);
      if(d>.82+.22*f || (k>3 && f<.095*(k-3)*d))return;
      const l=clamp(.39+.54*b-.11*a+f*.16+(d>.77&&b>.2 ? .21 : 0));
      return (steam?"^&*((Z":"QNRuSV")[floor(l*5)];
    });
  });
}

// The stamped nickel hubcap skips once, rocks on its rolled rim, then
// settles flat. The circular face becomes a 2:1 ellipse on the road.
function cap(s,k){
  return sprite("hubcap",s,k,4,4,4,(patch,pin)=>{
    const t=k/8,cosine=cos(t*PI*3),tilt=cosine*(1-t);
    const r=2.48,b=r*(.5+.48*abs(tilt));
    patch(0,0,r,b,(x,y)=>{
      const u=x/r,v=y/b,d=hypot(u,v);
      if(d>1)return;
      if(d>.84)return v>0?"(":"<";
      if(d>.70)return "^";
      if(d<.33)return d<.21?"]":"[";
      return u*.43+v>.23?"Z":v>-.32?"&":"3";
    });
    pin(-1,b*.51,"(");
  });
}

function glow(s,kind) {
  return sprite(kind,s,0,5,4,4,(patch)=>{
    const lamp=kind==="headlight", brake=kind==="brake";
    const w=lamp?1.35:brake?1.12:kind==="contact"?2.52:4.25;
    const h=lamp?1.32:brake ? .96 : kind==="contact"?1.16:3.49;
    patch(0,0,w,h,(x,y)=>{
      const r=hypot(x/w,y/h);
      if(r>1)return;
      if(lamp)return r<.6?"v":"9";
      if(brake)return r<.38?"8":"0";
      return kind==="contact"?"+":"9";
    });
  });
}

/** Both headings are already in camera space. Time is relative to
 * contact, in seconds. The release fade, if any, belongs to the caller. */
export function appendImpact(items,tx,ty,heading,scale,t,night,still,carHit,liftY=0,approach=heading){
  if(![1,2,4].includes(scale) || !Number.isFinite(t) || t<-.5 || t>=3)return;
  const dir=quantize(heading),entry=quantize(approach);
  const centre=[tx,ty];
  const point=(h,u,v)=>{
    const a=h*2*PI/HEADINGS,c=cos(a),d=sin(a);
    return [tx+(u*c-v*d)/16,ty+(u*d+v*c)/16];
  };
  const add=(sprite,at,lift,alpha,layer,keyAt=centre)=>{
    if(alpha<=.006)return;
    items.push({sprite,tx:at[0],ty:at[1],keyAt,kind:"walker",ambientScale:scale,
      z:walkerZ(...keyAt)+layer,liftY:liftY+lift,alpha});
  };
  // Under the tyres, sorted ahead of both sheet metal and spray.
  const age=still?(t<0?-.12:1.35):t;
  const end=still?1:ease((3-age)/.48);
  const skid=ease((age+.50)/.23)*(1-ease((age-.81)/1.85));
  add(rubber(scale,entry),centre,0,.74*skid,-.16);
  if(age<.52){
    const p=clamp((age+.5)/1.02);
    for(const v of [-1,1]){
      add(cloud(scale,floor(5*p)),point(entry,-3.8-p*2.45,v*(1.75+p*.63)),
        .65+2.81*p,.48*min(1,p*4)*(1-ease((p-.43)/.57)),-.12);
    }
  }
  if(age<0 || !carHit){
    const a=dir*2*PI/HEADINGS,front=cos(a)+sin(a);
    if(front<.09)for(const v of [-1,1]){
      if(front>-.32 && v*(cos(a)-sin(a))<0)continue;
      add(glow(scale,"brake"),point(dir,-4.72,v*1.46),3.44,(night ? .95 : .81)*end,.03);
    }
  }
  if(age<0)return;
  const contact=point(entry,4.84,0);
  if(age<.93 || !carHit&&still){
    const p=still ? .48 : age/.93;
    for(const side of [-1,1]){
      const q=1-(1-p)**2;
      add(cloud(scale,floor(6*q)),point(entry,3.68+q,side*(1.21+q*2.79)),
        1.29+3.6*p,(carHit ? .74 : .48)*(1-ease(p)),.07);
    }
  }
  if(!carHit)return;
  if(age<.62){
    const f=age/.62;
    // Kick the sparks above the edge of the bonnet. The struck vehicle
    // still occludes the low flecks on a front-facing approach.
    if(f<.32)add(glow(scale,"halo"),contact,6.86,(night ? .66 : .41)*(1-f/.32),.11);
    add(strike(scale,floor(11*f)),contact,6.86,1-ease((f-.57)/.43),.14);
  }
  const p=clamp((age-.06)/.98);
  if(p>0){
    const at=point(entry,3.68-3.19*ease(p),1.91+2.91*(1-(1-p)**2));
    const bounce=abs(sin(p*PI*2))*4.78*(1-p);
    add(glow(scale,"contact"),at,0,.42*end,-.14,at);
    add(cap(scale,round(p*8)),at,.32+1.9*(1-p)+bounce,.93*end,-.10,at);
  }
  const a=dir*2*PI/HEADINGS;
  if(cos(a)+sin(a)>-.05){
    const at=point(dir,4.47,1.52),strength=still?1:.94+.06*cos(age*7);
    add(glow(scale,"halo"),at,4.95,(night ? .35 : .16)*strength*end,.02);
    add(glow(scale,"headlight"),at,4.95,.94*strength*end,.04);
  }
  if(age>.12){
    // Three overlapping curls issue from the bonnet seam. Independent
    // of the camera's quarter turn, the wind drifts a little to screen right.
    const at=point(dir,3.42,0);
    for(let j=0;j<3;j++){
      const q=(age-.12)*.91-j/3;
      if(q<0)continue;
      const p=q-floor(q), drift=(p*p*6.8+sin(p*7+j)*p*2.43)/64;
      add(cloud(scale,floor(p*7),true),[at[0]+drift,at[1]-drift],6.23+p*12.93,
        .67*min(1,8*p)*(1-ease((p-.34)/.66))*end,.09);
    }
  }
}
