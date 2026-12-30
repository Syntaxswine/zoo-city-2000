// Copper-backed shopfronts, marble blocks, the guild's balance scales
// and the changing counter display. All are solid geometry in lot space.
import { box, flatSkin } from "./solid.js";
import { vault } from "./foundry-detail.js";
import { brass, iron, steel, oak, stone, ivory, brick, enamel, clear } from "./market-fixtures.js";

const {abs,floor,hypot,min,sin,PI}=Math;
const letters={
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30],
  C:[15,16,16,16,16,16,15], D:[30,17,17,17,17,17,30],
  E:[31,16,16,30,16,16,31], G:[15,16,16,19,17,17,14],
  H:[17,17,17,31,17,17,17], I:[31,4,4,4,4,4,31],
  K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,27,21,17,17,17], N:[17,25,25,21,19,19,17],
  O:[14,17,17,17,17,17,14], P:[30,17,17,30,16,16,16],
  R:[30,17,17,30,20,18,17], S:[15,16,16,14,1,1,30],
  T:[31,4,4,4,4,4,4], U:[17,17,17,17,17,17,14],
};
export function lettering(w,h,text,bg="j",lit=false) {
  const read=(u,v)=>{
    const edge=min(2*u,2*(w-u),v,h-v);
    if (edge<.37) return "]";
    if (edge<.61) return "{";
    const x=(u-.63)/(w-1.26)*(6*text.length-1);
    const y=floor((v/h-.16)*10.2), letter=letters[text[floor(x/6)]];
    if (x>=0 && y>=0 && y<7 && letter && (letter[y] & (16>>floor(x%6)))) return lit?"9":"v";
    return bg;
  };
  return {...brass,side:read,back:(u,k)=>read(w-u,k),detail:clear};
}

export function balance(w,h,bg="j") {
  const paint=(u,v)=>{
    const x=abs(u/w-.5), y=v/h;
    if (x>.46 || y<.052 || y>.95) return "]";
    if (x<.023 && y>.11 && y<.81 || x<.36 && abs(y-.27)<.029) return "V";
    if (x<.17 && y>.8 && y<.86 || x<.051 && y>.14 && y<.22) return "]";
    const d=abs(x-.257);
    if(y>.606 && d<.13 && y+d*.77<.737) return y<.65 ? "v":"]";
    if (y>.26 && y<.63 && abs(d-.34*(y-.27))<.014) return "V";
    return bg;
  };
  return {...brass,side:paint,end:paint,back:paint,left:paint,detail:clear};
}

export function scales(port,x,y,z,w) {
  const {put,round}=port;
  const d=w*.29;
  put(x-.31,y-.28,.62,.56,z,w*1.24,enamel);
  round(x,y,.86,z,.46,"}[]V");
  put(x-w*.43,y-.17,w*.86,.34,z+w,.41,brass);
  round(x,y,.54,z+1.16*w,.93,"}[]V",1,.32);
  for (const sign of [-1,1]) {
    const a=x+d*sign, r=.17*w;
    const chain=(u,k)=>abs(abs(u/r-1)-.94*k/(w*.55))<.143 ? "V":null;
    put(a-r,y-.07,2*r,.14,z+.46*w,.55*w,{side:chain,back:chain,detail:clear});
    round(a,y,r,z+.37*w,.11*w,"}[]V",.34,1);
  }
}

// Cuts are thick slices, with a small bone eye and a different pattern of
// marbling on each joint. The same profile is hung upright and laid down.
function cut(w,h,variant,hanging) {
  const shape=(a,b)=>{
    const x=a/w*2-1, y=b/h*2-1;
    const d=hypot(x*(1+.15*sin(y*3+variant)),y)+.076*sin(5*y+variant)*x;
    if (d>.98) return null;
    if (d>.87) return y>.35 ? "z":"V";
    const bone=hypot(x-.29,y+.21);
    if (bone<.22) return bone<.092 ? "u":"v";
    if (abs(x+.31+.16*sin(3.5*y+variant))<.052 && y<.42) return "`";
    if (abs(y-.51-.09*sin(x*6))<.061 && x>-.26) return "z";
    return y<-.61 || x<-.53 ? "`" : d>.74 ? ")":"~";
  };
  if (hanging) return {side:shape,back:shape,detail:clear};
  return {top:shape,side:u=>u<w*.22 || u>w*.74 ? null:")",
    end:u=>u<h*.23 || u>h*.72 ? null:",",detail:clear};
}

