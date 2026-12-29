// House gardens and service lanes occupy part of the existing art footprint.
// Soil, residents, access, pollution and cost are still defined by the lot.
import { box, flatSkin } from "./solid.js";
import { hash } from "./terrain.js";

const coping = flatSkin("V","U","T");
const flags = {
  top(u,v) {
    if (u%3 < 0.18 || v%3 < 0.18) return "2";
    return hash(Math.floor(u/3), Math.floor(v/3), 21) > 0.75 ? "^" : "3";
  },
  side:()=> "2", end:()=> "1"
};

// Transform the solid before computing its shadow and sign sockets. Keep
// every window and every detail attached to its own patch of wall.
function inset(b, size, margin) {
  const faces = { ...b.faces };
  for (const side of ["side","end","top"]) {
    const paint=b.faces[side];
    if (paint) faces[side] = (u,v,x,y)=>paint(u/size,side==="top"?v/size:v,x,y);
  }
  if (typeof b.faces.glazing==="function") faces.glazing = (side,u,v)=>b.faces.glazing(side,u/size,side==="top"?v/size:v);
  if (b.faces.detail) faces.detail = (side,u,v,x,y,key,s)=>b.faces.detail(side,u/size,side==="top"?v/size:v,x,y,key,s);
  return box(margin+b.a0*size,margin+b.a1*size,margin+b.b0*size,margin+b.b1*size,b.c0,b.c1,faces);
}

function privet(style) {
  const bloom = style%3 === 0 ? "v" : style%3 === 1 ? "~" : "e";
  // Broad leaf masses hold at 1×. Flower flecks and smaller leaf tips break
  // up the crown at the close-up scales.
  return {
    top(u,v,x,y) {
      const seed=hash(Math.floor(u*2),Math.floor(v*2),style);
      if(seed>.85) return bloom;
      return seed>.38?"d":"c";
    },
    side:(u,k,x,y)=>k<.3&&hash(x,y,style)<.32 ? null : k<.8?"c":"b",
    end:(u,k)=>k<.6?"b":"a",
    detail(side,u,v,x,y,key) { return side==="top" && hash(x,y,style)<.20 ? "e" : key; }
  };
}
function garden(plan,style,tier) {
  const main=plan.filter(b=>b.c0<1 && b.c1>=6 && b.faces.glazing).sort((a,b)=>b.b1-a.b1)[0];
  if (!main) return;
  let doorway=(main.a0+main.a1)/2;
  // The distance from the actual door jambs keeps the path in front of
  // eccentric porches as well as conventional centred front doors.
  for(let u=.2; u<main.a1-main.a0; u+=.2) if(main.faces.side(u,main.c1-main.c0-2,0,0)==="+"){
    doorway=Math.min(12.75,Math.max(3.25,main.a0+u+0.9));
    break;
  }
  const start=Math.max(main.b1,11.5);
  for(let y=start;y<15.8;y+=1.15){
    plan.push(box(doorway-1,doorway+1,y,Math.min(15.9,y+0.94),0,0.27,coping));
  }
  if(tier===3) return;
  const shrubs = privet(style);
  const hedge=(a,b)=>{
    if (b-a<1) return;
    const h=style%2 ? 1.55 : 2;
    plan.push(box(a,b,14.3,15.5,0,h,shrubs));
    if (style%3===2) plan.push(box(a,b,15.45,15.85,0,0.7,coping));
  };
  hedge(.75,doorway-1.45);
  hedge(doorway+1.45,15.25);
  if(style%3===0) plan.push(box(14.15,15.5,3,13.4,0,1.3,shrubs));
}

export function setBack(boxes,zone,tier,style) {
  if(zone===2) return boxes;
  const size = zone===1 ? [0,0.77,0.83,0.91][tier] : [0,0.825,0.855,0.90][tier];
  const margin=8*(1-size);
  const result=boxes.map(b=>inset(b,size,margin));
  if (zone===1) garden(result,style,tier);
  else {
    result.push(box(.2,15.8,.2,15.8,0,.11,flags));
    if(tier<3 && style%3===1) {
      result.push(box(1.3,3.6,14.22,15.6,.11,1.6,flatSkin("u","s","r")));
      result.push(box(3.9,5.4,14.28,15.6,.11,2.26,flatSkin("t","r","q")));
    }
  }
  return result;
}
