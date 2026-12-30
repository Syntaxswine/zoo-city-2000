// Parcel depots and express warehouses. Dimensions are in sixteenths
// of a tile. Ironwork and paving meet the parked vehicles in world space.
import { box, flatSkin } from "./solid.js";
import { hash } from "./terrain.js";
import { turned, vault } from "./foundry-detail.js";
import { crateSkin } from "./freight-yard.js";
import { parkedVehicle } from "./logistics.js";

const iron=flatSkin(";",":","_"), black=flatSkin(">", "<", "+");
const copper=flatSkin("l","k","j");
const gilt=flatSkin("V","]","["), cream=flatSkin("v","V","U");
const brick=flatSkin("$","#","@"), zinc=flatSkin("*","&","^");
const glow=flatSkin("v","-","V"), mahogany=flatSkin("s","M","L");
const abs=Math.abs, frac=x=>x-Math.floor(x);
const ribbed={...iron,top:(u,v)=>u%2.6<.18 ? "/" : u%2.6<.37 ? "_" : ";"};
const checkers={...iron, side:(u,v)=>frac((u+v*.6)/2.75)<.5 ? "]" : "_"};
const lights=flatSkin("(","-","-");
const clear=(face,u,v,x,y,key)=>key;

// A winged parcel in vitreous enamel, echoed on the livery of both fleets.
function parcel(w,h) {
  function emblem(a,b) {
    const u=abs(2*a/w-1), v=2*b/h-1;
    if (u>.954 || abs(v)>.92) return "[";
    if (u>.92 || abs(v)>.84) return "V";
    if (u<.24 && abs(v)+u<.71) {
      if (u>.212 || abs(v)+u>.64) return "v";
      if (v<u-.22) return "V";
      return a<w/2 ? "]" : "[";
    }
    for(let i=0;i<3;i++) {
      const z=v+u*.35+.21-i*.27;
      if (u>.28 && u<.83-i*.14 && z>0 && z<.14) return i===1 ? "]" : "v";
    }
    return "j";
  }
  return {...copper,side:emblem,end:emblem,left:emblem,back:emblem,detail:clear};
}

// Drive aisles, paint worn at the turning circle, paired parking
// stripes, and a grated channel in front of the loading platform.
function paving(large) {
  const n=large?144:48, entry=large?112:32, front=n/2;
  const top=(x,y)=>{
    const grit=hash(Math.floor(4*x),Math.floor(4*y),73);
    const slab=hash(Math.floor(x/8),Math.floor(y/8),27);
    const boundary=Math.min(x,n-x,y,n-y);
    const street=abs(y-entry)<7 || (y>entry && abs(x-front)<7);
    const ivory=grit<.095 ? "S" : "(";
    if (!street && boundary<1.96) {
      if(boundary>1.69 || (boundary<1.32 && (x<n/2 ? x+y : n-x+y)%2.9<.19)) return "^";
      return boundary>1.28 ? "*" : "&";
    }
    if (large) {
      if (y>82 && y<101 && x>37 && x<127) {
        const line=(x-37)%10;
        if (line<.39 || (y>100.56 && (line<2 || line>8))) return ivory;
        if (y<86 && abs(line-5)>3.6 && frac((x+y)/2.1)<.44) return "]";
      }
      if (y>101.9 && y<103.3 && x>17 && x<129)
        return y<102.1 || y>103.1 ? "&" : x%.65<.24 ? ":" : "<";
      if (y>119 && y<141 && x>82 && x<121) {
        if ((x-82)%9.5<.4 || y>140.5) return ivory;
      }
      if (x>10 && x<30 && y>87 && y<98 && frac((x+y)/3.5)<.28) return "]";
      if (y>123 && y<139 && x>46 && x<57 && frac((x-y)/3)<.34) return "V";
    } else {
      if (x>28 && x<45 && y>21 && y<37 && ((x-28)%8.35<.44 || y<21.4)) return ivory;
      if (x>5 && x<17 && y>21 && y<26 && frac((x+y)/2.1)<.39) return "]";
      if (x>4 && x<17 && y>37 && y<44.5 && (y<37.48 || y>44 || x>16.55)) return ivory;
    }
    if (street) {
      // Paired fluted arrows point into the sorting yard.
      const a=y-(n-6.9), b=abs(x-front);
      if (a>0 && a<4.2 && (b<.48 || abs(a-b)<.54 && b<2.53)) return ivory;
      const d=abs(y-entry);
      if (d<.23 && x%6<3 && (x<front-9 || (large && x>front+9))) return "V";
      if (abs(abs(d-2.86)-1)<.34 && grit<.65) return ">";
    }
    if (x%8<.086 || y%8<.086) return ">";
    return grit<.044 ? "1" : grit>.918 || slab>.91 ? "3" : "2";
  };
  return {...iron, top, detail:clear};
}

