// Opposing half gates. One pivot at each outside kerb, regardless of
// how many road strips the train has to clear. The signal is a separate
// sprite so the boom can sweep in front of the cast-iron pedestal.
import { blank, toRows, defineSprite } from "./format.js";
import { viewVector } from "../iso/rotation.js";
import { streetMarker } from "./streetlights.js";

const cache=new Map();
function arm(scale,x,y,count,step) {
  const name=`boom-${scale}-${x}-${y}-${count}-${step}`;
  if (cache.has(name)) return cache.get(name);
  const angle=(1-step/6)*1.31;
  const length=16*(count/2-.085), reach=length*Math.cos(angle);
  const dx=(x-y)*2*reach, dy=(x+y)*reach-length*Math.sin(angle);
  const ox=Math.ceil((4-Math.min(0,dx))*scale),oy=Math.ceil((8-Math.min(0,dy))*scale);
  const w=ox+Math.ceil((Math.max(0,dx)+4)*scale)+1,h=oy+Math.ceil((Math.max(0,dy)+3)*scale);
  const g=blank(w,h), n=Math.ceil(length*scale*4);
  function dot(x,y,r,c) {
    const a=Math.round(ox+x*scale), b=Math.round(oy+(y-4.5)*scale);
    const radius=Math.floor(r*scale);
    for(let p=-radius;p<=radius;p++)for(let q=-radius;q<=radius;q++)
      if(p*p+q*q<=radius*radius && g[b+q]) g[b+q][a+p]=c;
  }
  for(let layer=0;layer<3;layer++)for(let j=0;j<=n;j++){
    const u=j/n, red=Math.floor(u*length/2.08)%2 || u>.91;
    const color=layer===0 ? "_" : layer===1 ? red?"!":"P" : red?"#":"Z";
    dot(dx*u,dy*u+.48-.41*layer,layer===0?.67:.49,color);
  }
  dot(0,0,1.48,"_"); dot(0,-.23,1.04,":"); dot(0,-.3,.51,"]");
  if (step>=5) {dot(dx,dy,1.04,"!"); dot(dx,dy,.63,"8");}
  const sprite=defineSprite({name,rows:toRows(g),anchor:[ox,oy],tags:["street"]});
  cache.set(name,sprite);
  return sprite;
}

export function addGates(items,tx,ty,ns,count,scale,turns,progress,warn,flash) {
  for (const side of [-1,1]) {
    // The tracks run north/south when the road runs east/west.
    const edge=(count-1)/2+side*(count/2-.087);
    const along=-side*.395;
    const x=tx+(ns?along:edge), y=ty+(ns?edge:along);
    const [vx,vy]=viewVector(ns?0:-side,ns?-side:0,turns);
    const post=streetMarker("signal",x,y,scale,warn && flash===(side===1));
    items.push(post,{...post,sprite:arm(scale,vx,vy,count,Math.round(progress*6))});
  }
}
