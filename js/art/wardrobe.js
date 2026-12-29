// Street clothes are fitted to the existing figure. Use the original suit
// layer as a cutting pattern: its ink already stops at hands, tails, wings,
// shells and the leg gaps in each pose. Coordinates below are in base pixels
// measured from the figure, independent of carried items and the padded grid.
import { BUILDS, CITIZEN_DETAILS, citizenSprite } from "./citizens.js";

const navy = "_:;/", teal = "jkl|", wine = ",)~`", tweed = "LMNO";
const chalk = "TUVv", charcoal = "<>?&", ochre = "{}[]", linen = "NRSZ";
const leather = "qrts";

// Eight cuts. Each includes a matching hat and ribbon where applicable.
// The dinner suit supersedes the day clothes without changing the wearer's
// preferred headwear.
const clothes = [
  { cut: "braces", coat: linen, leg: tweed, hat: "cap", felt: tweed, band: navy },
  { cut: "trench", coat: chalk, leg: navy, hat: "fedora", felt: navy, band: wine },
  { cut: "pleats", coat: wine, leg: tweed, hat: "cloche", felt: wine, band: chalk },
  { cut: "knit", coat: teal, leg: navy, hat: null },
  { cut: "overalls", coat: navy, leg: navy, hat: "cap", felt: navy, band: ochre },
  { cut: "frock", coat: teal, leg: charcoal, hat: "cloche", felt: teal, band: wine },
  { cut: "vest", coat: wine, leg: charcoal, hat: "fedora", felt: chalk, band: tweed },
  { cut: "scarf", coat: ochre, leg: navy, hat: null },
];

// Each bolt of cloth has a coordinating lining, hat and trousers.
// Keep suits in charcoal. Their burgundy tie identifies an affluent home.
const bolts = [
  clothes,
  [
    [linen,navy,navy,teal], [tweed,charcoal,tweed,teal],
    [teal,charcoal,teal,chalk], [wine,navy],
    [teal,teal,tweed,wine], [ochre,tweed,tweed,teal],
    [navy,tweed,navy,wine], [teal,tweed],
  ].map(([coat,leg,felt,band],i)=>({cut:clothes[i].cut,coat,leg,felt,band})),
  [
    [chalk,charcoal,teal,chalk], [navy,tweed,charcoal,chalk],
    [navy,charcoal,navy,wine], [ochre,tweed],
    [tweed,tweed,ochre,navy], [wine,navy,wine,chalk],
    [teal,navy,tweed,chalk], [navy,tweed],
  ].map(([coat,leg,felt,band],i)=>({cut:clothes[i].cut,coat,leg,felt,band}))
];
const outfitFor = (info,style) => bolts[info.fabric || 0][style];

// A sack rides above the head, a skunk's raised plume runs over the crown.
// The existing special hat is the centenary event's own silhouette.
export function citizenHat(info, style) {
  if (info.hat && info.age !== "cub") return "centenary";
  if (info.carry === "sack" || info.species === "skunk") return null;
  if (info.age === "cub") return (style === 0 || style === 4) && !["rabbit", "owl"].includes(info.species) ? "cap" : null;
  return clothes[style].hat;
}

function suitPattern(info) {
  if (info.suit) return info;
  const { species, facing, frame, age, look } = info;
  return CITIZEN_DETAILS.get(citizenSprite(species, facing, frame, age, { suit: true, look }));
}