function yard(large) {
  const shapes = [], width=large?144:48;
  const put=(x,y,w,d,z,h,material)=>{
    const part=box(x,x+w,y,y+d,z,z+h,material);
    shapes.push(part);
    return part;
  };
  const round=(x,y,z,r,h,material,start=1,end=1,dome=false)=>{
    const part=put(x-r,y-r,2*r,2*r,z,h,{});
    part.faces.trace=turned(part,material,start,end,dome);
  };
  const crate=(x,y,w,d,z,h,id=0)=>put(x,y,w,d,z,h,crateSkin(w,d,h,id));
  const park=(kind,x,y,heading)=>{
    const length=kind==="delivery" ? 10 : 17.6;
    const w=heading%16 ? 4.55 : length, d=heading%16 ? length : 4.55;
    put(x-w/2,y-d/2,w,d,.53,.06,black);
    shapes.push(parkedVehicle(kind,x,y,.64,heading));
  };
  const pallets=(x,y,z,high=false)=>{
    put(x,y,7.5,5.1,z,.58,mahogany);
    crate(x+.19,y+.18,3.76,4.66,z+.58,4.36);
    crate(x+4.08,y+.19,3.18,2.08,z+.58,3.91,1);
    crate(x+4.08,y+2.43,3.18,2.43,z+.58,4.3,2);
    if(high) {
      crate(x+.37,y+.27,3.2,3.4,z+4.94,3.51,2);
      crate(x+4.19,y+.94,2.39,2.8,z+4.88,2.5);
    }
  };
  const drum=(x,y,z,color)=>{
    round(x,y,z,1.43,4.3,(cap,l,angle,c,k,r)=>{
      if (cap) return r>.81 || r<.19 ? "*" : color[1];
      if (k<.26 || k>4.07 || abs(k-1.39)<.13 || abs(k-3)<.13) return l>.6?"&":":";
      return color[Math.round(l*(color.length-1))];
    });
  };
  const lamp=(x,y,z,h)=>{
    put(x-.54,y-.54,1.08,1.08,z,2.18,iron);
    put(x-.21,y-.21,.42,.42,z+1.95,h-1.95,iron);
    put(x-.86,y-.86,1.72,1.72,z+h-.35,.41,gilt);
    put(x-.63,y-.63,1.26,1.26,z+h,2.03,lights);
    put(x-.86,y-.86,1.72,1.72,z+h+2,.45,copper);
    put(x-.32,y-.32,.64,.64,z+h+2.44,.53,gilt);
  };
  put(0,0,width,width,0,.52,paving(large));
  return {shapes,put,round,crate,park,pallets,drum,lamp,width};
}

// Brick gateposts with limestone caps and slender iron railings. The
// central gate aligns with the street on the short side of both sites.
function boundary({put,lamp,width:n}) {
  const along=n===48 ? 32 : 112;
  function rail(x,y,len,vertical) {
    const lay=(d,z,h,ink)=>put(x,y,vertical?d:len,vertical?len:d,z,h,ink);
    lay(.55,.52,.57,zinc);
    lay(.31,3.43,.37,iron);
    const bars=(u,v)=>u%1.36<.21 || v>2.36 ? ":" : null;
    lay(.25,1.06,2.58,vertical?{end:bars,left:bars}:{side:bars,back:bars});
    const count=Math.ceil(len/11);
    for(let j=0;j<=count;j++){
      const a=x+(vertical?0:j*(len-.8)/count), b=y+(vertical?j*(len-.8)/count:0);
      put(a,b,.82,.82,.52,3.76,copper);
      put(a-.04,b-.04,.9,.9,4.28,.48,gilt);
    }
  }
  rail(1,.8,n-2,false);
  for(const x of [.8,n-1.6]) {
    rail(x,1,along-9.4,true);
    rail(x,along+8,n-along-9,true);
  }
  rail(1,n-1.6,n/2-9.5,false);
  rail(n/2+8.45,n-1.6,n/2-9.5,false);
  for(const x of [1.52,n-1.52])for(const y of [along-8.47,along+8.47])pier(x,y);
  for(const x of [n/2-8.46,n/2+8.46])pier(x,n-1.6);
  function pier(x,y) {
    put(x-.95,y-.95,1.9,1.9,.52,5.09,brick);
    put(x-1.1,y-1.1,2.2,2.2,5.6,.68,cream);
    put(x-.64,y-.64,1.28,1.28,6.27,1.33,glow);
    put(x-.79,y-.79,1.58,1.58,7.59,.43,copper);
  }
  lamp(3,3,.52,11.1);
  lamp(n-3,n-3,.52,11.1);
}

