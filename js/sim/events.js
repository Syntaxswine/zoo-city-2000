import { fireScenes } from "./responses.js";
import { policy, governanceUnlocked } from './governance.js';
// events.js — what the years throw at the town. SPEC §9.
//
// One roll per tick with p = EVENT_P from the ARMED roster (gates true),
// weight-sampled; disasters never chain within DISASTER_COOLDOWN ticks; the
// "No disasters" toggle masks only disaster kinds. Timed effects are plain
// structs {id, until, ...} in world.events.active, saved with the city, and
// read by demand.js (extMult, valveBoost), fields.js (smog, scrubbers),
// citizens.js (birthMult, friendMult, moodBoost) and budget.js (bear winter).

import { KNOBS } from "./rules.js";
import { ZONE, CIVIC, TERRAIN, ROAD, idx, inBounds, capacityOf, anchorOf, footprintOf, isMarket, setTerrain } from "./world.js";
import { marketStepDown } from "./lots.js";
import { closeHall } from "./meat.js";
import { post } from "./budget.js";
import { removeHousehold, evictFromLot, fireFromLot } from "./citizens.js";
import { neutralRate } from "./demand.js";
import { ageYears } from "./census.js";
import { SPECIES_BY_ID, SPECIES } from "./species.js";
import { thiefPool, openFile } from "./justice.js";
import { served, builtLots, fireExposure } from "./fields.js";
import { dissolve, ignite as igniteTile } from "./blocks.js"; // `ignite` is eventsTick's list of tiles the fire spreads to
import { KIND, remember } from "./life.js";
import { beaverDams, rememberDam } from "./beaver-dams.js";

const DISASTER = "disaster";
const BOON = "boon";

function anyWater(world) {
  for (let i = 0; i < world.terrain.length; i++) if (world.terrain[i] === TERRAIN.WATER) return true;
  return false;
}

function lowerTier(world, i) {
  if (world.tier[i] <= 0) return;
  if (isMarket(world.civic[i])) { marketStepDown(world, i); return; } // a market loses a stage (lots.js)
  dissolve(world, i); // a block comes apart before one of its tiles loses a storey (blocks.js); a MANSION comes apart into cottages first
  if (world.tier[i] > 0) world.tier[i]--; // guarded: a Uint8 storey count must never wrap to 255
  const cap = capacityOf(world, i);
  if (world.zone[i] === ZONE.R) evictFromLot(world, i, cap);
  else fireFromLot(world, i, cap);
}

/**
 * Rubble. `world.rubble[i]` is the number of months it has left to lie there,
 * so every `if (world.rubble[i])` in the codebase still reads "there is rubble
 * here" and no new tile array joins the save. It counts down in eventsTick and
 * the plot is eligible again on its own (the owner, session 8); the bulldozer
 * (§2) is now impatience, not a toll.
 */
function toRubble(world, i) {
  // A MARKET burnt out falls to its bare site — a placed thing is not rubble. Its stock spoils and its pens go home
  // alive through closeHall, inside the identity; its staff are let go (docs/PROPOSAL-MEAT-MARKET-2026-09-26.md A.6).
  if (isMarket(world.civic[i])) {
    if (world.tier[i]) { closeHall(world, i); world.tier[i] = 0; fireFromLot(world, i, 0); }
    return;
  }
  if (world.zone[i] === ZONE.NONE || world.tier[i] === 0) return;
  // A block is razed whole: its footprint comes apart without the split's
  // rehoming (everyone is about to be evicted by the storeys going anyway).
  for (const j of dissolve(world, i, { evict: false })) {
    while (world.tier[j] > 0) lowerTier(world, j);
    world.rubble[j] = KNOBS.RUBBLE_MONTHS;
  }
}

/**
 * What a fire station is FOR: the engine gets there, and the building loses a
 * storey instead of the lot. A tier-1 shed has no storey to lose and comes out
 * gutted — tier 0, but clear ground, not rubble, so it rebuilds next month.
 */
function saveFromFire(world, i) {
  if (world.mansion[anchorOf(world, i)]) return; // a mansion has no storey to spare (SPEC §9f): the engine saved the house whole
  if (world.tier[i] > 0) lowerTier(world, i);
}