function cuts(port,x,y,w,z) {
  const {stock,put}=port;
  const count=w<20 ? 4:6, step=w/count;
  const hook=(u,k)=>{
    const dx=u-.45;
    if(k<1.12 && abs(dx)<.23) return ":";
    if(k>=1.07 && abs(hypot(dx,k-1.23)-.34)<.19) return "<";
    return null;
  };
  for(let i=0;i<count;i++) {
    const a=x+step*(i+.5), h=z-1.19, u=min(3.69,step-.28);
    const due=[2,0,3,1,3,2][i];
    put(a-.45,y-.45,.9,.9,h-.61,1.94,{side:hook,back:hook,detail:clear});
    const length=5.26+(i%2)*.77;
    const hanging=box(a-u/2,a+u/2,y-.44,y+.44,h-length,h,cut(u,length,i,true));
    const steak=box(a-u/2,a+u/2,y+1.44,y+4.38,5.82,6.83,cut(u,2.94,i,false));
    const thickness=(a,b)=>hanging.faces.side(a,b) ? ")" : null;
    const rim=box(a-u/2+.18,a+u/2+.18,y-.12,y+.12,h-length-.04,h-.04,
      {side:thickness,back:thickness,detail:clear});
    stock[due].push(hanging,rim,steak);
    if (i%2) stock[3].push(box(a-u*.42,a+u*.42,y+2.11,y+4.45,6.84,7.57,cut(u*.84,2.34,i+1,false)));
  }
}

export function skylight(p,tint="jkl|") {
  const w=p.a1-p.a0,d=p.b1-p.b0,H=p.c1-p.c0;
  const fill=(u,v,h,end,light)=>{
    const edge=abs(u-d*.5)/d;
    if (end) {
      if (h<.55 || edge*edge*4+h*h/(H*H)>.84) return "[";
      return abs(sin(Math.atan2(h,u-d*.5)*8))<.29 ? "j":"=";
    }
    if (v<.32 || v>w-.32 || edge>.46 || abs(v-w/2)<.21) return "[";
    if ((v+.2)%(w/8)<.41 || (u+.12)%(d/6)<.21) return "j";
    if (edge<.24 && v>w*.17 && v<w*.83) {
      if (v%1.58<.11) return ";";
      return (u+v*.4)%4<.71 ? "(" : edge<.08 ? "J":"=";
    }
    return tint[min(tint.length-1,floor(light*tint.length))];
  };
  p.faces={trace:vault(p,1,fill),axial:true};
}

// Rolled fabric over the counter only. The rigid roof behind
// it has a clerestory of its own. The striped valance ends in scallops.
function awning(port,x,y,w,z,dye) {
  const {put}=port;
  const bands=w<23 ? 9 : 11;
  const fabric=(u,v)=>{
    const t=u/w*bands, seam=abs(t-Math.round(t));
    if(seam<.033) return "[";
    const f=floor(t)%2 ? "RSzv":dye;
    return f[v];
  };
  const sail=put(x,y,w,6.84,z,3.6,{});
  sail.faces={axial:true,trace:vault(sail,1,(a,b,h,end,l)=>
    end ? (a>5.94?"[":dye[1]):fabric(b,l>.88 ? 3 : l>.34 ? 2:1))};
  const edge=(u,k)=>{
    const f=u*bands/w%1-.5;
    const lip=2.38-3.91*f*f;
    return k>lip ? null:k>lip-.35 ? "]":fabric(u,1);
  };
  put(x,y+6.63,w,.31,z-2.38,2.47,{side:edge,back:edge,detail:clear});
}

