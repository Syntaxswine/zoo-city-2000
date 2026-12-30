// Cast-iron fittings. The round cross-sections are drawn in profile, with
// one small specular ridge to keep the posts legible against dark brick.
import { defineSprite, blank, toRows } from "./format.js";
import { hash } from "./terrain.js";
import { toScreen, HALF_H } from "../iso/iso.js";

const SPRITES = new Map();
function furniture(type, scale, evening) {
  const name = "kerb-" + type + "-" + scale + (evening ? "-lit" : "");
  if (SPRITES.has(name)) return SPRITES.get(name);
  const ox=9*scale, oy=26*scale;
  const g=blank(ox*2+1,oy+3*scale);
  const draw = (cx,h,r,keys) => {
    const y=oy-Math.round(h*scale);
    const radius=r*scale;
    for(let x=Math.ceil(cx*scale-radius); x<=Math.floor(cx*scale+radius); x++){
      const t=(x-cx*scale+radius)/(2*radius);
      g[y][x+ox]=keys[Math.min(keys.length-1,Math.floor(t*keys.length))];
    }
  };
  const band=(start,h,r,keys,x=0)=>{
    for(let j=0;j<Math.ceil(h*scale);j++)draw(x,start+j/scale,r,keys);
  };
  const metal="_;/:__", aged="j|lkjj", brass="}V]}", red="!$#@!", rim="_;:__";
  band(-0.5,0.8,2,"_:::__");
  if (type === "bin") {
    // A ribbed galvanized dustbin with a rolled rim and loop handle.
    band(-.2,.6,2.56,metal);
    band(.4,3.45,2.15,"_;(*&&;:/;:");
    band(1,.3,2.22,";*&&:");
    band(3.65,.65,2.39,"_;*&&:");
    band(4.24,.6,2.32,";((*&");
    band(4.82,.45,1.68,"**(&");
    band(5.08,.64,.7,"_&:");
  } else if (type === "signal") {
    // Painted crossbuck above a pair of cast-iron warning lamps.
    band(0,1.26,1.6,metal);
    band(1,11,.56,metal);
    band(8,.72,3.1,rim);
    for (const x of [-1.7,1.7]) {
      band(7,2.7,1.52,rim,x);
      band(7.52,1.7,.98,evening ? "88$8" : ",)!",x);
    }
    for (let j=0; j<=4*scale; j++) {
      for (const side of [-1,1]) {
        const x = side * (j/scale-2)*1.5;
        draw(x,10.45+j/scale,1.06,rim);
        draw(x,10.79+j/scale,.76,j<scale || j>3*scale ? "###" : "ZZv");
      }
    }
  } else if(type==="lamp" || type==="twin"){
    band(0,1.2,1.86,metal);band(1,3,1.14,aged);band(3.8,0.55,1.28,brass);
    band(4.25,13,0.53,metal);band(6,0.52,0.8,aged);band(15.25,0.65,0.8,brass);
    band(16,1,1.22,aged);band(17,0.55,1.6,metal);
    for (const x of type==="lamp" ? [0] : [-4.3,4.3]) {
      if (x) {
        band(16.5,0.86,2.4,aged,x/2);
        for(let j=0;j<4*scale;j++) draw(x*j/(4*scale),13+j/scale,0.63,metal);
      }
      band(17.3,0.9,1.48,brass,x);
      for(let j=0;j<5*scale;j++){
        const t=j/(5*scale);
        const r=1.26+1.25*Math.sin(Math.PI*t)**0.64;
        draw(x,18+j/scale,r,evening?"]-vv-v-]":";(*v*;:");
      }
      band(22.85,0.75,2.28,metal,x);band(23.55,0.68,1.4,aged,x);band(24.2,1.4,0.48,brass,x);
    }
  } else if(type==="hydrant"){
    band(0,1,2.05,red);band(0.8,4,1.55,red);band(2.5,1.4,2.55,brass);
    band(4.5,0.7,1.9,rim);band(5,0.8,1.65,red);band(5.8,0.75,0.86,brass);
  } else {
    // Enamel mail pillar, letter slot and a small collection notice.
    band(0,1.5,2.28,metal);band(1.5,6.4,2.1,aged);band(3,1.7,0.9,"VVU",-0.5);
    band(6,0.7,1.42,"<_<",-0.3);band(7.6,0.55,2.42,brass);
    band(8,1,2.6,metal);band(9,0.73,1.81,aged);
  }
  const sprite=defineSprite({name,rows:toRows(g),anchor:[ox,oy],tags:["street"]});
  SPRITES.set(name,sprite);
  return sprite;
}

export function streetMarker(type, tx, ty, scale, lit = false) {
  return { tx, ty, sprite:furniture(type,scale,lit), kind:"walker", ambientScale:scale, liftY:0 };
}

