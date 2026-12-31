import assert from "node:assert/strict";
import { createWorld, ROAD, TERRAIN, ZONE } from "../js/sim/world.js";
import { apply, undo } from "../js/sim/ops.js";
import { computeUtilities } from "../js/sim/utilities.js";
import { computeFields, commutePath } from "../js/sim/fields.js";
import { homeTerms, moodTerms } from "../js/sim/citizens.js";
import { needOf } from "../js/sim/needs.js";
import { strollPath } from "../js/sim/walks.js";
import { save, load } from "../js/sim/save.js";
import { SPECIES } from "../js/sim/species.js";
import { KNOBS } from "../js/sim/rules.js";
import { needFixture } from "./need-fixtures.mjs";

function build(w, op) {
  const result = apply(w, op);
  assert.ok(result.ok, op.kind + " " + result.reason);
}
function fountain(w, x, y) {
  build(w, {kind:"concrete", x0:x, x1:x, y0:y, y1:y});
  build(w, {kind:"footpath", tiles:[x + y*w.w]});
  build(w, {kind:"fountain", tx:x, ty:y});
}
function town() {
  const w = createWorld({seed:"Waterfront", w:128, h:128});
  w.terrain.fill(TERRAIN.GRASS);
  w.road.fill(0);
  w.rail.fill(0);
  w.roadsDirty = true;
  w.cash = 50000;
  return w;
}

// Exercise the actual complaint as well as the home score. A fountain
// satisfies the preference even while a real utility shortage continues.
for (const species of ["beaver","pig"]) {
  const {world:w, citizen:c} = needFixture(species);
  assert.equal(needOf(w,c).code, "WATER");
  const shortage = w.utilities.water.shortage;
  assert.ok(shortage > 0);
  fountain(w, 0, 0);
  assert.equal(needOf(w,c).code, "CONTENT");
  assert.equal(w.utilities.water.supply, 0);
  assert.equal(w.utilities.water.shortage, shortage);
  build(w, {kind:"bulldoze", x0:0, x1:0, y0:0, y1:0});
  assert.equal(needOf(w,c).code, "WATER");
  assert.ok(undo(w).ok);
  assert.equal(needOf(w,c).code, "CONTENT");
}

const at = (x,y) => x + 128*y, home = at(8,8);
function expectWater(w, met) {
  for (const species of ["beaver","pig"]) {
    const term = homeTerms(w,species,home).find(t => t.code === "WATER");
    assert.equal(term.value, met ? 15 : 0, species);
  }
}
for (const kind of ["river","fountain","well"]) {
  for (const d of [6,7]) {
    const w = town();
    w.zone[home] = ZONE.R;
    w.tier[home] = w.maxTier[home] = 1;
    const x = 8+d, y = 8+d;
    if (kind === "river") w.terrain[at(x,y)] = TERRAIN.WATER;
    if (kind === "fountain") fountain(w,x,y);
    if (kind === "well") build(w,{kind,tx:x,ty:y});
    computeUtilities(w);
    expectWater(w,d===6);
    if (kind === "well") {
      assert.equal(w.utilities.water.served[home],1);
      w.flooded[at(x,y)] = 1;
      computeUtilities(w);
      expectWater(w,false);
    }
  }
}
{
  const w = town();
  w.zone[home] = ZONE.R;
  w.tier[home] = w.maxTier[home] = 1;
  build(w,{kind:"well",tx:24,ty:24});
  expectWater(w,false);
  build(w,{kind:"pump",tx:115,ty:115});
  expectWater(w,true);
  expectWater(load(save(w)),true);
  for (const key of ["burning","flooded","rubble"]) {
    w[key][at(117,117)] = 1;
    computeUtilities(w);
    assert.equal(w.utilities.water.served[home],1,"the distant well still supplies the home");
    expectWater(w,false);
    w[key][at(117,117)] = 0;
    computeUtilities(w);
    expectWater(w,true);
  }
  build(w,{kind:"bulldoze",x0:116,x1:116,y0:116,y1:116});
  expectWater(w,false);
  assert.ok(undo(w).ok);
  expectWater(w,true);
  for (let x=30;x<115;x++) for (let y=30;y<115;y++) {
    const i=at(x,y);
    w.zone[i]=ZONE.C;
    w.tier[i]=1;
  }
  computeUtilities(w);
  assert.equal(w.utilities.water.served[home],0);
  expectWater(w,false);
}

// A route can exist even when it exceeds an individual species' comfort.
{
  const w = town();
  for (let x=0;x<128;x++) w.road[at(x,32)] = ROAD.ROAD;
  w.zone[at(81,31)] = ZONE.C;
  w.tier[at(81,31)] = 1;
  computeFields(w);
  assert.equal(commutePath(w,"rabbit",at(0,32),at(80,32)).path.length,81);
  assert.equal(commutePath(w,"rabbit",at(0,32),at(81,32)),null);
  assert.equal(strollPath(w,at(1,33)).length,81);
  assert.equal(strollPath(w,at(0,33)),null);
  const comfort = {rabbit:48, mouse:32, fox:64, beaver:56, owl:60, bear:80, tortoise:16,
    raccoon:40, pig:32, cow:40, wolf:80, cat:48, hawk:128, skunk:40};
  for (const {id:species} of SPECIES) for (const extra of [0,1]) {
    const path = Uint16Array.from({length:comfort[species]+extra+1}, (_,i)=>i);
    const c = {id:1, species, born:-360, home:-1, job:0, path, friends:[], heldAt:-1};
    assert.equal(moodTerms(w,c).some(t=>t.code==="COMMUTE"),!extra,species);
  }
  assert.deepEqual([KNOBS.PARK_WALK,KNOBS.LV_PARK_RADIUS,KNOBS.LV_LARGE_PARK_RADIUS],[80,4,5]);
}

// Measure care from the near edge of the office, not its anchor.
{
  const w = town();
  build(w,{kind:"road",tiles:[at(20,22)]});
  build(w,{kind:"doctor",tx:20,ty:20});
  const {doctor} = w.infrastructure.covers;
  assert.ok(doctor[at(35,21)]);
  assert.equal(doctor[at(36,21)],0);
}
console.log("Nearby water, utility outages, all species' walking comfort and medical reach passed.");
