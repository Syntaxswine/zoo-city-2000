// terrain.js — the ground the city stands on, and the loose things that sit
// on it: grass (the meadow and its footpaths), zone chalk, rubble, water (and
// its kerb), three trees, the zots, the plaza glyph, the cursor and the
// ghost. SPEC §12.4.
//
// GROUND TILES ARE GENERATED IN WORLD SPACE, NOT DRAWN. A 64×32 diamond is
// 1024 pixels; the honest way to author one is a predicate on (a, b) — the
// same world axes solid.js uses — evaluated once per screen pixel. That is
// what `diamond()` does. Row py of the tile has 4·py + 2 opaque pixels for
// py < 16 and mirrors above, which is the ONLY 64×32 diamond that tiles with
// its neighbours at (±32, ±16) without a doubled or a missing column. A
// ground sprite's anchor is [32, 16]: the diamond's centre, on the ground.
//
// Trees use the same hand-placed clusters for all three detail levels.
// The trunk anchor always stands on the tile's ground centre.
//
// WATER cycles by rotating keys: the tile is authored with the four mid
// water keys laid out as travelling ripple bands, and `waterTint(frame)` is
// the key map that advances every band one step (WATER_FRAMES steps round).
// Rasterise with that tint and the ripples move; the palette never changes.

import { defineSprite, part, blank, stamp, toRows, T } from "./format.js";
import { keysOf } from "./palette.js";
import { treeFamily } from "./trees.js";
import { RECIPES } from "./solid.js";

export const TILE_ANCHOR = Object.freeze([32, 16]);

/**
 * A 64×32 diamond from a predicate fn(a, b, px, py, scale) → key | falsy.
 * (a, b) are world units in [0, 16) — a along +tx (down-right), b along +ty
 * (down-left) — sampled at the pixel centre.
 *
 * `scale` is the HI-RES SET (SPEC §12.6): the same predicate sampled at
 * `scale` pixels per 1× pixel, a 128×64 diamond at 2. World-unit tests (a
 * kerb at a < 0.5, a road's width) land on the same edges; pixel-keyed
 * dither (grass, the road's speckle) gets finer, which is the point; a
 * predicate that wants its bands in world units reads `scale`. Every pixel
 * centre falls in exactly one tile at any scale (no centre lies on a
 * boundary: py + ½ + (px + ½)/2 is never an integer), so the diamonds still
 * tile without a doubled or a missing column. Scale 1 is byte-identical to
 * the pre-scale generator.
 */
export function diamond(fn, scale = 1) {
  const rows = [];
  const W = 64 * scale;
  const H = 32 * scale;
  for (let py = 0; py < H; py++) {
    let r = "";
    for (let px = 0; px < W; px++) {
      const x = (px + 0.5) / scale - 32;
      const y = (py + 0.5) / scale;
      const a = (y + x / 2) / 2;
      const b = (y - x / 2) / 2;
      const inside = a >= 0 && a < 16 && b >= 0 && b < 16;
      r += inside ? fn(a, b, px, py, scale) || T : T;
    }
    rows.push(r);
  }
  return rows;
}

/** A ground diamond WITH ITS RECIPE: defineSprite over diamond(fn), and the predicate kept in RECIPES so js/art/hires.js can sample it again at 2×. */
export function groundSprite(def, fn) {
  const s = defineSprite({ ...def, rows: diamond(fn) });
  RECIPES.set(s, { name: s.name, diamond: fn });
  return s;
}

/** A small deterministic hash in [0, 1) — dither, never randomness. */
export function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const G = keysOf("grass"); // m n o p
const E = keysOf("earth"); // q r s t u
const WATER = keysOf("water"); // F G H I J K

