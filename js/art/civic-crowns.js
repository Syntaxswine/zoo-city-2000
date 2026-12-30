// Ceremony at the public estate, the university's clock, and daylight for
// the reading hall. Only the painted view uses these additional solids.
import { box, flatSkin } from "./solid.js";
import { hash } from "./terrain.js";

const limestone = flatSkin("v", "V", "U"), bronze = flatSkin("]", "[", "}");
const coping = flatSkin("*", "&", "^"), iron = flatSkin(";", ":", "_");
const copper = flatSkin("l", "k", "j");
const frac = x => x - Math.floor(x);
const tau = Math.PI * 2;

// Intersect the same sight line with the clerestory's circular drum and its
// half-ellipsoid roof. Both use a common azimuth, so glazing, stiles, ribs
// and the finial line up from the stone sill to the last metal course.
function round(out, a, b, z, r, height, dome, paint) {
  const A = .5 + (dome ? r * r / (height * height) : 0);
  function trace(h, Y, px, py, turns=0) {
    const x = (Y + h + z) / 2 - a, y = (Y - h + z) / 2 - b;
    const B = x + y, C = x * x + y * y - r * r;
    const delta = B * B - 4 * A * C;
    if (delta < 0) return null;
    const root = Math.sqrt(delta);
    const k = Math.min(height, (root - B) / (2 * A));
    if (k < 0 || k < (-root - B) / (2 * A)) return null;
    const u = (x + k / 2) / r, v = (y + k / 2) / r, p = k / height;
    const top = k === height;
    const bearing = Math.atan2(v, u) / tau - turns / 4;
    const angle = bearing < -.5 ? bearing + 1 : bearing;
    const light = top ? .76 : .49 - u * .31 + (dome ? p * .22 : 0);
    const key = paint(angle, p, top, u < v, k);
    return { key, depth: Y + 3 * (z + k), face: dome || top ? 1 : u < v ? 2 : 3, light };
  }
  out.push(box(a - r, a + r, b - r, b + r, z, z + height, { trace }));
}

function band(out, a, b, z, radius, height, metal) {
  round(out, a, b, z, radius, height, false, (angle, t, top, lit) =>
    top ? metal.top() : t < .19 ? "T" : lit ? metal.side() : metal.end());
}

// Several narrow panes of leaded glass between the broad pilasters. The
// lanterns share the palette's occupied-window key for the sunset pass.
function drum(out, a, b, z, r, height, count, detail) {
  round(out, a, b, z, r, height, false, (angle, t, top, lit) => {
    if (top) return ":";
    const u = Math.abs(frac(angle * count) - .5);
    if (t < .1 || t > .93) return lit ? "V" : "U";
    if (t > .82 + .8 * (.13 - u * u) || u > .34) return u > .45 ? lit ? "v" : "V" : "T";
    if (detail && (u > .29 || Math.abs(t - .62) < .04)) return "_";
    if (detail && height > 6 && u < .04) return "U";
    return "-";
  });
}

function dome(out, a, b, z, r, height, count, detail, glazed = false) {
  band(out, a, b, z - .9, r + .32, .68, limestone);
  band(out, a, b, z - .22, r + .16, .38, bronze);
  round(out, a, b, z, r, height, true, (angle, p, top, lit) => {
    const u = angle * count, rib = frac(u), course = frac(p * Math.ceil(height / 1.45));
    if (top || p > .978) return "]";
    if (rib < .048) return "j";
    if (rib < .083) return glazed ? "]" : "|";
    if (detail && course < .076) return "k";
    if (glazed) return rib < .47 || p < .35 ? "-" : lit ? "=" : "H";
    const streak = hash(Math.floor(u * 4), Math.floor(p * 3), 41);
    const oxide = hash(Math.floor(u * 12), Math.floor(p * 23), 23);
    if (detail && streak + oxide * .44 < .14) return "U";
    if (detail && oxide < .068) return lit ? ";" : ":";
    if (p > .53 && p < .88 && lit && streak > .88) return "|";
    return lit || p > .75 ? "l" : "k";
  });
}

function lantern(out, a, b, z, detail) {
  band(out, a, b, z, 1.95, .75, copper);
  drum(out, a, b, z + .7, 1.55, 4.6, 8, detail);
  dome(out, a, b, z + 5.7, 1.7, 3.7, 8, detail);
  out.push(box(a - .2, a + .2, b - .2, b + .2, z + 8.8, z + 11, bronze));
  band(out, a, b, z + 10.5, .5, 1, bronze);
}