// Steel-framed clerestory bands and inset masonry spandrels.
function glazing(pitch,height,bright=false) {
  return (u,k)=>{
    const x=u%pitch, pane=Math.floor(u/pitch);
    if(k<.34 || k>height-.41 || x<.29) return "_";
    if(k<.55 || x<.43) return ";";
    if(abs(x-pitch*.57)<.073 || abs(k-height*.39)<.14) return ":";
    if((pane*5+3)%8<(bright?4:1))return "-";
    if(k<height*.39 || x<.88) return "=";
    return x>pitch-.48 ? "j" : "H";
  };
}

function office({put},x,y,w,d,h,logo=true) {
  const pitch=w/5,z=.52;
  const facade=(span,lit)=> (u,v)=>{
    const level=v%9, a=u%(span/5);
    if (v>h-2.36) return lit?"&":"^";
    if (a<.68 || a>span/5-.68 || level<2.2 || level>7.37) return lit?"#":"@";
    if (level>7.06 || level<2.55) return lit?"V":"U";
    if (abs(level-4)<.17 || abs(a-span/10)<.12) return "_";
    return (Math.floor(u/(span/5))+Math.floor(v/9))%4===0 ? "-" : level<3.9 ? "=" : "H";
  };
  put(x,y,w,d,z,h,{...brick,side:facade(w,true),end:facade(d,false)});
  put(x-.38,y-.38,w+.76,d+.76,z,1.74,zinc);
  for(let i=0;i<=5;i++) {
    const a=x+pitch*i-.42;
    put(a,y+d-.16,.84,.76,2.18,h-1.48,brick);
    put(a-.11,y+d-.26,1.06,.92,h-1.18,1.32,cream);
  }
  for (let level=9;level<h-3;level+=9)
    put(x-.16,y-.16,w+.32,d+.32,h-level+.3,.62,cream);
  put(x-.57,y-.57,w+1.14,d+1.14,h+.12,.91,cream);
  put(x-.69,y-.69,w+1.38,d+1.38,h+1.03,.87,copper);
  put(x-.08,y-.08,w+.16,d+.16,h+1.9,.29,gilt);
  put(x+.62,y+.62,w-1.24,d-1.24,h+2.18,.48,ribbed);
  const span=w*.44;
  put(x+2,y+2,span,d*.36,h+2.66,.81,iron);
  const monitor=put(x+2,y+2,span,d*.36,h+3.47,2.7,{axial:true});
  monitor.faces.trace=vault(monitor,1,(u,v,q,end)=>{
    if (end || q<.28 || v%2.24<.16 || abs(q-1.52)<.09) return "_";
    return q>2.6 ? "*" : q>1.5 ? "=" : "H";
  });
  const mid=x+w/2, front=y+d;
  put(mid-3.15,front,6.3,.95,.52,9.43,cream);
  put(mid-2.55,front+.9,5.1,.42,1,8.47,{...copper,side:(u,k)=>k<.73 || u<.21 ||
    u>4.82 || abs(u-2.55)<.2 ? "j" : k<5.68 ? (u<2.5 ? "-" : "=") : "k"});
  put(mid-4,front+.39,8,2.72,.52,.61,zinc);
  put(mid-4.4,front,8.8,3.18,8.89,.72,copper);
  put(mid-4.45,front+3.11,8.9,.28,8.91,.48,gilt);
  if (logo) {
    put(mid-6.26,front-1.22,12.52,2.11,h-2.38,7.89,cream);
    put(mid-5.89,front+.89,11.78,.36,h-2.07,7.33,parcel(11.78,7.33));
    put(mid-5.98,front-.88,11.96,2.18,h+5.51,.41,gilt);
  }
}

