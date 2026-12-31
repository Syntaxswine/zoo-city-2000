import { paintGarden } from "./water-gardens.js";
// Paint the visible material of a solid, once per map scale and lighting.
// A recipe supplies all of the architecture. The view ray supplies each
// brush's surface coordinates, so a change of zoom never re-rolls a wall.
import { RECIPES } from "./solid.js";
import { turnRecipe } from "./building-view.js";
import { renderRecipe } from "./buildings.js";
import { detailedRecipe } from "./architecture-detail.js";
import { pitchedRoofs } from "./pitched-roofs.js";
import { foundryDetail } from "./foundry-detail.js";
import { civicCrowns } from "./civic-crowns.js";
import { surfaceDetail } from "./courtyards.js";
import { avenue } from "./avenue.js";
import { KEYS, colourOf, rampOf } from "./palette.js";

const clamp = x => x < 0 ? 0 : x > 1 ? 1 : x;
const frac = x => x - Math.floor(x);
const mix = (a,b,t) => a+(b-a)*t;
const pigment = {};
// Local paint colours, from coal and warm umber up to sunlit ivory.
// The original ink still determines material, occupancy and highlights.
function swatches(keys, ...hex) {
  for (let i=0; i<keys.length; i++) {
    const c = hex[i];
    pigment[keys[i]] = [c>>16, c>>8&255, c&255];
  }
}
swatches("mnop",0x38402e,0x4d5535,0x656c45,0x818752);
swatches("abcde",0x222922,0x323c2c,0x465332,0x646e3c,0x8d9453);
swatches("!@#$",0x582e27,0x904d3c,0xb2674f,0xd89570);
swatches("BCDE",0x522d24,0x86402b,0xac5232,0xcf7749);
swatches("TUVv",0x6d5242,0xa98060,0xdbc39d,0xfcebc9);
swatches("%^&*(",0x4c4b47,0x726d63,0x999386,0xc0b8a9,0xeee5d4);
swatches("jkl|",0x213936,0x39615b,0x639185,0x9cb7a0);
swatches("_:;/",0x253237,0x415255,0x607978,0x91a5a1);
swatches("{}[]",0x523b29,0x805c38,0xa77d49,0xd3af71);
swatches("<>?",0x232225,0x47464a,0x696c6b);
swatches("LMNO",0x392c25,0x614e3c,0x8b7358,0xb79a74);
swatches("1234",0x292726,0x4a4642,0x676360,0x888381);
swatches("=H-",0x638184,0x283d42,0xe7b35d);
swatches("+)~",0x211b1b,0x723633,0x9d4a42);
const pigmentId = {brick:1, tile:2, wine:1, limestone:3, concrete:3, slate:4,
  blueSteel:4, verdigris:5, rust:6, timber:7, earth:7, asphalt:8, grass:9, canopy:9, olive:9};
const materials = new Uint8Array(128);
for (const k of KEYS) {
  pigment[k] ||= colourOf(k);
  materials[k.charCodeAt(0)] = pigmentId[rampOf(k)?.name] || 0;
}

// A dry, dragged brush. Several widths of broken stroke accumulate into
// broad washes and smaller streaks. Nothing here consumes simulation RNG.
function fleck(x,y) {
  let v = Math.imul(x,0x9e3779b1) ^ Math.imul(y,0x85ebca6b);
  v = Math.imul(v ^ v>>>15,0xc2b2ae35);
  return ((v ^ v>>>13) & 65535) / 65535 - .5;
}
function wash(x,y) {
  const a = Math.floor(x), b = Math.floor(y), u = x-a, v = y-b;
  return mix(mix(fleck(a,b),fleck(a+1,b),u),mix(fleck(a,b+1),fleck(a+1,b+1),u),v);
}
const paper = new Float32Array(256*256);
for (let y=0; y<256; y++) for (let x=0; x<256; x++) {
  const a = x + 3*wash(x/11,y/11), b = y + 4*wash(x/18,y/14);
  paper[x+y*256] = wash(a/41,b/28)*32 + wash(a/14,b/8)*24 +
    wash(a/10,b/2.9)*18 + wash(a/4,b/1.4)*15 + fleck(x,y)*7;
}
const brush = (x,y) => paper[(Math.floor(x)&255) | (Math.floor(y)&255)<<8];

