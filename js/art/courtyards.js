// Forecourts and yard furniture. All textures are sampled in lot space so
// cracks, chipped steps and ivy keep their positions as the camera zooms.
import { box, flatSkin } from "./solid.js";

function grain(x,y,seed) {
  let n=Math.imul(Math.floor(x),73856093)^Math.imul(Math.floor(y),19349663)^seed;
  n=Math.imul(n^n>>>15,0x45d9f3b);
  return ((n^n>>>16)&65535)/65536;
}
const frac=n=>n-Math.floor(n);

// Worn bluestone, often repaired with a smaller flag. Shallow gutters
// gather soot, blades of grass and slivers of yesterday's paper.
function flags(w,d,seed,scale,service=false) {
  const apron=Math.min(w,d)>6, scatter=1.2+(seed%6)*.73;
  return (a,b)=>{
    const edge=Math.min(a,b,w-a,d-b), dust=grain(a*5,b*5,seed);
    const u=a/3.6+(.5*(Math.floor(b/2.4)&1)), v=b/2.4;
    const x=frac(u),y=frac(v), stone=grain(u,v,seed);
    if (apron && edge<.83) {
      const run=a<.83||a>w-.83?b:a;
      // Paper scraps and dark sludgy litter caught in one low corner.
      if (scale>1 && ((seed&1)?w-a:d-b)<.83) {
        const t=run-scatter, s=edge-.47;
        if (Math.abs(t)<1.5) {
          if (Math.abs(t+.35*s)<.38 && Math.abs(s-.3*t)<.24) return t<-.2?"4":s<0?"*":"O";
          if (Math.abs(t-.9)+Math.abs(s)<.31) return "N";
          if (dust>.42) return dust>.86?"g":"1";
        }
      }
      if (edge<.24) return dust>.8?"M":"2";
      if (edge<.36 || run%2.8<.14) return "%";
      if (edge>.72) return "4";
      if (run%13>10.8) return scale>1 && run%.42>.21?"1":"2";
      if (scale>1 && dust>.9) return dust>.985?"*":"M";
      return "3";
    }
    if (edge<.15) return dust<.12?"^":"*";
    const joint=Math.min(x*1.5,y,(1-x)*1.5,1-y);
    if (joint<.025 || (stone<.13 && x+y<.18+dust*.08)) return service?"2":"3";
    if (scale>1) {
      if (y>.94 || x>.96) return stone>.22?"&":"^";
      if (stone<.18 && Math.abs(y-(.67-x*.7+Math.abs(x-.35)*.45+dust*.09))<.04) return "%";
      if (dust<.018) return "3";
      if (dust>.988) return stone<.35?"N":"*";
    }
    if (service) return stone<.22?"3":stone<.59?"^":"4";
    return stone<.13?"^":stone<.4?"4":stone>.95?"N":"&";
  };
}

function lawn(w,d,seed,scale) {
  return (a,b)=>{
    const edge=Math.min(a,b,w-a,d-b);
    const tuft=grain(a*1.8+b*.5,b*2,seed), blade=grain(a*5,b*6,seed);
    const patch=grain(a/3+b/10,b/2,seed)*.42+tuft*.42+blade*.16;
    if (edge<.22+tuft*.27) return blade>.88?"N":blade>.28?"m":"M";
    if (scale>1 && blade>.94) return tuft>.5?"p":"i";
    return patch<.24?"g":patch<.41?"n":patch<.56?"h":patch<.79?"o":"i";
  };
}

// A rounded crown of clipped privet. Solve the camera ray against the
// ellipsoid, breaking the silhouette slightly where individual leaves show.
function shrub(boxes,a,b,c,r,h,seed) {
  const k=2*r*r/(h*h), z=c+h;
  boxes.push(box(a-r,a+r,b-r,b+r,c,c+2*h,{trace:(s,Y)=>{
    const u=(Y+z+s)*.5-a, v=(Y+z-s)*.5-b;
    const t=(u+v)/(1+k), det=t*t-2*(u*u+v*v-r*r)/(1+k);
    if (det<0) return;
    const q=Math.sqrt(det)-t, x=(u+.5*q)/r, y=(v+.5*q)/r;
    const leaf=grain(x*4,y*4+q*3,seed);
    if(det<.12 && leaf<.32) return;
    const light=.49+.21*(y-x)+.23*q/h;
    const tone=light+leaf*.32-.16;
    const key=tone<.28?"a":tone<.49?"b":tone<.72?"c":tone<.95?"d":"i";
    return {depth:Y+3*(z+q),key,face:1,light};
  }}));
}

// The cross brace, the dark gap between slats, the lip catching the sun.
function crate(w,d,h) {
  const slats=(span,light)=>(u,v)=>{
    const x=u/span, y=v/h;
    if(y<.11 || y>.88 || x<.1 || x>.89 || Math.abs(y-x)<.09) return light?"O":"N";
    return frac(4*x)<.19?"L":light?"N":"M";
  };
  return {top:(a,b)=>a<.16||b<.16?"O":a%.47<.12?"M":"N",
    side:slats(w,true), end:slats(d,false)};
}

