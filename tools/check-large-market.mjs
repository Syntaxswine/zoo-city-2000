// node tools/check-large-market.mjs
import assert from "node:assert/strict";
import { createWorld, CIVIC, ZONE, TERRAIN, KIND_OF_CIVIC, civicAnchorOf, civicTiles, siteTiles, isLargeMarket, jobsOf, marketStallTiles, rebuildTreeCover } from "../js/sim/world.js";
import { KNOBS } from "../js/sim/rules.js";
import { apply, undo, costOf, replay, roadL } from "../js/sim/ops.js";
import { computeFields, doorsOf, served, siteRoadDist, computeDread } from "../js/sim/fields.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { census } from "../js/sim/census.js";
import { lotReport, lotScore, lotsTick, marketStepDown } from "../js/sim/lots.js";
import { aidRoutes } from "../js/sim/aid-routes.js";
import { dispatchAid, advanceAid } from "../js/sim/aid.js";
import { hallCapacity, penCapacity, hallStock, hallReach, receiveMeat, receiveAccident, meatBalance, meatTick, penMaturityTick, hallSites, isHall, resetMeatRoutes } from "../js/sim/meat.js";
import { save, load, stateHash } from "../js/sim/save.js";
import { expandedCity } from "../js/sim/expand.js";

const at = (x, y = 19) => x + y * 64, site = at(12, 10), far = at(20, 18), op = { kind: "largeMarket", tx: 12, ty: 10 };
function town(campaign = false) {
  const w = createWorld({ seed: "Grand Market", campaign });
  w.terrain.fill(TERRAIN.GRASS);
  w.rail.fill(0);
  w.road.fill(0);
  w.outside = -1;
  w.cash = 95000;
  rebuildTreeCover(w);
  computeFields(w);
  return w;
}
function build(w, op) {
  const plan = costOf(w, op), cash = w.cash, result = apply(w, op);
  assert.ok(result.ok, op.kind + " " + result.reason);
  assert.equal(cash - w.cash, plan.cost);
  return result;
}
function road(w) { build(w, { kind: "road", tiles: roadL(w, 2, 19, 56, 19) }); }
function grand() {
  const w = town();
  road(w);
  build(w, op);
  return w;
}
const raze = i => ({ kind: "bulldoze", x0: i % 64, x1: i % 64, y0: Math.floor(i / 64), y1: Math.floor(i / 64) });

// A density-based Heavy request is exactly the Grand tool at every step.
{
  const w = town(true);
  road(w);
  const heavy = {kind:"market", density:3, tx:12, ty:10};
  const light = {kind:"market", tx:12, ty:16};
  assert.match(costOf(w, heavy).reason, /Chapter 5/);
  assert.match(apply(w, heavy).reason, /Chapter 5/);
  assert.equal(costOf(w, light).cost, 12);
  w.flags.campaign.chapter = 4;
  assert.deepEqual(costOf(w, heavy), costOf(w, op));
  assert.equal(build(w, heavy).cost, 600);
  assert.deepEqual(w.log.at(-1).op, op);
  assert.equal(civicTiles(w, site).length, 81);
  assert.ok(undo(w).ok);
  assert.equal(w.civic[far], CIVIC.NONE);
  assert.ok(!apply(w, {...light,density:3}).ok, "a Heavy market cannot fit on the small plot");
  build(w, light);
  assert.equal(w.maxTier[at(12,16)], 1);
  assert.equal(w.log.at(-1).op.density, 1);
  const copy = town();
  for (const entry of w.log) assert.ok(replay(copy, entry).ok);
  assert.equal(copy.maxTier[at(12,16)], 1);
}

