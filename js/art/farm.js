// River farms. One 32 × 32 plan per existing layout, sampled in world
// coordinates so crop heads, window bars and fence posts keep their places.
import { box, flatSkin, render, RECIPES } from "./solid.js";
import { defineSprite } from "./format.js";
import { turned } from "./foundry-detail.js";
import { buildingView } from "./building-view.js";
import { hash01 } from "../sim/rng.js";

const noise = (x, y, s) => (1 + hash01(x, y, s)) % 1;
const frac = x => x - Math.floor(x);
const tone = (keys, t) => keys[Math.round(Math.max(0, Math.min(1, t)) * (keys.length - 1))];
const oak = flatSkin("O","N","M"), iron = flatSkin("/",";","_");
const trim = flatSkin("v","V","U"), pine = flatSkin("N","M","L");
const earth = flatSkin("s","r","q");

// Vertical cutouts for objects thinner than a board. Their depth is
// the plane through (a,b), so the nearest stem can hide part of a wheel.
function upright(out, a, b, z, r, height, draw) {
  out.push(box(a-r,a+r,b-r,b+r,z,z+height,{ trace(h,Y) {
    const u = (h-a+b)/2, c = a+b-Y;
    if (Math.abs(u)>r || c<z || c>z+height) return null;
    const key = draw(u,c-z);
    return key ? {key, depth:Y+3*c, face:2, light:.46} : null;
  }}));
}

function round(out, a, b, z, r, height, skin, dome=false) {
  const part = box(a-r,a+r,b-r,b+r,z,z+height,{});
  part.faces.trace = turned(part,skin,1,1,dome);
  out.push(part);
}

// A narrow cart lane with two sunken wheel tracks, trampled apron and
// tufts of grass along the hedges. No survey inks anywhere in the yard.
function yard(out, gate, door, style) {
  out.push(box(0,32,0,32,0,.26,{...earth, top(a,b) {
    const grain = noise(a*6,b*6,17), patch = noise(a*1.45,b*1.45,style);
    const x = Math.abs(a-gate+.44*Math.sin(.35*b));
    const reach = Math.max(0,6-(b-door)) * .24;
    if (b>door-1 && x<2.06+reach+patch*.63) {
      if (Math.abs(x-1.16)<.23+.12*grain) return patch>.24 ? "s" : "r";
      if (x<.67 && b>door+5 && patch<.32) return "n";
      return tone("sttu",grain*.65+patch*.35);
    }
    if (b<door+1 && a>gate-6 && a<gate+6) return tone("rsst",patch);
    const f = .12*Math.sin(b*2+a*.5)+.13*Math.cos(a*1.5-b*.7);
    return tone("mnnop",patch*.38+grain*.41+f+.16);
  }}));

  function fence(from, to, y, alongB=false) {
    const count = Math.ceil((to-from)/4.25);
    const piece = (x,x1,z,z1,t,skin) => out.push(alongB ?
      box(y-t,y+t,x,x1,z,z1,skin) : box(x,x1,y-t,y+t,z,z1,skin));
    for (let i=0;i<=count;i++) {
      const x = from+(to-from)*i/count;
      piece(x-.19,x+.19,.2,3.35+.38*noise(i,y,51),.19,oak);
    }
    for (const z of [1.18,2.47]) piece(from,to,z,z+.43,.11,oak);
  }
  fence(.68,gate-2.55,31.28);
  fence(gate+2.55,31.28,31.28);
  fence(1.1,31,.68,true);
  fence(1.1,31,31.28,true);
  fence(.7,31.3,.68);
}