// Light comes from the upper left of the screen. x is measured across the
// jacket from its centre line, positive toward the leading arm. 'lit' is
// consequently different for westbound and eastbound people.
function bodice(cut, cloth, x, y, half, lit, front, scale) {
  const a = Math.abs(x), seam = front ? x - .32 : x;
  const v = Math.abs(seam);
  const level = lit ? 2 : 1;
  const sleeve = a >= half && y < 3;
  const high = scale === 4;
  const button = (u, k) => Math.abs(u) < .28 && Math.abs(k) < .27;

  // Forearms remain bare. The cuffs are picked out at close range.
  if (sleeve) {
    const shirt = cut === "overalls" || cut === "vest" || cut === "braces";
    const wool = shirt ? linen : cloth;
    if (scale > 1 && y > 2.55) return shirt ? "S" : cut === "suit" ? "(" : wool[0];
    if (high && y > 1.6 && y < 1.95) return wool[0];
    if (high && y > 2.16 && a - half > .9) return wool[1];
    if (high && a - half < .3) return wool[0];
    return wool[y < .5 && lit ? 3 : level];
  }

  if (cut === "overalls" || cut === "braces") {
    const bib = cut === "overalls";
    const webbing = bib ? cloth : wine;
    const strap = front ? half * .64 : Math.abs(.63 * half - y * .77);
    if (Math.abs(a - strap) < .43 && y < (bib ? 2 : 3.35)) {
      if (scale > 1 && Math.abs(y - (bib ? 1.45 : 3)) < .27) return "]";
      return webbing[lit ? 2 : 1];
    }
    if (y > (bib ? 1.7 : 3.3)) {
      if (!bib) return front && v < .5 && y < 4.1 ? "]" : "r";
      if (front && v < 1.3 && y < 3.5) return cloth[y < 2.3 || v > 1.05 ? 3 : 2];
      return cloth[level];
    }
    if (front && v < .25 && y > 1 && scale > 1) return "Q";
    if (y < .65 && v < 1.2) return "Z";
    return (bib ? linen : cloth)[lit ? 3 : 2];
  }

  if (cut === "knit" || cut === "scarf") {
    if (cut === "scarf") {
      if (y < 1 || front && x < -.3 && x > -1.35 && y < 3.5) {
        return high && (y > 3.1 || Math.abs(y - .55) < .14) ? "V" : wine[level];
      }
    } else {
      if (y < .6) return cloth[0];
      // A single large argyle diamond on the front of the pullover.
      if (front) {
        const d = v + Math.abs(y - 1.95) * .88;
        if (d < .85) return "V";
        if (d < 1.5) return cloth[1];
        if (high && d < 1.72) return cloth[3];
      }
    }
    if (y > 3.5) return cloth[high && a % .5 < .2 ? 0 : 1];
    return cloth[level];
  }

  if (cut === "pleats" || cut === "frock") {
    if (y < 1.05 && v < 1.65 && (!front || v > .22) && (!high || y + Math.abs(v - .85) * .46 < 1.08)) return "v";
    if (y > 3.1 && y < 3.95) return front && v < .56 ? "]" : high && y < 3.4 ? cloth[2] : cloth[0];
    if (front && cut === "frock" && (button(v - .72, 1.4) || button(v - .72, 2.55))) return "]";
    if (front && cut === "pleats" && button(seam, 1.15)) return "]";
    if (high && v < .19 && y < 3.1) return cloth[0];
    if (a > half - .4 && y > 1.6 && y < 3.1) return cloth[0];
    return cloth[level];
  }

  // Tailor's lapels, a folded square, brass buttons and a belted raincoat.
  if (!front) {
    if (y < .65 && a < half * .86) return cloth[0];
    if (cut === "trench" && (y > 3.1 && y < 3.9 || y > 1.15 && y < 1.45)) return "U";
    return high && a < .15 ? cloth[0] : cloth[level];
  }
  const suit = cut === "suit";
  if (cut === "trench" && y > 3.1 && y < 3.95) return v < .5 ? "]" : "T";
  if (y < 2.65) {
    if (suit && v < (y < .72 ? .6 : .4)) return high && y < .3 ? "~" : "A";
    if (cut === "trench" && v < .42 && y < 1.95) return "k";
    if (cut === "vest" && y < 1 && v < 1.12) return v < .3 ? "]" : "_";
    const lapel = Math.min(half - .55, 1.92) * Math.max(0, 1 - y / 2.8);
    if (v < lapel) return suit ? "(" : "v";
    if (v < lapel + .52) return high && y > .98 && y < 1.3 ? cloth[0] : cut === "trench" ? "U" : cloth[3];
  }
  if (high && seam < -.75 && seam > -1.65 && Math.abs(y - 1.95) < .22) return suit ? "Z" : cloth[0];
  if (cut === "vest" && high && seam > .25 && seam < 1.9 && Math.abs(y - 3.5 + (seam - .75) ** 2) < .15) return "]";
  if (button(v - (cut === "trench" ? .85 : 0), 2.88) || button(seam, 3.95)) return "]";
  if (high && a > .95 && a < half - .1 && y > 3.93 && y < 4.25) return cloth[0];
  if (high && v < .18) return cloth[0];
  return cloth[level];
}

// School clothes have two rows between chin and shorts. Use a sailor
// collar, piping, a central neckerchief or straps instead of shrinking an
// adult lapel until all the distinguishing details blend together.
function schoolClothes(cut, cloth, pants, x, y, lit, front, scale) {
  const a = Math.abs(x);
  const bib = cut === "braces" || cut === "overalls";
  const suit = cut === "suit";
  if (y >= 2) return pants[lit ? 2 : 1];
  if (a > 2) return cloth[lit ? 2 : 1];
  if (bib) {
    if (Math.abs(a - 1.18) < .4 || y > 1.3) return pants[lit ? 2 : 1];
    return "v";
  }
  const edge = front ? Math.abs(a + y - 1.6) : Math.abs(y - .82);
  if (front && a < .55) return suit ? "A" : cut === "scarf" ? "~" : "]";
  if (edge < .33) return suit ? "(" : "v";
  if (scale > 1 && y > 1.73) return cloth[0];
  return cloth[lit ? 2 : 1];
}