// An escutcheon between the dispatch windows, below a four-face
// brass clock. All elevations use local coordinates after rotation.
function dial(u,v) {
  const x=(u-6)/2.68, y=(v-6)/5.35;
  const r=Math.hypot(x,y);
  if (abs(x)>1.15 && abs(x)<2.08) {
    if (abs(y)<.065 || abs(x)<1.87 && abs(abs(y)-.21)<.049) return "]";
    if (abs(x)<1.57 && abs(abs(y)-.41)<.041) return "V";
  }
  if(r>1.07)return "j";
  if(r>.96)return "]";
  if(r>.88)return "}";
  const tick=frac(Math.atan2(x,y)*6/Math.PI+.5);
  if(r>.67 && abs(tick-.5)<.096)return "_";
  if(r<.13 || abs(x+y*1.31)<.105 && x>=0 && r<.76 ||
      abs(x-.72*y)<.096 && x<0 && r<.56) return "<";
  return r<.57?"v":"V";
}

function headhouse(port) {
  const {put,round}=port;
  office(port,7.5,11.4,26.1,41.4,26.7,false);
  office(port,8,50.5,28.7,24.4,35.7,false);
  put(13,55,18.9,19.4,27,25,brick);
  put(12.4,54.4,20.1,20.6,51,1.62,cream);
  put(12.11,54.11,20.7,21.18,52.6,.94,copper);
  for(const x of [12.84,30.9])for(const y of [54.67,73.5]){
    put(x,y,1.2,1.23,35.23,18.7,cream);
    put(x-.22,y-.22,1.64,1.68,53.89,.67,gilt);
  }
  put(15.06,57.1,14.86,15.21,53.5,4.1,copper);
  put(15.65,57.64,13.76,14.1,57.59,.52,gilt);
  put(17.12,59.12,10.8,11.21,58.11,1.91,iron);
  round(22.5,64.74,60,5.42,5.84,(cap,l,a,z,k,r)=>{
    if(frac(a*6/Math.PI)<.065)return "V";
    return "jkll|"[Math.round(l*4)];
  },1,1,true);
  round(22.5,64.74,65.66,.82,2.34,()=>"]",1,.22);
  const face={...copper,side:dial,end:dial,left:dial,back:dial,detail:clear};
  put(16.45,54.81,12,19.8,38.57,12,{...face,end:()=>"#",left:()=>"#"});
  put(12.7,58.71,19.6,12,38.57,12,{...face,side:()=>"#",back:()=>"#"});
  put(11.21,75.56,22.2,.6,21.87,11.1,parcel(22.2,11.1));
  for(const x of [11.12,31.57]) {
    put(x,74.94,1.7,1.48,1.74,33.1,cream);
    put(x+.44,76.41,.79,.23,5.1,27.83,gilt);
  }
  for(const x of [15.1,29.7])port.lamp(x,79,.52,8.5);
  // The rear office roof houses a timber tank on braced angle iron.
  const x=21,y=39;
  for(const a of [-4,4])for(const b of [-4,4])
    put(x+a-.34,y+b-.34,.68,.68,29.27,9.6,iron);
  const lattice=(u,v)=>abs(abs(u-4)-abs(v-4))<.42 ? ":" : null;
  put(x-4,y-4,8,8,29.6,8,{side:lattice,back:lattice,left:lattice,end:lattice});
  put(x-5.8,y-5.8,11.6,11.6,38.61,1.13,iron);
  round(x,y,39.74,5.64,11.72,(cap,l,a,z,k)=>{
    if(k<.41 || k%3.46<.33 || k>11.35)return l>.6 ? "&" : "_";
    return frac(a*18/Math.PI)<.11 ? "L" : "LMNsU"[Math.round(l*4)];
  });
  round(x,y,51.37,6.21,4.8,(cap,l,a)=>frac(a*8/Math.PI)<.085 ? ":" : "_:;/&"[Math.round(l*4)],1,.07);
}