// Two shrinking prisms form a broken-pitch hayloft roof. The gable
// end and both slopes meet on the same ray, including the white rake.
function roof(out, mid, b, depth, eave, half, gambrel, wood, tile) {
  const rise = gambrel ? 9.5 : 6.6;
  function pitch(r, inset, z, height) {
    const slope = (r-inset)/height;
    out.push(box(mid-r,mid+r,b,b+depth,eave+z,eave+z+height,{ axial:true, trace(h,Y,px,py,turns=0) {
      const x0 = (Y+h+eave+z)*.5-mid, y0 = (Y-h+eave+z)*.5-b;
      const front = 2*(depth-y0), near = (r-x0)/(.5+slope);
      const far = slope>.5 ? (r+x0)/(slope-.5) : Infinity;
      const v = Math.min(height,near,far,front);
      const x = (x0+v*.5)*(turns>=2?-1:1), y = y0+v*.5, g = z+v;
      if (v<0 || y<0 || Math.abs(x)>r-slope*v+.00001) return null;
      const hit = {depth:Y+3*(eave+g), face:1, light:v===far?.68:(turns&1)?.73:.32};
      if (v===front) {
        const ax = Math.abs(x);
        hit.face = 2; hit.light = .45;
        if (r-slope*v-ax<.39 || g<.46) hit.key = "V";
        else if (ax<1.31 && g<rise*.57) {
          hit.key = ax>1.05 || g>rise*.57-.55 ? "V" : g%1<.23 ? "M" : "<";
        } else hit.key = tone(wood,.36+.38*noise(Math.floor(x*1.4),0,19));
      } else {
        const edge = Math.min(y,depth-y);
        const run = turns===1 || turns===2 ? depth-y : y;
        const seam = frac(run/1.24);
        const rust = noise(Math.floor(run*3),Math.floor(g*1.3),7);
        if (edge<.24 || g<.28) hit.key = "_";
        else if (tile) {
          const joint = frac(run/1.04+Math.floor(g)*.5);
          hit.key = frac(g)<.12 || joint<.08 ? "B" : tone("CDE",.28+.44*rust);
        } else {
          hit.key = seam<.075 ? "_" : seam<.16 ? "/" : tone(":;;?",.24+rust*.47);
          if (gambrel && Math.abs(g-5.9)<.19) hit.key = "/";
        }
        hit.light += .14*(rust-.5);
      }
      return hit;
    }}));
  }
  if (gambrel) {
    pitch(half,half-1.44,0,5.9);
    pitch(half-1.44,0,5.9,3.6);
  } else pitch(half,0,0,rise);
  out.push(box(mid-.25,mid+.25,b,b+depth,eave+rise-.44,eave+rise+.18,iron));
  return eave+rise;
}