// ------------------------------------------------------------------ brushes
// Weathered surfaces keep their scuffs, chips and cracks in world units.
// Only fine grit is sampled per pixel. The outer tile has no lip or
// border of its own, so adjacent brush strokes make one continuous yard.
const {abs,min,floor,sin,cos}=Math;
const fraction=n=>n-floor(n);
function dirtSkin(seed){
  const salt=313+seed*19;
  // Faint drags in compacted earth, tapering to nothing at either end.
  const drags=Array.from({length:floor(hash(seed,0,47)*3)},(_,j)=>{
    const theta=hash(j,seed,37)*Math.PI;
    return {x:4+hash(j,seed,48)*8,y:4+hash(j,seed,58)*8,
      a:cos(theta),b:sin(theta),r:1.38+hash(j,seed,77)*1.86,
      curve:.94*(hash(j,seed,9)-.5)};
  });
  return (x,y,px,py,scale)=>{
    const dust=hash(px,py,salt);
    const grit=hash(floor(3.1*x-.44*y),floor(y*3.26+.2*x),salt+1);
    // Scatter in offset cells, with a sunlit arris over a buried foot.
    const i=floor(x*.5),j=floor(y*.5);
    const rock=hash(i,j,salt+2);
    if(rock>.73){
      const a=x-2*i-.45-1.1*hash(i,j,salt+3);
      const b=y-2*j-.45-1.1*hash(i,j,salt+4);
      const u=a-b,v=a+b,r=.21+.27*fraction(rock*18);
      if(u*u+v*v*1.62<r*r*(.9+.28*grit)){
        if(v>r*.41)return "r";
        if(u+v<-.32*r)return rock>.87?"S":"u";
        return rock>.87?"N":"s";
      }
    }
    for(const p of drags){
      const u=((x-p.x)*p.a+(y-p.y)*p.b)/p.r;
      if(abs(u)>=1)continue;
      const v=(y-p.y)*p.a-(x-p.x)*p.b+p.curve*u*u;
      const f=.21*(1-u*u);
      if(abs(v)<f && grit>.23)return v<0?"s":"u";
      if(scale>1 && abs(v-.42)<f*.62 && grit>.42)return "U";
    }
    // Streaks of darker loam feather into the surrounding surface.
    const mottling=sin(.94*x+seed*.6+sin(.66*y))*.067+
      cos(1.37*y-.76*x+seed*2)*.058;
    const value=dust*.39+grit*.61+mottling;
    if(dust<.009)return grit<.29?"r":"N";
    if(dust>.993)return "O";
    return value<.16?"s":value<.36?"U":value<.845?"t":"u";
  };
}

function concreteSkin(seed){
  const salt=509+seed*13;
  // Four distinct pours, each with its own aggregate, curing bloom
  // and occasional hairline fracture starting at an expansion joint.
  const pours=Array.from({length:4},(_,j)=>({
    age:hash(j,seed,210),axis:hash(j,seed,211)<.5,
    chip:hash(j,seed,212),offset:1.52+4.3*hash(j,seed,213)
  }));
  return (x,y,px,py,scale)=>{
    const slab=pours[floor(x/8)+2*floor(y/8)];
    const a=x%8,b=y%8;
    const u=slab.axis?a:b,v=slab.axis?b:a;
    const grit=hash(floor(x*4.13),floor(y*3.61),salt);
    const dust=hash(px,py,salt+1);
    const value=grit*.51+dust*.49;
    // The tiny bevel catches light on just one side of each cut.
    const edge=min(a,b,8-a,8-b);
    if(edge<.132){
      if(scale===1 && min(a,b)>.132)return value<.42?"*":"R";
      return value<.23?"Q":value<.73?"R":"&";
    }
    if(min(a,b)<.32)return value<.21?"S":"(";
    if(edge<.43 && grit<.56)return "*";
    if(slab.chip>.81 && u<1.82+slab.age*2.77){
      const line=v-slab.offset-.15*u-.25*sin(u*2.66)-.11*sin(u*8.22);
      if(abs(line)<(scale===1 ? .128:.074)+grit*.034)return value<.49?"R":"&";
      if(scale>1 && u>.86&&u<1.63 && abs(line+.72*(u-.86))<.062)return "R";
    }
    // Subtle comb marks, damp corners and occasional pits in the finish.
    if(dust<.008)return grit>.51?"R":"&";
    if(dust>.992)return "(";
    const trowel=scale>1 && fraction(v*2.42+.1*sin(u*1.12))<.14;
    const bloom=.064*sin(.93*u+slab.offset)*cos(v*.76)+.16*(slab.age-.5);
    const patina=value+bloom-(trowel ? .14:0)-(edge<.81 ? .066:0);
    return patina<.048?"R":patina<.129?"O":patina<.21?"*":patina>.92?"(":"S";
  };
}

const brushed={};
for(const [kind,skin] of [["dirt",dirtSkin],["concrete",concreteSkin]]){
  brushed[kind]=Array.from({length:16},(_,v)=>
    groundSprite({name:`${kind}-${v}`,anchor:TILE_ANCHOR,tags:["ground",kind]},skin(v)));
}

export const surfaceSprite=(kind,variant)=>brushed[kind][variant&15];

