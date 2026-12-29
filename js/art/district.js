// Architecture for the built city. All dimensions use the same 16-unit plot
// and sight lines as the simulation's buildings. Each plan has three street
// elevations. They share the business, footprint, orientation and capacity.
import { box, flatSkin } from "./solid.js";
import { setBack } from "./yards.js";
import { keysOf } from "./palette.js";
import { decksOf, dress } from "./roof-furniture.js";

const stone = keysOf("limestone"), petrol = keysOf("verdigris"), zinc = keysOf("blueSteel");
const wine = keysOf("wine"), clay = keysOf("tile"), brick = keysOf("brick");
const cement = keysOf("concrete"), brass = keysOf("rust");
const iron = flatSkin(";", ":", "_"), gilt = flatSkin("V", "]", "}");
const pale = flatSkin("v", "V", "U"), copper = flatSkin("|", "l", "k");
const ledge = flatSkin("/", ";", ":"), shadow = flatSkin(":", "_", "<");
const face = (r) => flatSkin(r[3], r[2], r[1]);
const width = b => b.a1 - b.a0, depth = b => b.b1 - b.b0;
const height = b => b.c1 - b.c0;
const pick = (list, n) => list[n % list.length];
const mod = (v, d) => v - Math.floor(v / d) * d;
const WALLS = [
  null,
  [brick, stone, wine, brick, stone, clay, brick, stone, brick],
  [cement, stone, zinc, stone, cement, petrol, cement],
  [brick, brass, brick, cement, brass, clay, stone],
];
const ROOFS = [
  null,
  [clay, zinc, wine, clay, brick, petrol, wine, clay, zinc, brick],
  [zinc, petrol, cement, zinc, petrol, zinc, cement],
  [brass, zinc, brass, clay, zinc, brass, zinc],
];

// Alternate courses, edge stones, lintels and spandrels. Leave the actual
// glazing function in place so occupants still control the window lights.
function masonry(b, material, zone, style) {
  const h = height(b);
  const wall = (fn, span, front) => (u, k, x, y) => {
    const key = fn(u, k, x, y);
    if (!key || key === "+" || key === "=" || key === "H" || key === "-") return key;
    const g = h - k, floor = mod(g, 8), end = Math.min(u, span - u);
    const lit = front ? 2 : 1;
    if (g < 0.85 || k < 0.8) return front ? material[1] : material[0];
    if (zone === 2 && (end < 0.7 || mod(u, 4) < 0.44)) return front ? stone[2] : stone[1];
    if (end < 0.55) return Math.floor(g / 1.5) % 2 ? material[lit + 1] : material[lit];
    if (floor > 6.7 && floor < 7.4) return front ? material[1] : material[0];
    if (floor > 2.35 && floor < 2.95) return front ? material[3] : material[2];
    if (zone === 3 && mod(u, 5) < 0.5) return front ? "}" : "{";
    if (zone === 1 && style % 3 === 2 && floor > 2.8 && floor < 6.2 && mod(u,4) > 3.4) return front ? "k" : "j";
    const course = Math.floor(g);
    if (mod(g, 1) < 0.12 && material !== cement) return material[lit - 1];
    const ix = Math.floor((u + (course & 1)) / 2);
    return material[lit - (((ix * 7 + course * 13 + style) & 15) === 0 ? 1 : 0)];
  };
  return { ...b, faces: { ...b.faces,
    side: wall(b.faces.side, width(b), true), end: wall(b.faces.end, depth(b), false),
    detail: (name, u, v, x, y, ink) => {
      if (name === "top" || ink === "+" || !material.includes(ink)) return ink;
      const g = h - v;
      if (material === cement || material === stone) {
        if (mod(g, 2) < 0.14 || mod(u + (Math.floor(g/2) % 2) * 2.5, 5) < 0.12) return material[name === "side" ? 1 : 0];
      } else if (mod(u + (Math.floor(g) % 2), 2) < 0.13) return material[name === "side" ? 1 : 0];
      return ink;
    },
  }};
}

