// Brass headlamp glass and a loose wheel. Each phase is rasterised at
// the selected art resolution and shared between streets and rotations.
import { blank, defineSprite, toRows } from "./format.js";
const pieces=new Map();

export function railImpact(frame,s) {
  const k=s*16+frame;
  if (pieces.has(k)) return pieces.get(k);
  const ox=21*s, oy=23*s, g=blank(2*ox+1,oy+6*s+1);
  function fleck(x,y,r,ink) {
    const u=ox+Math.round(s*x), v=oy-Math.round(s*y);
    for (let b=-Math.ceil(r*s);b<=r*s;b++) for (let a=-Math.ceil(r*s);a<=r*s;a++) {
      if (Math.hypot(a,b)<=r*s && g[v+b] && u+a>=0 && u+a<=2*ox) g[v+b][u+a]=ink;
    }
  }
  if (frame<5) {
    const p=1-frame/5;
    for (let j=0;j<11;j++) {
      const a=2*Math.PI*j/11+.1;
      const r=(7.2+1.9*(j%3))*p;
      for (let u=1;u>0;u-=.035)
        fleck(u*r*Math.cos(a),6.7+u*r*Math.sin(a),.23+2*p*(1-u),
          u>.8 ? "8" : u>.6 ? "9" : "-");
    }
    fleck(0,6.7,3.36*p,"-");
  }
  const t=frame/15;
  for (let j=0;j<18;j++) {
    const p=t*(1.27+(j%4)*.24);
    const x=(j%2 ? -1:1)*(5+(j*7)%13);
    const v=11+(j*19)%20;
    if (p>=1) continue;
    for (let l=0;l<=6;l++) {
      const a=(.18+p*.82)*(1-.081*l);
      fleck(x*a,4+v*a-34*a*a,.6*(1-p),l===0 ? "-" : l<4 ? "9":"8");
    }
  }
  // A single rolling tyre bounces once and tips down on the road.
  const x=5+10*t, h=1.7+4*(1-t)+11*Math.abs(Math.sin(t*5.1))*(1-t);
  const c=Math.cos(t*8), b=Math.sin(t*8);
  for (let a=0;a<6.28;a+=.06) {
    const u=Math.cos(a)*(1.44+.45*c), v=Math.sin(a)*2.05;
    fleck(x+u,h+v,.69,"<");
    fleck(x+.6*u,h+.6*v,.27,v>0 ? "*":"^");
  }
  fleck(x,h,.68,"2");
  fleck(x+.39*c,h+.47*b,.42,"v");
  const sprite=defineSprite({name:"rail-impact-"+k,rows:toRows(g),anchor:[ox,oy],tags:["effect"]});
  pieces.set(k,sprite);
  return sprite;
}