function barn(out, mid, back, width, depth, height, style) {
  const a = mid-width/2, end = mid+width/2, front = back+depth;
  const wood = [")~#","MNO","UVV"][style];
  const boards = (u,k) => frac(u*1.28)<.1 ? ["!","L","T"][style]
    : tone(wood,.17+.46*noise(Math.floor(u*1.28),style,14)+.14*noise(u*8,k*2,89));
  out.push(box(a,end,back,front,.3,height,{
    top:()=>"M",
    side:(u,k)=>boards(u,k),
    end(u,k) {
      const f = frac((u-.6)/3.6);
      if (u>.6 && u<depth-.5 && f>.2 && f<.67 && k>2.35 && k<5.77) {
        if (f<.25 || f>.62 || k<2.69 || k>5.44) return "*";
        if (Math.abs(f-.43)<.029 || Math.abs(k-4.07)<.15) return "M";
        return u>4.2 && u<7.8 ? "-" : "=";
      }
      return boards(u,k);
    },
    detail(face,u,k,x,y,key) {
      if (face==="top" || key==="-" || key==="=") return key;
      return frac(u*1.28)<.043 && k>1 ? "L" : key;
    }
  }));
  out.push(box(a-.12,end+.12,back-.1,front+.12,.26,1.47,flatSkin("&","^","%")));
  for (const x of [a,end]) for (const y of [back,front])
    out.push(box(x-.21,x+.21,y-.21,y+.21,1.4,height,trim));
  // Sliding double doors with braced planks, an iron hanger and handles.
  const top = height-1.02, wide = width*.29;
  out.push(box(mid-wide,mid+wide,front,front+.23,.31,top,{
    ...pine, side(u,k) {
      if (style===2) {
        if (u<1 || u>2*wide-1) return k%.95<.1 ? "L" : "N";
        return k>6.4 && u>3 ? (k%1<.3 ? "M" : "O") : "<";
      }
      const x = Math.abs(u-wide)/wide, y = k/(top-.31);
      if (x>.9 || x<.053 || y<.055 || y>.94) return "V";
      if (x<.2 && Math.abs(y-.55)<.057) return "<";
      if (Math.min(Math.abs(x-y),Math.abs(1-x-y))<.069) return "V";
      return frac(u*1.65)<.16 ? "L" : style===0 ? ")" : "M";
    }
  }),box(mid-wide-.43,mid+wide+.43,front,front+.41,top,top+.46,iron));
  const ridge = roof(out,mid,back-.55,depth+1.1,height,width/2+.52,style===0,wood,style===2);
  out.push(box(end-.08,end+.47,back-.48,front+.48,height-.57,height,trim));
  if (style===0) {
    const y = back+depth*.42;
    const slats = (u,k) => u<.26 || u>1.94 ? "V" : k%.86<.45 ? ":" : "_";
    out.push(box(mid-1.1,mid+1.1,y-1.1,y+1.1,ridge-1,ridge+3.27,{...trim,side:slats,end:slats}));
    const cap = box(mid-1.83,mid+1.83,y-1.83,y+1.83,ridge+3.27,ridge+6.2,{});
    cap.faces.trace = turned(cap,(_,l)=>tone("_:;/",l),1,.08);
    out.push(cap,box(mid-.08,mid+.08,y-.08,y+.08,ridge+5.92,ridge+8.27,iron));
  } else if (style===2) {
    // A weathered green lean-to over the open packing bay.
    for (const u of [mid-3.65,mid+3.65])
      out.push(box(u-.18,u+.18,front+2.64,front+3,.3,8,oak));
    out.push(box(mid-4,mid+4,front+2.8,front+3.1,7.5,8.1,pine));
    out.push(box(mid-4,mid+4,front,front+3.1,8,9.55,{axial:true,trace(h,Y,px,py,turns=0) {
      const back = turns===1 || turns===2;
      const v = back ? (Y-h+8-2*front)/1.5 : (Y-h+9.55-2*front)/2.5, u = h+front+v-mid;
      if (v<0 || v>3.1 || Math.abs(u)>4) return null;
      const seam = frac(turns>=2 ? -u : u);
      return {depth:Y+3*(back ? 8+.5*v : 9.55-.5*v), key:seam<.1 ? "j" : seam<.19 ? "|" : "l", face:1};
    }}));
  }
}

// A timber silo with hoop iron and a standing-seam metal cap.
function silo(out,a,b) {
  const height = 21.35, r = 2.5;
  round(out,a,b,.3,r,height-.3,(_,light,angle,c) => {
    if (c<1.4 || c>height-.68 || frac(c/2.8)<.098) return tone("_:;&",light);
    const joint = frac(angle*6.37);
    if (joint<.11) return "T";
    return tone("TMOUV",.1+.62*light+.14*noise(angle*6.37,0,28));
  });
  round(out,a,b,height,2.64,4,(_,l,angle,c,k,r) =>
    r>.97 || frac(angle*2.87)<.12 ? "_" : tone(":;/&",l*.82),true);
  round(out,a,b,height+3.7,.46,.68,()=>";");
  for (const x of [a-.48,a+.48])
    out.push(box(x-.08,x+.08,b+r,b+r+.16,1,height+.65,iron));
  for (let z=1.5;z<height;z+=1.55)
    out.push(box(a-.5,a+.5,b+r+.07,b+r+.27,z,z+.2,iron));
}