function roofSkin(r, factory = false) {
  return {
    top(a,b) {
      if (factory) return mod(a, 2.25) < 0.36 ? r[3] : mod(a, 2.25) < 0.68 ? r[1] : r[2];
      const course = Math.floor(b / 1.5);
      if (mod(b, 1.5) < 0.24) return r[1];
      return mod(a + course * 0.75, 1.5) < 0.23 ? r[3] : r[2];
    },
    side: () => r[1], end: () => r[0],
    detail(name, a, b, x, y, ink) {
      if (name !== "top") return ink;
      if (factory) return mod(b, 6) < 0.15 ? r[1] : ink;
      const offset = Math.floor(b / 0.75) * 0.8;
      if (mod(b, 0.75) < 0.12 || mod(a + offset, 1.6) < 0.12) return r[1];
      return ink;
    }
  };
}

// Gables, a low prairie hip or a clipped mansard, orientated along the
// deeper wall. The dormer's panes use the regular lighting pass.
function cottageRoof(out, wall, roof, skin, style) {
  const a = wall.a0 - 0.45, b = wall.b0 - 0.45, w = width(wall) + 0.9, d = depth(wall) + 0.9;
  const h = wall.c1, shape = style % 4;
  const gable = shape === 0 || shape === 3;
  const rise = [7, 4.5, 6, 8][shape], steps = Math.ceil(rise / 0.75);
  out.push(box(a, a+w, b, b+d, h, h+0.75, iron));
  for (let j=0; j<steps; ++j) {
    const f = j / steps, z = h + 0.75 + rise * f;
    const taper = shape === 2 ? f * 0.53 : f;
    const dx = gable && shape === 3 ? 0 : (w-1) * taper / 2;
    const dy = gable && shape === 0 ? 0 : (d-1) * taper / 2;
    out.push(box(a+dx, a+w-dx, b+dy, b+d-dy, z, z+rise/steps, skin));
  }
  if (shape === 0) out.push(box(a+w/2-0.5,a+w/2+0.5,b,b+d,h+rise+0.7,h+rise+1.35,face(roof)));
  if (shape === 0 || shape === 2) {
    const x = a + w*0.50, y = b + d - 0.65;
    const dormer = { ...pale, glazing:true, side(u,k) {
      if (u < 0.5 || u > 3.5 || k < 0.5 || k > 3) return "U";
      return Math.abs(u-2)<0.2 ? "T" : "=";
    }};
    out.push(box(x-2,x+2,y-3,y,h+0.7,h+4.35,dormer), box(x-2.25,x+2.25,y-3.1,y+0.25,h+4.35,h+5.1,face(roof)));
  }
  const x = a+w*0.21, y = b+d*0.24;
  const cap = h + rise + 2;
  out.push(box(x,x+1.8,y,y+1.9,h,cap,face(brick)),box(x-0.2,x+2,y-0.2,y+2.1,cap,cap+0.7,pale),
    box(x+0.25,x+1.55,y+0.25,y+1.65,cap+0.7,cap+1,shadow));
}

// Sloped cloth with alternating stitched panels and a scalloped valance.
function marquee(out, w, n, color, stripe) {
  const x = w.a0 + 0.4, x1 = w.a1 - 0.4, y = w.b1;
  const reach = Math.min(n-y-0.05, 2.3), h = Math.min(7.2, w.c1 - 0.7);
  if (reach < 0.48 || h < 5.3 || x1-x < 4) return;
  const count = Math.max(3, Math.floor((x1-x)/3)*2 + 1);
  const panel = u => u * count / (x1-x);
  const top = u => (stripe && (Math.floor(panel(u)) & 1)) ? "v" : color[2];
  const cloth = {
    top,
    side(u,k) {
      if (k > 0.55 + 0.48 * Math.sin(Math.PI * mod(panel(u), 1))) return null;
      return top(u) === "v" ? "V" : color[1];
    },
    end: () => color[0],
    detail(f,u,v,px,py,key) { return f === "top" && mod(panel(u),1)<0.09 ? color[1] : key; }
  };
  for(let i=0; i<4; i++) {
    const near = y + reach*i/4, high = h - i*0.27;
    out.push({...box(x,x1,near,near+reach/4,high-(i===3 ? 1.05 : 0.34),high,cloth), marquee:true});
  }
}

// A spire with a ribbed copper lantern and stepped limestone shoulders.
function beacon(out, x, y, z, tall) {
  let sectionId=0;
  const section = (r, base, h, skin) => out.push({...box(x-r,x+r,y-r,y+r,z+base,z+base+h,skin), beacon:++sectionId});
  const ribs = {
    top: () => "V",
    side: u => mod(u, 1.4) < 0.55 ? "V" : "j",
    end: u => mod(u, 1.4) < 0.55 ? "U" : "_"
  };
  section(2.65,0,1.2,iron);
  section(2.2,1.2,tall,ribs);
  section(2.3,tall+1.2,0.85,gilt);
  for(let i=0; i<4; i++) section(2-i*0.4,tall+2+i*1.1,1.1,copper);
  section(0.33,tall+6.3,5,iron);
  section(0.45,tall+10,1.4,gilt);
}