// Each arched hall is a single continuous shell. Ribs carry a line
// of north lights along the crown and a raised ledger over each bay.
function vaultFinish(t,s,q,gable,light,seed) {
  const u=(t-15)/15;
  if (gable) {
    const v=q/11, r=Math.hypot(u,v);
    if (r>.95)return "j";
    if (r>.875)return "V";
    if (r>.82 || v<.093)return "_";
    const ray=frac(12*Math.atan2(v,u)/Math.PI);
    if (r<.14 || abs(r-.54)<.026 || Math.min(ray,1-ray)<.041)return ":";
    const panel=Math.floor(12*Math.atan2(v,u)/Math.PI);
    return panel%5===3 ? "-" : r<.56 ? "H" : light>.57 ? "=" : "I";
  }
  const seam=s%8;
  if (s<.41 || s>63.59 || seam<.28) return "j";
  if (seam<.53 || seam>7.78)return "l";
  if (abs(u)<.26 && s>4 && s<60) {
    if (abs(u)>.225 || abs(u)<.013 || s%2<.18)return "_";
    return (Math.floor(s/2)+Number(u>0))%7===1 ? "-" : u<0 ? "=" : "/";
  }
  if (abs(u)>.946 || abs(abs(u)-.27)<.015) return ":";
  if(s%2<.13)return ";";
  const patina=Math.sin(t*.51+s*.27+seed)+Math.sin(s*.74+t*.33-seed);
  const speck=hash(Math.floor(4*t),Math.floor(4*s),seed);
  if (patina+speck*.39>2.16 && (s%2<.66 || speck>.81))return "U";
  return "jkklll|"[Math.round(Math.max(0,Math.min(6,light*6+.17*patina)))];
}

const digits=["111101101101111","010110010010111","111001111100111",
  "111001111001111","101101111001001","111100111001111",
  "111100111101111","111001010010010","111101111101111","111101111001111"];
function bayNumber(n) {
  return (u,k)=>{
    const i=Math.floor((u-.69)/.79), j=Math.floor((k-.54)/.94);
    if(i>=0&&i<3&&j>=0&&j<5&&digits[n][j*3+i]==="1")return "v";
    return u<.21||u>3.51||k<.33||k>5.49 ? "]" : "j";
  };
}