// Pour the usual four slabs around a tree. Measure the cut in plan, so
// its lip follows a true circle and the trunk sits at the same anchor
// at every zoom. Lower the soil slightly to reveal the far cut face.
const treePours=[];
export function treeConcrete(variant=0){
  const seed=variant&15;
  if(treePours[seed])return treePours[seed];
  const concrete=RECIPES.get(surfaceSprite("concrete",seed)).diamond;
  const salt=733+seed*31;
  // A few stones with sunlit ridges and buried feet around the roots.
  const stones=Array.from({length:8},(_,i)=>{
    const t=(i+hash(i,0,salt)*.61)*Math.PI/4;
    const r=1.94+hash(i,1,salt)*.87;
    return {a:r*cos(t),b:r*sin(t),size:.18+.23*hash(i,2,salt)};
  });
  const sample=(x,y,px,py,scale)=>{
    const a=x-8,b=y-8,r=Math.sqrt(a*a+b*b);
    if(r>=3.85)return concrete(x,y,px,py,scale);
    const grit=hash(floor(x*4.2),floor(y*4.2),salt+1);
    const fleck=hash(px,py,salt+2);
    const cut=r+(grit-.5)*.09;
    if(cut>3.49){
      if(cut>3.72&&grit<.38)return "R";
      return 2*a-b>-.4 ? (fleck<.22?"S":"(") : (fleck<.45?"R":"O");
    }
    const base=Math.sqrt((a-.33)**2+(b-.33)**2);
    if(base>3.49)return base<3.64?"Q":(fleck<.22?"R":"N");
    if(cut>3.2||base>3.3)return grit<.36?"q":"r";
    for(const p of stones){
      const u=a-p.a,v=b-p.b;
      if(u*u+v*v*1.28>p.size*p.size*(.84+.36*grit))continue;
      if(u+v>.59*p.size)return "r";
      return 2*u-v<-.3*p.size?"S":grit<.35?"N":"u";
    }
    const value=.49*grit+.51*fleck+.11*sin(a*4+b)-.28*(r<1.85);
    return value<.08?"q":value<.23?"r":value<.54?"s":value<.88?"t":"u";
  };
  return treePours[seed]=groundSprite({
    name:`concrete-tree-${seed}`,anchor:TILE_ANCHOR,tags:["ground","concrete","tree-well"]
  },sample);
}

// --------------------------------------------------------------------- grass

/**
 * Grass key at a pixel. Base 'o'; 'n' tufts, rare 'p' blades. The three
 * variants differ in dither: 0 even, 1 patchier (light clumps), 2 darker
 * (more tufts). Called by the chalk tiles too so chalk sits on real grass.
 * `seed` is another draw of the same dither (the meadow below); seed 0 is
 * the dither the game has always had.
 */
export function grassKey(px, py, variant = 0, seed = 0) {
  const salt = 16 * seed;
  const h = hash(px, py, 11 + variant + salt);
  if (variant === 1) {
    const clump = hash(px >> 2, py >> 1, 5 + salt) < 0.3;
    if (clump && h < 0.55) return G[3];
    return h < 0.12 ? G[1] : G[2];
  }
  if (variant === 2) {
    if (h < 0.22) return G[1];
    if (h < 0.25) return G[0];
    return h > 0.96 ? G[3] : G[2];
  }
  if (h < 0.14) return G[1];
  return h > 0.95 ? G[3] : G[2];
}

export const GRASS = [0, 1, 2].map((v) =>
  groundSprite({ name: `grass-${v}`, anchor: TILE_ANCHOR, tags: ["ground", "grass"] }, (a, b, px, py) => grassKey(px, py, v))
);

// -------------------------------------------------------------------- meadow

