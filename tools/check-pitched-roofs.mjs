// Render all three facades, both orientations of each residential court,
// and the occupied variants. The painted roof has to fit the old sprite.
import assert from "node:assert/strict";
import { art } from "../js/art/index.js";
import { RECIPES } from "../js/art/solid.js";
import { renderRecipe } from "../js/art/buildings.js";
import { pitchedRoofs } from "../js/art/pitched-roofs.js";
import { detailedRecipe } from "../js/art/architecture-detail.js";
import { hasKey } from "../js/art/palette.js";

let renders = 0;
function check(sprite) {
  const source = RECIPES.get(sprite), originals = source.boxes.slice();
  const edge = source.footprint[0] * 16;
  for (const scale of [1, 2, 4]) {
    const label = sprite.name + " at " + scale + "x";
    const shaped = pitchedRoofs(source, scale);
    assert.ok(shaped.boxes.some(b => b.faces.trace), label);
    assert.deepEqual(shaped.footprint, source.footprint, label);
    for (const b of shaped.boxes) {
      assert.ok(b.a0 >= 0 && b.a1 <= edge && b.b0 >= 0 && b.b1 <= edge && b.c0 >= 0, label);
      assert.ok(b.a1 > b.a0 && b.b1 > b.b0 && b.c1 > b.c0, label);
    }
    const plain = renderRecipe(source, scale);
    const painted = renderRecipe(scale === 1 ? shaped : detailedRecipe(shaped, scale), scale);
    assert.deepEqual(painted.anchor, plain.anchor, label);
    assert.equal(painted.grid.length, plain.grid.length, label);
    assert.equal(painted.grid[0].length, plain.grid[0].length, label);
    assert.ok(painted.zbuf.every(z => z === -Infinity || Number.isFinite(z)), label);
    const rows = painted.grid.map(row => row.join("")).join("");
    assert.notEqual(rows, plain.grid.map(row => row.join("")).join(""), label);
    for (const ink of new Set(rows)) assert.ok(ink === "." || hasKey(ink), label);
    renders++;
  }
  assert.deepEqual(source.boxes, originals, sprite.name);
}

for (const occupancy of [{}, { lit: 2, majority: 3, seed: 1234, wear: 2 }]) {
  for (const tier of [1, 2]) for (let v = 0; v < 6; v++) for (const frontage of [0, 1, 2]) {
    check(art.building("R", tier, v, 1, 0, { ...occupancy, frontage }));
  }
  for (const side of [2, 3]) for (let v = 0; v < (side === 2 ? 4 : 2); v++) {
    check(art.building("R", 3, v, side, 0, occupancy));
  }
}

for (const zone of ["C", "I"]) {
  const source = RECIPES.get(art.building(zone, 2));
  assert.equal(pitchedRoofs(source), source);
}
console.log("Pitched roof checks passed for " + renders + " renders.");
