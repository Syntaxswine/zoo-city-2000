// Municipal vehicles share the motorcar panel rasteriser, chassis and
// anchor. Forward is +x, the driver's right is +y, z is in 1× pixels.
import { drawCar, HEADINGS } from "./motorcars.js";
import { blank, defineSprite, toRows } from "./format.js";
import { hash } from "./terrain.js";

const cache = new Map();
const black = { L:"<", M:"1", N:"_", O:">", 9:"-" };
const red = { L:",", M:")", N:"~", O:"0", 9:"-" };
const tip = [-1.16, 1.06, 12.8];

// Use the actual end of the swivelling deck gun as the origin of a jet.
// dx and dy are rotated tile offsets. The renderer supplies any deck lift.
export function emergencyNozzle(heading) {
  const angle = heading * 2*Math.PI / HEADINGS;
  const c = Math.cos(angle), s = Math.sin(angle);
  return { dx:(tip[0]*c-tip[1]*s)/16, dy:(tip[0]*s+tip[1]*c)/16, height:tip[2] };
}

function fittings(panel, scale) {
  function box(x, a, y, b, z, h, top, side, end = side) {
    panel(top, [x,y,h], [a,y,h], [a,b,h], [x,b,h]);
    for (const v of [y,b]) panel(side, [x,v,z], [a,v,z], [a,v,h], [x,v,h]);
    for (const u of [x,a]) panel(end, [u,y,z], [u,b,z], [u,b,h], [u,y,h]);
  }

  // Turned brass, nickel and glass, with a bright facet on one side.
  function turned(x, y, top, ...rings) {
    const count = scale === 1 ? 8 : 12;
    let last;
    for (const [z,r,ink,lean=0] of rings) {
      const rim = Array.from({length:count}, (_,i) => {
        const t = Math.PI*2*i/count;
        return [x+lean+r*Math.cos(t), y+r*Math.sin(t), z];
      });
      if (last) for (let i=0;i<count;i++) {
        const j = (i+1)%count;
        panel(ink[i%ink.length], last[i], last[j], rim[j], rim[i]);
      }
      last = rim;
    }
    panel(top, ...last);
  }
  return { box, turned };
}

function beacon({ turned }, x, flash) {
  // Keep the same dome and mounting plate in both frames. The reflector
  // fills the ruby glass with a band of light as it swings past.
  turned(x,0,flash ? "-" : "0",
    [10.35,.69], [10.85,.68,"1*(&"], [11.13,.56,"<"],
    [12.78,.53,flash ? "08-8" : ")0~0"], [13.32,.36,flash ? "8-" : "0~"]);
}

function squad({panel,shell,disc,box,turned}, scale, flash) {
  // Parchment roof and doors, with black wings, bonnet and boot.
  shell("Z", [-3.75,1.16,1.63,9.83,.39],
    [-3.33,.89,1.34,10.43,.47,"SS("]);
  beacon({turned}, -1.08, flash);
  for (const side of [-1,1]) {
    const v = side*1.75;
    function sheet(ink, a, b, z, h) {
      panel(ink, [a,v,z], [b,v,z], [b,v,h], [a,v,h]);
    }
    sheet("S", -3.34,1.17,2.82,6.25);
    sheet("Z", -3.31,1.16,3.21,6.06);
    sheet("1", -1.48,-1.39,2.86,6.34);
    sheet("(", -3.38,1.22,6.02,6.29);
    for (const x of [-1.95,-1.16]) {
      sheet("1", x,x+.43,5.38,5.73);
      if (scale>1) sheet("&", x,x+.39,5.6,5.76);
    }
    // Enamel shield with a raised brass border and five-point star.
    const shield = (ink, size) => panel(ink, ...[[-.61,.91],[0,1.39],[.61,.91],
      [.53,-.49],[0,-1.47],[-.53,-.49]].map(([a,b]) => [a*size,v,4.58+b*size]));
    shield("[",1.06);
    shield("]",.94);
    shield("_",.78);
    if (scale===4) {
      const star = i => [.32*Math.sin(i*2*Math.PI/5),v,4.63+.79*Math.cos(i*2*Math.PI/5)];
      for (let i=0;i<5;i++) panel("-", star(i),star(i+2),[0,v,4.63]);
    } else disc("]", 0,v,4.63,.21);
    // Fine chrome swage on the bonnet, red lamps on the rear wings.
    sheet("1", -3.32,1.18,2.71,2.98);
    box(1.62,4.06,side*1.17-.025,side*1.17+.025,5.43,5.72,"(","*");
    disc("0", -4.75,side*1.46,3.52,.24,true);
    disc(flash ? "8" : "-",4.51,side*1.52,4.96,.25,true);
  }
  // Single pillar-mounted searchlight and a sloping radio whip.
  box(.85,1.08,-2.01,-1.48,7.29,7.62,"(","&");
  disc("<",1.07,-1.9,7.97,.45,true);
  disc("v",1.11,-1.9,7.97,.32,true);
  if (scale>1) {
    const wire = .27/scale;
    turned(-3.69,1.24,"*",[6.12,.19],[7.06,.16,"&"],[7.15,wire,"<"],[11.92,wire,"<",-.61]);
  }
}

