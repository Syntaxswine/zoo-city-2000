// Coachbuilt delivery fleet. World heading zero faces +a. Use the same
// body, wheels and per-pixel depth for street traffic and the loading bays.
import { coachwork, HEADINGS, roadPatch } from "./motorcars.js";
import { box } from "./solid.js";

const fleet = new Map();
const SIDES = [-1, 1];
const TAU = Math.PI*2;

function tools(body) {
  const { panel } = body;
  function block(x, a, y, b, z, h, top, wall, end=wall) {
    panel(top,[x,y,h],[a,y,h],[a,b,h],[x,b,h]);
    for (const v of [y,b]) panel(wall,[x,v,z],[a,v,z],[a,v,h],[x,v,h]);
    for (const u of [x,a]) panel(end,[u,y,z],[u,b,z],[u,b,h],[u,y,h]);
  }
  function stripe(ink, y, x, a, z, h, width) {
    panel(ink,[x,y,z],[a,y,h],[a,y,h+width],[x,y,z+width]);
  }
  // Winged parcel insignia: enamel wings and three facets of a carton.
  function crest(x,y,z,size,light) {
    const face=(ink,...p)=>panel(ink,...p.map(([u,v])=>[x+u*size,y,z+v*size]));
    const ink = light ? "v" : "j";
    for (const sign of SIDES) {
      for (let i=0;i<3;i++) {
        const h=.36-i*.52, end=sign*(1.88-i*.29);
        face(ink,[sign*.59,h],[end,h+.4],[end-sign*.18,h+.67],[sign*.59,h+.27]);
      }
    }
    face(ink,[-.61,.78],[0,1.39],[.61,.78],[.61,-.63],[0,-1.38],[-.61,-.63]);
    face("]",[0,-1.11],[.45,-.55],[.45,.45],[0,.08]);
    face("U",[-.46,-.51],[0,-1.11],[0,.08],[-.46,.45]);
    face(light ? "[" : "v",[-.47,.72],[0,1.17],[.47,.72],[0,.27]);
  }
  return {...body, block, stripe, crest};
}

function wheel({panel,disc,oval}, x, sign, rig, skirt, scale) {
  const r=rig ? 1.06 : .96, z=2.4*r, outer=rig ? 2.16 : 2.05;
  const point=(radius,i,y)=>{
    const [a,b]=oval(radius,i);
    return [x+a,sign*y,z+b];
  };
  for (let i=0;i<20;i++) {
    panel("<",point(r,i,1.33),point(r,i,outer),point(r,i+1,outer),point(r,i+1,1.33));
    if (i>=10) continue;
    const ink = rig ? (skirt ? "~" : "1") : (i<2||i>7 ? "S" : "Z");
    const wing = r+.38;
    panel(ink,point(wing,i,1.22),point(wing,i,outer+.09),
      point(wing,i+1,outer+.09),point(wing,i+1,1.22));
    panel(rig ? (skirt ? "~" : "<") : "v",point(wing,i,outer+.09),point(r+.11,i,outer+.12),
      point(r+.11,i+1,outer+.12),point(wing,i+1,outer+.09));
    if (skirt) {
      panel("~",[x,sign*(outer+.13),z],point(r+.13,i,outer+.13),point(r+.13,i+1,outer+.13));
      panel(i<6 ? "*" : ")",point(r+.24,i,outer+.14),point(r+.15,i,outer+.14),
        point(r+.15,i+1,outer+.14),point(r+.24,i+1,outer+.14));
    }
  }
  for (const [radius,offset,key] of [[1,0,"<"],[.75,.01,"1"],[.63,.025,"("],[.53,.04,"&"],[.37,.057,"<"],[.29,.07,"*"]])
    disc(key,x,sign*(outer+offset),z,r*radius);
  if (scale>1) {
    for (let i=0;i<8;i++) {
      const a=i*TAU/8;
      disc("Z",x+Math.cos(a)*.44,sign*(outer+.08),z+Math.sin(a)*1.01,.065);
    }
    disc("Z",x-.04,sign*(outer+.09),z+.23,.13);
  }
}

