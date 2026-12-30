// The civic registry carries representative seven-stage cards. Live stock
// is independent of growth. All fills reuse the stage's fixed buildings.
import { PLANS, registerCivicKind, registerCivicVariations, renderRecipe } from "./buildings.js";
import { socketsFor } from "./building-character.js";
import { RECIPES, box } from "./solid.js";
import { defineSprite } from "./format.js";
import { turnRecipe } from "./building-view.js";
import { marketPenSlots, marketSite } from "./market-fixtures.js";
import { cityExchange, village } from "./market-hall.js";
export { marketPenSlots };

function build(side,stage) {
  const p=marketSite(side,stage);
  if (side===3) village(p);
  else cityExchange(p);
  return p;
}

const samples=[0,1,1,2,2,3,4];
const plans=new Map(), live=new Map(), fronts=new WeakMap();
const tags=Object.freeze(["civic","market"]);
const stageOf=n=>Math.max(0,Math.min(6,n|0));
const levelOf=n=>Math.max(0,Math.min(4,n|0));
const sizeOf=n=>n===9 ? 9:3;

function parts(side,stage,level) {
  const key=side*10+stage;
  if (!plans.has(key)) plans.set(key,build(side,stage));
  const {shapes,stock}=plans.get(key);
  return shapes.concat(...stock.slice(0,level));
}

// A 9×9 view at 4× has nearly three million pixels. Defer the plan and
// the base raster independently: the painter can use the former without
// first drawing an entire 1× sprite. Diagnostics still see the plan.
function spriteFor(plan,name=plan.name) {
  const {footprint}=plan;
  let image;
  const read=()=>{
    if (!image) {
      const {rows,anchor}=renderRecipe(plan);
      image=defineSprite({name,rows,anchor,footprint,tags});
    }
    return image;
  };
  const sprite=Object.freeze({name,footprint,tags,
    get rows(){return read().rows;}, get anchor(){return read().anchor;},
    get w(){return read().w;}, get h(){return read().h;}});
  RECIPES.set(sprite,plan);
  return sprite;
}

function family(kind,side) {
  const footprint=Object.freeze([side,side]);
  const sprites=samples.map((level,stage)=>{
    let boxes,sockets;
    const plan={name:kind+"-"+stage,hub:side*8,footprint,extent:[],stamps:[],
      get boxes(){return boxes ||= parts(side,stage,level);},
      get sockets(){return sockets ||= socketsFor(plan.boxes);}};
    PLANS.push({name:plan.name,footprint,get boxes(){return plan.boxes;}});
    return spriteFor(plan);
  });
  registerCivicKind(kind,side,sprites[0]);
  registerCivicVariations(sprites[0],sprites.slice(1));
  return {kind,side,staged:true,sprites};
}
export const MARKET_FAMILY=family("market",3);
export const LARGE_MARKET_FAMILY=family("largeMarket",9);
export const allMarket=()=>[...MARKET_FAMILY.sprites,...LARGE_MARKET_FAMILY.sprites]
  .map(sprite=>({name:sprite.name,sprite}));

export function marketSprite(side,stage,level=0) {
  side=sizeOf(side);
  stage=stageOf(stage);
  level=levelOf(level);
  const base=(side===9 ? LARGE_MARKET_FAMILY : MARKET_FAMILY).sprites[stage];
  if (samples[stage]===level) return base;
  const key=side*100+stage*10+level;
  if (!live.has(key)) {
    // The paint seed belongs to the building: do not move its weathering
    // as the displayed goods change. Only the sprite's cache key varies.
    const plan={...RECIPES.get(base),boxes:parts(side,stage,level),shadowBase:base};
    live.set(key,spriteFor(plan,base.name+"-stock-"+level));
  }
  return live.get(key);
}

// The resident is a vertical billboard at A+B. A point (a,b,c) on the
// same projection ray lies in front exactly when a+b>A+B. Clip the
// visible surfaces to the resident envelopes so a cropped bit of wall,
// roof or loading dock cannot overpaint its neighbours after a turn.
const halfWidth=3.6, above=17, below=2;
function foregroundPart(p,slots) {
  if (p.c1<=.8) return null;
  const local=slots.filter(([h,y])=>
    p.a0-p.b1<=h+halfWidth && p.a1-p.b0>=h-halfWidth &&
    p.a1+p.b1>y && p.a0+p.b0-p.c1<=y+below && p.a1+p.b1-p.c0>=y-above);
  if (!local.length) return null;
  const visible=(h,y,d)=>{
    for(const [u,v] of local)
      if(d>v && Math.abs(h-u)<=halfWidth && y>=v-above && y<=v+below) return true;
    return false;
  };
  const faces={...p.faces};
  if (faces.trace) {
    const trace=faces.trace;
    faces.trace=(h,y,x,j)=>{
      const hit=trace(h,y,x,j);
      return hit && visible(h,y,(hit.depth+2*y)/3) ? hit:null;
    };
    delete faces.traceAt;
  } else {
    for (const face of ["top","side","end"]) {
      const fn=faces[face];
      if(!fn) continue;
      faces[face]=(u,v,x,y)=>{
        const a=face==="end" ? p.a1:p.a0+u;
        const b=face==="side" ? p.b1:p.b0+(face==="top" ? v:u);
        const c=face==="top" ? p.c1:p.c1-v;
        return visible(a-b,a+b-c,a+b) ? fn(u,v,x,y):null;
      };
    }
  }
  return {...p,faces};
}

// No display case reaches the pens. Keep one foreground per camera and
// architectural stage regardless of how often the counter stock changes.
export function marketForeground(side,stage,level,turns=0) {
  side=sizeOf(side);
  stage=stageOf(stage);
  const base=(side===9 ? LARGE_MARKET_FAMILY:MARKET_FAMILY).sprites[stage];
  const t=turns&3, n=side*16;
  let views=fronts.get(base);
  if (!views) fronts.set(base,views=[]);
  if (views[t]) return views[t];
  const slots=marketPenSlots(side).map(([x,y])=>{
    const [a,b]=t===1 ? [n-y,x]:t===2 ? [n-x,n-y]:t===3 ? [y,n-x]:[x,y];
    return [a-b,a+b];
  });
  const view=turnRecipe({...RECIPES.get(base),boxes:parts(side,stage,0)},t);
  const boxes=view.boxes.map(p=>foregroundPart(p,slots)).filter(Boolean);
  const extent=[box(n/2,n/2,n/2,n/2,0,0,{})];
  return views[t]=spriteFor({...view,boxes,extent},base.name+"-foreground-"+t);
}
