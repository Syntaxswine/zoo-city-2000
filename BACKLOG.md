# BACKLOG — Zoo City 2000

**REVIEW ROUND 3 OF THE FIXES BELOW, TWO REBASES (`469c0b8`, THEN `f5016ed`), AND THE FOLLOW-UP — 2027-01-01 (branch `review-r1-fixes`; the rigs and results stay with the review notes):** round 3 scored the seven commits 8/10 with NOTHING MUST-FIX. It could not make a city that differs from its own reload: five recorded games saved and loaded before EVERY edit and EVERY month (2,624 edits, 1,123 months, 0 differences), 2,640 random edits on three saved cities (0, a Great Work crew of 90 among them); the same rigs give 5 and 15 differences on `5e5d991`. Its points off were for checks that could not fail, closed here. **The class pass.** The scripted town of `check-same-month-reload` holds no affluent home (72 occupied homes, all in poverty), and the crossings ask the class only whether a home is affluent, so the class-before-the-crossings fix was held by a hand-written class alone: moving the class pass IN FRONT OF the fields pass left all 112 steps green. Part 5 is a street that attains affluence (check-strip's metered street: two affluent homes with a driveway each, a metered strip, a third family in poverty down the road); that break parts it in month +1. And a scribble must change what it writes over: five of the fourteen field layers were written with the value they already held (no fire or police cover, knowledge, culture or civic reach in that town) and the panel's booleans passed through; now every layer is asserted to change and the booleans flip. **One class pass.** The pass after the crossings was dead work once the early one existed (nothing between them writes a class input; deleting it moved no check and no recorded game), so the month derives the class once, right after the fields. **Food assistance counts the poor by that class** (`progression.recountFood`, after the class pass in the tick and in `refreshLast`). The count is made inside the fields pass, before the class is derived, and on load the class layer was empty, so EVERY resident counted as poor: a hungry campaign town (farms 800, 647 poor on aid, 1,541 mouths) loaded as "Food for 2,341" with no shortfall in the law report and no FOOD hurt on any Inspect card, against 1,447, 94 short and 1,541 of 1,541 cards in the running city, until its first edit or month. The same on `5e5d991`; state was never touched (hashes equal, twelve months on equal). **Four more rules a check could not fail:** WHERE in the month a park visit is settled (`finishParkMonth` moved to the end of the tick passed everything while a recorded game ended as another city; an employed adult's STORED mood must now count the park in the month the visit rewards), the last chapter's garbage goal (8.5% passed for 85%) and its Great Work site (could go unasked), an edit that turns out exactly ONE animal (a compact that waited for two passed), and the loader still refusing a ZONE under a standing station (only water is forgiven). 37 deliberate breaks turn their check red (the eight new ones included), one is left green as equivalent, the control is green. **WHAT THE FOLLOW-UP CHANGES IN HOW A TOWN PLAYS: nothing** — three recorded games end identical with and without it (P 886 `add4dec2`, 2,690 `78321c22`, 2,660 `318673db`). **MAIN MOVED UNDER THE BRANCH** (`469c0b8`: frontage on parking and paved plazas, resident-lot cars for every income). Rebased without conflict. Every number in the entry below was measured on `5e5d991` and stands as measured there; on the new base: the suite is 112 of 112 (`tools/check.mjs` 1010 checks, 0 failures; no pinned hash moved); 3,187 edits and 868 months in six games, each run against a city saved and loaded just before it, give 0 differences; 2,216 recorded edits applied to a running city and to its reload give 0; a save in the middle of a month's edits parts 1 month of 345 (the undo reaching back across the save, as before); 26 kinds of unsaved state scribbled before a month or an edit reach the saved state 0 times; the dam loads on all 104 sites and four dams fired by the event step leave the city equal to its reload; two feature towns with a reload every month (168 and 120 months) show 0 round-trip, load, tick or divergence findings; saves from before the update load to the hashes they had (`d00dfdb7`, `8149aa92`). The first recorded game ends at P 886 here where it ended at 928 there: the same seven commits on either base, so the difference is `469c0b8` underneath, not this branch. **MAIN THEN MOVED THREE MORE COMMITS before the pull request opened** (`f5016ed`: resident parking strips and a Plaza brush, road access at six tiles, connected parking lots). Rebased again without conflict. On that base the suite is 112 of 112 again (1010 checks, 0 failures) and the same 37 breaks are red; the rigs in the sentence above were measured on `469c0b8`, and the ones repeated on `f5016ed` are recorded with the review notes. **OPEN, not fixed here:** a running city's food figure is as of its count inside the month, so a cub born later that month shows after the next edit or month while a reload counts it at once (display only); `lotScore` labels a stalled R lot CAPPED from the panel inside `lotsTick`, the one literal reader of the panel left in the tick (it acts on `grow`, `decay` and `p`, never on the label; SPEC §15 says why it stays); the audit rig still reports ONE class, an aid call on its RETURN leg naming a patient who is gone: 7 boundaries in the third recorded game (111 on `5e5d991`) and 5 and 26 months in the two feature towns, one call each (in the 128 town a meat cart on a 26-month drive home whose patient left or died on the way). The removal rule keeps such a call as "only the name on the sheet" until the vehicle is home — the rig is stricter than the rule, and `check-removal` holds the rule; an edit that turns residents out trims the death index (`world.deaths`, saved; the memorial card is its only reader) to twelve months at that moment instead of when the month turns, in a running city and its reload alike; the dam-art branch (`codex/beaver-dams`, `489bf9d`) shares no file with this one but now conflicts with main itself in `js/tools.js` and `js/ui.js`, and without this branch's first commit a pond under a platform still makes a save that will not load.

**REVIEW ROUND 1 OF THE DECEMBER UPDATE, AND ITS FIXES — 2026-12-31 (branch `review-r1-fixes`; `tools/check-same-month-reload.mjs`, `tools/check-removal.mjs`, additions to `check-elevated`, `check-campaign`, `check-park-visits`; 112 suite steps green):** the 51 commits `21f2624..5e5d991` were reviewed on `5e5d991` (suite 110/110, every-month reload clean on mayor towns, browser sessions with no console error; 24 planted rule-breaks, 20 caught). Four defects and three test gaps, fixed here; a second review of the fixes found three more of the same families, also fixed here. **(1) A beaver pond under an elevated station made a save that would not load.** The dam's site filter skips `elevated` tiles, but six of a station's nine platform tiles carry none, so the pond can land on a platform row or a stair corner; the loader then asked the PLACEMENT question (`platformProblem`) and threw "Invalid elevated railway". The owner's ruling: keep the situation, fix the save. Water, like fire and rubble, now refuses a NEW station only; the flooded station stands, loads, runs on, can be bulldozed and cannot be rebuilt on the water. **(2) A save in the month of an edit reloaded to a different city** — the 2026-09-04 entry below, reopened: the op-time re-plan closed the traffic hole, but the loader still planned commutes by hand and flagged nobody stale, so a worker an edit had cut off (a road bulldozed: 16 of them; a tortoises-only line over a crew of 10) lost the job in the running city and kept it forever in the loaded one. `rebuildDerived` now uses `replanStale(release:false)`. **(3) The same bulldozer on the same saved state sent one family to two addresses**, because `bestHome` read last month's opening fields and street sellers in a running city and fresh ones in a loaded city; a bulldoze that evicts now recomputes both first. **(4) Records that kept an animal who was gone**: one that moved away or died off the street stayed in the ambulance's care and on its run sheet, and in the crossing-wait ledger (840 ghost entries in one 236-month game); `removeCitizen` now clears the street's books, its own and nobody else's. **(5) The census counted the dead.** It does not test `dead`, it counts the list, and the list was compacted before it only after a street death: a penned animal sent to market, or a family a bulldozer could not rehouse, was counted that month unless an unrelated street death happened (a cleared town: P 739 on the panel over 272 living, and a reload of that save counted 272 — two cities). The tick now compacts before its census always, and the bulldozer compacts at the op, as the police actions do. **(6) Two rules inside the tick read what a save does not carry.** The county's forced rate in receivership read the panel (`world.last.demand.n`): 11 against 10 in the month a town crossed 1,600 residents, and a different city from there (P 1,619 against 1,661 two years on). It reads `world.now`. And the street crossings read last month's class layer (who owns a reserved space, so who drives); the class is now derived before them. `check-same-month-reload` scribbles over the panel, the class layer, fourteen fields and the street before each month of a year and requires the same city; the reviewer's wider poison rig (26 kinds of unsaved state, a month and 19 to 36 edits each, three towns) finds none left. **WHAT CHANGES HOW A RUNNING TOWN PLAYS** (one change at a time on `5e5d991`, two recorded games; P and state hash at the end): *the census compact* — a town parts from its old course at its first pen slaughter or unhoused bulldozed family (138-month game P 904 → 928; 236-month game 2,563 → 2,706); *the eviction recompute* — evicted families choose from the city as it stands (236-month game, 161 bulldozes: 2,563 → 2,553); *the forced rate* and *the class before the crossings* — no change in either recorded game, and a change wherever a town in receivership crosses a population step or a home beside a driveway changed class last month; *the removal scrub* — the hash moves (`safety.waits` loses its ghosts) and the town does not; the loader fixes and the aid change move nothing in an unbroken run. All together: 928 and 2,690. No pinned hash in the suite moved, which also says no golden covers a pen town. **Test gaps closed:** the Treasury goal of the last chapter (any debt passed), the Metropolis target (15 residents passed for 1,500), and `finishParkMonth` in the real tick (every check stepped it by hand, so deleting the call left the suite green). Every fix and gap was broken on purpose in a copy, the second reviewer's surviving breaks included (a block or a drag eviction skipped; everyone's records scrubbed instead of one animal's). **NOT IN THE TREE:** the screen that floods every kind of dam-eligible site (tents, painted ground, empty lots, trees, rubble, flood, platforms: 104 sites in two cities, none fails to load now) and the one-change table are one-off rigs kept with the review notes, not checks. **OPEN, not fixed here:** a town saved before water and power existed loads into a 92-tile shortage and the §552/yr emergency charge; `railCustomers` is about a third of a month's cost in a rail town; the dam can also lay its pond on a visitor's tent (it loads; the tent stands in water); a running city between months still holds the fields its last month OPENED with, so an op that reads one must recompute it first, as the eviction now does (none other is known: 2,334 recorded edits in four games, each applied to a running city and to its reload, gave no difference; a save placed in the middle of a month's edits parted 1 month of 345, and that one is an undo reaching back across the save, which the undo stack, unsaved by design, cannot follow); the fields pass counting Food assistance before the class is derived stood here as open and was closed on 2027-01-01 (the entry above; the town quoted for it, aid for 1,543 residents, had food for 4,743, so its count could not have mattered whatever read it).

**THE MEAT MARKET AS A PLACEABLE 3×3, AND FOUR LOOKS — asked 2026-09-24; M BUILT 2026-09-26 (`8cb6f35` instruments · `01aa0bb` the market · `e052aa9` the guard's month · `5f1aab4` the street trade · `991991e` the art · `05ce7eb` the retirement · the words — [the proposal's status](docs/PROPOSAL-MEAT-MARKET-2026-09-26.md) says what the build changed); L1–L4, Qz, Q1′ OPEN (the handoff is [HANDOFF-THE-MEAT-MARKET-AND-FOUR-LOOKS-2026-09-25.md](docs/HANDOFF-THE-MEAT-MARKET-AND-FOUR-LOOKS-2026-09-25.md)):** the owner — *"i want to change the meat market into a placeable 3x3 for light and high density. the models need to be redesigned. i'd like a few variations. so thats a coding and aesthetics change."* A SIM change, an art redesign and a save question, and it reverses the owner's own ruling: the crime-and-punishment design made meat a ZONE because *"a zone gets drag, undo, density, the tier ladder, decay, the WHY NOT line and the art audit for free; a placed civic gets none of them"*, and gave it its own valve because civic jobs count as shop jobs, and 48 meat jobs counted that way starved real shops. Today a hall is a zone and a tier (`isHall`, `meat.js`), about 25 modules test the zone for themselves, and no fixture in the tree has a meat lot. The owner answered five of the six questions on 2026-09-25: the zone goes; one tool, with H choosing Light or High; the market GROWS, and its sprites are the stages of growth (*"the reason for multiple sprites is to show the growth of the market"*); it costs what one meat tile cost to zone (§12); and old saves may break (*"the player base is basically me"*). The last two were answered on 2026-09-26: *"for light it should be 3-27 jobs / for heavy 27-180 / … 3-27 in stepped increments with different sprites"* (so Light grows too, which overrules my lean). In the same message the owner added a STREET TRADE: *"what if you didn't have the meat market and people were just trying to sell it on the street, this would turn the negative effects of the meat market into a walking hazard."* The design is written as [PROPOSAL-MEAT-MARKET-2026-09-26.md](docs/PROPOSAL-MEAT-MARKET-2026-09-26.md). It has seven stages on one ladder (a bare site; 3 / 9 / 18 / 27 jobs for Light; 27 / 72 / 180 for Heavy), each with its own sprite and smelling as the zone did for the same jobs. Where there is no market, or under prohibition, sellers work a pitch that moves every month. Each pitch carries a stall's dread and crime and the buyer's pull on killings, and exposes the prey that walk past; the mayor gets nothing from it. It waits on the owner's OK to its Part D. Beside it, four looks I proposed when asked, none ruled on: the one-box factories get a roofline (`sawtooth`, `stack` and `tank` are in `BLOCK_KIT` and no factory uses them), street lamps that come on at dusk (a head in `-` is free; a pool of light is a decision), shirts that say where an animal works (the owner's taste), an earth edge under the map. And two questions: which zoom the owner plays at (a 2× head is never seen at zoom 1, so it decides T4.1's place), and Q1 shot again on a dense block.

**THE NEWS MIX — WEDDINGS — found 2026-09-26, BUILT 2026-09-27 (a section of their own; the pop-up OPEN):** `tools/newsprobe.mjs` (an instrument, not a gate) holds people stories to 40% of the news. Since crime took its own section of the reader (2026-09-26) it reads them against the NEWS section, where they were 52.4 / 42.3 / 56.4 / 33.3% on seeds 7/3/5/11 over 30 years, and 69–77% in a policed town. The cause was the WEDDING story (`1e9d983`, 2026-09-07): 274 of seed 7's 808 rows, 794 of a policed town's 2,052. (An earlier version of this line blamed the meat market — one market making fewer meat headlines than eleven zoned halls. That was a guess, and the tally says weddings; the market only tipped seed 7 across the line. And I told the owner weddings were "69–77% of what's left" of a policed town's news: that is the PEOPLE share, weddings included; weddings alone were 60–67%.) The owner, 2026-09-27: *"lets give weddings their own tab"* — built as the reader's seventh chip by the roster column crime uses (`TICKER_WEDDING`; SPEC §11b): the news chips, the badge and the News tab's list hold no weddings, and the budget is met again, 21.8 / 14.2 / 22.1 / 9.0%. OPEN, the owner's call: **a wedding has never popped up** — the roster had no WEDDING row, so `TICKER_FLASH` never matched it, although the generations proposal made the procession "the ticker moment" and story.js offers the line to the month's pop-ups. It still does not. If it should, the cheap shape is crime's: one pop-up a month at most, a count when there are more (six 30-year towns wrote 9–31 weddings a year).

**SPRITE UPGRADE — proposed, GREENLIT, TIERS 1, 2 AND 3 CLOSED, TIER 4 UNDER WAY (T4.0 AND T4.2 BUILT, T4.1 NEXT) — 2026-09-22/24 (sessions 21–22; the list is [PROPOSAL-SPRITE-UPGRADE-2026-09-22.md](docs/PROPOSAL-SPRITE-UPGRADE-2026-09-22.md), §4; the why and the traps are handoff §43 and §44; the STANDING BRIEF for whoever takes Tier 3 or Tier 4 is [HANDOFF-THE-SPRITES-2026-09-23.md](docs/HANDOFF-THE-SPRITES-2026-09-23.md) — the laws, the instruments, what is PROVEN against what is a GUESS, and the traps that are classes (eighteen by T4.2); nothing in the arc touches a sim rule, a saved byte or a knob):** the owner — *"how would you upgrade the sprites for animal city 2000?"* → *"you are greenlit to work on the problems you identified. start with documentation so you have a list to cross off as you go."* Diagnosed off a freshly regenerated `docs/shots/scene.png` (through `js/iso/painter.js`, so the picture judged is the picture played) and measured before anything was proposed: **nothing in the game casts a shadow** — nine `grep -i shadow` hits, every one a comment about *face* shading — and **66.0% of every standing pixel is a TOP face** (1,069,841 of 1,621,148 across 315 box recipes), the largest surface in the game carrying the least information. Four tiers: T1 the flatness (cast shadows from `RECIPES`, contact darkening, walker foot blobs, a dusk tint table) — **additive, no existing sprite changes**; T2 material vocabulary (four new ramps, zone-legible roofs, roof furniture); T3 window states, setbacks, ground variety; T4 authored species heads. The sequencing is set by the five ART GATES written out in §2c — the prism gate and the ink-identity gate together are why a cast shadow can never be a box in a recipe. Baseline green on `4bb38b6`: **970 checks, 0 failures**. **TIER 1 BUILT THE SAME DAY (T1.1–T1.4; `js/art/shadow.js`, the two union passes in `js/render.js`, `tools/check-shadows.mjs` 22 checks, `tools/shadow-sheet.mjs`):** the shadow of a box turned out to be a RECTANGLE — the shear runs along one axis and a box's a-range and c-range are independent intervals, so `a ∈ [a0 + k·c0, a1 + k·c1], b ∈ [b0, b1]` is the whole of it and the z-buffer unions them for free. 315 of 315 recipes cast; citizens, trees and tents get an ellipse that is NOT stamped into the pose (`allCitizens()` still 3236). Masks are unioned OPAQUE into a scratch canvas and blitted once per density, so two neighbouring shadows do not compound into a smear. **`art-dump` on the finished tree: 3,651 sprites and the palette, NONE MOVED** — the additive claim proven, not asserted; `setShadows(false)` returns the pre-shadow frame byte for byte. TWO PROPOSAL CLAIMS WERE WRONG AND THE PRE-REGISTERED CHECKS FOUND THEM: k=0 is the PLAN's ground footprint, not the tile diamond; and ink is NOT monotone in k — a roof slab slides its shadow off its own footprint, so area dips before it grows (`C3x3-emporium-1`: 8,855 → 8,772 → 9,863) while REACH is what cannot decrease. Mutation-tested 5/5 after the first round found two gaps in the gate itself (shadows-off-by-default survived; the key check compared the constant with itself). TRAPS: a shadow's bounding box need not contain the anchor (the security camera, fixed with a face-less `extent` box); at zoom ≥ 2 the renderer blits the HI-RES TWIN, so an ownership check that samples the 1× rows reads 176 false positives that are zero at zoom 1. T1.5 (dusk) split off — it carries Q2.

**TIER 2 BUILT 2026-09-22 (T2.1-T2.3; `js/art/roof-furniture.js`, three added ramps, `ROOF_OF`):** the roof says the ZONE now -- R terracotta, C light concrete, I rust, M dark slate -- routed through ONE table that reaches the six base families, `building-plans.js`'s `cap()` helper (already the choke point for all twenty-four authored variants) and `blocks.js`. Three ramps added (`tile` BCDE, `timber` LMNO, `fabric` PQRS) with `ADDED 12` keys and NO existing key or sprite moved; `furDark` deferred to T4 where its consumer lives. The recolour moved 84 sprites and changed the ink of NONE. Then roof furniture, FOUND rather than placed: `decksOf` returns the tops a recipe already exposes to the sky and lays rails, plant rooms, vents, tanks, extractor stacks and washing lines on them, so a family that changes shape keeps its furniture (the idea is `socketsFor`'s, widened from one point to every deck). TOP 66.1% -> 63.4%; the BARE-QUAD share -- added to faceprobe because a parapet's cap is itself a top face and the headline share cannot see this work -- goes 77% -> 56% on a store, 68% -> 44% on a shed, 55% -> 33% on a tower. The furniture CASTS ITS OWN SHADOWS with no shadow code touched (9,640 -> 9,748 px), the dividend for having put the shadow on the recipe. TRAP: railing every deck made CONCENTRIC BULLSEYES of the hipped R roofs (a stepped slope is four inset decks); a pitch step carries the next on ~77% of its area and a flat roof carries a plant box on a few per cent, so `coveredShare < 0.35` separates them with no family declaring itself. NEXT: T1.5 dusk (carries Q2), then Tier 3 (window states, setbacks, ground) and Tier 4 (authored species heads). Handoff §43 carries the ten traps, including the three that cost the most: a shadow's bounding box need not contain its anchor; at zoom >= 2 the renderer blits the HI-RES TWIN, so an ownership check on the 1x rows reads 176 false positives that are ZERO at zoom 1; and an exit code read through a pipe is the PIPE's, which reported a real suite failure as green for a round.