// Only the 9×9 tool starts open. Chapter and density checks must not conflate
// the two tools merely because they share the MARKET anchor.
{
  const w = town(true);
  road(w);
  for (let chapter = 0; chapter < 4; chapter++) {
    w.flags.campaign.chapter = chapter;
    assert.match(apply(w, { ...op, density: 1 }).reason, /Chapter 5/);
  }
  w.flags.campaign.chapter = 4;
  assert.equal(costOf(w, op).cost, 600);
  build(w, { ...op, density: 1 });
  assert.equal(w.maxTier[site], 3);
  assert.equal(w.tier[site], 4);
  assert.equal(census(w).Jm, 27);
  assert.deepEqual(hallSites(w), [site]);
  assert.equal(KIND_OF_CIVIC[CIVIC.MARKET], "market");
  assert.equal(lotReport(w, far).side, 9);
  assert.deepEqual(doorsOf(w, site), roadL(w, 12, 19, 20, 19));
  const tiles = civicTiles(w, far);
  assert.equal(tiles.length, 81);
  assert.deepEqual(tiles, siteTiles(w, site));
  for (const i of tiles) {
    assert.equal(civicAnchorOf(w, i), site);
    assert.ok(isLargeMarket(w, i));
  }
  const copy = town(true);
  copy.flags.campaign.chapter = 4;
  for (const entry of w.log) assert.ok(replay(copy, entry).ok);
  assert.equal(copy.tier[site], 4);
  assert.ok(undo(w).ok);
  assert.ok(tiles.every(i => !w.civic[i] && !w.civicSize[i] && !w.tier[i] && !w.since[i]));
}
{
  const w = town();
  assert.match(apply(w, op).reason, /within 6 tiles of a road/);
  build(w, { kind: "road", tiles: [at(21, 18)] });
  build(w, op);
  assert.deepEqual(doorsOf(w, site), [at(21, 18)]);
  assert.equal(siteRoadDist(w, site), 1);
  assert.equal(marketStallTiles(w, site).length, 9);
  computeDread(w);
  assert.ok(w.dread[at(11, 10)] && w.dread[at(21, 18)]);
  const empty = lotScore(w, site).parts.local;
  for (const x of [21, 22, 23]) w.carnAt[at(x, 17)] = 6;
  assert.ok(lotScore(w, site).parts.local > empty, "homes near the far edge count towards growth");
  assert.ok(!apply(w, { ...op, tx: 56 }).ok);
}
{
  const w = grand();
  build(w, { kind: "wall", tiles: roadL(w, 6, 19, 26, 19) });
  assert.ok(!served(w, site));
  assert.equal(aidRoutes(w, at(27)).cart, null);
  assert.ok(undo(w).ok && served(w, site));
  for (const i of [site, at(12, 18), at(20, 10), far]) {
    const tiles = civicTiles(w, site);
    assert.equal(costOf(w, raze(i)).cost, 81 * KNOBS.COST.bulldoze);
    build(w, raze(i));
    assert.ok(tiles.every(t => !w.civic[t] && !w.civicSize[t] && !w.tier[t]));
    assert.ok(undo(w).ok);
    assert.equal(w.tier[site], 4);
    assert.deepEqual(civicTiles(w, i), tiles);
  }
}