const PUMP_A = 18.96, PUMP_B = 5.37;
function wheel(out, phase) {
  upright(out,PUMP_A,PUMP_B,14.5,2.58,20,(u,v) => {
    const x = 4.64*u, y = v-10-u;
    const r = Math.hypot(x,y);
    if (r<1.55) return r<.67 ? "V" : "C";
    if (Math.abs(r-8.38)<.21 || Math.abs(r-4.85)<.23) return "%";
    const sector = Math.atan2(y,x)*7/Math.PI + phase;
    const fan = frac(sector+.04*r);
    if (r<9.42 && r>4.55 && fan<.74) {
      if (r>8.63) return "D";
      return fan<.17 ? "(" : fan<.67 ? "*" : "&";
    }
    if (r<4.94 && Math.abs(Math.sin(sector*Math.PI/2))*r<.29) return "^";
  });
  out.at(-1).faces.rotor = true;
}

function pump(out) {
  const a=PUMP_A, b=PUMP_B;
  // Cross-braced legs taper to the gearbox. The fan is a ring of
  // overlapping vanes, with clear air between the hub and blades.
  upright(out,a,b,.3,2.1,24,(u,z) => {
    const t = 1.88-z*.064;
    const brace = Math.abs(2*frac(z/5.64)-1);
    if (Math.abs(Math.abs(u)-t)<.09) return u<0 ? "&" : "%";
    if (Math.abs(u)<t && (z%5.64<.36 || Math.abs(Math.abs(u)-brace*t)<.088)) return ";";
    if (Math.abs(u)<.047) return "M";
  });
  upright(out,a,b,21.5,3.88,12,(u,v) => {
    const y = v-3-u;
    if (u>2.5 && Math.abs(y)<(u-2)*2.51) return u>3.42 ? "D" : "&";
    if (u>0 && Math.abs(y)<.36) return "%";
  });
  wheel(out,0);
  round(out,a,b+5,.3,2.07,3.16,(cap,l,angle,c,k,r) =>
    cap ? r>.87 ? "&" : Math.sin(angle*4+8*r)>.82 ? "k" : "H" :
    k<.43 || k>2.74 ? "_" : tone(":;/",l));
}

// The catalog and build preview keep a complete stationary windpump.
// For the street, bake the yard once and rotate only the small open fan.
// Fourteen vanes and seven spokes repeat every two blade pitches.
const fans = new Map();
let garden;
function part(sprite, boxes, name, extent) {
  const { hub, footprint } = RECIPES.get(sprite);
  const { rows, anchor } = render([...boxes,...extent], { hub });
  const layer = defineSprite({name, rows, anchor, footprint, tags:["civic","farm"]});
  RECIPES.set(layer, {name, boxes, extent, hub, footprint, stamps:[]});
  return layer;
}

export function windpump(sprite, time) {
  const t = RECIPES.get(sprite)?.turns;
  if (t) {
    const parts = windpump(buildingView(sprite,-t),time);
    return {garden:buildingView(parts.garden,t),fan:buildingView(parts.fan,t)};
  }
  if (!garden) {
    const { boxes, extent } = RECIPES.get(sprite);
    garden = part(sprite,boxes.filter(b=>!b.faces.rotor),sprite.name,extent);
  }
  const frame = Math.floor(time*16)%24;
  if (!fans.has(frame)) {
    const boxes=[];
    wheel(boxes,frame/12);
    // Pin the same 2×2 anchor without rasterising the rest of the farm.
    fans.set(frame,part(sprite,boxes,"pump-wheel",[box(16,16,16,16,0,0,{})]));
  }
  return {garden, fan:fans.get(frame)};
}

function bales(out,a,b) {
  for (const [y,z] of [[0,0],[1.83,0],[.87,2.31]]) {
    const band = u => Math.abs(Math.abs(u-1.75)-1)<.124;
    out.push(box(a,a+3.5,b+y,b+y+1.8,.35+z,2.66+z,{
      top:(u,v)=>band(u) ? "M" : noise(u*2,v*9,1)>.35 ? "]" : "V",
      side:(u,k)=>band(u) ? "L" : noise(u*3,k*4,2)>.53 ? "[" : "]",
      end:(u,k)=>noise(u*4,k*4,3)>.34 ? "}" : "["
    }));
  }
}