**TIER 1 CLOSED 2026-09-23 (T1.5, dusk; `js/art/dusk.js`, `tools/check-dusk.mjs` 113 checks, `tools/dusk-sheet.mjs`):** the evening is ONE key -> key table through the same `rasterize(rows, tint)` door a species skin and the water's cycle already use, so every sprite in the game goes dark at once and not one is re-authored -- **`docs/fixtures/art-baseline.txt` does not appear in the diff**, 3,651 sprites and 74 keys, `TOTAL 86cc0399`, byte for byte what Tier 2 left. THE MECHANISM: `litSkin` has always given a ramp's BRIGHT rung to the top face and its DARK rung to the end, so **the ramp index already says which way a surface points** -- warm the bright rungs toward a low sun, cool the dark ones toward the sky, and a table with no geometry in it lights the city from a direction. Each key's evening colour is then projected onto the nearest key the palette already has (found, not authored), with a 60% toll on leaving its own ramp so terracotta stays terracotta (`BCDE -> 1BCD`; 36 of 64 stay home). The lights and the marks are fixed points: a lamp does not dim because the sun went down, and the zone chalk was hand-tuned once already to not vanish into the lawn. FOUR CLAIMS BROKE ON THE PALETTE: (1) "a rung cooler" is half of it -- the floor is PINNED by the shadow key's near-black claim, so an evening taking its darkness out of VALUE runs all fifteen ramps' dark rungs onto FOUR keys; the dim is a fifth, the cool is two thirds, and the rest comes from the shadows (dusk MULTIPLIES `SHADOW_K` x3.2, so Q1 still owns the length); (2) a `night` ramp built for that was **taken out again** -- worth 0.1 of a luminance point and the same four rung-0 destinations either way, because what starves the dark end is the floor, not the hues at it; (3) "the ground is never brighter than the same key standing" is false of the TRANSFORM -- the sky has a luminance of its own (65.3) and a key darker than it gains by seeing more of it; (4) the monotone floor never fired once over 6,000 adjacent pairs and a mutant deleted it with the suite green, so it is gone. The GROUND PLANE is the one facing the renderer knows for certain, and it takes its own deeper table (mean -30 without, -45 with). **Q2 IS ANSWERED BY THE SIM:** a tick here is a MONTH, so the only clock available would make dusk a SEASON -- it ships as a mode, an Options checkbox beside the cheat and `/`, as THIS BROWSER'S preference, because a city sent to someone else must not arrive at nightfall. And the knob is NOT SMOOTH (5 of 64 keys move at 0.1, 67 at 1.0; between 0.4 and 0.7 only 11-20 stay in their own ramp), which is why one setting ships and the sheet shows the middle on purpose. Mutation-tested 9/10 after the first round found four gaps, one of them the class that survived `check-shadows` too: **a check that iterates the module's own list moves with the code.**

**TIER 3 OPENED 2026-09-23 (T3.1, window states; `js/art/building-character.js`, `tools/window-sheet.mjs`, Part E 8 → 18 assertions):** a window was a light switch -- glass, or the lit key -- and `characterSprite` now returns what the pane HOLDS: a drawn blind, a plant in the window, a boarded pane on a building old enough to have lost one. Still ONE return in ONE face function, on the same 2x3 grid of world-unit cells the lights have used since People E, and **`art-dump` is unmoved: 3,651 sprites, 74 keys, `TOTAL 86cc0399`** -- everything a pane can hold was already in the palette (fabric for the blind, timber and slate's dark rung for the boards, canopy for the leaves). THE APERTURE MEASUREMENT CAME FIRST AND SHAPED EVERY STATE: over the 192 glazed plans there are **17,473 window cells carrying glass and a cell is on MEDIAN only a THIRD glass** (2.0 of 6 world units²) -- 15.8% hold glass in the bottom third only, 12.2% in the top third only -- so a state painting a fixed sub-rectangle of a CELL paints nothing on a sixth of the city and covers everything on another eighth. A state is therefore whole-cell (blind, board) or FOUND FROM THE APERTURE by probing the skin underneath, which is `architecture-detail.js`'s own `edgeV` move. **THE FIXTURE HASH WAS A FUNCTION OF THE LIGHTING HASH AND SEVEN CHECKS WERE GREEN OVER IT:** the lights use `(3cu + ck + phase) & 3`, the fixtures were given `(5cu + 11ck + 7phase + 3) & 15` on the reasoning that (5,11) is not a multiple of (3,1) -- but **5 ≡ 1 and 11 ≡ 3 mod 4**, making the second form exactly `3·cell + 3 mod 4`, so cell class 1 could never carry a blind, classes 2 and 3 never a plant, and the backlit cloth on a facade did not move when the building filled up (11,690 px at lit 1 AND at lit 2). Any linear form mod 2^n reduces to a linear form mod 2^m; both hashes are the terrain's avalanche now, and **an EXISTENCE check cannot see a lock** -- the three that replace it demand a number that MOVES. TWO THINGS WERE MEASURED OUT: the plant's POT (14 px of 54 at 4x, nearly all of it under the detail pass's sill, and at 1x it inverted so a window plant read as a BROWN pixel -- the same move as the evening's `night` ramp) and the plant's one-way probe (the owl landmark's perch windows are 0.8 units tall and a 1.4-unit band swallowed them whole). The detail pass had to be TOLD what an aperture is: a character box now carries `aperture()` saying where the BARE skin's glass ran, or a blinded pane reads as wall at 2x and 4x and loses its frame.

**T3.2 BUILT 2026-09-23 (setbacks and awnings; `js/art/buildings.js`, `tools/massprobe.mjs`, `tools/skyline-sheet.mjs`):** MEASURED FIRST, and it re-read D3. `massprobe` (passive: `fill` = a plan's rooms over their bounding prism, `deck` = a level between the street and the top, at zoom 1) found "R, C and I are the same prism" had become true of FOUR PLANS: session 1's two-storey, apartment, store and tower were the only R/C tier-2/3 plans that were one box with a lid (fill 1.00, deck 0.0–5.3%), drawn by a third of those lots. They step back now — a terracotta porch roof round a set-back upper storey; an 8×8 front-corner terrace with a balustrade and a planter; a glass shop floor under a canvas awning with the storeys set back; a tower on a lobby podium — on BOTH street faces, because `flipPlan` mirrors boxes and not skins. `art-dump`: eight sprites moved, the palette line did not, `TOTAL f910d9fe`; city-wide one-box plans 51 → 43. TRAPS: an awning d deep hides 2d units of wall under it — the first canopies took the store's door 36 → 15 px and the tower's 36 → 9, and the pre-registered door count caught it — and a gap left for a door must allow for the SHEAR; `fill` counted the slab between two storeys as void and flattered the apartment to 0.848 (0.875 honestly — the metric was fixed and the terrace grown, not the bar moved); RECIPES grows with every lit building drawn, so the probe reads PLANS. The roof furniture cannot tell a terrace from a pitch step (median coverage 0.63 vs 0.65), so the balustrade is drawn into the plan. Two fixtures T3.2 exposed went first, each alone: check-dusk's "open lawn" samples were a wall, the river and a tree (`b39866c`), and two sheets had been stale since T3.1 (`c61920c`). Verified on the DEPLOYED Pages build, the preview slots all being held by other chats: four hashes as art-dump says, a 218-lot block in a real browser, no console messages. Handoff §46; the standing brief carries the four things to know before massing a plan.

**TIER 3 CLOSED 2026-09-23 (T3.3, ground; `js/meadow.js`, `js/art/terrain.js`, `js/render.js`, `tools/check-ground.mjs` 51 checks, `tools/groundprobe.mjs`, `tools/ground-sheet.mjs`):** MEASURED FIRST, and the list's diagnosis was half right: the eye was counting not a REPEAT but a QUILT — the three grasses are three brightnesses (tile means 117.5 / 122.8 / 112.6 luma) and each was exactly one tile, so a field was a patchwork of diamonds. `groundprobe` reads it off the renderer's frame: the step across a tile edge over the step across a line through a tile was 2.46 / 3.80 / 5.13 at zoom 1/2/4. THE GRASS IS KEYED OFF ITS CORNERS NOW (`692b2b3`): a level (kept · meadow · rough — which ARE grass-0/1/2) on every tile vertex, a tile drawing its four corners interpolated, so no edge can step — **0.96 / 0.99 / 1.01**, against a seamless control's 0.96 / 0.99 / 1.16; the repeat 13.6 → 4.9 points. Kept wherever the city has made something (so every road and chalk margin meets its own grass), meadow and rough elsewhere from the world's saved tile bytes; 31 corner combinations × six dithers, 183 sprites added, none moved, no colour. WORN PATHS (`a416748`): I first wrote that no walker crosses grass, read off `walkers.js` — but a commuter walks the path the SIM stored, and `fields.js` lays a station's FORECOURT into it tile by tile, so `wornPaths` reads those steps off the stored paths and `art.footpath` wears an earth track exactly where they run (30 sprites; trodden below four walks, worn from four; no scripted town wears one, a player's set-back station one or two tiles an end). BOTH PRE-REGISTERED BARS INDICTED SOMETHING: the seam bar its own METRIC (1.71 on a control that cannot have a seam — one fixed pair of strips read six dither patterns) and the repeat bar the DESIGN (four dithers 6.4 against ≤ 6; six read 4.9). The gate checks the frame pixel for pixel — every open tile is the sprite its own corners, byte and walks name — and 24 of 24 mutants die; the suite's own twin gate refused the first paths (a thin trodden path drawn per pixel was another path at 2×, 19% light), so which pixels are earth is decided world-sized now. First, alone (`e2ace35`): `building-variants/` had been stale since T1's shadows and `scene.png` since T3.2, because no refresh ran the tools that write them. Handoff §47; the standing brief carries the five things to know before touching the ground, and two new traps (14: a claim about a consumer is a claim about its producer; 15: a metric needs a control before it gets a bar).

**TIER 4 BEGUN 2026-09-23 — T4.0, THE COATS (`b72bea7` · `a2dc8ea` · `bfb93e8`; `js/art/citizens.js` `COATS`, `js/art/citizen-detail.js`, `js/ui.js`, `tools/check-animals.mjs` 15 checks, `tools/zooprobe.mjs`, `tools/zoo-sheet.mjs`):** the standing brief said to start from the coats, and they were worse than it said. `zooprobe` pulls each animal apart into its FORM (the figure in one coat, against one animal mid-stride) and its COAT (against one animal shaded): **7 coats for 14 species** (not 8 — the tortoise wore the fox's), the **beaver and the bear ONE ANIMAL**, **five dark coats FLAT** in their shaded look (one rung down a four-rung ramp, the lit and the shaded body land on one key — 18% of the kit's citizen sprites), and the **dark greys 4.0 from the road**, closer than the olive tortoise that "vanished into the lawn" (9.8) ever was. The coat table moved from the sim's roster into the kit, byte for byte, then got fourteen coats from ramps that existed — red fox, coral pig, ginger cat, brown bear, tawny owl, rufous hawk, warm greys because the cool ones are the road's — with **no key added**: `furDark` was built, its keys fell within ΔE 4.2 of existing ones and it re-mapped seven keys of the evening, so it came out. 2,774 sprites moved, all animals, none in size, anchor or ink. The gate reads the pre-T4 table in the same run as a control that must fail exactly as measured; 15/15 fault mutants by aim, one neutral that passes. On the way the 2× pass was found to have NEVER reworked the hawk's fur (0.0% — it found fur by ramp, the hawk is `earth`) nor the tortoise's (2.4% — its outline meant no edge ever fired); it asks the composer now. Handoff §48; standing brief traps 16 (a clamped shift puts two rungs on one key — three times in one item) and 17 (a mutant killed by the wrong check proves nothing; a survivor may not be a fault).

**T4.2 BUILT 2026-09-24 — THE BUILDS (`01cf866` · `4ea9e5e`; `js/art/citizens.js` `BUILDS` and the `stout` body, `tools/zooprobe.mjs` `zooReadings({ builds })`, `tools/check-animals.mjs` 21 checks):** the big build carried four figures the eye could not split without the fur — the bear and the pig 3.5 apart (FORM, the coat taken away), the beaver and the bear 4.0, against a bear mid-stride 5.7 from itself — and the beaver and the pig stood 1.08 strides apart in coats too alike for the eye to split. **One new body cannot part three animals that must each stand apart**, measured across every assignment of the six in a lab worktree; the tables that brought all four to the small build's own closest pair put the wolf or the pig on the slim body, and a slim pig is not a pig. So the PIG wears a third build, `stout` — a barrel on thin legs, the belly out on the side it faces, the back flat so its tail still shows — and the BEAVER wears the small one, where its paddle shows facing SE for the first time. bear/pig 3.5 → 10.4, beaver/bear 4.0 → 14.0, beaver/pig 5.9 → 14.6; bear/wolf stays 6.7 (1.18 strides), their coats twice the shade floor apart. The instrument went first, no sprite moving: the build table exported and an instrument's hook (`opts.build`) so the old bodies are drawn by the kit's own composer — T4.0's control is read on the bodies it was measured on and T4.2's in the same run, rather than their expected numbers being "changed deliberately". The gate: no two figures closer than a stride; where the coat cannot split two animals the figure must, 1.4 strides (the rabbit and the mouse, 1.48, the witness); only the beaver and the pig moved. 256 sprites moved, none in size or anchor, no cub, portrait or colour. On the way T4.0's own check that FORM ignores the coat was found comparing two readings of the same sprites — green whatever FORM was made of — and replaced by the property (standing brief trap 18). Handoff §49.

