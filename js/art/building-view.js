import { turnGarden } from "./water-gardens.js";
// A building turns in lot space, about its own ground centre. The camera,
// sun and z buffer stay fixed. Work from the author's plan every time:
// successive turns never resample pixels or round a world coordinate.
import { RECIPES, box, flatSkin, hubPoint } from "./solid.js";
import { renderRecipe } from "./buildings.js";
import { defineSprite } from "./format.js";
import { KEYS, rampOf, shift } from "./palette.js";

const cache = new WeakMap(), owners = new WeakMap();
const frac = u => u - Math.floor(u);
const width = p => p.a1 - p.a0, depth = p => p.b1 - p.b0;
const brighter = {}, darker = {};
for (const k of KEYS) {
  brighter[k] = k === "H" ? "=" : shift(k,1);
  darker[k] = k === "=" ? "H" : shift(k,-1);
}

// A quarter-turn exchanges the two axes. A texture still runs in its
// original local coordinates and the new outward normal determines its
// brightness. Entries are [author's face, reverse along it, rear].
const normals = [
  null,
  [["end",true,false], ["side",false,true]],
  [["side",true,true], ["end",true,true]],
  [["end",false,true], ["side",true,false]],
];

function bounds(p,n,t,m) {
  const {a0,a1,b0,b1} = p;
  if (t===1) return {...p, a0:m-b1,a1:m-b0,b0:a0,b1:a1};
  if (t===2) return {...p, a0:n-a1,a1:n-a0,b0:m-b1,b1:m-b0};
  return {...p, a0:b0,a1:b1,b0:n-a1,b1:n-a0};
}

// Move a view ray into the solid's local coordinates. Axial profiles
// (pitched roofs, vaults) also exchange spans. Round solids and upright
// stamp-like objects have screen-facing normals, with a new world centre.
// The depth correction is the shift of a+b, since c has not changed.
function traceView(p,q,t) {
  const {trace, axial} = p.faces;
  const a = (p.a0+p.a1)*.5, b = (p.b0+p.b1)*.5;
  const x = (q.a0+q.a1)*.5, y = (q.b0+q.b1)*.5;
  const swap = (t&1) && (axial || Math.abs(width(p)-depth(p))>1e-5);
  const dy = x+y-a-b, dh = a-b+(swap ? x-y : y-x);
  return (h,Y,i,j) => {
    const hit = trace((swap ? -h : h)+dh,Y-dy,i,j,t);
    if (!hit) return null;
    hit.depth += dy;
    if (swap && hit.face>1) {
      hit.face = 5-hit.face;
      hit.key = (hit.face===2 ? brighter : darker)[hit.key] || hit.key;
      if (hit.light != null) hit.light = 1-hit.light;
    }
    return hit;
  };
}

function topView(fn,p,t) {
  const w = width(p), d = depth(p);
  if (t===1) return (a,b,x,y) => fn(b,d-a,x,y);
  if (t===2) return (a,b,x,y) => fn(w-a,d-b,x,y);
  return (a,b,x,y) => fn(w-b,a,x,y);
}

