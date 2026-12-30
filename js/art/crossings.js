// Public paths, pedestrian signal and the small, wordless accident effect.
// Ground uses the viewer's N/E/S/W mask. The signs face the reader.
import { groundSprite, TILE_ANCHOR, hash } from "./terrain.js";
import { blank, defineSprite, toRows } from "./format.js";

const paths = new Map();
const {abs, min, max, floor, hypot, sin, cos, PI} = Math;

// In a bend the two tangents are joined by a circular arc. At a T or
// crossroads feet cut the corners a little, rounding each inside verge.
function tread(mask,variant) {
  const elbow = mask===3 || mask===6 || mask===9 || mask===12;
  const bend = 2.85 + .14*variant;
  const east = mask&2 ? 1 : -1, south = mask&4 ? 1 : -1;
  const drift = [-.22,.19,.26,-.16][variant];
  return (x,y)=>{
    if (elbow) {
      const u=x*east, v=y*south;
      return u>bend ? abs(v) : v>bend ? abs(u) : abs(hypot(u-bend,v-bend)-bend);
    }
    if (!mask) return hypot(x*.78,y*.84)-.39;
    const alongX = mask & (x>=0 ? 2 : 8);
    const alongY = mask & (y>=0 ? 4 : 1);
    const a = alongX ? abs(y-drift*sin(PI*x/8)) : Infinity;
    const b = alongY ? abs(x+drift*sin(PI*y/8)) : Infinity;
    if (!alongX && !alongY) return hypot(x,y);
    const overlap=max(0,1.52-abs(a-b));
    return min(a,b)-overlap*overlap/6.08;
  };
}

// A light heel and the deeper, slightly outward-turned toe of a shoe.
// Plot them along one actual arm only, not across the grass at corners.
function trail(mask,variant) {
  if (!mask) return [];
  let arm = 1 << variant;
  while (!(mask & arm)) arm = arm===8 ? 1 : arm*2;
  const prints=[];
  for (let i=0;i<3;i++) {
    const side = i%2 ? -1 : 1;
    const u = 2.56+i*1.78+.14*variant;
    const v = .39*side + .26*variant-.37;
    const a = arm===2 ? u : arm===8 ? -u : v;
    const b = arm===4 ? u : arm===1 ? -u : v;
    prints.push({a,b,axis:arm&5,sign:arm&3 ? 1 : -1,side});
  }
  return prints;
}

function pathSkin(mask,variant) {
  const distance=tread(mask,variant), prints=trail(mask,variant);
  const salt=421+variant*11;
  // Make a few little clumps of sedge. Their roots sit *on* the lip
  // while the blades rise up the screen, like the trees in the meadow.
  const clumps=[];
  for (let i=0;i<80 && clumps.length<4;i++) {
    const x=13*hash(i,variant,971)-6.5, y=13*hash(i,variant,977)-6.5;
    if (abs(distance(x,y)-2.46)<.36 && clumps.every(t=>hypot(t.x-x,t.y-y)>2.5))
      clumps.push({x,y});
  }
  return (a,b,px,py,s)=>{
    const x=a-8,y=b-8,d=distance(x,y);
    if (d>4.3) return null;
    if (s>1) for (const t of clumps) {
      const u=2*(x-y-t.x+t.y), h=t.x+t.y-x-y;
      if (abs(u)>2 || h<-.28 || h>2.14) continue;
      if (h<.18 && abs(u)<1.22) return "m";
      if (h<1.3 && abs(u+.8*h+.27)<.25) return "p";
      if (h<1.55 && abs(u-.93*h)<.22) return "n";
      if (abs(u-.22*h)<.21) return h>1.61 ? "e":"d";
    }
    const fleck=hash(px,py,salt), chip=hash(floor(a*3),floor(b*3),salt+1);
    const patch=hash(floor(a*.84),floor(b*.84),salt+2);
    const warp=.14*sin(3*x+1.7*y+variant)+.1*sin(3.1*y-1.1*x);
    const edge=d+warp+.24*(patch-.5)+.39*(chip-.5);
    if (edge>2.63) return null;
    if (edge>2.21) return chip>.66 ? (fleck<.34 ? "p" : "n") : null;
    if (edge>1.91) return chip<.12 ? null : fleck<.33 ? "n" : fleck<.88 ? "m" : "s";
    if (edge>1.56) return fleck<.18 ? "r" : chip>.82 ? "t":"s";
    if (s>1 && d<1.42) for (const p of prints) {
      const u=(p.axis ? y-p.b : x-p.a)*p.sign;
      const v=(p.axis ? x-p.a : y-p.b)-.21*u*p.side;
      if (abs(u)>.56 || abs(v)>.26) continue;
      if (u<-.21 && u>-.51 && abs(v)<.19) return "s";
      if (u>-.075 && (u-.21)**2+v*v*1.65<.093) return u>.4 ? "V" : "s";
    }
    // Scuffed grit remains coarse at distance. A few larger chips have
    // a little sunlit rim and a shadow under the stone at close range.
    if (chip>.968 && edge>.57) return s>1 && (a*3%1+b*3%1)<.75 ? "S":"N";
    if (fleck<.026) return "s";
    if (edge>1.16) return chip<.29 || fleck<.24 ? "u":"t";
    if (fleck>.984) return "z";
    return fleck<.19+(patch-.5)*.21 ? "t" : fleck>.84 || chip>.89 ? "V":"u";
  };
}