// A ridge is open earth with a soft, uneven shoulder. Each plant has
// its own height and contour instead of a continuous strip of colour.
function field(out, x, y, width, length, kind, rows) {
  const pitch = width/rows;
  out.push(box(x,x+width,y,y+length,.27,.58,{...earth,top(u,v) {
    const across = Math.abs(frac(u/pitch)-.5);
    const soil = noise(u*5,v*5,41)*.4 + noise(u*1.4,v,6)*.23;
    return tone("qrsst",soil+.35*across+.12*Math.sin(7*u));
  }}));
  const step = {grain:.67, maize:.92, cabbage:1.69, squash:2.18}[kind];
  for (let i=0;i<rows;i++) for (let j=0;j<(length-step)/step;j++) {
    const f = noise(i,j,103), g = noise(j,i,17);
    const a = x+pitch*(i+.5)+.46*(g-.5), b = y+step*(j+.63+.32*f);
    if (kind==="cabbage" || kind==="squash") {
      const pumpkin = kind==="squash";
      round(out,a,b,.56,.89,.87,(_,l,angle,c,k,r)=>{
        const leaf = frac(angle*1.43+f);
        return r>leaf*.27+.77 ? null : tone("abcde",l*.65+.28*leaf);
      },true);
      round(out,a,b,1,.45+f*.34,1.02+f*.65,(_,l,angle,c,k,r)=>{
        if (r<.15) return "g";
        const fold = frac(angle*1.6+g);
        return tone(pumpkin ? "CDEx]" : "bcdip",l*.69+.2*fold-(fold<.12?.18:0));
      },true);
      continue;
    }
    const corn = kind==="maize";
    const H = (corn?5.8:3.28)*(.74+.41*f);
    upright(out,a,b,.54,.76,H,(u,z) => {
      const t = z/H, bend = u+(g-.5)*t*.52;
      if (corn) {
        if (t>.91 && Math.abs(bend)<.09) return "]";
        if (Math.abs(bend)<.07) return t>.56 ? "i" : "c";
        const blade = frac(t*3.3-Math.abs(bend)*.83+(bend<0?.25:0));
        if (blade<.48 && Math.abs(bend)<.76*(1-t*t))
          return blade<.09 ? "p" : tone("bcdip",t*.55+f*.35+(u<0?.12:-.15));
      } else {
        const stalk = frac(bend*4+t*(f-.5));
        const head = .63+.36*noise(Math.floor(4*bend+4),j,i);
        if (Math.abs(bend)>.56-.12*t || t>head || stalk>.76) return null;
        if (t>head-.22) return f>.68 ? "V" : "]";
        return tone("}[]u",.48*t+.23*g+(stalk<.22?.29:0));
      }
    });
  }
}

