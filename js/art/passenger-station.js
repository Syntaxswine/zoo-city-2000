// Union hall. A rolled steel and glass train shed between two limestone
// ticket halls. All dimensions are in the same frame as the three tracks.
import { box, flatSkin } from "./solid.js";
import { hash } from "./terrain.js";

const ashlar=flatSkin("S","S","R"), trim=flatSkin("v","V","S");
const granite=flatSkin("*","&","^"), steel=flatSkin(";","_",":");
const copper=flatSkin("l","k","j"), brass=flatSkin("v","]","[");
const globe=flatSkin("v","-","-"), bronze=flatSkin("O","M","L");
const glass={...flatSkin("/","=","H"),glazing:true};
const wrap=(u,pitch)=>Math.abs(u-pitch*Math.round(u/pitch));

// Intersect the view ray with an elliptical barrel. Using the actual
// arc angle keeps the panes legible even at the springing line.
// End glazing has a radial fan above three open train portals.
function trainShed() {
  const r=28, rise=25, eave=24, length=60, mid=56;
  const ratio=(rise/r)**2, A=1+.25*ratio;
  function trace(h,Y,px,py,turn=0) {
    const x0=.5*(Y+h+eave)-mid, b0=.5*(Y-h+eave)-42;
    // (x0 + t/2)^2/r^2 + t^2/rise^2 = 1
    const B=x0*ratio, disc=B*B-4*A*(ratio*x0*x0-rise*rise);
    if (disc<0) return null;
    const edge=2*(length-b0), t=Math.min(edge,(Math.sqrt(disc)-B)/(2*A));
    const x=x0+t*.5, b=b0+t*.5, u=x/r, v=t/rise;
    if (t<0 || b<0 || u*u+v*v>1.00001) return null;
    const depth=Y+3*(eave+t), theta=Math.atan2(u,v);
    if (t===edge) {
      const rad=Math.sqrt(u*u+v*v), spoke=wrap(theta,Math.PI/18)*rad;
      const frame=rad>.912 || t<1.4 || rad<.25;
      const key=rad>.975 || (rad>.21 && rad<.25) ? "V"
        : rad<.16 ? "-" : frame ? (rad>.94 ? "k" : "_")
        : spoke<.012 || wrap(rad,.235)<.012 ? "_"
        : spoke<.023 || v<.087 ? "]" : rad<.44 ? "-" : rad>.68 ? "H" : "k";
      return {key,depth,face:2,light:.55};
    }
    // Steel arch trusses at ten-unit bays, fine bronze glazing bars
    // between them. Reflections move to the sunlit shoulder on rotation.
    const rib=wrap(b,10), sash=wrap(theta,Math.PI/22)*r;
    const angle=theta*((turn&1) ? -1 : 1);
    const stripe=Math.abs(angle+.48+.035*Math.sin(b*.28));
    const dust=hash(Math.floor(theta*14),Math.floor(b/2.5),39);
    let key, light=.48+.29*Math.cos(angle+.6);
    if (rib<.7 || Math.abs(theta)>1.38) {
      key=rib<.23 ? "|" : rib<.52 ? "k" : "j";
    } else if (sash<.21 || wrap(b,2.5)<.12) key="_";
    else if (sash<.38 || wrap(b,2.5)<.25) key=";";
    else if (stripe<.058 || (stripe<.14 && dust<.44)) key="(";
    else if (stripe<.28) key=dust>.54 ? "/" : "=";
    else if (angle<.15) key=dust>.75 ? "|" : "l";
    else if (angle<.68) key=dust>.63 ? "k" : "J";
    else key=dust>.46 ? "H" : "G";
    return {key,depth,face:1,light};
  }
  return box(mid-r,mid+r,42,102,eave,eave+rise,{trace,axial:true});
}

