// The ice house and tiled stalls are joined by an auction hall at the
// large exchange. A raised clock and winged balance mark the front door.
import { flatSkin } from "./solid.js";
import { parkedVehicle } from "./logistics.js";
import { brass, iron, steel, slate, stone, ivory, brick, enamel, clear } from "./market-fixtures.js";
import { lettering, balance, skylight, scales, stall } from "./market-stalls.js";

const {abs,floor,hypot,sin,min,max}=Math;
const claret=",)~`", bottle="jkl|", curry="}[]V";
const ice=flatSkin("Z","(","=");
const vent={...steel,side:(u,v)=>v%1.03<.29 ? "/" : "_",end:(u,v)=>v%1.03<.29 ? ";" : "<",detail:clear};

function clock(w,h) {
  const paint=(u,k)=>{
    const x=(u/w-.5)*2,y=(k/h-.5)*2,r=hypot(x,y);
    if(r>.98) return "j";
    if(r>.91) return "]";
    if(r>.86) return "{";
    if(r>.79) return "V";
    if(r>.61 && abs(sin(6*Math.atan2(y,x)))<.29) return "j";
    if(r<.086 || r<.65 && abs(.64*x+y)<.052 && x>0 ||
        r<.47 && x<0 && abs(x*.73-y)<.07) return "_";
    return r<.33 ? "v":"V";
  };
  return {...brass,side:paint,end:paint,back:paint,left:paint,detail:clear};
}

function glazing(w,h,bays) {
  const skin=brick(h), pitch=w/bays, r=pitch*.38;
  const wall=(u,k,x,y)=>{
    const dx=abs(u%pitch-pitch/2);
    const dy=max(0,5.76-k);
    const edge=hypot(dx,dy*.64);
    if (k>h-2.71 || edge>r+.43) return skin.side(u,k,x,y);
    if (edge>r) return "V";
    if (dx<.196 || abs(k-5.76)<.22 || k>5.76 && k%5.36<.24 || dx%1.46<.14) return "j";
    if (dy && abs(sin(6*Math.atan2(dy,dx)))<.29) return ":";
    if (k>h-3.23) return "U";
    return dy || floor(k/5.36+u/pitch)%3===2 ? "-":(u+.26*k)%3.44<.61 ? "=":"H";
  };
  return wall;
}

function chiller(port,x,y,w,d,h) {
  const {put,round,stage}=port;
  put(x,y,w,d,.6,h,brick(h));
  put(x-.27,y-.24,w+.54,d+.48,h+.6,.61,stone);
  put(x-.44,y-.38,w+.88,d+.76,h+1.21,.55,enamel);
  put(x+.46,y+.41,w-.92,d-.82,h+1.76,.56,slate);
  const roller=(u,k)=>min(u,w-2.4-u)<.42 || k<.48 ? "j" : k%1.16<.26 ? ";":"*";
  put(x+1.2,y+d-.14,w-2.4,.44,.6,h-5.66,{...iron,side:roller,detail:clear});
  put(x+.34,y+d-.12,w-.68,.77,h-4.67,4.92,lettering(w-.68,4.92,"ICE","j"));
  put(x-.24,y+d-.6,w+.48,1.67,h+.23,.46,brass);
  for(const i of [x+.17,x+w-.78]) put(i,y+d-.21,.61,.79,.6,h-.6,stone);
  for(const i of [x-.19,x+w-.47]) {
    put(i,y+d*.21,.65,d*.54,3.12,h-5.97,vent);
    put(i-.1,y+d*.21-.24,.85,d*.54+.48,h-2.86,.41,stone);
  }
  put(x+.82,y+1.31,w*.49,d*.49,h+2.32,2.42,vent);
  put(x+.63,y+1.11,w*.49+.38,d*.49+.34,h+4.74,.56,steel);
  if(stage>=2) {
    round(x+.79*w,y+.38*d,1.51,h+2.32,3.81,"_:;/");
    round(x+.79*w,y+.38*d,1.76,h+6.13,.66,"}[]V");
    round(x+.79*w,y+.38*d,1.13,h+6.79,.56,"_:;/");
  }
}

function iceBlocks(port,x,y) {
  const {put}=port;
  put(x,y,5.51,3.42,.6,.69,steel);
  for(const a of [x+.17,x+2.84]) {
    put(a,y+.13,2.51,3.1,1.29,2.83,ice);
    put(a+.23,y+.36,1.95,2.49,4.12,.21,ice);
  }
  put(x+1.46,y+.35,2.71,2.47,4.33,2.42,ice);
}

// A projecting lantern sign, with the same brass scales carried by the
// market drays. The short version marks the gateway of the local shop.
function banner(port,x,y) {
  const {put,round}=port;
  round(x,y,.64,.6,16.41,"jkl|");
  round(x,y,.91,.6,3.34,"_:;/");
  round(x,y,.96,16.73,.88,"}[]V");
  put(x-8.48,y-.26,9.52,.52,15.56,.62,enamel);
  for(const i of [x-7.63,x-1.88]) put(i,y-.13,.19,.26,13.55,2.16,brass);
  put(x-8.51,y-.34,7.89,.68,5.73,8.12,balance(7.89,8.12,","));
}