OWNER CALLS OPEN (§5): **Q2 IS ANSWERED BY THE SIM** (a mode, not a clock -- there is no hour in this game). **Q3 IS ANSWERED BY A FRAME** (terracotta kept -- `docs/shots/scene.png` against its predecessor). **Q1 IS SHOT AND WAITING** — `docs/shots/sheet-shadows.png`, one town and one camera with only the knob moving: no shadows · k=0 (0.77% of the panel changed) · 0.25 (4.12%) · 0.55, the default (7.96%) · 1.2 (10.30%). NEXT: **T4.1, authored 2× heads** (ask first which zoom the owner plays at — a 2× head is never seen at zoom 1; Qz in the meat-market handoff) — on a shared build two animals are only their heads and their tails (handoff §49), so the head carries more than it did; a twin may not expand the 1× silhouette (`check-closeups`) and `CITIZEN_DETAILS.authored` says what the composer drew and where. OPEN from T4.2: the bear and the wolf share the big build 1.18 strides apart (their coats split them, 35.1 against a shade floor of 16.6, and the one-coat rule refuses the day a coat change closes that); cubs share one body and zooprobe has never read them; the stout's shape and who moved are taste inside two rules. The whole ledger, done and unfinished, is the first section of the standing brief. OPEN from T4.0: `species.js` still carries `fur`/`furShift`, read by nothing but check-animals' control — a sim-side commit should remove them, and must rewrite that control's premise check with them (it asserts those columns ARE the pre-T4 table); the beaver's 2× rule reads `ramp === "earth"` and has never fired on a beaver without a sack; a coat at the top of its ramp gets less edge light at 2× (the wolf 18.2% → 10.0% of its fur reworked, inside the gate); the coats are taste inside four rules and nobody has watched them in play. OPEN from T3.3: scatter as OBJECTS (flowers, stones) was not built, since at zoom 1 each is a pixel of a non-grass key and every such key on the ground already means something; the meadow's numbers are taste nobody has tuned in play; a path is worn on open grass only (a forecourt across chalk, a park or rubble shows none). OPEN from T3.2: the roof furniture's terrace question (a class change for `roof-furniture.js`, numbers in handoff §46); NO GATE SEES A HIDDEN DOOR (twice now — the meat hall's annex and T3.2's canopy draft); 43 plans are still one box — the industrial sheds and works, the tier-1 shops and cottages, the meat stalls (`node tools/massprobe.mjs` names them; L1 in the meat-market handoff takes the industry first, and its item M redraws the meat). Whoever takes them should know the cemetery is still 88% roof and 74% of that one quad.

**Campaign targets RE-SET 100 → 400 → 800 → 1,200 — 2026-09-14 (session 20; `docs/CAMPAIGN.md` Chapters; the one table is `CHAPTERS` in `js/sim/progression.js`, and the Rules tab, the new-city form and both fixture files now READ it):** the owner on the review's first open decision: *"thats a good point, lets lower the target. but that suggests implicitly that the later targets also need to be lowered"* → *"100 → 400 → 800 → 1,200 sounds right, lets try it out."* Measured before the change (scratch `campaign-ceiling.mjs` = the calibrated free-play mayor on a campaign map with farms kept ahead and the chapter LOCKS bypassed — the ceiling; the review's weak Low-density player — the floor; neutral taxes, disasters on): the floor reaches 400 in 1.8–2.8 y and 800 in 4.9–16.3 y on two of three seeds (seed 3 sinks into receivership from year 5 at ≈ 530); the ceiling reaches 400 in 3.0–3.8 y, 800 in 4.3–4.8 y and 1,200 in 6.1–9.0 y, then plateaus at 1,400–1,500 and never saw 3,000 on any of five seeds (1,500 took 104–373 months). The economy is untouched — a Low-density town still runs a deficit past a few hundred animals (`UPKEEP_CITIZEN` §12 vs Low R tax); the Metropolis is earned by fixing that. OPEN: the Chapter 5 sanitation goal (90% coverage, backlog ≤ 25%) has not been played through by either scripted player (neither builds works); a play-through that reaches the Metropolis is owed.