/**
 * GRASS IS KEYED OFF ITS CORNERS, NOT ITS TILE (T3.3). The three grasses
 * above are three brightnesses — tile means 117.5 / 122.8 / 112.6 luma at 1× —
 * and for as long as each was exactly one tile, chosen by the tile's byte,
 * an open field was a quilt of diamonds: the step in brightness across a
 * tile edge was 2.4× the step across a line through a tile (zoom 2). The eye
 * counts the tiles.
 *
 * So the grass is a LEVEL that lives on the tile's four CORNERS — 0 kept,
 * 1 meadow, 2 rough, which are grass-0, grass-1 and grass-2 — and a tile's
 * sprite is its four corner levels. Its predicate interpolates the level
 * bilinearly across the diamond and draws whichever grass the level says,
 * with a jitter so the boundary is ragged rather than ruled. Two tiles that
 * share an edge share its two corners, and along that edge the bilinear
 * level depends on those two alone, so the grass is continuous across every
 * edge: the patches are the shape of the land, not of the tile. Which level
 * a corner holds is the renderer's reading of the world (js/meadow.js).
 *
 * `corners` is [N, E, S, W]: the levels at (a, b) = (0, 0), (16, 0),
 * (16, 16), (0, 16). No tile holds both 0 and 2 (meadow.js steps a rough
 * corner beside a kept one down to meadow), which leaves 31 of the 81
 * combinations reachable; the rest are not drawn, and asking for one throws.
 *
 * THE SEEDS. Inside one patch every tile has the same four corners, and the
 * same sprite would put the same tufts in the same place tile after tile —
 * variant 1's clumps read as wallpaper at zoom 2 when a field is all one
 * variant (+37 pts of lattice agreement). Each combination is drawn in
 * MEADOW_SEEDS dithers, and the renderer picks one from the tile's byte.
 *
 * THE JITTER IS WORLD-SIZED — one draw per 2×1 pixel at 1×, per 4×2 at 2× —
 * so a patch's edge is the same shape at every zoom; the dither inside it is
 * finer at 2×, as every ground is. And it never moves a uniform tile off its
 * level (±0.45 of a level), so the three uniform seed-0 tiles ARE grass-0,
 * grass-1 and grass-2, pixel for pixel, and are those sprites.
 */
export const MEADOW_LEVELS = 3;
export const MEADOW_SEEDS = 6;
const MEADOW_JITTER = 0.45;
const cornerIndex = (c) => c[0] + 3 * c[1] + 9 * c[2] + 27 * c[3];
function meadowFn(c, seed) {
  return (a, b, px, py, s = 1) => {
    const u = a / 16, v = b / 16;
    const f = c[0] * (1 - u) * (1 - v) + c[1] * u * (1 - v) + c[2] * u * v + c[3] * (1 - u) * v;
    const j = hash(Math.floor(px / (2 * s)), Math.floor(py / s), 97 + seed) - 0.5;
    const t = f + 2 * MEADOW_JITTER * j;
    return grassKey(px, py, t < 0.5 ? 0 : t < 1.5 ? 1 : 2, seed);
  };
}
const MEADOW_TABLE = new Array(81 * MEADOW_SEEDS).fill(null);
/** The meadow sprites that are not grass-0/1/2 themselves, for the audit. */
export const MEADOW = [];
for (let n = 0; n < 81; n++) {
  const c = [n % 3, ((n / 3) | 0) % 3, ((n / 9) | 0) % 3, ((n / 27) | 0) % 3];
  if (Math.max(...c) - Math.min(...c) > 1) continue;
  const uniform = c.every((l) => l === c[0]);
  for (let seed = 0; seed < MEADOW_SEEDS; seed++) {
    let s;
    if (uniform && seed === 0) s = GRASS[c[0]];
    else {
      s = groundSprite({ name: `meadow-${c.join("")}-${seed}`, anchor: TILE_ANCHOR, tags: ["ground", "grass"] }, meadowFn(c, seed));
      MEADOW.push(s);
    }
    MEADOW_TABLE[cornerIndex(c) * MEADOW_SEEDS + seed] = s;
  }
}

// ----------------------------------------------------------------- footpaths

/**
 * WORN PATHS, WHERE WALKERS CROSS GRASS (T3.3). A walk crosses grass in one
 * place in this game: a station's FORECOURT, the tiles between a platform and
 * the road that serves it, which fields.js lays into a rider's commute tile
 * by tile (every other step of every walk is a road). js/meadow.js reads
 * those steps off the stored paths and says which tiles are walked, towards
 * which neighbours, and how often.
 *
 * The path is an OVERLAY on the tile's own grass: earth where feet have worn
 * it, transparent elsewhere, from the tile's centre to the middle of each
 * edge a walk crosses (`mask`, N 1 · E 2 · S 4 · W 8, the roads' convention).
 * Each arm is centred on its edge's midpoint where it meets the edge and on
 * the centre where it meets the others, and bows between — so two walked
 * neighbours' tracks meet at their shared edge, and a track is a desire line
 * rather than a ruled one. Two wears: TRODDEN (a few walks — broken earth,
 * the grass showing through) and WORN (many — a bare track in a trodden
 * margin). Earth keys only: the ground's evening table has met every one.
 *
 * Mask 0 is a tile walked towards no neighbour, which a commute cannot make —
 * every step of one is a tile from the last — so it throws.
 */