function warehouse(port) {
  const {put,pallets,crate,park,drum,lamp}=port;
  const panes = glazing(2.91,8.4), upper=glazing(2.43,8.2,true);
  // Long steel-sash windows continue around the back of each hall.
  const wall=(u,k)=>{
    if(k<1.3 || k>31)return "^";
    if(u%10<.96)return "@";
    if (k>3.2 && k<11.6)return panes(u,k-3.2);
    if (k>16.1 && k<24.3)return upper(u,k-16.1);
    return "#";
  };
  const back=(u,k)=>k>1 && k<9.4 && u%10>.96?panes(u,k-1):"@";
  put(37,10,90,64,.52,32.48,{...brick,side:back,end:wall,left:wall,back:wall});
  put(36.77,9.84,90.5,64.5,.52,2.18,zinc);
  put(36.48,9.52,91.06,65.11,31.44,1.21,cream);
  put(36.3,9.32,91.4,65.44,32.65,.72,copper);
  for (let j=0;j<3;j++) {
    const vaultBox=put(37+j*30,10,30,64,33.37,11,{axial:true});
    vaultBox.faces.trace=vault(vaultBox,1,(...point)=>vaultFinish(...point,j*4));
  }
  for (let i=0;i<=9;i++) {
    const x=37+i*10;
    for(const y of [9.35,73.64]) {
      put(x-.47,y,.94,1.26,1.4,31.61,brick);
      put(x-.63,y-.16,1.26,1.61,30.27,1.29,cream);
      put(x-.72,y-.29,1.44,1.86,32.69,1.28,zinc);
    }
    if(i===9)continue;
    // Alternating open and closed shutters with recessed jambs.
    const opening=i%3===1 ? 0 : i%2 ? 7 : 10.4;
    const shutter=(u,k)=>{
      if(u<.36||u>7.82||k<.38)return "<";
      if(k>12-opening) {
        if(abs(u-4)<.22 || k<12.5-opening)return ":";
        if(k>10.74 && u>2.6 && u<5.88)return "M";
        return "+";
      }
      if(k%1.12<.16)return "_";
      if(k%1.12<.28)return "/";
      return k>2.43 && k<4.13 && u%1.27>.22 ? "=" : ";";
    };
    put(x+.92,74,8.16,.55,4.05,12,{...iron,side:shutter,detail:clear});
    put(x+.67,74.55,8.66,.5,15.98,.95,cream);
    put(x+3.15,74.45,3.71,.38,17.31,5.82,{...iron,side:bayNumber(i+1),detail:clear});
    put(x+4.13,75.1,1.74,.91,14.55,.7,lights);
    if(i%3===1)crate(x+1.48,75.41,2.32,3.48,4.21,4.41,i);
  }
  for(let i=0;i<=6;i++) {
    const y=10.27+i*10.33;
    for(const x of [36.37,126.54]) {
      put(x,y,1.11,1.23,1.22,31.74,brick);
      put(x-.12,y-.2,1.36,1.63,29.53,1.88,cream);
    }
  }
  // Deep loading apron, a riveted canopy and bridge plates.
  put(36.81,74,90.52,7.14,.52,3.44,zinc);
  put(36.67,74,90.8,7.39,3.95,.26,zinc);
  put(36.66,81.21,90.82,.34,2.79,1.04,checkers);
  put(36.44,74.41,91.3,7.72,15.4,.86,ribbed);
  put(36.4,81.9,91.4,.42,15.08,1.3,copper);
  put(36.37,82.31,91.48,.21,15.76,.43,gilt);
  for(let i=0;i<=9;i++){
    const x=37+i*10;
    put(x-.31,80.4,.62,.62,4.21,11.39,iron);
    put(x-.71,80.04,1.42,1.26,4.21,1.66,gilt);
    put(x-.74,80.07,1.48,1.24,14.55,1.16,iron);
    if(i<9)put(x+2.23,80.93,5.54,.74,3.88,.42,iron);
  }
  for(const x of [42,62,92,112])park("warehouse",x,90.93,8);
  park("delivery",122,87.52,8);
  park("delivery",72,87.4,8);
  for(const x of [52,82,102])pallets(x-3.74,83.17,.58,x!==82);
  for(let j=0;j<3;j++)drum(99.3+j*3.14,90.9,.56,j&1 ? "jkll" : "LruV");
  headhouse(port);
  for(const x of [7.5,29.5])pallets(x,82.8,.55,x<8);
  for(let j=0;j<2;j++)park("warehouse",86.82+19*j,130.05,24);
  park("delivery",96.23,133.34,24);
  park("delivery",115.19,134.45,24);
  for (let j=0;j<4;j++) {
    for (let k=0;k<2;k++)pallets(11.94+j*7.92,123+k*6.19,.55,(j+k)%3===0);
    drum(14+j*3.17,137.01,.55,j%2?"jkll":"_:;/");
  }
  for (const x of [8.3,45.2,125.2])lamp(x,122.72,.52,13.7);
  for (const y of [8.25,95.7])lamp(137.3,y,.52,13.7);
  rearDocks(port);
}

// Service elevations get the same deep trim and masonry details as
// the main apron. The upper sash lights remain visible over the hood.
function roller(width,height) {
  const pane=glazing(1.83,2.51);
  return (u,v)=>{
    if (u<.33 || u>width-.33 || v<.36 || v>height-.33) return "_";
    if (v>2 && v<4.51) return pane(u,v-2);
    if (abs(u-width/2)<.64 && abs(v-height+1.83)<.26) return "V";
    if (v%.94<.18)return ":";
    return v%.94<.36?"/":";";
  };
}

