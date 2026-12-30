// Weathering belongs to the already tinted ground pass. Read the same
// surface labels as the raster, even when dusk maps two inks to one RGB.
import { hires } from "./hires.js";
import { hash } from "./terrain.js";
import { N, E, S, W, DECK_TOP } from "./roads.js";
import { mergeProfile } from "./boulevard.js";

const clamp = x => x<0 ? 0 : x>1 ? 1 : x;
const mix = (a,b,t) => a+(b-a)*t;
const abs = Math.abs;
const samples = 128; // eight samples per plan unit across a 16-unit tile
const sheets = new Array(4);

function wash(x,y,seed) {
  const i=Math.floor(x), j=Math.floor(y), u=x-i, v=y-j;
  return mix(mix(hash(i,j,seed),hash(i+1,j,seed),u),
             mix(hash(i,j+1,seed),hash(i+1,j+1,seed),u),v)-.5;
}

// Four small, reusable washes. The same breaks in the surface persist
// between zoom levels. Fade the repair edges before the next tile.
function patina(variant) {
  if (sheets[variant]) return sheets[variant];
  const field=()=>new Float32Array(samples*samples);
  const stone=field(), tar=field(), stain=field(), wet=field(), grit=field();
  const seed=variant*57+835;
  const cutX=3+9*hash(17,9,seed), cutY=4+7*hash(7,4,seed);
  const oilX=4+8*hash(1,0,seed), oilY=5+6*hash(3,6,seed);
  for (let y=0;y<samples;y++) for (let x=0;x<samples;x++) {
    const i=y*samples+x, a=(x+.5)/8, b=(y+.5)/8;
    const fade=clamp(Math.min(a,b,16-a,16-b)/1.45);
    const fine=hash(x,y,seed+1)-.5;
    const cloud=wash(a*.49,b*.51,seed+2);
    const scrape=wash(a*.65,b*3.4,seed+3);
    const chips=wash(a*3.3,b*2.9,seed+4);
    const fleck=wash(a*1.43,b*1.71,seed+5);
    const gritAt=chips*12+fine*11;
    grit[i]=gritAt;
    stone[i]=fade*(cloud*24+fleck*21)+gritAt;
    // A saw-cut repair with a dark seam and a shallow raised edge.
    const edge=Math.max(abs(a-cutX)-1.52,abs(b-cutY)-.88)+.17*chips+.18*fleck;
    const patch=variant===2 ? 0 : edge<-.12 ? -9 : edge<0 ? -18 : edge<.13 ? 5 : 0;
    // A meandering frost crack with a short fork. Its path is defined
    // in plan coordinates, independent of the direction of projection.
    const p=a-cutX-.48*(b-cutY)+.6*cloud+.66*fleck+.32*chips;
    const fork=abs(p-.88*(b-cutY-1))+.8*clamp(cutY+1-b);
    const split=Math.min(abs(p),fork+.025);
    const crack=clamp((.16-split)*9)*clamp(3.75-abs(b-cutY))*(variant===1 ? .34 : 1);
    // Soft deposits and broken reflections in low patches of tar.
    const pool=1.1-((a-oilX)/1.85)**2-((b-oilY)/1.13)**2+.65*fleck+.31*chips;
    const oil=clamp(pool*3);
    stain[i]=fade*oil;
    // Dry streaks interrupt the reflected sky, leaving its fine edge.
    const glint=clamp(.99-abs(pool-.1)*4.8)*clamp(.3+chips+scrape);
    wet[i]=fade*(oil*(.45+scrape)+glint+clamp((cloud+.52*fleck-.21)*4)*.35);
    tar[i]=fade*(cloud*30+scrape*13+fleck*12+patch-20*crack-13*oil)+gritAt*.75;
  }
  return sheets[variant]={stone,tar,stain,wet,grit};
}

/** Apply a single weathering pass to a freshly rasterised road or deck.
 * The original sprite is the base 1x entry, including for 2x and 4x rasters.
 * The rails, sleepers, bridge masonry, drains and grass keep their own ink.
 */