/** The roster. `gate(world, cen)` arms; `weight`; `fire(world, cen)` applies and returns the ticker line. */
export const ROSTER = [
  {
    id: "fire", kind: DISASTER, news: ["FIRE", "bad", true],
    // The roster weight is the town's own exposure, so covering the town makes
    // a fire LESS LIKELY and not merely differently placed. Until session 8 the
    // weight was a flat 3: the origin weighting moved the fire onto whatever
    // was still uncovered and the number of fires a town suffered did not
    // change at all — measured 30.5 fires in forty years at no cover against
    // 31.7 at 31% (the owner: "even if you have a ton of them the fires ...
    // are not prevented"). Same quantity, two questions: one implementation.
    weight: (w, c) => 3 * (((w.tick % 12) >= 5 && (w.tick % 12) <= 7) ? 2 : 1) * fireExposure(w).share,
    gate: (w) => builtLots(w).length > 0,
    fire: (w) => {
      // Where it starts: every built lot, weighted 1 uncovered / FIRE_START_COVERED
      // covered — a fire station makes a fire nearby unlikely, not impossible.
      const { lots, total } = fireExposure(w);
      let r = w.rng.next() * total;
      let i = lots[lots.length - 1];
      for (const l of lots) { r -= w.fireCov[l] ? KNOBS.FIRE_START_COVERED : 1; if (r <= 0) { i = l; break; } }
      igniteTile(w, i, 2); // the whole block, if it is one
      return `FIRE at (${i % w.w},${(i / w.w) | 0}) — an engine has two months to reach the scene.`;
    },
  },
  {
    id: "flood", kind: DISASTER, news: ["FLOOD", "bad", true], weight: () => 2,
    gate: (w) => anyWater(w),
    fire: (w) => {
      const { w: W, h } = w;
      let hit = 0;
      for (let i = 0; i < W * h; i++) {
        if (w.terrain[i] !== TERRAIN.WATER) continue;
        const tx = i % W;
        const ty = (i / W) | 0;
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
          if (Math.abs(dx) + Math.abs(dy) > 3) continue;
          const xx = tx + dx;
          const yy = ty + dy;
          if (!inBounds(w, xx, yy)) continue;
          const j = yy * W + xx;
          if (w.terrain[j] === TERRAIN.WATER || w.civic[j] === CIVIC.PARK || w.flooded[j]) continue;
          w.flooded[j] = 4;
          if (w.tier[j] > 0) { lowerTier(w, j); hit++; }
        }
      }
      return `FLOOD along the water — ${hit} buildings lost a storey.`;
    },
  },
  {
    id: "tornado", kind: DISASTER, news: ["TORNADO", "bad", true], weight: () => 1,
    gate: () => true,
    fire: (w) => {
      // The path runs through a random BUILT lot (a tornado over empty
      // grass is a nothing-event; measured: 0 buildings hit in 3 of 3 runs).
      const { w: W, h } = w;
      const vertical = w.rng.chance(0.5);
      const lots = builtLots(w);
      const at = lots.length ? w.rng.pick(lots) : w.rng.int(W * h);
      const atX = at % W;
      const atY = (at / W) | 0;
      const line = vertical ? atX : atY;
      const along = vertical ? atY : atX;
      const start = Math.max(0, Math.min((vertical ? h : W) - 12, along - w.rng.int(12)));
      let hit = 0;
      for (let k = 0; k < 12; k++) {
        const tx = vertical ? line : start + k;
        const ty = vertical ? start + k : line;
        const i = idx(w, tx, ty);
        if (w.tier[i] > 0) { toRubble(w, i); hit++; }
        if (w.terrain[i] === TERRAIN.TREE) setTerrain(w, i, TERRAIN.GRASS);
      }
      return `TORNADO — a 12-tile path, ${hit} buildings to rubble. Roads survived.`;
    },
  },
  {
    id: "beaverDam", kind: BOON, news: ["The Gnawleys", "good", true], weight: () => 2,
    // At most one dam a decade: four in forty years ate the riverside.
    gate: (w, c) => c.shares.beaver >= 0.12 && anyWater(w) && w.tick - (w.events.lastDam ?? -100000) >= 120,
    fire: (w) => {
      // A 2×2 pond beside water on dry, unbuilt land.
      const { w: W, h } = w;
      const cands = [];
      for (let i = 0; i < W * h; i++) {
        if (w.terrain[i] !== TERRAIN.WATER) continue;
        const tx = i % W;
        const ty = (i / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ax = tx + dx;
          const ay = ty + dy;
          let ok = true;
          for (let yy = ay; yy <= ay + 1 && ok; yy++) for (let xx = ax; xx <= ax + 1; xx++) {
            if (!inBounds(w, xx, yy)) { ok = false; break; }
            const j = yy * W + xx;
            if (w.terrain[j] === TERRAIN.WATER || w.road[j] || w.footpath[j] || w.rail[j] || w.elevated[j] || w.wall[j] || w.tier[j] > 0 || w.civic[j]) { ok = false; break; }
          }
          if (ok) cands.push([ax, ay]);
        }
      }
      if (!cands.length) return null;
      // Beavers build where the town is: prefer sites within 8 tiles of a
      // built lot (the play-tester's pond landed 20 tiles from anything).
      const lotsNow = builtLots(w);
      const near = cands.filter(([ax, ay]) => lotsNow.some((l) => Math.max(Math.abs(l % W - ax), Math.abs(((l / W) | 0) - ay)) <= 8));
      const [ax, ay] = w.rng.pick(near.length ? near : cands);
      for (let yy = ay; yy <= ay + 1; yy++) for (let xx = ax; xx <= ax + 1; xx++) {
        const j = yy * W + xx;
        setTerrain(w, j, TERRAIN.WATER);
        w.zone[j] = ZONE.NONE;
      }
      for (let yy = ay - 1; yy <= ay + 2; yy++) for (let xx = ax - 1; xx <= ax + 2; xx++) {
        if (!inBounds(w, xx, yy)) continue;
        const j = yy * W + xx;
        if (w.tier[j] > 0) lowerTier(w, j);
      }
      w.events.lastDam = w.tick;
      rememberDam(w,ax,ay);
      return `The Gnawleys built a DAM — a new pond at (${ax},${ay}). Lakeside land value forever; the neighbours lost a storey.`;
    },
  },
  {
    id: "smogBank", kind: DISASTER, news: ["A SMOG", "bad", true], weight: () => 2, duration: 6,
    gate: (w, c) => c.meanPol > 35,
    fire: () => `A SMOG BANK settles over the town for six months. Raccoons are delighted.`,
  },
  {
    id: "mouseBoom", kind: BOON, news: ["MOUSE", "good", true], weight: () => 2, duration: 12, birthMult: 3,
    gate: (w, c) => c.shares.mouse >= 0.35,
    fire: () => `MOUSE BOOM — the Whiskertons are having litters. Zone housing ahead of it.`,
  },
  {
    id: "taxRevolt", kind: DISASTER, news: ["TAX REVOLT", "bad", true], weight: () => 4,
    gate: (w) => w.events.revoltArmed >= 12,
    fire: (w) => {
      const hhs = w.households.filter((h) => !h.gone && h.home >= 0
        && h.members.some((id) => { const c = w.byId.get(id); return c && !c.dead && !c.pen; }));
      const n = Math.max(1, Math.floor(hhs.length * 0.08));
      w.rng.shuffle(hhs);
      let left = 0;
      let ringleader = null;
      for (let k = 0; k < n && k < hhs.length; k++) {
        if (!ringleader) ringleader = hhs[k].surname;
        const leaving = hhs[k].members.reduce((sum, id) => {
          const c = w.byId.get(id);
          return sum + (c && !c.dead && !c.pen ? 1 : 0);
        }, 0);
        left += leaving;
        w.departures = w.departures || [];
        w.departures.push({ species: hhs[k].species, surname: hhs[k].surname, n: leaving, from: hhs[k].home });
        removeHousehold(w, hhs[k], "revolt");
      }
      post(w, "revolt", -Math.round(Math.max(0, w.cash) * 0.02));
      w.events.active.push({ id: "revoltMood", until: w.tick + 6, moodBoost: -20 });
      w.events.revoltArmed = 0;
      return `TAX REVOLT led by the ${ringleader}s — ${left} animals walk out to the edge road.`;
    },
  },
  {
    id: "boom", kind: BOON, news: ["BOOM", "good", true], weight: () => 3, durationRange: [12, 24], extMult: 1.3,
    gate: (w) => !w.events.active.some((e) => e.id === "recession"),
    fire: () => `BOOM — the outside world is buying. Zone industry and housing ahead.`,
  },
  {
    id: "recession", kind: DISASTER, news: ["RECESSION", "bad", true], weight: () => 2, durationRange: [18, 30], extMult: 0.6,
    gate: (w) => !w.events.active.some((e) => e.id === "boom"),
    fire: () => `RECESSION — the outside market shrinks. Cut rates two or three points and ride it out.`,
  },
  {
    id: "foxFair", kind: BOON, news: ["FOX", "good", true], weight: () => 2, duration: 6, valveBoost: { C: 0.4 },
    gate: (w, c) => c.shares.fox >= 0.10 && hasCTier(w, 2),
    fire: (w) => { post(w, "grant", 1500); return `FOX MARKET FAIR — the Slyfields run a fair; shops boom for six months and the till rings §1,500.`; },
  },
  {
    id: "rabbitWarren", kind: BOON, news: ["RABBIT", "good", true], weight: () => 2, duration: 12, birthMult: 2,
    gate: (w, c) => c.shares.rabbit >= 0.25 && c.parks >= 2,
    fire: () => `RABBIT WARREN — the Burroweses have found the parks. Births double for a year.`,
  },
  {
    id: "truffles", kind: BOON, news: ["TRUFFLE", "good", true], weight: () => 2,
    gate: (w, c) => c.shares.pig >= 0.15 && treeShare(w) >= 0.08 && w.tick - (w.events.lastTruffle ?? -100000) >= 60,
    fire: (w) => { post(w, "grant", 2000); w.events.lastTruffle = w.tick; return `TRUFFLE SEASON — the Trotters came back from the woods with §2,000 worth.`; },
  },
  {
    id: "dairyFair", kind: BOON, news: ["DAIRY", "good", true], weight: () => 2, duration: 6, valveBoost: { C: 0.3 },
    gate: (w, c) => c.shares.cow >= 0.15 && c.parks >= 2,
    fire: (w) => { post(w, "grant", 1000); return `DAIRY FAIR — the Cudworths' cheese draws a crowd; shops boom for six months and the till rings §1,000.`; },
  },
  {
    id: "wolfMoon", kind: BOON, news: ["WOLF MOON", "good", true], weight: () => 2, duration: 3, friendMult: 2,
    gate: (w, c) => c.shares.wolf >= 0.10,
    fire: () => `WOLF MOON — the Greybacks howl all month. The rabbits lie awake; half the town goes out to listen, and friendships form twice as fast.`,
  },
  {
    id: "heist", kind: DISASTER, news: ["HEIST", "bad", true, "crime"], weight: () => 3,
    gate: (w, c) => robbable(w).length > 0,
    fire: (w) => {
      const lot = w.rng.pick(robbable(w));
      // Any adult within reach, weighted (unemployed ×3, a hot home ×2, fox/raccoon/cat ×2, a record ×2) — never a species gate.
      const thief = thiefPool(w, lot);
      if (!thief) return null;
      const loss = 100 * w.tier[lot];
      post(w, "heist", -Math.min(loss, Math.max(0, w.cash)));
      lowerTier(w, lot);
      const line = `HEIST — ${thief.name} ${thief.surname} (${thief.species}) cleaned out the shop at (${lot % w.w},${(lot / w.w) | 0}): −§${loss}, a storey gone. A file is open for six months.`;
      openFile(w, { tile: lot, culpritId: thief.id, cause: "heist", line });
      return { line, links: [thief.id] };
    },
  },
  {
    id: "skunked", kind: BOON, news: ["SKUNK INCIDENT", "bad", true], weight: () => 2, duration: 3,
    gate: (w, c) => c.shares.skunk >= 0.05 && w.citizens.some((x) => SPECIES_BY_ID[x.species].predator),
    fire: (w) => {
      const skunk = w.rng.pick(w.citizens.filter((x) => x.species === "skunk"));
      const victim = w.rng.pick(w.citizens.filter((x) => SPECIES_BY_ID[x.species].predator));
      w.events.active.push({ id: "skunkedMood", until: w.tick + 3, moodBySpecies: { fox: -15, wolf: -15, cat: -15, hawk: -15, owl: -15 } });
      return { line: `SKUNK INCIDENT — ${skunk.name} ${skunk.surname} sprayed ${victim.name} ${victim.surname} (${victim.species}). Every predator in town is sulking for three months.`, links: [skunk.id, victim.id] };
    },
  },
  {
    id: "founders", kind: BOON, news: ["FOUNDERS", "good", true], weight: () => 6,
    gate: (w, c) => c.speciesPresent >= 5 && c.H >= 0.5 && c.friendships >= c.P / 4 && w.tick - w.events.lastFestival >= 120,
    fire: (w) => {
      w.festivalBonus += 200;
      w.events.lastFestival = w.tick;
      w.events.active.push({ id: "festivalMood", until: w.tick + 12, moodBoost: 15 });
      return `FOUNDERS' FESTIVAL — five kinds of animal, friends across every line. The town's capacity rises for good.`;
    },
  },
  {
    id: "grant", kind: BOON, news: ["COUNTY", "good", true], weight: () => 3,
    gate: (w, c) => w.cash < 2000 && c.approval >= 50 && w.tick - w.events.lastGrant >= 120,
    fire: (w) => { post(w, "grant", 5000); w.events.lastGrant = w.tick; return `COUNTY GRANT — a liked but poor mayor gets §5,000.`; },
  },
  {
    // The raid: the police working, so a BOON kind — the No-disasters toggle must not mask it.
    id: "raid", kind: BOON, news: ["RAID", "bad", true, "crime"], weight: () => 3,
    gate: (w) => policy(w,'meatTrade')!=='prohibited' && !w.events.licence && w.tick - (w.events.lastRaid ?? -100000) >= 24 && raidable(w).length > 0,
    fire: (w) => {
      const lot = w.rng.pick(raidable(w));
      const tier = KNOBS.MARKET_TIER[w.tier[lot]]; // what the market's stage stands for: a stall 1, a hall 2, a cold store 3
      // The last hired is named and sent home; a file opens on them.
      let last = null;
      for (const c of w.citizens) if (c.job === lot && !c.dead && (!last || c.hired > last.hired || (c.hired === last.hired && c.id > last.id))) last = c;
      lowerTier(w, lot);
      post(w, "fines", KNOBS.RAID_FINE * tier);
      w.events.lastRaid = w.tick;
      const who = last ? ` ${last.name} ${last.surname} (${last.species}) was seen leaving by the back.` : "";
      const line = `RAID — the constables went through the meat market at (${lot % w.w},${(lot / w.w) | 0}) and shut part of it: §${KNOBS.RAID_FINE * tier} in fines.${who}`;
      if (last && !last.dead) openFile(w, { tile: lot, culpritId: last.id, cause: "raid", line });
      return { line, links: last ? [last.id] : [] };
    },
  },
  {
    id: "greensLeague", kind: BOON, news: ["THE GREENS", "good", true], weight: () => 2, duration: 6, valveBoost: { C: -0.3 },
    gate: (w, c) => c.markets >= 1 && herbShare(c) >= 0.40 && w.events.files.some((f) => f.cause === "killing" && f.until > w.tick),
    fire: (w, c) => {
      const top = SPECIES.filter((s) => s.diet === "herb").sort((a, b) => c.shares[b.id] - c.shares[a.id]).slice(0, 2);
      const names = top.map((s) => `the ${SURNAME_OF[s.id]}s`).join(" and ");
      const hall = firstHall(w);
      w.events.active.push({ id: "greensMood", until: w.tick + 6, moodBySpecies: Object.fromEntries(SPECIES.filter((s) => s.diet === "herb").map((s) => [s.id, 5])) });
      return `THE GREENS' LEAGUE — ${names} marched on the meat hall at (${hall % w.w},${(hall / w.w) | 0}) with placards. Shops lose custom for six months; the marchers are in fine spirits.`;
    },
  },
  {
    id: "scrubbers", kind: BOON, news: ["The Scrubbers", "good", true], weight: () => 2, choice: true,
    // A governed town chooses this in Governance; a town with no mansion still gets the firm's offer, as it did
    // before 2026-09-12 — striking the card silently re-rolled every free-play city's event stream past 15 I lots
    // (hostile review 2026-09-13: a 28-lot city rolled "skunked" where it had rolled the scrubbers, 552 → 264).
    gate: (w) => !governanceUnlocked(w) && !w.events.scrubbers && countI(w) >= 15 && !w.events.choice,
    fire: (w) => {
      w.events.choice = { id: "scrubbers", title: "The Scrubbers Offer", text: "A firm offers to fit smoke scrubbers on every factory: industrial emissions ×0.7, permanently.", cost: 1500, accept: "Pay §1,500", decline: "Decline" };
      return `The Scrubbers Offer is on your desk.`;
    },
  },
];