// Try every stage with a full workforce and a favourable demand roll.
for (const [density, large] of [[1, false], [3, false], [3, true]]) {
  const w = town(), i = large ? site : at(12, 16);
  road(w);
  const request = large ? op : { kind: "market", tx: 12, ty: 16, density };
  if (!large && density === 3) {
    // Old action logs still have to fit the original three-tile gap.
    assert.equal(replay(w, {t:0,op:request}).cost, 12);
    assert.equal(civicTiles(w,i).length,9);
  } else build(w, request);
  assert.equal(w.tier[i], large ? 4 : 0);
  assert.equal(hallCapacity(w, i), large ? 160 : 40);
  w.valves.M = 1;
  w.rng.chance = () => true;
  const stages = density === 1 ? [1, 2, 3, 4, 4] : large ? [5, 6, 6] : [4, 5, 6, 6];
  for (const stage of stages) {
    w.staff[i] = jobsOf(w, i);
    lotsTick(w);
    assert.equal(w.tier[i], stage);
    assert.equal(jobsOf(w, i), [0, 3, 9, 18, 27, 72, 180][stage]);
    assert.equal(penCapacity(w, i), (large ? 4 : 1) * (stage < 5 ? 2 : stage === 5 ? 4 : 8));
  }
  if (large) {
    w.staff[i] = 0;
    for (const stage of [5, 4, 0]) {
      marketStepDown(w, i);
      assert.equal(w.tier[i], stage);
    }
    lotsTick(w);
    assert.equal(w.tier[i], 4);
  } else {
    assert.equal(receiveMeat(w, i, "bought", 50), 40);
    const legacy = load(save(w));
    assert.equal(hallStock(legacy, i), hallCapacity());
    assert.ok(!isLargeMarket(legacy, i));
    assert.equal(legacy.maxTier[i], density);
  }
}

// Legacy single-tile fixtures and earlier zoned markets retain their own rules.
{
  const w = town();
  w.civic[site] = CIVIC.MARKET;
  w.civicSize[site] = 1;
  w.tier[site] = 5;
  w.meat[site] = 33;
  w.zone[far] = ZONE.M;
  w.tier[far] = 1;
  w.meat[far] = 35;
  const old = load(save(w));
  assert.equal(hallCapacity(old, site), 40);
  assert.equal(hallStock(old, site), 33);
  assert.equal(penCapacity(old, site), 4);
  assert.deepEqual(marketStallTiles(old, site), [site]);
  assert.equal(old.zone[far], ZONE.NONE);
  assert.equal(meatBalance(old).spoiled, 35);
}

// Supply and emergency carts use the same remaining room while en route.
{
  const w = grand();
  build(w, { kind: "hospital", tx: 38, ty: 16 });
  const home = at(29, 20);
  w.zone[home] = ZONE.R;
  w.tier[home] = w.since[home] = 1;
  placeHousehold(w, createHousehold(w, "pig", 4), home);
  assert.equal(receiveMeat(w, far, "killed", 150), 150);
  assert.equal(hallReach(w, at(29), KNOBS.MEAT_ROAD, { space: true }).hall, site);
  const call = dispatchAid(w, { id: w.citizens[0].id, tile: at(29), rail: false, fled: false, fatal: true }, "Test");
  assert.equal(call.cart.path[0], at(20));
  advanceAid(w, () => {});
  assert.equal(w.aid.calls[0].cart.station, site);
  assert.ok(receiveAccident(w, far));
  assert.equal(receiveMeat(w, site, "convicted", 30), 9);
  assert.equal(hallStock(w, far), 160);
  assert.equal(hallReach(w, at(29), KNOBS.MEAT_ROAD, { space: true }), null);
  assert.equal(aidRoutes(w, at(29)).cart, null);
  advanceAid(w, () => {});
  assert.equal(call.cart, null);
  assert.equal(meatBalance(w).spoiled, 0);
  build(w, raze(far));
  assert.ok(!undo(w).ok);
  assert.equal(meatBalance(w).spoiled, 160);
  assert.ok(meatBalance(w).ok);
}
{
  const w = grand();
  w.meat[site] = 95;
  w.meat[far] = 100;
  meatTick(w);
  assert.equal(w.meat[site], 160);
  assert.equal(w.meat[far], 0);
  assert.equal(meatBalance(w).spoiled, 35);
  assert.ok(meatBalance(w).ok);
  assert.ok(!undo(w).ok, "undo cannot unbuild a market with stock");
}

