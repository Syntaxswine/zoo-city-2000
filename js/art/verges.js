// Roads and ground rails include a grass verge. Cut it out once per
// transport sprite so every painted texture can show through that margin.
import { RECIPES } from "./solid.js";
import { keysOf } from "./palette.js";
import { groundSprite } from "./terrain.js";

const grass = new Set(keysOf("grass"));
const cutouts = new WeakMap();

export function withoutGrass(sprite) {
  if (cutouts.has(sprite)) return cutouts.get(sprite);
  const draw = RECIPES.get(sprite)?.diamond;
  if (!draw) return sprite;
  const layer = groundSprite({
    name: sprite.name + "-open-verge", anchor: sprite.anchor, tags: sprite.tags,
  }, (a,b,x,y,s) => {
    const ink = draw(a,b,x,y,s);
    return grass.has(ink) ? null : ink;
  });
  cutouts.set(sprite,layer);
  return layer;
}
