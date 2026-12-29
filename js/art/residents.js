// Runtime street art and the identity photograph share one wardrobe.
// Citizens keep their existing simulation record and look across saves.
import { citizenSprite, CITIZEN_DETAILS } from "./citizens.js";
import { citizenAppearance } from "../citizen-appearance.js";
import { blank, defineSprite, stamp, toRows } from "./format.js";
import { hires } from "./hires.js";
import { portraitDetail } from "./resident-faces.js";
import { dressCitizen } from "./wardrobe.js";
import { animateCitizen } from "./resident-motion.js";

// The same plan can be worn by many citizens. Keep only recent combinations
// of outfit, body, resolution and pose, never a cache entry per citizen ID.
const recent = new Map();
const dressed = new Map();
const LIMIT = 2048;
function identity(person) {
  const id = person.citizen ?? person.appearanceCitizen ?? person.id ?? 0;
  let x = Math.imul((id | 0) ^ 0x79af321d, 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}
export function residentStyle(person) {
  return identity(person) & 7;
}
export function residentFabric(person) {
  return (identity(person) >>> 8) % 3;
}

export function residentSprite(world, person, scale = 4, pose = "still", body = null) {
  const appearance = body ? person : citizenAppearance(world,person);
  const style = residentStyle(person);
  const base = body || citizenSprite(person.species,person.facing,0,person.age,appearance);
  const fabric = residentFabric(person);
  const outfitKey = base.name + ":" + style + ":" + fabric + ":" + scale;
  const key = outfitKey + ":" + pose;
  const hit = recent.get(key);
  if (hit) {
    recent.delete(key);
    recent.set(key,hit);
    return hit;
  }
  const raw = CITIZEN_DETAILS.get(base);
  const info = { ...raw, sprite:base, hat:!!appearance.hat, carry:appearance.carry, fabric,
    glasses:raw.age==="elder" && appearance.look?.shade === 1, look:appearance.look };
  // Share the unarticulated clothes and head across a whole stride.
  // The animation pass can then uncover a cart wheel or swing the tail
  // without reusing anything already moved in another frame.
  const reusable = pose !== "blink" && pose !== "look" && pose !== "tip";
  const still = reusable && dressed.get(outfitKey);
  let grid;
  if (still) {
    grid = still.map(row=>row.split(""));
  } else {
    const source = scale === 1 ? base : hires(base,scale);
    grid = blank((base.w+4)*scale,(base.h+4)*scale);
    stamp(grid,source.rows,2*scale,4*scale);
    portraitDetail(grid,info,scale,pose);
    dressCitizen(grid,info,scale,style,pose);
    if (reusable) {
      dressed.set(outfitKey,toRows(grid));
      if (dressed.size > 384) dressed.delete(dressed.keys().next().value);
    }
  }
  animateCitizen(grid,info,scale,pose,style);
  const result = defineSprite({ name:"resident-"+key, rows:toRows(grid),
    anchor:[(base.anchor[0]+2)*scale,(base.anchor[1]+4)*scale],
    tags:["resident",person.species,raw.age] });
  recent.set(key,result);
  if (recent.size > LIMIT) recent.delete(recent.keys().next().value);
  return result;
}