**Hostile review of the campaign/healthcare/governance commits — 2026-09-13 (session 20; `docs/REVIEW-HOSTILE-2026-09-13.md`; `tools/check-hostile-review.mjs`, 17 blocks, 19/19 reverting mutants caught):** nine commits by another agent (`a925df5..7b59fbb`) reviewed under three lenses. FIXED: the Butchers' licence and the Scrubbers restored for a town with no Governor (striking them had re-rolled every free-play event stream past 15 I lots; the licence is owner-ruled, SPEC §9c); `governanceUnlocked` DERIVED, not a stored bit (undo/bulldoze of the mansion left the town governed and un-hashable); food aid no longer passes a chapter (`infrastructure.farmFood` is the gate); the Chapter 1 gate reads the TARGET, not the head-count (four farms held only at exactly 100; 22–38 months → 10); governance ops pay `canSpend` (receivership bought scrubbers); a flags-less save loads; trees/walls/Use open in Chapter 1; a locked palette click flashes its reason; README/SPEC/flash/undo copy. THE FALSIFIER: `NO_MEDICAL_PENALTY=0` on the suite's scripted city returns the pre-merge `366 / e0833adf` EXACTLY, pending licence card included — the nine commits plus the fixes are byte-identical to `a925df5` when the one new free-play rule is neutral. KEPT: the −3% no-doctor lifespan rule (measured a chaotic perturbation: balanced −2%, estate +8% the other way at 60 y; the canary's 366 → 271 is the cascade) under accuracy-over-determinism. OWNER DECISIONS OPEN: (1) Chapter 3's 1,500 is unreachable on the current economy — six 40-y scripted runs peaked at 892–934 and entered receivership in years 6–10 (`UPKEEP_CITIZEN` §12/animal vs Low R tax); lower the target, scale campaign upkeep, or a campaign tax curve; (2) the remote — silver bevelled shell, 29 pictograms with NO visible label or key, ~840 px tall, against SPEC §11's sprite thumbnails and the field-guide aesthetic; (3) `[`/`]` are AltGr chords on European layouts and `input.js` drops altKey; `C` is Cemetery beside Commercial = 2; (4) the check.mjs over-capacity audit was widened to skip `absent` citizens because a prisoner keeps a decayed home's address — pin the sim state instead; (5) `sanitationShare` counts campers in the denominator (>10% campers can never clear 0.9).

**Parks have no workers, 2026-09-07:** the Large Park's twelve jobs are struck. The owner: *"you are correct to strike them, parks have no workers. i think the workers might have been erroneous leftovers from when the large park was still called a zoo."* `civicJobs` lists no Large Park, so the C valve no longer counts a park as a job site; a city saved while a park employed lets those hands go at load, silently (`save.releaseOrphanJobs`, no LOST_JOB chapter); the card no longer prints a park's jobs. Two regressions in `tools/check-civic-campuses.mjs`. The mayor's rigs are byte-identical (she builds only 1×1 parks).

**Generations and skills — STEP 0 BUILT 2026-09-07 (weddings, companions, the twelve temperaments, the full-home litter; SPEC §7.2, §7.5, §7.11; `tools/check-generations.mjs`; every rig hash moved, balanced `c055aba5` → `12427ef4`, estate `2ced10f8` → `747d57d3`, neutral knobs give `c055aba5` back) — the rest PROPOSED, awaiting the owner's answers:** [PROPOSAL-GENERATIONS-AND-SKILLS-2026-09-07.md](docs/PROPOSAL-GENERATIONS-AND-SKILLS-2026-09-07.md) — the owner's five rounds of rulings verbatim (§0), the measurements (§2), the design as ruled (§3), eleven open questions (§5) and a build order (§7). Five passive instruments: `tools/breedprobe.mjs` (three household-merge shapes run as a pass OUTSIDE the sim; the population ledger by decade), `tools/commuteprobe.mjs` (commute vs the benefit radius and the species' preference; the jobless' nearest open job), `tools/tenureprobe.mjs` (tenure, bands, keeper succession), `tools/lineageprobe.mjs` (the ratchet as a shadow ledger), `tools/reachprobe.mjs` (walking tiles vs Chebyshev, rail free vs priced). THE FINDING: natives never breed — a cub's sixteen-year split makes a one-animal household and nothing merges households, so the L1 wedding's household-merge rule is step zero of the arc. ROUND 5 (the same day, later): the owner wants levers for migration AND growth — *"if there is no breeding then pacification is mostly an empty threat"* — and rules that crews may commute beyond their service's benefit range. §8 measures three merge-rule shapes (births +45–55%, the town 53–65% town-born at sixty years and 84% at ninety, generation 4–5; population itself moves −20% to +2%, because size is set by jobs and homes and the rule sets WHO fills them; the pairing rule decides whether a quarter of households are mixed, seven in a hundred, or none — q1). §9 shows commute is already decoupled from the benefit radius (50–100% of every crew lives beyond it; nobody sits jobless beyond 40 steps of an open job on any rig, so the demand stretch would hire nobody there — q9). SPEC §7.2 corrected: the ×0.25 full-home litter was never wired (`BIRTH_FULL_MULT` is dead — q11) and the "move-in at 16" never existed. ROUND 7 (evening): *"migration should definitely be bidirectional. it should take more than just a fire for people to leave, it would have to be a combination of factors"* — `tools/leaveprobe.mjs` reads every departure's cause from the archive: today every one is FRICTION (a friendless house), a fire alone moved nobody on the rigs (but the homeless path removes a family with no tent tried), and the town closes at ninety years (13 in, 30 out a decade); the PUSH shadow — nine weighted factors, score ≥ 3 leaves at 0.05·(score − 2) a month — gives 1,151 departures and 3,188 arrivals per sixty years (268 out, 37 in a decade at ninety), threshold 2 is a churn machine and 4 is lumpy; the estate drains without roots (§10, q12–q14). RULED the same night: threshold 3, roots by years at home and a town-born adult, the nine factors — *"written plan only, we are about to compact after its scoped"*: **THE PUSH BUILT** later that night in two commits (`7e701e0` the fields and the tent, rigs unmoved but for the two saved fields; then the push in place of friction): nine grievances, threshold 3, `LEAVE_P` 0.05, roots by years at THIS home and a town-born adult, the MOVED AWAY line naming the reasons, card C5, the departure record carrying the score as decided, `tools/check-migration.mjs` (22 checks; 7 + 15 mutants, all caught), the falsifier `--set LEAVE_P=0` → `52fde3b4` / `c3843687` holding. ONE KNOB MOVED FROM THE SCOPE: `LEAVE_ROOTS_YEARS` 10 → 3 — at 10 the estate drained to 56–74% of its control on four seeds, at 3 it keeps 1,326–1,607 against controls of 870–1,691 (the estate rig is chaotic under disasters; with no door out it can seize and wither to 870). Balanced loses 274–693 per sixty years at 3 (the scoped 800–1,400 was calibrated on the rootless shadow). Nobody left under three as decided (§10e). NEXT: steps 1–4 (§7). Keystone handoff §36–40.

**Economic camping, 2026-09-05:** downturns and housing decay can preserve resident households in physical tents. Occupied sites block construction; families rehouse first during recovery. [Behaviour, tests and baseline changes](docs/HANDOFF-ECONOMIC-CAMPING-2026-09-05.md).

**Civic campuses shipped 2026-09-05:** five 3×3 buildings, adjacent-road placement for services, Large Park garden and separate Zoo prison, crime-specific sentencing and safe legacy footprints. 586 checks pass. [Handoff and six measured hashes](docs/HANDOFF-CIVIC-CAMPUSES-2026-09-05.md).

Open work, ranked. The design record is `SPEC.md`; the numbers are in
`js/sim/rules.js` (KNOBS). Later layers were labelled at design time so v1
could ship whole.

## Knowledge and culture — SHIPPED 2026-09-05 (session 17; SPEC §9e; handoff §31)

- [x] **University (3×3), Amphitheater (3×3), Library (2×2), Gallery (2×2)** — built as [proposed](docs/PROPOSAL-KNOWLEDGE-CULTURE-2026-09-05.md) with the owner's ruling on culture (mood AND land value) and the review's corrections; the proposal carries a BUILT note listing where the built thing differs. Keys K Y M T. `reach.floodBudget` is the half-map / eighth-map flood (whole layers nearest first, the last in tile order); `fields.computeKnowledgeCulture` the two per-tile fields; `+600·K` in the capacity law; CULTURE in mood and `LV_CULTURE` in land value; two overlays; the campus card with its reach on THIS map; Census and Rules K1; `tools/knowprobe.mjs` the dynamic. 852 checks (52 in `tools/check-knowledge-culture.mjs`), 10/10 mutants, browser-verified at both zooms, six mayor rigs byte-identical (the mayor builds none).
- [ ] **Open after the build:** the University's +600·K against the Large Park's +500 for less upkeep (the owner's call); a range preview under the placement ghost (the overlay on O shows the catchment the moment the building lands); the K-mean dynamic on the owner's control city; the school/accelerated-adulthood idea stays deferred.
- [ ] **Culture's channel RULED 2026-09-05** (the owner: *"a boon to both happiness as well as property desirability"*, later *"a prerequisite to more affluent housing"*) → the mood term AND a land-value halo through `reach.forEachWithinAll`; culture and knowledge as per-tile strength fields. Appended to the proposal as an owner ruling. Still open: the University's +600·K vs the Large Park's +500; the keys.
- [ ] **Reviewed 2026-09-05** — [REVIEW-KNOWLEDGE-CULTURE-2026-09-05.md](docs/REVIEW-KNOWLEDGE-CULTURE-2026-09-05.md): knowledge → cap is the right channel (measure the K-mean bust into camping first); culture as a mood term is a measured no-op (three readers, none fires in a growing town) — pick a channel; found in passing and FIXED in the same commit: every 3×3 campus halo was seeded from its ANCHOR tile (`node tools/haloprobe.mjs`: 169 covered tiles, now 225) — `reach.forEachWithinAll` is the one flood for a footprint and the new buildings must seed through it. Three owner decisions listed at the end.

## Wealth and class — RERULED 2026-09-06: a CHECKLIST, not points — "the affluent house MUST be in range of all of these" (session 18; SPEC §9f; handoff §35)

- [x] **The list.** The owner, on the points ladder: *"so it should not be about points in the sense that each item has a variable amount of influence, its more about a checklist, the affluent house MUST be in range of all of these, amphitheater, university, library, gallery, large park within 5 tiles, police, fire. and a shop within 10 road tiles"*. A class is a checklist now, every item required and none weighed (`KNOBS.CLASS_NEEDS`, `wealth.ITEMS`): the AFFLUENT list is the owner's word for word — an Amphitheater, a University, a Library and a Gallery each reaching the address (`world.civicReach`, a bit per building painted beside the knowledge and culture fields, which keep only the stronger), a Large Park within 5, a police station's cover, a fire station's cover, a shop within 10 road tiles; the MODEST list is the proposal's default, culture in reach and a park within 5 (unruled). Nothing else is on a list — not the air, the crime, the land value or the trees; the police station on the list is what a dense block's crime answers to. The card says which items are in range ("in range of an Amphitheater, a Gallery, police — 3 of 8 the affluent need") and which the next class wants. 68 checks in `tools/check-wealth.mjs` (922 in all), 15/15 mutants, six mayor rigs byte-identical.
- [x] **Measured (`tools/wealthprobe.mjs`, the graft is the list itself at §5,350/yr):** into the High block at year 0, the mansion in month 25 — the shop the last item for 22 months — the Russets (5 foxes) keeping the house and 149 moved out, none camping a year on; carved into the FULL block at year 5 (`--at 5 --clear`), month 66, 158 moved out; the planned quarter month 28; the control (`--bare`, four buildings and a park) never; the list's upkeep is the town's whole surplus — §1,444 at year 30 with TAX_CLASS [1,2,5] against −§46,983 with no class tax, so the progressive tax is what pays for it; justice, four seeds: mansions on 3 of 4, two affluent files (killings), both cleared, both the hall, a mansion never a hot lot (crime ≤ 11 under the cover on the list). Under the points ladder the same graft had raised mansions in months 10 and 27; under the gates never.
- [ ] **Open for the owner:** the MODEST list (culture + a park within 5 is the proposal's default); "in range" for police and fire read as their cover halos (a radius is one item away if tiles were meant); MANSION_P 0.25 against the shop that binds for two years; a mansion rises on EMPTY chalk the month the last item lands.

## Wealth and class — RERULED 2026-09-05 (night): "mansions should rise in dense blocks too. the biggest factor should be what amenities are near it" (session 18; SPEC §9f; handoff §34)

- [x] **The ladder is POINTS, not gates.** Culture at home (a Gallery 2, an Amphitheater 4), knowledge (a Library 1, a University 2), a park within 4 (a Park 1, a Large Park 2), a shop within 6 road tiles (1), water or trees beside (1) — ten in all; the street drags a point each for smoke (pollution > 40), a hot street (crime > 60) and a meat hall's dread, never more than three. MODEST at 3, AFFLUENT at 7 and culture at home (the owner's morning PREREQUISITE). Land value is no longer a rung (it is the tax's). The window admits whole blocks lying inside it — a 2×2 within, or the 3×3 block that IS it: the apartment block becomes the mansion. `world.klass`, the card ("7 of 10 points — an Amphitheater, a Library, a Park, trees or water beside; 1 off for the streets (crime 100)"; "2 more points: a University's knowledge (+1 more) · …"), Rules W1 and the MANSION line all say the points. 68 checks in `tools/check-wealth.mjs` (922 in all), 16/16 mutants, six mayor rigs byte-identical (without culture or a park an address has two points at most, and nobody leaves poverty).
- [x] **Measured (`tools/wealthprobe.mjs --dense`; `--at 5 --clear --university`; `--tax`):** the bare amenities at a High block's corner raise the mansion in MONTH 1 on empty chalk (7 points; under the gates: never in thirty years); the same graft carved into the FULL block at year 5 reads 6 of 10 for 300 months (no tile left beside it for a tree, the streets −1) and with a University raises THREE mansions in months 61–75 — 95, 151 and 173 animals moved out, 26 → 61 households in tents a year on, the town down from 677 to 436 by year 30 (293 affluent carrying 86% of the R tax); one Amphitheater reaches an eighth of the map, so its town is MODEST almost to the last address and pays ×2 — cash §203,294 at year 30 against §5,839 in the plain rig, −§338 with no class tax and §122,806 at ×1.5; the planned quarter's mansion came in month 12 (was 26); justice, four seeds: 15 files from affluent addresses in 120 town-years (was 1), every one cleared, 8 to the centre and 8 to the hall — the priority is real in the street now.
- [x] **Open for the owner (SUPERSEDED the next morning by the checklist above):** TAX_CLASS modest ×2 against a town-wide modest class; MANSION_P 0.25 against three mansions in fourteen months; a mansion on EMPTY chalk — the checklist answers the first (modest is culture and a park, not an Amphitheater's shadow) and the second (the shop binds for two years); the third stands.

## Wealth and class — SHIPPED 2026-09-05, REBUILT the same evening on the owner's rulings (session 18; SPEC §9f; handoff §32–§33)

- [x] **The owner's eight answers** (verbatim in the proposal's rulings note): *poverty, modest, affluent* · *class based on the opportunities near you* · *if there are enough positive things near you it happens naturally like when the building upgrades to an apartment building* · *less people are homed in the same area* · *the option for a progressive tax is a wonderful idea* · (the rungs: no ruling; the defaults stand) · *i like the art you picked, at some point a species specific variation is welcome* · *this applies just to the home, yes harsher punishment*. Rebuilt: class is what the ADDRESS affords this month (`world.klass`, derived by `wealth.computeClass`, never saved — no household field, no inheritance); a 3×3 is read at its HEART with nature round its border (`siteOf`); the Estate tool and plot are GONE — a mansion RISES from any 3×3 of housing whose site is affluent, at `MANSION_P` 0.25·score a month through `lots.lotScore` (`wealth.mansionWindow`, `raiseMansion`: the largest household that fits keeps the house, everyone else is moved out by `citizens.displaceFrom`); a mansion that comes apart becomes nine cottages; `TAX_CLASS` [1, 2, 5] as the progressive tax; justice by the class at the address. 911 checks (57 in `tools/check-wealth.mjs`), 18/18 mutants, six mayor rigs byte-identical, browser-verified. Art `js/art/mansion.js` (the plot sprite went with the tool).
- [x] **Measured (`tools/wealthprobe.mjs`):** the bare amenities at a High block's corner raise NO mansion in thirty years — the heart of any 3×3 inside a High block reads crime 100 (density is crime, the game's own law) and pig pollution; the quarter a player would PLAN (low density within two, a Large Park, police, one corner shop, Library and Gallery within five of the heart) raised one in month 26 on the estate layout (shops bound 19 months; the Scrapleys, 4 raccoons, kept the house and 26 animals were moved out), at §2,250/yr of upkeep that put a town of ~700 in the red for a decade; balanced never (the quarter does not fit); no file from an affluent address in 120 town-years of the justice run — the priority is real in the roll and rare in the street.
- [ ] **Open after the rebuild:** MANSION_P 0.25 against the months a planned quarter waits; TAX_CLASS [1, 2, 5] (a progressive-tax Options switch is one line if wanted); (a mansion inside a dense block — RULED that night and rebuilt: the section above); the species-skinned mansion set the owner welcomes; the centre bottleneck from the first build stands whenever an affluent file exists; the affluent "kept" look, shops as victims and a class weight in the C valve are not built.
- [ ] **Found in passing and FIXED:** the campsite guard in `ops.costOf` and the ghost footprint in `input.hoverForRenderer` both stopped at the centre — a Library could land on an occupied tent, and a Library's placement ghost was a 1×1 diamond; both read `CIVIC_SIDE` now, and a check walks every click tool's ghost against its footprint.

## Owner-reported follow-ups — 2026-09-05

- [x] **New-game actions:** Back shares the Found the City row at the far right;
  Found is larger. Browser-verified at 1280px and 390px, including Back navigation.
- [x] **Large Park and park wishes:** Large Parks now satisfy the home-based
  recreation need within four tiles of any footprint tile, including legacy 2×2
  parks. Zoo prisons remain excluded. Wishes explicitly refer to home; the remedy
  names both park types. Edge, distant-home, prison and legacy regressions added.
  Verified: 658 checks pass; hostile review 9/10 (320 independent coverage cases).
  Existing checked baselines are unchanged; cities near Large Parks now receive
  the intended +10 park mood benefit and can develop differently over time.
- [x] **Rail bridges over water:** Rail now builds raised spans for §60/tile,
  §16/tile/year. Commuters and freight use them; stations and road crossings
  remain off water. Twenty checks cover both axes, routes, costs, upkeep,
  demolition/undo, saves/continuation, artwork and beaver-pond protection.
- [x] **Flock cameras on the remote:** recovered the unmerged `origin/cameras` branch (bf659ec), including road cameras, E shortcut, coverage overlay, police investigations, wrongful arrests and watched-home effects. Browser-verified placement, cost, undo and the remote at 390px. Reconciled with current 3×3 campuses, sentencing, camping and rail bridges. See [closure evidence](docs/HANDOFF-BACKLOG-CLOSURE-2026-09-05.md).

## Building character — People E core shipped 2026-09-05

The twelve original families now have four distinct plans. The same occupancy
lights and fourteen species stamps also decorate shops, 2×2/3×3 blocks and
landmarks. Inspect names the current residents' or staff's mark; empty lots
have none. The shop-kind mapping and all simulation/save rules are unchanged.
SPEC §12.2e; handoff §25; before/after frames and contact sheets in docs/shots.

E stretch shipped: saved construction/expansion dates, ivy after 15 years and
roof patches after 25. [People finishing work](docs/HANDOFF-PEOPLE-EXTRAS-2026-09-05.md).

## The People — core integrated 2026-09-05

K, A–F core, H, P, S, X/X2 and R are integrated. G adds exported-city probes,
citizen recording and regression closure. [Results and traps](docs/HANDOFF-PEOPLE-INTEGRATION-2026-09-05.md).
C favourites/follow and E age decoration are now shipped. [People finishing work](docs/HANDOFF-PEOPLE-EXTRAS-2026-09-05.md).
Still open for this plan: the owner's control-city export and its measurements.
The historical planning discussion below is retained as design context.

**Part F SHIPPED 2026-09-03:** the paper now selects permanent-id people
stories from the monthly biography bus: one obituary after three mourners,
true declared litters without double-counting the two parent witnesses, and
one centenary writer. The fifth People chip exposes saved `who` links; a name
marks its row read, pins the living or archived citizen, centres their home
and opens the card/epitaph. January REPORTs recompute and name the current
oldest resident and largest household after removals. Existing named
crime/meat rows carry separate link ids, so their citizens are clickable
without misclassifying operational dispatches as People stories. A generated roster
registry prevents unclassified event prefixes; ordinary stories stay quiet
and only `OBITUARY 100 —` flashes. Four 30-year probe towns spend 5.6–15.4%
of rows on people with 0 dangling/lost ids. The year-30 hash moves only in
news (`stateHashNoNews` remains `7efe937b`); 428 canonical checks pass.

**Part P SHIPPED 2026-09-03:** the sixteen build tools now live in one
DOM-free registry and one 2×8 sprite palette left of the map (4×4 below 720
px high); the top strip keeps modifiers and commands. The number row follows
the owner's order, WASD is movement only, density is H, undo is
Backspace/Ctrl+Z and save-as is Ctrl+S. Palette clicks, shortcuts, live costs,
active/ARIA state and generated footer help all consume the same registry.
Focused controls and the news reader own their keys, preventing double actions
or stacked save/news screens. Renderer resize/pick, all sixteen nonblank
thumbnails, input conflicts and hash neutrality are covered by 410 canonical
checks. SPEC §11.

**Part C SHIPPED 2026-09-03:** Inspect now pins a permanent citizen id rather
than a walker. The card survives the end of a walk, reports home/custody/bear
winter truthfully, and becomes a last-home epitaph after death or departure;
portraits, exact actionable wants/remedies, the retained life chapters, linked
friends and linked household rosters make it the citizen surface. Canvas talk
bubbles remain pop-outs by the walkers. Every former citizen now has one
versioned shorthand record forever: seed 7 at year 30 stores 1,653 records in
70,103 bytes (42.41 bytes each), and a 10,000-person archive is 482 KB JSON and
builds in ~30 ms. Old object graveyards migrate once. SPEC §§7.10, 11c;
`tools/savesize.mjs`; 391 canonical checks pass after the level-crossing merge.

**Part H SHIPPED 2026-09-03:** halls now hold conserved stock from dead
bought at the door, killings, convicted sales and livestock raised to
sixteen, with carnivore meals out, explicit spoilage and a hard 40-unit cap.
H carts and sacks traverse a real road/station/rail path, but all rail and
transfer edges count as zero reach; citizen commutes price a ride at 2/9
(0.22) of a walk after X2; property/amenity/smell distance stays geographic.
The card, Census, Rules
M4–M6 and news expose it. Exact stored RIDE paths drive the visible handcart,
cub companion, pen and sack-to-hall walkers. `--layout estate` reserves exactly
two hall lots, 6×6 interiors and ≥37 physical tiles R→M; four 15-year seeds build
  both halls and conserve stock plus pen custody exactly,
  end at 4–18 units and sell 3.8–4.7 units/hall-year. SPEC §9c;
  `tools/meatprobe.mjs`; 339 canonical checks and `sheet-meat.png` pass.

**Part D SHIPPED 2026-09-03:** every citizen id now hashes to one of four
stable appearances, with a darker coat bit and one ≤6×6 species motif; cubs
keep motifs off their bodies and use a four-way coat-only treatment. The same
look follows walkers, tents, picking, carried sacks and predation victims.
Every species also has a cached 16×16 bust in three readable expressions,
half of elders wear glasses, and a fourth anchored frame animates after a
walker stands for a second. The 3,236-entry art audit includes 504 portraits
and H's twelve handcart poses;
293 checks and both independent PNG critics pass. SPEC §12.3b.

**Part A SHIPPED 2026-09-03:** Inspect now makes the nearest eight walking
citizens say one actionable need from the simulation's own mood, home, lot,
demand and tax rules. The walker carries only a stable code; `voice.js`
supplies the short line and remedy, `world.last.needs` supplies the exact
town histogram for Part C's card/Census views, and the final render pass keeps
bubbles at 10 screen pixels at either zoom. The focused truth table covers all
24 codes; six declared, coherent 1,300-resident stress municipalities replace
the final six monthly samples of one run so the 360-city-year stream covers
all 24 too, while balanced (`NO_PARK`), dormitory (`NO_JOB`) and millbelt
(`SMOKE`) towns keep distinct leaders. SPEC §14b; handoff §21.

The owner: *"a master plan for how to really improve zoo city … one part i'd
like is to be able to see the residents thoughts when they walk around. a
larger goal of relating more strongly with the individual citizens. i think
more character and variety in the building sprites might help."* And on
the first draft: *"the thought bubble text should be clues about needs,
stuff like 'i wish there was more shopping nearby'. probably the easiest
thing to do is reuse the inspect button. also the meat market should have
more meat on hand. out of 2,800 animals they only sold 20 units of meat in
the whole history of the town and have 15 in cells."* The shared keel and
the independent parts: **K** the keel (`moodTerms`, `life.js` API,
`world.majority`, `world.meat`, the shipped `storyTick` bridge, reserved art names —
lands FIRST, ½ session) then **A** needs (under the Inspect tool, the
animals near the cursor say what they want — every line is a sim term that
hurts, with the remedy under it on the card; the Census gains "what the
town wants") · **H** meat on hand (`world.meat` per hall; inflows = the
killing's sack walks INTO the hall, the hall BUYS the town's ~24 natural
deaths a year, SOLD as ruled; outflow = carnivores eat; measured first:
11 halls made §38.9k of cut with 4 killings and 2 sold in 30 y — meat is
not a quantity today) · **B** lives (a 12-entry ring per living citizen + a
permanent shorthand record after removal; save compaction pays for it) ·
**C** Inspect extended (SHIPPED: the pin is a CITIZEN; follow/star now shipped) · **D** looks and faces (4 looks per
species, portraits, an idle pose) · **E** buildings with character (4
plans per family, windows lit by fill, a species mark on the socket) ·
**F** the story channel (obituaries, litters, a people chip, clickable
names) · **G** integration. The plan's §5 is the file-ownership table; K7
copies it here when the keel lands. Measured for it: mean friends per
citizen 0.67 — the graph is thin; the plan makes that visible and does
not touch the knob. Ruled on H: *"natural deaths is a good option. selling
cubs sounds right, although i think the meat vendors would grow them to
adulthood for best return on investment."* → the hall buys the dead, and
buys livestock cubs into a PEN (`held`/`heldAt` + `c.pen`; slaughtered at
16 for 2 units; the card lists the pen by name and date). **Scale (plan
§1b):** the owner builds 6×6+ blocks with ≥ 30 tiles between residential
and meat; the scripted mayor's BLOCK 7 puts the hall next door — so the
dread smell (4 tiles), KILL_MARKET (`dread[home] > 0`) and the hall's §50
from a killing (`hallNear(…, 6)`) NEVER fire in the owner's town, and my
first draft of H ("within 6") repeated the mistake. H's law: meat travels
by ROAD and RAIL, town-wide (`hallReach` on the commute graph, MEAT_ROAD 60
walk-steps; rail and transfers cost zero for H only; a cart walker fetches
the dead and the cubs); the rig gains
`--layout estate` and `meatprobe --save` takes a real exported city. §8
still asks: `RECORD_HARD` 3 → 2, the save compaction, a weaner age.
**2026-09-03, two more parts and a fixture coming:** *"adding the control
city is a good idea, i will build one for you soon, please add on that the
save button only lets you save the game once, a load save menu would be
better. i think we also need a GUI for selecting build items. a remote
control on the left side of the screen. 1 residential, 2 commercial, 3
industrial, 4 meat, 5 road, 6 wall, 7 rail, 8 train station, 9 tree, 10
park, 11 zoo, 12 pacification, 13 police, 14 fire. 15 inspect, 16
bulldoze. i think the other buttons can stay on the top"* → **P** the
palette (`js/tools.js` ONE tool table; `js/palette.js` 2 × 8 on the left
with sprite thumbnails; **the key law** — *"wasd should only be movement,
use your judgement on the rest"* → WASD pans and does nothing else anywhere
(the news reader loses WASD stepping); number row = positions 1–10 (`0` =
park); zoo Z · pacify V · police P · fire F · inspect I · bulldoze B;
density D → H; undo Z → Backspace/Ctrl+Z; S → the saves menu on L and
Ctrl+S; density and Use stay on top) · **S SHIPPED 2026-09-03** saves (`js/slots.js` named slots per
city, save-as / load / overwrite / delete / export in one menu on S, L and
the title; the autosave one slot; a full store shows the export box — a
refusal must not lose work). The control city → `docs/fixtures/
control-city.json`, the suite's first real-save regression and every
probe's `--save`. This section (the title-screen one below) said "a
save-as name field is not built" — S is that. And *"railroads and roads
should be able to cross over each other perpendicularly"* → **X SHIPPED
2026-09-03** the level crossing (its own section below; SPEC §7.9, §12.4c;
26 checks; the three playtest gates byte-identical). **X2 SHIPPED
2026-09-04:** *"citizens traveling on the rails should move 50% faster"*
lands as a 50% increase over the former ×3: `WALK` 9, `RAIL_COST` 2 and
derived `RIDE_SPEED = WALK / RAIL_COST = 4.5`. Commute scoring and the eye
now share one law; a large frame is re-priced at every walk/rail boundary.
Against its Part R parent, the rail-less 30-year gate stays `8707f655`; H
freight still uses zero-cost rail and property distance stays geographic.
And *"road access should not be limited to one side of a
tile, as long as a tile is within 1-3 tiles of the road it has road
access"* → **R** (plan §4-R): the code ALREADY says so (`computeRoadDist`
= a BFS through any tile, any direction, ≤ ROAD_REACH 3; only a bare wall
blocks) — but `roadDist` is STALE between a road op and the next tick
(`ops.js:287` recomputes occlusion at once and leaves roadDist for the
tick; a paused city shows "no road within 3" beside a new road until
Space — probed). The owner: *"the 6x6 squares have roads around the whole
perimeter, so nothing is more than 3 tiles away"* — so the ruling lands on
the two rules that still want a TOUCHING road: a station is a door only
with a road touching it (`fields.js:492`) → within ROAD_REACH like a lot's
door; industry tier 3 only at roadDist ≤ 1 (`lots.js:110`) → anywhere with
access. Then *"i want that rule standardized, including rail and
warehouses, and zoos"* → ONE predicate `fields.served(world, i)` (the
nearest tile of the FOOTPRINT within ROAD_REACH 3; a zoo's four, a
landmark's nine) read by every rule that asks for a road — the plan's
§4-R table: zone growth, industry tier 3 ("warehouses" = the I tiers),
the station door (the walk layer links platform ↔ doorOf at WALK ×
dist), the zoo (jobs AND halo AND cap — today only jobs are gated, on the
anchor), the hall, the centre, cover; parks stay ungated and SAID; a suite
grep forbids any other road-nearness test in js/sim. And *"all sides have
access points"* → `doorsOf` = every road tile at the footprint's nearest
distance, any side; commutes start from ALL of a home's doors and end at
ANY of the job's (Dial is multi-source — free), so a citizen leaves by the
side its road goes and traffic redistributes round every block. Hash moves. R:
recompute at the op (hash-neutral, its own commit first), `served`, an
`access` overlay mode, the card's "road access: 2 tiles · door (x,y)",
`tools/accessprobe.mjs --save` on the control city. ROAD_REACH stays 3.

### The People file ownership (Part K; copied from plan §5)

| file | K | A | B | C | D | E | F | H |
|---|---|---|---|---|---|---|---|---|
| `js/sim/citizens.js` | `moodTerms`, `life: []` | `homeTerms` (one fn) | call-site one-liners | — | — | — | — | — |
| `js/sim/life.js` | API stub | — | **owns** | — | — | — | — | — |
| `js/sim/needs.js`, `voice.js` | — | **owns** | — | — | — | — | — | — |
| `js/sim/meat.js` | — | — | — | — | — | — | — | **owns** |
| `js/sim/story.js` | stub | — | — | — | — | — | **owns** | — |
| `js/sim/save.js` | tolerate `life`/`names`/`meat` | — | **owns** (compaction) | — | — | — | — | — |
| `js/sim/census.js` | `majority` | `needCensus` | — | (stretch: `notables`) | — | — | — | `meatSold`, `meatOnHand` |
| `js/sim/justice.js` | — | — | call-site one-liners | — | — | — | — | the two hall `post` sites |
| `js/sim/events.js` | — | — | call-site one-liners | — | — | — | REPORT lines (advisor fn) | — |
| `js/sim/tick.js` | resets + `storyTick` call | — | — | — | — | — | — | `meatTick` call |
| `js/sim/lots.js`, `fields.js`, `budget.js`, `rules.js` | — | — | — | — | — | `lotReport.mark` | — | M local term · dread scale · till · `MEAT_*` |
| `js/walkers.js` | `need`, `look` fields | **owns** | — | `attend()` | — | — | — | `hallLeg()` |
| `js/follow.js` | — | — | — | **owns** | — | — | — | — |
| `js/render.js` | — | `drawBubbles` | — | — | `paintPortrait` | building block | — | — |
| `js/input.js` | — | the cursor line | — | **owns** | — | — | — | — |
| `js/ui.js` | — | — | — | **owns** | — | — | — | the M card block |
| `js/main.js`, `css/` | — | — | — | **owns** | — | — | — | — |
| `js/news.js` | — | — | — | — | — | — | **owns** | — |
| `js/art/citizens.js` | — | — | — | — | **owns** | — | — | — |
| `js/art/bubbles.js` | — | **owns** | — | — | — | — | — | — |
| `js/art/buildings.js` | — | — | — | — | — | **owns** | — | — |
| `js/art/index.js` | reserve names | — | — | — | `look`, `portrait` | `mark` | — | — |
| `tools/check.mjs` | — | Part E' | Part F' | Part G' | Part C adds | Part C adds | Part H' | Part I' |
| `tools/shots.mjs` | — | bubbles sheet | — | — | looks, portraits | buildings, marks | — | — |
| `tools/*probe.mjs` | — | `peopleprobe` | `savesize` | — | — | — | `newsprobe` | `meatprobe` |
| `SPEC.md` | — | §14b | §7.10 | §11c | §12.3b | §12.2b | §11b | §9c |

The two UI parts, by file:

| file | P palette | S saves | who else is in the file |
|---|---|---|---|
| `js/tools.js`, `js/palette.js` | **owns** | — | — |
| `js/slots.js` | — | **owns** | — |
| `js/title.js` | — | **owns** | — |
| `index.html` | **owns** (layout) | — | — |
| `css/field.css` | the palette block | — | C (the card) |
| `js/ui.js` | `buildStrip` | `savesList` / `portBox` (737–785) | C (card, tabs), H (the M card block) |
| `js/input.js` | the key map reads `TOOLS` | — | C (pin), A (one cursor line) |
| `js/main.js` | resize lines | `app.save/load/resume`, the boot slot (155–200, 300–345) | C (camera) |
| `tools/check.mjs` | Part K' | Part J' | — |
| `SPEC.md` | §11 | §15 | — |

And X, the crossing: `js/sim/ops.js` (validation lines — nobody else),
`js/art/rail.js`, `art.crossing` in `index.js`, one ground line in
`render.js`, the rail sheet in `shots.mjs`, Part L', SPEC §7.9 / §12.4c.
And R, access: one call in `ops.js:287` (a different hunk from X's), the
`access` case in `render.js`'s `drawOverlay`, one line each in `lots.js`
`lotReport` and `ui.js` `cardForTile`, `tools/accessprobe.mjs`, Part M'.

Files touched by two parts are touched in DIFFERENT hunks (`render.js`,
`walkers.js`, `index.js`, `census.js`, `check.mjs`, `shots.mjs`,
`SPEC.md`); each part adds its own function/section and never edits
another's. Git merges those. `citizens.js`, `justice.js` and `events.js`
are the risk: B adds one-liners at call sites; A adds one function; H
edits two `post` sites; F edits one advisor function; D never opens them.

## Road access, standardized — SHIPPED 2026-09-04 (plan §4-R; SPEC §6c, §5, §7.9, §9b, §11; handoff §24–§24i; `tools/accessprobe.mjs`; the suite went 428 → 531 across SEVEN hostile reviews, 6 → 6.5 → 6.5 → 7 → 7 → 7 → 7, plus the owner's placeable-is-functional ruling)

The owner: *"as long as a tile is within 1-3 tiles of the road it has road
access"*, *"the 6x6 squares have roads around the whole perimeter, so nothing
is more than 3 tiles away"*, *"i want that rule standardized, including rail
and warehouses, and zoos"*, and *"the other way to think about it is that all
sides have access points."*

One predicate now, `fields.served`, asked of the whole FOOTPRINT
(`world.siteTiles`: a block's tiles, a zoo's four, or the tile itself).
`hasAccess` is gone from the tree, and no module in `js/sim` outside
`fields.js` tests a road's nearness for itself — a check greps for a second
one and the mutation sweep proves the first. Doors are every road tile at
the site's distance, so all sides are access points: `dial` takes a list of
sources, `commutePath` a list at each end, and a citizen leaves by whichever
side its work is on. A station is served like a lot (three tiles is near
enough), and the forecourt between platform and door is laid into the stored
path tile by tile, so it is walked, priced and drawn as the walk it is.
SC2000's industrial frontage rule (`roadDist <= 1` for tier 3) is deleted.
An unserved zoo loses its jobs, its halo and its place on the cap together.

**The gates, reproducible.** Measured on `46770c0` against the parent
`411d903` (which carries Parts F and P but not R). The hashes an earlier
commit message quoted were taken on a DIFFERENT parent, before the rebase,
and are not reproducible from anything on `main`; these are.

| command (all with `--years 30 --quiet`) | 411d903 | Part R |
|---|---|---|
| `node tools/playtest.mjs --layout balanced` | `771239e1` | `8707f655` → **`92b2a0d2`** |
| `node tools/playtest.mjs --layout dormitory` | `27376829` | `f86913c3` |
| `node tools/playtest.mjs --layout millbelt` | `10a8a697` | `a20db622` → **`c9cf4a1f`** |
| `node tools/playtest.mjs --layout estate` | `e48a4e21` | `df5631eb` |
| `node tools/playtest.mjs --layout balanced --stations --zoo 12` | `8ee1a3dc` | `aaac75f4` → **`f8b8fd1c`** |
| `node tools/playtest.mjs --layout estate --zoo 12` | `7a719fce` | `418c5b2c` |

The three bold ones moved on 2026-09-04 when `ops` began re-planning at the op
(the seventh review's finding 1): a town whose mayor edits roads no longer
spends the following month counting its traffic from nothing. Balanced 1629 →
1659 animals, millbelt 1563 → 1596. The other three layouts do not move,
because their mayors op less often. Everything since — the placement rule, the
tunnel axis, the census gates, the zot — is hash-neutral on all six.

Every one moves, on purpose, and the balanced gate moves for the same three
reasons as the rest: commutes redistribute over the doors a lot now has, the
industrial frontage rule is gone so works stand taller (and smoke more), and
a merge re-plans the people on it. Not a regression: over four seeds × two
layouts at year 30, mean population 1692 → 1645 (−2.8%, and the SIGN varies by
seed: −11% on balanced 11, +3% on millbelt 5), mean approval 61 → 64, mean
pollution 13.0 → 12.1, mean land value 38.1 → 38.6.

R1 — recomputing the road field AT THE OP — was proved hash-neutral on its
own, the way the plan asked, and not merely argued: applied alone to
`411d903` in a scratch worktree, the four 30-year gates come back
byte-identical (`771239e1` balanced, `27376829` dormitory, `10a8a697`
millbelt, `e48a4e21` estate) and the suite passes 428/0. Everything else in
this part moves the hash on purpose.

Measured (`tools/accessprobe.mjs --layout millbelt`, seed 7, 30 years):
**36% of zoned lots can be left by more than one side** (mean 1.37 doors),
and **6 industrial lots stand at tier 3 that the frontage rule capped at 2**.
(It read 1.42 / 37% / 11 until 2026-09-04. Those were measured before `ops`
began re-planning at the op, which changes the town at year 30 - the same
change that moved three gate hashes. An eighth hostile review caught the stale
figures being carried forward under a "every published number reproduces"
line; they are re-measured at HEAD. **The 11 was this part's own evidence that
deleting SC2000's frontage rule bought anything. It is 6.**)
Every gate hash moved and each is recorded in the commit.

Two defects the standard turned up on its way in:
- **A merge or a split changes a building's doors, and nothing re-planned.**
  A straight run kept a legal older path while a reload computed the new one
  — §15's save/load law caught it. `blocks.replanOn` marks everyone living or
  working on the footprint stale, exactly as `placeHousehold` was fixed to.
- **The scripted mayor built an unreachable zoo.** `--layout estate --zoo 12`
  put it at (26,0), five tiles from the nearest road, where it had been
  paying a +500 cap and a land-value halo for a place no animal could enter.
  The mayor now takes the first free 2×2 a road REACHES; a rig that cannot
  build a working zoo cannot measure one.

## CLOSED — a save taken in the SAME MONTH as an op reloaded to a different city (2026-09-04)

Not Part R's, and older than it: measured on `411d903`, before any of this
work. `invalidatePaths` nulls every commute; a reload's `rebuildDerived`
rebuilds them all. So between an op and the next tick the two disagree, and
the first tick after the load computes traffic from real paths where the
straight run computes it from none - pollution, land value and everything
downstream follow.

```
town: 200 citizens
  save IMMEDIATELY after a road edit: DIVERGED at month +1
  save one month after the road edit: holds for 12 months
```

Reachable in play, because the autosave is not only the 12-tick one: `main.js`
also autosaves on `pagehide` and on `visibilitychange`, at whatever moment the
player switches tab or closes it. Lay a road, switch tab, come back tomorrow,
and the city is a hair different from the one you left. Small, and real.

Three ways out, none of them Part R's to choose: re-plan eagerly inside
`invalidatePaths` (costs a full commute pass per road edit, and moves WHEN a
job is lost, which is a rule change); make `save` refuse to serialise while
paths are stale (it would have to tick or wait); or accept it and say so in
SPEC §15. The suite's own convention is already the third - every save/load
check ticks before it saves - so today the law is really "hash-equal from any
TICK boundary", and §15 does not say that.

**CLOSED on 2026-09-04**, by the first of the three ways out below: `ops.apply`
and `ops.undo` re-plan. Measured after — a road op, a use op and a bulldoze,
each saved with NO tick between, both cities run 12 months: equal at the save
and equal for twelve months, where each of the three had diverged at month +1
before. It was not, in the end, a rule call: the same hole was erasing the
whole town's traffic for a month in the LIVE game, and was farmable (the
seventh review's finding 1). **The cost the note below predicted — "it moves
WHEN a job is lost, which is a rule change" — is real and was paid for one
commit**: firing at the op made `undo` stop undoing. `replanStale` takes a
policy now (`release: false` at an op), so an op rebuilds and the TICK decides
who loses a job.

**And that workaround was itself false for one commit.** At `4b9b6d0` a settle
placed after `citizensTick` left the tick BOUNDARY stale too, so "hash-equal
from any tick boundary" was untrue as well — a fourth hostile review caught it
(`ff0656b1` vs `4a6abbbb`, no op anywhere near). Fixed by `settleDoors` calling
`citizens.replanStale`: **nothing may end a tick stale.** The op-time hole
above is still open and still a rule call, but the boundary claim is true
again, and there is now a named function (`replanStale`) that the first of the
three ways out would be built from.

**REOPENED AND CLOSED AGAIN on 2026-12-31** (the entry at the top of this
file). The measurement above saved a road op, a use op and a bulldoze with no
tick between and found them equal: it compared TRAFFIC. The hole that was left
is in who keeps a JOB. An op leaves a cut-off worker stale for the tick to
release; the flag is not saved, and the loader re-planned by hand without
setting it. So the class was "everything the running city holds between
months that a save does not carry", and four members were still out: the stale
flag, the fields an eviction reads, the panel the county's forced rate read,
and the class layer the crossings read. `tools/check-same-month-reload.mjs`
now holds an edit, a save in the same month and the unbroken run to one city,
and a year in which every such layer is scribbled on before each month.

## The second hostile review — all thirteen, closed (2026-09-04)

A second adversarial reader scored the access work **6.5/10** against
`ea014d5`, ran 49 mutants of its own and found ten survivors. Every finding is
below with what closed it. The suite went **483 → 489 checks**, and a sweep of
20 mutants aimed at exactly these lines catches all 20 (the sweep is
`scratchpad/msweep`; it runs the unmutated seed first and refuses to report
until that is green — a first draft copied only `js/ tools/ docs/`, `check.mjs`
reads `css/` two thirds of the way through, and twelve mutants came back
"CAUGHT" by an ENOENT).

1. **THE SAVE/LOAD LAW BROKE.** `fields.passable` reads `tier` and `civic`,
   and nothing invalidated paths when those changed: a building GROWN across a
   station's forecourt, or a civic dropped on one, closed a way stored
   commutes were already walking. Reproduced two ways, each diverging a month
   after a reload; `c.path` is not in `canonicalCitizen`, so the hash hid it
   for 24 months first. **Fixed** in `bb175ad`: `computeStationDoors` keeps a
   signature of the whole door graph and raises `world.doorsMoved`;
   `tick.js`'s `settleDoors` acts on it right after `lotsTick` (before the
   citizens run) and `ops.apply` after every op. Both reproductions are checks,
   on a rig where riding is NECESSARY (two road systems that never touch, one
   line across): 317 commutes crossed the forecourt, 0 left walking through a
   police station.
2. **`computeStationDoors` without its `passable` gate**, 3. **`links.fill(undefined)`**,
   6. **only the first door linked** — one check now asks the flagship
   sentence: the doors the card lists (`doorsOf`) and the edges the graph
   rides (`world._stationDoors`) are THE SAME LIST, in the same order, asked of
   every platform after a build, after two years of ticks, after a reload and
   after an op on a forecourt. Plus the consequence: two identical lines, one
   with its north end behind a river, and the rabbit crossing the city walks to
   the far one rather than boarding the near one it cannot reach.
4. **The civic clause of `passable`**, 10. **the "dead" bridge clause** — both
   already pinned by the rulings table `572b5d2` added after the review was
   taken, and both die today. The bridge clause is NOT dead and is now
   documented as a ruling rather than a branch: `doorSearch` answers a road
   before it asks, but `passable` is exported and read as "ground a citizen may
   stand on", and a predicate that called a bridge open water would be wrong
   the first time anything else asked. Two rulings the review called omissions
   are decisions now: plain track and a platform are walkable — a citizen steps
   over a line the way it crosses a level crossing.
5. **The doors sort.** There were two sorts; the `d = 0` one could not be made
   to fail, because `siteTiles` comes back in raster order today, so a site
   standing on several roads already listed them ascending. ONE sort now, at
   the one exit both returns go through, and a fixture whose platform is
   entered from EAST and WEST — discovered east-then-west, so the order is
   load-bearing. The town canary was the other half: a band of 250–560 round a
   town of 385 could not see a 10% move. It is 365–405 now (±5%), and
   re-baselining it is a deliberate act with a number in the commit message.
7. **`joinable` / `troubled` no longer ask `served`.** Two PAIRS, asked of
   `blocks.mergeWindow` directly (going through `lotScore` would watch the
   wrong door shut): the same four tier-3 houses at the same 74% full, refused
   when the far corner is four tiles from the only road and joined when one
   more road tile makes it three — and refused again when it is the corner that
   is near and the ANCHOR that is out of reach.
8. **A guard that could not be false, and a false sentence in SPEC.**
   `NEAR_REACH` was a module-load constant, so at `ROAD_REACH` 9 the card
   looked LESS far than the rule while SPEC §6c claimed everything moved with
   it; and the check restored the knob before reading it, evaluating `8 > 3`.
   It is `nearReach()`, a function, read at call time; the check reads the
   horizon INSIDE the moved window, at 5 and at 9.
9. **The card overstated the forecourt by one tile** — it printed `siteDist`
   where the forecourt is `siteDist - 1` (at `d = 1` the door is next door and
   nothing is crossed). Fixed, and pinned by a check that reads the card's own
   words through the DOM shim and compares them with the link chain the commute
   actually carries.
11. **`walkers.door()` asked a different question from `doorsOf`** for a
    platform. It calls `doorsOf` now, which carries `accessOpts` with it — one
    implementation, in the one place Law 6 is loudest.
12. **`render.js` wrote a world-owned buffer.** `doorsOf`, `doorOf`,
    `nearestRoad` and `siteRoadDist` all take an optional caller-owned `seen`;
    the draw layer owns one (SPEC §14), and a check stamps `world._seen`, draws
    the whole-map access pass over it, and demands the stamp survive AND the
    frame still be a frame.
13. Smalls: the unserved platform's card says the refusal once (the access line
    gives the distance and the direction, the station line gives the
    consequence); `accessprobe`'s header describes the rig it actually builds
    (quarters seven rows deep with an avenue on one side, not 8×8 roaded on
    two); `fields.doorOf` is documented as the single-tile reader the TOOLS
    use, which is what it is.

Found SOUND by the same reader, with evidence: the save/load law holds
everywhere ELSE it could be pushed; the rendered-pixel overlay checks are
real; 39 of their 49 mutants were caught; every published number reproduces
exactly.

Cost was found sound too, but the figures were quoted from an unnamed rig and
a THIRD reviewer measured 2–4× them on their own. **A number names its rig**,
so the measurement lives in the repo now — `tools/accessprobe.mjs --cost`
times the two hot paths and prints the town it timed them on:

| rig (`node tools/accessprobe.mjs …`) | platforms | `computeStationDoors` | `siteRoadDist` over all 4,096 tiles |
|---|---|---|---|
| `--layout millbelt --seed 7 --years 30 --cost` | 0 | 0.018 ms | 0.222 ms |
| `--rig deep --cost` | 2 | 0.039 ms | 0.180 ms |
| `--rig many --cost` (a worst case, not a town) | 56 | 0.098 ms | 0.132 ms |

The second column is per tick and per op; the third is an upper bound on the
access overlay's per-frame work minus the drawing (it asks every tile on the
map; the renderer asks only the visible ones). 0.1 ms against a 16 ms frame.
Cost is a non-issue — but it is a non-issue with a rig beside it now.

**What the sweep taught that the review did not.** The check for finding 1's
op-time half had a `tick()` between the op and the measurement — added for an
unrelated reason (the same-month-save hole below) — and the tick settles the
doors itself. So the check was watching the wrong half of its own fix: deleting
the op-time settle left it green with 317 animals walking through a police
station. The measurement is taken before the tick now. **A line added for one
reason can take the teeth out of a check written for another.**

## A PLACEABLE BUILDING IS A FUNCTIONAL BUILDING — the owner's ruling (2026-09-04)

Reading the sixth review's finding (an unreachable police station solving 35 of
38 crimes), the owner ruled: *"any placeable building should be a functional
building. any placeable building should be an enterable building. if a building
meets the requirements to exist it should be functional."*