// Bowed radiator with horizontal nickel vanes, hood latch and headlamps.
function radiator({panel,block,disc}, x, rig, scale) {
  const h=rig ? 7.35 : 6.6;
  const edge=(z)=>Math.sqrt(Math.max(.03,1-((z-3)/(h-3))**2))*(rig ? 1.15 : .95);
  const count=scale===1 ? 7 : 13;
  for (let i=0;i<count;i++) {
    const z=2.51+i*(h-2.51)/count, k=z+(h-2.51)/count;
    const l=edge(z), r=edge(k);
    panel("<",[x,-l,z],[x,l,z],[x,r,k],[x,-r,k]);
    for (const sign of SIDES) {
      const a=l*sign, b=r*sign;
      panel("*",[x,a,z],[x,b,k],[x,b+sign*.12,k],[x,a+sign*.12,z]);
    }
    if (scale>1 || i%2===0)
      panel(i%2 ? "&" : "*",[x+.02,-l,z],[x+.02,l,z],[x+.02,l,z+.17],[x+.02,-l,z+.17]);
  }
  block(x-.22,x+.11,-.105,.105,2.4,h+.4,"v","*","]");
  block(x-.37,x+.26,-1.97,1.97,1.78,2.41,"(","&","*");
  block(x+.24,x+.29,-.43,.43,1.55,2.4,"1","1","1");
  for (const side of SIDES) {
    const y=side*(rig?1.64:1.45);
    block(x-.8,x-.24,y-.22,y+.22,4.5,5.74,"*","&");
    disc("<",x-.21,y,5.2,.57,true);
    disc("(",x-.18,y,5.2,.47,true);
    disc("v",x-.14,y,5.2,.34,true);
    disc("-",x-.11,y,5.26,.22,true);
  }
}

function windshield({panel}, front, bottom, top, rake) {
  const pane=(z,y)=>[front-(z-bottom)*rake/(top-bottom),y*(1-.09*(z-bottom)/(top-bottom)),z];
  for (const s of SIDES) {
    const plate=(ink,left,right,lift,base,cap)=>{
      const pt=(z,b)=>{const p=pane(z,b*s);p[0]+=lift;return p;};
      panel(ink,pt(base,left),pt(base,right),pt(cap,right),pt(cap,left));
    };
    plate("j",.01,1.41,0,bottom,top);
    plate("=", .065,1.31,.026,bottom+.2,top-.32);
    plate("H",.065,1.3,.05,top-.63,top-.31);
    const glint=(z,y)=>{const p=pane(z,y*s);p[0]+=.065;return p;};
    panel("(",glint(bottom+.33,.32),glint(bottom+.33,.56),glint(top-.55,1.05),glint(top-.55,.87));
  }
}

function deliveryVan(body,scale) {
  const {panel,shell,disc,block,stripe,crest}=body;
  shell("1",[-4.7,4.6,1.5,1.64,.29],[-4.69,4.56,1.65,3.1,.31,"<"]);
  shell("Z",[-4.76,2.11,1.78,2.27,.34],[-4.83,2.14,1.9,6.19,.35,"USV"],
    [-4.83,2.14,1.94,6.55,.35,"VvS"],[-4.79,1.54,1.88,10.18,.39,"Svv"],
    [-4.65,1.43,1.76,10.97,.46,"S(v"],[-4.39,1.15,1.49,11.43,.5,"(Z("]);
  shell("v",[1.74,4.59,1.39,2.5,.23],[1.77,4.6,1.29,5.65,.32,"USV"],
    [1.68,4.43,1.18,6.31,.35,"Vv("],[1.55,4.07,.82,6.87,.31,"vZ("]);
  block(1.77,4.37,-.045,.045,6.65,6.91,"*","&");
  windshield(body,2.21,6.79,10.07,.59);
  for (const s of SIDES) {
    block(-4.32,1.02,s*1.18-.08,s*1.18+.08,11.31,11.52,"v","*");
    const y=s*1.938;
    stripe("S",y,-4.3,-.83,7.17,7.17,2.59);
    stripe("v",y,-4.2,-.92,7.39,7.39,2.2);
    stripe("U",y,-4.4,1.78,6.32,6.32,.16);
    crest(-2.57,y,8.51,.87,false);
    panel("H",[-.52,y,6.89],[1.79,y,6.89],[1.34,y,10.06],[-.51,y,10.06]);
    panel("=",[-.42,y,7.09],[1.61,y,7.09],[1.25,y,9.52],[-.42,y,9.52]);
    panel("/",[-.25,y,7.1],[.04,y,7.1],[.48,y,9.53],[.2,y,9.53]);
    stripe("Q",y,-.74,-.65,2.79,2.79,7.42);
    stripe("&",y,-.45,.03,5.49,5.49,.27);
    stripe("1",y,-.41,-.01,5.35,5.35,.14);
    stripe("Q",y,1.72,1.8,3.93,3.93,2.31);
    disc("U",-1.98,y,5,.23);
    disc("<",-1.98,y,5,.11);
    block(-2.03,1.87,s*1.92-.24,s*1.92+.24,1.61,2.2,">","<");
    if (scale>1) {
      for(let i=0;i<4;i++)stripe("Q",s*1.31,2.36+i*.19,2.44+i*.19,4.8,4.8,.91);
      block(1.22,1.37,s*2.06-.23,s*2.06+.23,7.22,7.44,"*","1");
      disc("*",1.32,s*2.29,7.71,.29,true);
    }
    for(const x of [-3.29,3.05])wheel(body,x,s,false,false,scale);
    const gate=(ink,a,b,z,h)=>panel(ink,[-4.86,s*a,z],[-4.86,s*b,z],[-4.86,s*b,h],[-4.86,s*a,h]);
    gate("Q",.02,1.44,3.1,9.87);
    gate("S",.07,1.38,3.27,9.72);
    gate("v",.12,1.28,6.43,9.42);
    gate("H",.19,1.2,7.15,9.04);
    gate("=", .24,1.15,7.25,8.66);
    gate("<",.19,.54,5.23,5.49);
    disc("0",-4.91,s*1.53,3.78,.21,true);
  }
  block(-5.01,-4.65,-1.86,1.86,1.91,2.44,"(","*");
  radiator(body,4.66,false,scale);
}

