// Roadside details use the car's projection and its painter key. The
// officer walks on the road itself, so the near door can hide his legs.
import { blank, defineSprite, toRows } from "./format.js";
import { HEADINGS } from "./motorcars.js";
import { appendRiskWake } from "./risky-driving.js";
import { walkerZ } from "../iso/painter.js";

const cache=new Map();
const {abs,ceil,cos,floor,max,min,round,sin}=Math;
const clamp=x=>min(1,max(0,x));
const ease=x=>x*x*(3-2*x);

// Small indexed drawings with the origin at the officer's feet or bulb.
// The same outlines are sampled afresh at each of the three resolutions.
function drawing(name,s,w,h,base,mirror,paint){
  if(cache.has(name))return cache.get(name);
  const ox=w*s,oy=base*s,grid=blank(2*ox+1,h*s+1);
  const dot=(x,y,key)=>{
    const i=ox+mirror*x,j=oy-y;
    if(grid[j] && i>=0 && i<=2*ox)grid[j][i]=key;
  };
  function oval(x,y,a,b,key) {
    const rx=max(a*s,.55),ry=max(b*s,.55);
    for(let j=ceil(y*s-ry);j<=y*s+ry;j++)for(let i=ceil(x*s-rx);i<=x*s+rx;i++)
      if(((i-x*s)/rx)**2+((j-y*s)/ry)**2<=1)dot(i,j,key);
  }
  function line(key,r,x,y,u,v){
    const n=ceil(Math.hypot(x-u,y-v)*s*1.7)+1;
    for(let i=0;i<=n;i++)oval(x+(u-x)*i/n,y+(v-y)*i/n,r,r,key);
  }
  function fill(key,...p) {
    for(let j=0;j<=h*s;j++){
      const y=(oy-j)/s,cut=[];
      for(let i=0;i<p.length;i+=2) {
        const x=p[i],a=p[i+1],u=p[(i+2)%p.length],b=p[(i+3)%p.length];
        if((a>y)!==(b>y))cut.push(s*(x+(u-x)*(y-a)/(b-a)));
      }
      cut.sort((a,b)=>a-b);
      for(let i=0;i<cut.length;i+=2)for(let x=ceil(cut[i]);x<=cut[i+1];x++)dot(x,oy-j,key);
    }
  }
  paint(oval,line,fill);
  const sprite=defineSprite({name,anchor:[ox,oy],rows:toRows(grid),tags:["traffic-stop",name.split("-")[0]]});
  cache.set(name,sprite);
  return sprite;
}