// Rounded roof drums are built in chords. Steel hoops and staves continue
// across the slices, including where the near curve turns out of the light.
function waterTank(out, x, y, z) {
  for (const dx of [-1.5,1.5]) for (const dy of [-1.5,1.5])
    out.push(box(x+dx-0.35,x+dx+0.35,y+dy-0.35,y+dy+0.35,z,z+4,iron));
  out.push(box(x-2.4,x+2.4,y-2.4,y+2.4,z+3.4,z+4,ledge));
  for(let i=0; i<12; i++) {
    const dx = (i-5.5)*0.4, r = Math.sqrt(5.76-dx*dx);
    const stave = k => k<0.38 || mod(k,2.1)>1.68 ? ":" : (i>8?"r":i>3?"s":"t");
    out.push(box(x+dx-0.2,x+dx+0.2,y-r,y+r,z+4,z+9,{
      top: () => ";", side: (u,k) => stave(k),
      end: (u,k) => mod(k,2.1)>1.68 ? "_" : "r"
    }));
  }
  for(let j=0; j<4; j++) {
    const r = 2.35 - j*0.55;
    out.push(box(x-r,x+r,y-r,y+r,z+9+j*0.55,z+9.55+j*0.55,iron));
  }
}

function winterGarden(out, x, y, z, w, d) {
  const pane = u => mod(u,2.25)<0.36 ? ":" : (mod(u,2.25)<0.72 ? "/" : "l");
  for(let i=0;i<5;i++) {
    const dy = d*i/11;
    out.push(box(x,x+w,y+dy,y+d-dy,z+0.55*i,z+0.55*(i+1),{
      top:pane, side:u=> i===0 ? "_" : pane(u), end:()=>i===0 ? "_" : "k",
      detail(f,u,v,px,py,key) {
        if(f !== "top") return key;
        return mod(u,2.25)<0.56 || mod(v,1.8)<0.15 ? "|" : key;
      }
    }));
  }
}

// Rooftop air intakes and return pipes read as a pair of little vents on
// the city map. A close view resolves their radial grilles and bolts.
function exhaust(out,x,y,z) {
  const unit = {
    ...ledge,
    top(u,v) {
      const a=u-1.22, b=v-1.22, d=a*a+b*b;
      if (d>1.28) return ";";
      if (d>0.93) return "/";
      if (d<0.1) return "V";
      return Math.abs(a*b)<0.11 ? ";" : "_";
    },
    detail(name,u,v,px,py,ink) {
      if(name!=="top") return mod(u,0.5)<0.16 ? ":" : ink;
      const a=u-1.22, b=v-1.22, d=a*a+b*b;
      if (d>0.12 && d<0.95 && Math.abs(Math.cos(Math.atan2(a,b)*4))<0.35) return "/";
      return ink;
    }
  };
  for(const dx of [0,2.95]) {
    out.push(box(x+dx,x+dx+2.45,y,y+2.45,z,z+2.45,unit));
    out.push(box(x+dx+0.95,x+dx+1.54,y+2.45,y+3.15,z,z+1.25,face(brass)));
  }
  out.push(box(x+0.95,x+4.5,y+2.9,y+3.4,z+0.6,z+1.25,gilt));
}

// Two glazed monitors over a workshop, alternating the slope of the light
// with the enamel strip on the shadow side.
function monitors(out,x,y,z) {
  for(const dx of [0,2.8]) {
    const glazing = {
      top: (u,v)=>mod(v,1.7)<0.32?":":"/",
      side: () => ":",
      end: u=>mod(u,1.7)<0.32?"_":"H", glazing:true
    };
    for (let i=0;i<4;i++) {
      out.push(box(x+dx+i*0.54,x+dx+2.5,y,y+3.4,z+0.74*i,z+0.74*(i+1),glazing));
    }
  }
}