// A drop-frame trailer. Successive horizontal sections roll over its
// shoulders and sweep down to the enclosed rear wheels. The dark ribbon
// and its nickel lower edge follow the same curve on both flanks.
function expressRig(body,scale) {
  const {panel,shell,disc,block,stripe,crest}=body;
  shell("1",[-8.31,8.1,1.46,1.89,.38],[-8.36,8.19,1.67,3.9,.39,"<"]);
  shell("~",[-8.66,2.32,1.87,2.76,.41],[-8.72,2.53,2.06,3.25,.48,",1)"],
    [-8.61,2.75,2.11,4.44,.45,",),"],[-8.02,2.96,2.14,6.75,.55,")~~"],
    [-7.01,2.96,2.14,8.94,.58,")~~"],[-5.92,2.89,2.14,10.24,.59,")~~"],
    [-4.38,2.68,2.14,11.44,.6,")~~"],[-2.66,2.4,1.96,12.3,.5,")~~"],
    [-.96,2.12,1.64,12.71,.48,")~~"]);
  // Cab and abbreviated bonnet are divided from the body by a deep fold.
  shell("~",[2.37,8.13,1.78,2.16,.21],[2.66,8.2,2,5.36,.33,",))"],
    [2.88,8.16,1.98,6.49,.33,")~~"],[2.88,7.98,1.76,7.23,.31,"~~~"]);
  shell("~",[3.2,7.1,1.95,6.64,.36],[3.33,6.36,1.85,10.61,.45,")~~"],
    [3.61,6.02,1.55,11.32,.52,")~~"],[3.81,5.79,1.38,11.48,.54,"```"]);
  windshield(body,7.03,7.23,10.53,.62);
  // A roll-formed central ridge with nickel rub strips follows the
  // descending tail. The keeper and rear lamps sit above the bumper.
  const spine=[[-8.72,3.25],[-8.61,4.44],[-8.02,6.75],[-7.01,8.94],
    [-5.92,10.24],[-4.38,11.44],[-2.66,12.3],[-.96,12.71],[1.89,12.71]];
  for(let i=1;i<spine.length;i++) {
    const [a,z]=spine[i-1], [b,h]=spine[i];
    for(const s of SIDES) {
      const y=s*.95, k=s*(scale>1 ? 1.07 : 1.15);
      panel(i<3 ? "*" : "`",[a-.04,y,z+.04],[b-.04,y,h+.04],[b-.04,k,h+.04],[a-.04,k,z+.04]);
      if(scale>1)panel("V",[a-.06,y,z+.06],[b-.06,y,h+.06],[b-.06,y+s*.056,h+.06],[a-.06,y+s*.056,z+.06]);
    }
  }
  block(-8.68,-8.26,-1.65,1.65,4.91,5.27,"*","&","(");
  block(-8.77,-8.46,-1.76,1.76,3.55,3.84,"*","&","*");
  for (const s of SIDES) {
    const y=s*2.16;
    const rib = (x,u) => {
      const tail = Math.max(0,(-x-1)/7.1), nose = Math.max(0,(x-1.34)/1.2);
      const lower = 7.75 - 3.12*tail**3;
      const upper = 11.26 - 5.48*tail**2.74 - 2.22*nose**2;
      return [x,y,lower+u*(upper-lower)];
    };
    const count=scale===1?12:26;
    for(let j=0;j<count;j++) {
      const x=-8+10.43*j/count, a=-8+10.43*(j+1)/count;
      panel("<",rib(x,0),rib(a,0),rib(a,1),rib(x,1));
      panel("1",rib(x,.84),rib(a,.84),rib(a,1),rib(x,1));
      panel("V",rib(x,-.055),rib(a,-.055),rib(a,0),rib(x,0));
    }
    crest(-2.67,y,9.35,1.08,true);
    for (let i=0;i<3;i++) {
      stripe("Z",y,-.47+.22*i,2.18,8.08+i*.59,8.08+i*.56,.26);
      stripe("*",y,-5.54,-4.94,8.18+i*.42,8.23+i*.42,.19);
    }
    if (scale>1) {
      for(const a of [-4.37,-2.26,-.16]) {
        stripe(")",s*2.14,a,a+.067,3.91,3.91,3.38);
        stripe("V",s*2.15,a+.19,a+.51,6.62,6.62,.22);
      }
      stripe(")",s*2.14,-4.36,-.16,3.9,3.9,.16);
    }
    // Curved black wings, three ivory speed lines and split cab glass.
    const d=s*2.03;
    panel("<",[2.11,d,2.59],[6.56,d,2.59],[6.31,d,5.94],[5.34,d,5.85]);
    for(let i=0;i<3;i++)stripe("Z",d,2.74+i*.56,5.43,2.97+i*.67,2.97+i*.67,.29);
    panel("H",[3.88,d,7.21],[6.51,d,7.21],[5.97,d,10.36],[4.18,d,10.36]);
    panel("=",[4.04,d,7.4],[6.28,d,7.4],[5.89,d,9.95],[4.32,d,9.95]);
    panel("/",[4.26,d,7.4],[4.61,d,7.4],[5.12,d,9.93],[4.81,d,9.93]);
    stripe("Z",d,3.98,4.48,6.65,6.65,.18);
    stripe(")",d,3.64,3.72,4.25,4.25,3.04);
    for (const x of [-6.74,1.18,6.56])wheel(body,x,s,true,x<3,scale);
    for (const x of [-6.74,1.18]) {
      const base=s*2.31;
      for(let i=0;i<2;i++)stripe("Z",base,x-1.13+i*.12,x+1.13-i*.12,2.82+i*.55,2.82+i*.55,.23);
    }
    disc("0",-8.58,s*1.51,4.37,.31,true);
    disc("8",-8.63,s*1.51,4.37,.18,true);
    disc("]",6.29,s*1.05,10.95,.12,true);
    if (scale>1) {
      block(5.93,6.12,s*2.15-.25,s*2.15+.25,7.38,7.57,"(","&");
      disc("*",6.05,s*2.36,8.11,.33,true);
    }
  }
  // Rear lock bar and paired chrome rub rails.
  block(-8.75,-8.39,-.09,.09,3.14,5.9,"V","&");
  block(-8.78,-8.28,-1.76,1.76,2.5,3.06,"*","&");
  radiator(body,8.27,true,scale);
}