function constable(s,mirror,back,step){
  const name=`officer-${s}-${mirror}-${+back}-${step}`;
  return drawing(name,s,10,21,20,mirror,(oval,line,fill)=>{
    // 0..3 are a stride, 4..9 pencil strokes, 10..12 the handover.
    const walking=step<4,reach=max(0,step-9)/3;
    const stride=walking?[1,0,-1,0][step]:0;
    const bob=walking ? abs(stride)*.36 : step%3===1 ? .19 : 0;
    const tail=walking?stride*.67:bob*2;
    fill("w",-1,5,-3,3,-5,3,-7.8,6+tail,-7.6,9+tail,-5.3,7+tail,-2.8,6);
    fill("y",-1.5,5.7,-4.1,3.6,-6,4.4,-7.3,7+tail,-5,6.8+tail);
    fill("(", -7.7,8.9+tail,-5.6,7.2+tail,-5.9,6.4+tail,-5.2,6+tail,-6.8,5.1+tail);
    // Pleated trousers and polished high boots.
    for(const side of [-1,1]){
      const leg=side*(1.14+stride*.83),heel=walking && !stride && side===(step===1?1:-1)?1.15:0;
      line("_",1,side*1.08,5.42,leg,heel+1.29);
      line(":",.59,side*1.12,4.56,leg,heel+2.26);
      line("<",.9,leg,heel+1.9,leg,heel+.65);
      oval(leg+.44,heel+.52,1.19,.66,"+");
      if(s>1)line("^",.16,leg+.49,heel+.88,leg+1.13,heel+.75);
    }
    const y=9.8+bob;
    // Tunic, brass epaulettes and the diagonal leather cross strap.
    fill("_",-2.95,y-.8,-1.62,y+.29,1.8,y+.29,2.9,y-1.2,2.31,6,2.56,4.11,-2.6,4.11);
    fill(":",-2.39,y-.91,-1.58,y+.1,1.62,y,1.5,4.81,-2.17,4.81);
    line(";",.28,-2.01,5.37,-2.11,8.37);
    line("q",.46,-1.54,y-.4,1.43,5.76);
    line("x",.16,-1.74,y-.38,1.24,5.78);
    line("q",.47,-2.27,5.51,2.16,5.51);
    line("]",.29,back?-1:.79,5.52,back?-.57:1.53,5.52);
    line("]",.35,-2.93,y-.73,-1.82,y-.43);
    if(!back) {
      fill("v",.13,y+.29,1.92,y+.18,1.37,y-1.61);
      for(let i=0;i<3;i++)oval(1.45,y-1.65-i*.91,.24,.23,"]");
      fill("-",-.94,y-1.17,-.19,y-1.51,-.37,y-2.06,-.91,y-2.46,-1.46,y-1.98,-1.55,y-1.43);
    }
    // Fox mask, projecting muzzle and two ears above the hatband.
    const chin=y-.4;
    oval(0,chin+2.69,3.54,3.19,"w");
    oval(-.15,chin+2.72,3.27,2.95,"x");
    fill("w",-2.77,chin+3.4,-4.06,chin+6.81,-4.28,chin+9.67,-.28,chin+5.76);
    fill("y",-2.84,chin+4.82,-3.95,chin+9.18,-.61,chin+5.42);
    fill("w",-3.62,chin+6.7,-3.32,chin+8.23,-1.68,chin+5.82);
    fill("x",.64,chin+5.89,3.23,chin+9.29,3.35,chin+4.53);
    fill("z",1.51,chin+6.42,3.03,chin+8.71,3,chin+5.99);
    if(back){
      fill("y",-2.8,chin+1.2,-2.56,chin+3.55,.35,chin+3.4,1.7,chin+1.28,.36,chin+.22);
      oval(2.95,chin+1.97,1.22,.89,"S");
      oval(4,chin+2.07,.55,.44,"+");
    }else{
      oval(.24,chin+2.97,3.12,2.64,"y");
      fill("Z",-3.33,chin+2.52,-1.03,chin+.26,.6,chin-.19,3.84,chin+.94,4.49,chin+1.98,1.45,chin+2.34,.48,chin+1.36);
      oval(2.47,chin+1.39,1.76,.89,"(");
      oval(4.03,chin+1.96,.75,.61,"+");
      oval(.18,chin+2.92,.61,.78,"+");
      oval(2.85,chin+2.96,.36,.62,"+");
      if(s>1)oval(.03,chin+3.22,.23,.23,"Z");
      line("w",.16,2.84,chin+.97,3.62,chin+1.24);
    }
    // A wide peaked cap with a nickel visor and municipal shield.
    const h=chin+4.14;
    fill("_",-3.53,h-.02,-4.22,h+1.8,-2.65,h+3.19,1.66,h+4.03,3.87,h+2.59,3.22,h-.03);
    fill(":",-3.3,h+1.17,-3.76,h+1.81,-2.42,h+2.94,1.55,h+3.64,3.43,h+2.46,2.95,h+1.26);
    line(";",.35,-3.11,h+2.13,1.4,h+3.64);
    line("]",.24,-3,h+.62,3,h+.83);
    fill("<",-.61,h+.44,3.01,h+.65,4.99,h-.16,4.19,h-.67,.91,h-.57);
    if(!back || s>1){
      const x=back?2.75:1.17;
      fill("[",x-1.09,h+2.45,x,h+2.79,x+1.1,h+2.45,x+.76,h+1.45,x,h+.81,x-.76,h+1.45);
      oval(x,h+1.92,.71,.78,"9");
      if(s>1)oval(x-.2,h+2.18,.23,.26,"v");
    }
    if(walking){
      for(const side of [1,-1]){
        const elbow=side*(2.92+.45*stride),hand=side*(2.27+stride*1.41);
        line("_",.89,side*2.24,y-1,elbow,7.16);
        line(":",.81,elbow,7.16,hand,5.63);
        oval(hand,5.13,.69,.79,"(");
      }
      return;
    }
    // Carbon-copy pad, pencil and white gauntlets. The nib travels in
    // short rows, then the top sheet is extended towards the window.
    const x=3.79+reach*1.43,p=7.53+.39*reach+bob;
    line("_",.91,2.22,y-1.27,x+.85,p-.96);
    fill("q",x-2.58,p+.32,x+1.51,p+1.64,x+2.17,p-.43,x-1.71,p-2.06);
    fill("V",x-2.31,p+.32,x+1.43,p+1.42,x+1.91,p-.28,x-1.53,p-1.72);
    fill("(",x-2.29,p+.41,x+1.42,p+1.41,x+1.87,p+.03,x-1.54,p-1.39);
    line("~",.17,x-1.4,p+.24,x+1.14,p+.97);
    if(s>1)line("&",.12,x-.77,p-.49,x+1.13,p+.16);
    oval(x+1.09,p-.96,.79,.69,"Z");
    const nib=x-.72+(step%3)*.78, v=p+.17*(step%3)-(step>6 ? .55 : .09);
    const glove=reach?x-1.58:nib-1.31;
    line("_",1.04,-2.12,y-1.34,-2.44,6.88);
    line(":",.87,-2.53,6.95,glove-.23,p-.11);
    line("]",.28,-1.05,6.31,-.79,7.8);
    if(!reach)line("]",.23,nib,v,nib-2.46,v+2.14);
    oval(glove,p,.88,.86,"S");
    oval(glove-.25,p+.21,.74,.59,"(");
    if(!reach) {
      line("9",.17,nib-.19,v+.18,nib-.81,v+.79);
      line("9",.19,nib-1.65,v+1.4,nib-2.23,v+1.91);
      oval(nib,v,.22,.2,"+");
    }else{
      fill("v",x+.76,p+.36,x+2.64,p+.4+reach,x+3.31,p+2.02+reach,x+1.07,p+1.86);
      line("~",.18,x+1.72,p+1.6,x+2.81,p+1.48+reach);
    }
  });
}

