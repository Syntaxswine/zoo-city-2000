// Brushes for marsh grass and the Gnawleys' pond. Work in projection pixels
// relative to the centre of the tile. The sim's random streams stay untouched.
const {sin,cos,sqrt,PI,min,max,ceil,floor,abs}=Math;
const tau=2*PI;
const random=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const mix=(c,d,t)=>(((c>>16)*(1-t)+(d>>16)*t)<<16) |
  (((c>>8&255)*(1-t)+(d>>8&255)*t)<<8) | ((c&255)*(1-t)+(d&255)*t);

function paintBox(ox,oy,bottom,scale) {
  const s=max(2,scale), w=2*ox*s, h=(oy+bottom)*s;
  const data=new Uint8ClampedArray(w*h*4);
  function dot(i,j,c,a) {
    const k=4*(j*w+i);
    if (a===1 || !data[k+3]) {
      data[k]=c>>16; data[k+1]=c>>8&255; data[k+2]=c&255; data[k+3]=255*a;
    } else {
      const al=a+(1-a)*data[k+3]/255, f=a/al;
      data[k]+=((c>>16)-data[k])*f;
      data[k+1]+=((c>>8&255)-data[k+1])*f;
      data[k+2]+=((c&255)-data[k+2])*f;
      data[k+3]=255*al;
    }
  }
  function oval(x,y,u,v,c,a=1) {
    const X=(x+ox)*s-.5,Y=(y+oy)*s-.5;
    u*=s;v*=s;
    for(let j=max(0,ceil(Y-v));j<=min(h-1,Y+v);j++) {
      const span=u*sqrt(max(0,1-((j-Y)/v)**2));
      for(let i=max(0,ceil(X-span));i<=min(w-1,X+span);i++) dot(i,j,c,a);
    }
  }
  function line(x,y,u,v,width,c,a=1,end=width) {
    const dx=(u-x)*s,dy=(v-y)*s, len=sqrt(dx*dx+dy*dy);
    x=(x+ox)*s-.5;y=(y+oy)*s-.5;
    if (!len) return;
    const nx=dx/len,ny=dy/len, pad=max(width,end)*s/2+.5;
    for(let j=max(0,ceil(y+min(0,dy)-pad));j<=min(h-1,y+max(0,dy)+pad);j++) {
      for(let i=max(0,ceil(x+min(0,dx)-pad));i<=min(w-1,x+max(0,dx)+pad);i++) {
        const t=((i-x)*nx+(j-y)*ny)/len;
        if (t<0 || t>1) continue;
        const dist=abs((j-y)*nx-(i-x)*ny);
        const coverage=(width+(end-width)*t)*s*.5+.5-dist;
        if (coverage>0) dot(i,j,c,a*min(1,coverage));
      }
    }
  }
  function finish() {
    const k=s/scale,W=w/k,H=h/k,anchor=[ox*scale,oy*scale];
    if (k===1) return {w,h,data,anchor};
    // Premultiplied box filter for fine blades and twigs.
    const small=new Uint8ClampedArray(W*H*4);
    for(let j=0;j<H;j++) for(let i=0;i<W;i++) {
      let r=0,g=0,b=0,a=0;
      for(let y=0;y<k;y++) for(let x=0;x<k;x++){
        const off=4*((j*k+y)*w+i*k+x), f=data[off+3];
        r+=data[off]*f;g+=data[off+1]*f;b+=data[off+2]*f;a+=f;
      }
      if(!a)continue;
      const dst=4*(j*W+i);
      small[dst]=r/a;small[dst+1]=g/a;small[dst+2]=b/a;small[dst+3]=a/k/k;
    }
    return {w:W,h:H,data:small,anchor};
  }
  return {line,oval,finish};
}