export const WORN_WALKS = 4; // walks through a tile before its path is worn bare rather than trodden
const PATH_CORE = [1.0, 1.3]; // the earth's half-width, trodden · worn (units)
const PATH_EDGE = [0, 2.1]; // the trodden margin's half-width (worn only)
const PATH_BOW = 0.5; // how far an arm strays off the straight, halfway along it
// WHICH PIXELS ARE EARTH IS DECIDED WORLD-SIZED — one draw per 1× pixel, the
// same draw for its 2×2 at zoom 2 — and only the grain inside them per pixel.
// A trodden path is thin and sparse (41 to 146 pixels of earth at 1×), and a
// per-pixel draw at 2× is a different path: path-SW-trodden's twin came out
// 19% light and the hi-res gate (ink within 12% of 4×) refused it.
function footpathFn(mask, worn) {
  return (a, b, px, py, s = 1) => {
    let d = Infinity;
    if (mask & 1 && b <= 8) d = Math.min(d, Math.abs(a - 8 - PATH_BOW * Math.sin((Math.PI * b) / 8)));
    if (mask & 2 && a >= 8) d = Math.min(d, Math.abs(b - 8 + PATH_BOW * Math.sin((Math.PI * (16 - a)) / 8)));
    if (mask & 4 && b >= 8) d = Math.min(d, Math.abs(a - 8 + PATH_BOW * Math.sin((Math.PI * (16 - b)) / 8)));
    if (mask & 8 && a <= 8) d = Math.min(d, Math.abs(b - 8 - PATH_BOW * Math.sin((Math.PI * a) / 8)));
    if (Math.abs(a - 8) < PATH_CORE[worn] && Math.abs(b - 8) < PATH_CORE[worn]) d = 0; // the hub, so a turn has no notch
    const cover = hash(Math.floor(px / s), Math.floor(py / s), 131 + 2 * mask + worn);
    const grain = hash(px, py, 163 + worn);
    if (d < PATH_CORE[worn]) {
      if (!worn && cover >= 0.62) return null; // trodden: the grass shows through
      return grain < 0.8 ? E[3] : E[2];
    }
    if (d < PATH_EDGE[worn]) return cover < 0.3 ? E[3] : null;
    return null;
  };
}
const FOOTPATHS = [0, 1].map((worn) => [...Array(16).keys()].map((mask) =>
  mask ? groundSprite({ name: `path-${"NESW".split("").filter((_, k) => mask & (1 << k)).join("")}-${worn ? "worn" : "trodden"}`, anchor: TILE_ANCHOR, tags: ["ground", "path"] }, footpathFn(mask, worn)) : null
));
/** Every footpath sprite, for the audit. */
export const FOOTPATH_LIST = FOOTPATHS.flat().filter(Boolean);

/** The path worn across a grass tile walked towards the neighbours in `mask` (N 1 · E 2 · S 4 · W 8); `worn` after WORN_WALKS walks. Throws on mask 0. */
export function footpathSprite(mask, worn = false) {
  const s = Number.isInteger(mask) && mask > 0 && mask < 16 ? FOOTPATHS[worn ? 1 : 0][mask] : null;
  if (!s) throw new Error(`art.footpath: no path is walked towards mask ${mask} — a walked tile has at least one walked neighbour`);
  return s;
}

/** The grass tile whose corners hold `corners` ([N, E, S, W] levels), in dither `seed`. Throws on a combination no tile can hold. */
export function meadowSprite(corners, seed = 0) {
  const ok = Array.isArray(corners) && corners.length === 4 && corners.every((l) => Number.isInteger(l) && l >= 0 && l < MEADOW_LEVELS);
  const s = ok ? MEADOW_TABLE[cornerIndex(corners) * MEADOW_SEEDS + (((seed % MEADOW_SEEDS) + MEADOW_SEEDS) % MEADOW_SEEDS)] : null;
  if (!s) throw new Error(`art.meadow: no grass tile holds corners [${corners}] — a tile spans at most one step of level`);
  return s;
}

// --------------------------------------------------------------------- chalk

