// A brass-trimmed tank engine and a clerestory carriage. Local x runs
// towards the smokebox, y across the sleepers. z is projection height.
import { blank, defineSprite, toRows } from "./format.js";
import { TO_X, TO_Y } from "./solid.js";

export const HEADINGS = 32;
export const STACK = { x:3.26, h:17.65 };
const TAU = 2*Math.PI;
const cache = new Map();
const dusk = Object.freeze({ "=":"-", "Z":"9", "|":"]" });
// Coachwork in maroon, bottle green and navy. Keep the standard local
// and its night windows unchanged. Reuse tints across frames.
const liveries=[null,{"~":"l",")":"k",",":"j"},{"~":";",")":":",",":"_"},
  {"~":"[",")":"}",",":"{"},{"~":"i",")":"h",",":"g"},{"~":"#",")":"@",",":"!"}];
const litLiveries=liveries.map(colour=>({...colour,...dusk}));
export const trainTint = (night,index=0) => (night ? litLiveries : liveries)[index%liveries.length];

// A convex face contributes one span per scanline. Interpolate its height
// to hide the far wheels, cylinders and the offside half of curved roofs.
function draw(kind, heading, scale, step) {
  const a = heading*TAU/HEADINGS, c = Math.cos(a), s = Math.sin(a);
  const ox = 22*scale, oy = (kind === "shadow" ? 11 : 29)*scale;
  const w = 2*ox+1, grid = blank(w,oy+11*scale+1);
  const depth = new Float32Array(grid.length*w).fill(-Infinity);
  const project = ([x,y,z]) => {
    const u = c*x-s*y, v = s*x+c*y;
    return [ox+scale*TO_X(u,v), oy+scale*TO_Y(u,v,z), z];
  };
  function face(color, ...corners) {
    const p = corners.map(project);
    let low = Infinity, high = -Infinity;
    for (const [,y] of p) { low=Math.min(low,y); high=Math.max(high,y); }
    for (let y=Math.ceil(low); y<=high; y++) {
      let x0 = Infinity, x1 = -Infinity, z0, z1;
      for (let i=0; i<p.length; i++) {
        const a=p[i], b=p[(i+1)%p.length];
        if (a[1]===b[1] || y<Math.min(a[1],b[1]) || y>Math.max(a[1],b[1])) continue;
        const t=(y-a[1])/(b[1]-a[1]);
        const x=a[0]+(b[0]-a[0])*t, z=a[2]+(b[2]-a[2])*t;
        if (x<x0) { x0=x; z0=z; }
        if (x>x1) { x1=x; z1=z; }
      }
      for (let x=Math.ceil(x0); x<=x1; x++) {
        const z = x1===x0 ? z0 : z0+(z1-z0)*(x-x0)/(x1-x0);
        if (z+.00001<depth[y*w+x]) continue;
        grid[y][x]=color;
        depth[y*w+x]=z;
      }
    }
  }
  const side = (k,y,x,u,z,h) => face(k,[x,y,z],[u,y,z],[u,y,h],[x,y,h]);
  const end = (k,x,y,v,z,h) => face(k,[x,y,z],[x,v,z],[x,v,h],[x,y,h]);
  function box(keys, x,u,r,z,h) {
    face(keys[0],[x,-r,h],[x,r,h],[u,r,h],[u,-r,h]);
    for (const sign of [-1,1]) {
      side(keys[1]??keys[0],sign*r,x,u,z,h);
      end(keys[2]??keys[0],sign<0?x:u,-r,r,z,h);
    }
  }
  const ring = f => Array.from({length:20}, (_,i) => f(Math.cos(i*TAU/20),Math.sin(i*TAU/20)));
  const wheel = (k,x,y,z,r) => face(k,...ring((u,v)=>[x+u*r,y,z+v*r*2.18]));
  const lens = (k,x,y,z,r) => face(k,...ring((u,v)=>[x,y+u*r,z+v*r*2.18]));
  function tube(keys, left, right) {
    for (let i=0; i<20; i++) {
      const j=(i+1)%20;
      face(keys[Math.floor(i*keys.length/20)],left[i],left[j],right[j],right[i]);
    }
  }
  function drum(keys,x,r,b,h,r2=r) {
    const top=ring((u,v)=>[x+u*r2,v*r2,h]);
    tube(keys,ring((u,v)=>[x+u*r,v*r,b]),top);
    face(keys[1]??keys[0],...top);
  }
  function boiler(keys,x,u,r) {
    const rim = n => ring((a,b)=>[n,a*r,8.32+b*r*2.18]);
    tube(keys,rim(x),rim(u));
    face(keys[0],...rim(u));
  }
  function roof(x,u,w,h,ramp) {
    const at = (i,v) => [v,w*Math.cos(i*Math.PI/10),h+1.78*Math.sin(i*Math.PI/10)];
    for (let i=0; i<10; i++) face(ramp[i],at(i,x),at(i,u),at(i+1,u),at(i+1,x));
    for (const v of [x,u]) face(ramp[0],...Array.from({length:11},(_,i)=>at(i,v)));
  }
  function frame() {
    box("1<", -5.6,5.65,1.45,2,4.1);
    box("O>)", -6,5.9,2.28,3.81,4.9);
    box("W<<", -6,6,2.32,4.81,5.17);
    box(">&<", -6.55,6.52,.34,2.15,3.1);
    for (const sign of [-1,1]) {
      const y = sign*2.31;
      side("~",y,-5.9,5.68,4.1,4.86);
      for (const v of [-1.38,1.38]) end("1",sign*6.15,v-.39,v+.39,2,3.84);
    }
  }
  // The small windows read as glass at city scale. Up close, a uniformed
  // driver and a few pairs of ears interrupt the reflections.
  function passenger(x,y,z,coat,driver=false) {
    if (scale < 2) return;
    side(driver ? ":" : "j",y,x-.42,x+.42,z,z+.45);
    wheel(coat,x,y,z+.98,.36);
    if (driver) {
      side("_",y,x-.38,x+.38,z+1.5,z+2.06);
      side("]",y,x-.38,x+.52,z+1.54,z+1.77);
      side("V",y,x+.22,x+.47,z+.69,z+1.02);
    } else for (const d of [-1,1]) {
      face(coat,[x+d*.34,y,z+1.17],[x+d*.27,y,z+2.06],[x+d*.04,y,z+1.53]);
    }
    if (scale===4) side("+",y,x+.06,x+.21,z+1,z+1.28);
  }
  function engine() {
    // Riveted cab, cream surrounds, sash windows and a rolled steel roof.
    box("lkj",-5.65,-1.94,2.2,5,14.52);
    box("]V[",-5.72,-1.87,2.27,13.95,14.4);
    roof(-6,-1.58,2.55,14.34,"_::;/&&;:_");
    for (const sign of [-1,1]) {
      const y = sign*2.21;
      side("]",y,-5.65,-1.94,8.42,8.8);
      side("V",y,-5.34,-2.26,9,13.45);
      for (const x of [-5.16,-3.72]) {
        side("j",y,x,x+1.24,9.31,13.19);
        side("=",y,x+.11,x+1.13,9.54,12.93);
        side("|",y,x+.11,x+.29,9.54,12.93);
      }
      passenger(-3.12,y,9.54,"y",true);
      side("j",y,-5.31,-2.29,5.6,8.18);
      side("l",y,-5.18,-2.42,5.87,7.96);
      wheel("]",-3.83,sign*2.24,6.95,.46);
      wheel("V",-3.83,sign*2.25,6.95,.24);
      end("v",-5.68,.28*sign,1.86*sign,9,13.33);
      end("=",-5.7,.47*sign,1.68*sign,9.28,13.07);
      end("V",-5.72,.47*sign,1.68*sign,11.88,12.16);
      end("]",-5.69,-2.2,2.2,8.48,8.8);
      end("k",-5.69,-1.74,1.74,5.65,8.11);
      lens("8",-5.8,1.89*sign,6.24,.23);
      end("V",-1.91,1.26*sign,1.96*sign,10,13.56);
      end("=",-1.9,1.38*sign,1.84*sign,10.2,13.29);
      // Sand boxes and step rails along the boiler.
      side(";",sign*2,-1.94,3.66,5.26,6.44);
      side("]",sign*2,-1.88,3.93,8.35,8.63);
      side(">",sign*2.43,3.25,4.99,2.31,5.26);
      side("*",sign*2.44,3.37,4.87,4.41,4.95);
      side("]",sign*2.44,3.55,3.77,2.56,4.84);
    }
    boiler(":;/;:__1",-2.07,3.51,1.92);
    boiler("<?3?1<",3.49,4.93,1.94);
    for (const x of [-1.62,.38,2.14]) boiler("[V]}}",x,x+.16,1.96);
    // Polished brass steam dome, whistle and a flared chimney.
    drum("[V]}",-.69,.72,11.39,13.77,.66);
    drum("]vV[",-.69,.68,13.76,14.49,.39);
    drum("}V[",1.18,.27,11.95,14.21);
    drum("]v[",1.18,.52,14.1,14.54);
    drum("1?W<",STACK.x,1.1,11.25,12.88,.73);
    drum("_;:<",STACK.x,.71,12.83,15.51);
    drum("1?W<",STACK.x,.7,15.46,17.14,1.17);
    drum("}V][",STACK.x,1.24,17,STACK.h);
    drum("<",STACK.x,.94,STACK.h,STACK.h+.04);
    // Round smokebox door, latch, headlamp and the striped pilot.
    lens("]",4.95,0,8.32,1.75);
    lens("?",4.97,0,8.32,1.6);
    lens("1",5.01,0,8.32,1.4);
    lens("]",5.06,0,8.32,.52);
    lens("v",5.08,0,8.32,.25);
    if (scale===4) for (let j=0; j<8; j++) {
      const a=j*TAU/8;
      lens("*",5.09,1.18*Math.cos(a),8.32+2.57*Math.sin(a),.092);
    }
    lens("}",5.19,0,12.16,.79);
    lens("]",5.21,0,12.16,.67);
    lens("Z",5.23,0,12.16,.52);
    end(")",5.95,-2.35,2.35,3.07,4.99);
    for (let i=-4; i<=4; i++) {
      const y=i*.48;
      face("~",[5.98,y,3.78],[5.98,y+.27,3.78],[6.44,y+.28,1.02],[6.44,y,1.02]);
    }
    end("#",6.49,-2.18,2.41,.92,1.42);
    for (const sign of [-1,1]) {
      const at = sign*2.07;
      const phase = step*TAU/8, dx = .62*Math.cos(phase), dz = 1.32*Math.sin(phase);
      for (const x of [-3.9,-.98,1.94,4.52]) {
        const r = x>3 ? .86 : 1.39, z = r*2.18;
        for (const [k,y] of [["<",0],["*",.04],[")",.07],["~",.1],["<",.13]]) {
          wheel(k,x,at+y*sign,z,r*(1-y*3.28));
        }
        if (scale>1 && x<3) for(let j=0;j<8;j++) {
          const angle = phase+j*TAU/8, u = .83*Math.cos(angle), v = 1.81*Math.sin(angle);
          face("~",[x-.1,at+sign*.14,z-.22],[x+.1,at+sign*.14,z+.22],
            [x+u+.1,at+sign*.14,z+v+.22],[x+u-.1,at+sign*.14,z+v-.22]);
        }
        wheel("]",x,at+.15*sign,z,r*.25);
      }
      const y = sign*2.25;
      side("(",y,-3.91+dx,1.97+dx,2.89+dz,3.28+dz);
      for (const x of [-3.9,-.98,1.94]) wheel(">",x+dx,y+.03*sign,3.1+dz,.18);
      face("*",[1.94+dx,y,2.85+dz],[1.94+dx,y,3.33+dz],[4.39,y,3.32],[4.39,y,2.84]);
    }
  }
  function coach() {
    box("~),",-5.82,5.82,2.21,5.15,12.98);
    box("Vvu",-5.82,5.82,2.22,8.42,12.79);
    box("]V[",-5.86,5.86,2.23,7.93,8.26);
    roof(-6.05,6.05,2.45,12.9,"_::;/&&;:_");
    box(";:1",-5.36,5.36,1.06,14.38,15.43);
    roof(-5.48,5.48,1.18,15.39,"1>??&*??>1");
    for (const x of [-3,0,3]) drum("1?>",x,.36,16.86,17.47,.46);
    for (const sign of [-1,1]) {
      const y=2.25*sign, x=5.86*sign;
      for (let n=0; n<6; n++) {
        const a=-5.42+n*1.84;
        side("}",y,a,a+1.61,8.72,12.53);
        side("=",y,a+.11,a+1.5,9.04,12.29);
        side("|",y,a+.11,a+.29,9.04,12.29);
        side("V",y,a+.09,a+1.49,11.31,11.56);
        if (n===1 || n===3 || n===4) passenger(a+.78,y,9.04,n===1 ? "W" : n===3 ? "r" : "X");
        else if (scale>1) face("(",[a+.2,y,9.29],[a+.38,y,9.29],[a+1.22,y,11.23],[a+1.04,y,11.23]);
        side(",",y,a,a+1.6,5.53,7.71);
        side("~",y,a+.12,a+1.48,5.87,7.43);
        side("=",sign*1.07,a+.49,a+1.33,14.57,15.23);
      }
      end(",",x,-1.18,1.18,5.18,12.78);
      end(")",x,-1,1,5.46,12.58);
      end("=",x,-.68,.68,9.1,12.05);
      end("]",x,-.68,.68,10.93,11.18);
      end("]",x,.5,.8,7.18,7.53);
      end(",",x,-.66,.66,5.87,6.96);
      for (const h of [-1.77,1.77]) lens("8",x,h,6.14,.23);
      for (const a of [-4.68,-2.62,2.62,4.68]) {
        side("W",sign*1.89,a-.83,a+.83,1.98,4.12);
        wheel("<",a,y,2.06,1);
        wheel("^",a,y+sign*.03,2.06,.69);
        wheel("1",a,y+sign*.06,2.06,.49);
        wheel("]",a,y+sign*.08,2.06,.24);
      }
    }
  }
  if (kind === "shadow") face("+",[-6,-2.45,0],[6,-2.45,0],[6,2.45,0],[-6,2.45,0]);
  else { frame(); if (kind === "engine") engine(); else coach(); }
  return defineSprite({ name:`train-${kind}-${heading}-${scale}-${step}`, rows:toRows(grid), anchor:[ox,oy], tags:["train",kind] });
}