function treeShare(w) {
  let n = 0;
  for (let i = 0; i < w.terrain.length; i++) if (w.terrain[i] === TERRAIN.TREE) n++;
  return n / w.terrain.length;
}
function robbable(w) {
  const out = [];
  for (let i = 0; i < w.w * w.h; i++) if (w.zone[i] === ZONE.C && w.tier[i] > 0 && w.crime[i] > KNOBS.HEIST_CRIME) out.push(i);
  return out;
}
function raidable(w) {
  const out = [];
  for (let i = 0; i < w.w * w.h; i++) if (isMarket(w.civic[i]) && w.tier[i] > 0 && w.policeCov[i] > 0 && w.crime[i] > KNOBS.RAID_CRIME && w.staff[i] > 0) out.push(i);
  return out;
}
function firstHall(w) {
  for (let i = 0; i < w.w * w.h; i++) if (isMarket(w.civic[i]) && w.tier[i] > 0) return i;
  return 0;
}
function herbShare(c) {
  let s = 0;
  for (const sp of SPECIES) if (sp.diet === "herb") s += c.shares[sp.id] || 0;
  return s;
}
const SURNAME_OF = { rabbit: "Burrowes", mouse: "Whiskerton", beaver: "Gnawley", tortoise: "Shelby", pig: "Trotter", cow: "Cudworth" };
function hasCTier(w, t) {
  for (let i = 0; i < w.w * w.h; i++) if (w.zone[i] === ZONE.C && w.tier[i] >= t) return true;
  return false;
}
function countI(w) {
  let n = 0;
  for (let i = 0; i < w.w * w.h; i++) if (w.zone[i] === ZONE.I && w.tier[i] > 0) n++;
  return n;
}