/**
 * Zone chalk: an accent-key hatch over grass, sparse enough that the grass
 * shows through (that is what "translucent" means in a palette with no
 * alpha). Low = one direction, a 1-px line every 4th unit, plus a 0.75-unit
 * border; High = the same line in BOTH directions (cross-hatch). Zone 1 R,
 * 2 C, 3 I, 4 M.
 *
 * ONE PIXEL WIDE means frac(a) < 0.25: a pixel step in x moves `a` by 0.25,
 * so a quarter-unit band is a single-pixel staircase (2 across, 1 down —
 * the same line the water kerb draws). A half-unit band is two pixels wide
 * and a whole unit is four; the first round used whole units in both
 * directions every 3rd line and the "chalk" measured 65% opaque — a
 * painted diamond, not chalk. Measured now (tools/shots.mjs prints it):
 * Low ≈ 23%, High ≈ 28% accent, the rest real grass.
 *
 * THE R CHALK DOES NOT USE ITS ACCENT. ACCENT['5'] (#B8C860 (repainted; the R line still does not use it)) has luminance
 * ≈123 against grass mid 'o' ≈125 — two points apart, same hue — and at 1×
 * an R tile could not be told from grass-0 (round 2 critics, blocking).
 * The palette is a shared module, so until '5' is re-keyed to something
 * pale (a #B8C860-class green-yellow, ≥25 luminance off 'o') the R chalk
 * is a TWO-TONE line drawn in grass keys: a quarter-unit of the lightest
 * grass 'p' (≈156) with a quarter-unit of the darkest 'm' (≈68) beside it
 * — a 1-px light / 1-px dark staircase, 88 luminance across the pair, and
 * a 0.5-unit 'p' border with an 'm' inner edge. Same geometry as C and I,
 * whose accents '6' (≈101) and '7' (≈138) stand alone.
 *
 * Zone 4 (meat) has no chalk: since 2026-09-26 meat is not zoned but placed
 * as a market (js/art/market.js), and its chalk went with the zone.
 */
const CHALK_KEY = { 1: G[3], 2: "6", 3: "7" };
const CHALK_SHADE = { 1: G[0], 2: null, 3: null };
const CHALK_PERIOD = 4;
export function chalkKey(zone, high, a, b, px, py) {
  const k = CHALK_KEY[zone];
  const shade = CHALK_SHADE[zone];
  const border = a < 0.75 || b < 0.75 || a >= 15.25 || b >= 15.25;
  if (border) {
    const outer = a < 0.5 || b < 0.5 || a >= 15.5 || b >= 15.5;
    return shade && !outer ? shade : k;
  }
  const fa = a - Math.floor(a), fb = b - Math.floor(b);
  const la = Math.floor(a) % CHALK_PERIOD === 1, lb = Math.floor(b) % CHALK_PERIOD === 1;
  const lineA = la && fa < 0.25;
  const lineB = high && lb && fb < 0.25;
  if (lineA || lineB) return k;
  if (shade) {
    const shadeA = la && fa >= 0.25 && fa < 0.5;
    const shadeB = high && lb && fb >= 0.25 && fb < 0.5;
    if (shadeA || shadeB) return shade;
  }
  return grassKey(px, py, 0);
}
/** The keys a zone's chalk is drawn in, for the census in tools/shots.mjs. */
export const CHALK_KEYS = { 1: [G[3], G[0]], 2: ["6"], 3: ["7"] };
const chalkFn = (zone, high) => (a, b, px, py, s = 1) => chalkKey(zone, high, a, b, px, py, s);
export const CHALK = {};
for (const zone of [1, 2, 3]) {
  CHALK[zone] = [false, true].map((high) =>
    groundSprite({ name: `chalk-${["", "R", "C", "I"][zone]}-${high ? "high" : "low"}`, anchor: TILE_ANCHOR, tags: ["ground", "chalk"] }, chalkFn(zone, high))
  );
}

// -------------------------------------------------------------------- rubble

/** Earth-ramp ground with slate chunks — what a bulldozed or burnt lot is. */
export const RUBBLE = groundSprite({ name: "rubble", anchor: TILE_ANCHOR, tags: ["ground", "rubble"] }, (a, b, px, py, s = 1) => {
  const h = hash(px, py, 23);
  const chunk = hash((px >> 1) / s | 0, (py / s) | 0, 29); // the slate chunks keep their size at 2×; the earth dither gets finer
  if (chunk < 0.06) return h < 0.5 ? "<" : ">";
  if (h < 0.15) return E[1];
  if (h < 0.55) return E[2];
  return h < 0.9 ? E[3] : E[4];
});

// --------------------------------------------------------------------- water