// Upper suit cells and trousers are authored separately to leave hands,
// muzzle, shell, wing, and tail markings unaltered in every view.
const patternKeys = "<>?%A(^]";
function tailor(grid, info, s, outfit, left, top, west, front) {
  const { species, age, suit, authored, lift, ox } = info;
  const cub = age === "cub", build = BUILDS[species];
  const wide = build === "big", stout = build === "stout";
  const cut = suit ? "suit" : outfit.cut;
  const cloth = suit ? charcoal : outfit.coat;
  const pants = suit ? charcoal : outfit.leg;
  const pattern = suitPattern(info);
  const long = !cub && (cut === "pleats" || cut === "frock" || cut === "trench");
  const width = cub ? 8 : 12;
  const centre = cub ? 4 : stout ? 7 : wide ? 6.5 : 6;
  const half = wide || stout ? 3.5 : 2;
  const waist = cub ? 9 : 13, foot = cub ? 11 : 18;
  for (let row = cub ? 7 : 8; row <= (cub ? 11 : 19); row++) {
    for (let col = 0; col < width; col++) {
      const ink = authored[row + lift][col + ox];
      const key = pattern.authored[row + pattern.lift][col + pattern.ox];
      const visible = patternKeys.includes(key) && (suit || !"+qrstu".includes(ink));
      const hem = long && row >= 14 && row <= 15;
      const gap = hem && ink === "." && !info.carry;
      if (!visible && !gap) continue;
      for (let sy = 0; sy < s; sy++) for (let sx = 0; sx < s; sx++) {
        const line = grid[(top + row) * s + sy];
        const px = (left + col) * s + sx;
        if ((line[px] === ".") !== gap) continue;
        const u = (sx + .5) / s, v = (sy + .5) / s;
        const x = (west ? width - col - u : col + u) - centre;
        const y = row + v, a = Math.abs(x);
        const lit = west ? x >= 0 : x < 0;
        const leg = Math.abs(col + u - width / 2);
        const crease = (wide ? 2.18 : 1.97) + (lit ? .08 : -.08);
        let color;
        if (row >= foot) {
          // A lighter welt over a dark sole and a narrow crescent of shine.
          const shoe = suit ? charcoal : leather;
          const sole = cub ? 11.77 : 19.61;
          color = y > sole ? "+" : shoe[lit ? 1 : 0];
          if (s > 1 && y > sole - .28 && y < sole) color = shoe[lit ? 2 : 1];
          if (!cub && s > 1 && y < foot + .36) color = "+";
          if (s === 4 && !cub && front && Math.abs(y - foot - .72) < .15 && Math.abs(leg - crease) < .69) color = shoe[lit ? 2 : 1];
        } else if (hem && a < half + .95 + (y - 14) * .35) {
          const pleat = (a * .92 - (y - 14) * .1 + .45) % 1;
          color = cloth[lit ? 2 : 1];
          if (cut === "trench") {
            if (a < .25 || a > half - .85 && y < 14.42) color = "T";
          } else if (pleat < .28) color = cloth[0];
          else if (s === 4 && pleat < .45 && lit) color = cloth[3];
          if (y > 15.56) color = cloth[0];
        } else if (gap) {
          continue;
        } else if (row > waist || row === waist && !long && cut === "braces") {
          // A single pressed fold per leg. The shadow side still has
          // some contrast against a dark road at normal zoom.
          color = pants[lit ? 1 : 0];
          if (s > 1 && Math.abs(leg - crease) < .32 && y < foot - .65) color = pants[lit ? 2 : 1];
          if (s === 4 && y > 15.6 && y < 15.9 && leg > crease) color = pants[0];
          if (cub && y >= 10) color = suit ? "?" : "S";
          if (!cub && s === 4 && y > foot - .65 && y < foot - .28) color = pants[lit ? 2 : 1];
        } else if (cub) {
          color = schoolClothes(cut, cloth, pants, x, y - 7, lit, front, s);
        } else {
          color = bodice(cut, cloth, x, Math.max(.05, y - 9), half, lit, front, s);
        }
        line[px] = color;
      }
    }
  }
}