// A paired face at ten past ten. Radii are measured in the local vertical
// plane, compensating for the civic tower's taller vertical projection.
function clockSkin(width, height, detail) {
  const dial = front => (u, v) => {
    const x = (front ? 1 : -1) * (u - width / 2) / (width * .41);
    const y = (v - height / 2) / (height * .42);
    const r = Math.hypot(x,y);
    if (u < .34 || u > width - .34) return front ? "v" : "V";
    if (r > 1.13) return front ? "U" : "T";
    if (r > 1.02) return "j";
    if (r > .91) return "]";
    if (r > .85) return "T";
    const tick = frac(Math.atan2(y,x) * 12 / tau + .5);
    if (r > .67 && Math.abs(tick - .5) < .085) return "_";
    if (r < .095) return "]";
    if (r < (x > 0 ? .73 : .54)) {
      const hand = Math.abs(y + x * (x > 0 ? .58 : -.71));
      if (hand < (x > 0 ? .078 : .095)) return "_";
      if (detail && hand < .142) return "V";
    }
    return detail && r > .76 ? "V" : "-";
  };
  return { ...limestone, side: dial(true), end: dial(false), back: dial(true), left: dial(false),
    detail: (face, u, k, x, y, ink) => ink };
}

function university(out, variant, detail) {
  const [a,b,z] = [[24,7,31.7], [23.5,8.5,35.7], [10,27,30.5]][variant];
  const r = variant === 1 ? 4.65 : 4.15, h = r * 4.1;
  const square = (radius, start, height, skin) =>
    out.push(box(a-radius,a+radius,b-radius,b+radius,start,start+height,skin));
  square(r + .55, z, 1.2, coping);
  square(r + .24, z + 1.2, .6, bronze);
  square(r, z + 1.8, h, clockSkin(r * 2, h, detail));
  const top = z + 1.8 + h;
  square(r + .32, top, .67, copper);
  square(r + .52, top + .67, .96, limestone);
  square(r + .28, top + 1.63, .8, iron);
  for (const da of [-1,1]) for (const db of [-1,1]) {
    const x = a + da * (r - .28), y = b + db * (r - .28);
    out.push(box(x - .38,x + .38,y - .38,y + .38,top + 2.4, top + 4.5, limestone));
    band(out, x,y,top + 4.5,.42,.86,bronze);
  }
  drum(out, a,b,top + 2.4,r - .78,6,12,detail);
  dome(out, a,b,top + 8.55,r - .36,8.8,12,detail);
  out.push(box(a-.23,a+.23,b-.23,b+.23,top+16.6,top+22,bronze));
  band(out, a,b,top + 19.8,.69,.92,bronze);
}

// At elevation t along a viewing ray, a and b both advance by t/2.
// Clip against the four sloping planes and the flat roof deck. On the
// portico, two of the planes are vertical and the facade bears the fan.
function pitched(base, deck, fan, finish) {
  const { a0, a1, b0, b1, c0 } = base;
  const w = a1 - a0, d = b1 - b0, H = deck.c1 - c0;
  const ka = (deck.a0 - a0) / H, kb = (deck.b0 - b0) / H;
  function trace(h, Y, px, py, turns=0) {
    const A = (Y + h + c0) / 2 - a0, B = (Y - h + c0) / 2 - b0;
    const right = (w - A) / (ka + .5), left = (d - B) / (kb + .5);
    const rear = ka > .5 ? A / (ka - .5) : Infinity;
    const back = kb > .5 ? B / (kb - .5) : Infinity;
    const t = Math.min(H, right, left, rear, back);
    const a = A + t / 2, b = B + t / 2;
    if (t < 0 || a < ka * t - 1e-6 || b < kb * t - 1e-6) return null;
    const depth = Y + 3 * (c0 + t);
    const A0 = turns>=2 ? w-a : a, B0 = turns===1 || turns===2 ? d-b : b;
    if (fan && t === left) return { key: turns===1 || turns===2 ? "V" : fan(A0, H - t), depth, face: 2, light: .63 };
    const flat = t === H, u = flat || t === left || t === back ? A0 : B0;
    const sun = (turns&1) ? right : left, shade = (turns&1) ? left : right;
    const light = flat ? .68 : t === sun ? (finish === "clay" ? .64 : .81) : t === shade ? .29 : .58;
    const seam = frac(u / 1.65), ridge = Math.abs(Math.min(right,rear) - Math.min(left,back));
    let key = ";";
    if (finish === "clay") {
      const course = t / 1.25, joint = frac(u / 1.17 + Math.floor(course)*.5);
      if (flat || ridge < .23) key = "D";
      else if (frac(course) < .105 || joint < .066) key = "B";
      else if (joint < .2 || frac(course) > .85) key = "E";
      else key = hash(Math.floor(course), Math.floor(u / 1.17), 13) < .39 ? "C" : "D";
    } else if (finish === "steel") {
      key = ridge < .17 ? ";" : seam < .12 ? "_" : seam < .2 ? ";" : ":";
    } else if (flat) key = frac(B0 / 2) < .054 ? ">" : "?";
    else if (fan && (b < .25 || b > d - .32)) key = "V";
    else if (ridge < .19) key = "/";
    else if (seam < .14) key = seam < .07 ? "_" : "?";
    return { key, depth, face: 1, light };
  }
  return box(a0,a1,b0,b1,c0,deck.c1,{trace,axial:true});
}