/** Transparent ground overlay. The isolated tool preview (mask zero)
 * is a small round patch of packed dirt. Reuse the tile's stable variant. */
export function pedestrianPath(mask,variant=0) {
  if (!Number.isInteger(mask) || mask<0 || mask>15) throw new RangeError("Invalid path mask");
  variant &= 3;
  const index=mask*4+variant;
  if (!paths.has(index)) {
    paths.set(index,groundSprite({name:"pedestrian-path-"+mask+"-"+variant,
      anchor:TILE_ANCHOR,tags:["ground","path"]},pathSkin(mask,variant)));
  }
  return paths.get(index);
}

const signals = new Map();

// At street-map size a full alphabet won't hold. Cut each five-pixel
// capital by hand and switch to smoothly chamfered strokes on closer views.
const SMALL = {
  W:["10001","10001","10101","10101","01010"],
  A:["010","101","111","101","101"],
  L:["100","100","100","100","111"],
  K:["101","101","110","101","101"],
  I:["111","010","010","010","111"],
  T:["111","010","010","010","010"],
};
const MEDIUM = {
  W:["110000011","110000011","110000011","110010011","110111011","010111010","011101110","011101110","001000100"],
  A:["0011100","0011100","0110110","0110110","1100011","1111111","1111111","1100011","1100011"],
  L:["11000","11000","11000","11000","11000","11000","11000","11111","11111"],
  K:["110011","110011","110110","111100","111000","111100","110110","110011","110011"],
  I:["1111","1111","0110","0110","0110","0110","0110","1111","1111"],
  T:["111111","111111","001100","001100","001100","001100","001100","001100","001100"],
};
const LARGE = {
  W:[[0,0,1.52,7],[1.52,7,3.4,2.67],[3.4,2.67,5.3,7],[5.3,7,6.84,0]],
  A:[[0,7,2.46,0],[2.46,0,4.92,7],[.93,4.54,4.02,4.54]],
  L:[[0,0,0,7],[0,7,3.47,7]],
  K:[[0,0,0,7],[0,4.34,4.04,0],[1.73,2.54,4.35,7]],
  I:[[.94,0,.94,7],[0,0,1.88,0],[0,7,1.88,7]],
  T:[[0,0,4.52,0],[2.26,0,2.26,7]],
};

function enamel(g,ox,oy,s,walk) {
  const word=walk ? "WALK" : "WAIT", ink=walk ? "5":"8";
  if (s<4) {
    let x=ox-8*s;
    for (const glyph of word) {
      const rows=(s===1 ? SMALL : MEDIUM)[glyph];
      for (let j=0;j<rows.length;j++) for (let i=0;i<rows[j].length;i++)
        if (rows[j][i]==="1") g[oy-2*s+j][x+i]=ink;
      x+=rows[0].length+s;
    }
    return;
  }
  const pitch=walk ? [0,10.21,18.46,25.18] : [0,10.83,19.55,25.18];
  const r=.85, k=2/s;
  for (let i=0;i<4;i++) {
    for (const [x,y,a,b] of LARGE[word[i]]) {
      const dx=a-x,dy=b-y,d2=dx*dx+dy*dy;
      for (let j=-2.5*s;j<=2.5*s;j++) for (let l=-8*s;l<=8*s;l++) {
        const u=l*k+14.82-pitch[i]-x, v=j*k+3.5-y;
        const t=max(0,min(1,(u*dx+v*dy)/d2));
        if ((u-t*dx)**2+(v-t*dy)**2 < r*r)
          g[oy+j][ox+l]=s===4 && j<-1.67*s ? (walk ? "v":"9") : ink;
      }
    }
  }
}

