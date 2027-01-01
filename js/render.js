import { policy } from './sim/governance.js';
// render.js — THE ONLY MODULE THAT TOUCHES A CANVAS. SPEC §13.
//
//   createRenderer(canvas, world, art) →
//     { draw(camera, hover, walkers, overlays), invalidate(), pick(sx, sy), pickWalker(sx, sy, list), resize(), setWorld(world), viewportTiles() }
//
// Two layers, one draw order:
//
//   STATIC  the ground (grass, chalk, roads, bridges, kerbs, rubble, flood)
//           painted back-to-front through painter.js into an offscreen canvas
//           covering the viewport plus a margin; redrawn on invalidate() or
//           when the camera leaves the margin. Water tiles are left
//           TRANSPARENT here and painted every frame beneath it, so the
//           palette cycle (4 frames/s) never forces a ground rebuild.
//   DYNAMIC everything that stands or moves, every frame, through the SAME
//           paintScene: buildings, trees, civics, walkers, fire, tents,
//           glyphs, zots, cursor, ghosts. Rebuilding the visible window's
//           standing things each frame is the simplest CORRECT way to get a
//           walker under the tower in front of it (SPEC §13); ~1,000 blits
//           a frame is nothing, and there is no second sort anywhere.
//
// Camera = { x, y, zoom }: the projection-space point under the canvas
// centre and a scale (¼× through 4×, or Fit). Sprites are rasterised once from
// their text rows (format.rasterize) and cached per (sprite, tint).
//
// S is the detail raster scale: 1 at zoom 1, 2 at zoom 2, 4 at zoom 3/4.
// Solids, ground and citizens use their detailed twins with a zoom/S
// transform. All anchors land on the original world point. Ground buffers
// rebuild when S changes; sprites without twins retain their original art.

import { citizenAppearance } from "./citizen-appearance.js";
import { residentSprite } from "./art/residents.js";
import { residentPose } from "./art/resident-motion.js";

import { lightLevel } from "./art/building-character.js";
import { buildingAge, wearLevel } from "./sim/building-age.js";
import { toScreen, toWorld, pickTile, mapBounds, HALF_H, HALF_W, TILE_W, TILE_H } from "./iso/iso.js";
import { viewTile, worldTile, viewMask, viewFacing, viewVector } from "./iso/rotation.js";
import { buildingView } from "./art/building-view.js";
import { appendCrew, workActorVisible, animateCascade } from "./great-work-display.js";
import { animateGarden, waterGarden } from "./art/water-gardens.js";
import { appendMarkets } from "./market-display.js";
import { drawGreenery, GREENERY } from "./greenery.js";
import { plazaLayout, plazaPiece } from "./plaza-layout.js";
import { paintScene, Z_BUILDING } from "./iso/painter.js";
import { SHADOW_K, SHADOW_ALPHA, CONTACT_ALPHA } from "./art/shadow.js";
import { duskTable, withDusk, duskBackground } from "./art/dusk.js";
import { colourSky } from "./daylight.js";
import { defineSprite, part, rasterize } from "./art/format.js";
import { floodplain } from "./sim/progression.js";
import { ZONE, CIVIC, TERRAIN, SURFACE, ROAD, capacityOf, isPart, anchorOf, sideOf, civicAnchorOf, civicSideOf } from "./sim/world.js";
import { DECK_TOP } from "./art/roads.js";
import { hash, treeConcrete, WORN_WALKS } from "./art/terrain.js";
import { tallGrass, beaverPond } from "./art/wetlands.js";
import { beaverDams } from "./sim/beaver-dams.js";
import { lotScore, REASON } from "./sim/lots.js";
import { siteRoadDist, asksAccess, served } from "./sim/fields.js";
import { useTint } from "./sim/use.js";
import { KNOBS } from "./sim/rules.js";
import { tunnelAxis } from "./sim/reach.js";
import { isWorker } from "./sim/census.js";
import { BAG_FALL } from "./walkers.js";
import { appendResponses, responding, spray } from "./emergency.js";
import { fireEffect } from "./art/emergency.js";
import { drawResponse } from "./response-overlay.js";
import { drawGoods, drawOutside } from "./goods-overlay.js";
import { marked, walkLight, streetTime } from "./sim/signals.js";
import { walkSignal } from "./art/crossings.js";
import { pathTile, pathPreview } from "./path-tiles.js";
import { accidentScenes } from "./street-crossings.js";
import { appendGoods, parkedAt } from "./goods-traffic.js";
import { createStreetLife } from "./street-life.js";
import { parkingGate, parkingStrip } from "./sim/parking.js";
import { parkingFront } from "./art/parking.js";
import { canPaint, paintArchitecture } from "./art/paint.js";
import { drawMist } from "./art/atmosphere.js";
import { weatherRoad } from "./art/asphalt.js";
import { hornSprite } from "./art/horns.js";
import { honk, siren, collision } from "./horns.js";
import { createRailLife, ELEVATED_ORDER } from "./rail-life.js";
import { elevatedAnchor, platformTiles, elevatedAxis, groundApproach, upperMask, rampMask, railMaskAt } from "./sim/elevated.js";
import { groundStationAt } from "./sim/ground-station.js";
import { railPaving } from "./art/rail-paving.js";
import { withoutGrass } from "./art/verges.js";
import { addGates } from "./art/level-gates.js";
import { freightDrive } from "./sim/rail-fleet.js";
import { yardFront } from "./art/rail-yard.js";
import { civicHeight, CIVIC_SIDE, KIND_OF_CIVIC } from "./sim/world.js";
import { dumpLoss, previewDepot, truckPath } from "./sim/refuse.js";
import { streetFitting, streetMarker, lightSidewalks, lanternGlass } from "./art/streetlights.js";
import { boulevardMap, boulevardShape, branchPair, section, isMiddle, viewSide, viewAdjacent, previewLayout,
  taperMap, viewTaper, followKerb } from "./boulevards.js";
import { boulevardSprite, boulevardRim } from "./art/boulevard.js";
import { windpump } from "./art/farm.js";
import { windGenerator } from "./art/utilities.js";
import { drawNearbyWater, drawUtilities } from "./utility-overlay.js";

const UNLIT_GLASS = Object.freeze({"-":":"});
import { meadowField, wornPaths } from "./meadow.js";
import { line as needLine } from "./sim/voice.js";

const PARK_HEART = defineSprite({
  name:"park-heart", anchor:[4,7], tags:["extra"],
  rows:part(["..AA.AA..",".A00A00A.","A0(00000A","A0000000A",".A00000A.","..A000A..","...A0A...","....A...."]),
});

const MARGIN = 256; // projection px around the viewport kept in the static layer
const REACH_UP = 120; // tallest sprite above its tile's north vertex
const REACH_SIDE = 40;
const BUSY = 40;
// The access overlay (SPEC 6c): the road untinted, then one, two and three
// tiles from it, then the zot red for out of reach.
//
// NOT GREEN. The first version was three greens, and the owner reported that
// only two tiles beside a road counted. They counted right: band 1 over grass
// mid rendered as #96AF50 and the grass ramp's own light shade is #96A551 -
// the nearest band was not a tint, it was grass, and the eye had no way to
// know. A ground diamond is painted from SEVERAL shades of one ramp and its
// untinted neighbours use the same ramp, so a tint fails the moment the colour
// it makes over one shade lands on ANY shade of that ramp.
//
// Measured over every ground ramp (grass, canopy, earth, asphalt, concrete)
// against every shade of the SAME ramp, worst case, on the weighted distance
// Part M' uses: three greens 4.2, three violets 8.4, blue 8.9, cream-to-violet
// 12.0. Cream to violet it is - pale sand, dusty mauve, aubergine, rust - a
// four-step ramp that stays off the map's greens entirely.
//
// Indexed by DISTANCE, and the index is clamped: KNOBS.ROAD_REACH is a knob,
// and a fixed five-entry table read at ROAD_REACH 5 handed a served lot the
// refusal red and an unserved one `undefined` - the overlay's meaning
// inverted. The last band is simply the last, however many there are.
const ACCESS_BAND = ["rgba(246,232,200,0.60)", "rgba(186,130,200,0.60)", "rgba(92,56,130,0.65)"];
const ACCESS_RED = "rgba(190,70,60,0.60)";
const BG = "#d6d1bf"; // beyond the map: the plate's ground, as in the sibling field guides
const RED_TINT = { "=": "0", "(": "0" };
const GATE_OPEN = { "=": "5", "(": "v" };
const GATE_PENDING = { "=": "9", "(": "v" };
// R chalk (terrain.js chalkKey) is drawn in grass keys because the R accent
// '5' sits two luminance points off the grass mid: a 1-px 'p' (≈156) / 1-px
// 'm' (≈68) staircase. At ×1 a 4-tile R strip still vanished into grass-0 in
// the round-3 screenshot. Grass variant 0 never uses 'm', so remapping just
// that key in the R chalk sprite darkens ONLY the line's shade half and the
// border's inner edge — 'q' (earth dark, ≈46) is a drawn-in-soil line, not
// ink. The bedrock fix is a paler '5' in palette.js; this is the renderer's
// tint table doing what it is for until then.
const R_CHALK_TINT = { m: "q" };

