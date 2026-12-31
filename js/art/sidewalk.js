// Limestone walks and station aprons. Neighbour masks are already in
// view space. The same stone courses run underneath every edge treatment.
import { groundSprite, hash, TILE_ANCHOR } from "./terrain.js";

const {abs,floor,min,sin}=Math;
const cache=new Map();
const N=1,E=2,S=4,W=8;

function flags(seed){
  // Half a flag on either end of a staggered course belongs to the next
  // tile too. Use the same shade there, independent of the local seed.
  const tones=Array.from({length:12},(_,i)=>{
    const cut=i%6===3||i%6===5;
    return cut ? .5 : hash(i%3,floor(i/3),713+seed);
  });
  return (x,y,px,py,scale)=>{
    const row=floor(y/4),a=x+(row&1)*4;
    const col=floor(a/8),u=a%8,v=y%4;
    const stone=tones[3*row+col];
    const grit=hash(floor(x*3.68),floor(y*3.99),125+seed);
    const speck=hash(px,py,341+seed);
    const leading=min(u,v),trailing=min(8-u,4-v);
    // Sand-filled joints, bright arrises and a softened shadow edge.
    if(leading<.134)return grit<.48?"R":"O";
    if(trailing<.132)return grit<.18?"R":"u";
    if(leading<.39)return "v";
    if(trailing<.27)return grit<.13?"O":"V";
    const chip=min(u,8-u)+min(v,4-v);
    if(chip<.81 && grit<.28)return chip<.55?"R":"O";
    // A little shell and grain in the stone, running on a slight bias.
    const vein=sin(v*3.13+u*.74+stone*11)+.38*sin(v*8+u*.42);
    if(scale>1 && abs(vein-.56)<.08 && grit<.48)return "S";
    if(speck<.006)return "R";
    const wash=.084*vein+.6*grit+.4*speck;
    if(stone<.1)return wash<.14?"O":wash>.93?"v":"S";
    if(stone<.69)return wash>.94?"v":wash<.14?"S":"V";
    return wash<.11?"V":wash<.16?"S":"v";
  };
}

// d measures into the pavement, t along the edge. At exposed corners
// each course steps in once to turn the brass stringing around the mitre.
function band(d,t,other,opening,lit,scale){
  if(d>2.52)return;
  const gap=abs(t-8)-3.5;
  if(opening&&gap<0)return;
  const corner=other<2.37;
  if(corner&&d>1.47)d-=.46;
  if(d>1.94)return;
  const seam=t%4<.13;
  if(d<.19)return lit?"S":"R";
  if(d<.52)return seam?"O":lit?"v":"S";
  if(d<.74 && scale>1)return "_";
  if(opening&&gap<.56){
    if(gap<.23)return "j";
    if(d<1.67)return "]";
  }
  if(d<.99)return "]";
  if(d<1.56){
    if(corner&&abs(other-d)<.23)return "]";
    if(scale>1 && t%2<.13)return "j";
    return lit?"k":"j";
  }
  if(d<1.79)return "j";
  return "V";
}

function skin(join,open,seed,corners){
  const pave=flags(seed);
  return (a,b,px,py,scale)=>{
    const n=join&N?16:b,e=join&E?16:16-a;
    const s=join&S?16:16-b,w=join&W?16:a;
    const x=min(e,w),y=min(n,s);
    if(min(x,y)<2.52){
      const side=x<y?(e<w?E:W):(n<s?N:S);
      const ink=band(min(x,y),x<y?b:a,x<y?y:x,open&side,side&(N|W),scale);
      if(ink)return ink;
    }
    // Two joined edges can still meet the outside of a planter. Return
    // the inlay around that missing diagonal with a small chamfer.
    if(corners){
      const corner=a<8 ? (b<8?W:S) : (b<8?N:E);
      if(corners&corner){
        const u=min(a,16-a),v=min(b,16-b);
        const d=Math.max(u,v)+.36*min(u,v);
        const ink=band(d,min(u,v),16,false,u>v?b<8:a<8,scale);
        if(ink)return ink;
      }
    }
    return pave(a,b,px,py,scale);
  };
}

// Three states on each edge and four stone selections. Adjacent paved
// paths always take precedence over a road or platform opening.
export function sidewalkSprite(join,open,variant=0,corners=0){
  join&=15;
  open&=(15^join);
  // Each bit marks the corner clockwise of its side (N means NE).
  corners&=join&((join>>1)|(join<<3));
  const seed=variant&3,id=join|(open<<4)|(seed<<8)|(corners<<10);
  if(!cache.has(id)){
    cache.set(id,groundSprite({
      name:`sidewalk-${join}-${open}-${seed}-${corners}`,anchor:TILE_ANCHOR,tags:["ground","sidewalk"]
    },skin(join,open,seed,corners)));
  }
  return cache.get(id);
}