// Canvas hose wound on a horizontal spool, visible between the brass
// flanges and through the gaps in the ladder rack.
function reel({panel,disc}, scale) {
  const x=-4.78, z=8.33;
  const point=(i,y)=>{
    const a = i*Math.PI/10;
    return [x+Math.cos(a), y, z+2.4*Math.sin(a)];
  };
  const turns = scale>1 ? 6 : 3;
  for (let i=0;i<20;i++) {
    const ink = i<3 ? "s" : i<7 ? "V" : i<10 ? "u" : "r";
    for (let j=0;j<turns;j++) {
      const a = -.14+j*1.72/turns, b=a+1.72/turns;
      panel(ink,point(i,a),point(i+1,a),point(i+1,b),point(i,b));
      if (scale>1) panel("s",point(i,a),point(i+1,a),point(i+1,a+.056),point(i,a+.056));
    }
  }
  for (const side of [-1,1]) {
    const y=.72+side*.89;
    disc("]",x,y,z,1.13);
    disc(")",x,y+side*.03,z,1.01);
    disc("0",x,y+side*.06,z,.84);
    disc("]",x,y+side*.09,z,.41);
    disc("v",x,y+side*.11,z,.21);
  }
}

function engine({panel,disc,box,turned}, scale, flash) {
  // Low pumper deck, enamel tool lockers and brass running rails.
  box(-6.54,-.45,-1.96,1.96,3.52,6.39,"~",")",")");
  box(-6.52,-.49,-1.95,1.95,6.32,6.85,"0","0","0");
  box(-6.19,-.68,-1.72,1.72,6.84,6.93,",","~");
  box(-6.84,-6.42,-1.96,1.96,2.51,2.98,"*","1","&");
  // Tailboard handrail and two capped delivery outlets.
  box(-6.7,-6.54,-1.83,1.83,5.92,6.28,"v","]","]");
  for (const side of [-1,1]) {
    const y=side*1.98;
    const sideBox=(x,a,r,z,h,top,ink)=>box(x,a,y-r,y+r,z,h,top,ink);
    sideBox(-6.47,-.54,.055,5.33,6.15,"0","0");
    sideBox(-6.51,1.23,.066,6.07,6.35,"v","]");
    sideBox(-2.68,-.51,.084,3.1,6.02,"(",">");
    for (const x of [-2.09,-1.18]) {
      disc("]",x,side*2.08,4.65,.39);
      disc("<",x,side*2.11,4.65,.29);
      disc(x<-2 ? "v" : "0",x,side*2.13,4.65,.16);
    }
    if (scale>1) {
      for (const x of [-6.23,-5.01,-3.79]) sideBox(x,x+.15,.082,5,5.73,"v","]");
      for (const x of [-6.35,-4.11,-2.7]) sideBox(x,x+.13,.08,6.4,7.45,"v","[");
      sideBox(-6.36,-2.56,.084,7.3,7.57,"v","]");
    }
    disc("0",-6.59,side*1.57,4.36,.36,true);
    disc(flash ? "-" : "~",-6.64,side*1.57,4.36,.22,true);
    disc("]",-6.62,side*.54,4.63,.43,true);
    disc("<",-6.67,side*.54,4.63,.31,true);
    disc("*",-6.7,side*.54,4.63,.18,true);
    box(4.08,4.49,side*1.49-.14,side*1.49+.14,5.05,6.65,"*","1");
    disc(flash ? "8" : "0",4.53,side*1.49,6.62,.32,true);
  }

  // A two-stage ash ladder along the port side. Keep daylight between
  // the rails and rungs, including in the smallest view.
  for (const x of [-6.11,-1.08])
    box(x,x+.21,-1.93,-.32,6.92,9.28,"*","1","&");
  for (const y of [-1.89,-.45]) {
    box(-7.02,-.46,y-.11,y+.11,8.76,9.36,"V","[","s");
    box(-7.17,-.38,y-.105,y+.105,9.55,10.07,"v","]","U");
  }
  const count = scale===1 ? 6 : 9;
  for (let i=0;i<count;i++) {
    const x=-6.88+i*6.01/(count-1);
    box(x,x+(scale===1 ? .27 : .145),-1.81,-.55,9.6,9.97,"V","t","u");
  }
  reel({panel,disc},scale);
  // Polished brass monitor on a flanged stand. The outlet is also the
  // attachment point used by the water-jet renderer.
  turned(-2.15,tip[1],"]",[6.92,.65],[7.56,.65,"&"],[8,.43,"["],[10.77,.33,"]V["]);
  disc("]",-2.1,tip[1]+.35,10.54,.48);
  disc("<",-2.1,tip[1]+.37,10.54,.23);
  const nozzle=(t,r,y,z)=>[-2.15+(tip[0]+2.15)*t,tip[1]+r*y,10.54+2.26*t+2.4*r*z];
  for (let i=0;i<10;i++) {
    const a=i*Math.PI/5,b=a+Math.PI/5;
    const rim=(t,r,h)=>nozzle(t,r,Math.cos(h),Math.sin(h));
    panel(i<5?"V":"[",rim(0,.35,a),rim(0,.35,b),rim(1,.21,b),rim(1,.21,a));
  }
  disc("<",...tip,.19,true);
  beacon({turned},.26,flash);
  // Front bell and nickel radiator bars.
  turned(2.72,-.83,"]",[6.18,.42],[6.61,.43,"v]"],[7.39,.24,"[V"],[7.78,.17,"]"]);
  if (scale>1) box(4.56,4.6,-.89,.89,5.84,6.21,"v","]","]");
}