// A staggered double row of apple trees. Layer smaller crowns in front
// of the scaffold branches to break the outline and catch the sun.
function orchard(out) {
  for (let i=0;i<2;i++) for (let j=0;j<4;j++) {
    const x = 4.1+6*i+noise(i,j,71)*.56, y=3.9+6.72*j+1.37*i;
    const h = 6.15+noise(i,j,4)*2.55;
    out.push(box(x-.26,x+.26,y-.26,y+.26,.2,h-.74,pine));
    upright(out,x,y,1,2.3,h,(u,v)=>{
      if (Math.abs(Math.abs(u)-.53*(v-2))<.14 && v>2) return u<0 ? "N" : "L";
    });
    for (const [dx,dy,dz] of [[-1.2,0,0],[0,-1.04,.58],[1.09,.46,.22],[0,1.27,-.46],[-.23,0,2.15]]) {
      const seed = i+2*j+Math.round(dx*13+dy*23);
      const a=x+dx, b=y+dy, z=h+dz-1.86+noise(seed,3,47)*1.43;
      const radius=1.41+.56*noise(seed,6,34);
      round(out,a,b,z,radius,4.54,(_,l,angle,c,k,r)=>{
        const mottling = noise(Math.floor(angle*13),Math.floor(c*3),seed);
        if (r>.84+.16*mottling) return null;
        return tone("abcde",l*.53+.64*mottling-.21);
      },true);
      const angle = noise(seed,7,35)*2.54-.48;
      const r = .64+noise(seed,4,38)*.32;
      const elevation = z+4.54*Math.sqrt(1-r*r)-.12;
      round(out,a+radius*r*Math.cos(angle),b+radius*r*Math.sin(angle),elevation,.29,.73,
        (_,l)=>l>.64 ? "E" : "~",true);
    }
  }
}

function crates(out,a,b) {
  for (const [x,y,z] of [[0,0,0],[2.48,0,0],[.47,2.1,0],[1.1,.14,2.28]]) {
    const slat = (u,k) => k%.77<.18 ? "L" : u<.21 || u>2.07 ? "U" : "O";
    out.push(box(a+x,a+x+2.36,b+y,b+y+1.9,.32+z,2.58+z,{...pine,side:slat,end:slat}));
    for (let i=0;i<3;i++) for (let j=0;j<2;j++)
      round(out,a+x+.42+i*.76,b+y+.5+j*.82,2.58+z,.35,.76,(_,l)=>l>.4 ? "E" : "C",true);
  }
}

function scarecrow(out) {
  upright(out,26.7,14,.5,1.85,12.7,(x,h)=>{
    const u=Math.abs(x+.032*(h-4.7));
    if (h<4.7) return u<.1 ? "M" : null;
    if (h<8.36) {
      if (u<.67-.17*frac(x*6)) return u<.09 || h<5.1 ? "T" : x<0 ? "l" : "k";
      if (h>6.62+.85*u && h<8.2+.16*u) return u>1.4 ? "]" : x<0 ? "l" : "k";
      if (Math.abs(h-7.95)<.2) return "M";
      return null;
    }
    if (h<8.95) return u<.53 ? "D" : null;
    if (h<10.47) return u<.43 ? (h>9.62 && h<10 && u>.14 && u<.27 ? "q" : "V") : null;
    if (h<11.06) return u<.9 ? "[" : null;
    if (h<12.55 && u<.54-.12*(h-11)) return h<11.57 ? "M" : "]";
  });
}

export function farmBoxes(layout) {
  const out=[];
  if (layout===0) {
    yard(out,18.8,15.5,layout);
    barn(out,18.8,2.6,10.1,12.9,12,layout);
    silo(out,27.84,6.05);
    field(out,1.33,1.52,10.81,28.42,"grain",5);
    field(out,22.1,16,8.38,13.86,"grain",4);
    bales(out,25.48,10.75);
    bales(out,12.69,18.4);
  } else if (layout===1) {
    yard(out,8.3,14,layout);
    barn(out,8.3,3.3,10.62,10.7,9.6,layout);
    pump(out);
    field(out,22.55,1.45,7.9,28.6,"maize",3);
    scarecrow(out);
    field(out,11.24,15.84,10.42,14.12,"cabbage",5);
    field(out,1.36,16.6,4.32,13.53,"squash",2);
  } else {
    yard(out,19.45,13.3,layout);
    barn(out,19.45,3.48,10.06,9.82,10.38,layout);
    orchard(out);
    field(out,22.56,14.9,7.82,15.08,"squash",3);
    crates(out,12.67,16);
    bales(out,26.3,7.26);
    out.push(box(16,17,5.18,6.44,10,18.26,flatSkin("T","@","!")),
      box(15.84,17.16,5,6.58,18.26,19,flatSkin("^","T","%")));
  }
  return out;
}