function signalHead(walk,s) {
  const ox=12*s,oy=28*s, grid=blank(2*ox+1,30*s+1);
  const radius=s===1 ? 11 : 10.11;
  const profile=(x,w,keys)=>abs(x)>w ? "." : keys[min(keys.length-1,floor((x/w+1)*.5*keys.length))];
  const brass="}[]V]}{", iron="_;/:;:__", cap="_;l|kljj_";
  for (let j=0;j<grid.length;j++) for(let i=0;i<=2*ox;i++) {
    const x=(i-ox)/s,y=(oy-j)/s,u=abs(x),h=y-16;
    let k=".";
    // Fluted post and cast base, with a little push button below the sign.
    if(y>=-.5 && y<.77) k=profile(x,2.61,y<.05 ? "_;::___" : iron);
    else if(y<3.65 && y>=.77) k=profile(x,2.17-y*.21,cap);
    else if(y<4.53 && y>=3.65) k=profile(x,1.76,brass);
    else if(y>=4.53 && y<=12) k=profile(x,.86,iron);
    if(y>=6 && y<8.5) k=profile(x,1.21,cap);
    if(hypot(x,y-7.23)<.6) k="]";
    if(y>=10 && y<=11.35) k=profile(x,y<10.63 ? 2.2:3.92,brass);
    if(y>=11.27 && y<12.1) k=profile(x,radius-2.43,cap);
    // Porcelain sign, stepped hood, copper pinstripe and corner fasteners.
    const d=min(radius-u,4.52-abs(h),(radius+3.36-u-abs(h))*.707);
    if (d>=0) {
      k=d<.52 ? "_" : d<1.14 ? (h>-.3 ? "]":"[") :
        d<1.6 ? (walk ? "k":"A") : "<";
      if (s>1 && abs(u-radius+.89)<.25 && abs(abs(h)-2.44)<.26) k="v";
    }
    if (h>=4.3 && h<5.85) k=profile(x,radius-(h>=5.15 ? 2.7 : 1.18),h<5.15 ? iron:cap);
    if (h>=5.66 && h<6.63) k=profile(x,5.48,brass);
    if (h>=6.63 && h<7.43) k=profile(x,3.85,cap);
    // Circular green jewel, octagonal red jewel, each beneath a visor.
    const v=abs(h-7.1), lens=walk ? hypot(u,v) : max(u,v,(u+v)*.706);
    if(lens<2.81) k=lens>2.31 ? "_" : lens>1.83 ? (x<0 ? "V":"[") :
      lens>1.35 ? (walk ? "d":"0") : walk ? "5":"8";
    if (s>1 && hypot(x+.49,h-7.74)<.47) k=walk ? "v":"9";
    grid[j][i]=k;
  }
  enamel(grid,ox,oy-16*s,s,walk);
  return defineSprite({name:"pedestrian-"+(walk?"walk":"wait")+"-"+s,
    anchor:[ox,oy],rows:toRows(grid),tags:["street","signal"]});
}

/** Supply the native street-life scale. The anchor marks the kerb. */
export function walkSignal(walk,scale=1) {
  const key=walk ? scale : -scale;
  if (!signals.has(key)) signals.set(key,signalHead(walk,scale));
  return signals.get(key);
}

const impacts = new Map();