// Ivory dial, enamel surround, baton marks, brass boss and two hands.
// The back and left profiles are explicit so the clock survives rotation.
function dial(u,k) {
  const x=(u-7)*1.32, y=(k-12)/1.7, r=Math.hypot(x,y);
  if (r>6.96) return null;
  if (r>6.55 || r<.67) return "]";
  if (r>5.78 || (r>4.56 && wrap(Math.atan2(x,y),Math.PI/6)<.05)) return "_";
  if ((x>0 && r<5.12 && Math.abs(.65*x+y)<.48) ||
      (x<=0 && r<3.8 && Math.abs(.54*x-y)<.6)) return "+";
  return r>5.18 || r<1.12 ? "-" : "v";
}

function lights(u,k) {
  const a=Math.abs(u-3.5);
  if (k<3.5 && a*a+(k-3.5)**2>12.25) return null;
  if (a>3.14 || (k<3.5 && a*a+(k-3.5)**2>9)) return "]";
  if (a<.19 || Math.abs(a-1.72)<.13 || wrap(k-3.5,3.5)<.19) return "_";
  return k>12.5 ? "-" : k>8 ? "H" : a<1.72 ? "=" : "k";
}

const window={side:lights,end:lights,back:lights,left:lights,glazing:true};
const plinth={...ashlar,side:(x,y)=>wrap(y,2.5)<.1?"Q":"S",end:(x,y)=>wrap(y,2.5)<.1?"Q":"R"};
const terrazzo={...granite,top:(x,y)=>{
  const joint=wrap(x,4)<.15 || wrap(y,4)<.15;
  return joint ? "Q" : hash(Math.floor(x),Math.floor(y),11)<.12 ? "R" : "S";
}};