So `ops` now REFUSES a fire station, a police station, a pacification centre or
a zoo where no road reaches, with the reason in words. A zoned lot was always
like this — chalk with no road never becomes a building — and this makes the
civics agree with it. Asked whether a rail platform should be refused too, the
owner said no: *"that should have the no road symbol like houses that are too
far from the road."* So a line is still laid ahead of the town, and
`render.computeZots` follows `asksAccess` — a stranded platform, zoo or civic
employer wears the NO ROAD zot on the MAP, not only in the card. A park asks
nothing and is placed anywhere, as it always was.

**The gate is at PLACEMENT, and every effect stays gated on `served` as well**,
because a building can still be stranded by bulldozing the road that served it.
That is now the only way to a dead building — and it is how every fixture in
the suite that needs one builds it, which is the honest reproduction anyway.

Hash-neutral on all six gates: the scripted mayor never placed one out of
reach.

## The SEVENTH hostile review — an op erased a month of the town's traffic (2026-09-04)

A seventh adversarial reader scored `67be6bf` **7/10**. 104 mutants of their
own: 87 died by a named check, 14 survived.

1. **AN OP ERASED THE WHOLE TOWN'S TRAFFIC FOR A MONTH, AND IT WAS FARMABLE.**
   `ops.apply` invalidated every commute and nothing rebuilt them: the next
   tick counts TRAFFIC at step 1 and repairs stale commutes at step 5, so
   pollution, land value and crime were computed from nothing, in the same tick
   that rolls growth and decay. Measured over 20 years, one §1 repaint of an
   isolated corner road a month against a control that laid the same tile and
   left it alone: **P 1556 against 1488, maxTraffic 0 against 202, pollution
   7.67 against 10.85, land value 41.40 against 39.64 — and more cash.** It
   showed on the panel with no tick at all, because `refreshLast` recounts off
   the null paths. Fixed: `apply` and `undo` call `replanStale` before they
   return. Afterwards the farming town is the SAME town, and only §239 poorer.
   **This is the "OPEN — a save taken in the SAME MONTH as an op" item, which
   was framed as a save/load divergence and was really this.** Three of the six
   gate hashes move with it and are re-recorded below.