// A fan of bent leaves. Midribs catch the light while the lower leaf
// stays in the shade of the clump. Spikelets lean in a common breeze.
function tussock(p,r,x,y,h,wet,flower) {
  const {line,oval}=p;
  const width=h*.51,wind=.09+.15*r();
  const foot=wet?0x202f20:0x3e4522;
  const olive=wet?0x597636:0x838e3b;
  const tip=wet?0xd2cc68:0xe5cc74;
  const sun=r()*.56;
  oval(x+.7,y,width,.83,foot,.56);
  for(let i=0;i<13;i++) {
    const spread=r()*2-1, b=x+spread*width*.58, top=y-h*(.52+r()*.5)*(1-.25*abs(spread));
    const tx=b+(wind+spread*.44)*h, px=b+(tx-b)*.28, py=top+(y-top)*.39;
    const light=mix(olive,tip,sun*(.25+r()*.75));
    line(b,y,px,py,.83,mix(foot,olive,r()*.85),.94,.57);
    line(px,py,tx,top,.64,light,1,.07);
    if(i%4===1)line(b-.2,y-.35,px-.2,py,.21,light,.81);
  }
  for(let i=0;i<flower;i++) {
    const tx=x+(wind+r()*.34-.17)*h, ty=y-h*(1+r()*.46);
    line(x,y-.4,tx,ty,.25,wet?0xaba14d:0xccc064);
    if(wet) {
      line(tx-.16,ty+.32,tx+.26,ty-1.66,.76,0x62351e);
      line(tx-.29,ty+.06,tx+.13,ty-1.65,.25,0xc67d40);
      line(tx+.26,ty-1.64,tx+.35,ty-2.17,.16,0xf5d68e);
    } else {
      line(tx,ty+.25,tx+.8,ty-1.2,.56,0xf3d692,.88,.1);
      for(let j=0;j<3;j++) oval(tx+.31*j,ty-.43*j,.26,.2,0xf3db92,.73);
    }
  }
}

export function tallGrass(variant,wet,scale) {
  const p=paintBox(36,29,19,scale), r=random(38831+(variant+1)*56717);
  const beds=[], density=wet?52:42;
  for(let i=0;i<density;i++) {
    const u=r()-.5,v=r()-.5;
    const x=31*(u-v),y=15.5*(u+v);
    const height=(wet?6:4.8)*(.57+.59*r()+.24*sin(.28*x+y*.41+variant));
    beds.push([x,y,height]);
    p.oval(x+1,y,3.4,1.65,wet?0x293921:0x635926,.29);
  }
  beds.sort((a,b)=>a[1]-b[1]);
  for (const [x,y,h] of beds) tussock(p,r,x,y,h,wet,r()<(wet?.15:.35)?1+(r()<.28):0);
  return p.finish();
}

// Split bark, a sunlit edge and a cut face on the near end of a branch.
function timber(p,r,[x,y],[u,v],width,cut=false) {
  if(y>v) { [x,u]=[u,x]; [y,v]=[v,y]; }
  const {line,oval}=p, dx=u-x,dy=v-y,len=sqrt(dx*dx+dy*dy);
  if(len<.01)return;
  const nx=(dx<0?-dy:dy)/len,ny=-abs(dx)/len;
  const wood=mix(0x653d27,0xb07b47,r()), bark=mix(wood,0x201417,.64);
  line(x,y,u,v,width+.29,0x231b16,1,width+.15);
  line(x,y,u,v,width*.92,bark);
  line(x+nx*width*.14,y+ny*width*.14,u+nx*width*.14,v+ny*width*.14,width*.61,wood);
  line(x+nx*width*.35,y+ny*width*.35,u+nx*width*.35,v+ny*width*.35,width*.14,0xf6cf84,.75);
  if(width<1.25)return;
  for(let j=0;j<len*.41;j++) {
    const t=r()*.9,e=min(1,t+.05+r()*.19), o=width*(r()*.71-.35);
    line(x+dx*t+nx*o,y+dy*t+ny*o,x+dx*e+nx*o,y+dy*e+ny*o,.27,r()<.6?bark:0xf4ce85,.7,.12);
  }
  if (cut) {
    const a=width*.52,b=a*.83;
    oval(u,v,a,b,0x372018);
    oval(u-.12,v-.16,.8*a,.8*b,0xf2c07d);
    oval(u-.12,v-.16,.5*a,.5*b,0x9f5e2d);
    oval(u-.12,v-.16,.32*a,.32*b,0xeac07e);
  }
}

function stump(p,r,x,y,h) {
  const {line,oval}=p;
  oval(x+.5,y,5,1.8,0x122223,.73);
  for(let i=0;i<8;i++) {
    const a=i*tau/8;
    timber(p,r,[x,y-h*.39],[x+4.6*cos(a),y+1.55*sin(a)],1.6);
  }
  for(let i=0;i<18;i++) {
    const u=i/8.5-1;
    const t=.55+.33*sin(i*.31)+.12*r(), tip=y-h+1.9*abs(u)+r();
    const b=y+.95*(1-u*u)-r()*.44;
    const peel=y-h*.55+r()*1.3;
    line(x+u*3,b,x+u*2.56,peel-.44,.67,mix(0x2d1914,0x966237,t*r()),1,.51);
    line(x+u*2.56,peel,x+u*1.32,tip,.57,mix(0x945022,0xffda91,t),1,.22);
  }
  for(let i=0;i<9;i++)oval(x-4+r()*8,y+r()*2.3,.52,.31,0xe5b678,.92);
}

