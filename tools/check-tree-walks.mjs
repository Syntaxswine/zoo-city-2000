import assert from "node:assert/strict";
import { createWorld, rebuildTreeCover, setTerrain, TERRAIN, ROAD, ZONE, CIVIC } from "../js/sim/world.js";
import { createHousehold, placeHousehold, moodTerms } from "../js/sim/citizens.js";
import { RIDE, computeLandValue } from "../js/sim/fields.js";
import { apply, undo } from "../js/sim/ops.js";
import { load, save, stateHash } from "../js/sim/save.js";
import { expandedCity } from "../js/sim/expand.js";
import { passesTree, treeMonth, treeMood, strollPath, planWalks } from "../js/sim/walks.js";
import { activeVisit } from "../js/sim/parks.js";
import { createWalkers } from "../js/walkers.js";

function town() {
  const w = createWorld({seed:"Chestnut", w:64, h:64});
  w.terrain.fill(TERRAIN.GRASS);
  rebuildTreeCover(w);
  w.road.fill(0);
  w.cash = 50000;
  return w;
}
const at = (x,y) => x+64*y;
const plant = (x,y) => ({kind:"tree",x0:x,y0:y,x1:x,y1:y});
const count = w => w.treeCover.reduce((n,i)=>n+i,0);

// Even at the map border, a tree changes only real neighbours. Clearing,
// undo, road work, and a non-player terrain change all go through this field.
{
  const w = town();
  assert(apply(w,plant(0,0)).ok);
  assert.equal(count(w),3);
  assert.equal(w.treeCover[at(0,0)],0);
  assert.equal(w.treeCover[at(63,0)],0);
  assert(apply(w,plant(2,1)).ok);
  assert.equal(count(w),11);
  assert.equal(w.treeCover[at(1,1)],2);
  assert(apply(w,{kind:"road",tiles:[at(2,1)]}).ok);
  assert.equal(w.treeCover[at(1,1)],1);
  assert(undo(w).ok);
  assert.equal(w.treeCover[at(1,1)],2);
  setTerrain(w,0,TERRAIN.WATER);
  assert.equal(count(w),8);
  setTerrain(w,0,TERRAIN.WATER);
  assert.equal(count(w),8);
  const large = expandedCity(w);
  assert.equal(large.treeCover[129],1);
  assert.equal(large.treeCover.length,128*128);
  assert.deepEqual(load(save(large,{compact:true})).treeCover,large.treeCover);
  w.terrain.fill(TERRAIN.GRASS);
  computeLandValue(w);
  assert.equal(count(w),0,"a bulk terrain replacement cannot leave phantom trees");
}

function traveller() {
  const w = town();
  const family = createHousehold(w,"rabbit",1);
  placeHousehold(w,family,at(5,11));
  const c = w.citizens[0];
  c.born = -240;
  c.job = at(25,11);
  w.zone[c.home] = ZONE.R;
  w.zone[c.job] = ZONE.C;
  w.tier[c.home] = w.tier[c.job] = 1;
  c.path = Uint16Array.from({length:21},(_,k)=>at(5+k,10));
  for (const p of c.path) w.road[p] = ROAD.ROAD;
  return {w,c};
}
{
  const {w,c} = traveller();
  // Beside the house, two tiles away from the walking path.
  setTerrain(w,at(5,12),TERRAIN.TREE);
  assert.equal(w.treeCover[c.home],1);
  for (w.tick=0; w.tick<40; w.tick++) assert(!passesTree(w,c));
  const trees = [at(15,9),at(15,11)];
  for (const i of trees) setTerrain(w,i,TERRAIN.TREE);
  // This commuter has to reach a shaded step. Neither time spent at
  // home nor merely having a tree somewhere on the route refills the bar.
  let found=0,returnTrip=false,outbound=false;
  for (w.tick=0; w.tick<40; w.tick++) {
    if (!passesTree(w,c)) continue;
    const walkers = createWalkers(w);
    walkers.attend(c.id);
    walkers.update(.01, null,0);
    const before = walkers.list()[0];
    const phase = before.leg;
    assert.equal(before.citizen,c.id);
    if (phase === 1) returnTrip = true;
    if (phase === 0) outbound = true;
    const hash = stateHash(w);
    let t=0;
    while (t<1.5 && !passesTree(w,c,t)) t+=.002;
    walkers.update(t,null,t);
    const p = walkers.list()[0];
    const i = at(Math.floor(p.tx),Math.floor(p.ty));
    assert.equal(w.treeCover[i],2,"map and resident crossed at the same moment");
    assert.equal(stateHash(w),hash,"watching cannot write the simulation");
    assert.equal(c.treeMonths,0);
    found++;
  }
  assert(found > 1 && found < 20 && returnTrip && outbound);
  w.tick=0;
  while(w.tick < 40 && !passesTree(w,c))w.tick++;
  assert(w.tick < 40);
  assert(!passesTree(w,c,0));
  assert(!passesTree(w,{...c,onLeave:true}));
  assert(!passesTree(w,{...c,held:w.tick+2}));
  assert(!passesTree(w,{...c,pen:true}));
  treeMonth(w);
  assert.equal(c.treeMonths,6);
  assert.equal(moodTerms(w,c).find(t=>t.code==="TREE_SIGHT").value,3);
  for(const i of trees)setTerrain(w,i,TERRAIN.GRASS);
  for(const expected of [3,2,2,1,1,0,0]) {
    w.tick++;
    treeMonth(w);
    assert.equal(treeMood(c.treeMonths),expected);
    const other = load(save(w));
    assert.equal(other.citizens[0].treeMonths,c.treeMonths);
    assert.deepEqual(other.treeCover,w.treeCover);
  }
  assert(!moodTerms(w,c).some(t=>t.code==="TREE_SIGHT"));
  assert(!Object.hasOwn(JSON.parse(save(w)).citizens[0],"treeMonths"),"empty bars keep the old shape");
  setTerrain(w,trees[0],TERRAIN.TREE);
  c.path=c.path.slice(); // immutable route replacement, as in re-planning
  for(let k=6;k<=14;k++)c.path[k]|=RIDE;
  for(w.tick=0;w.tick<40;w.tick++)assert(!passesTree(w,c),"riding is not walking");
  setTerrain(w,at(5,9),TERRAIN.TREE);
  w.tick = 0;
  while (w.tick < 40 && !passesTree(w,c)) w.tick++;
  assert(w.tick < 40,"walking at the station still counts");
}
{
  const {w,c} = traveller();
  c.job=-1; c.path=null;
  w.civic[at(12,11)]=CIVIC.PARK;
  w.zone[at(9,11)]=ZONE.C;
  w.tier[at(9,11)]=1;
  assert.equal(strollPath(w,c.home).at(-1),at(9,10));
  setTerrain(w,at(12,9),TERRAIN.TREE);
  const cub={...c,id:2,born:-60};
  w.citizens = [cub];
  planWalks(w);
  assert.equal(activeVisit(w,cub).entry,at(12,11));
  let saw=false;
  for(w.tick=0;w.tick<24;w.tick++) {
    if(passesTree(w,cub))saw=true;
    assert(!passesTree(w,c),"adult turns for the shop before the trees");
  }
  assert(saw,"children see trees on walks to the park");
}
console.log("Tree sightings passed. Overlap, undo, map edges, saved memory, commuters, children, rail, both directions, display timing and decay.");
