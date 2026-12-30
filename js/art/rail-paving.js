// Concrete below the elevated railway. The slab is a ground finish only.
// The street, the lower line and foot traffic keep their own geography.
import { groundSprite, TILE_ANCHOR, hash } from "./terrain.js";
import { pavedRail } from "./track-bed.js";
import { RECIPES } from "./solid.js";
import { keysOf } from "./palette.js";

const cache=new Map(), grass=new Set(keysOf("grass"));
const {floor,abs,min}=Math;
function surface(seed,edge) {
  return (a,b,x,y,s)=>{
    const border=min(edge&1?b:16,edge&2?16-a:16,edge&4?16-b:16,edge&8?a:16);
    const grain=hash(x,y,157+seed);
    // Dressed outside lip, dark expansion joints with a light bevel.
    if (border<.19) return "P";
    if (border<.51) return grain<.22 ? "R":"S";
    if (border<.64) return "Q";
    const u=a%4, v=b%4, joint=min(u,v);
    if (joint<.115) return grain<.26?"P":"Q";
    if (s>=2 && joint<.205) return grain<.38?"R":"S";
    const p=hash(floor(a/4),floor(b/4),681+seed);
    // Cast drain and two lifting studs on occasional panels.
    if (p>.945 && abs(u-2)<1.09 && abs(v-2)<.65) {
      if (abs(u-2)>.91 || abs(v-2)>.49) return v<2?"%":"&";
      if (s>1 && abs(abs(u-2)-.75)<.07 && abs(v-2)<.11) return "4";
      return u%.32<.17 ? "<":"?";
    }
    const wear=hash(floor(1.7*a),floor(1.7*b),93+seed);
    if (p<.065 && s>1 && abs(v-u*.65-.58-.19*Math.sin(u*5.4))<.049) return "P";
    if (grain<.018 || wear<.032 && grain<.5) return "Q";
    if (grain>.982) return "S";
    if (p<.14 || p>.85 && wear<.29) return grain<.75?"&":"R";
    return p<.38||grain<.052?"O":"R";
  };
}

export function railPaving(variant,edge,tracks=0,street=null) {
  const seed=variant&3;
  const name=`viaduct-plaza-${seed}-${edge}-${tracks}-${street?.name || ""}`;
  if (!cache.has(name)) {
    const slab=surface(seed,edge);
    const streetSkin=street && RECIPES.get(street)?.diamond;
    const paint=(a,b,x,y,s)=>{
      if (streetSkin) {
        const key=streetSkin(a,b,x,y,s);
        if (key && !grass.has(key)) return key;
      }
      if (tracks) {
        const steel=pavedRail(tracks,a,b,x,y);
        if (steel) return steel;
      }
      return slab(a,b,x,y,s);
    };
    cache.set(name,groundSprite({name,anchor:TILE_ANCHOR,tags:["ground","concrete"]},paint));
  }
  return cache.get(name);
}