2. **A forecourt walked through a wall, sideways.** `passable` refused only a
   BARE wall, so a wall pierced north-south by a rail line was a doorway
   east-west on foot — the same tile a smell could not cross. SPEC §6b's own
   law ("open along its axis only") was enforced for every area effect and for
   neither road distance nor the door search. Both ask `reach.crossable` now,
   so §6b is one law instead of two. The existing check built its tunnel ALONG
   the way in, which is the easy case.
3. **The sixth review's fix was pinned at the counter and not at the reader.**
   One line putting `policeStationsNoRoad` back into the arrest force left the
   suite green while a station at the edge of the map worked 34 cases. Three
   towns now assert the ARRESTS, not the count.
4. **SPEC §6c described a call deleted two commits earlier** — the fourth
   consecutive round with a false sentence in that section, and the second in a
   row where the false one was a CORRECTION. The settle table there is written
   out per caller now, and the boundary re-plan is documented as the backstop
   it is: measured dead over 1,440 boundaries of four weathered towns, kept
   because the law is about the boundary.
5. **`need-stress`'s new half was vacuous** — "every walked tile is ground a
   citizen may stand on" cannot fail in a fixture with no rail at all. Its
   other half is real (614 of 1239 commutes do not start at the lowest door, so
   the pre-Part-R assertion would fail loudly there).
6. Two more survivors closed: `approachBetween` looked its chain up by DOOR and
   nothing left a platform by its second one (the mutant put a three-tile
   teleport in a stored path); and the `staleAtJustice` readout could be
   neutered together with the re-plan it watches, because the check read it
   with `|| 0`.

**Found SOUND by the seventh reader** — do not re-verify: every published
number reproduces (six gate hashes, both `accessprobe` rigs, the `--cost`
table); a 25-op random-op fuzz on a town where riding is necessary never
diverged; 240 tick boundaries of a weathered town showed no drift in any
derived state; the rulings table is real; the class the earlier rounds kept
missing is covered; Law 6 and §14 hold behaviourally; no access claim leaks
into the news or story modules.

## The SIXTH hostile review — the loop was the class and one member got fixed (2026-09-04)

A sixth adversarial reader scored `e346c10` **7/10**. 85 mutants of their own:
68 died by a named check, 14 survived, four of those provably not equivalent.

1. **A POLICE STATION NOBODY CAN REACH SOLVES 35 OF THE 38 CRIMES A WORKING
   ONE DOES.** `justice` sizes the arrest force from `cen.policeStations`, and
   that counter sits three lines below the `served`-gated `jobs` counter round
   four fixed *for exactly this reason*. Measured on three identical 40-year
   towns differing only in where the one station stands: no station — 176 cold
   files, 0 arrests; station OUT OF REACH — 135 cold, **35 arrests**, 0 staff,
   0 tiles covered; station served — 88 cold, 38 arrests. **The census loop was
   the class and only the zoo got fixed.** `fireStations`, `policeStations` and
   `centres` are gated now, with `…NoRoad` siblings beside `zoosNoRoad`.
2. **The same counters silenced the advisor.** A fire station eight tiles from
   the only road gives exactly the protection of having none *and* switches off
   the line that says so; an unreachable centre suppresses "build a
   pacification centre" and sizes the "the centre is full" warning from phantom
   beds. Upkeep is NOT gated and stays in `budget.js` — you pay for the
   building you built — and `markets` is not gated either, because a hall
   nobody can reach still smells and the licence it could earn asks `served`
   for itself.
3. **A hole I opened myself, one commit earlier.** I had deleted
   `settleDoors`'s `replanStale` as redundant. It is not: `justiceTick` prices
   a trespass from `c.path` and `meatTick` routes carts on it, and both run
   INSIDE the tick, after the 7c settle and before the boundary re-plan. 129
   employed animals holding no commute when justice asked, 28 trespass arrests
   against 34, `09222178` against `0c2a6629` eight months on. The re-plan is
   back — unconditional, after `eventsTick`, because a fire does not have to
   move a door to strand a commute — and `world.last.staleAtJustice` is a
   readout so the law is checkable: **justice and the carts never read a
   commute that is not there.**
4. **The round-five "correction" was the false sentence this time.** I wrote
   that a walled lot could reach the card's middle refusal; SPEC said only a
   platform can. SPEC was right. `computeRoadDist` and the bare-wall door
   search are the same BFS over the same passability run in opposite
   directions, so for any non-platform site `!served` implies
   `roadDist > ROAD_REACH`. The reviewer brute-forced it: 354,843 asking sites
   across 4,000 random maps, **2,989 platforms in that state and nothing else,
   ever.** Corrected in `js/ui.js`; SPEC untouched, because SPEC was right.
5. **A gating check that verified its own fixture's constructor.**
   `need-stress.mjs` built every commute with `roadPath` between the two
   lowest-numbered doors, then "checked" that each commute started at
   `doorOf(home)` and was all road — both true by construction, and both the
   PRE-Part-R rule. 1258 of 1258 workers passed on every rig, every time. It
   uses `commutePath` over `doorsOf` now and checks the law as it stands: any
   door of each end, and every walked tile ground a citizen may stand on.
6. **Two more survivors, both closed**: `routeToHall` builds its own door set
   (it is the route a body takes to the hall) and the all-sides law had never
   been asked of it — a mutant taking only the first door left the east lot
   with no route at all; and `fields.doorOf`'s "lowest-numbered" contract was
   asserted nowhere once `need-stress` stopped using it.
7. **The ground-writer tripwire was narrower than the predicate it guards.**
   `passable` reads SIX fields, not three: `terrain`, `tier` and `civic`
   directly, plus `wall`, `road` and `rail` through `reach.isBarrier`. The
   regex now covers all six.
8. Smalls: five sentences hardcoded `3` where SPEC says the knob moves
   everything (the card's refusal, three advisor lines, the Rules tab's G1);
   `--rig many` explained its zero forecourt crossings with "every platform is
   already a door" when the real reason is that the rig has no citizens; and
   §16's `apply` contract listed eleven op kinds when there are seventeen —
   missing `rail`, `station` and `wall`, the three the platform arm is built
   on.

**Known and NOT fixed** (with the reason): the deep rig's forecourts run down
an unzoned strip, so nothing can ever be built or burnt there and the settle
machinery fires **zero times in 360 months** of it — the reviewer instrumented
that and is right. Zoning the strip closes every platform in the rig and riders
drop to 0, which stops it measuring the thing it was built to measure, so the
rig stays as it is and the settle's town-scale coverage lives in the suite
instead: the reroute-town fixture (346 animals, a civic dropped on a forecourt)
and the forecourt-grow fixture. The PROBE and the published GATES have no
coverage of it, and that is now written down rather than assumed.

## The FIFTH hostile review — the fix was still the size of the example (2026-09-04)

A fifth adversarial reader scored `c90574b` **7/10** and found that round
four's law was still not the law. 93 mutants of their own: 74 died by a named
check, 16 survived, seven of those provably not equivalent.

1. **"NOTHING MAY END A TICK STALE" WAS STILL FALSE.** Round four put
   `replanStale` inside `settleDoors`, which only runs its body when the DOOR
   GRAPH moved — and `c.stale` is written in three places, only one of which is
   about doors. The reachable one: `eventsTick` razes a home at step 7,
   `evictFromLot` rehomes the family, `placeHousehold` marks every one of them
   stale, and `citizensTick` — the pass that repairs a stale commute — ran two
   steps earlier. Measured on a balanced town whose only event was one fire and
   **no op at all**: 53 employed animals ending the month with no commute,
   traffic 12495 against 13261, `9324161b` against `9e3e5077` at month +1. What
   diverges is **mood**, which is saved and drives departures and approval.
   Fixed by moving the re-plan OUT of the flag: `replanStale(world)` runs
   unconditionally at the end of every tick, after everything that can mark an
   animal stale. (It reproduces at `411d903` too, so it is not a regression
   Part R caused — but Part R is what claimed the law.)
2. **The instrument the law never had.** Every boundary of a real town with the
   WEATHER ON, asserting that no animal with a home and a job is carrying no
   commute and none is left flagged — plus the case forced, because a canary
   waits for weather: burn down the fullest house in the city and check the
   same thing. That is the check that would have caught every version of this
   across five reviews.
3. **Every published gate for this part runs with the weather off.**
   `tools/mayor.mjs` defaults `disasters` false, so all six gate hashes, the
   regression table and every `accessprobe --layout` figure are measured on
   towns where nothing ever burns — i.e. with the whole `eventsTick` half of
   this part switched off. Round four found thirteen fixtures doing it and
   fixed the deep rig; the mayor's own default, one level up, went unnoticed.
   The new instrument runs on a town with weather; the gates stay as they are,
   deliberately, as a controlled baseline — but they cannot see this class of
   bug and that is now written down rather than assumed.
4. **The card printed a false sentence one ring out from where round three
   fixed it.** The middle refusal is guarded on `rep.roadDist <= ROAD_REACH`,
   and `computeRoadDist` CLAMPS that field at `ROAD_REACH + 1` — so a road four
   to eight tiles off that nothing can walk to fell through to "no road within
   8 tiles in any direction", which was false. The horizon line now says what
   it means: *no road within N tiles **that anything could walk to***. Also not
   platform-only, as SPEC claimed: a lot behind a bare wall does it too.
5. **The Rules tab told the player the rule wrongly.** G1 said `served ⇔ min
   roadDist over the FOOTPRINT ≤ 3 (BFS through any tile)` — both halves false
   for a platform, whose access is a search over ground it can stand on. SPEC's
   own heading two sections up is "Two questions, not one".
6. **Five more live rules with nothing behind them**, each now a check: the
   player's line releasing animals ALREADY in work (178 kept forbidden jobs on
   a real town with the suite green); the home-and-job half of the trespass; a
   RAIL tunnel carrying reach through a wall; a zoo paying its keepers once
   rather than four times; and the card's door ORDER.
7. **The `4b` settle survived mutation and BACKLOG said it could not.** Its
   only consequence is timing — an animal whose route closed this month is
   released before the job search rather than after — worth 40 animals over 60
   months on one fixture and two in the month itself: too small and too
   seed-fragile to assert without pinning a golden number. So the ORDER of the
   three settles is held structurally, the number is written beside it, and the
   false "every mutant on both tick settles dies by a named check" is gone.
8. Smalls: the save/load law is **§15**, not §16 (17 mis-citations across four
   files, corrected); §16's `fields.js` contract block re-asserted the frozen
   `reach = 8` round three removed; `meat.js`'s hall-door sort cannot currently
   reorder anything and says so instead of looking load-bearing; `save.js` had
   a `computeFields` that `refreshLast` repeats two lines later; and SPEC now
   admits the overlay iterates its bounding box rather than the visible tiles,
   and that `js/ui.js` is a second reader of the raw field that DECIDES with it.

**The sweep after all of that**: 44 mutants aimed at these lines — **41 caught
by a NAMED check**, and the only three survivors are the documented equivalents
(the unreachable `d === 0` guard, `computeRoadDist`'s extra ring, `lotReport`'s
eager `nearest`). Two more fell out of it and are fixed here rather than left:
the card's HORIZON NUMBER had no check (a mutant printing 9 instead of 8 lived,
so the third refusal now asserts `nearReach()` by name), and **`settleDoors`'s
own `replanStale` was redundant once the boundary call existed** —
`citizensTick`'s stale pass already covers anything invalidated before it, and
the end-of-tick call covers everything after, so the line repaired nothing and
a mutant deleting it lived. It is gone. One implementation of "when a stale
commute is rebuilt": the citizens' own pass, and the boundary.

**Found SOUND by the fifth reader** — do not re-verify: both path laws hold on
every stored commute in four layouts with disasters on (0 non-adjacent steps, 0
unwalkable tiles, out of 1120 / 573 / 1014 / 17 paths); input-log replay is
exact with rail, a station, a civic on a forecourt, an undo and a repaint in
the log; a save written at `411d903` loads at HEAD with the same hash and holds
24 months; the cost table and every `accessprobe` number reproduce; no access
claim leaks into the news or story modules; Law 6 and §14 hold; and the whole
core dies under mutation by NAMED checks.

## The FOURTH hostile review — my own fix was the new bug (2026-09-04)

A fourth adversarial reader scored `4b9b6d0` **7/10** (up from 6, 6.5, 6.5) and
found that **the settle added for the third review's finding 2 was itself a
§15 break**. 92 mutants of their own: 71 died by a named check, 17 survived.

1. **NOTHING MAY END A TICK STALE.** `settleDoors` runs three times, and the
   third runs AFTER `citizensTick` — so its `invalidatePaths` had no stale pass
   coming, and the month ended with every commute null. Next month the straight
   run took traffic, riders and mean commute from NOTHING while a reload took
   them from everything (`save.rebuildDerived` re-plans unconditionally); §15's
   hash at the boundary is equal either way, because `c.path` is not in
   `canonicalCitizen`, so the two cities parted a month later. Measured on this
   part's own rig with **no op at all** and a save at a clean TICK BOUNDARY:
   traffic 0 against 3796, `ff0656b1` against `4a6abbbb` at 24 months. Fixed:
   `citizens.replanStale` is a function now, and `settleDoors` calls it. The
   check burns a house off a forecourt and demands the month still end with
   every commute planned and the same traffic counted next month.
2. **The fifth check that cannot fail, and it was structural.** Thirteen
   `noDisasters = true` across the access fixtures — including
   `accessprobe --rig deep`, the rig that exists *because the mayor cannot
   build a forecourt*, with the only thing that moves one after the settle
   switched off. And the one fixture that did light a fire had **zero
   citizens**, so "the doors settle in the same month" was asserted about the
   graph and never about a stored path. `deepRig` runs with weather now.
3. **Three rows of SPEC §6c's own table were spelling, not behaviour** — fire
   and police cover, the Butchers' licence, and the carts' every-side rule all
   survived a mutant. One check now runs the whole table as a PAIR: a zoo, a
   centre, a police and a fire station and a tier-2 hall, all out of reach —
   no jobs, no cover, no van shadow, no licence — then one road, and all five
   arrive. Plus a cart from the west arriving at the west door and one from the
   east at the east door, for the same money.