function roofFeatures(out, zone, style) {
  const decks = decksOf(out).filter(b => b.c >= 7 && width(b)>=6 && depth(b)>=5);
  const choice = (style*13 % 17) % 7;
  const tower = zone === 2 && (choice === 1 || choice === 2);
  const tank = zone === 3 ? choice === 1 : choice === 0;
  if(!tower && !tank && (choice===5 || (choice===6 && zone!==3))) return;
  const w = tank ? 5 : 5.5;
  const d = tower ? 5.5 : tank ? 5 : 3.4;
  // Find an uninterrupted, level base. Search from different corners, to
  // avoid always putting the tank in front of a skylight or chimney.
  for (const b of decks) {
    const xs = [(b.a0+b.a1-w)/2, b.a0+0.8, b.a1-w-0.8];
    const ys = [(b.b0+b.b1-d)/2, b.b0+0.8, b.b1-d-0.8];
    if (!tower && style%2) xs.reverse();
    if (!tower && style%3===1) ys.reverse();
    for (const x of xs) for (const y of ys) {
      if (x<b.a0 || y<b.b0 || x+w>b.a1 || y+d>b.b1) continue;
      if (out.some(o=>o.c1>b.c+0.05 && o.a0<x+w && o.a1>x && o.b0<y+d && o.b1>y)) continue;
      if (tower) beacon(out, x+w/2, y+d/2, b.c, b.c>24 ? 7 : 3);
      else if (tank) waterTank(out,x+w/2,y+d/2,b.c);
      else if (choice === 3 || (zone===3 && choice===4)) exhaust(out,x,y,b.c);
      else if (zone===3 && choice % 2 === 0) monitors(out,x,y,b.c);
      else winterGarden(out,x,y,b.c,w,d);
      return;
    }
  }
}

function stackSkin(b) {
  const stripe = (k,lit) => {
    if (k<0.6) return "_";
    if (k<1.5 || (k>3 && k<3.9)) return lit ? "V" : "U";
    return mod(k,4.5) < 0.48 ? (lit ? "!" : "<") : (lit ? "#" : "@");
  };
  return { ...b, faces: {
    top:(u,v)=>Math.min(u,v,width(b)-u,depth(b)-v)<0.42 ? "U" : "<",
    side:(u,k)=>stripe(k,true),end:(u,k)=>stripe(k,false)
  }};
}

function fireEscape(out, b, n) {
  const x = b.a1-4.6, y = b.b1, front = Math.min(n-0.12,y+1.45);
  if (front-y<0.68 || width(b)<6 || height(b)<14) return;
  const bars = { top:()=>";",side:(u,k)=>k<0.38 || mod(u,1)<0.23 ? "_" : null,end:()=>":" };
  for(let z=b.c0+8; z<b.c1-3; z+=8) {
    out.push(box(x,x+4,y,front,z-0.6,z,iron), box(x,x+4,front-0.2,front,z,z+2,bars));
    const ladder = { side:(u,k)=>u<0.22 || u>1.12 || mod(k,1.35)<0.28 ? "_" : null };
    out.push(box(x+2.3,x+3.7,front-0.35,front,z-7.1,z,ladder));
  }
}

// One strong street-facing detail per lot. Upper floor piers, parapet
// steps and a projecting blade sign give the avenue its night silhouette.
function streetFace(out, b, zone, style, n) {
  const { a0, a1, b1, c0, c1 } = b;
  const reach = n-b1;
  if (reach < 0.3 || width(b)<4) return;
  const y = b1+Math.min(0.44,reach);
  if (zone === 1) {
    if (height(b)>13 && style%3 !== 0) fireEscape(out,b,n);
    else if (reach >= 1 && width(b)>6) {
      const x = a0+0.65, w = Math.min(4,width(b)/2);
      const petals = (u,v) => mod(u+v*2,2.2) < 0.65 ? (style%2 ? "v" : "~") : "c";
      out.push(box(x,x+w,b1,b1+1,c0+1.2,c0+2,face(brick)),
        box(x+0.12,x+w-0.12,b1,b1+0.9,c0+2,c0+2.65,{top:petals,side:()=> "b",end:()=> "a"}));
    }
    if (style%4===2 && c0<1) marquee(out,b,n,petrol,true);
  } else if (zone === 2) {
    if (c0<1) marquee(out,b,n,pick([petrol,wine,brass,zinc],style),style%3!==0);
    const pier = style%2===1 ? pale : ledge;
    for(const x of [a0, a1-0.65]) out.push(box(x,x+0.65,b1,y,c0,c1+1.1,pier));
    if (height(b)>=11 && reach>=0.96) {
      const x=a0+0.72, ys=Math.min(n,b1+1.5);
      const fascia = (u,k) => {
        if(k < 0.48 || k > 6.52 || u < 0.18 || u > 1.24) return "]";
        const slit = Math.abs(u-0.72) + Math.abs(mod(k,1.85)-0.92)*0.65;
        return slit < 0.43 ? "-" : (style%2 ? ")" : "j");
      };
      out.push({...box(x,x+1.42,y,ys, c1-5.6,c1+1.4,{top:()=>"V",side:fascia,end:()=>"_"}), blade:true});
    }
  } else {
    for (let x=a0+0.15;x<=a1-0.68;x+=5) out.push(box(x,x+0.62,b1,y,c0,c1,style%2?face(brick):iron));
    out.push(box(a0,a1,b1,y,c1-1,c1-0.45,gilt));
  }
}