export function weatherRoad(img,originalSprite,scale=1,dusk=0,variant=0) {
  const match=/^(road|crossing|bridge)-(\d+)/.exec(originalSprite.name);
  if (!match) return img;
  const mask=Number(match[2]), bridge=match[1]==="bridge";
  // Strip position and real crossing state are independent. The middle
  // of a six-lane boulevard is open on both sides, even away from a turn.
  const strip=/-boulevard-(\d+)-(\d+)-\d+-(\d+)-/.exec(originalSprite.name);
  const sides=strip ? Number(strip[1]) & 15 : 0;
  const junction=strip && Number(strip[3]);
  const openings=junction ? Number(strip[2]) & ~sides : 0;
  const profile=strip && mergeProfile(originalSprite);
  const sprite=scale===1 ? originalSprite : hires(originalSprite,scale);
  const {data,w,h}=img;
  if (!sprite || w!==sprite.w || h!==sprite.h) return img;
  const arms=(mask&1)+((mask>>1)&1)+((mask>>2)&1)+(mask>>3);
  const turn=arms===2 && mask!==(N|S) && mask!==(E|W);
  const vertical=mask===(N|S) || mask===N || mask===S;
  const {stone,tar,stain,wet,grit}=patina((variant+mask)&3);
  const offset=bridge ? 0 : .5, [ox,oy]=sprite.anchor;
  const night=clamp(dusk), day=1-night;
  const street=match[1]==="road" && (mask===5 || mask===10);
  const issue=street && !junction && !profile && (variant+mask)%4===0;
  const outerL=vertical ? W : N, outerR=vertical ? E : S;
  for (let y=0;y<h;y++) {
    const row=sprite.rows[y];
    const Y=(y+offset-oy)/scale+(bridge ? DECK_TOP : 0);
    for (let x=0;x<w;x++) {
      const k=row[x];
      if (!"123>OPQRSvV[]".includes(k)) continue;
      const i=4*(y*w+x);
      const X=(x+offset-ox)/(2*scale);
      const a=(Y+X)*.5, b=(Y-X)*.5;
      // This is roads.js's arm projection. The longer coordinate points
      // to the edge that decides whether a kerb turns or continues.
      const ew=abs(a)>abs(b) ? !!(mask&(a<0?W:E)) : !(mask&(b<0?N:S));
      const u=vertical ? b : a, v=vertical ? a : b;
      const fan=profile && profile(u,v);
      // Follow the moving kerb for slab seams, dust and rainwater. The
      // opposite kerb stays straight across the whole transition.
      const moving=fan && fan.gap > -3;
      const across=moving ? fan.gap+5 : abs(ew?b:a);
      const along=moving ? fan.run : ew?a:b;
      const edge=v<0 ? outerL : outerR;
      const inside=fan ? !moving && fan.x > -18 : sides & edge;
      const branch=openings & edge;
      const j=((Math.floor(v*8)+64)&127)*samples+((Math.floor(u*8)+64)&127);
      const r=data[i], g=data[i+1], blue=data[i+2];

      const stripe=k==="[" || k==="]";
      const stop=(k==="S" || k==="R" || (sides && k==="v")) &&
        (sides ? inside || across<5 || branch : across<4.1 && arms>=3);
      if (stripe || stop) {
        // Scuffed edges retain an unbroken readable core, especially
        // where busy avenues use the shorter interval between dashes.
        const chip=clamp((-stone[j]-3)*.065);
        const fade=(stop ? .15 : .05)+chip*(stop ? .39 : .27);
        const tone=43+day*27+tar[j];
        data[i]=mix(r,tone,fade)+grit[j]+(stripe ? 9*night : 0);
        data[i+1]=mix(g,tone,fade)+grit[j]+(stripe ? 4*night : 0);
        data[i+2]=mix(blue,tone+6,fade)+grit[j];
        continue;
      }
      // A folded newspaper pinned in the gutter, and a torn corner. It
      // stays on the stone or asphalt, clear of crossings and drains.
      if(issue && !inside && scale>=2 && abs(v)>4.2) {
        const dx=u-(vertical?3.55:-2.3), dy=v-(vertical?-5.76:5.41);
        const s=dx+dy*.25, t=dy-dx*.25;
        const paper=abs(s)<.91 && abs(t)<.62 && s+t<1.29;
        const scrap=abs(dx+1.39+dy*.47)<.32 && abs(dy-.63)<.18;
        if(paper||scrap){
          const ink=t<-.17&&t>-.41&&abs(s)<.72 || t>-.1&&t<.46&&abs(s)<.72&&
            abs(s)>.12&&Math.floor(t*10)%2===0;
          const tone=(ink?96:scrap?163:184)+(s<-.67?24:0)-abs(t)*22;
          data[i]=tone*(.46+.64*day);data[i+1]=tone*(.51+.51*day);data[i+2]=tone*(.59+.24*day);
          continue;
        }
      }
      if ("OPQRSvV".includes(k)) {
        // Weather the flags as individual slabs. Discolour the gutter
        // edge and deepen the mortar beneath the lip of the kerb.
        const d=across-5;
        const slab=moving ? fan.run+4 : along+8+((ew?b:a)<0 ? 0 : 2);
        const block=hash(Math.floor(slab/4),ew?4:9,14+(variant&3))-.5;
        const chip=clamp(.23+stone[j]/22);
        const joint=clamp(1-abs(slab%4-.08)*2.1)*chip;
        // Stone breaks from the outside corner in towards the joint.
        const split=block<-.24 && d>.58 && scale>1 &&
          abs(slab%4+(d-.7)*.74-1.16+grit[j]*.033)<.102;
        const runoff=clamp(.64+stone[j]*.045)*clamp(1-abs(d-.78))*(1-chip);
        const dirt=clamp(1-abs(d-.61)*1.72)+clamp((d-1.86)*1.75)+joint;
        const chalk=stone[j]+block*23-dirt*(17+day*10)-runoff*21-(split ? 29 : 0);
        const tint=k==="v" || k==="V" ? .81 : k==="S" ? .91 : .96;
        data[i]=r*tint+chalk+3*day;
        data[i+1]=g*tint+chalk-runoff*5;
        data[i+2]=blue*tint+chalk-3*day+3*night-runoff*11;
        continue;
      }
      // Leave the casting and lifting holes of a junction cover intact.
      if (arms>=3 && a*a+b*b<=1.45) continue;
      let lane=across;
      if (turn) lane=abs(Math.hypot(Math.max(0,4-a*(mask&E?1:-1)),Math.max(0,4-b*(mask&S?1:-1)))-4);
      const marks=arms>=3 || junction ? clamp((abs(along)-2)/3) : arms ? 1 : 0;
      const wheel=fan ? abs(fan.tyre-1) : abs(abs(lane-(sides ? 2.88 : 2.25))-1);
      const tyre=marks*clamp(1-wheel*1.86);
      const grime=inside || branch ? 0 : clamp((across-3.5)*.95);
      const curb=!inside && !branch && across>=4.5 && k==="1";
      const fleck=grit[j];
      // Bits of sky between the wheel ruts, brightest along the edge
      // of shallow pools where the coal dust has been washed away.
      const sheen=wet[j]*(13+night*17)+night*tyre*5;
      const puddle=street && !inside && !branch ? clamp((.73-abs(across-4.36))*2.9)*
        clamp((stone[j]-1.7)*.17)*clamp(6.6-abs(moving?u:along)) : 0;
      const shift=tar[j]*(.92-.18*night)-tyre*(8+fleck*.44)-grime*12+sheen;
      // Warm dust in the sun. At dusk wet tar picks up the blue sky,
      // while the worn crown and patched shoulders remain distinct.
      const relief=shift+(curb ? -5 : 0)+stain[j]*2-(k==="3" ? 9 : 0)+puddle*(21+fleck*2);
      data[i]=r+relief+day*12-night*3;
      data[i+1]=g+relief+day*4+puddle*7;
      data[i+2]=blue+relief-day*8+night*(4+wet[j]*7)+puddle*17;
    }
  }
  return img;
}