4. **Two behaviour bugs in the standard itself, both fixed.** The census
   counted jobs at sites nobody could reach, so a zoo no road reached moved the
   C and I valves exactly as a working one did (SPEC says the predicate gates
   "jobs, the LV halo and the census the cap reads — one predicate, three
   effects"; it was two). And an unreachable pacification centre kept its van's
   land-value shadow while the zoo's halo was gated. **Both are hash-neutral on
   all six published gates** — the mayor's towns have no unreachable sites.
5. **A wall clock inside a determinism suite is a trap, and it caught us.**
   `check("tick cost", ms < 30)` fails under CPU contention, `check.mjs` exits
   1, and a parallel MUTATION SWEEP reads that as "caught". The reviewer re-ran
   every low-failure mutant at four lanes instead of fourteen and moved **eight
   verdicts from CAUGHT back to SURVIVED**. Both timing gates are now bounds no
   contention can reach (250 ms against ~10; 25 ms against ~0.17) with the
   printed number as the instrument — and earlier sweep claims in this file
   were made under the old gate, so treat their counts as upper bounds.
6. **`§15` had never been asked of a town with the PLAYER'S LINE painted** —
   two mutants lived there (`ops.apply`'s `else if (lines) invalidatePaths` and
   `save.js`'s species-weighted reload), each worth 135–218 differing paths and
   a divergence at month +1. Now checked on a 346-animal town.
7. **A riding step is neutral travel** — SPEC §7.9, §9c, the README and the
   Rules tab all say the trespass counts walking tiles only, and deleting the
   ride test in `exposure` left the suite green. Checked with a real rider.
8. Smaller: the freight cache is reset at the op (checked by razing the only
   hall and asking again); `served` takes a caller-owned buffer like the other
   four readers; SPEC says four settle sites, not three, and says which one
   never fires; the traffic comment admits it counts forecourt tiles too;
   `--rig many` says what it builds (56 platforms, not the 357 the map would
   hold); and the README's deep-rig numbers are re-measured at HEAD — they had
   moved with the rail knobs in `341baf8` underneath.

**The sweep after all of that**: 36 mutants aimed at exactly these lines, run
at six lanes on the fixed timing gates — **33 caught by a NAMED check**, and
the only three survivors are the documented equivalents below (the unreachable
`d === 0` guard, `computeRoadDist`'s extra ring, `lotReport`'s eager
`nearest`). Two of the 33 needed their checks sharpened after the sweep: the
freight-cache one had razed a HALL, which resets the cache through
`meat.closeHall` and so watched the wrong reset (it takes the road under a
door now), and `served` had gained a caller-owned buffer with nothing asking
it for one.

**Found SOUND by the fourth reader** — do not re-verify: all six gate hashes
reproduce byte-for-byte; the whole `--cost` table reproduces on an idle
machine; `accessprobe --layout millbelt` reproduces exactly; Law 6 holds
behaviourally; §14 holds for `render.js`; the core is mutation-proof (every
mutant on `passable`, `doorSearch`, the signature, `nodePath`, `dial`, the 7c
settle and the end-of-tick re-plan, the ops settles, the undo settle, the
merge/split re-plans, `footprintOf`, `zooTiles`, the job index, all four
overlay mutants and the card's refusals dies by a NAMED check). **The `4b`
settle is the exception, and it is held structurally** — the fifth review
pulled that sentence for saying "both tick settles"; see its finding 7.

## The THIRD hostile review — the same bug one level down (2026-09-04)

A third adversarial reader scored `46e16e5` **6.5/10** and was right to. The
headline of the previous two commits — *"the ground under a forecourt MOVES,
and a move is a re-plan"* — was **still false**, one level below where it was
patched.

1. **The signature hashed the door SET, not the forecourt CHAIN.** A civic or
   a building that REROUTES a forecourt without taking a door away moves every
   tile a citizen walks and raised nothing. Reproduced on this part's own
   flagship fixture with this part's own op — a police station on the tile both
   of a platform's doors were reached through, both doors surviving because the
   platform is entered from either side — **99 commutes left walking through
   it**, and §15 broken a month after a tick-boundary save (`86db0002` vs
   `375be68d`) with no op at all. **The check written for exactly this claim
   performed the counterexample and asserted past it**: it compared door lists
   and never looked at the chains. Fixed: the signature is `platform > door :
   chain` per edge, and there is now a transition table (a door taken, a door
   opened, the last station gone, the first station back, a forecourt rerouted
   under an unchanged door — and three rows where nothing changes and it says
   so).
2. **A fire razes at step 7, three steps after the settle at 4b.** The card and
   the graph disagreed for a whole month after every fire, and everything below
   that line (meat carts, a killer's walk) planned over a stale graph.
   `tick.js` settles after `eventsTick` too now. (`events.js` had imported
   `invalidatePaths` and never called it since long before this part; the
   import is gone.)
3. **The game printed a false sentence to the player, contradicted by the same
   card.** A platform with a road two tiles away across an uncrossable river
   read *"no road within 8 tiles in any direction"* one line above *"road 2"* —
   because `nearestRoad` asks a platform the WALKING question and the fall
   through printed a search LIMIT as a measurement. There are three refusals
   now, each true of a different thing (SPEC §6c), and the middle one is
   checked through the DOM shim on a river that cannot be walked round. The
   old fixture's river had a way round at exactly 8, so the false branch was
   never entered: the easy case cannot test.
4. **A false number in a check's own name.** *"six sim modules import
   `served`"*, asserted as `>= 5`. It is five, and they are named now
   (blocks, census, events, justice, lots) — an exact list fails in both
   directions.
5. **A README number quoted beside a command that does not give it.** `--rig
   deep` defaults to 30 years; the published 12 commutes / 48 tiles was
   measured at 20. It is 20 / 80 at the default, and both are stated.
6. **Cost figures with no rig.** See the table above — `--cost` and `--rig
   many` are in `accessprobe` now, so the number and the town it was measured
   on travel together.
7. **Dead lines.** `save.js`'s `doorsMoved` reset could never fire (a loaded
   world has no previous signature by design); `events.js`'s unused import;
   and `computeStationDoors`'s `d === 0` guard, which is unreachable *because
   ops refuses a road on a platform and a station on a road* — a claim about
   ops, now tested in ops.
8. **§14 was held for the overlay and not for the readers.** `doorsOf` and
   `nearestRoad` take a caller-owned scratch and nothing made them use it.
9. **Nine more surviving mutants**, each now with a check: both of a
   platform's doors are EDGES and not merely listed (paint one predator-only
   and the rabbit boards from the other for the fox's price); an undo restores
   the graph at the op; a merge re-plans the people who WORK there; the card
   lists every door of a two-sided lot; the census counts what the rule
   refuses; the N,E,S,W tie-break decides which forecourt tiles are walked.

**Found SOUND by the third reader, with evidence** — do not re-verify: all 20
of the second review's mutants die by a NAMED check; every published gate hash
reproduces byte-for-byte (`8707f655` balanced · `f86913c3` dormitory ·
`a20db622` millbelt · `df5631eb` estate · `aaac75f4` balanced --stations --zoo
12 · `418c5b2c` estate --zoo 12); every `accessprobe --layout millbelt` number
reproduces exactly; Law 6 holds behaviourally, not only by grep (one raw
`roadDist` read outside `fields.js`, the allowed one); §15 holds on the deep
rig across four seeds, 20 years then save → load → 36 months; §14 holds for
`render.js`; the rulings table is real at 14 rows; the town canary is genuinely
narrow.

**And one the third reviewer did NOT find, which my own sweep did.**
`justice.centreWithBed` asks `served` — a pacification centre no road reaches
takes nobody in — and nothing held it: replacing justice's `served` with
`() => true` left 502 checks green. The Part M' check that every sim module
still IMPORTS `served` pins a SPELLING, not a behaviour, and the mutant kept
the import and shadowed it. The behaviour is a check now, and the sentence
table's own else-branch is what makes it visible: with no reachable centre the
convicted go to the CELLS and the ticker says *"No centre in town"*. Lay two
road tiles beside the same building and the same sentences land in it. **A
list of importers is a spelling; a pair of runs is the rule.**

**Three mutants survive ON PURPOSE, and here is why.** An honest mutation
report names its equivalent mutants rather than quietly dropping them.

- `computeStationDoors`'s `d === 0` guard. Unreachable: `ops.crossable`
  refuses a road on a platform and `ops` refuses a station on a road, so a
  platform can never stand on its own door. That construction is a check now
  (a level crossing is track + road, never platform + road), which is where
  the claim actually lives.
- `computeRoadDist` exploring one ring further. Equivalent: the post-loop
  clamp erases it.
- `lotReport` computing `nearest` even when the lot is served. Equivalent: the
  card reads `rep.nearest` only in the unserved branch. It is a wasted search
  per hovered served tile, not a behaviour.

**The lesson, which is the same lesson a third time.** Round one showed me a
forecourt through a house and I pinned water, walls and houses. Round two
showed me a forecourt that CLOSED and I hashed the door list. Round three
showed me a forecourt that MOVED. Each time the fix was exactly the size of
the example. The general shape was available every time: *what else is derived
from this, and who reads it?* The tripwire that came out of asking it properly
is in Part M': **exactly four modules write `tier` or `civic`** — lots and
blocks inside `lotsTick`, events inside `eventsTick`, ops at the op — and the
tick settles the door graph after each of the three windows. A fifth writer
fails that check, which is the moment someone has to decide where its settle
goes.

## Road access — the first review

A HOSTILE REVIEW scored the first draft 6/10 and named eleven things; all of
them are in `46770c0`, and the review's own reproductions are fixtures now.
The four worst were real behaviour: a forecourt that walked through houses and
across rivers; a park being told it had no road; the overlay inverting if
`ROAD_REACH` moved; and the flagship "one implementation" check being one
spelling deep — a frontage rule written as an N4 scan over `world.road`
dropped the fixture town 41% and left 464 checks green. The suite now asks the
question behaviourally (two lots at one and three tiles must cap alike) and
carries a CANARY on the town's size, which it had never had.

Left:
- **A landmark is rare, and how rare is not settled.** The suite used to bet
  on seed 7, which raised one in year 7; that was luck, and the check now
  forces the merge roll inside a real tick instead. But the follow-up claim
  ("the rate did not move") does not survive re-measurement: the count runs
  2–6 of eight scripted 30-year towns depending on the seed set and on
  `--markets`, and the direction of the change flips with a flag that has
  nothing to do with access. n = 8 cannot decide it. What IS clear: 2×2
  blocks rise 29–41% with the industrial frontage rule gone, which is an
  unremarked consequence of this part. Whether nine tier-3 lots of one kind
  should be as rare as they are is a design question for the owner.
- **An overlay is painted on the ground, so a building hides its own tile's
  band.** True of every overlay in the game, and most visible on the access
  one, where the interesting tiles are exactly the built ones. A tint drawn
  over the building (a roof wash, or the zot) would fix it for all six.
- `ROAD_REACH` stays 3 and is not exposed as a knob. The owner's blocks never
  need more.
- **Neither headline mechanism can happen in a town the mayor builds.** She
  rings every 6×6, so the footprint rule lifts nothing; she lays her line
  along a ring, so no animal crosses a forecourt. `--rig deep` builds a town
  she would not, and reports both; the gates still cannot see either, and
  saying so is better than pretending. If the owner's control city has deep
  quarters or a set-back line, it becomes the gate for both.
- **The footprint rule cannot bite at growth time.** `joinable` requires every
  lot of a window to be served on its own, so a block never forms across the
  line. It bites when a ROAD IS TAKEN AWAY, and when a zoo's four tiles are
  placed at once. Both are checked; neither is what the README first implied.
- **An overlay is painted on the ground, so a zoo hides its own band.** The
  platform's red can be photographed; the zoo's cannot, because its 2×2
  sprite covers all four of its diamonds. True of every overlay in the game.
- Historical limitation resolved 2026-09-05: rail bridges now cross water.

## The freeze on a freshly zoned lot — FIXED 2026-09-03 (handoff §23; `tools/dom-shim.mjs`; 4 checks, both mutation-tested)
The owner: *"the game hangs on placement of residential tiles."* It was not a
hang: hovering a lot you had just zoned THREW. `TIER_NAME` has rows 1, 2, 3
and the card built its name string EAGERLY beside the ternary that only uses
it when the tier is non-zero, so `TIER_NAME[0][0]` was read on every empty
lot. The line was safe until the blocks commit (`9c89f73`, session 11)
hoisted it out of the ternary into a `const`; from that day the first thing a
player does in a new city broke it. The throw landed inside `main.js`'s rAF
frame one line above `requestAnimationFrame(frame)`, so the loop never
rescheduled — no ticks, no drawing, no input, and nothing in the window to say
why.

Three parts to the fix: the name is lazy again; `frame()` guards its body and
reschedules from the `catch`, so a panel bug is a glitch and never a freeze
(the first faults go to the console with their stack and the player is told
once); and `tools/dom-shim.mjs` + Part U' RUN the real `createUI` over every
distinct tile state a thirty-year city holds, hovered and pinned. Reverting
the one-line cure turns 2 checks red with 16 throws; removing the frame guard
turns a third red.

Left:
- The shim covers what `ui.js` uses today. A part that reaches for a DOM API
  it does not have will fail loudly in the suite, which is the right way
  round — add the method, do not weaken the check.
- The panel's OTHER surfaces (the tabs, the census, the news reader, the
  saves menu) are now reachable by a check and still unswept. The card was
  swept because that is where the freeze was.
- Nothing yet asserts what the card SAYS beyond "zoned, empty" and "tier N" —
  the text is the game's biggest untested prose surface.

## The level crossing — SHIPPED 2026-09-03 (plan §4-X; SPEC §7.9, §12.4c; handoff §22; 34 checks, all mutation-tested)
The owner: *"railroads and roads should be able to cross over each other
perpendicularly."* A road and a line share ONE tile when they cross
SQUARE-ON — after the op the tile's road runs straight on one axis and its
line straight on the other, judged on the WHOLE DRAG (`js/sim/ops.js`
`squareOn` / `maskAround` / `crossable` / `refuseCrossings`). Never on water
or a bridge, never under a wall (a tunnel has one open axis; a crossing has
two), never a station. A drag that stops on the line is refused there and
lays the rest; a drag that runs along the line lays nothing and says
`square-on`, and the prune REPEATS until it settles so a drag's own refused
leg cannot condemn the crossing at its corner. Keeping the invariant takes a
second clause, not a corollary: an op that would leave a NEIGHBOURING
crossing crooked is refused too. The bulldozer may still leave one crooked by
taking a neighbour away — no rule can stop that without trapping the player
beside it — so the art draws the stub, and beside a crooked crossing only the
ops that mend it are allowed. The commute graph was ALREADY right — `dial` walks any road tile
and rides any rail tile — so a walker crosses on foot and a rider passes
straight through, and nobody boards there. The art (`js/art/rail.js`
`crossingKey`) composes the two families, never a third drawing: 16 road
masks × 16 rail masks × busy = 512 ground diamonds, lazy and cached, each
with its own 2× twin. The three standing playtest gates are byte-identical
(`e1decbff / 6bcf6236 / 00d5e9c3`) — the rule accepts a case the scripted
mayor never attempts.

**X2, the ride speed — SHIPPED 2026-09-04.** The focused display probe reads
1.00 tile/s walking and 4.50 riding. Exact-boundary and one-large-frame vs
200-small-frame checks close the old bug where the speed at the start of a
frame leaked across every later segment. The same probe carries unused time
through a platform stand and onto the return leg. Felt commute time now sums
integer Dial costs before dividing once, so an exact threshold cannot drift
a few floating-point ulps over it. `WALK` now lives in the one knob registry;
`fields.WALK` is its alias. The targeted two-walk +
27-ride tortoise commute moves from 11 to 8 walk-steps, exactly its comfort
threshold. The integration review with Part R also caught the station-door
signature recording endpoints but not the exact forecourt chain: an equally
short reroute to the same door left live paths walking through a new building.
The chain is now signed, invalidated, replanned and save/continued in the
regression. The integrated canonical suite is 534 checks.

Left:
- Rail bridges shipped 2026-09-05 (SPEC §7.9).
- A two-car train walker on busy lines; a crossing has no gate, no lights
  and no bell (it is one ground tile, and a moving barrier wants the
  walker layer).
- A refusal on a DRAG is silent at the point of release: `input.js:216`
  returns without calling `app.doOp`, so `main.js:145` never flashes. The
  strip is the whole channel — it now prints the reason itself (`input.js:113`
  was `${name}: blocked` for every reason there has ever been; the old
  reasons ARE the word "blocked", so nothing else reads differently) and
  names a crossing in the parenthetical beside bridges and tunnels. What is
  left: a flash on release would say it twice, which is probably right for a
  rule this new — C owns that path.

## The shop pool — SHIPPED 2026-09-03 (SPEC §12.2d; handoff §20; 8 checks)
The owner: *"unique low density shops would be a good target."* A tier-1 C
lot is one of eleven small businesses by its `variant` byte (`js/sim/shops.js`
— kind by `>> 1`, mirror by `& 1`; no state, no RNG, hash-neutral;
`js/art/shops.js` — ten new solids × two variants); the card names it after
its keepers by the staff's plurality species. What is left:
- **The same trick for cottages and sheds** — tier-1 R and I draw one
  family each; a pool of cottages (a thatch, a stone one, a timber one)
  would come from the same byte, and `buildingSprite` already takes it whole.
- **Species-kept shops** as an alternative rule (the kind by the staff's
  species, the way a landmark is by its residents) — rejected here for
  variety's sake and because a shop has no staff when it is built; the
  keeper NAME carries the species instead.
- **The keeper's name flickers** with staff churn (by design — derived, a
  sale is a sale); if it bothers anyone, hysteresis would be one byte of
  state and a hash change.
- **Walkers do not know the kinds**: a customer walker "going to the
  bakery" is Part A's bubble text plus `shopOf`.

## The landmarks — SHIPPED 2026-09-03 (SPEC §3c, §5, §12.2c, §15; handoff §19; 17 checks)
The proposal's other half: a 3×3 block takes the name and the picture of
the species that made it (`js/sim/landmarks.js` chooses the theme once, when
the block rises, kin counted together, ties and unthemed leaders → the plain
block; `world.theme` saved, hash-neutral until the first landmark;
`js/art/landmarks.js` — eleven 3×3s × two variants). What is left:
- **The proposal's per-theme effects** (births ×1.25 in the warren, I income
  ×1.15 at the dairy, the night market's mess, the sawmill's water) are NOT
  built — a landmark is a picture and a name. If the owner wants them, each
  is a weight in one module and a measured hash change; compute the EV
  before the first.