/**
 * Ripple bands, and why they are the shape they are.
 *
 * The four MID keys H I J K ride a sawtooth, two rows per key, eight rows
 * per period, crests running 4 across 1 down. Rotating those four keys one
 * step (`waterTint`) is then a translation of the whole pattern by two rows
 * — which is what makes the cycle READ as travelling water. (A triangle
 * wave turns every crest into a trough on the next frame: flicker, not
 * flow. And the first round's six-key sawtooth, one row per key, was
 * corduroy: a bright K crest and a near-black F trough every six pixels.)
 *
 * NO THINNING, NO GRIT. Round 2 thinned the K crest with a fixed hash
 * (66% of its pixels dropped to J) and salted the tile with F/G specks.
 * Two things were wrong with that. The hash lives in PIXEL space and the
 * keys rotate under it, so on the next frame the dropped pixels read as
 * K specks in an H trough — every frame but the authored one was
 * speckled, not calm. And the specks plus an 8-row sawtooth at a 1:4
 * slope (which disagrees with the 2:1 tile edges) read at 1× as ridged
 * corduroy with grit — the busiest surface on the map. Now every key
 * holds exactly two rows, so a key rotation IS a translation and every
 * frame is the same surface; F is gone; G is a ≤2% fixed speck.
 *
 * THE SLOPE IS 1:2 — PARALLEL TO THE TILE EDGES — AND SEAM-SAFE.
 * Neighbouring tiles sit at (±32, +16) px, so the band index shifts by
 * 16 ± 32/2 = 32 or 0 between them: both multiples of the 8-row period,
 * and the pattern continues across every diamond edge with no phase seam.
 * (1:4 gave 24 and 8, also seam-safe but off the tile grain; px/8 gives 20
 * and 12 — a two-row jump at every south-west edge.) A 12-row period was
 * asked for and does not exist: only periods dividing 32 (and 0) tile.
 *
 * THE WOBBLE. Straight bands at 1:2 were calm and read as a barcode. The
 * band index carries a phase φ(a, b) = round(1.5·sin(2πa/16) +
 * 1.5·sin(2πb/16)) — a function of the TILE-LOCAL world position, which is
 * exactly the class of function that is seamless: (a, b) mod 16 is the same
 * at a diamond edge and across it, and φ is continuous there. The bands
 * bend by up to ±3 rows over a tile, like a swell, and a key rotation is
 * still a translation of the whole field.
 */
export const WATER_CYCLE = WATER.slice(2); // H I J K — the keys that travel
export const WATER_FRAMES = WATER_CYCLE.length;
export const WATER_PERIOD = 8;
export const WATER_TILE = groundSprite({ name: "water", anchor: TILE_ANCHOR, tags: ["ground", "water"] }, (a, b, px, py, s = 1) => {
  const phase = Math.round(1.5 * Math.sin((2 * Math.PI * a) / 16) + 1.5 * Math.sin((2 * Math.PI * b) / 16));
  const v = Math.floor(py / s) + Math.floor(px / (2 * s)) + phase; // the ripple bands are world-sized: the same bands at 2×, twice as many pixels each
  const band = ((v % WATER_PERIOD) + WATER_PERIOD) % WATER_PERIOD;
  const i = band >> 1; // 0..3 into H I J K, two rows each
  if (hash(px, py, 41) < 0.02) return WATER[1];
  return WATER_CYCLE[i];
});

/**
 * Key map that advances the water cycle by `frame` steps (mod WATER_FRAMES).
 * Only the four travelling keys move; the G specks hold still.
 */
export function waterTint(frame) {
  const map = {};
  const n = WATER_FRAMES;
  for (let i = 0; i < n; i++) map[WATER_CYCLE[i]] = WATER_CYCLE[(((i + frame) % n) + n) % n];
  return map;
}

/**
 * Water kerb: the 1-px darker line along one diamond edge where land meets
 * water (SPEC §12.4). Side 0 N (up-right edge, b = 0), 1 E (a = 16),
 * 2 S (b = 16), 3 W (a = 0). Drawn on the LAND tile, over its grass.
 */
export const KERB = [0, 1, 2, 3].map((side) =>
  groundSprite({ name: `kerb-${"NESW"[side]}`, anchor: TILE_ANCHOR, tags: ["ground", "kerb"] }, (a, b) => {
    const on = side === 0 ? b < 0.5 : side === 1 ? a >= 15.5 : side === 2 ? b >= 15.5 : a < 0.5;
    return on ? WATER[0] : null;
  })
);

// --------------------------------------------------------------------- trees
//
// A compact first variant fits on park and courtyard plinths.
export const GROVES = {
  round: treeFamily("round",hash), tall: treeFamily("tall",hash), willow: treeFamily("willow",hash),
};
export const TREE_ROUND = GROVES.round[0], TREE_TALL = GROVES.tall[0], TREE_WILLOW = GROVES.willow[0];
export const TREES = { round: TREE_ROUND, tall: TREE_TALL, willow: TREE_WILLOW };
export const TREE_LIST = [TREE_ROUND, TREE_TALL, TREE_WILLOW];