function furniture(boxes,span,seed,service) {
  const start=seed%6;
  for (let n=0;n<6;n++) {
    const i=(start+n)%6, along=[2,span-4.2,4.6][i%3], near=span-1.86;
    const a=i<3?along:near, b=i<3?near:along;
    if(boxes.some(p=>p.c0<3.2 && p.c1>.15 && p.a0<a+1.6 && p.a1>a &&
        p.b0<b+1.6 && p.b1>b)) continue;
    const z=.12;
    if (service || (seed&1)) {
      boxes.push(box(a,a+1.58,b,b+1.58,z,z+1.4,crate(1.58,1.58,1.4)));
      if (service || seed%5===1) boxes.push(box(a+.14,a+1.42,b+.08,b+1.34,z+1.4,z+2.44,crate(1.28,1.26,1.04)));
    } else {
      boxes.push(box(a+.26,a+1.34,b+.26,b+1.34,z,z+1.25,flatSkin("#","@","!")),
        box(a+.14,a+1.46,b+.14,b+1.46,z+1.22,z+1.54,flatSkin("M","$","@")));
      shrub(boxes,a+.8,b+.8,z+1.4,.8,.81,seed);
    }
    break;
  }
}

// Keep the red stripe and crew door intact on both sizes of firehouse.
function shutters(p,large) {
  const side=(u,k,x,y)=>{
    const key=p.faces.side(u,k,x,y), h=p.c1-p.c0-k;
    if ((key!=="+" && key!=="<") || (!large && u>=9)) return key;
    const v=large?u%10-1.5:u-1.5;
    if (v<0 || v>7.5 || h>(large?10:7.5)) return key;
    if (v<.3 || v>6.7 || h<.5) return "<";
    if(h>4.3 && h<5.9) return v%1.6<.27?"_":h>5.55?"4":":";
    return h%1<.19?"1":h%1>.78?"4":"3";
  };
  return {...p,faces:{...p.faces,side}};
}

// Industrial loading bays. Fit ribbed shutters to the dark door opening,
// leaving the existing frontage, arches, lamps and occupied panes untouched.
function loadingBay(p) {
  const side=(u,k,x,y)=>{
    const key=p.faces.side(u,k,x,y), h=p.c1-p.c0-k;
    if (key!=="+" || h>9) return key;
    if (h<.68) return "<";
    if (h>3.5 && h<4.85) return u%1.4<.21?"_":h>4.5?";":":";
    if (h%1<.21) return "1";
    if (h%1>.79) return "4";
    return h>5.8?"%":"3";
  };
  return {...p,faces:{...p.faces,side}};
}

export function surfaceDetail(recipe, scale=2) {
  if (!recipe.boxes) return recipe;
  const name=recipe.name.split("-people-")[0];
  if(!/^(?:[RCI][123]|civic-|governor-|park$|zoo$|fire-station|police-station|pacification-centre)/.test(name)
      || /^civic-(?:sanitation|garbage)/.test(name)) return recipe;
  let seed=0;
  for(const ch of name) seed=(Math.imul(31,seed)+ch.charCodeAt(0))>>>0;
  const service=name[0]==="I", commercial=name[0]==="C";
  const boxes=recipe.boxes.slice(), span=recipe.footprint[0]*16;
  for (let i=0;i<recipe.boxes.length;i++) {
    const p=boxes[i], w=p.a1-p.a0,d=p.b1-p.b0,h=p.c1-p.c0;
    if (!p.faces.top || p.faces.trace) continue;
    if (service && p.faces.glazing && p.faces.side && p.c0<1 && h>5 && scale>1) {
      boxes[i]=loadingBay(p);
      continue;
    }
    if (((name==="fire-station" && w>10) || (name==="civic-fire-3x3" && w===30))
        && p.c0<1 && h>=9 && p.faces.side) {
      boxes[i]=shutters(p,w===30);
      continue;
    }
    if (h>3 || (p.c0>2 && !/^(?:R|C2-)/.test(name))) continue;
    const key=p.faces.top(w*.5,d*.5,0,0);
    const bed=key==="p" && p.faces.end?.(d*.5,h*.5,0,0)==="m";
    const hedge=name[0]==="R" && p.c0===0 && p.c1<=2 && p.b1>13 &&
      (p.b0===14.3 || p.a0===14.15);
    if (bed || hedge) {
      const faces={...p.faces,top:lawn(w,d,seed+i,scale)};
      if (hedge) { faces.side=()=>"b"; faces.end=()=>"a"; }
      boxes[i]={...p,faces};
      if ((hedge || (bed && p.c0>0 && Math.min(w,d)<3)) && scale>1) {
        const r=Math.min(.84,w/2,d/2), run=Math.max(w,d);
        const count=Math.min(12,Math.ceil(run/(1.55*r)));
        for (let j=0;j<count;j++) {
          const t=r+(run-2*r)*j/Math.max(1,count-1);
          shrub(boxes,p.a0+(w>d?t:w/2),p.b0+(w>d?d/2:t),p.c1-.42,r,.5+grain(j,i,seed)*.32,seed+j);
        }
      }
    } else if (service && key==="u" && h>=1 && w<4 && d<4) {
      boxes[i]={...p,faces:crate(w,d,h)};
    } else if (p.c0<1 && Math.min(w,d)>.48 &&
      (("(*V".includes(key) && p.c1<=2) || (service && h<.7 && w>6 && d>6 && "23^u".includes(key)))) {
      const top=flags(w,d,seed+i,scale,service);
      boxes[i]={...p,faces:{...p.faces,top}};
    }
  }
  if (commercial || /^R3-/.test(name)) {
    const apron=flatSkin("4","3","2");
    apron.top=flags(span,span,seed,scale);
    boxes.push(box(0,span,0,span,0,.12,apron));
  }
  if (span===16 && (commercial || service || /^R3-/.test(name))) {
    furniture(boxes,span,seed,service);
  }
  return {...recipe,boxes};
}