function light(s,kind) {
  return drawing(kind+"-"+s,s,8,15,7,1,(oval,line)=>{
    if(kind==="contact")oval(0,0,4,1.64,"+");
    if(kind==="brake") {
      oval(0,0,1.12,1.02,"0");
      oval(-.22,.17,.47,.42,"8");
    }
    if(kind==="brakeglow")oval(0,0,2.39,1.71,"0");
    if(kind==="beacon") {
      oval(0,0,1.57,1.58,"0");
      line("8",.42,-.96,.01,.97,.01);
      oval(-.31,.37,.56,.68,"9");
    }
    if(kind==="beam"){
      oval(0,0,3.09,2.86,"0");
      line("0",.44,-6.7,0,6.7,0);
    }
    if(kind==="bloom")oval(0,0,5.27,4.74,"0");
  });
}

/** Add the art alongside the vehicle. t is seconds since phase entry.
 * A reduced-motion scene holds the writing pose with steady lights. */
export function appendStopArt(items,item,heading,role,phase,t,night,still) {
  if(![1,2,4].includes(item.ambientScale) || !Number.isFinite(t))return;
  const scale=item.ambientScale, angle=heading*2*Math.PI/HEADINGS,c=cos(angle),s=sin(angle);
  const z=item.z ?? walkerZ(item.tx,item.ty);
  const position=(u,v)=>({tx:item.tx+(u*c-v*s)/16,ty:item.ty+(u*s+v*c)/16});
  const lamp=(point,h,kind,alpha,layer)=>{
    items.push({...item,...point,sprite:light(scale,kind),z:z+layer*.01,
      liftY:(item.liftY??0)+h,keyAt:item.keyAt || [item.tx,item.ty],tint:null,alpha});
  };
  if(role==="police") {
    const at=position(-1.08,0), flash=still || floor(t*4)%2===0;
    const pulse=still?1:(1+sin(t*4*Math.PI))*.5;
    lamp(at,12.26,"bloom",(.05+.18*pulse)*(night?1:.78),1);
    lamp(at,12.26,"beam",(.09+.35*pulse)*(night?1:.86),2);
    lamp(at,12.26,"beacon",flash ? .97 : .24,3);
    return;
  }
  if(phase==="chase" || phase==="escape"){
    if(!still)appendRiskWake(items,{...item,z:z-.01},heading,t,night);
    return;
  }
  // The red lenses face aft and disappear behind the rear wings.
  if(c+s<.09){
    for(const side of [-1,1]){
      // In profile the far lens is behind the boot lid.
      if(c+s>-.32 && side*(c-s)<0)continue;
      const at=position(item.sprite.name.startsWith("motor-lorry")?-4.90:-4.72,side*1.46);
      lamp(at,3.44,"brakeglow",night ? .32 : .17,1);
      lamp(at,3.44,"brake",phase==="pulling" ? .96 : .76,2);
    }
  }
  if(phase!=="ticket")return;
  const time=still?1.57:t, progress=ease(clamp(time/.65));
  const at=position(-8.5+8.13*progress,-3.94-.28*sin(progress*Math.PI));
  const walk=time<.65;
  const step=walk ? floor(time*10)%4:time<2.48 ? 4+floor((time-.65)*7)%6:10+min(2,floor((time-2.48)*8));
  const mirror=(walk?c-s:-s-c)<0?-1:1,back=(walk?c+s:c-s)<0;
  const alpha=still?1:min(clamp(time/.09),clamp((3-time)/.14));
  if(alpha<=0)return;
  const actor={...at,kind:"walker",ambientScale:scale,liftY:item.liftY??0};
  items.push({...actor,sprite:light(scale,"contact"),alpha:alpha*.48});
  items.push({...actor,sprite:constable(scale,mirror,back,step),alpha});
}