export function canPaint(sprite) {
  if (sprite.tags?.includes("water-garden")) return true;
  return (sprite.tags?.includes("building") || sprite.tags?.includes("civic")) && !!RECIPES.get(sprite)?.boxes;
}

export function paintedPlan(source, scale) {
  // Shape towers, furniture and rooflines on their original floor plan.
  // Turn the finished solids once, before the ray and lighting passes.
  if (source.turns) return turnRecipe(paintedPlan(source.original, scale), source.turns, scale, true);
  const shaped = civicCrowns(pitchedRoofs(source, scale), scale);
  const detailed = scale > 1 ? detailedRecipe(shaped, scale) : shaped;
  return surfaceDetail(foundryDetail(avenue(detailed, scale), scale),scale);
}

// One byte per projection pixel is enough to tell a visiting animal on
// the far path from the terrace or tower between it and the camera.
// Retain one unscaled relief per direction and stage, shared by day/night.
const reliefMaps=new WeakMap();
export function workHeight(sprite,x,y) {
  const map=reliefMaps.get(sprite);
  if (!map) return 0;
  const a=Math.round(x)+map.ox, b=Math.round(y)+map.oy;
  return a<0 || b<0 || a>=map.w || b>=map.h ? 0 : map.data[a+b*map.w];
}