/** Human titles for event ids (timed effects included), for the panel. */
export const EVENT_TITLES = Object.freeze({
  fire: "Fire", flood: "Flood", tornado: "Tornado", beaverDam: "Beaver dam", smogBank: "Smog bank",
  mouseBoom: "Mouse boom", taxRevolt: "Tax revolt", revoltMood: "Tax revolt (the mood)", boom: "Boom",
  recession: "Recession", foxFair: "Fox market fair", rabbitWarren: "Rabbit warren", founders: "Founders' festival",
  festivalMood: "Founders' festival (the mood)", grant: "County grant", scrubbers: "Scrubbers", truffles: "Truffle season",
  dairyFair: "Dairy fair", wolfMoon: "Wolf moon", bearWinter: "Bear winter", notice: "Notice",
  heist: "Heist", skunked: "Skunk incident", skunkedMood: "Skunk incident (the sulk)",
  killing: "Killing", fear: "Killing (the fear)", burglary: "Burglary", arrest: "Arrest", cold: "File closed cold", home: "Home from the centre", released: "Released from the cells",
  exonerated: "Exonerated", namedMood: "Exonerated (the town)", raid: "Raid", greensLeague: "The Greens' League", greensMood: "The Greens' League (the march)", licence: "The Butchers' licence",
  mansion: "A mansion rises", estate: "The estate",
  greatWork: "The Great Work",
  trafficChase: "Police pursuit", trafficTicket: "Traffic ticket", trafficEscape: "Police evasion",
});
export const eventTitle = (id) => EVENT_TITLES[id] || id;