// The long ears project through a felt crown. Shorter ears sit outside it.
// This leaves their species-specific tips, notches and markings intact.
function earAt(species, x, y, cub) {
  if (cub) return y < 2.15 && (x < 3 || x > 5);
  switch (species) {
    case "rabbit": return y < 1.95 || y < 2.65 && x >= 7;
    case "mouse": return y < 3.75 && (x < 3.5 || x >= 7.6);
    case "fox": return y < 1.9 && (x < 4.2 || x >= 6);
    case "owl": return y < 1.55;
    case "cat": return y < 3 && (x < 3.25 || x >= 8);
    case "cow": return y < 2.85 && (x < 3.15 || x >= 8.85);
    case "raccoon": case "wolf": case "pig":
      return y < 2.45 && (x < 4 || x >= 7.5);
    case "bear": case "beaver": return y < 3 && (x < 3.55 || x > 7.6);
    default: return false;
  }
}

// The leading brim moves with the face. The upper-left light does not.
function millinery(grid, info, s, style, left, top, west, front, pose) {
  const hat = citizenHat(info, style);
  if (!hat || hat === "centenary") return;
  const cub = info.age === "cub", rabbit = info.species === "rabbit";
  const cap = hat === "cap", bell = hat === "cloche";
  const outfit = outfitFor(info,style);
  const felt = info.suit ? charcoal : outfit.felt;
  const band = info.suit ? wine : outfit.band;
  const width = cub ? 8 : 12;
  const rx = cub ? 2.65 : rabbit ? 3.1 : info.species === "tortoise" ? 3.2 : 3.8;
  const h = cub ? 2.05 : rabbit ? 2.9 : cap ? 3.25 : bell ? 4.15 : 3.95;
  const brim = cub ? 2.35 : rabbit ? 4.3 : info.species === "owl" ? 2.1 : 3.3;
  const cx = width / 2 + (cap ? .4 : 0);
  const tipping = pose === "tip";
  for (let py = -4 * s; py < Math.ceil(brim + 1) * s; py++) {
    const row = grid[top * s + py];
    if (!row) continue;
    for (let px = -s; px < (width + 1) * s; px++) {
      const gx = left * s + px;
      const x = (west ? width - (px + .5) / s : (px + .5) / s);
      const y = (py + .5) / s;
      if (row[gx] !== "." && earAt(info.species, x, y, cub)) continue;
      const u = x - cx, a = Math.abs(u), lit = west ? u > 0 : u < 0;
      const v = brim - y - (tipping ? .72 + u * .17 : 0);
      const edge = cap ? (front ? u > -.75 && u < rx + 1.65 : a < rx) : a < rx + (bell ? .82 : 1.45);
      const arc = cap ? u * .05 : (a / rx) ** 2 * (bell ? -.24 : .23);
      let ink;
      if (edge && v > arc - .6 && v < arc + .38) {
        ink = v < arc - .23 ? felt[0] : felt[lit ? 2 : 1];
        if (s === 4 && v > arc + .1 && lit) ink = felt[3];
      } else if (v > -.1 && v < h) {
        const t = v / h;
        const radius = cap || bell ? rx * Math.sqrt(1 - t * t) : rx * (.95 - t * .18);
        const offset = cap ? .72 * (1 - 2 * t) : -.15;
        if (Math.abs(u - offset) > radius) continue;
        const border = radius - Math.abs(u - offset);
        const dent = !cap && !bell && v > h - .5 && Math.abs(u + .25) < rx * .45;
        if (dent) continue;
        ink = felt[lit ? 2 : 1];
        if (v < (cap ? .48 : 1.15)) ink = band[lit ? 2 : 1];
        else if (border < .35) ink = felt[lit ? 1 : 0];
        else if (t > .82 || lit && border < 1 && t > .55) ink = felt[3];
        if (s === 4 && cap && Math.abs(a - 1.6 * (1 - t)) < .11) ink = felt[1];
        if (s > 1 && !cap && Math.abs(v - 1.15) < .14) ink = band[3];
        if (bell && Math.abs(u + rx * .65) + Math.abs(v - 1.16) < 1) {
          ink = Math.abs(u + rx * .65) + Math.abs(v - 1.16) < .38 ? "]" : "v";
        }
        if (!bell && !cap && s > 1 && Math.abs(u + 2) < .36 && v < 1) ink = "]";
      }
      if (ink) row[gx] = ink;
    }
  }
}

/** Fit a wardrobe to the native, padded street-resident raster in place. */
export function dressCitizen(grid, info, s, style, pose) {
  const left = info.ox + 2, top = info.lift + 4;
  const west = info.facing === "sw" || info.facing === "nw";
  const front = info.facing === "se" || info.facing === "sw";
  tailor(grid, info, s, outfitFor(info,style), left, top, west, front);
  millinery(grid, info, s, style, left, top, west, front, pose);
}