export function village(port) {
  stall(port,3.66,18.49,20.88,bottle,"BUTCHER",true);
  chiller(port,30.4,4.32,12.06,8.14,11.38);
  banner(port,16.92,41.86);
  if(port.stage>=1) port.crates(4.66,26.91,port.stage>=4);
  if(port.stage>=4) iceBlocks(port,19.1,28.14);
  if(port.stage>=6) port.post(4.92,37.02,12.61);
}

function exchange(port) {
  const {put,round,post,stage}=port;
  const wings=[6.5,89.5];
  for (const x of wings) {
    const w=48,d=21.7,h=25.5;
    const wall=glazing(w,h,7), end=glazing(d,h,3);
    put(x,4.73,w,d,.6,h,{...brick(h),side:wall,back:wall,left:end,end,detail:clear});
    put(x-.45,4.28,w+.9,d+.9,.61,2.32,stone);
    put(x-.37,4.36,w+.74,d+.74,h-1.32,.86,brass);
    put(x-.68,4.05,w+1.36,d+1.36,h+.6,1.45,enamel);
    skylight(put(x,4.71,w,d,h+2.05,9.34,{}));
    for (let i=0;i<=7;i++) {
      const a=x+w*i/7;
      put(a-.44,4.28,.88,1.21,.6,h+.37,brick(h));
      put(a-.63,4.04,1.26,1.54,h-3.83,2.44,stone);
    }
    for(const i of [x+.64,x+40.29]){
      put(i,4.1,7.1,.78,.6,11.91,vent);
      put(i-.52,2.68,8.14,2.72,12.51,.64,enamel);
    }
  }
  // A pair of open entrance bays under a long illuminated marquee.
  put(54.5,5.07,35,28.58,.6,32.84,{...brick(32.84),back:glazing(35,32.84,5)});
  put(53.43,4.25,37.14,30.22,33.44,1.14,stone);
  put(53.15,4,37.7,30.72,34.58,1.31,enamel);
  put(54.86,5.43,34.28,27.86,35.89,.67,slate);
  for (const a of [60.19,73.31]) {
    const portal=(u,k)=> k<3.3 && u%1.64>.23 ? "-" : k<3.58 || u%5.25<.31 ? "j" :
      k>12.1 ? "Q" : u%1.56<.24 || abs(k-8.7)<.19 ? "k":"H";
    put(a,33.28,10.52,.67,.61,16.49,{...iron,side:portal,detail:clear});
    put(a-.72,33.91,11.96,3.1,.61,.46,stone);
    put(a-.64,33.91,11.81,1.38,1.07,.49,ivory);
  }
  put(56.87,33.12,30.26,6.16,17.11,1.15,enamel);
  put(56.61,32.98,30.78,6.55,18.26,.63,brass);
  put(56.94,33.88,30.12,1.13,19.62,11.57,lettering(30.12,11.57,"MARKET","j",true));
  put(57,4.39,30,.86,20.11,10.61,lettering(30,10.61,"MARKET","j"));
  for(const a of [54.18,86.82]) {
    put(a,29.8,3,6.73,.6,37.28,brick(37.28));
    put(a-.24,29.56,3.48,7.21,.6,4.32,ivory);
    put(a+.61,36.42,1.78,.47,6.54,25.18,{...enamel,
      side:(u,k)=>u<.38 || u>1.42 || k%4.25<.31 ? "j":"-",detail:clear});
    put(a-.32,29.47,3.64,7.39,37.88,.87,brass);
    put(a-.14,29.72,3.28,6.89,38.75,.69,enamel);
    post(a+1.5,39.63,16.23);
  }
  // Copper lantern over the clock. A small marble clock on
  // each of the four sides keeps the tower readable from a turned view.
  const w=17.2, body=brick(19.72);
  put(63.4,11.86,w,w,35.88,19.72,body);
  put(62.23,10.69,19.54,19.54,36.38,1.44,stone);
  put(62.89,11.35,18.22,18.22,38.01,.84,brass);
  for(const a of [63.21,79.44]) for(const b of [11.67,27.9]) {
    put(a,b,1.35,1.35,36.22,20.33,ivory);
    put(a-.2,b-.2,1.75,1.75,56.55,1.11,brass);
  }
  const dial=clock(9,15.33);
  for (const y of [11.19,28.73]) put(67.5,y,9,1.04,39.18,15.33,dial);
  for (const x of [62.73,80.27]) put(x,15.96,1.04,9,39.18,15.33,dial);
  put(62.38,10.84,19.24,19.24,55.6,1.1,enamel);
  put(62.16,10.62,19.68,19.68,56.7,.66,brass);
  put(63.21,11.67,17.58,17.58,57.36,.81,slate);
  const copper=(cap,light,a,c)=>{
    const rib=abs(sin(8*a));
    if(c<59.32 || rib<.091) return "[";
    return "jjkkl|"[min(5,floor(6*light))];
  };
  round(72,20.46,8.46,58.17,10.67,copper,1,1,true);
  round(72,20.46,2.41,68.24,1.16,"}[]V");
  if(stage>=4) {
    round(72,20.46,1.83,69.4,4.1,(cap,l,a)=>abs(sin(4*a))<.28 ? "j":"-");
    round(72,20.46,2.21,73.5,2.58,"jkl|",1,.18);
    round(72,20.46,.49,76.08,3.44,"}[]V",1,.03);
  }
}