function rearDocks(port) {
  const {put,crate,drum,lamp}=port;
  for (const x of [42,72,102]) {
    const gate=roller(8,12.6);
    put(x-4,9.26,8,.77,.65,12.6,{...iron,side:gate,back:gate,detail:clear});
    put(x-4.32,6.41,8.64,3.12,.52,.38,zinc);
    put(x-4.63,6.2,9.26,3.85,13.24,.81,copper);
    put(x-3.63,8.36,1.28,.68,12.55,.67,glow);
    for (const u of [x-4.67,x+3.96])put(u,9.04,.71,.53,.86,12.38,cream);
    crate(x+7.3,4.23,4.39,4.31,.52,4.97,1);
    drum(x+14.02,6.43,.52,"jkl|");
  }
  // Twin downpipes and semicircular junction covers on the east wall.
  for (const y of [21,41.66,62.32]) {
    put(127.72,y,.48,.52,.67,31.77,copper);
    for (let i=0;i<4;i++)put(127.56,y-.17,.78,.86,2.31+i*8.5,.47,gilt);
  }
  put(127.31,32.46,1.12,8.23,1,14.17,{...iron,end:roller(8.23,14.17),detail:clear});
  put(127.57,31.6,4.3,9.98,15.17,.91,copper);
  for (const y of [32.32,40.94])put(131.04,y,.52,.55,.52,14.81,iron);
  for (const y of [22.3,54.37]) {
    crate(130.41,y,4.36,4.93,.53,4.11);
    drum(132.45,y+6.64,.55,"LruV");
  }
  // Goods-checking kiosk beside the main gate.
  put(49.34,125.25,9.34,10.8,.52,4.88,brick);
  put(48.97,124.93,10.08,11.48,5.36,.47,cream);
  const glass=glazing(2.31,5.4,true);
  put(49.34,125.25,9.34,10.8,5.83,5.4,{...iron,side:glass,end:glass});
  put(48.64,124.63,10.74,12.08,11.23,.95,copper);
  put(49.14,125.07,9.74,11.21,12.18,.46,gilt);
  put(49.44,125.38,9.1,10.64,12.64,.48,ribbed);
  put(50.38,136,7.04,.39,1.12,3.97,parcel(7.04,3.97));
  lamp(60.27,133.96,.52,8.44);
}

function delivery(port) {
  const {put,pallets,park,lamp,drum}=port;
  office(port,4.42,4.11,19.94,13.19,17.35);
  // The little parcel shed adjoins the office's sorting counter.
  put(24.35,5.1,18.93,10.77,.52,11.88,brick);
  put(24.21,5,19.44,11.41,11.77,.79,cream);
  put(24,4.83,19.91,12.35,12.56,.64,ribbed);
  for(const x of [27.1,36.73]) {
    const vent=put(x,6.4,3.8,7.3,13.17,1.97,{axial:true});
    vent.faces.trace=vault(vent,1,(u,v,q,end)=>end || v%1.46<.21 || q<.43 ? "_" : q>1.47?"=":"H");
  }
  put(43.18,6.3,.55,8.24,.54,10.51,{...iron,end:roller(8.24,10.51),detail:clear});
  put(43.18,5.94,1.3,8.94,10.99,.5,copper);
  put(26.19,4.72,15.02,.48,3.89,5.47,{...brick,side:glazing(2.54,5.47),detail:clear});
  for (const x of [25.38,41.65])put(x,4.51,.47,.62,.58,11.86,copper);
  put(24.7,15.87,18.22,1,.52,2.27,zinc);
  const panes=glazing(2.66,5.6,true);
  put(25.08,15.58,16.9,.47,4.26,5.61,{...iron,side:panes});
  put(24.23,15.9,19.56,4.12,9.71,.74,copper);
  put(24.23,19.94,19.56,.36,9.15,1.38,{...copper,side:(u,k)=>u%2.24<1.12 ? "v":"k"});
  for(const x of [24.7,42.91])put(x,19.03,.52,.53,.52,9.21,iron);
  pallets(26.33,16.95,.56);
  drum(40.16,18.5,.58,"LruV");
  park("delivery",36.39,28.91,8);
  lamp(43.79,22.31,.52,8.44);
  // Slatted bench and dispatch locker by the empty bay.
  for(const x of [5.72,11.01])put(x,18.16,.35,1.61,.52,1.27,iron);
  for(const y of [18.17,18.84,19.51])put(5.54,y,6.14,.49,1.8,.33,mahogany);
  put(21.22,18.24,1.95,1.71,.52,3.66,copper);
  put(21.13,18.15,2.14,1.93,4.18,.32,gilt);
}

export function logisticsYard(kind,parked=Infinity) {
  const large=kind==="warehouse", port=yard(large);
  const park=port.park;
  port.park=(model,...args)=>{
    if (model!==kind || parked-- > 0) park(model,...args);
  };
  boundary(port);
  if (large) warehouse(port);
  else delivery(port);
  return port.shapes;
}