// Service elevations carry the same wall material and storey heights as
// the street side. The back door, iron vents and plumbing run in local
// coordinates, so the same fittings are visible from either rear angle.
const bayCount = (span,deco) => Math.max(1,Math.floor((span-1)/(deco ? 2.45 : 3.25)));
const walls = new Set(["brick","concrete","limestone","tile","wine","timber","earth","blueSteel","slate"]);
function serviceWall(p,face,span,seed,lit,detail) {
  const faces = p.faces, fn = faces[face], H = p.c1-p.c0;
  const rear = face==="side";
  // Keep the specialised skins of open trestles, stalls, signs and fences.
  if ((!faces.glazing && p.c0>1.2) || H<6 || span<4.25 || Math.min(width(p),depth(p))<3.6 || !faces.top ||
      !faces.side || !faces.end || !fn || !fn(.25,.55,0,0)) return null;
  const samples = [fn(.35,H*.47,0,0),fn(.78,H*.53,0,0),fn(span-1.26,1.75,0,0),fn(1.3,1.45,0,0)];
  const body = faces.facingStone?.[rear ? 2 : 1] || samples.find(k=>walls.has(rampOf(k)?.name));
  if (!body) return null;
  const wall = body, shade = shift(wall,-1), edge = shift(wall,1);
  const floors = Math.max(1,Math.round(H / (faces.uplit ? 5.7 : 7.8)));
  const bays = bayCount(span,faces.uplit);
  const pitch = H / floors, measure = (span-1) / bays;
  const delivery = rear && p.c0<1.2 && span>5;
  const entry = seed%bays;
  const pipe = rear ? span-.68 : .63;
  const phase = seed&7;
  return (u,k) => {
    const z = H-k, floor = Math.floor(z/pitch), v = frac(z/pitch);
    const i = Math.floor((u-.5)/measure), dx = u-.5-(i+.5)*measure, d = Math.abs(dx);
    const runoff = u-pipe;
    if (k<.38) return shade;
    if (k<.73) return edge;
    if (Math.abs(runoff)<.18 && z>.32) {
      if (frac((z+.2)/4.2)<.085) return "T";
      return runoff<-.09 ? ";" : runoff<.075 ? ":" : "_";
    }
    if (Math.min(u,span-u)<.33) return frac(z/1.54)<.1 ? shade : edge;
    if (delivery && floor===0 && i===entry && d<1.26 && z<5.85) {
      if (d>1.08 || z>5.46) return "T";
      if (z<.35) return "^";
      if (dx>.55 && dx<.8 && Math.abs(z-2.5)<.15) return "]";
      if (z>3.08 && z<4.91 && d<.85) return d<.07 || Math.abs(z-4)<.1 ? "L" : "H";
      return frac(u*2.5)<.15 ? "L" : "M";
    }
    if (z<.76 && p.c0<1.2) return "%";
    if (u>.8 && u<span-.8 && d<measure*.292) {
      // A stack of louvred washroom vents separated by stone lintels.
      if (bays>2 && i===(entry+1)%bays) {
        if (d<.66 && v>.45 && v<.77) return frac(z*1.58)<.37 ? ":" : "<";
        if (d<.86 && v>.41 && v<.45) return "^";
      } else {
        const pane = measure*.221;
        if (v>.2 && v<.245) return edge;
        if (v>.245 && v<.8 && d<pane) {
          if (d>pane-.13 || v>.758) return "+";
          if (d<.073 || Math.abs(v-.53)<.022) return shade;
          if (((i*13+floor*7+phase)&3)<lit) return "-";
          return rear && v>.62 ? "=" : "H";
        }
      }
    }
    if (faces.uplit && d>measure*.285 && k<2.4) return frac(u*2.7)<.38 ? "U" : shade;
    if (detail && frac(z/1.48)<.085) return shade;
    if (v<.057 && floor>0) return edge;
    return wall;
  };
}

// Give the alley some depth. A downpipe on brackets, a stone doorstep,
// and (where the yard is deep enough) a maintenance ladder with a landing.
// Author these on the two negative faces of the unturned footprint. They
// turn, disappear behind a wing, and cast a shadow like every other part.
const tin = flatSkin("/",";",":"), iron = flatSkin(";","_","<");
const sill = flatSkin("*","&","^"), copper = flatSkin("|","l","k");