function lodge(p,r,turn,x,y) {
  const {oval,line}=p;
  oval(x+2,y,16,5.6,0x0d2122,.72);
  // Clay between the courses, arching ribs and a half-submerged entrance.
  oval(x,y-5.54,13.5,8.86,0x33251a);
  for(let i=0;i<160;i++){
    const a=r()*tau, d=sqrt(r());
    const u=x+cos(a)*d*12.8, v=y-1-11*d*abs(sin(a));
    const col=mix(0x271d17,0x866036,r()*(.82+(x-u)*.022));
    oval(u,v,1.3+r()*1.4,1.6,col);
  }
  for(let i=0;i<44;i++) {
    const a=r()*tau, u=cos(a)*14, v=sin(a)*3.5;
    const k=r()*.61;
    timber(p,r,[x+u*k+r()*4-2,y-14.6+11*k*k],[x+u,y+v],.66+r()*1.09,i%4===0);
  }
  for(let i=0;i<80;i++){
    const a=r()*2-1, t=r(), v=y-13*(1-a*a)*t;
    const u=x+a*12;
    timber(p,r,[u,v],[u+r()*7-3.5,v+5*r()-1],.35+r()*.66);
    if(i%4===1) {
      oval(u,v,1.7,.8,0x384126,.95);
      line(u-1.9,v-.35,u+.69,v-.6,.36,0xa6a94e);
    }
  }
  if(turn===1 || turn===2)return;
  x+=turn===0?-3.4:5.4;
  oval(x-1,y-.6,4.6,3.9,0x221915);
  oval(x-1,y-.1,3.94,3.55,0x0b1312);
  timber(p,r,[x-5.4,y-2.1],[x-2,y-5.2],1.23);
  timber(p,r,[x-2.3,y-5.2],[x+3.7,y-2.3],1.23);
  oval(x-1,y+2.26,6.1,1.66,0x233e36,.95);
  line(x-6,y+1.4,x+1.9,y+1.4,.38,0x86bcac);
  line(x-2,y+2.23,x+4,y+2.23,.26,0xb9d4ad);
}

// Arch the dam slightly into the current. Its river side is +y in the
// local grid. Heights are in screen pixels, distances in fractions of a tile.
function weir(p,r,project,near) {
  const {line,oval}=p;
  const wall=(u,v,h)=>project(u,.57+.11*cos(u*3)+v,h);
  const lip=u=>7.6+1.1*sin(u*14)+.79*cos(u*9);
  for(let i=0;i<90;i++){
    const u=i/48-.93, [x,y]=wall(u,0,0);
    oval(x+2,y,6,3.8,0x122422,.29);
    oval(x,y-2.36,4,3.83,0x2d2018);
  }
  // Irregular mud and river stones at the waterline.
  for(let i=0;i<210;i++){
    const u=1.82*r()-.91,[x,y]=wall(u,(r()-.5)*.21,r()*lip(u));
    const c=mix(0x241b18,r()<.42?0x777060:0x90542a,r()*.84);
    oval(x,y,1.2+r()*1.63,1.2,c);
    oval(x-.24,y-.68,1,.41,mix(c,0xc59e70,.37));
  }
  const pile=[];
  for(let row=0;row<5;row++) {
    for(let u=-.9;u<.85;) {
      const v=min(.94,u+.27+r()*.55), side=(r()-.5)*.14;
      const level=row*.19+.04;
      const a=wall(u,side,lip(u)*level), b=wall(v,side+.05*(r()-.5),lip(v)*level);
      pile.push([side,a,b,1.55+r()*1.48,true]);
      u=v-.075;
    }
  }
  for(let i=0;i<100;i++) {
    const u=r()*1.7-.85, v=min(.95,u+.08+r()*.32), d=(r()-.5)*.32;
    const a=wall(u,d,lip(u)*r()), b=wall(v,d*.86,lip(v)*r());
    pile.push([d,a,b,.35+r()*.89,false]);
  }
  for(let i=0;i<33;i++){
    const u=i/18-.89,d=(i%2?-.13:.13);
    const a=wall(u,d,0), b=wall(u+.22*r()-.11,d*.61,lip(u)*(.83+r()*.56));
    pile.push([d,a,b,.9+r()*1.17,false]);
  }
  for(const [,a,b,width,cut] of pile.sort((a,b)=>(a[0]-b[0])*(near?1:-1))) {
    timber(p,r,a,b,width,cut);
    if(!cut && width>1.24) {
      oval(...b,width*.47,width*.27,0xd9ac71);
      if(r()<.6)timber(p,r,[(a[0]+b[0])*.5,(a[1]+b[1])*.5],[b[0]+r()*5-2.5,b[1]+1],.49);
    }
  }
  // A ragged strand of leaves and clay binds the upstream face.
  for(let i=0;i<13;i++) {
    const u=r()*1.76-.88, [x,y]=wall(u,.06,lip(u));
    for(let j=0;j<7;j++) {
      const a=x+r()*4-2, b=y+r()*2.2-1.1;
      oval(a,b,.86,.57,mix(0x362a16,0x6a752e,r()));
      line(a-.86,b-.37,a+.27,b-.47,.29,0xc6bb6b,.75);
    }
  }
}