/**
 * The roster-to-news contract. Primary chip and headline status live here,
 * then the exported regexes are generated from it. A new roster card without
 * one row fails the suite instead of silently landing only under "all".
 */
export const NEWS_ROSTER = Object.freeze(ROSTER.map((event) => Object.freeze([event.id, ...event.news])));

// A row is [id, the line's lead, tone ("bad" | "good" | null), pops up over the map, SECTION]. The section is
// "crime" for the police blotter — every crime, and every step the police and the courts take about one — "weddings"
// for the WEDDING line, and the news for everything else. The sim only publishes the column; the reader keeps the
// sections apart and lets a month's crime pop up once at most, so neither can flood the rest (SPEC §11b). The owner,
// 2026-09-26: "crime should be its own news section, that way it doesnt flood the other news"; 2026-09-27: "lets give
// weddings their own tab". The meat trade's own lines (EMPTY HOOKS, THE MARKET, BOUGHT, THE PEN) are commerce and
// stay in the news; THE STREET is the trade the police stop, and is crime.
const NEWS_EXTRA = Object.freeze([
  ["milestone", "MILESTONE", "good", true], ["bearWinter", "BEAR", "bad", true], ["receivership", "RECEIVERSHIP", "bad", true],
  ["licence", "The Butchers", "good", true], ["killing", "KILLING", "bad", true, "crime"], ["burglary", "BURGLARY", "bad", true, "crime"],
  ["sold", "SOLD", "bad", true, "crime"], ["cells", "CELLS", "bad", true, "crime"], ["takenIn", "TAKEN IN", "bad", true, "crime"],
  ["home", "HOME", "good", true, "crime"], ["released", "RELEASED", "good", true, "crime"], ["exonerated", "EXONERATED", "good", true, "crime"],
  ["cold", "COLD", "bad", true, "crime"], ["saved", "SAVED", "good", true], ["landmark", "LANDMARK", "good", true],
  ["identified", "IDENTIFIED", "good", true, "crime"],
  ["mansion", "MANSION", "good", true], ["estate", "THE ESTATE", "good", true], // wealth and class (SPEC §9f)
  ["greatWork", "GREAT WORK", "good", true],
  ["charter", "CITY CHARTER", "good", true], ["victory", "CAMPAIGN WON", "good", true],
  ["emptyHooks", "EMPTY HOOKS", "bad", true], ["market", "THE MARKET", "good", false], ["street", "THE STREET", "bad", true, "crime"],
  ["bought", "BOUGHT", "bad", false], ["pen", "THE PEN", "bad", false], ["trespass", "TRESPASS", "bad", false, "crime"],
  ["cold-file", "The file", "bad", false, "crime"],
  // The police's own paperwork, which had no row: into the blotter, no tone, never over the map.
  ["caseWaiting", "CASE WAITING", null, false, "crime"], ["interview", "INTERVIEW", null, false, "crime"], ["collect", "COLLECT", null, false, "crime"],
  ["trafficChase", "PURSUIT", "bad", true, "crime"], ["trafficTicket", "TICKET", null, false, "crime"], ["trafficEscape", "EVASION", "bad", true, "crime"],
  ["story-obituary", "OBITUARY", "bad", false], ["story-litter", "LITTER", "good", false], ["story-centenary", "CENTENARY", "good", false],
  // The WEDDING had no row until it took its own section (2026-09-27), so it never popped up — story.js offers it to
  // the month's notices, and this column decides. It still does not, and has no tone: whether a wedding should pop up
  // is the owner's call (BACKLOG).
  ["story-wedding", "WEDDING", null, false, "weddings"],
]);
const NEWS_ALL = [...NEWS_ROSTER, ...NEWS_EXTRA];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// No rows is a regex that matches NOTHING: `^(?:)` would match every line, and a one-row section mistyped would
// swallow the whole feed.
const prefixRx = (rows) => (rows.length ? new RegExp(`^(?:${rows.map((r) => esc(r[1])).join("|")})`) : /(?!)/);
export const TICKER_BAD = prefixRx(NEWS_ALL.filter((r) => r[2] === "bad"));
export const TICKER_GOOD = prefixRx(NEWS_ALL.filter((r) => r[2] === "good"));
const FLASH_PREFIX = prefixRx(NEWS_ALL.filter((r) => r[3]));
export const TICKER_FLASH = new RegExp(`${FLASH_PREFIX.source}|^OBITUARY 100 —|^CHAPTER [1-7] —`);
/** The police blotter: the lines the reader keeps in their own section (SPEC §11b), and their leads in roster order. */
export const TICKER_CRIME = prefixRx(NEWS_ALL.filter((r) => r[4] === "crime"));
export const CRIME_LEADS = Object.freeze(NEWS_ALL.filter((r) => r[4] === "crime").map((r) => r[1]));
/** The weddings: a section of their own as well (SPEC §11b). */
export const TICKER_WEDDING = prefixRx(NEWS_ALL.filter((r) => r[4] === "weddings"));