export function trainSprite(kind, heading, scale=1, step=0) {
  // Only long straight views need the eight positions of the coupling rod.
  if (kind!=="engine" || scale===1 || heading%8) step=0;
  const key = [kind,heading,scale,step].join("/");
  if (!cache.has(key)) cache.set(key,draw(kind,heading,scale,step));
  return cache.get(key);
}

export function trainSteam(phase,scale) {
  const key = "steam/"+phase+"/"+scale;
  if (cache.has(key)) return cache.get(key);
  const size = (2.1+.61*phase)*scale, r = Math.ceil(size*1.56);
  const grid = blank(2*r+1,2*r+1);
  for (let y=-r;y<=r;y++) for(let x=-r;x<=r;x++) {
    const a=x/size, b=y/size;
    const d=Math.min((a+.54)**2+(b-.04)**2, (a-.46)**2+(b+.08)**2,
      (a+.06)**2+(b+.52)**2, (a-.1)**2+(b-.38)**2);
    if (d<.47) grid[y+r][x+r]= b<-.19+.19*Math.sin(a*5) ? "Z" : b<.29+.13*Math.cos(a*7) ? "(" : "*";
  }
  const sprite=defineSprite({name:key, rows:toRows(grid), anchor:[r,r], tags:["steam"]});
  cache.set(key,sprite);
  return sprite;
}