// Only the concentric slate tiers are replaced. The vents, coping and
// roof furniture remain at precisely their original deck elevations.
function roofs(plan) {
  const out = [];
  for (let i = 0; i < plan.length; i++) {
    const base = plan[i];
    let top = base;
    while (i + 1 < plan.length && top.faces.top?.(0,0,0,0) === "?") {
      const next = plan[i + 1], inset = next.a0 - top.a0;
      if (inset <= 0 || Math.abs(next.c0 - top.c1) > .01 ||
          Math.abs(top.a1 - next.a1 - inset) > .01 ||
          Math.abs(next.b0 - top.b0 - inset) > .01 ||
          Math.abs(top.b1 - next.b1 - inset) > .01 ||
          next.faces.top?.(0,0,0,0) !== "?") break;
      top = plan[++i];
    }
    if (top === base) out.push(base);
    else out.push({ ...base, c1: base.c0 + .55, faces: iron },
      pitched({ ...base, c0: base.c0 + .55 }, top));
  }
  return out;
}

// The public walk still passes under its four columns. Widen just the plinth
// and capital, and crown it with a limestone fan above the original steps.
function portico(out) {
  for (const x of [17,21,26,30]) {
    out.push(box(x - .46,x + 1.46,25.54,27.46,1.6,2.8,coping),
      box(x - .26,x + 1.26,25.74,27.26,2.8,10.3,limestone),
      box(x - .46,x + 1.46,25.54,27.46,10.3,11.6,coping));
  }
  out.push(box(15.56,32.44,20.75,28.25,12.6,13.3,limestone));
  function fan(u, k) {
    const dx = u - 8, y = 5 - k, border = k - Math.abs(dx) * .625;
    if (border < .55 || y < .36) return "v";
    if (border < 1) return "T";
    if (Math.hypot(dx, y) < 1.2) return "]";
    return frac(Math.atan2(y, dx) * 13 / Math.PI) < .22 ? "[" : "U";
  }
  out.push(pitched({ a0:16, a1:32, b0:21, b1:28, c0:13.3 },
    { a0:24, b0:21, c1:18.3 }, fan));
}

function governor(out, v, detail) {
  const [a,b,z,r,H] = [[24,13,26.3,9,13.3],[24,11.5,34.3,5.65,13],[24,14,30.3,10.3,12.75]][v];
  // Projecting rotunda above the portico; the narrow variant rises right
  // out of the existing tower at the centre of the house.
  round(out, a,b,z-4.4,r,5.1,false,(angle, p, top, lit) => {
    if (top || p > .85) return lit ? "V" : "U";
    const panel = frac(angle * 24);
    return panel < .17 ? "T" : panel < .33 ? "V" : lit ? "&" : "^";
  });
  band(out, a,b,z+.55,r+.36,1.15,limestone);
  band(out, a,b,z+1.65,r+.45,.53,bronze);
  drum(out, a,b,z+2.18,r-.28,8.15,v === 1 ? 16 : 24,detail);
  band(out, a,b,z+9.85,r+.17,.9,copper);
  dome(out, a,b,z+11.3,r+.22,H,24,detail);
  const peak = z + 11.3 + H;
  lantern(out, a,b,peak-.35,detail);
  // Raise the estate's teal flag intact onto the lantern staff.
  const foot = peak + 10.9;
  out.push(box(a-.21,a+.21,b-.21,b+.21,foot,foot+10,bronze));
  out.push(box(a+.21,a+5.21,b-.19,b+.19,foot+6,foot+10,flatSkin("I","H","G")));
  portico(out);
}