// Level crossings, bridges and open stretches have no furniture. On
// straights the sidewalk centreline is 6.3 units out. Corners use both
// offsets to clear the actual intersection.
export function streetFitting(tx,ty,mask,scale,evening,pair=0,branch=0) {
  if (pair) {
    pair &= 15;
    branch &= 15;
    // The centre strip has no pavement. A three-tile cross street
    // also has no corner for a lamp at the middle of its mouth.
    if (pair===5 || pair===10 || branch===5 || branch===10) return null;
    const across=!!(pair&5);
    const outer=pair===1 || pair===8 ? .395 : -.395;
    const corner=mask & (pair===1 ? 4 : pair===2 ? 8 : pair===4 ? 1 : 2);
    // Stagger the two rows of lanterns. Only a real turn needs a
    // corner fitting. The centre line always stays clear.
    if (!corner && (across ? tx : ty)%4 !== (outer>0 ? 1 : 3)) return null;
    const along=corner ? (branch ? (branch===2 || branch===4 ? -.395 : .395) : -outer) : 0;
    const twin=corner || hash(tx,ty,142)<.35;
    return { ...streetMarker(twin ? "twin" : "lamp",tx+(across ? along : outer),
      ty+(across ? outer : along),scale,evening),lights:twin ? 2 : 1 };
  }
  const side = hash(tx,ty,519)<0.5 ? -0.395 : 0.395;
  const corner = mask===15 || mask===14 || mask===13 || mask===11 || mask===7;
  const straight = mask===5 || mask===10;
  if(!corner && !straight) return null;
  const parity = mask===5 ? ty : tx;
  const pick = hash(tx,ty,142);
  if (!corner && parity%3!==1) return null;
  if (!corner && pick<0.15) return null;
  const kind = corner ? (pick<0.66?"twin":"lamp") : pick<0.28?"hydrant":pick<0.39?"post":"lamp";
  return {
    tx:tx+(mask===10?0:side), ty:ty+(mask===5?0:corner?-0.395:side),
    sprite:furniture(kind,scale,evening),kind:"walker",ambientScale:scale,liftY:0,
    lights:kind==="twin"?2:kind==="lamp"?1:0,
  };
}

// Draw pools on the ground before the back-to-front sprite pass. Lantern
// haloes are painted at their post's own depth, so walls occlude them.
const gradients = new Map();
function falloff(rx,ry,strength,shadow=false) {
  const id=[rx,ry,strength,shadow].join("/");
  if (gradients.has(id)) return gradients.get(id);
  const canvas = document.createElement("canvas");
  const w=canvas.width=2*rx+1, h=canvas.height=2*ry+1;
  const ctx = canvas.getContext("2d");
  const rgba=new Uint8ClampedArray(w*h*4);
  for(let y=-ry;y<=ry;y++) for(let x=-rx;x<=rx;x++){
    const d=(x/rx)**2+(y/ry)**2;
    if(d>=1) continue;
    const p=4*((y+ry)*w+x+rx);
    rgba[p]=shadow?26:255;rgba[p+1]=shadow?20:118+64*(1-d);rgba[p+2]=shadow?17:42+48*(1-d);
    // Broken ribbons of amber on wet paving directly under the lamp.
    const cast=ry<rx && !shadow && y>0;
    const strip=cast ? Math.max(0,1-Math.abs(x/rx)*8)*
      Math.max(0,hash(Math.floor(x*36/rx),Math.floor(y*30/ry),57)-.28) : 0;
    rgba[p+3]=Math.round((strength+strip*142)*(1-d)**3);
  }
  ctx.putImageData(new ImageData(rgba,w,h),0,0);
  gradients.set(id,canvas);
  return canvas;
}
export function lightSidewalks(ctx,base,scale,fittings,amount) {
  if (!fittings.length) return;
  ctx.setTransform(base.z/scale,0,0,base.z/scale,base.tx,base.ty);
  const pool=falloff(46*scale,23*scale,101);
  const foot=falloff(5*scale,3*scale,140,true);
  for(const item of fittings){
    const [sx,sy]=toScreen(item.tx,item.ty);
    const x=Math.round(sx*scale),y=Math.round((sy+HALF_H)*scale);
    if (amount && item.lights){
      ctx.globalAlpha=amount;
      ctx.drawImage(pool,x-46*scale,y-23*scale);
    }
    ctx.globalAlpha=1;
    ctx.drawImage(foot,x-5*scale,y-3*scale);
  }
}
export function lanternGlass(ctx,scale,lights,amount) {
  ctx.globalAlpha=amount;
  const halo=falloff(16*scale,16*scale,86);
  for(const x of lights===2?[-4.3,4.3]:[0]) ctx.drawImage(halo,Math.round((x-16)*scale),Math.round(-36.5*scale));
  ctx.globalAlpha=1;
}