- **Cow and tortoise in R** (the pastoral pair, allied) have no landmark —
  "the Meadows" is the obvious twelfth row; every M staff raises the plain
  meat exchange (the proposal's ruling; a carnivore hall is the M theme).
- **Landmarks are rare in the scripted towns**: a 3×3 rose in two of five
  thirty-year runs (both the Mews). On the owner's scale (6×6+ blocks) they
  should be common; measure on the control city.
- **A part's hover card** and a landmark's card were verified in Node; the
  landmark's card was seen in the browser this session (handoff §19).

## The building redux — SHIPPED 2026-09-03 (SPEC §3b, §5, §12.2b, §12.6, §13; handoff §18; 37 checks)
The owner: *"some of commercial, industrial, residential, and meat
buildings to be 2x2 and 3x3 tile sizes. these should be the buildings that
can hold a lot of people. we need new cute images. i'd also like a more
high res sprite set for when the camera is zoomed in."* Built: blocks that
GROW (`js/sim/blocks.js` — a tier-3 High lot absorbs three tier-2+
neighbours into a 2×2, a 2×2 five more into a 3×3, ×1.25 the capacity of
four/nine tier-3 lots; split on decay; fire, flood, bulldozer take the
footprint whole; `world.big` saved, hash-neutral until the first block);
eight families × two variants (`js/art/blocks.js`); the hi-res set
(`js/art/hires.js` — every solid and ground diamond at 2× from its recipe,
drawn 1:1 at zoom 2); the ray audit (`tools/depthaudit.mjs`) and the
size-aware pull-back. What is left:
- ~~**Themed landmarks**~~ SHIPPED 2026-09-03 — see the section above.
- **Part E as drafted** (variants 2 → 4, lit windows by fill, species marks)
  now applies to eight more families.
- **Blocks are all residential in the scripted towns** — C waits on LV ≥ 60,
  I on a score over 0.05; measure on the owner's control city.
- **A part's hover card** was verified in Node, not seen in the browser.
- **Zoom 3/4**: `HI_SCALE` is one number; the animals would need a 2× kit
  first.

## Crime and punishment — SHIPPED 2026-09-02 (SPEC §9c; `js/sim/justice.js`); what is left
- **Hunger visibility.** The scripted towns run at U 0–4, so the ×20 hunger
  term only bites in dormitory / over-taxed towns (measured: one killing per
  ~7 years in a jobless town of 80). If the owner wants the hungry-wolf line
  in a healthy town, `KILL_HUNGRY` and the unemployment advisor are the knobs.
- ~~**The wrongful 5% is rarely seen** at 4–9 arrests per 30 years (0–1 per
  run). `WRONGFUL_P` is the owner's number; the lever for visibility is the
  arrest volume (police cover, `ARREST_COVER`).~~ **CLOSED by the camera
  network (SPEC §9d).** The lever turned out to be the camera, not
  `ARREST_COVER`: at one station 96.3% of crime scenes sit at ZERO police
  cover, because a burglary picks a lot with crime above `CRIME_HIGH` and
  crime is high exactly where the police are not. Measured, 4 seeds × 30y:
  wrongful arrests 1.5 → 15.3 and exonerations **0.0 → 8.8**. The
  exonerations needed a second fix of their own — a wrongful arrest used to
  CLOSE its file, so nobody ever looked for the real culprit and
  `exonerate()` could not fire at all. Both are shipped.
- **Customer walkers** to the hall (walkers.js `isShop` could include M);
  a "sold" departure walker. Part H shipped named staff handcarts for supply,
  not individual meal customers.
- **The predation animation SHIPPED 2026-09-02** (SPEC §14: the sack falls,
  is tied, goes home over the shoulder). Left: the victim's OWN walker, if
  it had one, is released at its next tile centre while the figure at the
  door already stands — two of the same animal for under a second; the
  sack now follows the exact H road/rail route INTO the selected meat hall
  and then home; no sound, no ticker flash at the moment of the
  drop (the KILLING line is the month's, not the second's).
- ~~**Supply from funerals**~~ SHIPPED in Part H as the natural-death body
  bus plus the hall's probabilistic doorstep purchase.
- ~~**The abattoir** — a 3×3 M landmark on the landmarks proposal's merge rule.~~
  RETIRED WITH THE ZONE (2026-09-26): meat is a placed market that grows
  through its own seven stages; there is no M block to merge into a landmark.
- **Per-species fixed counts** on the census histogram (`wolf 129 · 11 fixed`).
- ~~**The scripted suite city loses its M row to a year-7 fire**~~ OBSOLETE
  (2026-09-26): the scripted city has no M row. Its Light market is placed at
  t = 0 and asserted, and the dread invariant reads a market's stall tiles.
- Measured and standing: the heist gate (a shop above 70) still never arms
  in a scripted town without two adjacent halls; P is cap-pinned, so the arc
  never shows in P — read killings, arrests, fixed, sold, littersLost, herbNear.

## Zoning, rail and walls — IN PROGRESS 2026-09-02 (`docs/PROPOSAL-ZONING-RAIL-WALLS.md`)
- Phase A walls SHIPPED (SPEC §6b): the reach law, the tunnel, the art.
  Left: a walls sheet in `tools/shots.mjs`; a wall's own ambient sound of
  nothing (a walled block is quiet — the mood does not know yet).
- Phase B use-zoning + trespass SHIPPED (SPEC §7.8, §9d); extended 2026-09-04
  from the compatible predator/prey byte to a 16-bit checkbox mask for any
  union of those groups and all 14 species. Left: the trespass
  zot (a commuter's card says it; the map does not); a "stopped" walker
  glyph; per-species stop counts.
- Phase C rail SHIPPED (SPEC §7.9); **level crossings SHIPPED 2026-09-03**
  (their own section above); rail bridges shipped 2026-09-05. Left:
  a two-car train walker on busy lines; a lone rail tile draws a bare pad
  (the wall draws its straight run — do the same), and so does a crossing
  whose line has been bulldozed off both sides.

## The title screen — SHIPPED 2026-09-02 (`js/title.js`; the owner's painting at `img/titlescreen.png`)
- Built: NEW GAME · CONTINUE · LOAD · SAVE · OPTIONS on the painting; `Esc`
  as the pause menu; OPTIONS = the cheat switch (a GIVE ME CASH button,
  each press an op under ledger key `cheat`, the owner's "good middle
  option") and per-city no-disasters. SAVE and LOAD now share the named-slots
  panel (save-as, load, overwrite, one-slot delete, export/import, one
  autosave and quota-recovery JSON).
- Left: no key-binding page; the painting has no credit line
  on the screen (the owner's — say who painted it if they want it said).

## The news — SHIPPED 2026-09-02 (SPEC §11b; `js/news.js`; 19 checks)
- Built at the owner's word (*"i'd like a news button, something where you can
  read the updates that pop up on the screen in a sequential order"*): the
  `R news` button with its unread count, the reader (whole feed oldest first,
  ← → steps a dispatch, four chips, mark all read), the News tab — was Log,
  now the same one feed read chronologically — the flash QUEUE, and the
  per-city read mark in `zoo.pref`.
- Fixed on the way, and it had been there since the Log tab was written:
  **every loaded city printed each yearly REPORT twice** — the advisor logs
  one, and `setWorld` synthesized a second out of `world.history` with a
  different net figure. The synthesis is gone; the log is the feed.
- **Measured reach (`node tools/newsprobe.mjs` — 4 seeds × 30 y, its own
  eight-block layout with a staffed meat market; handoff §13 has the table):** 74–84% of a city's dispatches NEVER popped up at all — only
  `TICKER_FLASH` lines do, and they are 16–26% of the log. That share is what
  the reader is for. The flash OVERWRITE it also fixed cost only about one
  headline per thirty city-years in a scripted town (max 2 in a month); look
  for it in a crime-heavy city, where the sentence table can put SOLD, TAKEN
  IN and CELLS in one month, not in a balanced one.
- Left: no search box and no "this year only" chip; a dispatch does not link
  to its tile, though the coordinates are already in the line (clicking
  KILLING could centre the map on (30,10)); the chosen chip is not remembered
  across opens; `mark all read` has no undo; no per-species filter.
- **Unverified by eye: the flash RUN's pacing.** A hidden browser pane
  throttles timers and then suspends them, so only the first two of a
  six-line run could be timed (2.0 s apart against the 1.5 s asked, and the
  run then stopped with the pane asleep). The SEQUENCING is verified
  synchronously and does not depend on the clock: the first line shows,
  labelled 1 of 6, where the old code showed the sixth. Note the run was
  HAND-MADE — see the measured-reach bullet above; a month of six does not
  occur in a scripted town. Watch a crime-heavy month with the pane in front
  before touching FLASH_RUN.
- **`FLASH_MAX 5` and the `+N more this month` tail have never fired in a real
  game**, and on the measured evidence may not in a balanced one. Correct code
  guarding a case the scripted town does not reach.
- **The `TICKER_*` regexes are hand-maintained and the suite cannot help.** A
  new event whose line starts with a word nobody added lands in the reader's
  "all" chip and nowhere else, silently — the trap session 3 hit when HEIST
  went unprinted. **And they are not purely prefix-anchored:** `TICKER_FLASH`'s
  last alternative, `ONE HUNDRED`, sits OUTSIDE the `^(...)` group and matches
  anywhere, which is the only reason the tortoise centenary flashes (its line
  starts with a citizen's name). A check now holds that exception open —
  anchoring it to tidy the regex fails the suite instead of killing the plaque
  line in silence. A per-event chip check is the real fix and is not built.
- **The read set is keyed by city NAME.** Two cities called `zoo` in one
  browser share their marks; an import renames to `<seed>-import` and starts a
  fresh set. The cheapest thing that works; revisit if saves grow real ids.
- **Cost, unmeasured:** the badge walks the whole feed on EVERY panel refresh
  whatever tab is open, taking an FNV of each row's text, and the tab rebuilds
  the feed too. Only the reader memoises. Far under the tick, but unprofiled.

## What a station buys, and the rubble clock — SHIPPED 2026-09-02 (SPEC §9b, §9c; handoff §15; `tools/serviceprobe.mjs`; 13 checks, all mutation-tested)
The owner: *"even if you have a ton of them the fires and crime are not
prevented and most go unsolved"* and *"the building plot [should] stay as
rubble for a period of time and then automatically become eligible"*. The fire
card now rolls at the town's own exposure (×1 uncovered, ×1/6 covered end to
end) instead of a flat weight; a covered lot that burns out is saved at 0.7 and
loses a storey; rubble counts itself down in the tile array; a burglary needs
no police station to happen; the file stains cap; the arrest roll carries a
FORCE term and is not made at all with no station in town; a burglary going
cold prints. **What is left:**
- **The quiet third door.** A file whose culprit dies or leaves town closes
  with no line and no counter (`justice.js`: `if (!culprit || culprit.dead)
  { f.closed = true; continue; }`). It is 24% of files at twelve stations —
  the real ceiling on the clear-up rate, and the player is never told.
- **`absent()` freezes an investigation.** A culprit in the cells, at the
  centre, or a bear asleep for the winter cannot be investigated for anything
  else. Deliberate, undocumented, and it costs three months a year in a
  bear town.
- **ARREST_FORCE caps at 4 stations.** Past that more stations buy cover, not
  detectives, so the clear-up rate flattens at ~56%. If "a ton of them" should
  reach 80%, the cap is the knob — but the ceiling above is the real limit.
- **A saved lot is not drawn differently.** SAVED prints a line; the tile
  shows a building one storey shorter and nothing else. A scorch overlay
  would make the fire station's work visible on the map, not just in the news.
- **Rubble is one clock for every cause.** A tornado's rubble and a fire's
  clear at the same rate. If a tornado's should linger, `toRubble` takes the
  argument.
- **RUBBLE_MONTHS 6 is not play-tested by a human.** It was chosen to be "a
  few months" and never felt.
- **Self-clearing rubble is fuel again.** A burnt block used to be a
  permanent firebreak; it now rebuilds. That is the intended trade, but it
  makes a fire station worth more than the numbers in §15 say, and nobody has
  measured how much more.

## The play camera — SHIPPED 2026-09-02 (`tools/play.mjs`, `tools/mayor.mjs`; handoff §15b; 7 checks)
`js/render.js` photographs the scripted mayor's town in Node. **What is left:**
- **It draws the map, not the UI.** `js/ui.js` (the panel, the hover card, the
  news reader) is untouched by it, so the rubble hover line — the one the owner
  will actually read — is still verified by source only.
- **No contact sheet.** `--film` writes N PNGs and you flip through them by
  hand; an animated GIF or a strip would be one file to look at.
- **`--follow city` is a centroid,** so a town that grows two ways is framed
  between them. A "follow the news" mode that tracks the last event would be
  better for a long run.
- **The shim has no rotate or skew** and throws if asked. `js/render.js` never
  asks; a future overlay might.
- **Nothing photographs the title screen** (`js/title.js` is DOM, not canvas).

## Polish the play-testers named (browser rounds 1–3), not yet done
- (the Log tab's newest-first order and its double REPORT line: fixed by the
  news reader, SPEC §11b)
- WHY NOT line should carry the tax parenthetical from SPEC §11
  ("demand −0.24 (R 12% vs neutral 8.2%)") and use the same rounded `local`
  as the score line (two sources today).
- A maxed tier-3 lot says "WHY NOT: —"; SPEC lists "capacity reached — build
  a park or a Zoo" for the CAPPED case only; decide whether a full lot
  should say "full".
- `.` faster while paused silently resumes; the pause button label does not
  change with state.
- A park placed up-left of a tower is hidden behind it (correct iso order);
  a hover-only cue is thin — consider a park glyph in the overlay or a
  minimap.
- A zoo costs §1,500/yr — warn on placement in a small town (net/yr goes
  negative at once).
- A loaded city always opens paused; players who reload a running ×3 game
  must press Space.
- Hover-card parts do not sum to the printed total (rounding).
- A walker on a bridge stands in the water: `roads.js` DECK_TOP (3 px) is
  applied by shots.mjs but not by render.js.
- `render.js` R_CHALK_TINT (m→q) and the repainted accent 5 (#B8C860) are
  two fixes for one fault; the R line uses grass keys, so one is redundant.

## L1 — cheap, visible, next
- **Road rot** (cash < 0 for 6 ticks → 5% of roads/tick to rubble) — the
  budget needs a bite besides receivership.
- **Owl academy** event + a 1×1 **school** civic (LV +10 within 4; children
  adults at 15 during it).
- ~~**Wedding**~~ BUILT 2026-09-07 as `citizens.weddings` (SPEC §7.2): a single
  courts within 12 road tiles, the same species preferred, predator and prey at
  one in ten, companions at one in ten, the twelve temperaments weighing the
  choice; the two befriend; story.js writes the WEDDING line (it was meant to
  flash and never has — the roster had no row; since 2026-09-27 it is a
  section of the news of its own, and a pop-up is the owner's call). Still
  owed from the old note: the PROCESSION WALKER (the walker layer has no
  wedding walk yet).
- **Buildings skinned by majority species** — a ramp swap on the box solid at
  compose time (`remapRamp` in palette.js exists); needs occupancy-change
  invalidation of the static layer.
- **Minimap** (the sibling Glades has one to port).
- **Pond removal** for a beaver dam (§40, beavers' mood −20 for a year) — the
  op exists in KNOBS.COST.pond but not in ops.js.
- (fire and police stations shipped 2026-09-02: `F` and `P` tools, crime field, heist; rebalanced the same day — see the section above)
- **Money tuning after real play**: re-measured 2026-09-02 after the crime
  rebalance — the scripted mayor (balanced, no civics, disasters off, seed 7)
  reaches **1,638 by y30 with §70.9k in hand**, down from 1,742 / §86.0k,
  because an unpoliced town is now burgled (−§2,440 over the run) where it
  used to be immune. That is the intended cost of having no police; a real
  player spends differently. Re-measure with the input log of an actual
  session before touching UPKEEP_*.

## L2 — bigger arcs
- **Elevation** — Glades of Arcadia's level machinery (`LEVEL_H`, cliffs,
  ramps); the box-solid buildings and BFS commutes both need to learn a z.
- **Shore autotile** (47-blob) — v1 draws a 1-px kerb where grass meets water.
- **128×128 maps** — the sim is O(tiles); the static-layer cache and the
  save size are the only costs.
- **Power** (plant + 4-tile radius, unpowered = score −0.5) — the classic
  third gate, deliberately absent from v1.
- **Station staffing as coverage** — today a station covers fully whether or
  not its four jobs are filled (weights, never gates); SC-style funding
  sliders are the L2 version.

## L3 — texture
- Sound (the Impressions register is half walla).
- Per-species idle poses; 4-frame walks.
- Scenarios (Dullsville: dig a city out of receivership; Beaverton: a river
  city that must live with dams).
- Friends met on the road: record walker crossings, resolve once a month by
  rule (never by frame).

## Measured, not yet acted on
- H (cross-species friendship share) sits at ~0.7 in every balanced city —
  it is a diversity dividend (+35% cap), not a lever a mixed city can pull
  further. A monoculture drops it to ~0. If it should discriminate MORE,
  the candidate is H relative to the random-mixing expectation.
- Species shares settle near bear/beaver/owl ~20% each in the scripted
  mayor's towns because it never builds parks (rabbits) or tier-3 vacancies
  (mice). Real play will differ; re-measure.