function gateway(port) {
  const {put,lantern}=port;
  for (const x of [62.88,78.62]) {
    put(x,136.34,2.5,3.34,.6,16.65,brick(16.65));
    put(x-.31,136.01,3.12,4,1,3.55,stone);
    put(x-.42,135.96,3.34,4.1,17.25,.55,brass);
    put(x-.24,136.14,2.98,3.74,17.8,.84,enamel);
    lantern(x+1.25,138.01,18.64);
  }
  put(64.21,137.45,15.58,1.14,13.78,1.32,enamel);
  put(67,137.36,10,1.37,11.64,8.16,balance(10,8.16,","));
}

export function cityExchange(port) {
  const {stage,put,round,post,crates}=port;
  exchange(port);
  for(const [x,dye,sign] of [[7.82,claret,"BEEF"],[31.34,bottle,"CHOPS"],
    [90.94,curry,"MEATS"],[114.46,claret,"PORK"]]) stall(port,x,39.44,21.72,dye,sign);
  stall(port,9.6,77.03,28.04,bottle,"BUTCHER");
  stall(port,106.36,77.03,28.04,claret,"BUTCHER");
  chiller(port,43.34,55.57,15.39,17.81,14.12);
  put(81.98,54.6,18.13,13.64,.6,2.72,brick(2.72));
  put(81.73,54.35,18.63,14.14,3.32,.68,stone);
  // Loading platform: a low timber trolley under a riveted travelling
  // hoist, blocks on the ice rack and slatted wooden dispatch cases.
  for (const x of [82.68,99.34]) {
    put(x-.39,57.03,.78,1.12,4,12.2,steel);
    put(x-.63,56.76,1.26,1.66,4,1.88,iron);
    put(x-.64,56.75,1.28,1.68,14.61,.41,brass);
  }
  put(81.89,56.8,18.24,1.58,16.2,1.69,
    {...steel,side:(u,k)=>k<.29 || k>1.38 ? "[" : u%1.67<.16 ? "V":":",detail:clear});
  put(89.15,56.27,2.31,2.67,15.44,2.97,brass);
  put(90.19,57.17,.29,.32,9.01,6.43,iron);
  put(89.78,56.83,1.11,1.04,8.37,.72,steel);
  put(83.69,59.6,5.48,5.81,4,.67,steel);
  for(const x of [84.11,86.47]) for(const y of [59.91,62.68])
    put(x,y,2.22,2.48,4.67,2.24,ice);
  crates(94.68,60.05,true,4);
  if(stage>=4)crates(90.74,60.05,false,4);
  put(90.81,68.49,9.62,2.39,.6,1.71,steel);
  put(90.81,70.88,9.62,1.21,.6,.74,steel);
  port.shapes.push(parkedVehicle("delivery",86.54,75.11,.69,8));
  for(const [x,y] of [[7.1,50.24],[37.06,54.1],[104.31,52.73],[131.17,50.83],
    [46.36,86.19],[97.61,86.19],[5.38,94.32],[138.62,94.32],
    [61.47,95.92],[82.53,95.92]]) post(x,y,13.12);
  gateway(port);
  for(const x of [30,109]) banner(port,x,91.77);
  for(const x of [13,123]) crates(x,51.76,stage>=3);
  if(stage>=1) crates(93.2,72.7,stage>=4);
  if(stage>=2) iceBlocks(port,45.31,75.6);
  if(stage>=3) {
    for(const x of [39.12,96.21]) {
      crates(x,81.45,true);
      for(const b of [57.33,61.31]) {
        round(x+1.33,b,1.59,.6,4.51,(cap,l,a,c)=>
          cap ? "t" : c%2.89<.39 || c<1.29 || c>4.56 ? ":" : abs(sin(a*11))<.18 ? "r":"s");
      }
    }
  }
  if(stage>=5) {
    put(68,60,8,8,.6,1.54,stone);
    put(68.41,60.41,7.18,7.18,2.14,1.27,enamel);
    scales(port,72,64,3.41,11.66);
  }
  if(stage>=6) {
    crates(22.34,51.3,true);
    crates(110.73,54.77,true);
    for(const x of [47.26,96.74])post(x,95.15,13.42);
  }
}