function fittings(p,out,style) {
  if (!p.faces.glazing || !p.faces.side || !p.faces.end || !p.faces.top ||
      p.faces.trace || width(p)<5.4 || depth(p)<4 || p.c1-p.c0<7) return;
  const H = p.c1-p.c0;
  for (const rear of [true,false]) {
    const x = rear ? p.a0 : p.b0, y = rear ? p.b0 : p.a0;
    const span = rear ? width(p) : depth(p);
    if (y<.45 || span<5) continue;
    const add = (u,v,w,d,z,h,skin) => {
      out.push(rear ? box(x+u,x+u+w,y-v,y-v+d,z,z+h,skin)
                    : box(y-v,y-v+d,x+u,x+u+w,z,z+h,skin));
    };
    const count = bayCount(span,p.faces.uplit);
    // The monumental fins on the street side return as shallower fluted
    // strips around a tower's rear service cores.
    if (p.faces.uplit && H>10) {
      const ribs = style.seed%2 ? sill : flatSkin("V","U","T");
      for (let i=0; i<=count; i++) {
        const at = .5+(span-1)*i/count;
        const rise = Math.min(i,count-i)*.37;
        add(at-.17,.26,.34,.26,p.c0+.45,H-.78,ribs);
        add(at-.075,.39,.15,.17,p.c0+.75,H-1.3,tin);
        add(at-.19,.43,.38,.43,p.c1-1.4,.98+rise,ribs);
      }
    }
    const pipe = rear ? span-.68 : .63;
    const drain = style.seed%3 ? tin : copper;
    add(pipe-.115,.35,.23,.25,p.c0+.2,H-.5,drain);
    add(pipe-.18,.41,.36,.34,p.c1-1.35,.48,iron);
    if (!rear || p.c0>=1.2) continue;
    const door = .5+(style.seed%count+.5)*(span-1)/count;
    const projection = Math.min(1.1,y-.04);
    if (door>1.55 && door<span-1.55) {
      add(door-1.46,projection,2.92,projection,p.c0,.35,sill);
      const overhang = style.seed%4 ? projection : .32;
      add(door-1.52,overhang,3.04,overhang,5.88+p.c0,.38,style.seed%4 ? drain : sill);
      add(door-.35,.41,.7,.38,5.49+p.c0,.35,flatSkin("]","-","-"));
    }
    if (span<8 || H<14 || y<1.12) continue;
    // Clamps, treads and handrail are one cut-out so a long flight costs
    // one extra prism regardless of the number of floors.
    const u = (style.seed%count+1)%count;
    const left = .5+(u+.5)*(span-1)/count - .8;
    const height = H-3.6;
    const steel = (a,k) => a<.15 || a>1.45 ? ":" : frac(k/1.21)<.15 ? ";" : null;
    add(left,.62,1.6,.16,p.c0+2.6,height,{side:steel});
    add(left-.44,1.05,2.48,1.05,p.c1-1.59,.35,iron);
    for (const offset of [left,left+1.41]) add(offset,.68,.15,.18,p.c1-2,3.4,tin);
    add(left-.44,1.05,2.48,.07,p.c1-1.24,1.75,{
      side:(a,k)=>k<.23 || frac(a/.58)<.16 ? "<" : null
    });
  }
}

function turnBox(p,n,t,style,m) {
  const q = bounds(p,n,t,m), f = p.faces;
  const faces = q.faces = {...f};
  if (f.trace) {
    faces.trace = traceView(p,q,t);
    return q;
  }
  if (f.top) faces.top = topView(f.top,p,t);
  for (let i=0; i<2; i++) {
    const to = i===0 ? "side" : "end";
    const [from,reverse,back] = normals[t][i];
    const span = i===0 ? width(q) : depth(q);
    let fn = f[from];
    if (fn && back) {
      const explicit = from==="side" ? f.back : f.left;
      const wall = explicit || (style && serviceWall(p,from,span,style.seed,style.lit,style.detail));
      if (wall) fn = wall;
      else if (f.top && (from==="side" ? depth(p) : width(p))<1.3 && span>2 && p.c1-p.c0>1.9 && (p.blade || p.marquee || style?.signs)) {
        // The unlettered rear of an enamel sign, with its two iron straps.
        fn = (u,k) => u<.18 || u>span-.18 || k<.21 || k>p.c1-p.c0-.21 ? "T" :
          Math.abs(u-span*.22)<.13 || Math.abs(u-span*.78)<.13 ? ":" : "M";
      }
    }
    if (!fn) {
      delete faces[to];
      continue;
    }
    const light = from===to ? null : i===0 ? brighter : darker;
    faces[to] = (u,k,x,y) => {
      const key = fn(reverse ? span-u : u,k,x,y);
      return light?.[key] || key;
    };
  }
  return q;
}