export function stall(port,x,y,w,dye,word,small=false) {
  const {put,round,stage,lantern}=port;
  const z=small ? 20.31:19.46;
  // Pale glazed tiles behind the hanging rail, with a row of lit transoms.
  const tile=(u,k)=> k<2.33 ? u%2.27<.27 ? "j":"-" :
    k<3.25 || k>12.27 ? "k":u%1.27<.14 || k%2.24<.17 ? "R":"S";
  const outer=brick(z-1.1);
  const rear=(u,k,i,j)=> k>3.66 && k<10.61 && u>1 && u<w-2.2 ?
    (k<4.03 || k>10.18 || u%3.2<.23 || abs(k-6.67)<.19 ? "j":k<6.65?"-":"=") :
    outer.side(u,k,i,j);
  put(x+.63,y-13.02,w-1.26,1.61,.61,z-1.1,
    {...outer,side:tile,back:rear,detail:clear});
  put(x+.62,y-11.41,w-1.24,2.58,.65,5.45,oak);
  put(x+.49,y-11.7,w-.98,3.04,6.1,.66,stone);
  for(const a of [x+.94,x+w-1.4]) {
    put(a-.48,y-12.68,1.31,13.24,.62,1.21,enamel);
    for(const b of [y-12.33,y-.28]) {
      round(a,b,.77,1.76,z-1.76,"jkl|",1,.77);
      round(a,b,1.05,.63,2.92,"_:;/",1,.8);
      round(a,b,1.17,z-2.26,1.22,"}[]V",.52,1);
      put(a-1.1,b-1.1,2.2,2.2,z-1.04,1.04,enamel);
    }
  }
  const span=small ? 13.95:10.12, board=y+span-13.37, cap=z+(small ? .22:3.58);
  put(x,y-13.41,w,span,z,1.29,enamel);
  put(x-.12,y-13.54,w+.24,span+.26,z+1.29,.5,brass);
  skylight(put(x+.26,y-13.1,w-.52,span-1.39,z+1.79,small ? 4.38:3.39,{}));
  // The single shop has one substantial metal canopy. The arcade shops
  // carry individual valances beneath the common hall roof.
  if (!small) awning(port,x+.14,y-5.23,w-.28,z-1.38,dye);
  const plate=small ? w-.41:w-1.39;
  if(!small)put(x+.57,board-.06,w-1.14,.85,z+1.41,2.17,enamel);
  put(x+(w-plate)/2,board,plate,.76,cap,6.81,lettering(plate,6.81,word,small?"j":dye[0]));
  put(x+.07,board-.12,w-.14,.95,cap+6.81,.41,brass);
  if(stage>=3) {
    put(x+w*.23,board-.11,w*.54,1,cap+7.22,.73,enamel);
    put(x+w*.31,board-.07,w*.38,.91,cap+7.95,.46,brass);
  }
  // Oak cupboards, tiled marble slab and shallow chilled display.
  const doors=(u,k)=>k<.61 || k>3.48 ? "r" : u%3.2<.27 ? "r" :
    k<1.29 && abs(u%3.2-1.54)<.32 ? "]":"s";
  put(x+1.08,y+.19,w-2.16,4.41,.63,4.08,{...oak,side:doors,detail:clear});
  put(x+.64,y-.06,w-1.28,5.02,4.71,.77,ivory);
  put(x+1.11,y+.51,w-5.66,3.99,5.48,.34,steel);
  put(x+1.4,y+.83,w-6.24,3.44,5.73,.1,flatSkin("(","R","&"));
  put(x+1.17,y-.18,w-2.34,.48,z-2.88,.42,steel);
  for(const i of [x+1.43,x+w-1.71])put(i,y-.14,.21,.21,z-2.88,3.31,iron);
  cuts(port,x+1.44,y,w-6.57,z-2.88);
  scales(port,x+w-2.79,y+2.52,5.48,3.84);
  if(stage>=2)lantern(x+w-1.09,y+1.18,z-5.99);
  if(stage>=5)lantern(x+.96,y+1.18,z-5.99);
}