export function paintArchitecture(sprite, scale, tint, dusk = 0, powered = true) {
  if (sprite.tags?.includes("water-garden")) return paintGarden(sprite,scale,dusk);
  const source = RECIPES.get(sprite);
  const plan = paintedPlan(source, scale);
  const {grid, surface, zbuf, anchor, ox, oy} = renderRecipe(plan, scale, true);
  const w = grid[0].length, h = grid.length, data = new Uint8ClampedArray(w*h*4);
  const seed = source.name.split("-people-")[0].split("").reduce((s,k)=>Math.imul(s,31)+k.charCodeAt(0)|0,0);
  const phase = (seed>>>9) & 255;
  const sun = 1 - dusk*.72;
  const work = sprite.tags.includes("great-work");
  const stage=work ? Number(sprite.name.split("-")[2].split("@")[0]) : 0;
  if (work && !reliefMaps.has(sprite)) {
    const width=Math.ceil(w/scale), height=Math.ceil(h/scale), data=new Uint8ClampedArray(width*height);
    for (let y=0;y<h;y+=scale) for (let x=0;x<w;x+=scale)
      data[(y/scale)*width+x/scale]=(zbuf[y*w+x]-(y-oy)/scale)/3;
    reliefMaps.set(sprite,{w:width,h:height,data,ox:Math.round(anchor[0]/scale),oy:Math.round(anchor[1]/scale)});
  }
  // Farms have no shopfront uplights. Only the barn glass emits light.
  const uplight = powered && !sprite.tags.includes("farm");
  const windows = powered && dusk ? new Uint8Array(w*h) : null;
  const toned = {};
  for (const k of KEYS) {
    const p = pigment[!powered && k==="-" ? ":" : k], v = colourOf(tint?.[k] ?? k);
    toned[k] = [mix(p[0],v[0],dusk*.48),mix(p[1],v[1],dusk*.48),mix(p[2],v[2],dusk*.48)];
  }
  for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
    const i = y*w+x, j = i*4, key = grid[y][x];
    if (key === ".") continue;
    const info = surface[i], face = info & 3, box = plan.boxes[info>>>10];
    data[j+3]=255;
    const material = materials[key.charCodeAt(0)];
    // Preserve the exact ink of signs, creature marks and tree stamps.
    if (!face || !box || (!material && !"-=H".includes(key))) {
      const rgb = colourOf(tint?.[key] ?? key);
      data[j]=rgb[0]; data[j+1]=rgb[1]; data[j+2]=rgb[2];
      continue;
    }
    const Y=(y-oy)/scale, z=zbuf[i], c=(z-Y)/3;
    const a=(Y+c+(x-ox)/(2*scale))/2, b=Y+c-a;
    const roof=face===1, left=face===2, end=face===3;
    const u=end?b:a, v=roof?b:c;
    const span=end?box.b1-box.b0:box.a1-box.a0;
    const local=u-(end?box.b0:box.a0), along=Math.min(local,span-local);
    const top=box.c1-c, bottom=c-box.c0, height=box.c1-box.c0;
    const normal=(info>>2)&255;
    const light=normal ? (normal-128)/127 : 0;
    const chalk=brush(u*7+phase, v*(roof?6:4)+((seed>>>17)&255));
    const stain=brush(u*13+phase, v*.87+phase);
    let relief=0, warmth=0, cool=0, shade=0;
    let factor=roof ? .93 : left ? .98 : .76;
    if (normal) factor=1+light*.32;
    // Sun from the upper left. A roof parapet, vent or window lintel can
    // interrupt the ray and shade the surface beneath, even on a flat roof.
    if (!end && x>0 && y>0 && light>-.6) {
      const limit=Math.min(x,y,12*scale);
      for(let d=1;d<=limit;d+=1+(d>>2)){
        const sample=i-d*(w+1);
        const delta=zbuf[sample]-z-1.48*d/scale;
        if(delta>.12 && surface[sample]!==info) {
          shade=clamp(delta*1.4)*(1-.48*d/(12*scale)); break;
        }
      }
    }
    // The recess under a coping darkens rapidly, then dissolves into
    // vertical rain streaks. An exposed arris catches a little extra light.
    if(!roof && height>3 && span>1.8 && !normal){
      factor-=.23*clamp(1-top/1.65)+.17*clamp(1-bottom/1.55);
      relief+=stain*(.4+.8*clamp(1-top/6));
      if(along<.24) relief+=left?18:10;
      if(along<.85) warmth+=4;
      factor+=.07*(.5-top/height);
    }
    if(roof && !normal) {
      const edge=Math.min(along,b-box.b0,box.b1-b);
      if(edge<.25)relief+=14;
      if(edge<.09 && b>box.b1-.1)relief+=9;
      if(x>scale && zbuf[i-scale]-z>1.5) factor-=.12;
    }
    if (!material) {
      const highlight=frac(u*.32+c*.095+phase);
      const lit=powered && key==="-";
      if(lit){
        // Most daylight windows reflect the street. The shade and the
        // occupants' warm lamps become visible as the sun falls.
        const room=fleck(Math.floor(u/2.8)+phase, Math.floor(c/5.5));
        factor=.29+(.67+room*.44)*dusk+.21*frac(c/3.95);
        warmth+=dusk*(21-room*23);
        cool+=15*(1-dusk)+dusk*(22+room*59);
        if (windows) windows[i]=1;
      }else factor*=.63+.33*frac(c/3.95);
      if(highlight<.14)relief+=lit?14:29;
      if(highlight<.04)relief+=14;
    } else if((material===1 || material===2)&&!roof && height>=3){
      const course=Math.floor(c/1.33);
      const m=u/1.65+(course&1)*.5;
      const kiln=fleck(Math.floor(m),course+phase);
      warmth+=kiln*13;
      relief+=kiln*24;
      if(frac(c/1.33)<.13 || frac(m)<.09)relief+=9;
    } else if(material===3 && height>5 && !normal && !roof) {
      const band=Math.floor(c/2.3);
      const seam=frac(u/4.75+(band&1)*.5);
      relief+=12*fleck(Math.floor(u/4.75+(band&1)*.5),band);
      if(seam<.04 || frac(c/2.3)<.07)relief-=9;
    } else if(material===5 || material===6){
      cool+=.44*stain;
      warmth-=.5*chalk;
    } else if(material===7)relief+=stain*.66;
    // Group the tones of a surface into a single wash. The sun warms the
    // planes facing it while shadow picks up cool skylight.
    const rgb=toned[key];
    const under=shade*(roof?.44:.35);
    factor*=1-under*sun;
    const exposure=(1-shade)*(roof?.58:left?.9:.08);
    const dir=normal ? light : 0;
    warmth+=(exposure*13+dir*12)*sun;
    cool+=(!left && !roof ? 7:0)+under*24+dusk*8;
    relief+=(chalk*(material?1.12:.23)+fleck(x,y)*5)*(.8+.2*sun);
    // Lower limestone has seen many more winters than the newest work.
    // The highest stone figures and lanterns catch amber floodlights.
    let beacon=0;
    if (work) {
      const weather=clamp((stage-1-c/33)*.22);
      if (material===3) {
        factor*=1-weather*(.09+.0025*chalk);
        warmth+=4*weather;
        if (height>3 && !roof) relief-=weather*5*clamp(2-bottom);
      }
      if (powered && dusk && c>82 && (material===3 || material===5)) {
        const crown=stage===6 && c>=162 && material===3 && box.faces.trace;
        beacon=dusk*(crown ? .49+.45*dir+.11*clamp((196-c)/20) :
          (.035+.24*clamp((c-86)/58))*(roof?.42:1));
      }
    }
    const emit=powered && key==="-" && dusk>.1;
    const r=rgb[0]*factor+relief+warmth;
    const g=rgb[1]*factor+relief+warmth*.52+cool*.42;
    const blue=rgb[2]*factor+relief*.92+cool-warmth*.08;
    // Shops spill amber light onto their own piers. Setback towers have
    // separate uplights around their bases, fading up the shaft.
    const lamp = beacon + (uplight && dusk && !emit && !roof ?
      dusk * (left?1:.57) * (clamp(1-c/14)*.76 + (box.faces.uplit ?
        clamp(1-bottom/24) * (.62 + .38*Math.cos(2.8*local)) : 0)) : 0);
    data[j]=r*(emit?1:1-.55*dusk)+lamp*121;
    data[j+1]=g*(emit?.87:1-.54*dusk)+lamp*62;
    data[j+2]=blue*(emit?.8:1-.46*dusk)+lamp*23;
  }
  if (windows) warmGlass(data, windows, w, h, scale, dusk);
  return { w, h, data, anchor };
}

// Sum lit area once, then take two soft bands of light around each pane.
// Neither the tint nor the light can bleed through a transparent pixel.
function warmGlass(data, windows, w, h, scale, dusk) {
  const stride=w+1, sum=new Uint32Array(stride*(h+1));
  let total=0;
  for (let y=0;y<h;y++) {
    let count=0;
    for(let x=0;x<w;x++) {
      count+=windows[y*w+x];
      sum[(y+1)*stride+x+1]=count+sum[y*stride+x+1];
    }
    total+=count;
  }
  if (!total) return;
  function area(x,y,r) {
    const l=Math.max(0,x-r), t=Math.max(0,y-r)*stride;
    const b=Math.min(h,y+r+1)*stride, a=Math.min(w,x+r+1);
    return (sum[b+a]-sum[b+l]-sum[t+a]+sum[t+l])/((2*r+1)**2);
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(y*w+x);
    if(!data[i+3])continue;
    const halo=dusk*(area(x,y,2*scale)*.72+area(x,y,6*scale)*.53);
    data[i]+=halo*116;
    data[i+1]+=halo*52;
    data[i+2]+=halo*14;
  }
}