export function turnRecipe(plan,t,scale=1,painted=false) {
  if (!t) return plan;
  const [cx,cy] = hubPoint(plan.hub);
  const n=2*cx, m=2*cy, swap=(t&1) && cx!==cy;
  const hub=swap ? [cy,cx] : plan.hub;
  const footprint=swap ? [plan.footprint[1],plan.footprint[0]] : plan.footprint;
  const point = ([a,b,c]) => t===1 ? [m-b,a,c] : t===2 ? [n-a,m-b,c] : [b,n-a,c];
  const [name,occupancy] = plan.name.split("-people-");
  let seed = 23;
  for (const ch of name) seed = (Math.imul(seed,31)+ch.charCodeAt(0))>>>0;
  const styled = /^(?:[RCI][123]|civic-(?:fire|police|library|gallery|university|hospital|doctor|centre)|governor|mansion|shop-|fire-station|police-station)/.test(name);
  const lit = occupancy ? Number(occupancy.split(":")[0]) : name.startsWith("civic-") ? 1 : 0;
  const style = styled ? { seed, lit,
    detail:scale>1, signs:/^(?:C[123]|shop-)/.test(name) } : null;
  const boxes = plan.boxes.map(p=>turnBox(p,n,t,style,m));
  if (painted && style) {
    const alley = [];
    for (const part of plan.boxes) fittings(part,alley,style);
    for (const part of alley) boxes.push(turnBox(part,n,t,null,m));
  }
  const extent = plan.extent.map(p=>bounds(p,n,t,m));
  const stamps = plan.stamps.map(([s,a,b,c=0])=>[s,...point([a,b,c])]);
  // The old crop may omit the far edge of a tree after the trunk moves.
  // Keep an upright billboard around its new centre, including its full
  // horizontal spread at every detail level.
  for (const [s,a,b,c] of stamps) {
    const r = Math.max(s.anchor[0],s.w-s.anchor[0])/4+.5;
    extent.push(box(a-r,a+r,b-r,b+r,c,c+s.anchor[1]+1,{}));
  }
  const [u,v]=hubPoint(hub);
  extent.push(box(u,u,v,v,0,0,{}));
  const sockets = plan.sockets && {...plan.sockets, wall:point(plan.sockets.wall), roof:point(plan.sockets.roof)};
  return {...plan, boxes,extent,stamps,sockets,hub,footprint};
}

/** A cached, independently renderable quarter view. The source stays in
 * world orientation, including its name, character seed and wear state.
 * Non-solid sprites are upright billboards and pass through untouched. */
export function buildingView(sprite,turns=0) {
  let t = turns & 3;
  if (!t || !sprite) return sprite;
  if (sprite.tags?.includes("water-garden")) return turnGarden(sprite,t);
  const previous = owners.get(sprite);
  if (previous) {
    t = (t+previous.t)&3;
    sprite = previous.sprite;
    if (!t) return sprite;
  }
  const source = RECIPES.get(sprite);
  if (!source?.boxes) return sprite;
  let views = cache.get(sprite);
  if (!views) cache.set(sprite,views=[]);
  if (views[t]) return views[t];
  const plan = turnRecipe(source,t);
  const {rows,grid,anchor} = renderRecipe(plan);
  const view = defineSprite({name:sprite.name+"@view"+t, anchor, rows:plan.stamps.length ? grid.map(row=>row.join("")) : rows,
    footprint:plan.footprint || sprite.footprint, tags:sprite.tags});
  RECIPES.set(view,{...plan, original:source, turns:t});
  owners.set(view,{sprite,t});
  return views[t] = view;
}