function library(out, v, detail) {
  const [a,b,z,r] = [[16,8.5,24.6,4.1],[7,13.7,21.7,4.18],[15.67,16.67,24.97,3.4]][v];
  band(out, a,b,z,r+.31,1.3,coping);
  drum(out, a,b,z+1.3,r-.16,3.8,12,detail);
  dome(out, a,b,z+5.4,r,5.3,16,detail,true);
  band(out, a,b,z+10.44,.95,.9,copper);
  band(out, a,b,z+11.3,.48,.95,bronze);
}



// Alternate campuses park a row of simplified vehicles on the apron.
// Keep each parking position and add the cab, ladder and radiator at the
// same scale as the door, with clearance on both sides for the tyres.
function apron(boxes, fire) {
  const paint = fire ? flatSkin("$","#","@") : flatSkin("*","&","^");
  const wheel = flatSkin("<","<","_");
  const glass = flatSkin("H","=","H");
  const fleet = boxes.filter(p => p.a1-p.a0 === 3 && p.b1-p.b0 === (fire ? 7 : 8)
    && p.c0 === (fire ? .8 : .6));
  for (const car of fleet) {
    const { a0:x, b0:y, b1:nose } = car;
    const put = (a,b,w,d,z,h,skin) => boxes.push(box(x+a,x+a+w,y+b,y+b+d,z,z+h,skin));
    const roof = fire ? 6.15 : 5.1, front = nose-y;
    put(-.16,-.05,3.32,front+.1,.82,.92,wheel);
    put(-.16,-.06,3.32,front+.12,1.57,fire ? 2.26 : 1.14,paint);
    const cab = fire ? .16 : 1.84, depth = fire ? 2.22 : 3.36;
    put(.05,cab,2.9,depth,roof-2.46,2.46,glass);
    put(-.04,cab-.08,3.08,depth+.16,roof,.35,fire ? paint : iron);
    for (const u of [.05,1.44,2.81]) put(u,cab+depth-.07,.13,.14,roof-2.46,2.48,iron);
    for (const v of [cab,cab+depth*.55,cab+depth-.17]) put(.03,v,2.94,.17,roof-2.46,2.46,iron);
    put(1.06,cab+depth*.5,.88,.48,roof+.35,.63,fire ? bronze : glass);
    for (const v of [.94,front-1.4]) {
      put(-.3,v-.55,3.6,1.1,.8,1.36,wheel);
      put(3.28,v-.25,.1,.5,1.1,.63,coping);
    }
    put(0,front+.06,3,.21,1.35,.48,coping);
    for (const u of [.25,2.36]) put(u,front+.04,.38,.2,2,.5,limestone);
    if (fire) {
      for (const u of [.44,2.38]) put(u,2.6,.18,4.2,3.84,.45,limestone);
      for (let v = 2.75; v < 6.8; v += .74) put(.55,v,1.9,.16,4,.24,coping);
    } else {
      put(.76,front+.05,1.46,.16,1.86,.79,iron);
    }
  }
}