export function emergencyVehicle(kind, heading, scale = 1, flash = false) {
  if (kind!=="police" && kind!=="fire") throw new RangeError("Unknown emergency vehicle");
  const key = `${kind}-${heading}-${scale}-${+!!flash}`;
  if (!cache.has(key)) {
    const truck = kind==="fire";
    const sprite = drawCar(`${kind}-${+!!flash}`,heading,scale,{
      truck, paint:truck ? red : black,
      draw(parts) {
        const body = truck ? engine : squad;
        body({...parts,...fittings(parts.panel,scale)},scale,flash);
      },
    });
    cache.set(key,sprite);
  }
  return cache.get(key);
}

// The heat travels up the plume. Sample in base pixels so all three
// zoom levels see the same eddies and individual tongues of flame.
const TAU = Math.PI*2;
const tongues = [
  // foot, height, width, phase, start above roof
  [-6.4,  9.4, 2.35, 1.1, 1.1],
  [-3.7, 14.6, 2.86, 4.8, .25],
  [-.65, 20.6, 3.68, .23, -.16],
  [ 2.8, 15.3, 2.93, 2.4, .18],
  [ 5.9, 10.8, 2.18, 5.6, .84],
];

function flamesAt(y, phase) {
  const row = [];
  for (const [foot,height,width,p,bottom] of tongues) {
    const length = height + 1.8*Math.sin(phase+p) + .77*Math.cos(2*phase-p);
    const u = (y-bottom)/length;
    if (u<=0 || u>=1) continue;
    const wave = phase-.48*y + p;
    const twist = Math.sin(wave) + .39*Math.sin(2*wave + p);
    const x = foot + 2.2*u*u + (.37 + 1.15*u)*twist;
    const taper = Math.sqrt((1-u)*Math.min(1, u*5));
    const radius = width*taper*(1+.22*Math.cos(wave*2)+.13*Math.sin(wave+p));
    row.push({ x, radius, u, twist });
  }
  return row;
}