// Check both sites in the same month. Only the Light shop is empty, even
// with the Grand occupant saved against the very last tile of the pen.
{
  const w = grand(), small = at(5,16), home = at(3,20);
  build(w, {kind:"market",tx:5,ty:16});
  w.tier[small] = 3;
  w.zone[home] = ZONE.R;
  w.tier[home] = 1;
  const hh = createHousehold(w,"pig",1);
  placeHousehold(w,hh,home);
  const c = w.byId.get(hh.members[0]);
  Object.assign(c,{born:-60,held:132,heldAt:far,pen:true,penSince:0});
  const alerts = city => meatTick(city).filter(s=>s.startsWith("EMPTY HOOKS"));
  const first = alerts(w);
  assert.equal(first.length,1);
  assert.match(first[0],/\(5,16\).*no fresh cuts.*pens are empty/);
  assert.deepEqual(alerts(w),[]);
  const copy = load(save(w));
  assert.deepEqual(alerts(copy),[]);
  assert.equal(copy.events.log.filter(e=>e.id==="empty-hooks").length,1);
  assert.equal(hallStock(copy,site),0);
  assert.equal(meatBalance(copy).penned,1);
  copy.tick = 132;
  penMaturityTick(copy);
  assert.equal(hallStock(copy,site),KNOBS.PEN_YIELD);
  assert.deepEqual(alerts(copy),[]);
  assert.ok(meatBalance(copy).ok && meatBalance(copy).penOk);
  // A market re-arms after a pen intake even if no cuts arrived.
  c.heldAt = at(7,18);
  assert.deepEqual(alerts(w).map(s=>s.includes("(12,10)")),[true]);
  c.dead = true;
  assert.deepEqual(alerts(w).map(s=>s.includes("(5,16)")),[true]);
  assert.deepEqual(alerts(w),[]);
}

// Full households exercise the real buying routine and overflow release.
{
  const w = grand();
  for (let x = 2; x < 36; x++) {
    const i = at(x, 20);
    w.zone[i] = ZONE.R;
    w.tier[i] = w.since[i] = 1;
    placeHousehold(w, createHousehold(w, "pig", 4), i);
  }
  computeFields(w);
  const p = KNOBS.PEN_BUY_P;
  try {
    KNOBS.PEN_BUY_P = 1;
    for (const stage of [4, 5, 6]) {
      w.tier[site] = stage;
      resetMeatRoutes(w);
      const notices = meatTick(w);
      assert.ok(!notices.some(s=>s.startsWith("EMPTY HOOKS")), "same-month pen purchases count");
      assert.equal(meatBalance(w).penned, [8, 16, 32][stage - 4]);
      assert.equal(meatBalance(w).penned, penCapacity(w, far));
      assert.ok(meatBalance(w).penOk);
    }
  } finally {
    KNOBS.PEN_BUY_P = p;
  }
  const occupied = load(save(w));
  for (const c of occupied.citizens) if (c.pen) c.heldAt = far;
  build(occupied, raze(far));
  assert.ok(!undo(occupied).ok);
  assert.equal(meatBalance(occupied).penReleased, 32);
  receiveMeat(w, site, "bought", 120);
  const restored = load(save(w));
  assert.equal(stateHash(restored), stateHash(w));
  const big = expandedCity(restored), anchor = 12 + 10 * big.w;
  assert.equal(hallStock(big, 20 + 18 * big.w), 120);
  assert.equal(penCapacity(big, anchor), 32);
  assert.equal(big.citizens.filter(c => c.pen && c.heldAt === anchor).length, 32);
  build(restored, raze(far));
  assert.equal(meatBalance(restored).penReleased, 32);
  assert.ok(!undo(restored).ok);
  for (const count of [16, 8, 0]) {
    marketStepDown(w, site);
    penMaturityTick(w);
    assert.equal(meatBalance(w).penned, count);
  }
  meatTick(w);
  assert.ok(!isHall(w, site));
  assert.equal(meatBalance(w).spoiled, 120);
  assert.ok(meatBalance(w).ok && meatBalance(w).penOk);
}

console.log("Grand markets passed placement, growth, carts, stock, closures, saves and expansion.");