// The old stations and the three-tile layouts all place a thin projecting
// eave immediately above each hall. Work from those eaves so the garages,
// blue entrance, badges, bay apertures and landscaped ground stay intact.
function station(recipe, fire, detail) {
  const plan = recipe.boxes, boxes = plan.slice(), halls = [];
  const compact = recipe.hub === 8, q = compact ? .5 : 1;
  for (let i = 1; i < plan.length; i++) {
    const wall = plan[i - 1], roof = plan[i];
    if (wall.c1 < 5 || Math.abs(roof.c0 - wall.c1) > .01 || roof.c1 - roof.c0 > 1.55 ||
        roof.a0 >= wall.a0 || roof.a1 <= wall.a1 || roof.b0 >= wall.b0 || roof.b1 <= wall.b1 ||
        wall.a1 - wall.a0 < 4.8 * q || wall.b1 - wall.b0 < 4.8 * q) continue;
    halls.push({ wall, roof });
  }
  if (!halls.length) return recipe;
  if (!compact && recipe.name.includes("-layout-")) {
    apron(boxes,fire);
    if (!fire) {
      // Ribbed canopy, brass nosing and two blue-glass station lanterns
      // on the existing gateposts. Neither post moves into the walkway.
      boxes.push(pitched({a0:18.6,a1:31.4,b0:33.8,b1:38.3,c0:8},
        {a0:20.8,b0:36,c1:10.15},null,"steel"));
      boxes.push(box(18.6,31.4,38,38.32,7.63,8,bronze));
      for (const x of [19.5,30.5]) {
        boxes.push(box(x-.68,x+.68,36.8,38.17,.8,2.2,coping));
        boxes.push(box(x-.66,x+.66,36.8,38.17,6.1,7.1,bronze));
        band(boxes,x,37.45,8.35,.75,1,bronze);
        band(boxes,x,37.45,9.3,.58,1.75,flatSkin("=","6","G"));
        band(boxes,x,37.45,11,.68,.53,bronze);
      }
    }
  }
  if (compact && recipe.name === "fire-station") {
    // Keep the small station's original alert light above its roof.
    boxes.push(box(1.4,4.6,2.4,5.6,21,21.45,iron));
    band(boxes,3,4,22.5,1.17,.48,bronze);
    boxes.push(pitched({a0:1.1,a1:4.9,b0:2.1,b1:5.9,c0:22.98},
      {a0:3,b0:4,c1:25.5},null,"clay"));
    band(boxes,3,4,25.42,.62,1.14,flatSkin("9","-","8"));
  }
  const main = halls.reduce((a,b) => a.wall.c1 > b.wall.c1 ? a : b);
  for (const hall of halls) {
    const { wall, roof } = hall;
    const { a0, a1, b0, b1, c1:z } = roof;
    const a = (a0 + a1) / 2, b = (b0 + b1) / 2, span = Math.min(a1 - a0,b1 - b0);
    const tower = hall === main && fire && span < 12 * q;
    const cornice = fire ? flatSkin("D","C","B") : iron;
    boxes.push(box(a0,a1,b0,b1,z-.16,z+1.45*q,cornice));
    boxes.push(box(a0-.15*q,a1+.15*q,b0-.15*q,b1+.15*q,z+.32*q,z+.78*q,limestone));
    // Dressed piers framing the corner windows carry the projecting eaves.
    for (const x of [wall.a0, wall.a1]) for (const y of [wall.b0, wall.b1]) {
      if (x === wall.a0 && y === wall.b0) continue;
      const w = .4 * q;
      boxes.push(box(x-w,x+w,y-w,y+w,wall.c0,z-.42*q,fire ? flatSkin("E","D","C") : coping));
      boxes.push(box(x-w*1.36,x+w*1.36,y-w*1.36,y+w*1.36,z-2*q,z-.38*q,limestone));
    }
    const start = z + 1.45*q;
    if (tower) {
      const r = span * .43, bell = start + 8*q;
      const slats = (u,k) => {
        const t = u / (2*r);
        if (t < .12 || t > .88 || k < .55*q || k > 7.4*q) return "D";
        if (t < .18 || t > .82 || Math.abs(t-.5)<.043) return "V";
        if (k < (1.6 + 10*(t-.5)**2) * q) return "U";
        return frac(k/(1.3*q)) < .37 ? "U" : "_";
      };
      boxes.push(box(a-r,a+r,b-r,b+r,start,bell,{...iron,side:slats,end:slats}));
      boxes.push(box(a0,a1,b0,b1,bell,bell+.65*q,limestone));
      const apex = bell + 9*q;
      boxes.push(pitched({...roof,c0:bell+.65*q},{a0:a,b0:b,c1:apex},null,"clay"));
      band(boxes,a,b,apex-.2*q,.85*q,1.1*q,bronze);
      band(boxes,a,b,apex+.8*q,.65*q,2*q,flatSkin("9","8","C"));
      continue;
    }
    const rise = compact ? Math.min(6.15, span*.72) : Math.min(10, span*.51);
    const inset = span * (fire ? .43 : .27), deck = start + rise;
    boxes.push(pitched({...roof,c0:start},{a0:a0+inset,b0:b0+inset,c1:deck},null,fire ? "clay" : "steel"));
    if (fire) {
      // Continuous ridge tile, with a vented monitor above broad engine bays.
      const x = (a1-a0-span)/2, y = (b1-b0-span)/2;
      boxes.push(box(a-x-.34*q,a+x+.34*q,b-y-.34*q,b+y+.34*q,deck,deck+.64*q,cornice));
      if (!compact && a1-a0 > 20) {
        const r = (a1-a0)*.26, d = 1.55*q;
        const light = (u,k) => frac(u/(2*q)) < .14 ? "T" : k > 2.35*q ? "U" : "=";
        boxes.push(box(a-r,a+r,b-d,b+d,deck-.7*q,deck+2.3*q,{...iron,side:light,end:light}));
        boxes.push(pitched({a0:a-r-.45*q,a1:a+r+.45*q,b0:b-d-.45*q,b1:b+d+.45*q,c0:deck+2.3*q},
          {a0:a-r+q,b0:b,c1:deck+4.6*q},null,"clay"));
      }
    } else {
      const ea = a0+inset, eb = b0+inset;
      boxes.push(box(ea,a1-inset,eb,b1-inset,deck,deck+.62*q,copper));
      // The zinc roof flattens into a low, ribbed second pitch above
      // the mansard. Copper flashing is visible all around the break.
      const cap = (span - inset * 2) * .48;
      boxes.push(pitched({a0:ea,a1:a1-inset,b0:eb,b1:b1-inset,c0:deck+.62*q},
        {a0:ea+cap,b0:eb+cap,c1:deck+2.9*q},null,"steel"));
      if (!compact) {
        const onSide = a1-a0 > b1-b0, l = Math.max(a1-a0,b1-b0);
        const pane = (u,k) => (u < .26 || u > 2.38 || Math.abs(u-1.32)<.12 || k < .33 || k > 3) ? "U" : "H";
        for (let t = 4; t < l-3; t+=6) {
          const x = onSide ? a0+t : a1-inset*.48, y = onSide ? b1-inset*.48 : b0+t;
          const sill = start+rise*.22;
          boxes.push(box(x-1.32,x+1.32,y-1.32,y+1.32,sill,sill+3.45,{...iron,side:pane,end:pane}));
          boxes.push(pitched({a0:x-1.52,a1:x+1.52,b0:y-1.52,b1:y+1.52,c0:sill+3.45},
            {a0:x,b0:y,c1:sill+5.5}));
        }
      }
      if (hall === main) {
        // Fluted radio cupola with a brass aerial over the central precinct.
        const r = Math.min(span*.20,3.4*q), pedestal = deck + 3*q;
        boxes.push(box(a-r,a+r,b-r,b+r,deck,pedestal,coping));
        band(boxes,a,b,pedestal,r,.7*q,bronze);
        drum(boxes,a,b,pedestal+.65*q,r*.9,5.6*q,12,detail);
        dome(boxes,a,b,pedestal+6.5*q,r,5*q,12,detail);
        const peak = pedestal+11*q;
        boxes.push(box(a-.19*q,a+.19*q,b-.19*q,b+.19*q,peak,peak+8*q,bronze));
        band(boxes,a,b,peak+7.6*q,.49*q,.85*q,bronze);
      }
    }
  }
  return { ...recipe, boxes };
}

export function civicCrowns(recipe, scale = 1) {
  const service = /^(?:civic-(fire|police)-(?:1x1|3x3)(?:-layout-[12])?|(fire|police)-station)$/.exec(recipe.name);
  if (service) return station(recipe, (service[1] || service[2]) === "fire", scale > 1);
  const estate = /^governor-estate-([012])$/.exec(recipe.name);
  const campus = /^civic-(university-3x3|library-2x2)(?:-layout-([12]))?$/.exec(recipe.name);
  if (!estate && !campus) return recipe;
  const detail = scale > 1;
  const boxes = roofs(recipe.boxes);
  if (estate) {
    const v = Number(estate[1]);
    // The old flag was the highest object in the public estate.
    const top = Math.max(...boxes.map(b => b.c1));
    const house = boxes.filter(b => b.c1 !== top);
    governor(house, v, detail);
    return { ...recipe, boxes: house };
  }
  const v = Number(campus[2] || 0);
  if (campus[1] === "university-3x3") university(boxes, v, detail);
  else library(boxes, v, detail);
  return { ...recipe, boxes };
}