/** A resolved livery, in the same 32 headings and anchor convention
 * as motorcar(). The detailed body is generated once per zoom. */
export function logisticsVehicle(kind, heading, scale = 1) {
  const name = `${kind}-${heading}-${scale}`;
  if (!fleet.has(name)) {
    const rig=kind==="warehouse";
    if (!rig && kind!=="delivery") throw new RangeError("Unknown logistics vehicle");
    const mesh=coachwork(heading,scale,rig ? 28 : 18,rig ? 26 : 21,rig ? 15 : 10);
    (rig ? expressRig : deliveryVan)(tools(mesh),scale);
    const sprite=mesh.finish(kind);
    // Only the parked headings ever take part in a building depth test.
    fleet.set(name,{sprite, depth:heading%8===0 ? mesh.depth : null});
  }
  return fleet.get(name).sprite;
}

export function logisticsPatch(kind, heading, scale = 1, lights = false) {
  return roadPatch(heading,scale,lights,kind==="warehouse" ? 4 : 0);
}

// Keep the coachwork on the building's own depth buffer. A projecting
// awning can hide the rear of a trailer without hiding its tractor, and
// each quarter turn takes a fresh view of the parked vehicle.
export function parkedVehicle(kind, a, b, height, heading) {
  const rig=kind==="warehouse", length=rig?9:5.2;
  const w=heading%16 ? 2.4 : length, d=heading%16 ? length : 2.4;
  function traceAt(scale) {
    const angles=[];
    return (h,Y,px,py,turns=0)=>{
      const angle=(heading+turns*HEADINGS/4)%HEADINGS;
      if (!angles[turns]) {
        const sprite=logisticsVehicle(kind,angle,scale);
        angles[turns]={sprite,depth:fleet.get(`${kind}-${angle}-${scale}`).depth};
      }
      const {sprite,depth}=angles[turns];
      const x=Math.round(sprite.anchor[0]+2*scale*(h-a+b)*(turns&1 ? -1 : 1));
      const y=Math.round(sprite.anchor[1]+scale*(Y-a-b+height));
      const key=sprite.rows[y]?.[x];
      if (!key || key===".") return null;
      return {key,depth:Y+3*(height+depth[y*sprite.w+x]),face:1,light:.5};
    };
  }
  return box(a-w,a+w,b-d,b+d,height,height+(rig?13:12),{trace:traceAt(1),traceAt});
}