// Arched or multi-light foundry windows. Keep the original door opening.
function millWall(b) {
  const pane = (fn,span,front) => (u,k,x,y) => {
    const ink = fn(u,k,x,y);
    if (ink === "+" || !ink) return ink;
    const floor = mod(k,10);
    const center = mod(u,5)-2.5;
    if (u>span-0.7 || floor<1.4+center*center*0.34 || floor>6.1 || Math.abs(center)>1.7) return ink;
    if (Math.abs(center)<0.2 || Math.abs(floor-3.9)<0.16) return front?":":"_";
    return front ? "=" : "H";
  };
  return {...b, faces:{...b.faces, side:pane(b.faces.side,width(b),true), end:pane(b.faces.end,depth(b),false)}};
}

export function districtPlan(plan, zone, tier, variant, elevation=0, side=1, shop=false) {
  const style = (variant*5 + tier*3 + elevation*7 + side) % 31;
  const material = pick(WALLS[zone],style);
  const roof = pick(ROOFS[zone],variant + 3*elevation + 2*(tier-1));
  const skin = roofSkin(roof,zone===3);
  const n = side*16;
  const walls = plan.filter(b=>b.faces.glazing && b.faces.side && b.faces.end && height(b)>=5 && width(b)>=3 && depth(b)>=3);
  const upper = walls.filter(b=>width(b)>6 && depth(b)>6).sort((a,b)=>b.c1-a.c1)[0];
  const cottage = upper && zone===1 && side===1 && tier<=2 && variant<4 && upper.c1>=7;
  const raw=[];
  for (const b of plan) {
    if (cottage && b.c0>=upper.c1 && b.a0<upper.a1 && b.a1>upper.a0 && b.b0<upper.b1 && b.b1>upper.b0) continue;
    if (walls.includes(b)) {
      const facade = masonry(b,material,zone,style);
      raw.push(zone===3 && height(b)>=8 && width(b)>=5 ? millWall(facade) : facade);
      continue;
    }
    if (zone===3 && b.c0>=5 && depth(b)>=7 && width(b)<=1.5 && height(b)<=3 && b.faces.top) {
      // Standing seam strips between roof lights.
      raw.push({ ...b, faces:{top:v=>v<0.3?"/":";",side:()=>":",end:(u,k)=>mod(u,2.4)<0.25 || k<0.28 ? "_" : "H",glazing:true} });
      continue;
    }
    if (zone===3 && height(b)>8 && width(b)<=4 && depth(b)<=4) {
      raw.push(stackSkin(b));
      continue;
    }
    // Retain shop-specific awnings, stock, doors and pavement.
    if (b.c0>=5 && width(b)>=4.5 && depth(b)>=3.5 && height(b)<=2.5 &&
        b.faces.top && "D[?*>".includes(b.faces.top(0,0,0,0))) {
      raw.push({ ...b,faces:skin });
    } else raw.push(b);
  }
  if (cottage) cottageRoof(raw,upper,roof,skin,style);
  if (!cottage && !shop) roofFeatures(raw,zone,style);
  const out = shop || cottage ? raw : dress(raw,zone,variant+elevation);
  const main = walls.filter(b=>b.c0<1.1).sort((a,b)=>b.b1-a.b1 || width(b)-width(a))[0];
  if (main && !shop) streetFace(out,main,zone,style,n);
  if (zone===2) {
    const top = walls.filter(b=>b!==main && b.c1>16).sort((a,b)=>b.c1-a.c1)[0];
    if (top) streetFace(out,top,zone,style,n);
  }
  return side===1 ? setBack(out,zone,tier,style) : out;
}