export function beaverPond(turn,scale) {
  const p=paintBox(68,52,38,scale), r=random(44315);
  function project(u,v,h=0) {
    for(let i=0;i<turn;i++) [u,v]=[-v,u];
    return [(u-v)*32,(u+v)*16-h];
  }
  const {oval,line}=p;
  const near=turn===0 || turn===3;
  // Still water, ripples and a few lily pads in the lee of the dam.
  for(let i=0;i<570;i++){
    const [x,y]=project(r()*1.82-.91,r()*1.4-.9);
    oval(x,y,3.6,1.51,0x245452,.31);
    if(i%3===0)line(x-1.8,y,x+r()*3,y,.32,0xa2c6aa,.43);
  }
  for(const [u,v] of [[.48,-.19],[-.33,.14],[.26,-.69],[-.78,.11]]){
    for(let j=0;j<7;j++){
      const [x,y]=project(u+r()*.29-.15,v+r()*.3-.15), a=.73+r()*1.3;
      oval(x,y+.42,a,a*.54,0x182f2b);
      oval(x,y,a,a*.48,mix(0x507137,0xacaf47,r()));
      line(x-a,y-.21,x-.29,y-.42,.19,0xdfe277);
      line(x,y,x+a,y+.27,.27,0x244434);
      if(!j) {
        for(let k=-1;k<=1;k++)line(x,y,x+k,y-1.47+abs(k)*.48,.66,0xfde5cb,1,.24);
        oval(x,y-.44,.53,.31,0xf4b432);
      }
    }
  }
  // Silt gathers in scallops around the old stumps. A few rounded
  // stones and sedges break up the straight banks of the grid.
  for(const [u,v,a] of [[.68,-.49,.24],[.78,-.66,.26],[.84,-.29,.19],[-.77,-.68,.22],
      [-.35,-.88,.18],[.46,-.83,.24],[-.83,.46,.17],[.78,.46,.21]]) {
    const [x,y]=project(u,v);
    oval(x,y+.6,46*a,21*a,0x172d25,.91);
    oval(x,y,43*a,19*a,0x534329);
    for(let k=0;k<55;k++){
      const t=r()*tau,d=sqrt(r())*a;
      const px=x+cos(t)*d*43,py=y+sin(t)*d*20;
      const col=mix(0x382a1a,r()<.25?0x8c9044:0xa97d4f,r());
      oval(px,py,.68+r(),.37+r()*.54,col);
      if(k%9===0){
        oval(px,py,1.47,.9,0x3b372c);
        oval(px-.22,py-.43,1.26,.68,0x766d53);
        oval(px-.49,py-.75,.78,.27,0xd9c18d);
      }
    }
  }
  const side=()=>{
    lodge(p,random(375),turn,...project(-.41,-.32));
    for(const [x,y,size] of [[.64,-.54,9.2],[.81,-.39,5.2]])
      stump(p,r,...project(x,y),size);
  };
  if(near)side();
  weir(p,random(13132),project,near);
  if(!near)side();
  for(const [u,v] of [[-.84,.48],[.87,.45],[-.77,-.59],[.46,-.88],[.91,-.37],[-.36,-.88]]){
    for(let j=0;j<4;j++)
      tussock(p,r,...project(u+.17*r()-.09,v+.17*r()-.09),3.9+4.1*r(),true,j===1?2:0);
  }
  return p.finish();
}