/** Paint any text-row sprite at an integer nearest-neighbour scale. */
export function paintSprite(canvas, sprite, scale = 1) {
  if (!canvas || typeof canvas.getContext !== "function") throw new Error("paintSprite: canvas required");
  if (!sprite || !Array.isArray(sprite.rows) || !sprite.rows.length) throw new Error("paintSprite: sprite required");
  if (!Number.isInteger(scale) || scale < 1) throw new Error("paintSprite: scale must be a positive integer");
  const raw = rasterize(sprite.rows);
  canvas.width = raw.w * scale;
  canvas.height = raw.h * scale;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const img = ctx.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
    const si = (((y / scale) | 0) * raw.w + ((x / scale) | 0)) * 4;
    const di = (y * canvas.width + x) * 4;
    img.data[di] = raw.data[si];
    img.data[di + 1] = raw.data[si + 1];
    img.data[di + 2] = raw.data[si + 2];
    img.data[di + 3] = raw.data[si + 3];
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Paint a 16×16 citizen portrait through the shared sprite canvas bridge. */
export function paintPortrait(canvas, sprite, scale = 1) {
  if (!sprite || sprite.w !== 16 || sprite.h !== 16) throw new Error("paintPortrait: expected a 16x16 portrait sprite");
  return paintSprite(canvas, sprite, scale);
}

export function createRenderer(canvas, initialWorld, art, { reuseGround = false } = {}) {
  let world = initialWorld;
  const ctx = canvas.getContext("2d", { alpha: false });
  const ground = document.createElement("canvas");
  // Only dawn and sunset need a second ground plate and a frame buffer.
  let nightGround = null, dayFrame = null;
  let G = null; // { left, top, w, h } of the static layer in projection space
  let dirty = true;
  let water = []; // [[sx, sy] ...] north vertices of water tiles inside G
  let zots = new Map(); // tile → zot kind, computed on rebuild
  let plazaTile = -1;
  let clock = 0;
  let emergency = [];
  let freightTime=0;
  const warehouses=[];
  const markets=[];
  const gateMotion=new Map();
  let raisedPreview;
  function previewTracks(tiles) {
    if (raisedPreview?.tiles!==tiles || raisedPreview.revision!==world._roadRevision) {
      const upper=world.elevated.slice();
      for (const i of tiles) upper[i] ||= 1;
      raisedPreview={tiles,revision:world._roadRevision,world:{...world,elevated:upper}};
    }
    return raisedPreview.world;
  }
  const deckAxis=(axis,turns)=>turns&1 ? axis==="ns"?"ew":"ns" : axis;
  function upperTrack(w,i,turns) {
    const under=w.road[i] || w.footpath[i] || w.rail[i];
    const track=upperMask(w,i);
    const across=track===5 || track===10 ? G.wide[i]&track : 0;
    return art.elevatedTrack(viewMask(track,turns),under?15:0,viewMask(rampMask(w,i),turns),viewMask(across,turns));
  }
  let street = null, rail = null, railDirty = true, showTrains = false;
  // Inspector and painter share one timetable, including immediately after
  // a build, before the next frame. A stopped clock still permits edits.
  function railway() {
    if (!rail) rail = createRailLife(world);
    else if (railDirty) rail.refresh();
    railDirty = false;
    return rail;
  }
  // The walking route continues beneath the marquee and through the
  // concourse. The opaque roof also hides the resident from hit testing.
  function insideStation(w) {
    const i=Math.floor(w.tx)+Math.floor(w.ty)*world.w;
    if (showTrains && w.riding && (rail?.info(i)?.active || rail?.info(i,true)?.active)) return true;
    if (!world.civic[i]) return false;
    const site=civicAnchorOf(world,i);
    if (world.civic[site]!==CIVIC.PASSENGER_STATION) return false;
    const u=(w.tx-site%world.w)*16, v=(w.ty-Math.floor(site/world.w))*16;
    const across=world.civicSize[site]===9;
    const x=across ? v : u, y=across ? 144-u : v;
    return (y>=60 && y<=84) || (x>=8 && x<=104 && y>=32 && y<=112);
  }
  const reducedMotion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  let view = { left: 0, top: 0, w: 1, h: 1, zoom: 1, turns: 0 };
  const waterTints = [0, 1, 2, 3, 4, 5].map((f) => art.waterTint(f)); // reused objects: one cache entry each
  const textWidths = new Map(); // need line (and possible group size) → screen-pixel width

  // ---- the evening ------------------------------------------------------------
  // One table for the whole world (art/dusk.js). `null` is DAYLIGHT and it is
  // the neutral knob: not an identity table that happens to change nothing,
  // but the absence of one, so every blit takes the branch it took before
  // this existed and the frame is the old frame to the byte.
  let duskAmount = 0;
  let sky = null, prepare = null, nextBuilding = null;
  let mist = true, drift = 0;
  let dusk = null;
  let duskFlat = null;
  // What a full evening does to the shadow knobs, as multipliers — see the
  // shadow block in `draw`.
  const DUSK_K_GAIN = 2.2;
  const DUSK_ALPHA_GAIN = 0.55;

  // ---- sprite cache -----------------------------------------------------------
  const cache = new WeakMap(); // let canvases go when a pose leaves the street cache
  const wetlands=new Map();
  function wetland(id,S,make) {
    const scale=art.hires ? Math.max(1,S) : 1, key=id+"/"+scale+"/"+duskAmount;
    let image=wetlands.get(key);
    if (image) return image;
    const {data,w,h,anchor}=make(scale);
    const light=duskAmount;
    if (light) for (let i=0;i<data.length;i+=4) {
      data[i]*=1-.62*light;
      data[i+1]*=1-.55*light;
      data[i+2]=data[i+2]*(1-.42*light)+light*19;
    }
    const sheet=document.createElement("canvas");
    sheet.width=w; sheet.height=h;
    sheet.getContext("2d").putImageData(new ImageData(data,w,h),0,0);
    image={canvas:sheet,anchor,scale};
    if (wetlands.size>=128) wetlands.delete(wetlands.keys().next().value);
    wetlands.set(key,image);
    return image;
  }

  // Markets and the Great Work share this bounded cache across stages. One close
  // view of a Grand market takes ~12 MB, before night, turns or bars.
  // Keep at most 32 megapixels of recent market paintings, plus whatever
  // the current frame actually needs. Removing the slot allows repaint.
  const marketPaint = new Map();
  let marketPixels = 0, frame = 0;
  function keepMarket(paint, slot, key) {
    const hit = marketPaint.get(paint);
    if (hit) marketPaint.delete(paint);
    else marketPixels += paint.canvas.width * paint.canvas.height;
    marketPaint.set(paint, {slot, key, frame});
    while (marketPixels > 32 * 1024 * 1024) {
      const [old, entry] = marketPaint.entries().next().value;
      if (entry.frame === frame) break;
      entry.slot.delete(entry.key);
      marketPaint.delete(old);
      marketPixels -= old.canvas.width * old.canvas.height;
    }
    return paint;
  }
  const tintKeys = new Map(); // tint object → its key string (tints are reused objects or tiny)
  function raster(sprite, tint = null, paintScale = 0, road = null, variant = 0, light = duskAmount, powered = true) {
    let slot = cache.get(sprite);
    if (!slot) { slot = new Map(); cache.set(sprite, slot); }
    let key = "";
    if (tint) {
      key = tintKeys.get(tint);
      if (key == null) { key = Object.entries(tint).map(([k, v]) => k + v).join(""); tintKeys.set(tint, key); }
    }
    if (paintScale) key = "paint/" + paintScale + "/" + light + "/" + (powered ? "" : "off/") + key;
    if (road) key = "road/" + variant + "/" + light + "/" + key;
    let c = slot.get(key);
    const market = paintScale && (sprite.tags.includes("market") || sprite.tags.includes("great-work"));
    if (c) return market ? keepMarket(c, slot, key) : c;
    const img = paintScale ? paintArchitecture(sprite, paintScale, tint, light, powered) : rasterize(sprite.rows, tint);
    if (road) weatherRoad(img, road, sprite.scale || 1, light, variant);
    c = document.createElement("canvas");
    c.width = img.w;
    c.height = img.h;
    c.getContext("2d").putImageData(new ImageData(img.data, img.w, img.h), 0, 0);
    const result = paintScale ? { canvas:c, anchor:img.anchor } : c;
    slot.set(key, result);
    return market ? keepMarket(result, slot, key) : result;
  }

  // Reduce tiny sprites in powers of two. A single sample from a 64px
  // building shrunk to a few pixels can miss entire rows of roofs.
  const halves = new WeakMap();
  function paintSmall(c, base, image, x, y) {
    let scale = 1;
    while (base.z * scale <= .25 && (image.width > 1 || image.height > 1)) {
      let half = halves.get(image);
      if (!half) {
        half = document.createElement("canvas");
        half.width = Math.ceil(image.width / 2);
        half.height = Math.ceil(image.height / 2);
        const target = half.getContext("2d");
        target.setTransform(.5, 0, 0, .5, 0, 0);
        target.drawImage(image, 0, 0);
        halves.set(image, half);
      }
      image = half;
      scale *= 2;
    }
    c.setTransform(base.z * scale, 0, 0, base.z * scale, base.tx, base.ty);
    c.drawImage(image, x / scale, y / scale);
  }

  // ---- the hi-res set --------------------------------------------------------------
  const hiScaleFor = (zoom) => (zoom >= 3 ? 4 : zoom >= 2 ? 2 : 1);
  /**
   * Blit `sprite` on context `c` whose device transform is projection × base.z
   * + (base.tx, base.ty), with its rows' top-left at projection (sx, sy) — what
   * placeAt returns. A twin is drawn at base.z / S, positioned so its anchor
   * sits on the same projection point.
   */
  function blitScaled(c, base, S, sprite, sx, sy, tint, flat = false, variant = null, powered = true) {
    // THE EVENING RIDES ON THE ITEM'S OWN TINT, and it is applied HERE rather
    // than in `raster` on purpose: this is the world. The speech bubbles go
    // through `raster` directly and stay in daylight, because a bubble is
    // chrome with 12 px of near-black type on it; and the shadow masks go
    // through `blitMask`, which is what makes the shadow pass provably the
    // same pass at every amount (check-dusk.mjs asserts it).
    // `flat` is the ground plane — the lawn, the roads, the water — which
    // takes the sky's light rather than the sun's (art/dusk.js).
    tint = withDusk(tint, flat ? duskFlat : dusk);
    if (!flat && canPaint(sprite)) {
      // The tile scan includes generous margins for shadows and overhang.
      // Don't bake the large colour canvas until its prism reaches the view.
      const x=sx+sprite.anchor[0], y=sy+sprite.anchor[1];
      const span=Math.max(...sprite.footprint);
      if (outside(x-32*span,y-REACH_UP-16*span,64*span,REACH_UP+32*span)) return;
      const s = art.hires ? S : 1;
      const p = raster(sprite, tint, s, null, 0, duskAmount, powered);
      // Spread the next horizon's expensive building paintings over the
      // preceding 50 seconds. Never prime a cursor tint or offscreen lot.
      if (prepare && !nextBuilding && tint===dusk && !prepare.done.has(sprite)) {
        nextBuilding = { sprite, scale:s };
      }
      if (base.z <= .25) return paintSmall(c,base,p.canvas,
        sx + sprite.anchor[0] - p.anchor[0], sy + sprite.anchor[1] - p.anchor[1]);
      c.setTransform(base.z / s, 0, 0, base.z / s, base.tx, base.ty);
      c.drawImage(p.canvas, s * (sx + sprite.anchor[0]) - p.anchor[0], s * (sy + sprite.anchor[1]) - p.anchor[1]);
      return;
    }
    const h = S > 1 && art.hires ? art.hires(sprite, S) : null;
    const road = flat && variant!=null && /^(road|crossing|bridge)-/.test(sprite.name) ? sprite : null;
    if (!h) {
      const image = raster(sprite, tint, 0, road, variant);
      if (!flat && base.z <= .25) return paintSmall(c,base,image,sx,sy);
      c.setTransform(base.z, 0, 0, base.z, base.tx, base.ty);
      c.drawImage(image, sx, sy);
      return;
    }
    c.setTransform(base.z / S, 0, 0, base.z / S, base.tx, base.ty);
    c.drawImage(raster(h, tint, 0, road, variant), S * (sx + sprite.anchor[0]) - h.anchor[0], S * (sy + sprite.anchor[1]) - h.anchor[1]);
  }

  // ---- shadows ---------------------------------------------------------------------
  //
  // THE MASK IS UNIONED BEFORE IT IS DARKENED. Two neighbouring buildings'
  // shadows overlap constantly, and blitting each at alpha would compound
  // where they cross — a dense block would silt up into a dark smear that no
  // single building casts. So each pass paints its masks OPAQUE into a
  // scratch canvas, which is then blitted once at its alpha: the union, at
  // one density, however many things overlap. Two passes, because two
  // densities are wanted and one blit can only carry one — the cast mask
  // (k = SHADOW_K) first, then the contact mask (the same solids at k = 0,
  // plus the billboards' ellipses) over it.
  //
  // A shadow is drawn AFTER the ground layer and BEFORE the standing pass, so
  // it lands on grass, chalk, asphalt and water without the sprite having to
  // know which — and the ground layer, which is only rebuilt when the camera
  // leaves its margin, never has to be rebuilt for a shadow at all.
  // The shadow knobs live on the renderer so one rig can shoot the A/B (the
  // proposal's §5 Q1) without a second tree: k = 0 is a contact patch that
  // never crosses a road, k = 0.55 a tower's shadow across the street.
  let shadowsOn = true, shadowK = SHADOW_K, shadowAlpha = SHADOW_ALPHA, contactAlpha = CONTACT_ALPHA;
  let scratch = null;
  function scratchFor() {
    if (!scratch) scratch = document.createElement("canvas");
    if (scratch.width !== canvas.width || scratch.height !== canvas.height) {
      scratch.width = canvas.width;
      scratch.height = canvas.height;
    }
    return scratch;
  }
  // Two projection pixels cover subpixel anchor snapping and the pad
  // around a mask rendered at a different scale.
  function outside(x,y,w,h) {
    return x+w<view.left-2 || x>view.left+view.w+2 || y+h<view.top-2 || y>view.top+view.h+2;
  }
  /** Blit a shadow mask like blitScaled does a solid, but resolving the twin through art.shadow at scale S. */
  function blitMask(c, base, S, item, sx, sy) {
    const one = item.sprite;
    if (item.monument) S=Math.min(2,S);
    if (outside(sx,sy,one.w,one.h)) return;
    // THE SHADOW FOLLOWS THE DETAIL SWITCH. `S > 1 && art.hires` is the same
    // condition blitScaled uses, and it is not a formality: check.mjs proves
    // the hi-res set is visible by drawing the same town through
    // `{ ...art, hires: null }` and demanding a 2×2-uniform frame. A shadow
    // that resolved its own 2× mask regardless put sub-block detail into that
    // frame (719 non-uniform blocks where there must be none) — the detail
    // scale is one concept for the whole pass, and the shadow is part of it.
    if (S === 1 || !art.hires || !item.source) {
      c.setTransform(base.z, 0, 0, base.z, base.tx, base.ty);
      c.drawImage(raster(one), sx, sy);
      return;
    }
    const big = item.billboard
      ? art.billboardShadow(item.source, { scale: S, width: item.width })
      : art.shadow(item.source, { k: item.k, scale: S, painted:true });
    if (!big) {
      c.setTransform(base.z, 0, 0, base.z, base.tx, base.ty);
      c.drawImage(raster(one), sx, sy);
      return;
    }
    c.setTransform(base.z / S, 0, 0, base.z / S, base.tx, base.ty);
    c.drawImage(raster(big), S * (sx + one.anchor[0]) - big.anchor[0], S * (sy + one.anchor[1]) - big.anchor[1]);
  }
  /** Paint one union pass and lay it down at `alpha`. Returns the number of masks drawn. */
  function paintShadowPass(masks, base, S, alpha) {
    if (!masks.length) return 0;
    const s = scratchFor();
    const sc = s.getContext("2d");
    sc.setTransform(1, 0, 0, 1, 0, 0);
    sc.clearRect(0, 0, s.width, s.height);
    const n = paintScene(masks, (sprite, sx, sy, item) => blitMask(sc, base, S, item, sx, sy + (item.dy || 0)));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.drawImage(s, 0, 0);
    ctx.globalAlpha = 1;
    ctx.setTransform(base.z, 0, 0, base.z, base.tx, base.ty);
    return n;
  }
  // Which billboards get a contact ellipse, and how wide a one relative to
  // their own sprite. A citizen is narrower than its 12 px box (ears, tail),
  // a tree fills its own; an 'overlay', 'glyph' or 'zot' is not standing on
  // the ground at all and gets none.
  const BILLBOARD_SHADOW = { citizen: 0.3, tree: 0.4, extra: 0.35 };
  // Keep the last painting's raised feet and occlusion for Inspect. This
  // also lets a player select a builder standing high on the scaffold.
  const workElevations=new Map(), visibleBuilders=[];
  function clearWorkActors() {
    workElevations.clear();
    visibleBuilders.length=0;
  }
  // Walkers track the centre as (tile + 0.5). The painter adds that
  // half-tile itself. Placed figures already have painter coordinates.
  function walkerGround(w) {
    const offset = w.legs ? .5 : 0;
    const i = Math.floor(w.ty) * world.w + Math.floor(w.tx);
    if (!w.riding && world.rail[i]) {
      const platform=groundStationAt(world,i);
      if (platform) {
        // Use the same depth reference as the shelter (0) and train
        // (±2). The narrow boarding edge runs between the two.
        const ns=platform.axis==="ns", u=ns ? w.tx : w.ty;
        const across=u-Math.floor(u);
        const [x,y]=viewVector(ns?1:0,ns?0:1,view.turns);
        const layer=across<.5 ? -3 : across<.98 ? -1 : 1;
        return {tx:w.tx-offset,ty:w.ty-offset,dy:across>=.7 ? -1.6 : 0,
          keyAt:[platform.anchor%world.w,Math.floor(platform.anchor/world.w)],
          footprint:[platform.width,platform.height],z:Z_BUILDING+layer*(x+y)};
      }
    }
    const deck = world.road[i] === ROAD.BRIDGE || (world.rail[i] && world.terrain[i] === TERRAIN.WATER);
    return { tx:w.tx-offset, ty:w.ty-offset, dy:workElevations.get(w) ?? (w.penSide ? -.8 : deck ? -DECK_TOP : w.riding ? -3 : w.parkInside ? -1 : 0) };
  }

  // The opening follows the live trunk. Repainting or clearing the tree
  // needs no separate saved tile and the preview uses the same artwork.
  function paintedGround(i,kind) {
    return kind==="concrete" && world.terrain[i]===TERRAIN.TREE
      ? treeConcrete(world.variant[i]) : art.ground(kind,world.variant[i]);
  }

  // A saloon spans ~27 projected pixels. A 12–14 pixel adult leaves
  // space for both pavements. Keep a little extra ink at overview scale.
  function stature(w) {
    // Small figures need to clear the crossbars in the pen.
    if (w.penSide && w.age === "cub") return 1;
    return (view.zoom === 1 ? .75 : .65) * (w.age === "cub" ? 1.08 : 1);
  }
  function bodyOf(w) {
    return art.citizen(w.species,viewFacing(w.facing,view.turns),0,w.age,citizenAppearance(world,w));
  }
  function figure(w, at, S, pose) {
    const sprite = bodyOf(w);
    const scale = art.hires ? S : 1;
    const ratio = stature(w);
    return { sprite, ...at, kind:"walker", walker:w, ratio,
      drawing:residentSprite(world,w,scale,pose,sprite),
      ambientScale:scale/ratio, liftY:-at.dy };
  }
  function billboardWidth(sprite) {
    for (const tag of sprite.tags) if (tag in BILLBOARD_SHADOW) return BILLBOARD_SHADOW[tag];
    return 0;
  }

  // ---- geometry -------------------------------------------------------------------
  function resize() {
    const w = Math.max(1, canvas.clientWidth | 0);
    const h = Math.max(1, canvas.clientHeight | 0);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    dirty = true;
  }

  function computeView(camera) {
    const z = camera.zoom || 1;
    const w = canvas.width / z;
    const h = canvas.height / z;
    view = { left: camera.x - w / 2, top: camera.y - h / 2, w, h, zoom: z, fit: !!camera.fit, turns: camera.turns & 3 };
    return view;
  }

  function projectTile(tx, ty) {
    return view.turns ? toScreen(...viewTile(world, tx, ty, view.turns)) : toScreen(tx, ty);
  }

  /** Return world indices for the scan, testing visibility in screen space. */
  function tileRange(rect) {
    const l = rect.left - REACH_SIDE;
    const r = rect.left + rect.w + REACH_SIDE;
    const t = rect.top - REACH_UP;
    const b = rect.top + rect.h + REACH_UP;
    const cs = [toWorld(l, t), toWorld(r, t), toWorld(l, b), toWorld(r, b)];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [u, v] of cs) {
      const [x, y] = worldTile(world,u,v,view.turns,0);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return {
      x0: Math.max(0, Math.floor(x0) - 2), x1: Math.min(world.w - 1, Math.ceil(x1) + 2),
      y0: Math.max(0, Math.floor(y0) - 2), y1: Math.min(world.h - 1, Math.ceil(y1) + 2),
      inside: (sx, sy) => sx >= l - TILE_W && sx <= r + TILE_W && sy >= t - TILE_H && sy <= b + TILE_H,
    };
  }

  function viewportTiles() {
    const r = tileRange(view);
    return { x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 };
  }

  const road = (tx, ty, roads) => tx >= 0 && ty >= 0 && tx < world.w && ty < world.h && roads[ty * world.w + tx] !== ROAD.NONE;
  const waterAt = (tx, ty) => tx >= 0 && ty >= 0 && tx < world.w && ty < world.h && world.terrain[ty * world.w + tx] === TERRAIN.WATER;
  const gateMasks=new Map(), motorLots=new Map(), stripKerbs=new Map();
  const roadMask = (tx, ty, roads=world.road) => (road(tx, ty - 1,roads) ? 1 : 0) | (road(tx + 1, ty,roads) ? 2 : 0) | (road(tx, ty + 1,roads) ? 4 : 0) | (road(tx - 1, ty,roads) ? 8 : 0) | (gateMasks.get(ty*world.w+tx) || 0);
  function wideSprite(i,mask,turns,{wide,roads,tapers}) {
    const strips=section(world,i,wide[i]), first=strips[0], last=strips.at(-1);
    const at=j=>roadMask(j%world.w,Math.floor(j/world.w),roads);
    const other=at(i===last ? first : last);
    const near=isMiddle(wide[i]) ? at(first) : mask;
    const {side,through,cross,branch,adjacent}=boulevardShape(world,wide,i,mask,other,near,tapers);
    const busy=strips.reduce((n,k)=>n+world.traffic[k],0) > BUSY*strips.length;
    return boulevardSprite(viewSide(side,turns),viewMask(mask,turns),viewMask(through,turns),
      cross,busy,viewSide(branch,turns),viewAdjacent(side,adjacent,turns),viewTaper(tapers.get(i),turns),world.rail[i]?viewMask(railMask(i%world.w,Math.floor(i/world.w)),turns):0);
  }
  const wallAt = (tx, ty) => tx >= 0 && ty >= 0 && tx < world.w && ty < world.h && world.wall[ty * world.w + tx] === 1;
  const wallMask = (tx, ty) => (wallAt(tx, ty - 1) ? 1 : 0) | (wallAt(tx + 1, ty) ? 2 : 0) | (wallAt(tx, ty + 1) ? 4 : 0) | (wallAt(tx - 1, ty) ? 8 : 0);
  const railAt = (tx, ty) => tx >= 0 && ty >= 0 && tx < world.w && ty < world.h && world.rail[ty * world.w + tx] > 0;
  const railMask = (tx,ty) => railMaskAt(world,ty*world.w+tx,world.rail);
  const railAxis = (tx, ty) => (railAt(tx, ty - 1) || railAt(tx, ty + 1) ? "ns" : "ew");
  /** The oblong standing on (tx, ty), as { tx, ty, side } of its origin, or null: a block (anchor + parts) or the zoo's 2×2. */
  function footprintAt(tx, ty) {
    const i = ty * world.w + tx;
    const station=elevatedAnchor(world,i);
    if (station>=0) return {tx:station%world.w-1,ty:Math.floor(station/world.w)-1,side:3};
    const ground=groundStationAt(world,i);
    if (ground) return {tx:ground.anchor%world.w,ty:Math.floor(ground.anchor/world.w),side:ground.width,height:ground.height};
    if (world.big[i]) { const a = anchorOf(world, i); return { tx: a % world.w, ty: (a / world.w) | 0, side: sideOf(world, a) }; }
    if (world.civic[i]) {
      const a = civicAnchorOf(world, i), side = civicSideOf(world, i);
      if (a >= 0 && (side > 1 || world.civic[a]===CIVIC.PARKING_STRIP))
        return { tx: a % world.w, ty: (a / world.w) | 0, side, height:civicHeight(world,a,side) };
    }
    return null;
  }

  // ---- the static ground layer ---------------------------------------------------------
  // At wide stops the plate is already reduced. Align it to whole device
  // pixels so the same road edge lands on the same pixel after a pan.
  const groundScale = () => view.zoom <= .25 ? .25 : view.zoom <= .5 ? .5 : hiScaleFor(view.zoom);
  // The desktop rasterizer pays for every tile blit in software. Re-evaluate
  // the scene after a month (including worn paths, gates, flood and traffic)
  // but keep the finished ground images if the ordered paint inputs match.
  // Never carry over the full survey, people or overlays.
  function sameGround(before, oldWater) {
    if (before.items.length !== G.items.length || oldWater.length !== water.length ||
        before.dams.length !== G.dams.length) return false;
    return G.items.every((b,i) => {
      const a = before.items[i];
      return a.index === b.index && a.sprite === b.sprite && a.z === b.z && a.tint === b.tint &&
        a.marsh === b.marsh && a.wear === b.wear;
    }) && water.every(([x,y],i) => oldWater[i][0] === x && oldWater[i][1] === y) &&
      G.dams.every(({x,y,turn},i) => {
        const d = before.dams[i];
        return d.x === x && d.y === y && d.turn === turn;
      });
  }
  function rebuildGround(weathered) {
    warehouses.length=0;
    for (let i=world.civic.indexOf(CIVIC.WAREHOUSE);i>=0;i=world.civic.indexOf(CIVIC.WAREHOUSE,i+1))
      warehouses.push(i);
    markets.length=0;
    for (let i=world.civic.indexOf(CIVIC.MARKET);i>=0;i=world.civic.indexOf(CIVIC.MARKET,i+1))
      markets.push(i);
    const S = groundScale();
    const unit = Math.max(1, 1 / S);
    const bounds = mapBounds(world.w, world.h);
    // Portrait Fit can have many screens of empty margin. Its plate needs
    // only the diamond, at most 2048 × 1024 at the smallest stop.
    const w = view.fit ? bounds.width : Math.ceil((view.w + 2 * MARGIN) / unit) * unit;
    const h = view.fit ? bounds.height : Math.ceil((view.h + 2 * MARGIN) / unit) * unit;
    const { turns } = view;
    const before = reuseGround && G && G.weathered === weathered && G.w === w && G.h === h &&
      !viewChanged() ? G : null;
    const oldWater = water;
    const left = before ? before.left : view.fit ? bounds.minX : Math.floor((view.left - MARGIN) / unit) * unit;
    const top = before ? before.top : view.fit ? bounds.minY : Math.floor((view.top - MARGIN) / unit) * unit;
    G = { left, top, w, h, S, fit:view.fit, turns, weathered, plates:new Map(),
      wide:boulevardMap(world), tapers:taperMap(world), plazaLamps:[] };
    water = [];
    const range = tileRange(G);
    G.dams=[];
    for(const {x,y,face} of beaverDams(world)) {
      const [u,v]=toScreen(...viewTile(world,x,y,turns,2));
      if(range.inside(u,v))G.dams.push({x:u,y:v+TILE_H,turn:(face+turns)&3});
    }
    const items = [];
    const flood = art.overlay("flood");
    // The grass is keyed off its corners, and the corners off the world (js/meadow.js): read afresh on every rebuild, as the roads' masks are.
    const meadow = meadowField(world);
    // The Farm preview and the grass share the same river search, even
    // while the mouse moves. Terrain edits invalidate this plate.
    G.fertile=floodplain(world);
    // Paint the junctions on the street side without admitting through
    // traffic to the private loading lane, or adding roads to the save.
    gateMasks.clear();
    motorLots.clear();
    stripKerbs.clear();
    // Public stalls open along an existing kerb. Keep that road straight
    // and the approach free of lamp posts, even on a boulevard.
    for (let a=world.civic.indexOf(CIVIC.PARKING_STRIP);a>=0;a=world.civic.indexOf(CIVIC.PARKING_STRIP,a+1)) {
      const width=world.civicSize[a], strip=parkingStrip(world,a,width);
      motorLots.set(a,strip?.facing ?? (width===1 ? 1 : 0));
      if (strip) for (const i of strip.gates) stripKerbs.set(i,(stripKerbs.get(i)||0) | (1<<strip.facing));
    }
    for (const [code,side] of [[CIVIC.PARKING,3],[CIVIC.PUBLIC_PARKING,3],[CIVIC.PARKING_SPOT,1]]) {
      for (let a=world.civic.indexOf(code);a>=0;a=world.civic.indexOf(code,a+1)) {
        const door=parkingGate(world,a,side);
        motorLots.set(a,door?.facing || 0);
        if (door) gateMasks.set(door.gate,(gateMasks.get(door.gate)||0) | (1<<door.facing));
      }
    }
    for (const [site,{facing}] of railway().yards()) {
      const drive=freightDrive(world,site);
      if (!drive) continue;
      for (const i of [drive.entry,drive.exit]) {
        if (i>=0 && world.road[i]===ROAD.ROAD && !world.wall[i] && !world.rail[i])
          gateMasks.set(i,(gateMasks.get(i)||0) | (facing ? 4 : 2));
      }
    }
    // Resolve the paved footprint only when rebuilding the ground plate.
    const paved=world.elevated.some(Boolean) ? world.elevated.slice() : null;
    if (paved) for (let i=world.elevated.indexOf(2);i>=0;i=world.elevated.indexOf(2,i+1))
      for (const j of platformTiles(world,i)) paved[j]=1;
    const walked = wornPaths(world); // and the paths worn into it where a commute crosses grass: a station's forecourt
    for (let ty = range.y0; ty <= range.y1; ty++) {
      for (let tx = range.x0; tx <= range.x1; tx++) {
        const [sx, sy] = projectTile(tx, ty);
        if (!range.inside(sx, sy)) continue;
        const i = ty * world.w + tx;
        const isWater = world.terrain[i] === TERRAIN.WATER;
        const hasRoad = world.road[i] !== ROAD.NONE;
        const mask = hasRoad ? roadMask(tx, ty) : 0;
        const roads = viewMask(mask, turns);
        const tracks = world.rail[i] ? viewMask(railMask(tx, ty)|groundApproach(world,i), turns) : 0;
        if (isWater) {
          water.push([sx, sy]);
          if (hasRoad) items.push({ sprite: art.bridge(roads), tx, ty, kind: "ground", z: 1 });
          else if(world.rail[i]) items.push({sprite:art.railBridge(tracks),tx,ty,kind:"ground",z:1});
        } else {
          let sprite;
          let tint = null;
          // A level crossing is BOTH (SPEC §7.9): one sprite from the two live masks, so it agrees with the road beside it and the track beside it.
          if (G.wide[i]) sprite = wideSprite(i,mask,turns,G);
          else if (hasRoad && world.rail[i] === 1) sprite = art.crossing(roads, tracks, world.traffic[i] > BUSY);
          else if (hasRoad) sprite = art.road(roads, world.traffic[i] > BUSY);
          else if (world.rail[i] && !paved?.[i]) sprite = art.rail(tracks);
          else if (world.rubble[i] && world.tier[i] === 0) sprite = art.ground("rubble");
          else if (world.zone[i] !== ZONE.NONE && world.tier[i] === 0) {
            sprite = art.chalk(world.zone[i], world.maxTier[i] === 3);
            if (world.zone[i] === ZONE.R) tint = R_CHALK_TINT;
          } else if (!paved?.[i] && !world.surface[i]) {
            const corners = meadow.corners(tx,ty);
            if (turns) corners.unshift(...corners.splice(4 - turns));
            sprite = art.meadow(corners, world.variant[i]);
          }
          // Flagstones cover the whole diamond, even under a raised
          // platform. Keep the dirt overlay transparent on other terrain.
          const path = world.footpath[i] ? pathTile(world,i,turns) : null;
          if (path?.stone) {
            sprite=path.sprite;
            if (path.lamp && !world.decoration[i]) G.plazaLamps.push(path.lamp);
          }
          else if (paved?.[i]) {
            const edge=viewMask(15 ^ railMaskAt(world,i,paved),turns);
            sprite=railPaving(world.variant[i],edge,tracks,sprite);
          } else if (world.surface[i] && (!sprite || hasRoad || world.rail[i])) {
            const kind = world.surface[i] === SURFACE.CONCRETE ? "concrete" : "dirt";
            const finish = paintedGround(i,kind);
            if (sprite) {
              items.push({sprite:finish,tx,ty,kind:"ground",z:-1});
              sprite = withoutGrass(sprite);
            } else sprite = finish;
          }
          const groundItem={ sprite, tx, ty, kind: "ground", tint };
          items.push(groundItem);
          const wear = !path && walked.get(i);
          if (G.fertile[i] && world.terrain[i]===TERRAIN.GRASS && !world.surface[i] &&
              !path && !wear && !hasRoad && !world.rail[i] && !paved?.[i] && !world.wall[i] &&
              !world.civic[i] && !world.zone[i] && !world.rubble[i] && !world.flooded[i]) {
            const wet=waterAt(tx,ty-1)||waterAt(tx+1,ty)||waterAt(tx,ty+1)||waterAt(tx-1,ty);
            groundItem.marsh=Math.floor(hash(tx,ty,world.seedNum)*8)+(wet?8:0);
          }
          if (path && !path.stone) items.push({sprite:path.sprite,tx,ty,kind:"ground",z:1});
          else if (wear && !paved?.[i]) items.push({ sprite: art.footpath(viewMask(wear.mask, turns), wear.walks >= WORN_WALKS), tx, ty, kind: "ground", z: 1 });
          if (waterAt(tx, ty - 1)) items.push({ sprite: art.ground("kerb", turns), tx, ty, kind: "ground", z: 1 });
          if (waterAt(tx + 1, ty)) items.push({ sprite: art.ground("kerb", (1 + turns) & 3), tx, ty, kind: "ground", z: 1 });
          if (waterAt(tx, ty + 1)) items.push({ sprite: art.ground("kerb", (2 + turns) & 3), tx, ty, kind: "ground", z: 1 });
          if (waterAt(tx - 1, ty)) items.push({ sprite: art.ground("kerb", (3 + turns) & 3), tx, ty, kind: "ground", z: 1 });
        }
        if (world.flooded[i]) items.push({ sprite: flood, tx, ty, kind: "ground", z: 2 });
      }
    }
    for (const item of items) {
      item.index = item.ty * world.w + item.tx;
      if (reuseGround && weathered) item.wear = world.variant[item.index] & 3;
      if (turns) [item.tx, item.ty] = viewTile(world,item.tx,item.ty,turns);
    }
    G.items=items;
    if (before && sameGround(before,oldWater)) G.plates=before.plates;
    if (view.zoom >= 1 && !view.fit) computeZots(range);
    else zots.clear();
    computePlaza();
    dirty = false;
  }

  // Reuse the existing plate when the sun starts or finishes crossing
  // the horizon. A rebuild invalidates both views of the same ground.
  function groundPlate(light) {
    if (G.plates.has(light)) return G.plates.get(light);
    const {left,top,w,h,S,weathered,items}=G;
    const plate = light===1 ? (nightGround ||= document.createElement("canvas")) : ground;
    if (plate.width!==w*S || plate.height!==h*S) {
      plate.width=w*S;
      plate.height=h*S;
    }
    const c=plate.getContext("2d");
    c.setTransform(1,0,0,1,0,0);
    c.clearRect(0,0,w*S,h*S);
    c.imageSmoothingEnabled = S === .25;
    const base={z:S,tx:-left*S,ty:-top*S};
    palette(light);
    // Reduce the river and banks together so fractional Fit scales never
    // leave a hairline of background between independently sampled edges.
    if (S < 1) for (const [sx,sy] of water)
      blitScaled(c,base,S,art.ground("water"),sx-HALF_W,sy,waterTints[0],true);
    // Still pools are part of the plate, above the cycling river and
    // below any bridge decks, reeds or overhanging trees.
    for(const {x,y,turn} of G.dams) {
      const p=wetland("dam"+turn,S,s=>beaverPond(turn,s));
      const k=S/p.scale;
      c.setTransform(k,0,0,k,base.tx,base.ty);
      c.drawImage(p.canvas,x*p.scale-p.anchor[0],y*p.scale-p.anchor[1]);
    }
    paintScene(items, (sprite,sx,sy,item) => {
      blitScaled(c,base,S,sprite,sx,sy,item.tint || null,true,weathered ? world.variant[item.index] & 3 : null);
      if (item.marsh!=null) {
        const id=item.marsh, p=wetland("grass"+id,S,s=>tallGrass(id&7,id>=8,s));
        const k=S/p.scale;
        c.setTransform(k,0,0,k,base.tx,base.ty);
        c.drawImage(p.canvas,(sx+HALF_W)*p.scale-p.anchor[0],(sy+HALF_H)*p.scale-p.anchor[1]);
      }
    });
    // The export tooling can also request an intermediate fixed palette.
    for(const [key,value] of G.plates) if(value===plate)G.plates.delete(key);
    G.plates.set(light,plate);
    return plate;
  }

  function prepareLighting() {
    const {light,scale}=prepare;
    // A few ground tiles per frame amortise the first cold palette in
    // large meadows. The index follows this particular ground rebuild.
    const flat=duskTable(light,true);
    G.primed ||= 0;
    const end=Math.min(G.items.length,G.primed+10);
    for (;G.primed<end;G.primed++) {
      const {sprite,tint,index}=G.items[G.primed];
      const twin=scale>1 && art.hires ? art.hires(sprite,scale) : null;
      const road=/^(road|crossing|bridge)-/.test(sprite.name) ? sprite : null;
      raster(twin || sprite,withDusk(tint,flat),0,road,world.variant[index]&3,light);
    }
    if (!nextBuilding) return;
    const {sprite}=nextBuilding;
    raster(sprite,duskTable(light),nextBuilding.scale,null,0,light);
    if(shadowsOn && art.shadow) {
      const k=Math.round(100*shadowK*(1+DUSK_K_GAIN*light))/100;
      const mask=art.shadow(sprite,{k,scale:nextBuilding.scale,painted:true});
      if(mask) raster(mask);
    }
    prepare.done.add(sprite);
  }

  /**
   * Zots: lots that want to grow and cannot — no road, smog, no demand — and
   * homes with a jobless worker.
   *
   * AND ANYTHING ELSE THAT IS ASKING FOR A ROAD AND HAS NOT GOT ONE. The owner
   * (2026-09-04): a platform no road reaches "should have the no road symbol
   * like houses that are too far from the road". `fields.asksAccess` is the
   * one list of what asks — a lot, a zoo, a platform, a civic employer, never
   * a park and never open ground — so the zot follows it rather than the zone
   * array, and a stranded station or a fire station whose road was bulldozed
   * says so on the map instead of only in the card. A ZOO wears it on its
   * anchor alone: four of them would be a rash, not a sign.
   */
  function computeZots(range) {
    zots = new Map();
    for (let ty = range.y0; ty <= range.y1; ty++) {
      for (let tx = range.x0; tx <= range.x1; tx++) {
        const i = ty * world.w + tx;
        if (world.zone[i] === ZONE.NONE) {
          if (world.civic[i] && civicAnchorOf(world, i) !== i) continue;             // the anchor speaks for the zoo
          if (asksAccess(world, i) && !served(world, i, accessSeen(world))) zots.set(i, "noroad"); // the layer's own buffer (SPEC 14)
          continue;
        }
        const s = lotScore(world, i);
        if (s.reason === REASON.NO_ROAD) zots.set(i, "noroad");
        else if (s.reason === REASON.SMOG) zots.set(i, "smog");
        else if (s.reason === REASON.NO_DEMAND) zots.set(i, "nodemand");
      }
    }
    if (world.tick > 0) {
      for (const c of world.citizens) {
        if (c.home < 0 || c.job >= 0 || c.dead) continue;
        if (c.jobless >= 3 && isWorker(world, c) && !zots.has(c.home)) zots.set(c.home, "nojob");
      }
    }
  }

  function computePlaza() {
    plazaTile = -1;
    if (!world.festivalBonus) return;
    const c = world.centroid || { cx: world.start.tx, cy: world.start.ty };
    let bd = Infinity;
    for (let i = 0; i < world.w * world.h; i++) {
      if (world.civic[i] !== CIVIC.PARK) continue;
      const d = Math.max(Math.abs((i % world.w) - c.cx), Math.abs(((i / world.w) | 0) - c.cy));
      if (d < bd) { bd = d; plazaTile = i; }
    }
  }

  const viewChanged = () =>
    !G || G.S !== groundScale() || G.fit !== view.fit || G.turns !== view.turns ||
    (!view.fit && (view.left < G.left + 8 || view.top < G.top + 8 ||
      view.left + view.w > G.left + G.w - 8 || view.top + view.h > G.top + G.h - 8));

  // ---- overlays (key O) -----------------------------------------------------------------
  function diamond(sx, sy) {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + HALF_W, sy + HALF_H);
    ctx.lineTo(sx, sy + TILE_H);
    ctx.lineTo(sx - HALF_W, sy + HALF_H);
    ctx.closePath();
  }
  // The access overlay asks fields.siteRoadDist of every visible tile, and for
  // a PLATFORM that question is a search that needs a seen array. SPEC §14:
  // this layer may not write the world, not even a scratch buffer - so it owns
  // one. (Without it the overlay filled `world._seen`, per platform tile per
  // frame, in the same file the walker layer is forbidden to.)
  let _accessSeen = null;
  const accessSeen = (w) => {
    const n = w.w * w.h;
    if (!_accessSeen || _accessSeen.length !== n) _accessSeen = new Uint8Array(n);
    return _accessSeen;
  };
  let preview = null;
  function drawOverlay(mode, range, ghost = null) {
    const proposed = mode === "garbage" && ghost?.ok;
    if (proposed && (preview?.source !== world.infrastructure || preview.x !== ghost.tx || preview.y !== ghost.ty)) {
      const reach = previewDepot(world, ghost.tx, ghost.ty);
      const gate = reach?.keys().next().value;
      const tip = world.infrastructure.refuse.nearest?.get(gate);
      preview = { source:world.infrastructure, x:ghost.tx, y:ghost.ty, reach,
        delivery:new Set(tip == null ? [] : truckPath(world, gate, tip)) };
    }
    for (let ty = range.y0; ty <= range.y1; ty++) {
      for (let tx = range.x0; tx <= range.x1; tx++) {
        const i = ty * world.w + tx;
        if (world.terrain[i] === TERRAIN.WATER) continue;
        let fill = null;
        if (mode === "farm") fill = G.fertile[i] ? "rgba(195,165,52,0.38)" : null;
        else if (mode === "health") {
          const medical = world.infrastructure;
          fill = medical?.covers.hospital[i] ? "rgba(55,100,190,0.48)"
            : medical?.covers.doctor[i] ? "rgba(30,155,125,0.42)"
            : (!medical || medical.counts.doctor + medical.counts.hospital === 0) && world.zone[i] === ZONE.R ? "rgba(185,65,65,0.42)" : null;
        }
        else if (mode === "sanitation") {
          const preview = ghost?.ok ? dumpLoss(tx - ghost.tx, ty - ghost.ty, ghost.w) : 0;
          const loss = Math.max(preview, world.infrastructure?.refuse?.penalty[i] || 0);
          if (loss) fill = `rgba(179,48,27,${.12 + .55 * loss / KNOBS.LV_DUMP})`;
        } else if (mode === "garbage") {
          const a = anchorOf(world, i);
          const h = world.infrastructure?.refuse?.homes.get(a);
          const missed = h ? h.served < h.residents : world.occupants[a] > 0;
          if (proposed && preview.delivery.has(i)) fill = "rgba(230,200,111,.62)";
          else if (proposed && preview.reach?.has(i)) fill = "rgba(64,209,188,.72)";
          else if (world.zone[i] === ZONE.R && missed) fill = "rgba(239,157,44,.65)";
          else if (world.infrastructure?.covers.garbage[i]) fill = "rgba(22,159,159,.52)";
        } else if (mode === "doctor" || mode === "hospital") fill = world.infrastructure?.covers[mode][i] ? "rgba(40,140,155,0.35)" : null;
        else if (mode === "lv") fill = `rgba(96,132,84,${(world.lv[i] / 100) * 0.65})`;
        else if (mode === "pol") fill = world.pol[i] > 2 ? `rgba(128,72,40,${(world.pol[i] / 100) * 0.75})` : null;
        else if (mode === "crime") fill = world.crime[i] > 5 ? `rgba(150,50,70,${(world.crime[i] / 100) * 0.75})` : world.policeCov[i] ? "rgba(60,110,138,0.18)" : null;
        else if (mode === "dread") fill = world.dread[i] > 2 ? `rgba(110,40,70,${(world.dread[i] / 100) * 0.7})` : null;
        else if (mode === "watch") fill = world.camCov[i] ? `rgba(70,120,150,${(world.camCov[i] / 100) * 0.75})` : null;
        // Knowledge and culture (SPEC §9e): the class the tile is under — a Library or Gallery's reach light, a University's or Amphitheater's deep.
        else if (mode === "knowledge") fill = world.knowledge[i] ? (world.knowledge[i] === 2 ? "rgba(60,80,170,0.5)" : "rgba(60,80,170,0.26)") : null;
        else if (mode === "culture") fill = world.culture[i] ? (world.culture[i] === 2 ? "rgba(170,90,40,0.5)" : "rgba(170,90,40,0.26)") : null;
        else if (mode === "use") fill = world.use[i] && (world.zone[i] !== ZONE.NONE || world.road[i] !== ROAD.NONE || world.footpath[i] || world.rail[i]) ? useTint(world.use[i]) : null; // exact category is named on the card; each saved code has one stable tint
        else if (mode === "access") {
          // The number the RULE reads, not the tile's own: fields.siteRoadDist
          // asks the whole footprint, so every tile of a block paints the one
          // distance that decides whether the building is served.
          //
          // The greens are REACH and are painted everywhere, so a player can
          // see where a road would let them build before they zone. The red is
          // a REFUSAL and is painted only where something is actually asking —
          // a lot, a civic, a platform. On open country "no road within 3" is
          // not a complaint, it is countryside, and a first draft that washed
          // four fifths of a young map in warning red said so at the top of
          // its voice.
          const distance = siteRoadDist(world, i, accessSeen(world));
          const d=world._hasFootpaths && !world.zone[i] && !world.civic[i] && !world.rail[i] && world.terrain[i]!==TERRAIN.WATER ? Math.min(distance,world.walkDist[i]) : distance;
          fill = d === 0 ? null
            : d <= KNOBS.ROAD_REACH ? ACCESS_BAND[Math.min(d, ACCESS_BAND.length) - 1]
            : asksAccess(world, i) || groundStationAt(world,i) ? ACCESS_RED
            : null;
        }
        else if (mode === "score" && world.zone[i] !== ZONE.NONE) {
          const s = lotScore(world, i).score;
          fill = s >= 0 ? `rgba(80,110,150,${Math.min(1, s * 2) * 0.6 + 0.08})` : `rgba(170,70,60,${Math.min(1, -s * 2) * 0.6 + 0.08})`;
        }
        if (!fill) continue;
        const [sx, sy] = projectTile(tx, ty);
        ctx.fillStyle = fill;
        diamond(sx, sy);
        ctx.fill();
      }
    }
    // The camera itself is a ring, not a brighter blue — the same rule the
    // open-file ring below follows: signal by SHAPE, so the tile a camera
    // stands on is findable inside its own blanket of cover.
    if (mode === "watch") {
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(220,240,255,0.9)";
      for (let ty = range.y0; ty <= range.y1; ty++) {
        for (let tx = range.x0; tx <= range.x1; tx++) {
          if (!world.cam[ty * world.w + tx]) continue;
          const [sx, sy] = projectTile(tx, ty);
          diamond(sx, sy);
          ctx.stroke();
        }
      }
    }
    // An open file is a ring, not a brighter red — signal by shape, so it reads on a hot tenement row too.
    if (mode === "crime" && world.events && world.events.files) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255,240,220,0.9)";
      for (const f of world.events.files) {
        if (f.until <= world.tick) continue;
        const tx = f.tile % world.w;
        const ty = (f.tile / world.w) | 0;
        if (tx < range.x0 || tx > range.x1 || ty < range.y0 || ty > range.y1) continue;
        const [sx, sy] = projectTile(tx, ty);
        diamond(sx, sy);
        ctx.stroke();
      }
    }
  }

  const paper = { "(": "v" }, pinnedPaper = { "(": "V" };
  const bodyH = 21, bubbleH = bodyH + 3;

  // Try the speaker's head, the space above a neighbour, and the free
  // edges of already-placed boxes. In a tight crowd leave a clear channel
  // in the middle for the faces and leaders. Never overprint another voice.
  function placeBubble(s, width, boxes, heads) {
    const centre = Math.floor(width / 2), step = bubbleH + 3;
    const atTop = s.y < bubbleH - 1;
    const nearby = heads.filter(h => Math.abs(h.x - s.x) < 120 && Math.abs(h.y - s.y) < 80);
    const mid = Math.round(nearby.reduce((x, h) => x + h.x, 0) / nearby.length);
    const spread = !atTop && !s.pinned && nearby.length >= 3 && mid >= width + 20 && canvas.width - mid >= width + 20;
    const columns = spread ? [mid - width - 20, mid + 20] : [s.x - centre, s.x - width + 7, s.x - 6, s.x - width - 10, s.x + 10];
    if (spread && s.x > mid) columns.reverse();
    let best = null;
    for (const below of [false, true]) {
      const rows = below ? [s.y] : heads.map(h => h.y - bubbleH + 1);
      for (const b of boxes) rows.push(b.top + (below ? step : -step));
      for (const top of rows) {
        if (top < 0 || top + bubbleH > canvas.height) continue;
        const tipY = below ? top : top + bubbleH - 1;
        if (below ? tipY < s.y : tipY > s.y) continue;
        const rise = Math.abs(tipY - s.y) + (below && !atTop ? 100 : 0);
        if (best && rise >= best.score) continue;
        for (let index = 0; index < columns.length; index++) {
          const left = Math.max(0, Math.min(canvas.width - width, columns[index]));
          const right = left + width;
          if (boxes.some(b => left < b.right + 4 && right + 4 > b.left && top < b.top + step && top + step > b.top)) continue;
          const tip = Math.min(width - 1, Math.max(0, s.x - left));
          let score = rise + index * (spread ? 25 : 8);
          // Keep ears and faces free. At an edge the pin takes priority.
          if (!atTop && !s.pinned && heads.some(h =>
            h.x + h.radius > left && h.x - h.radius < right && h.y < top + bubbleH - 1 && h.feet > top)) score += 160;
          if (!best || score < best.score) best = { left, right, top, tip, tipY, below, score, s };
          if (!score) return best;
        }
      }
    }
    return best;
  }

  /** Needs use fixed screen-space type, attached above the scaled head. */
  function drawBubbles(list, pinnedCitizen = null) {
    const speaking = [];
    for (const w of list || []) {
      if (!w.need || w.citizen == null || w.parkJoy != null || workElevations.get(w)===null) continue;
      const c = world.byId?.get(w.citizen);
      if (!c) continue;
      const { tx,ty,dy } = walkerGround(w);
      const [px, py] = projectTile(tx,ty);
      const person = bodyOf(w);
      const height = Math.max(19, Math.round((person.anchor[1]+1) * stature(w) * view.zoom));
      const feet = (py + HALF_H + dy - view.top) * view.zoom;
      const x = Math.round((px - view.left) * view.zoom);
      const y = Math.round(feet - height) - 5;
      speaking.push({
        id: w.id, pinned: w.citizen === pinnedCitizen,
        text: needLine(world, c, { code: w.need }), count: 1,
        x: Math.max(0, Math.min(canvas.width - 1, x)), y: Math.max(0, Math.min(canvas.height - 1, y)),
        radius: Math.ceil(person.w * stature(w) * view.zoom / 2), feet,
      });
    }
    if (!speaking.length || canvas.width < 16 || canvas.height < bubbleH) return 0;
    // Read repeated lines in the same crowd once. Pin first, then stable
    // ids so that walkers passing each other don't trade places each frame.
    speaking.sort((a, b) => b.pinned - a.pinned || a.id - b.id);
    const voices = [], boxes = [];
    for (const s of speaking) {
      const shared = voices.find(v => v.text === s.text && Math.abs(v.x - s.x) < 120 && Math.abs(v.y - s.y) < 56);
      if (shared) shared.count++;
      else voices.push(s);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = '600 12px "Segoe UI", sans-serif';
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = "#2A2620";
    for (const s of voices) {
      if (s.count > 1) s.text += `  ×${s.count}`;
      let tw = textWidths.get(s.text);
      if (tw == null) { tw = Math.ceil(ctx.measureText(s.text).width); textWidths.set(s.text, tw); }
      const box = placeBubble(s, Math.min(canvas.width, tw + 14), boxes, speaking);
      if (box) boxes.push(box);
    }
    // Paint leaders under all the paper. Unshifted tails need no stroke.
    for (const { left, tip, tipY, s } of boxes) {
      if (tipY === s.y && left + tip === s.x) continue;
      ctx.beginPath();
      ctx.moveTo(left + tip + 0.5, tipY + 0.5);
      ctx.lineTo(s.x + 0.5, s.y + 0.5);
      ctx.strokeStyle = "#2A2620"; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = "#FFE6B1"; ctx.lineWidth = 1; ctx.stroke();
    }
    for (const { left, right, top, tip, below, s } of boxes) {
      const sprite = art.bubble(right - left, bodyH, tip, below ? "top" : "bottom");
      ctx.drawImage(raster(sprite, s.pinned ? pinnedPaper : paper), left, top);
      ctx.fillText(s.text, left + 7, top + (below ? 6 : 3), right - left - 14);
    }
    return boxes.length;
  }

  // ---- the frame ---------------------------------------------------------------------------
  function draw(camera, hover, walkers, overlays, dt = 1 / 60, tool = null, ambientDt = null, monthFraction = 0) {
    frame++;
    clock += dt;
    // The game supplies a separate pause-aware clock. A zero step keeps
    // the scene frozen. Static map renders can omit this layer altogether.
    if (ambientDt != null) {
      const time = reducedMotion?.matches ? 0 : ambientDt;
      drift += time;
      const now=streetTime(world,monthFraction);
      railway().update(time,reducedMotion?.matches ? undefined : now);
      if (!street) street = createStreetLife(world, rail.crossing);
      else if (dirty) street.refresh();
      freightTime=reducedMotion?.matches ? 0 : monthFraction;
      emergency=responding(world,freightTime);
      street.update(time,emergency,now);
    }
    if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) resize();
    computeView(camera);
    const coverage = !!KNOBS.UTILITIES[tool] || ["farm", "sanitation", "garbage", "delivery", "warehouse", "fire", "police", "doctor", "hospital", "tree", "park", "largePark", "pond", "decoFountain"].includes(tool);
    const streetVisible = ambientDt != null && (!overlays || overlays === "off") && !coverage;
    // Surface wear is part of the street view. Static maps and analytical
    // layers retain the exact road and crossing colours from the legend.
    const amount = sky ? sky.night : duskAmount;
    const mixed = !!sky && amount>0 && amount<1;
    // Only the two authored endpoints enter the tint, sprite and shadow
    // caches. The continuous fraction belongs to the final composite.
    if (dirty || viewChanged() || G.weathered!==streetVisible) rebuildGround(streetVisible);
    const z = view.zoom;
    const S = hiScaleFor(z);
    const base = { z, tx: -Math.round(view.left * z), ty: -Math.round(view.top * z) };
    if (sky?.prepare == null || !streetVisible || view.fit) prepare=null;
    else if (prepare?.light!==sky.prepare || prepare.scale!==S)
      prepare={light:sky.prepare,scale:S,done:new WeakSet()};
    nextBuilding=null;

    // Read the walkers once. The train, car, steam and pedestrian clocks
    // have already advanced, so both paintings show the very same moment.
    const people = view.fit ? walkers?.pens?.() || [] : walkers?.list() || [];
    const pass = light => {
      palette(light);
      if (view.fit) {
        // A survey lasts until a month, edit, resize or layer change.
        // Keep the two lighting endpoints at screen size. The simulation
        // and daylight clock still run on every frame above.
        const mode = coverage && overlays !== "health" ? tool : overlays;
        if (G.mode !== mode) { G.mode = mode; G.frames = null; }
        const frames = G.frames ||= [];
        const slot = light === 1 ? 1 : 0;
        if (frames[slot]?.light !== light) {
          paintView(groundPlate(light),base,S,people,null,overlays,tool,coverage,false,null);
          const image = document.createElement("canvas");
          image.width = canvas.width;
          image.height = canvas.height;
          image.getContext("2d").drawImage(canvas,0,0);
          frames[slot] = {light,image};
        } else ctx.drawImage(frames[slot].image,0,0);
        return [];
      }
      return paintView(groundPlate(light),base,S,people,hover,overlays,tool,coverage,streetVisible,ambientDt);
    };
    const list = pass(mixed ? 0 : amount);
    if (mixed) {
      dayFrame ||= document.createElement("canvas");
      if (dayFrame.width!==canvas.width || dayFrame.height!==canvas.height) {
        dayFrame.width=canvas.width;
        dayFrame.height=canvas.height;
      }
      dayFrame.getContext("2d").drawImage(canvas,0,0);
      pass(1);
      ctx.globalAlpha=1-amount;
      ctx.drawImage(dayFrame,0,0);
      ctx.globalAlpha=1;
      if (streetVisible) colourSky(ctx,canvas.width,canvas.height,sky);
    } else if (dayFrame) {
      dayFrame=null;
      // Let the extra full-resolution plate go during long steady phases.
      const other=amount===1 ? 0 : 1;
      const unused=G.plates.get(other);
      if (unused) {
        unused.width=unused.height=1;
        G.plates.delete(other);
      }
    }
    // Horn onsets and text belong to the frame, never to either painting.
    if (z >= 1 && !view.fit) {
      drawSignals(base, streetVisible);
      drawBubbles(list, hover?.pinnedCitizen);
    }
    if (prepare && ambientDt>0) prepareLighting();
  }

  function paintView(plate, base, S, people, hover, overlays, tool, coverage, streetVisible, ambientDt) {
    const {z}=base;
    const { turns } = view;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = view.fit ? "#153d38" : duskBackground(BG, duskAmount);
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = z < 1;
    ctx.imageSmoothingQuality = z < .5 ? "medium" : "low";
    // Projection space → device: scale by zoom, translate by the view's top-left.
    ctx.setTransform(z, 0, 0, z, base.tx, base.ty);
    if (view.fit) {
      // Keep the boundary legible after dark. Lay the line under the
      // ground so roofs and trees at the edge can still overlap it.
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(...toScreen(world.w, 0));
      ctx.lineTo(...toScreen(world.w, world.h));
      ctx.lineTo(...toScreen(0, world.h));
      ctx.closePath();
      ctx.lineWidth = 2.5 / z;
      ctx.strokeStyle = "#d8b673";
      ctx.stroke();
    }

    // Water, cycling, under the transparent holes in the ground layer.
    const waterSprite = art.ground("water");
    const waterTint = waterTints[Math.floor(clock * 4) % 6];
    const vl = view.left - TILE_W, vt = view.top - TILE_H, vr = view.left + view.w + TILE_W, vb = view.top + view.h + TILE_H;
    if (G.S >= 1) for (const [sx, sy] of water) if (sx > vl && sx < vr && sy > vt && sy < vb) blitScaled(ctx, base, S, waterSprite, sx - HALF_W, sy, waterTint, true);
    // The ground layer was built at G.S device px per projection px (needsRebuild remakes it when the detail scale changes).
    ctx.setTransform(z / G.S, 0, 0, z / G.S, base.tx, base.ty);
    ctx.drawImage(plate, G.left * G.S, G.top * G.S);
    // Paint the proposed finish beneath the same trees, shadows and light
    // as the finished tile. The cost plan has already skipped blocked land.
    const brush=hover?.drag;
    if ((brush?.surface || brush?.path) && !brush.refused) {
      if (G.draft?.tiles!==brush.tiles || G.draft?.surface!==brush.surface)
        G.draft=pathPreview(world,brush);
      const draft=G.draft;
      function preview(i,selected) {
        const [sx,sy]=projectTile(i%world.w, Math.floor(i/world.w));
        if (sx<=vl || sx>=vr || sy<=vt || sy>=vb) return;
        if (selected && brush.surface) {
          ctx.globalAlpha=world.footpath[i] ? 1 : .88;
          blitScaled(ctx,base,S,paintedGround(i,brush.surface),sx-HALF_W,sy,null,true);
        }
        if (brush.path || world.footpath[i]) {
          ctx.globalAlpha=selected ? .93 : 1;
          blitScaled(ctx,base,S,pathTile(world,i,turns,draft).sprite,sx-HALF_W,sy,null,true);
        }
      }
      for (const i of draft.selected) preview(i,true);
      for (const i of draft.adjacent) preview(i,false);
      ctx.globalAlpha=1;
    } else G.draft=null;
    ctx.setTransform(z, 0, 0, z, base.tx, base.ty);

    const range = tileRange(view);
    const service=tool==="fire" || tool==="police";
    const cargo=tool==="delivery" || tool==="warehouse";
    const network=KNOBS.UTILITIES[tool]?.service ||
      (!coverage && (overlays==="water" || overlays==="power") && overlays);
    if (network) drawUtilities(ctx,world,network,range,projectTile,diamond,z,tool,hover?.ghost);
    else if (overlays === "health") drawOverlay("health", range);
    else if (cargo || hover?.goods) {
      drawGoods(ctx,world,hover?.goods,cargo ? tool : null,base,projectTile);
    }
    else if (service || hover?.response) {
      drawResponse(ctx,world,hover?.response,service ? tool : null,base,projectTile);
    }
    else if (coverage) {
      if (!GREENERY[tool]) drawOverlay(tool, range, hover?.ghost);
    }
    else if (overlays && overlays !== "off") drawOverlay(overlays, range);

    // Everything that stands or moves, in the one order.
    const items = [];
    const fittings = [];
    if (streetVisible || (view.fit && G.weathered)) {
      // Cool the ground in the evening before the lamps and windows are lit.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = .19 + (view.fit ? .11 : .29) * duskAmount;
      ctx.fillStyle = duskAmount ? "#131318" : "#433727";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
      ctx.setTransform(z, 0, 0, z, base.tx, base.ty);
    }
    showTrains = streetVisible;
    if (streetVisible || (ambientDt != null && tool === "garbage")) {
      street.append(items, range, art.hires ? S : 1, duskAmount > .35, shadowsOn, !streetVisible, turns);
    }
    if (ambientDt!=null && (streetVisible || service) && emergency.length) {
      appendResponses(items,world,emergency,art.hires ? S : 1,turns,duskAmount>.35,drift,reducedMotion?.matches);
    }
    if (showTrains) rail.append(items, range, art.hires ? S : 1, duskAmount > .35, shadowsOn, turns);
    const docks=ambientDt!=null && (streetVisible || cargo) && world.goods.runs.length
      ? appendGoods(items,world,range,art.hires ? S : 1,turns,duskAmount>.35,freightTime) : null;
    const parking=parkedAt(world,freightTime,range);
    const scenes=streetVisible && !reducedMotion?.matches && !view.fit
      ? accidentScenes(items,world,range,turns,art.hires?S:1,freightTime,duskAmount>.35) : null;
    const fixedStart = items.length;
    const placed=[], seated=new Set(), detail=art.hires ? S : 1;
    function furnish(kind,at,preview=false,person=null) {
      const phase=person ? (reducedMotion?.matches ? (person.reading.resting ? 5 : 2) : person.reading.phase) :
        kind==="fountain" && !reducedMotion?.matches ? (Math.floor(drift*9)+at.i)%12 : 0;
      const reader=person ? residentSprite(world,person,detail,"still",bodyOf(person)) : null;
      const facing=viewFacing(at.facing,turns);
      const sprite=art.decoration(kind,facing,detail,phase,reader);
      items.push({sprite,tx:at.tx-.5,ty:at.ty-.5,kind:"walker",ambientScale:detail,
        liftY:0,walker:person,preview,alpha:preview ? .8 : undefined,plaza:kind,facing});
    }
    if (streetVisible && z>=.5) for (const {tx,ty} of G.plazaLamps) {
      const post=streetMarker("lamp",tx,ty,art.hires ? S : 1,duskAmount>.35);
      post.lights=1;
      items.push(post);
      fittings.push(post);
    }
    const smoke = turns ? [] : items;
    // A 9×9 tip spans 576×288 projection pixels. Its back corner can
    // leave the normal culling window while most of the yard is on screen.
    clearWorkActors();
    let monument;
    if (world.greatWork) {
      const {site,stage}=world.greatWork;
      const tx=site%world.w, ty=Math.floor(site/world.w), side=CIVIC_SIDE.greatWork;
      if (tx+side>range.x0 && ty+side>range.y0 && tx<=range.x1 && ty<=range.y1) {
        const sprite=buildingView(art.civic("greatWork",side,stage),turns);
        monument=sprite;
        items.push({sprite,tx,ty,kind:"building",monument:true});
        if (streetVisible && view.zoom>=1) appendCrew(items,world,art,
          (person,at,pose)=>figure(person,at,S,pose),drift,reducedMotion?.matches);
      }
    }
    // A large facility can still be on screen after its anchor leaves
    // the tile scan. Draw from the same site list used by the meters.
    if (world.utilities) for (const site of world.utilities.sites.values()) {
      const {anchor,side,kind,active}=site;
      const tx=anchor%world.w, ty=Math.floor(anchor/world.w);
      if (tx+side<=range.x0 || ty+side<=range.y0 || tx>range.x1 || ty>range.y1) continue;
      const standing=art.civic(kind,side,world.variant[anchor]);
      const at={tx,ty,kind:"building",source:site};
      if (streetVisible && active && kind==="wind" && !reducedMotion?.matches) {
        const {tower,rotor,behind}=windGenerator(standing,drift+world.variant[anchor]*.31,turns);
        const mast={...at,sprite:tower}, fan={...at,sprite:rotor,alpha:1};
        if (behind) items.push(fan,mast);
        else items.push(mast,fan);
      } else items.push({...at,sprite:buildingView(standing,turns)});
      if (active && streetVisible && KNOBS.UTILITIES[kind].pollution && !reducedMotion?.matches)
        street.steam(smoke,standing,anchor,tx,ty,art.hires ? S : 1,turns);
    }
    const dumps = world.infrastructure?.refuse?.dumps;
    if (dumps) for (const a of dumps.keys()) {
      const side = civicSideOf(world, a), tx = a % world.w, ty = Math.floor(a / world.w);
      if (tx + side <= range.x0 || ty + side <= range.y0 || tx > range.x1 || ty > range.y1) continue;
      const sprite = art.civic("sanitation", side, world.variant[a]);
      items.push({ sprite:buildingView(sprite,turns), tx, ty, kind:"building" });
      if (streetVisible) street.steam(smoke, sprite, a, tx, ty, art.hires ? S : 1, turns);
    }
    for (const a of warehouses) {
      const tx=a%world.w, ty=Math.floor(a/world.w);
      if (tx+9<=range.x0 || ty+9<=range.y0 || tx>range.x1 || ty>range.y1) continue;
      const sprite=parking?.get(a) || art.civic("warehouse",9,world.variant[a]);
      items.push({sprite:buildingView(sprite,turns),tx,ty,kind:"building"});
    }
    appendMarkets(items, world, art, markets, range, turns, people,
      w => figure(w, walkerGround(w), S, residentPose(w,reducedMotion?.matches)));
    // A close view can clip the anchor while the switches remain visible.
    for (const [a,{facing,width,height}] of railway().yards()) {
      const tx=a%world.w, ty=Math.floor(a/world.w);
      if (tx+width<=range.x0 || ty+height<=range.y0 || tx>range.x1 || ty>range.y1) continue;
      const sprite=art.civic(KIND_OF_CIVIC[world.civic[a]],CIVIC_SIDE.railYard);
      items.push({sprite:buildingView(sprite,turns+facing),tx,ty,kind:"building"});
      if (showTrains && rail.passing(a)) {
        const wing=yardFront(sprite,turns+facing);
        if (wing) items.push({sprite:wing,tx,ty,kind:"building",alpha:1,z:Z_BUILDING+3});
      }
      if ((streetVisible && street.passing(a)) || docks?.has(a)) {
        const crane=yardFront(sprite,turns+facing,true);
        if (crane) items.push({sprite:crane,tx,ty,kind:"building",alpha:1,z:Z_BUILDING+6});
      }
    }
    const steam = new Map();
    if (ambientDt!=null) for (const v of emergency) {
      if (v.r.kind==="fire" && v.steam) steam.set(v.r.target,v.steam);
    }
    const blink = Math.floor(clock * 1.5) & 1;
    const changes=hover?.drag?.boulevards;
    // Extending a single strip can reshape an entire approach without
    // widening a tile or changing the price label.
    const layout=changes && previewLayout(changes);
    const plan=layout?.patches.size ? layout : null;
    const pavement=plan?.wide || G.wide;
    const tapers=plan?.tapers || G.tapers;
    for (let ty = range.y0; ty <= range.y1; ty++) {
      for (let tx = range.x0; tx <= range.x1; tx++) {
        const [sx, sy] = projectTile(tx, ty);
        const i = ty * world.w + tx;
        if (!range.inside(sx, sy) && !world.big[i] && !world.civic[i] && world.elevated[i]!==2 && !world.groundStation?.[i]) continue;
        if (world.decoration[i] && !world.flooded[i] && !view.fit) placed.push(i);
        if (world.elevated[i]) {
          const station=elevatedAnchor(world,i);
          if (station===i) {
            const axis=deckAxis(elevatedAxis(world,i),turns);
            // Pull the footprint to exactly the same key as the cars.
            const at={tx:tx-1,ty:ty-1,kind:"building",keyAt:[tx,ty],footprint:[1,1]};
            items.push({...at,sprite:art.elevatedStation(axis),z:ELEVATED_ORDER});
            if (showTrains && rail.onPlatform(i))
              items.push({...at,sprite:art.elevatedStation(axis,true),z:ELEVATED_ORDER+8,alpha:1});
          } else if (station===-1) {
            items.push({tx,ty,kind:"building",sprite:upperTrack(world,i,turns),z:1110});
          }
        }
        if (streetVisible && (world.road[i] === ROAD.ROAD || pavement[i]) && !world.wall[i] && !world.rail[i] && !world.elevated[i] && !world.flooded[i] && !world.cam[i]) {
          const post = streetFitting(tx,ty,roadMask(tx,ty,plan?.roads),art.hires ? S : 1,duskAmount > .35,
            pavement[i],pavement[i] && branchPair(world,pavement,i));
          const blocked=stripKerbs.get(i);
          const side=post && blocked && ((post.ty<ty ? 1 : post.ty>ty ? 4 : 0) | (post.tx>tx ? 2 : post.tx<tx ? 8 : 0));
          if (post && !(blocked & side)) {
            const taper=tapers.get(i);
            if (taper) {
              const [dx,dy]=followKerb(taper,post.tx-tx,post.ty-ty);
              post.tx=tx+dx; post.ty=ty+dy;
            }
            items.push(post); fittings.push(post);
          }
        }
        if (streetVisible && view.zoom>=1 && marked(world,i)) {
          const scale=art.hires ? S : 1;
          const sprite=walkSignal(!!world.byId.size && walkLight(streetTime(world,freightTime)),scale);
          items.push({tx:tx-.41,ty:ty+.32,kind:"walker",sprite,ambientScale:scale,liftY:0});
        }
        if (streetVisible && world.road[i] && world.rail[i] && !world.flooded[i]) {
          const band=section(world,i,G.wide[i]);
          if (i===band[0]) {
            const shut=rail.crossing(i);
            const t=streetTime(world,freightTime);
            const old=gateMotion.get(i);
            const elapsed=old ? t-old.t : Infinity;
            const f=reducedMotion?.matches || elapsed<0 ? 1 : Math.min(1,elapsed/.38);
            const progress=shut ? Math.min(1,(old?.p??0)+f) : Math.max(0,(old?.p??1)-f);
            gateMotion.set(i,{p:progress,t});
            const ns=band.length>1 ? band[1]-i===world.w : !!(railMask(tx,ty)&5);
            addGates(items,tx,ty,ns,band.length,art.hires ? S : 1,turns,progress,shut,!!(Math.floor(t*5)&1));
          }
        }
        let standing = null;
        if (world.terrain[i] === TERRAIN.TREE) {
          const v = world.variant[i];
          const nearWater = waterAt(tx + 1, ty) || waterAt(tx - 1, ty) || waterAt(tx, ty + 1) || waterAt(tx, ty - 1);
          standing = art.tree(nearWater && v & 1 ? "willow" : v % 3 === 2 ? "tall" : "round", Math.floor(hash(tx,ty,29)*4));
        } else if (world.tier[i] > 0 && world.zone[i] !== ZONE.NONE) {
          // A block stands on its anchor and its parts stand for nothing (the sprite's footprint keys it; painter.js).
          if (!isPart(world, i)) {
            const fill = (world.zone[i] === ZONE.R ? world.occupants[i] : world.staff[i]) / (capacityOf(world, i) || 1);
            const character = { frontage: Math.floor(3 * hash(tx, ty, world.variant[i])), lit: lightLevel(fill), majority: world.majority[i], seed: i, wear: Math.max(0,wearLevel(buildingAge(world,i))-(policy(world,'cleaners')?1:0)) };
            // A MANSION (SPEC §9f) is an R block by every rule but the picture: its own family, the same lights and mark.
            standing = world.mansion[i] ? art.mansion(world.variant[i], character) : art.building(world.zone[i], world.tier[i], world.variant[i], sideOf(world, i), world.theme[i], character);
          }
        } else if (world.civic[i] === CIVIC.GOVERNOR) standing = art.civic("governor", 3, world.variant[i]);
        else if (world.civic[i] === CIVIC.PARK) standing = art.civic("park", civicSideOf(world, i), world.variant[i]);
        else if (world.civic[i] === CIVIC.LARGE_PARK) standing = art.civic("largePark", civicSideOf(world, i), world.variant[i]);
        else if (world.civic[i] === CIVIC.POND) standing = art.civic("pond", 2);
        else if (world.civic[i] === CIVIC.DECO_FOUNTAIN) {
          // Keep the back walk beneath the spilling water in every view.
          // At survey scale there are no visitors to interleave.
          if (streetVisible) {
            standing = waterGarden("decoFountain",0,"walk");
            items.push({sprite:waterGarden("decoFountain",turns,"basins"),tx,ty,
              kind:"building",z:Z_BUILDING+1+KNOBS.DECO_FOUNTAIN_GUESTS,alpha:1});
          } else standing = art.civic("decoFountain", 3);
        }
        else if (world.civic[i] === CIVIC.ZOO) standing = art.civic("zoo", 3, world.variant[i]);
        else if (world.civic[i] === CIVIC.FIRE) standing = art.civic("fire", civicSideOf(world, i), world.variant[i]);
        else if (world.civic[i] === CIVIC.POLICE) standing = art.civic("police", civicSideOf(world, i), world.variant[i]);
        else if (world.civic[i] === CIVIC.CENTRE) standing = art.civic("centre", civicSideOf(world, i), world.variant[i]);
        else if (world.civic[i] === CIVIC.LIBRARY) standing = art.civic("library", civicSideOf(world, i), world.variant[i]); // knowledge and culture (SPEC §9e)
        else if (world.civic[i] === CIVIC.UNIVERSITY) standing = art.civic("university", civicSideOf(world, i), world.variant[i]);
        else if (world.civic[i] === CIVIC.GALLERY) standing = art.civic("gallery", civicSideOf(world, i), world.variant[i]);
        else if (world.civic[i] === CIVIC.FARM) standing = art.civic("farm", civicSideOf(world, i), world.variant[i]);
        else if (world.civic[i] === CIVIC.DOCTOR) standing = art.civic("doctor", civicSideOf(world, i), world.variant[i]);
        else if (world.civic[i] === CIVIC.HOSPITAL) standing = art.civic("hospital", civicSideOf(world, i), world.variant[i]);
        else if (world.civic[i] === CIVIC.CEMETERY) standing = art.civic("cemetery", civicSideOf(world, i), world.variant[i]);
        else if (world.civic[i] === CIVIC.SANITATION && !dumps?.has(i)) standing = art.civic("sanitation", civicSideOf(world, i), world.variant[i]);
        else if (world.civic[i] === CIVIC.GARBAGE) standing = art.civic("garbage", civicSideOf(world, i), world.variant[i]);
        else if (world.civic[i]===CIVIC.PARKING_STRIP) standing=art.civic("parkingStrip",3);
        else if (world.civic[i]===CIVIC.PARKING || world.civic[i]===CIVIC.PUBLIC_PARKING || world.civic[i]===CIVIC.PARKING_SPOT)
          standing=art.civic(KIND_OF_CIVIC[world.civic[i]],civicSideOf(world,i),world.variant[i]);
        else if (world.civic[i] === CIVIC.DELIVERY) standing = parking?.get(i) || art.civic("delivery",3,world.variant[i]);
        else if (world.civic[i] === CIVIC.AMPHITHEATER) standing = art.civic("amphitheater", civicSideOf(world, i), world.variant[i]);
        else if (world.wall[i]) {
          const alongB = tunnelAxis(world,i) === "ns";
          standing = world.road[i] !== ROAD.NONE || world.rail[i]
            ? art.tunnel(alongB !== !!(turns & 1) ? "ns" : "ew")
            : art.wall(viewMask(wallMask(tx,ty), turns));
        }
        else if (world.groundStation?.[i]) {
          const {anchor,axis}=groundStationAt(world,i);
          items.push({tx:anchor%world.w,ty:Math.floor(anchor/world.w),kind:"building",
            sprite:buildingView(art.groundStation(axis,world.variant[i]),turns)});
        }
        else if (world.rail[i] === 2 && !world.civic[i]) standing = art.station(railAxis(tx, ty), world.variant[i]);
        if (standing) {
          // Let the service colour show through occupied blocks. Keep the
          // yard and depots opaque as landmarks while choosing a site.
          const veil = (service || cargo || hover?.goods?.roads || tool === "garbage" || tool === "sanitation") && world.zone[i] && !world.civic[i];
          if (streetVisible && standing.tags?.includes("windpump")) {
            const {garden, fan} = windpump(standing,drift+world.variant[i]*.31);
            items.push({sprite:buildingView(garden,turns), tx, ty, kind:"building"},
              {sprite:buildingView(fan,turns), tx, ty, kind:"building", alpha:1});
          } else {
            const facing=turns+(motorLots.get(i)||0);
            const sprite = world.wall[i] ? standing : buildingView(standing,facing);
            items.push({ sprite, tx, ty, kind:"building", alpha:veil ? .49 : undefined });
            if ((world.civic[i]===CIVIC.PARKING_STRIP || world.civic[i]===CIVIC.PUBLIC_PARKING) && streetVisible && !veil) {
              const front=parkingFront(standing,facing);
              if (front) items.push({sprite:front,tx,ty,kind:"building",z:Z_BUILDING+2,alpha:1});
            }
          }
        }
        if (streetVisible && standing && world.zone[i] === ZONE.I && world.tier[i] > 0) {
          street.steam(smoke, standing, i, tx, ty, art.hires ? S : 1, turns);
        }
        // A camera is a SECOND push, never a link in the chain above: it stands
        // over a plain road (where no branch fires) and can also share a tile
        // with nothing else the chain draws. Plain `kind: "building"` with no
        // `z` — an explicit z would lift it over every walker unconditionally
        // and throw away the depth result the east-corner mast was designed
        // for. Equal keys fall to paintScene's stable insertion order.
        if (world.cam[i]) {
          // The camera sprite already stands at the screen-right corner.
          // Shift its mast across the tile when that corner faces the median.
          const pair=viewMask(pavement[i]&15,turns);
          // A camera already present on the middle strip moves to the
          // nearest outer sidewalk. Its actual coverage tile stays put.
          const [x,y]=followKerb(viewTaper(tapers.get(i),turns),
            pair===2 ? -.38 : pair===10 ? 1.385 : .385,
            pair===1 ? .38 : pair===5 ? -1.385 : -.385);
          const [dx,dy]=viewVector(x-.385,y+.385,-turns);
          items.push({ sprite: art.camera(world.variant[i] & 1), tx:tx+dx, ty:ty+dy, kind: "building" });
        }
        if (world.burning[i] || steam.has(i)) {
          const item={tx,ty,kind:"building",z:Z_BUILDING+1};
          if (ambientDt==null) {
            items.push({...item,sprite:art.overlay("fire",Math.floor(clock*4)&1),dy:-6});
          } else {
            const scale=art.hires ? S : 1, out=!world.burning[i];
            const sprite=fireEffect(Math.floor(drift*10)+i,scale,out);
            items.push({...item,sprite,ambientScale:scale,liftY:6+4*world.tier[i],
              alpha:out ? .85*steam.get(i) : 1});
          }
        }
        if (i === plazaTile) items.push({ sprite: art.overlay("plaza"), tx, ty, kind: "ground", z: 3, dy: -2 });
        const zk = zots.get(i);
        if (zk && blink) items.push({ sprite: art.zot(zk), tx, ty, kind: "building", z: Z_BUILDING + 2, dy: -(standing ? standing.h - standing.anchor[1] + 14 : 18) });
      }
    }
    // Measure each façade at its anchor in world coordinates, before
    // rotation. The utility layers themselves resolve every tile of a lot.
    const u=world.utilities;
    if (u && (network || (duskAmount && u.power.shortage))) {
      for (let n=fixedStart;n<items.length;n++) {
        const item=items[n];
        if (item.kind!=="building") continue;
        const i=item.ty*world.w+item.tx;
        if (duskAmount && u.need[i] && !u.power.served[i]) item.blackout=true;
        if (network && !item.preview) {
          if (item.source?.service===network) continue;
          item.alpha=(item.alpha ?? 1)*(u.need[i] ? .23 : .46);
        }
      }
    }
    // Cursor, drag ghosts, placement ghost.
    if (hover) {
      if (hover.drag?.tiles && (hover.drag.refused || !(hover.drag.surface || hover.drag.path))) {
        const g = art.overlay("ghost");
        const tint = hover.drag.refused ? RED_TINT : null;
        if (plan) for (const i of plan.patches) {
          const tx=i%world.w, ty=Math.floor(i/world.w);
          const mask=roadMask(tx,ty,plan.roads);
          const sprite=pavement[i] ? wideSprite(i,mask,turns,plan) : art.road(viewMask(mask,turns),false);
          items.push({sprite,tx,ty,kind:"ground",z:2,alpha:.92});
          if (changes.has(i)) {
            const edges=(ty && changes.has(i-world.w) ? 0 : 1) | (tx+1<world.w && changes.has(i+1) ? 0 : 2)
              | (changes.has(i+world.w) ? 0 : 4) | (tx && changes.has(i-1) ? 0 : 8);
            if (edges) items.push({sprite:boulevardRim(viewMask(edges,turns)),tx,ty,kind:"ground",z:3,tint:tint || GATE_OPEN});
          }
        }
        if (hover.drag.elevated && !hover.drag.refused) {
          const candidate=previewTracks(hover.drag.tiles);
          for (const i of hover.drag.tiles) if (!world.elevated[i])
            items.push({sprite:upperTrack(candidate,i,turns),tx:i%world.w,ty:Math.floor(i/world.w),kind:"building",preview:true,z:1112,alpha:.72});
        } else for (const i of hover.drag.tiles) if (!changes?.has(i))
          items.push({ sprite: g, tx: i % world.w, ty: (i / world.w) | 0, kind: "ground", z: 3, tint });
      }
      if (hover.ghost) {
        const gh = hover.ghost;
        const g = art.overlay("ghost");
        const tint = gh.ok ? null : RED_TINT;
        for (let dy = 0; dy < gh.h; dy++) for (let dx = 0; dx < gh.w; dx++) items.push({ sprite: g, tx: gh.tx + dx, ty: gh.ty + dy, kind: "ground", z: 3, tint });
        const facing = gh.yard?.facing ?? gh.facing ?? 0;
        if (gh.ok && gh.strip) {
          for (const i of gh.strip.gates)
            items.push({sprite:art.overlay("cursor"),tx:i%world.w,ty:Math.floor(i/world.w),kind:"ground",z:3,tint:GATE_OPEN});
        } else if (gh.ok && gh.sprite?.tags.includes("parking")) {
          const door=parkingGate(world,gh.tx+gh.ty*world.w,gh.w);
          if (door) {
            const i=door.gate, tx=i%world.w,ty=Math.floor(i/world.w);
            const mask=roadMask(tx,ty) | (1<<facing);
            items.push({sprite:G.wide[i] ? wideSprite(i,mask,turns,G) : art.road(viewMask(mask,turns),false),tx,ty,kind:"ground",z:2});
            items.push({sprite:art.overlay("cursor"),tx,ty,kind:"ground",z:3,tint:GATE_OPEN});
          }
        }
        if (gh.yard && gh.ok) for (const [end,i] of gh.yard.ends.entries()) {
          if (i<0) continue;
          const tx=i%world.w, ty=Math.floor(i/world.w);
          const mask=railMask(tx,ty) | (facing ? (end ? 8 : 2) : (end ? 1 : 4));
          if (world.rail[i]===1 && !world.road[i] && !world.wall[i] && !waterAt(tx,ty))
            items.push({sprite:art.rail(viewMask(mask,turns)),tx,ty,kind:"ground",z:2});
          items.push({sprite:g,tx,ty,kind:"ground",z:3});
        }
        if (gh.ok && gh.yard && gh.sprite?.tags.includes("freightYard")) {
          const drive=freightDrive(world,gh.tx+gh.ty*world.w,gh.w);
          for (const [i,connected] of [[drive.entry,drive.entryOpen],[drive.exit,drive.exitOpen]]) {
            if (i<0) continue;
            const tx=i%world.w, ty=Math.floor(i/world.w);
            const mask=roadMask(tx,ty) | (facing ? 4 : 2);
            if (connected) items.push({sprite:G.wide[i] ? wideSprite(i,mask,turns,G) : art.road(viewMask(mask,turns),false),tx,ty,kind:"ground",z:2});
            items.push({sprite:art.overlay("cursor"),tx,ty,kind:"ground",z:3,tint:connected ? GATE_OPEN : GATE_PENDING});
          }
        }
        if (gh.plaza) {
          if (gh.ok) furnish(gh.kind,plazaPiece(world,gh.tx+gh.ty*world.w,gh.kind),true);
        } else if (gh.elevated) items.push({preview:true,sprite:art.elevatedStation(deckAxis(gh.axis || "ns",turns)),tx:gh.tx,ty:gh.ty,kind:"building",z:ELEVATED_ORDER,alpha:gh.ok ? .75 : .36});
        else if (gh.sprite) items.push({ preview:true, sprite: buildingView(gh.sprite,turns+facing), tx: gh.tx, ty: gh.ty, kind: "building", z: Z_BUILDING + 3, alpha: gh.ok ? 0.55 : 0.3 });
      }
      if (hover.tx != null && hover.tx >= 0 && hover.tx < world.w && hover.ty >= 0 && hover.ty < world.h) {
        // On a tile of an oblong (the zoo, a block) the cursor is keyed as
        // that building, a hair under it (painter.js FOOTPRINTS): keyed as
        // its own tile it would poke through the wall of a block keyed
        // 1.7 cells back, or vanish under the ground it stands on.
        const fp = footprintAt(hover.tx, hover.ty);
        items.push({ sprite: art.overlay("cursor"), tx: hover.tx, ty: hover.ty, kind: "ground", z: fp ? Z_BUILDING - 1 : 4, tint: hover.pinned ? RED_TINT : null, keyAt: fp ? [fp.tx, fp.ty] : undefined, footprint: fp ? [fp.side, fp.height || fp.side] : undefined });
      }
    }
    // Walkers, tents, meeting glyphs.
    const winter = world.events.active.some((e) => e.id === "bearWinter");
    const list = people.filter(w => !w.penSide && !insideStation(w) && !scenes?.has(w.citizen) && !world.patients.has(w.citizen));
    if (scenes?.size) for (const person of scenes.values()) if (person) {
      person.look=art.look(person.id);
      list.push(person);
    }
    const tent = art.overlay("tent");
    for (const cp of world.campers) if (cp.kind !== "scout" && cp.tile >= 0) items.push({sprite:tent, tx:cp.tile % world.w, ty:Math.floor(cp.tile / world.w), kind:"building"});
    const meet = art.overlay("meeting");
    for (const w of list) {
      if (winter && w.species === "bear") continue;
      if (w.tx < range.x0 - 1 || w.tx > range.x1 + 1 || w.ty < range.y0 - 1 || w.ty > range.y1 + 1) continue;
      const pose = residentPose(w,reducedMotion?.matches);
      if (w.tent) {
        if (!world.campers.some(cp => cp.id === w.id)) continue;
        items.push(figure(w,{ tx:Math.floor(w.tx)+.32,ty:Math.floor(w.ty)+.05,dy:0 },S,pose));
        continue;
      }
      const at = walkerGround(w);
      if (w.reading) {
        const seat=plazaLayout(world).benches.get(w.reading.i);
        if (seat && !world.flooded[seat.i]) {
          furnish("bench",seat,false,w);
          seated.add(seat.i);
          continue;
        }
      }
      if (w.parkInside) {
        // The whole garden is one painted sprite. Sort guests directly
        // above its footprint in every view, below the next street.
        const { park, side, slot } = w.visit;
        at.keyAt = [park%world.w, Math.floor(park/world.w)];
        at.footprint = [side,side];
        at.z = Z_BUILDING + 1 + slot;
        if (world.civic[park]===CIVIC.DECO_FOUNTAIN) {
          const [x,y]=viewVector(w.tx-at.keyAt[0]-side/2,w.ty-at.keyAt[1]-side/2,turns);
          if(x+y>=0)at.z+=KNOBS.DECO_FOUNTAIN_GUESTS+1;
        }
        if (monument && park===world.greatWork.site) {
          const x=(w.tx-at.keyAt[0])*16,y=(w.ty-at.keyAt[1])*16;
          // Raised treads intersect the path along the two entrances.
          const lift=x>187 && Math.abs(y-104)<28 ? Math.max(0,207-x)*.6 :
            y>185 && y<200 && Math.abs(x-45.5)<11.5 && world.greatWork.stage>=2 ? (200-y)*8/15 : 0;
          at.dy=-1-lift;
          at.workPosition=[x,y,-at.dy];
        }
        if (w.parkJoy != null) {
          const lift = reducedMotion?.matches ? 0 : Math.round(w.parkJoy*7);
          items.push({ sprite:PARK_HEART, ...at, kind:"walker", z:1000, ambientScale:1.25, liftY:17+lift, alpha:1 });
        }
      }
      items.push(figure(w,at,S,pose));
      if (w.kind === "cart" && w.leg >= 1 && w.companion) {
        const p = { ...w.companion, facing:w.facing };
        items.push(figure(p,{ tx:at.tx+.24,ty:at.ty+.12,dy:at.dy },S,pose));
      }
      if (w.glyph === "meeting" && w.standUntil > 0)
        items.push({ sprite:meet, ...at, kind:"walker", z:1000, dy:at.dy-17 });
      if (w.kind === "predation" && w.bag != null && w.prey) {
        const p = w.prey;
        const spot = { tx:p.tx-.5, ty:p.ty-.5, dy:at.dy };
        // Drop the sack over the same pavement position as its wearer.
        const falling = w.bag < BAG_FALL;
        const u = w.bag / BAG_FALL;
        if (falling) items.push(figure(p,spot,S,"still"));
        items.push({ sprite:art.overlay("sack",falling ? 0 : 1 + (Math.floor(w.bag*8) & 1)),
          ...spot, kind:"walker", z:falling ? 999 : undefined,
          ambientScale:1/stature(w), liftY:-at.dy+(falling ? 15*(1-u*u) : 0) });
      }
    }
    if (placed.length) {
      const {pieces}=plazaLayout(world);
      for (const i of placed) {
        if (seated.has(i)) continue;
        const piece=pieces.get(i);
        furnish(piece.kind,piece);
      }
    }
    // Turn each item about the middle of its own footprint before depth
    // sorting. Street and rail vehicles and chimney smoke were projected
    // with their headings. A cursor has a distinct position and depth key.
    if (turns) {
      for (let i = fixedStart; i < items.length; i++) {
        const item = items[i];
        // The rotated sprite already has view-space dimensions. Recover
        // its world extent to turn the original north corner correctly.
        const [fw,fh]=item.sprite.footprint;
        [item.tx,item.ty] = viewTile(world,item.tx,item.ty,turns,turns&1 ? fh : fw,turns&1 ? fw : fh);
        if (item.keyAt) {
          item.keyAt = viewTile(world,...item.keyAt,turns,...item.footprint);
          if (turns&1) item.footprint=[item.footprint[1],item.footprint[0]];
        }
      }
      for (const puff of smoke) items.push(puff);
    }
    // THE SHADOWS, derived from the very items about to be painted — one
    // place, so anything that stands casts without a second push at each of
    // the twenty call sites above. A solid with boxes throws its sheared
    // rectangle (shadow.js); a citizen, tree or tent gets a contact ellipse;
    // fire, zots, the cursor and the drag ghosts stand on nothing and throw
    // nothing. The PLACEMENT ghost is excluded by its alpha: it is a picture
    // of a building that is not there yet, and a thing that is not there does
    // not put anything on the ground.
    if (shadowsOn) {
      // THE EVENING LENGTHENS THE LIGHT, IT DOES NOT SET IT. A low sun is
      // where a dusk gets its darkness: the palette's floor is pinned by the
      // shadow key's own near-black claim, so the table can only dim a fifth
      // (art/dusk.js), and the rest has to come from the ground — which is
      // exactly where the sun going down puts it. These are MULTIPLIERS on whatever length the owner settles
      // Q1 at, not a second opinion about it. Quantised because art.shadow
      // caches per `k@scale`, and a continuous knob would mint a sprite set
      // per frame.
      const kNow = Math.round(100 * shadowK * (1 + DUSK_K_GAIN * duskAmount)) / 100;
      const castAlpha = Math.min(0.85, shadowAlpha * (1 + DUSK_ALPHA_GAIN * duskAmount));
      const nearAlpha = Math.min(0.85, contactAlpha * (1 + DUSK_ALPHA_GAIN * duskAmount));
      const cast = [], contact = [];
      for (const item of items) {
        if (item.alpha != null) continue;
        if (item.plaza) {
          // Ground the little feet on the flagstones. Three overlapping
          // prints merge into one narrow shadow along the slats or planter.
          // The sprites are already at detail scale, the masks start at 1×.
          const basin=item.plaza==="fountain";
          const width=(basin ? 12 : 6)/item.sprite.w;
          const sprite=art.billboardShadow(item.sprite,{width});
          const alongX=item.facing==="ne" || item.facing==="sw";
          for (const t of basin ? [0] : [-.17,0,.17]) {
            contact.push({sprite,source:item.sprite,width,billboard:true,kind:"ground",
              tx:item.tx+.05+(alongX?t:0),ty:item.ty+.015+(alongX?0:t)});
          }
          continue;
        }
        const mask = art.shadow(item.sprite, { k: kNow, painted:true });
        if (mask) {
          const flat = art.shadow(item.sprite, { k: 0, painted:true }); // at k = 0 this is the same cached sprite: the union pass absorbs it, and the density stays the one a contact patch has at every other k
          cast.push({ ...item, sprite: mask, source: item.sprite, k: kNow, kind: "ground", z: 0, dy: item.dy || 0 });
          if (flat) contact.push({ ...item, sprite: flat, source: item.sprite, k: 0, kind: "ground", z: 0, dy: item.dy || 0 });
          continue;
        }
        const width = billboardWidth(item.sprite) * (item.ratio || 1);
        if (!width) continue;
        const blob = art.billboardShadow(item.sprite, { width });
        if (blob) contact.push({ ...item, sprite: blob, source: item.sprite, billboard: true, width, kind: "ground", z: 0, dy: item.dy || 0 });
      }
      paintShadowPass(cast, base, S, castAlpha);
      paintShadowPass(contact, base, S, nearAlpha);
    }

    lightSidewalks(ctx,base,S,fittings,duskAmount);
    paintScene(items, (sprite, sx, sy, item) => {
      if (item.workPosition) {
        const visible=workActorVisible(monument,...item.workPosition,turns);
        if (item.walker) {
          workElevations.set(item.walker,visible ? item.dy : null);
          if (visible && item.walker.kind==="builder") visibleBuilders.push(item.walker);
        }
        if (!visible) return;
      }
      if (item.alpha != null) ctx.globalAlpha = item.alpha;
      if (item.ambientScale) {
        // Cars and walkers are rasterised at the detail scale. Snap each
        // moving anchor to a device pixel, not a 4px block at close zoom.
        const [x, y] = toScreen(item.tx, item.ty);
        const k = z / item.ambientScale;
        ctx.setTransform(k, 0, 0, k, base.tx + Math.round(x * z), base.ty + Math.round((y + HALF_H - item.liftY) * z));
        const drawing = item.drawing || sprite;
        if (item.drawing) ctx.imageSmoothingEnabled = true;
        ctx.drawImage(raster(drawing, withDusk(item.tint, dusk)), -drawing.anchor[0], -drawing.anchor[1]);
        if (item.drawing) ctx.imageSmoothingEnabled = z < 1;
        if (item.hose) spray(ctx,item,drift);
        if (item.lights && duskAmount) lanternGlass(ctx,item.ambientScale,item.lights,duskAmount);
      } else {
        // A drawing that spans nine tiles stays translucent while siting.
        // Resolve full façade detail only for the built yard.
        const detail = (item.preview && sprite.footprint[0] >= 9) || item.monument ? Math.min(2, S) : S;
        const blackout=item.blackout || (duskAmount && item.source?.active===false);
        blitScaled(ctx, base, detail, sprite, sx, sy + (item.dy || 0),
          blackout ? UNLIT_GLASS : item.tint || null, false, null, !blackout);
        if (sprite.tags?.includes("water-garden") && !item.preview && streetVisible && !reducedMotion?.matches)
          animateGarden(ctx,sprite,sx+sprite.anchor[0],sy+sprite.anchor[1],base,drift,duskAmount);
        if (item.monument && streetVisible && z>=.75 && !reducedMotion?.matches) {
          ctx.setTransform(z,0,0,z,base.tx+(sx+sprite.anchor[0])*z,base.ty+(sy+sprite.anchor[1])*z);
          animateCascade(ctx,sprite,world.greatWork.stage,drift,turns,duskAmount);
        }
      }
      if (item.alpha != null) ctx.globalAlpha = 1;
    });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (streetVisible && mist) drawMist(ctx, view, world.seedNum, drift, duskAmount);
    if (hover) drawNearbyWater(ctx,world,hover,tool,overlays,base,projectTile);
    if (hover?.greenery) drawGreenery(ctx,hover.greenery,base,projectTile);
    if (streetVisible || cargo || tool==="road" || tool==="rail" || tool==="elevatedRail" || tool==="freightYard") drawOutside(ctx,world,base,projectTile);
    return list;
  }

  const sounded=new WeakSet(), struck=new WeakSet();
  function drawSignals(base, streetVisible) {
    const {z}=base;
    if (streetVisible && !reducedMotion?.matches) {
      for (const v of emergency) {
        const crash=v.offender && v.carHit && v.wreck && v.impactTime<=.22;
        if (crash) {
          // The original driver path is shared across preview and tick.
          if (struck.has(v.stop.path)) continue;
          struck.add(v.stop.path);
        } else {
          if (!v.lights || v.offender || v.age>.22 || sounded.has(v.r) ||
              (v.stop.phase!=="pulling" && v.stop.phase!=="chase")) continue;
          sounded.add(v.r);
        }
        const [sx,sy]=toScreen(...viewTile(world,v.tx,v.ty,view.turns));
        const x=base.tx+sx*z, y=base.ty+(sy+HALF_H)*z;
        if (x>=0 && x<canvas.width && y>=0 && y<canvas.height) {
          if (crash) collision(2*x/canvas.width-1);
          else siren(2*x/canvas.width-1,v.stop.fled);
        }
      }
      street.signals(({ tx, ty, cos, sin }, lift, progress, onset) => {
        const [sx, sy] = toScreen(tx, ty);
        const x = base.tx + Math.round(sx * z);
        const y = base.ty + Math.round((sy + HALF_H - lift) * z);
        if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;
        if (onset) honk(2 * x / canvas.width - 1);
        // Keep the type crisp and the tail just over the bonnet, including
        // on a bridge. Resident thoughts take precedence over the burst.
        const horn = hornSprite(progress, z, cos - sin);
        const front = Math.round(8 * z * (cos - sin));
        ctx.drawImage(raster(horn), x + front - horn.anchor[0], y - Math.round(12 * z) - horn.anchor[1]);
      }, view.turns);
    }
  }

  // ---- picking ---------------------------------------------------------------------------------
  function toProjection(sx, sy, camera = null) {
    if (camera) {
      const z = camera.zoom || 1;
      return [sx / z + camera.x - canvas.width / (2 * z), sy / z + camera.y - canvas.height / (2 * z)];
    }
    return [sx / view.zoom + view.left, sy / view.zoom + view.top];
  }
  function pick(sx, sy, camera = null) {
    const [px, py] = toProjection(sx, sy, camera);
    const turns = camera ? camera.turns : view.turns;
    const tile = pickTile(px, py, world.w, world.h);
    return tile && turns ? worldTile(world,...tile,turns) : tile;
  }
  /** The walker under a screen point (its sprite's box), nearest feet first; null if none. */
  function pickWalker(sx, sy, list) {
    if (view.fit) return null;
    const [px, py] = toProjection(sx, sy);
    let best = null;
    let bd = Infinity;
    const walkers=list || [];
    for (const w of visibleBuilders.length ? walkers.concat(visibleBuilders) : walkers) {
      if (w.tent || insideStation(w) || workElevations.get(w)===null) continue;
      const { tx,ty,dy } = walkerGround(w);
      const [nx, ny] = projectTile(tx,ty);
      const fx = nx, fy = ny + HALF_H + dy;
      const k = stature(w);
      if (Math.abs(px-fx) > 11 || py < fy-26 || py > fy+4) continue;
      const sp = bodyOf(w);
      const left = fx - (sp.anchor[0]+1)*k, top = fy - (sp.anchor[1]+2)*k;
      if (px < left - 2 || px > left + (sp.w+2)*k + 2 || py < top - 2 || py > fy + 3) continue;
      const d = Math.abs(px - fx) + Math.abs(py - fy);
      if (d < bd) { bd = d; best = w; }
    }
    return best;
  }

  /** Screen point of a tile's ground centre, for the UI to anchor things. */
  function tileToScreen(tx, ty) {
    const [nx, ny] = projectTile(tx, ty);
    return [(nx - view.left) * view.zoom, (ny + HALF_H - view.top) * view.zoom];
  }

  function invalidate() { dirty = railDirty = true; }
  function setWorld(nw) { clearWorkActors(); drift = 0; world = nw; invalidate(); G = null; street = rail = preview = null; showTrains = false; }

  resize();
  /**
   * Shadows off is the NEUTRAL KNOB: with it false the dynamic pass is the
   * pass that existed before 2026-09-22, blit for blit, which is what makes
   * "the shadows added something and changed nothing" checkable rather than
   * arguable.
   */
  function setShadows(on, opts = {}) {
    shadowsOn = !!on;
    if (opts.k != null) shadowK = opts.k;
    if (opts.alpha != null) shadowAlpha = opts.alpha;
    if (opts.contact != null) contactAlpha = opts.contact;
    dirty = true;
  }

  // Select a palette for one painting. The ground cache checks the light
  // and the number of plates once per frame, before either pass.
  function palette(amount) {
    const a = Math.max(0, Math.min(1, Number(amount) || 0));
    if (a === duskAmount) return;
    duskAmount = a;
    dusk = duskTable(a);
    duskFlat = duskTable(a, true);
  }

  // setDusk remains a fixed-palette control for static renders and tools.
  function setDusk(amount) {
    sky=null;
    palette(amount);
  }
  function setSky(value) { sky=value; }

  return { get rail() { return railway(); }, tripsAt: i => street?.tripsAt(i) || [],
    parkingAt: a => street?.parkingAt(a), parkingSpotFor: i => street?.parkingSpotFor(i) ?? -1,
    draw, drawBubbles, invalidate, pick, pickWalker, resize, setWorld, viewportTiles, tileToScreen, setShadows, get shadows() { return shadowsOn; }, setMist(on) { mist=!!on; }, setDusk, setSky, get dusk() { return sky?.night ?? duskAmount; }, get view() { return view; } };
}