// The flying hat, scattered papers and wheel dust carry the action.
// Work in screen space so an accident on a rotated track still reads.
function scatter(frame,s,rail) {
  const ox=24*s, oy=39*s, g=blank(2*ox+1,45*s+1);
  const t=frame/11, rise=4*t*(1-t), side=rail ? -1 : 1;
  function ink(x,y,w,h,paint) {
    for(let i=Math.ceil((x-w)*s);i<=(x+w)*s;i++) for(let j=Math.ceil((y-h)*s);j<=(y+h)*s;j++) {
      const k=paint(i/s-x,j/s-y);
      if (k) g[oy-j][ox+side*i]=k;
    }
  }
  const twinkle=(x,y,r)=>{
    ink(x,y,r,r,(u,v)=>{
      const d=Math.sqrt(abs(u)/r)+Math.sqrt(abs(v)/r);
      if (d<.76) return "v";
      if (d<1.12) return "9";
    });
  };
  // Let the spiked flare escape the wheel cloud for just a few frames.
  if (frame<4) {
    const r=[7.5,11.52,10.91,7.11][frame];
    ink(0,8,r,r,(u,v)=>{
      const angle=Math.atan2(v,u);
      const tooth=abs((angle/PI*5+5.14)%1-.5);
      const d=hypot(u,v)/r+.83*tooth;
      if (d>.98) return;
      return d>.92 ? "T" : d>.76 ? "9" : d>.63 ? "-" : "v";
    });
  }
  // Little clouds have a lit scalloped edge and a darker underside.
  const dust=rail ? "3^&*(Z" : "sNtOVv";
  for (let i=0;i<8;i++) {
    const dir=i%2 ? 1 : -1;
    const p=t-.012*(i%5);
    if (p<0 || p>.98-.053*(i%3)) continue;
    const a=hash(i,33,194),b=hash(i,71,26);
    const r=(2.9+2*b)*min(1,.74+4*p)*(1-p**1.45);
    const x=dir*(.57+4*a+(1-(1-p)**2)*(3.42+11.45*b));
    const y=1.22+4.5*a+p*(2.4+4.81*(i%4));
    ink(x,y,1.3*r,r,(u,v)=>{
      const f=u/r*(i%3===0 ? 1.41:.93),h=v/r;
      const d=min(hypot(f*.99,h*1.43),hypot(f-a*.61,h-.37)*1.79,hypot(f+.61,h-.32*b)*1.96);
      if (d>1) return;
      if (d>.91 && hash(i+floor(3*u),floor(3*v),11)<p*.8) return;
      const light=.55+.34*h-.1*f+.12*hash(i+floor(3*u),floor(3*v),8);
      return dust[min(5,max(0,floor(light*6+(d>.82 && h>.1 ? .85:0))-1))];
    });
  }
  // A steel wheel throws a longer spray of hot flecks than a tyre.
  if (frame<7) for (let i=0;i<(rail ? 15:6);i++) {
    const d=i%2 ? 1:-1, p=frame/7;
    const a=hash(i,1,7)*.89+.16;
    const len=3.7+5*hash(i,2,81)+(rail ? 10:7)*p;
    const h=1.83+8.98*a-6.4*p*p;
    const n=(rail ? 2.65 : 1.75)*(1-p);
    ink(d*len,h,n,n,(u,v)=>abs(v-u*d*(a-.88*p))<.24+.23/s ? (i%2 ? "9":"v") : null);
  }
  if (frame>0 && frame<10) {
    for (const [x,y,phase] of [[-8,15,1],[4,24,3],[12,12,5]]) {
      const r=(.36+.64*abs(sin(t*6+phase)))*2.7;
      twinkle(x*(.45+t),y*(.53+.56*rise)+2.5*t,r);
    }
  }
  // Two little folded newspaper leaves. The underside comes into view
  // each time one flips. The darker stroke on the fold is the masthead.
  for (let i=0;i<2;i++) {
    const p=(frame-i)/11;
    if (p<0) continue;
    const x=1.45+13.4*p+2.7*sin(p*7+i*4)+i;
    const y=2.31+5.2*(1-p)+(14.77+7*i)*4*p*(1-p);
    const angle=1.56*i+4*p+sin(p*8);
    const k=cos(angle),j=sin(angle), fold=cos(11*p+2*i);
    ink(x,y,4,4,(u,v)=>{
      const a=u*k+v*j, b=(v*k-u*j)/(.38+.62*abs(fold))-.21*abs(a);
      if(abs(a)>1.91 || abs(b)>1.31) return;
      if(b<-.84 || a>1.56) return "Q";
      if(fold<0) return a>0 ? "R":"S";
      if(s>1 && b>.21 && b<.59 && abs(a)<1.46) return "U";
      return a<0 ? "Z":"v";
    });
  }
  // The battered felt hat turns once, then rights itself as it drops.
  const angle=2*PI*t-.24*(1-t),c=cos(angle),sn=sin(angle);
  ink(-1.54-11.42*t-3.14*rise,.81+7.2*(1-t)+20.64*rise,5.1,5.1,(u,v)=>{
    const x=u*c+v*sn, y=v*c-u*sn;
    if (abs(x)<4.18 && abs(y-.042*x*x)<.65)
      return y>.33 ? "T":"<";
    const edge=2.83-.17*y-abs(x);
    if (edge<0 || y<0 || y>3.11+.37*abs(x)) return;
    if (edge<.43 || y>2.77+.4*abs(x)) return "<";
    if (y<1.49) return x<-1.07 ? "V" : "]";
    return x<-1.03 ? "Q" : x>.91 ? "L":"P";
  });
  return defineSprite({name:"impact-"+(rail?"rail-":"road-")+frame+"-"+s,
    anchor:[ox,oy],rows:toRows(g),tags:["effect"]});
}

/** A single twelve-frame beat, anchored to the ground beneath the hit. */
export function crossingImpact(frame,scale=1,rail=false) {
  frame=max(0,min(11,floor(frame)));
  const key=(rail ? -1:1)*(16*scale+frame);
  if (!impacts.has(key)) impacts.set(key,scatter(frame,scale,rail));
  return impacts.get(key);
}