// ---------------------------------------------------------------------- zots
//
// A zot is a red bubble with a white glyph, 13×14, hovering over a lot.
// Anchor = the bubble's stem, which sits on the tile's ground centre; the
// renderer lifts it by the building's height. '0' zot red, '(' the light
// concrete for the glyph, '+' the outline.

function zot(name, glyph) {
  const g = blank(13, 14);
  const bubble = part([
    ".+++++++++++.",
    "+00000000000+",
    "+00000000000+",
    "+00000000000+",
    "+00000000000+",
    "+00000000000+",
    "+00000000000+",
    "+00000000000+",
    "+00000000000+",
    "+00000000000+",
    ".+++++0+++++.",
    ".....+0+.....",
    "......+......",
    ".............",
  ]);
  stamp(g, bubble, 0, 0);
  stamp(g, part(glyph), 2, 2);
  return defineSprite({ name: `zot-${name}`, anchor: [6, 12], rows: toRows(g), tags: ["zot"] });
}

export const ZOTS = {
  // a road bar with a stroke through it
  noroad: zot("noroad", [
    "........(",
    ".......(.",
    "(((((((..",
    ".....(...",
    "((((.((((",
    "...(.....",
    "..(......",
    ".(.......",
  ]),
  // a smog cloud
  smog: zot("smog", [
    "...(((...",
    "..(((((..",
    ".((((((((",
    "(((((((((",
    ".((((((((",
    "..(((((..",
    ".........",
    ".(.(.(.(.",
  ]),
  // a briefcase, empty
  nojob: zot("nojob", [
    "...(((...",
    "...(.(...",
    "(((((((((",
    "(.......(",
    "(.......(",
    "(.......(",
    "(.......(",
    "(((((((((",
  ]),
  // a down arrow
  nodemand: zot("nodemand", [
    "...(((...",
    "...(((...",
    "...(((...",
    "...(((...",
    "(((((((((",
    ".(((((((.",
    "..(((((..",
    "...(((...",
  ]),
};
export const ZOT_KINDS = Object.keys(ZOTS);

// ---------------------------------------------------------- glyphs & cursor

/** Flagstone diamond shown on a park/plaza tile centre. */
export const PLAZA = defineSprite({
  name: "plaza",
  anchor: [10, 5],
  tags: ["glyph"],
  rows: part([
    ".........((.........",
    ".......((**((.......",
    ".....((**&&**((.....",
    "...((**&&**&&**((...",
    ".((**&&**&&**&&**((.",
    "...&&**&&**&&**&&...",
    ".....&&**&&**&&.....",
    ".......&&**&&.......",
    ".........&&.........",
  ]),
});

/** The hover cursor: a 1-unit rim of light concrete around the diamond. */
export const CURSOR = groundSprite({ name: "cursor", anchor: TILE_ANCHOR, tags: ["glyph"] }, (a, b) => (a < 0.5 || b < 0.5 || a >= 15.5 || b >= 15.5 ? "(" : null));

/** The placement ghost: a glass checker, so the ground shows through. */
export const GHOST = groundSprite({ name: "ghost", anchor: TILE_ANCHOR, tags: ["glyph"] }, (a, b, px, py) => ((px + py) & 1 ? "=" : a < 0.5 || b < 0.5 || a >= 15.5 || b >= 15.5 ? "=" : null));

/** Every terrain sprite, named, for the audit. */
export function allTerrain() {
  const out = [];
  GRASS.forEach((s) => out.push({ name: s.name, sprite: s }));
  for(const list of Object.values(brushed))for(const sprite of list)out.push({name:sprite.name,sprite});
  MEADOW.forEach((s) => out.push({ name: s.name, sprite: s }));
  FOOTPATH_LIST.forEach((s) => out.push({ name: s.name, sprite: s }));
  for (const zone of [1, 2, 3]) CHALK[zone].forEach((s) => out.push({ name: s.name, sprite: s }));
  out.push({ name: RUBBLE.name, sprite: RUBBLE });
  out.push({ name: WATER_TILE.name, sprite: WATER_TILE });
  KERB.forEach((s) => out.push({ name: s.name, sprite: s }));
  for (const family of Object.values(GROVES)) for (const s of family) out.push({ name: s.name, sprite: s });
  for (const k of ZOT_KINDS) out.push({ name: ZOTS[k].name, sprite: ZOTS[k] });
  out.push({ name: PLAZA.name, sprite: PLAZA }, { name: CURSOR.name, sprite: CURSOR }, { name: GHOST.name, sprite: GHOST });
  return out;
}