export function passengerStation(boxes) {
  const put=(x,y,w,d,z,h,skin)=>boxes.push(box(x,x+w,y,y+d,z,z+h,skin));
  const cap=(x,y,w,d,z,skin)=>put(x-.45,y-.45,w+.9,d+.9,z,.85,skin);
  function lamp(x,y) {
    put(x-.8,y-.8,1.6,1.6,1,2.8,bronze);
    put(x-.32,y-.32,.64,.64,3.6,7.4,steel);
    put(x-1,y-1,2,2,11,.6,brass);
    put(x-.8,y-.8,1.6,1.6,11.6,2.4,globe);
    put(x-1,y-1,2,2,14,.55,copper);
    put(x-.27,y-.27,.54,.54,14.55,.9,brass);
  }

  // Island platforms stop short of the points. Glazed footlights,
  // yellow nosings and the open bays frame a locomotive at either end.
  for (const x of [46.5,65.5]) {
    put(x-4,42,8,60,.6,1.9,granite);
    put(x-4,42,8,60,2.5,.45,terrazzo);
    for (const offset of [-3.7,3.4]) put(x+offset,42,.3,60,2.95,.12,brass);
    for (const y of [43,99]) {
      put(x-1,y,2,2,2.95,19.85,steel);
      put(x-1.5,y-.5,3,3,2.95,2,granite);
      put(x-1.6,y-.6,3.2,3.2,18.6,3.8,copper);
      put(x-1.7,y-.7,3.4,3.4,18,.6,brass);
      put(x-.7,y-.2,1.4,2.4,11.5,4,globe);
    }
  }
  boxes.push(trainShed());
  for (const y of [41.55,100.55]) {
    put(27,y,58,1.9,21.9,2.1,steel);
    put(27,y-.15,58,2.2,23.2,.5,brass);
    for (const x of [37,56,75]) {
      put(x-3.5,y-.4,7,2.7,19.6,2.4,copper);
      put(x-2.5,y-.5,5,2.9,20.15,.7,globe);
    }
  }
  // A vented copper lantern along the ridge.
  put(52.5,45,7,54,48.8,2.4,{...glass,end:(b,k)=>wrap(b,3)<.2 ? "j" : "H"});
  cap(52.5,45,7,54,51.2,copper);
  put(54,45.5,4,53,52,1,copper);
  put(55.7,46,.6,52,53,.55,brass);

  // Both long façades open to the street. The projecting bays are
  // full height so the mullions and fluted piers read at street zoom.
  for (const east of [false,true]) {
    const x=east?83:9, mid=x+10, front=east?x+20:x;
    put(east?80:0,10,32,124,.57,.44,terrazzo);
    put(x,32,20,80,1,23,plinth);
    put(x-.6,31.4,21.2,81.2,1,3.7,granite);
    for (const y of [34,44,54,84,94,104]) {
      put(front-.26,y-1, .52,7.6,4.75,16,window);
      for (const d of [-2.85,5.85]) {
        put(front-.71,y+d,1.42,1.5,3,18.4,trim);
        put(front-.94,y+d-.2,1.88,1.9,19,2.4,brass);
      }
    }
    for (const y of [32,112]) for (const i of [1.75,11.25])
      put(x+i,y-.3,7,.6,4.75,16,window);
    for (const y of [32.7,41.5,101,111.3]) for (const a of [x,x+19]) {
      put(a-.7,y-1,2.4,2.6,1,25,ashlar);
      put(a-.92,y-1.2,2.84,3,21,1.9,trim);
      put(a-.53,y-.8,2,2.2,26,1.4,copper);
      put(a,y-.32,.9,1,27.4,1.9,brass);
    }
    cap(x,32,20,80,21,trim);
    cap(x,32,20,80,22,bronze);
    cap(x,32,20,80,24,trim);
    put(x+1,33,18,78,24.85,.7,steel);
    for (const y of [36,87]) {
      // Smaller roof lights over the baggage hall and waiting room.
      for (let j=0;j<3;j++)
        put(x+3+j,y+j,14-2*j,20-2*j,25.55+j,1,copper);
      put(x+6,y+3,8,14,28.5,1.8,glass);
      for (let i=0;i<=14;i+=2) put(x+5.9,y+2.85+i,8.2,.3,28.45,2,steel);
      for (const i of [0,4,8]) put(x+5.85+i,y+3,.3,14,30.3,.2,steel);
    }

    // Station steps, bronze doors, illuminated marquee and portico.
    for (let i=0;i<6;i++)
      put(east?front:front-9+i,58+i*.32,9-i,28-i*.64,1.01+i*.5,.5,i%2?ashlar:trim);
    put(front-1,60,2,24,4,25,steel);
    for (let i=0;i<4;i++) {
      const y=61.5+i*5.5;
      put(front-1.2,y,2.4,4.5,4,8,bronze);
      put(front-1.32,y+.3,2.64,3.9,7,4,glass);
      put(front-1.39,y+2.1,2.78,.29,4,7,brass);
      put(front-1.27,y+.5,2.54,3.5,14,12,{...glass,end:(u,k)=>k>9?"-":"H",left:(u,k)=>k>9?"-":"H"});
      put(front-1.4,y+2,2.8,.5,14,12,brass);
    }
    for (const y of [59,84]) {
      put(front-2.2,y-1.6,4.4,3.2,1,29,trim);
      put(front-2.4,y-.9,4.8,1.8,6,19,brass);
      put(front-2.55,y-.45,5.1,.9,6,17,globe);
    }
    const over=east?front:front-8;
    put(over,60,8,24,11.85,1.55,steel);
    put(over-.2,59.8,8.4,24.4,12.2,.51,globe);
    put(over+.1,60.1,7.8,23.8,13.4,.41,copper);
    for (const y of [61,65,69,73,77,81]) put(over+.25,y,7.5,.31,13.8,.25,brass);

    // Stepped setbacks and a single high clock tower on the east.
    const shoulder=east ? 40 : 32;
    put(mid-11,58,22,28,24,shoulder-24,ashlar);
    for (const y of [58,86]) for (const a of [-9,-6,-3,0,3,6,9]) {
      put(mid+a-.74,y-1,1.48,2,24,shoulder-22-Math.abs(a)/3,trim);
      put(mid+a-.39,y-1.2,.78,2.4,26,shoulder-26-Math.abs(a)/3,brass);
    }
    for (const i of [-11,11]) for (let a=-12;a<=12;a+=3) {
      put(mid+i-.6,71.25+a,1.2,1.5,27,shoulder-25-Math.abs(a)/4,trim);
    }
    cap(mid-11,58,22,28,shoulder,copper);
    put(mid-10,59,20,26,shoulder+.85,1.5,bronze);
    if (east) {
      put(mid-9,62,18,20,42.35,36,ashlar);
      put(mid-9.4,61.6,18.8,20.8,43,2,trim);
      put(mid-9.25,62.75,18.5,18.5,45,31,steel);
      for (const y of [62.5,81.5]) for (const i of [-8.6,8.6]) {
        put(mid+i-1,y-1,2,2,43,38,trim);
        put(mid+i-.66,y-.66,1.32,1.32,81,2,brass);
      }
      put(mid-7,61.3,14,21.4,48.5,24,{side:dial,back:dial});
      put(mid-9.65,65,19.3,14,48.5,24,{end:dial,left:dial});
      for (const i of [-6.75,6.75]) {
        put(mid+i-.25,61.3,.5,21.4,47,27,brass);
        put(mid-9.55,71.7+i,19.1,.6,47,27,brass);
      }
      cap(mid-9,62,18,20,76,brass);
      cap(mid-9,62,18,20,78,trim);
      put(mid-7.3,64.7,14.6,14.6,78.85,4.15,copper);
      for (let i=0;i<6;i++) {
        const r=6.5-i*.86;
        put(mid-r,72-r,r*2,r*2,83+i*1.65,1.65,i===1?brass:copper);
      }
      put(mid-1.1,70.9,2.2,2.2,92.9,3.2,brass);
      put(mid-.36,71.64,.72,.72,96,10,brass);
      put(mid-.81,71.19,1.62,1.62,102,1.6,globe);
    } else {
      put(mid-7,62,14,20,34.35,2.6,copper);
      put(mid-5,64,10,16,36.95,1.3,brass);
      put(mid-4,65,8,14,38.25,3,glass);
      for (let i=0;i<=14;i+=2) put(mid-4.2,64.85+i,8.4,.3,38.25,3.2,steel);
      put(mid-.23,65,.46,14,41.25,.4,copper);
    }

    for (const y of [24,120]) {
      // Baggage trolleys and waiting benches out on the plaza.
      const a=east?85:18;
      const planterY=y<72 ? 12 : 128;
      for (const x0 of [x-1,x+12]) {
        put(x0,planterY,8,4,1,1.85,granite);
        cap(x0,planterY,8,4,2.85,ashlar);
        put(x0+.2,planterY+.15,7.6,3.7,3.7,1.15,{...flatSkin("d","c","b"),
          top:(a,b,px,py)=>hash(px,py,123)>.9?"~":hash(px,py,44)>.8?"e":"c"});
      }
      put(a,y-1.5,9,3,1.06,1.6,steel);
      for (const d of [0,3,6]) {
        put(a+d,y-1.35,2.8,2.7,2.66,1.6+d*.15,d===3 ? bronze : copper);
        put(a+d+1.3,y-1.42,.3,2.84,2.66,1.7+d*.15,brass);
      }
      lamp(east?107:5,y);
      lamp(east?83:29,y+(y>72?-6:6));
      const bench=east?99:9;
      put(bench,y-1.5,6,3,1.1,1.6,bronze);
      put(bench,y+.85,6,.6,2.7,2.25,bronze);
      for (const d of [0,5.6]) put(bench+d,y-1.5,.4,3,1.1,2.9,steel);
    }
    for (const y of [50,94]) lamp(east?108:4,y);
  }
}