// Drift a loose string of overlapping curls past the fire. At the
// wrap point each puff takes the place of the one above it. A few
// holes through the thin edges let the roof and sky show through.
function vapour(grid, ox, oy, scale, tick, steam, wisp = false) {
  const phase = TAU*tick;
  for (let i=6;i>=0;i--) {
    const age = (i+tick)/7, swell = Math.sin(Math.PI*age);
    const h = wisp ? 1.2+11*age : steam ? 1.6+17*age : 9+18*age;
    const x = (wisp ? -4.2+age : (steam ? 4 : 5)*age) + 1.36*Math.sin(age*9-phase);
    const r = wisp ? 2.15+.57*swell-1.34*age : (steam ? 2.87 : 3.6) + 1.43*swell - 1.46*age;
    const left = Math.max(1,Math.floor(ox+(x-1.5*r)*scale));
    const right = Math.min(grid[0].length-2,Math.ceil(ox+(x+1.5*r)*scale));
    const top = Math.max(0, Math.floor(oy-(h+1.4*r)*scale));
    const base = Math.min(grid.length-2, Math.ceil(oy-(h-1.4*r)*scale));
    for (let py=top;py<=base;py++) for (let px=left;px<=right;px++) {
      const u = ((px-ox)/scale-x)/r, v = ((oy-py)/scale-h)/r;
      const ripple = .18*Math.sin(7*u+phase+2*v)+.15*Math.cos(7*v-2*u-phase);
      const fill = 1-u*u-v*v + ripple;
      if (fill<=0) continue;
      const grit = hash(px,py,76);
      if (grit > Math.min(1,fill*2.9) * ((steam ? .93 : 1.04)-age*age*.91)) continue;
      const light = v*.5-u*.34+grit*.19+ripple-(steam ? 0 : .16);
      const ink = light<-.29 ? 0 : light<.03 ? 1 : light<.32 ? 2 : 3;
      grid[py][px] = (steam ? "3&*(" : age<.28 ? "wMPQ" : ">W3X")[ink];
    }
  }
}

function burning(grid, ox, oy, scale, tick) {
  const phase = TAU*tick;
  for (let py=oy-24*scale;py<=oy;py++) {
    const y = (oy-py)/scale;
    const row = flamesAt(y,phase);
    for (let px=ox-11*scale;px<=ox+11*scale;px++) {
      const x = (px-ox)/scale, grain = hash(px,py,31)-.5;
      const wrinkle = Math.sin(2.4*x+phase-y*.84)*.067 + grain*.086;
      // A bed of coals anchors the tips to the roof. The hottest parts
      // are low, sheltered by the less luminous outer folds of the fire.
      let heat = 1 - (x/7.8)**2 - ((y-2.31)/2.55)**2;
      for (const f of row) {
        const across = Math.abs(x-f.x)/f.radius;
        if (across>1.2) continue;
        const energy = 1-across + wrinkle + .08*f.twist;
        if (energy>0) heat = Math.max(heat,.12+energy*(1.17-.77*f.u));
      }
      if (heat<=0) continue;
      heat += .11*Math.sin(x*1.4-y*.71+phase) + grain*.05;
      grid[py][px] = heat<.13 ? "D" : heat<.32 ? "0" : heat<.65 ? "8" :
        heat<.92 ? "9" : heat<1.04 ? "-" : "v";
    }
  }
  // Sparks lift off in the updraft and dim from gold to red.
  for (let i=0;i<16;i++) {
    const age = (tick+hash(i,0,37))%1;
    const x = (hash(i,3,83)-.5)*18 + 3.25*age + 1.05*Math.sin(phase+i);
    const y = 3 + age*(13+10*hash(i,9,27));
    const px = ox+Math.round(x*scale), py = oy-Math.round(y*scale);
    if ("v9-".includes(grid[py][px])) continue;
    const ink = age<.37 ? "-" : age<.69 ? "9" : age<.88 ? "8" : "0";
    grid[py][px] = ink;
    if (scale>1) grid[py+1][px] = age<.84 ? "8" : "0";
    if (scale===4) {
      grid[py][px+1] = ink;
      grid[py+1][px+1] = "8";
      grid[py+2][px-1] = "0";
    }
  }
}

export function fireEffect(frame, scale = 1, suppressed = false) {
  const index = frame & 7;
  const name = `roof-${suppressed ? "steam" : "fire"}-${index}-${scale}`;
  if (!cache.has(name)) {
    const ox = 14*scale, oy = 31*scale;
    const grid = blank(2*ox+1,34*scale+1);
    if (suppressed) vapour(grid,ox,oy,scale,(index+4)%8/8,true,true);
    vapour(grid,ox,oy,scale,index/8,suppressed);
    if (!suppressed) burning(grid,ox,oy,scale,index/8);
    cache.set(name, defineSprite({name, rows:toRows(grid), anchor:[ox,oy], tags:["overlay"]}));
  }
  return cache.get(name);
}