/** Resolve the choice card. */
export function resolveChoice(world, accept) {
  const ch = world.events.choice;
  if (!ch) return null;
  world.events.choice = null;
  // A card left on the desk when a Governor's Mansion rose belongs to Governance now.
  if (["scrubbers", "licence"].includes(ch.id) && governanceUnlocked(world)) return "This decision is now in Governance. Build a Governor’s Mansion to set policy.";
  if (ch.id === "scrubbers" && accept && world.cash >= ch.cost) {
    post(world, "scrubbers", -ch.cost);
    world.events.scrubbers = true; // the same flag `policy(w, "scrubbers")` reads
    return "Scrubbers fitted. The air will clear.";
  }
  if (ch.id === "licence" && accept && world.cash >= ch.cost) {
    post(world, "licence", -ch.cost);
    world.events.licence = true; // `policy(w, "meatTrade")` reads this as "inspected" when no law says otherwise
    return "The meat halls are licensed. An inspector in every one; the till pays tax.";
  }
  return accept ? "You cannot afford it." : "Declined.";
}

/** Tick: burn, flood recede, expire effects, seasonal rules, roll a new event. */
export function eventsTick(world, cen, dem) {
  const notices = [];
  const ev = world.events;
  // Keep recoverable pre-art ponds even after their old notices roll off.
  if (ev.lastDam != null && ev.beaverDams == null) ev.beaverDams = beaverDams(world);
  const { w, h } = world;
  const n = w * h;
  // Everything this function says goes on the record with it. tick.js logs the
  // month's other notices but SKIPS the ones eventsTick returns, on the ground
  // that "rolled events already logged themselves" — true of the roster and of
  // nothing else, so bear winter, the tortoise centenary and the licence card
  // flashed over the map and were never in the log at all. The news reader
  // (SPEC §11b) reads the log, so those three could not be read back.
  const say = (id, line, links = []) => {
    notices.push(line);
    ev.log.push(links.length ? { t: world.tick, id, line, links: [...new Set(links)] } : { t: world.tick, id, line });
  };

  // Rubble ages out FIRST, so a lot that burns down further down this same
  // function gets the whole of its RUBBLE_MONTHS and not one month less.
  for (let i = 0; i < n; i++) if (world.rubble[i]) world.rubble[i]--;

  // Fire spreads and burns out.
  const ignite = [];
  const attended = fireScenes(world);
  let saved = 0;
  let razed = 0;
  let savedAt = -1;
  for (let i = 0; i < n; i++) {
    if (!world.burning[i]) continue;
    // Once the crew arrives the fire cannot spread. An early rescue
    // saves the structure. In its final month the fire can still gut it.
    if (attended.has(i)) {
      // Roll once for the address. Lowering its first storey can split
      // a block, so keep all its tiles before changing the structure.
      const tiles=footprintOf(world,anchorOf(world,i));
      const early=world.burning[i]>1;
      for (const j of tiles) world.burning[j]=0;
      if (!world.tier[i]) continue;
      if (early || world.rng.chance(KNOBS.FIRE_SAVED)) {
        for (const j of tiles) saveFromFire(world,j);
        saved++;
        if (savedAt<0) savedAt=i;
      } else {
        razed++;
        toRubble(world,i);
      }
      continue;
    }
    world.burning[i]--;
    const tx = i % w;
    const ty = (i / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const xx = tx + dx;
      const yy = ty + dy;
      if (!inBounds(world, xx, yy)) continue;
      const j = yy * w + xx;
      if (world.tier[j] > 0 && !world.burning[j] && !attended.has(j) && !world.rubble[j] && world.road[j] === ROAD.NONE && world.civic[j] !== CIVIC.PARK && world.terrain[j] !== TERRAIN.WATER) {
        if (world.rng.chance(world.fireCov[j] ? KNOBS.FIRE_SPREAD_COVERED : KNOBS.FIRE_SPREAD)) ignite.push(j);
      }
    }
    if (!world.burning[i]) {
      if (world.tier[i]>0) razed++;
      toRubble(world,i);
    }
  }
  // This month's fire outcome, published for instruments the way world.predations
  // is (SPEC §14): per-tick, never saved, never hashed. A fire that is put out
  // leaves no trace on the map at all, so without this the only way to count a
  // save is to infer it from what did NOT become rubble — and a flood taking a
  // burning tier-1 lot to tier 0 looks exactly the same.
  world.fires = { saved, razed };
  if (saved) say("saved", `SAVED — the engine reached ${saved === 1 ? `the fire at (${savedAt % w},${(savedAt / w) | 0})` : `${saved} of this month's fires`}; the walls stand and a storey is gone.${razed ? ` ${razed} went to rubble.` : ""}`);
  for (const j of ignite) if (!world.burning[j] && world.tier[j] > 0) igniteTile(world, j, 2);
  // Flood recedes.
  for (let i = 0; i < n; i++) if (world.flooded[i]) world.flooded[i]--;
  // Expire timed effects.
  ev.active = ev.active.filter((e) => e.until > world.tick);
  if (ev.cooldown > 0) ev.cooldown--;

  // Tax revolt arming: any rate ≥ n + 4 for 12 consecutive ticks.
  const over = Math.max(world.rates.R, world.rates.C, world.rates.I) >= dem.n + 4;
  ev.revoltArmed = over ? ev.revoltArmed + 1 : 0;

  // Bear winter: every December if bears ≥ 10%.
  const month = world.tick % 12;
  if (month === 11 && cen.shares.bear >= 0.10 && !ev.active.some((e) => e.id === "bearWinter")) {
    ev.active.push({ id: "bearWinter", until: world.tick + 3 });
    for (const c of world.citizens) if (c.species === "bear") c.onLeave = true;
    say("bearWinter", "BEAR WINTER — the Ursins have gone to sleep until March. Their jobs stand empty; upkeep falls a fifth.");
  }
  if (!ev.active.some((e) => e.id === "bearWinter")) {
    for (const c of world.citizens) if (c.onLeave) c.onLeave = false;
  }

  // Tortoise centenary.
  for (const c of world.citizens) {
    if (c.species !== "tortoise" || c.centenary || c.home < 0) continue;
    if (ageYears(world, c) >= 100) {
      c.centenary = true;
      ev.centenaries.push({ tile: c.home, radius: 3, bonus: 8, name: `${c.name} ${c.surname}` });
      remember(world, c, KIND.CENTENARY);
    }
  }

  // The Butchers' licence: offered DETERMINISTICALLY the month the first market
  // reaches the hall (its stage 5; a weight-2 roster card would arrive once per 15–40 years) —
  // in a town with no Governor. A governed town sets meat regulation as a
  // standing policy instead, and no card is ever put on its desk.
  if (!governanceUnlocked(world) && !ev.licence && !ev.choice && world.tick - (ev.lastLicenceOffer ?? -100000) >= 120) {
    let hall2 = false;
    for (let i = 0; i < n && !hall2; i++) if (isMarket(world.civic[i]) && KNOBS.MARKET_TIER[world.tier[i]] >= 2 && served(world, i)) hall2 = true;
    if (hall2) {
      ev.lastLicenceOffer = world.tick;
      ev.choice = { id: "licence", title: "The Butchers' Licence", text: `The Butchers' Guild has a licence on your desk: an inspector in every meat hall, §${KNOBS.LICENCE_COST} and §${KNOBS.UPKEEP_LICENCE} a year each. The till pays tax at the C rate; crime around the halls halves; the halls buy half as eagerly.`, cost: KNOBS.LICENCE_COST, accept: `Pay §${KNOBS.LICENCE_COST}`, decline: "Decline" };
      say("licence", "The Butchers' Licence is on your desk.");
    }
  }

  // Roll a new event.
  if (world.rng.chance(KNOBS.EVENT_P)) {
    const armed = ROSTER.filter((e) => {
      if (e.kind === DISASTER && (ev.noDisasters || ev.cooldown > 0)) return false;
      if (ev.active.some((a) => a.id === e.id)) return false;
      return e.gate(world, cen);
    });
    if (armed.length) {
      let total = 0;
      const ws = armed.map((e) => { const x = e.weight(world, cen); total += x; return x; });
      let r = world.rng.next() * total;
      let pick = armed[armed.length - 1];
      for (let k = 0; k < armed.length; k++) { r -= ws[k]; if (r <= 0) { pick = armed[k]; break; } }
      const result = pick.fire(world, cen);
      const line = typeof result === "string" ? result : result?.line;
      const links = typeof result === "string" ? [] : result?.links || [];
      if (line) {
        if (pick.duration || pick.durationRange) {
          const d = pick.duration || (pick.durationRange[0] + world.rng.int(pick.durationRange[1] - pick.durationRange[0] + 1));
          const eff = { id: pick.id, until: world.tick + d };
          if (pick.extMult) eff.extMult = pick.extMult;
          if (pick.valveBoost) eff.valveBoost = pick.valveBoost;
          if (pick.birthMult) eff.birthMult = pick.birthMult;
          if (pick.friendMult) eff.friendMult = pick.friendMult;
          ev.active.push(eff);
        }
        if (pick.kind === DISASTER) ev.cooldown = KNOBS.DISASTER_COOLDOWN;
        say(pick.id, line, links);
      }
    }
  }
  return notices;
}
