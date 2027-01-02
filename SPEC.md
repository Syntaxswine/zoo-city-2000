# ZOO CITY 2000 — the specification

**The Great Work** (2026-12-30)

A city can reserve one 13×13 site within six tiles of a road or beside parking or a paved plaza in Free Play or from Chapter VI.
The §2,500 foundation covers excavation and the first 60 crates. Construction
takes 36,000 paid worker-months. Residents who can commute to the site take
temporary jobs after ordinary hiring in Free Play. In Campaign, unemployed
residents can sign on before ordinary hiring for 24 months. Crew members
can seek permanent work at the end of their term.
The monthly limits of §18, §46, §90 and §136 support 12, 30, 60 and 90 workers.
The default crew of 30 takes 100 years at full strength. At the highest limit
a continuously supplied crew of 90 takes 400 months.

Each worker earns §1 a month. A crate supplies four worker-months, carrying
unused material forward. The city pays §2 when it opens a new crate beyond
the first 60. The site holds up to 240 unopened crates. Local shops have
priority, then the project can claim spare output before exports. Delivery
depots and warehouses use ordinary freight routes. Producers within twenty
steps can send handcarts. Dispatched loads count against space before arrival.
A pause releases the crew and stops new orders. Goods in transit can still
arrive. Protection costs §1 per paused month when funds allow. Completed
sections stay open and all construction spending ends at dedication.

Opening dates below assume an uninterrupted standard crew. Bonuses and
places are cumulative totals. Population capacity applies after the diversity
multiplier. Visitors use the normal park journey and earn a separate stay bonus.

| Section opened | Worker-months | Year | Visitors | City mood | Capacity |
| --- | ---: | ---: | ---: | ---: | ---: |
| Western Steps and plaza | 1,440 | 4 | 5 | +1 | +100 |
| Terraced gardens | 5,040 | 14 | 10 | +2 | +250 |
| Cascade and fountain | 10,800 | 30 | 15 | +3 | +450 |
| Gallery of animals | 18,000 | 50 | 20 | +4 | +700 |
| Observation terraces and towers | 26,280 | 73 | 25 | +5 | +1,000 |
| Animal and crown | 36,000 | 100 | 30 | +8 | +1,800 |

Each opening records its date and names the resident who set the last
stone. The dedication roll keeps each builder’s name, dates, months worked
and sections, including people who have since died or left. Selecting a
current resident opens their biography. The site, opening history, crew,
stockpile and incoming deliveries survive saving and map expansion.

**Elevated railway and level crossings** (2026-12-30)

An elevated track costs §60 per tile and a 3×3 elevated station costs §900.
The station centres on three straight elevated rails. Its two stair landings
occupy opposite corners. Roads, paths and plain rail can run under the
platforms in either build order. Concrete paving on dry land is decorative
and adds no transport or access. Demolition takes the station, upper track
and ground route in separate steps.

A new station needs nine dry tiles with no fire or rubble. A standing one
keeps standing: a beaver dam (§9) may lay its pond under a platform row or a
stair corner afterwards, and that city saves, loads and runs on as itself
(2026-12-31; the loader asked the placement question and refused the save
with "Invalid elevated railway"). The flooded station can be bulldozed and
cannot be rebuilt on the water. A pond between the stairs and the street can
leave the station out of walking reach, as any pond can.

Straight ends at different heights that meet on clear land form a ramp on
the final raised tile. Passenger trains and freight use the same connection.
Two trains passing at different heights remain on their respective lines.
Only ground crossings have gates. All lanes close together until the tail of
the train clears. A private car or commercial lorry running the gate can
collide with the train, briefly blocking the crossing. Each incident costs
§25 to clear. News, the Census and the crossing inspector record the event.
Dispatched service vehicles wait at the gate.

**Four- and six-lane boulevards** (2026-12-30)

Two adjacent, parallel runs of ordinary road form four lanes over an
overlap of three or more tiles. A third strip on either edge forms six
lanes over the same minimum distance. The street narrows where the
extra strip ends. Bridges and wall tunnels interrupt the run. A straight
crossing carries every strip through. Longer runs take precedence at junctions.
The city prices and saves each road tile individually. The preview counts new sections of each
width. Inspect sums commuter traffic across the section and counts each
active route once.

Curbs, lane markings and through traffic follow an S-curve on the wider
approach. Where six lanes narrow to four or four lanes narrow to two,
one curb moves inward over one to three clear tiles.

Where six lanes narrow directly to two along the middle strip, both
curbs move inward over one to three clear tiles. If an outer strip
continues instead, its curb stays straight and the opposite curb
sweeps across two strips over one to five clear tiles. Cross streets
and freight gates keep the full width of their openings.

Traffic keeps right. On long runs passenger cars use one or two inside
lanes, leaving the outside lane for local turns, deliveries and collections.
Unobstructed through segments allow up to 14% higher cruising speed, capped
at two tiles per second. Trips retain their addresses and service stops.
The change affects street traffic only. Walking times, rail journeys,
monthly simulation rules and the save format stay the same.

**City services and steam rail** (2026-12-29)

The [waste service rules](docs/CAMPAIGN.md#sanitation-and-garbage) apply in both modes.
One 9×9 dump serves the city. The land-value loss from the closest dump is 50 at its boundary
and falls by 5 per tile beyond the first. A depot's available truck must have an open road route
to the dump. It serves up to 750 people within 32 road steps of the depot gate. The monthly
service register determines actual pickups. Its trucks animate a few stops at a time and return
to the depot after unloading. No wall-clock measurement enters the simulation or the save.

Each connected rail network with two or more stations starts with a steam engine and one
passenger car. A 7×9 rail yard (§1,200) provides nine tiles of through track. Its two sidings
converge on a single exit in the middle of each short end. The preview aligns with existing
rails and can span a gap. All three designs use the same footprint and fleet controls.
The commercial yard has a private U-shaped truck drive. Its two marked gates
accept plain road at positions 3 and 7 on the same long edge. A delivery
depot or warehouse can send surplus goods through the entrance if the exit
also connects back to its door. The crane receives an export at the middle
of the private drive. The drive never extends the public road graph.

The passenger station places a
working stop on the fifth rail tile. A road is optional for construction. Riders need
a walkable approach within six tiles of the perimeter. Each step inside the
concourse counts toward travel time. Removing the station leaves nine plain rails.
Inspect the yard or choose Manage trains from a connected line. An engine
with its first car costs §600. Each extra passenger car costs §150. The
build account pays for purchases. A line schedules up to six trains with up
to six cars each. Track length and junction clearance limit each train.
If trains fit individually but cannot run together, they take turns making
a round trip.

Yards on one line share the fleet. Saves keep purchases by yard address. A disconnected or
shortened line stores surplus rolling stock until service resumes or the stock fits again.
Removing a yard leaves its through track and removes its purchases. A same-month undo restores them along with the yard.
Trains circle loops and reverse together on single track. Road traffic yields through the
last car at crossings. Commuters and freight can use the through route at normal rail cost.
Buying more trains or cars does not change travel time. The station inspector
reports the state of the line and pedestrian access.

### Goods and outside trade

The simulation settles consignments monthly after counting workers and before
demand, development and taxes. Goods form one pool of interchangeable crates
at each address. Farms produce 8 at full staffing. Factories produce 3, 6 or
12 per tile by tier. With no workers they produce half, rounded up. Producers
store up to six months of full output. Shops use 1, 2 or 4 per tile monthly,
open with three months on the shelves and can hold eight. Shortages reduce
taxable commercial employment at that shop by 35% for the month. After two
consecutive misses its local growth score loses 0.22 until resupplied.

Order by months short, then by stock including booked deliveries. Rotate ties.
Fleets serve shops below four months of stock first and can combine stops on
the loaded leg. A van carries 20 and serves 56 road steps from a 3×3 depot.
A 9×9 warehouse stores 720 and has 12 trucks carrying 80 apiece with a
192-step reach. Each trip must reach the supplier, the recipient and the same
starting door. Equally short routes prefer quieter streets. When trucks cannot
cover an order, each source can send one parcel of up to three crates per
month on foot within 20 steps, including both approaches.

Walking speed is three road steps per month. Vans start at ten and rigs at
fifteen. A street section carries 18 trips per tile before congestion, counting
commuters and the coming month's van and rig routes at weights 1, 2 and 4 respectively.
Travel cost rises with volume up to five times normal. Each extra road tile
also raises cruising speed by 15%. Trucks sharing a warehouse driveway leave
1.3 tiles of clearance. Vehicles without a clear slot stay in their bays
and keep priority over new orders next month. Dispatch reserves cargo. Deliveries count
at the stop and vehicles remain busy through the trip home. Broken routes
refund unserved orders to surviving sources up to available storage. Saves
keep shipments, all stops, departure offsets, routes, stock and receipts.
The existing shop traffic animation has no authority to credit deliveries.

The starting road and a separate six-tile edge rail serve as outside links.
Generate the rail from the map seed without advancing simulation randomness.
Legacy saves adopt an existing edge rail or mark an unbuilt connection.
A commercial yard on that rail network with both truck gates open adds
0.55 to raw industrial demand once citywide. Delivered rail exports add
up to 0.30 at 1/80 per crate. Warehouse road exports add up to 0.15 at
1/100 per crate. Apply the bonus before the usual demand clamp and smoothing.
Freight capacity is independent of passenger car purchases. Exports affect
industry through demand and have no direct cash payout.

### Pedestrian routes and crossing safety

**Roads & transport → Walking path** lays a pedestrian route for §5 a tile
plus tree clearing. It has no upkeep. Converting a path to a road costs another §5.
Paths meet roads at the curb. They cannot replace a rail, tunnel or bridge.
Keep separate distance fields and entrances for pedestrians and vehicles.
Homes, shops, park visitors and passenger platforms can use foot access.
Porters may walk orders along paths. Motor routes and industrial and service
access still require roads.

The pedestrian signal repeats every four months (six seconds at 1×).
The curb lamp glows green for 2.15 seconds and goes dark for the rest
of the cycle. Drivers normally stop 0.38 seconds before it lights
and hold for 0.32 seconds afterwards. Pedestrians allow time to cross before
stepping off the curb. An empty city keeps the signal open to traffic.
Visible walkers queue separately on each approach to a signal or rail
gate. The walkers at the head of the line move first. Their spacing is
visual and leaves the crossing schedule and accident checks unchanged.
Persist waiting time across months and saves. Use the same walking clock
for animation, exposure to trees and crossing decisions.

Assign the Risk-taker trait to 15% of residents using the city seed and
permanent citizen number. Derive it on demand, including for old saves.
Use a weight of 4× when selecting an eligible thief or killer. Keep the
base rate of attempts, victim selection and policing rules unchanged.

Check routine adult commutes and shopping walks, skipping train riders,
special trips and absent residents. Use a stable decision per resident
and tile. Risk-takers ignore 42% of pedestrian signals and 30% of railway
warnings and cross midblock on 10.5% of unmarked street tiles. The
corresponding rates for other residents are 10%, 7% and 2.4%.

Assign household journeys to an available adult, preferring a commuter
with the matching job. Use an available employee for a commercial truck.
A commercial trip can be anonymous when no employee qualifies. Risk-takers may steer
around a stopped vehicle on a clear straight with room to merge. Honk
earlier and leave a brief trail of tyre dust when accelerating.

The road simulation advances at 24 steps per second. Drivers leave space
in a queue and yield to crossing pedestrians and conflicting approaches.
Check the moving vehicle bodies against pedestrians and perpendicular
through traffic between steps. A near miss leaves both travellers unharmed.

On a straight road, a risk-taker closing on a stationary vehicle can brake
too late or try to pass and cut back too soon. A deterministic draw by
driver, location and month gives a 36% chance of a mistake on a qualifying
approach, rising to 58% under maximum traffic pressure. Split those mistakes
evenly between a rear-end collision and a sideswipe. The lead vehicle must
remain stopped through contact. A car already stopped at the safe gap
does not initiate a crash when the month changes.

Settle the earliest road collision before recalculating the following
traffic. Each pair incurs one §25 clearance charge. Hold traffic for 1.45
seconds of street time. A rear-end crash obstructs its lane, a sideswipe
also obstructs the passing lane and a crossing collision closes the
junction. Keep active wrecks and queue positions through save, reload
and map expansion. Release following vehicles from their places in line.

An accident requires a coinciding vehicle passage. Sample up to 64
motor origins per month from active trip plans and include moving
delivery and warehouse waybills. Exclude the driver's own pedestrian
record. Traffic pressure raises the chance of running a red from 35%
to 88% for a risk-taker. Other drivers obey in light traffic and can
reach 55% in a jam. Use the train timetable to separate the warning
bell from an occupied crossing. The camera, zoom level and animation
frame rate have no influence on outcomes.

An injury costs 12 mood points for four months, or 18 for a train injury.
Fatality odds are 25% on the road, 39% for a reckless driver and 79% on
rail. Drivers flee in 55% of road accidents, rising to 84% for reckless
driving. The corresponding rates for risk-takers are 82% and 94%.
File an offence against the named driver if they flee. Respect the existing
grief, funeral and death records. Record location totals and the citywide
breakdown in saves. Preserve tile locations on map expansion.

### Hospital dispatch

Record the crash and any police case immediately. If no free ambulance
can reach the casualty, resolve the ordinary odds immediately. After a
fatality, a reachable market with room has its usual 60% purchase chance.

Otherwise send the quickest available hospital ambulance within 60 road
steps. The fastest available meat market cart within 120 road steps joins
the race if trade is legal and the hall has room. Each site assigns one
vehicle at a time. Keep the casualty off the street until the call resolves
and the patient leaves care. Each vehicle stays busy through the drive home.

Turnout takes 0.55 months. Base speeds are 4 tiles per month for the
ambulance and 2.5 for the cart. Wider roads help both. Use traffic when
dispatching, with one quarter of the usual congestion penalty for the
ambulance. Save the winning routes and cumulative times along them. Stop
a run if its route closes. Compare fractional arrival times within the
month, with ties going to the ambulance. The other vehicle turns back
from the point reached when the winner arrives.

An ambulance arriving first, including on a solo call, saves 80% of
otherwise fatal cases. This leaves a 5% fatality risk on ordinary roads,
7.8% with reckless drivers and 15.8% at rail crossings. Count a life saved
only when the outcome changed. If the cart arrives first the usual odds
apply. Only a cart winning a fatal case collects the victim. Record one
purchase at that hall and use the existing cart for the return trip.
Outcomes, location totals and active journeys survive saves and expansion.

**Campaign update (2026-12-31)**. The [seven-chapter City Charter](docs/CAMPAIGN.md)
tracks food, population, jobs, public services, freight and construction. Pay grants on promotion
and 29 optional [civic assignments](docs/CAMPAIGN.md#civic-assignments) once each at month end.
Price each spending assignment at three times a fixed estimate for the requested work.
Apply the same amount to all qualifying alternatives and to work done before a chapter opened.
Preserve prior receipts. Goals without a purchase and chapter grants keep their fixed amounts.
Track achievements from the beginning and keep past chapters available. Guidance can select
tools, show a placement preview or open a report. The player makes every purchase.
Completion of the Great Work records a permanent
win and opens a Gazette edition with a choice to continue. Previous five-chapter campaigns
map into chapters I, II, III, V and VII respectively. Free Play remains the unrestricted default.
Healthcare applies in both modes (+2%/+3% lifespan under a doctor/hospital, −3% citywide
while none operates). [Governance](docs/GOVERNANCE.md) (2026-09-13)
is the Governor’s Mansion and its eleven policies; §9 event 16 (Scrubbers) and §9c LICENCE below still hold
for a town with no Governor, and a governed town takes both decisions in Governance instead.
`docs/REVIEW-HOSTILE-2026-09-13.md` is the hostile review of these nine commits and what it changed.

An isometric city builder where anthropomorphic animals live and grow together.
The player zones residential, commercial and industrial land, lays roads, sets
three tax rates, and copes with what the years throw at the town. The
population is not a number: it is a roster of named rabbits, mice, foxes,
beavers, owls, bears, tortoises and raccoons, each with a home, a job, an age,
friends and a mood, and the city's growth ceiling rises with how well they
mix.

This document is the result of a three-design panel (systems-first, zoo-first,
ship-first) scored by three judges; the systems design won and absorbed the
grafts listed in §12. Where a number below is a *target* rather than a
*measurement*, it says so; `tools/playtest.mjs` is the instrument that turns
targets into measurements, and the constants live in one place (`js/sim/rules.js`)
so tuning changes one file.

---

## 0. Laws (do not "improve" these)

1. **Zero dependencies, no build.** ES modules under `js/`. Everything except
   `js/render.js`, `js/ui.js`, `js/input.js`, `js/main.js` imports cleanly in
   Node. `node tools/check.mjs` is the gate.
2. **Determinism.** No `Math.random` anywhere under `js/`. Three seeded
   streams: `sim` (economy, growth, citizens, events), `names`, `walkers`.
   A name change never perturbs the city; walkers never write sim state.
   Same initial size, mode, seed and input log ⇒ identical state hash.
3. **Money is integer §.** Every cash change goes through `budget.post(world,
   kind, amount)`; every line is rounded to whole § before posting; the ledger
   re-sums to `cash` exactly. `check.mjs` greps for any other `cash +=`.
4. **Projection.** 64×32-pixel tiles on a 128×128 or 64×64 map. `toScreen` returns the NORTH vertex, +tx
   down-right, +ty down-left, light upper-left, painter back-to-front by
   (tx+ty), bottom-up within a cell, movers fractional. (`js/iso/iso.js`)
5. **Art is text.** Every sprite is rows of palette keys; built things are box
   solids through the z-buffer rasteriser (`js/art/solid.js`); organic things
   (animals, trees) are hand-authored. Every pixel is a palette key.
6. **A diagnostic is computed by the code it diagnoses.** The hover card's
   "why not" reason comes from the same `lotScore()` call that decides growth,
   returned as a reason code. Never a second implementation.
7. **Instruments annotate, never halt.** `playtest.mjs` reports numbers
   against targets; `check.mjs` is the only thing that exits 1.
8. **Traffic is a readout in v1, never a gate.** No wind. Both stated in the
   Rules tab so the player does not look for them.

---

## 1. Cadence

- **1 tick = 1 month; 12 ticks = 1 year.** Speed 1 = 1.5 s/month (a 60-year
  city in 18 minutes); speeds ×3 and ×10; pause. THE STEP IS NEVER SCALED,
  ONLY THE NUMBER OF STEPS.
- Tick order (`js/sim/tick.js`), consumed from the `sim` stream in this order
  only:
  1. fields — `roadDist` (only when roads changed), traffic, pollution,
     centroid, land value
  2. census (P, W, J, F, U, Lab, species shares, friendship counts)
  3. valves
  4. lots grow / decay, in raster order
  5. citizens — birthdays, deaths, births, move-outs, job search, arrivals,
     departures, friendships, mood
  6. budget slice
  7. events — tick active effects, roll a new one
  8. history push; every 12th tick the yearly report and advisor lines

---

## 2. The map

- **128×128 tiles** for new games by default, or **64×64** for Classic.
  The ground is flat. Per tile (typed arrays, index `i = ty*w + tx`):
  `terrain` (0 grass, 1 water, 2 tree), `surface` (0 grass, 1 dirt, 2 concrete),
  `road` (0 none, 1 road, 2 bridge),
  `zone` (0 none, 1 R, 2 C, 3 I), `maxTier` (1 or 3; default 3), `tier`
  (0..3), `civic` (0 none, 1 park, 2 zoo anchor, 3 zoo part), `burning`
  (ticks left), `rubble` (MONTHS LEFT, counting down — every `if (world.rubble[i])` still
  reads "there is rubble here", and no new tile array joins the save),
  `variant` (art seed byte), `wall` (0/1 —
  with a road or rail on the tile, a tunnel; §6b), `use` (`Uint16`: 0 mixed,
  otherwise a checkbox mask for predator, prey and all 14 species — the
  player's line on lots and roads; §7.8),
  `rail` (0 none, 1 rail, 2 station; §7.9).
- A seed generates a river 2–3 tiles wide from one edge to the opposite
  edge, one or two ponds per 4,096 tiles, and tree clumps on about 18% of
  dry land. A Classic city can grow into a separate Large copy (§15).
- **Bridges are in v1.** A road painted over water is a bridge (§40, upkeep
  ×3), drawn as a deck box on two piers. This is the answer to "the river
  cuts the map in half".
- **The opening beat.** The map starts with ONE edge road: a 6-tile stub
  entering from the map edge nearest the centroid of the largest dry region,
  ending in a T. Starting cash §20,000. The Overview report opens first,
  with the first neighbourhood steps, a navigable minimap and current demand.
  The starting rate is 8%. The neutral rate at zero residents is 9%.
- **Edge roads are the world's door.** Arrivals walk in from, and departures
  walk out to, the edge road nearest the city centroid. `edgeRoads` (road
  tiles on the border, counted to 3) feeds the external market (§4).

---

## 3. Lots and capacities

One lot = one tile = one building. Tiers 0..3 (0 = zoned, empty).

| zone | tier 1 | tier 2 | tier 3 |
|---|---|---|---|
| R citizens | 4 | 10 | 24 |
| C jobs | 3 | 8 | 20 |
| I jobs | 4 | 10 | 24 |
| Large Park (3×3 civic; legacy 2×2) | no jobs — parks have no workers (the owner, 2026-09-07); the twelve it once listed were a leftover from when the garden was the zoo | | |
| Zoo prison (3×3 civic) | 8 C-type jobs; 24 beds | | |
| Meat market (3×3 or Grand 9×9 civic, §9c) | Jobs by stage (Jm). Light 3 · 9 · 18 · 27. Heavy 27 · 72 · 180. Grand is always Heavy. | | |

The density brush sets `maxTier` in one byte per lot. **Light** sets low
density (1) and **Heavy** sets high density (3). This influences species
selection because mice want towers and bears want cottages.

### 3b. Blocks — one building on 2×2 or 3×3 tiles (`js/sim/blocks.js`; session 9, 2026-09-03)

The owner: *"i'd like some of commercial, industrial, residential, and meat
buildings to be 2x2 and 3x3 tile sizes. these should be the buildings that
can hold a lot of people."* A block is never placed; it GROWS (§5). One
saved byte per tile, `big[i]`: 0 a lot of its own; 2 | 3 the anchor (north
corner) of a block that side; `PART | dx | dy << 2` a part pointing at its
anchor. A part keeps its zone and tier 3 — every "is it built" test still
says yes — and only capacity, jobs, the standing sprite and growth ask
`isPart`. Everyone in a block lives or works on its ANCHOR; readers that
want people per tile (crime's density, a shop's customers, a hall's
carnivores) use `occAt` / `carnAtOf`, which spread the anchor's count over
the footprint. Capacity is side² × BIG_BONUS (1.25) of a tier-3 lot:

| | 1×1 | 2×2 | 3×3 |
|---|---|---|---|
| R animals | 24 | 120 | 270 |
| C jobs | 20 | 100 | 225 |
| I jobs | 24 | 120 | 270 |
| M jobs | 16 | 80 | 180 |

A block comes apart three ways, all through `splitLot`: decay (§5); a
storey lost (fire saved, flood, a heist, a raid, the dam — `dissolve`
splits first, then the one tile loses its storey); rubble or the bulldozer
(every tile of the footprint at once — the bulldozer on any tile of a block
takes the footprint, §2 a tile, one evict, not undoable when occupied). Fire
takes the whole footprint at once too (`ignite`), so a block never
half-burns. A `use` repaint covers the footprint. The census counts
`blocks2` / `blocks3` (a meat market is placed, never merged: §9c). The hover
card names the block (terrace court · arcade · mill; the towers · emporium ·
foundry), a part says whose it is, and a tier-3 lot says what
its block is waiting for.

### 3c. Landmarks — a 3×3 takes the name of the species that made it (`js/sim/landmarks.js`; session 12, 2026-09-03)

The owner (2026-09-02): *"themed commercial shops, an industrial dairy, or
a residential apartment building."* A landmark is not placed and not bought:
it is what a 3×3 block IS when the animals who fill it are of a kind. When a
3×3 forms (`mergeLots`), its residents (R) or its staff (C, I) are counted
by species, KIN TOGETHER — a landmark lists the species it is for and their
counts are summed against every other species on its own — and the largest
group names the block and chooses its picture; a tie at the top, or a top
group with no landmark in the zone, leaves the plain block (the towers, the
emporium, the foundry). "Majority" means plurality: measured on five
scripted towns, the leading species on a block holds 16–37% and never half.
The theme is chosen ONCE, when the block rises, and kept until it comes
apart (a building does not re-skin when its tenants change); one saved byte
per tile, `theme[anchor]` (0 the plain block), cleared by `splitLot` and by
the bulldozer with `big`. A 2×2 has none; M has none (the proposal's ruling).

| id | zone | kin | landmark |
|---|---|---|---|
| 1 | R | rabbit, mouse | **Warren Towers** — three honeycomb drums of round doors and round windows under sod roofs, a burrow mound |
| 2 | R | beaver, bear, wolf | **the Lodge** — log halls on a dam-stone plinth round a pond, the great lodge at the back |
| 3 | R | owl, hawk | **the Roost** — three timber towers on stilts, round windows high up, perch beams |
| 4 | R | pig, raccoon, skunk | **the Wallows** — brick ranges round a mud court with two wallow pools and a row of bins |
| 5 | R | cat, fox | **the Mews** — a cobbled mews of tall townhouses with arched carriage doors and lamps |
| 6 | C | fox, cat | **the Fox & Cat** — a coaching inn round a yard: a gallery, a hanging sign, lanterns |
| 7 | C | raccoon, owl, skunk | **the Night Market** — a lit hall and two rows of stalls under gold-and-dark awnings |
| 8 | I | cow | **the Dairy** — a whitewashed churn hall, two silos, the tanker, churns on the step |
| 9 | I | pig | **the Truffle Works** — three beehive kilns in a mud yard under an oak |
| 10 | I | bear | **the Honey Works** — a weatherboard packing hall, a honey tank, nine hives in rows |
| 11 | I | beaver | **the Sawmill** — a saw shed open to the log pond, a waterwheel, a log stack |

Cow and tortoise in R, and every M staff, have no landmark yet and raise the
plain block. **A landmark is a picture and a name, never a bonus**: no gate,
no weight, no income term (the proposal's per-theme effects are not built;
they would change every town's hash for a flavour whose EV nobody computed).
A town with no landmark hashes as it did before them (an all-zero `theme`
is left out of the hash, §15). When one rises the ticker says so and the log
keeps it under its own id — *LANDMARK — the Mews: the Purringtons and the
Slyfields have made a landmark of the block at (18,4); 65 of 129 living
there are cats and foxes.* — with the block's coordinates in the line, so
`play.mjs --when "^LANDMARK"` points the camera at it. The card names the
landmark and who made it; the census counts `landmarks` and
`landmarkCounts` by name; Rules G6 reads them.

---

## 4. Demand — the five equations (`js/sim/demand.js`)

Census per tick:
```
P   = citizens.length
W   = citizens with 16 <= age < species.retire        (workers)
J   = Σ lots jobs[zone][tier] + 12·zoos ;  Jc, Ji     (C and I parts; zoo jobs count as C)
F   = citizens holding a job ;  U = W − F
Lab = J ? clamp(W / J, 0, 1.3) : 1.3                 (Micropolis LaborBase, same clamp)
ext = (1 + 0.10·sin(2π·tick/150)) · (0.85 + 0.15·min(edgeRoads, 3)) · eventMult
```
Demand ratios (each clamped to [−1, 1]):
```
rR = (J + 40 − W) / max(W, 40)                                   jobs per worker (+40 seed pulls an empty map)
rC = (0.22·P + 20 − Jc) / max(Jc, 40) + 0.5·min(0, (J ? W/J : 1) − 1)   internal market (Micropolis TotalPop/3.7)
rI = (ext · 1.15 · Lab − 1) · 2                                  external market × labour (Micropolis Ind·LaborBase·ext)
```
Tax term, per zone rate `rate_z ∈ 0..20` (three rates; default 8):
```
n(P) = clamp(9 − P/1600, 6, 9)                                   neutral rate falls CONTINUOUSLY with size (SC3K shape, no cliff)
T(rate) = 0.04·(n − rate)                          if rate <= n
        = −(0.10·d + 0.0125·d²), d = rate − n      if rate >  n   asymmetric, quadratic above neutral
```
Valves — leaky integrators, 63% of a step in 6 months:
```
V_z ← V_z + 0.15·(clamp(r_z + T(rate_z), −1, 1) − V_z)
V_R ← min(V_R, 1 − P/Cap)                                        the SC4 cap law
Cap = (1200 + 150·parks + 500·zoos + festivalBonus) · (1 + 0.5·H)
H   = cross-species friendships / max(1, all friendships)         "live and grow together" is a live term
```
The tax term is additive to the velocity, as in Micropolis. Deviations on
purpose: leaky valve (no saturation trap), quadratic over-tax penalty (flight
must show in walkers within two game years), industry driven by the external
market (breaks the R-waits-for-jobs / C-waits-for-R deadlock — measured in the
lumped run).

**Measured in the lumped run (300 R / 120 C / 120 I lots, seed 1) — the
panel's pre-code targets. The live game's numbers are in the handoff §4
(`docs/HANDOFF-THE-FIRST-ZOO-2026-09-02.md`); where they differ, the code
is the measurement:** flat 8% → ~1,100 by year 10; 8% + 2
parks + zoo → ~1,600 plateau; established city 9→13% at y15 → −43% by y21,
cut to 7% at y22 → recovers to ~1,100 by y31; recession (ext 0.6, 24
months) → −36% I jobs, −10% P, no ringing.

---

## 5. Lots — growth and decay (`js/sim/lots.js`)

```
roadDist(i) = four-neighbour distance to the nearest road or bridge, capped at ROAD_REACH + 1 (7)
served(i)   = siteRoadDist(i) <= ROAD_REACH (6)                  §6c
local_R = clamp((LV − Pol − 40) / LOCAL_SCALE, −0.3, 0.3)        LOCAL_SCALE = 200 (pre-registered knob; D0 used 60, judged too wide)
          growth REFUSED if Pol > 60                               (Micropolis DoResIn at 0..100 scale)
local_C = 0.6·clamp((Rnear + Rrail)/80 − 0.5, −0.3, 0.3) + 0.4·(LV − 50)/200    Rnear = citizens housed within Chebyshev 5
local_I = 0.4·(50 − LV)/200                                        industry likes cheap land (SC2000's tier-3 frontage rule is GONE — §6c)
score   = V_zone + local ;  if !served → score = −1 (reason NO_ROAD)
maxTierByLV: R and C: LV < 30 → 1, < 60 → 2, else 3 ; I: 3.  Effective max = min(maxTierByLV, lot.maxTier)
fill    = occupants/capacity (R) or workers/jobs (C, I)
GROW  if tier < max && score > GROW_THRESH(0.05) && (tier == 0 || fill >= 0.7):
        p = (tier == 0 ? SPROUT_P(0.25) : 0.10) · score      per month
DECAY if tier > 0 && score < −0.15 && (zone != R || fill < 0.5):  p = 0.10·(−score)
MERGE (§3b, blocks.js): a tier-3 High lot of its own with three High lots of its zone at tier ≥ 2 in one of the
      four 2×2 windows containing it (raster order of anchors) — same line, served, untroubled — the window
      ≥ FILL_TO_GROW full together, and score > GROW_THRESH:  p = BIG_P(0.10)·score → one 2×2 at tier 3, its people
      moved to the anchor, nobody evicted. A 2×2 anchor with five such lots in a 3×3 window containing it → a 3×3.
      The first draft asked for all four at tier 3: 14 of 281 R lots in the scripted town, none touching.
SPLIT a block whose anchor would DECAY comes apart into tier-3 lots of its own; the excess rehome within 12
      road tiles (the singles it made are the nearest vacant lots) or, for C/I/M, lose the job.
LANDMARK (§3c, landmarks.js): when a 3×3 forms, the largest kin group among those now on its anchor (residents
      for R, staff for C/I) sets theme[anchor] once — kept until SPLIT — no roll, no RNG, no effect but the name and the picture.
```

Commercial rail customers (`Rrail`) use the same shortest road/station/rail
routes and species use-zone costs as commuters. Each resident outside the local
five-tile catchment contributes `0.04 × (1 − journey/48)`, provided their shortest
route includes a train and takes less than 48 equivalent walking steps. The
total rail contribution is capped at 80 effective customers. Block residents
are spread across their footprint; the nearby fraction is never counted twice.
These are potential shoppers, not extra jobs or animated trips. The inspector
shows local and weighted rail customers separately. This derived field is rebuilt
after population or map fields refresh and is not saved.

Reason codes returned by `lotScore()` (priority order): `PART` (a block's
part — the report is the anchor's), `NO_ROAD`, `SMOG`, `NO_DEMAND`,
`LV_CAP`, `DENSITY_CAP`, `WAITING_FILL`, `CAPPED` (V_R pinned by Cap),
`GROWING`, `MERGING` (with `merge` = the window and `window` = { side,
fill } on the report; a tier-3 lot with a window that is not yet full
reports `window` under `STABLE`), `DECAYING`, `STABLE`. The hover card
prints the code's text.

On R decay the excess households look for a vacant home within 12 road tiles
of the old one, else emigrate together. On C/I decay the excess workers are
fired. Firms are NOT occupancy-gated for decay: a recession lays people off
from full factories.

---

## 6. Fields (`js/sim/fields.js`), per tile, 0..100

```
Pol    = Σ over sources of amount·(1 − d/(radius+1)) within Chebyshev radius, clamped 0..100 (SC4's linear falloff; no wind)
         I tier 25/45/70 over 2/3/4 tiles · C tier 3: 10 over 2 · road 2 + min(28, traffic/4) over 1 · fire 50 over 3
         pigs 1.5 and skunks 1.0 per animal at home over 1 (MESS) · parks −12 over 2 · trees −4 on the tile
         (the first version was two 3×3 blurs of a per-tile emission; it diluted a lone works to ~2 and was replaced — see the handoff)
dC     = Chebyshev distance to the centroid of built lots (all lots if none built)
LV     = clamp(35 + 40·max(0, 1 − dC/24) + 3·nature8 + 12·[park within 4] + 6·[zoo within 5] − 0.6·Pol, 0, 100)  −10 where crime > 60
         nature8 = water or tree tiles among the 8 neighbours
         "within" is measured from EVERY tile of a 3×3 Large Park or centre (reach.forEachWithinAll, session 17) —
         until then each campus flooded from its anchor and its halo hung off the north-west corner
traffic(road tile) = number of commuter paths through it (readout only)
```
Commutes: a citizen's job must be reachable by a road path ≤ 80 road tiles
from the road tile nearest home. BFS per job search (≤ 4,096 nodes, cheap);
**no path cache in v1** (the judges' call: the cache is the most bug-prone
piece and BFS-per-search is ~free at this size). Traffic = recount every
tick from the stored `pathLen`/`path` of employed citizens? No — v1 stores
each employed citizen's path as a Uint16Array of tile indices (≤ 40) and
traffic is the per-tick sum; any road edit invalidates every path (all
employed citizens re-search next tick, in id order).

### 6b. Walls — the reach law (`js/sim/reach.js`; Glades of Arcadia's, adopted whole)

Every area effect above radiates by **flood fill**, not by a square: from
each source over the passable tiles, decaying by the length of the path it
actually took — `1 − d/(R+1)` with `d` the flood distance. The flood is
8-connected with unit diagonals, so on open ground `d` IS the Chebyshev
distance and a city with no walls gets byte-identical fields (the suite
proves it against the square before anything else; a wall-less city keeps
the square loop). A **wall tile** (`wall[i]`, key `B`, §8 a tile, §1 a year;
an L-drag like a road, Shift = straight; never on water, chalk, a civic or a
building) is impassable and receives nothing. A road or rail across a wall
tile is a **tunnel**: open along its road's axis only, so a compound with one
gate leaks along the road through the gate and nowhere else — "walls help
*decrease*", not eliminate. No corner-cutting: a diagonal step is refused
when both orthogonal neighbours are walls. Bulldozing a tunnel takes the
wall first and keeps the road.

What honours the wall: pollution (every source, parks as sinks), dread, the
hall's crime hill and every file's stain, the park / zoo / van land-value
masks and a plaque's bonus, fire and police cover, and every radius query in
justice — the killing's victims, the wrongful pool, the thief pool — so a
walled prey compound is out of a killer's reach. (`hallNear`, once on this
list, is gone: a market's buying reach is `hallReach`, a walked road path,
§9c.) Road
reach (`roadDist`, `doorOf`) stops at a bare wall too: a lot walled off on
every side has no road and the card says so. Not affected, on purpose: the
centroid term of LV (not a source) and `nature8` (the eight neighbours).
`occl[i]` is the derived per-tile mask of the eight directions influence may
cross (0xFF open, 0x00 a wall, the two bits of its axis for a tunnel — a
crossing a → b needs a's bit and b's opposite, so a gate never has to know
which side you came from).

### 6c. Access — ONE standard, asked of the whole footprint (`fields.served`, `fields.doorSearch`; session 15, 2026-09-04)

Measure access from the nearest edge of each site. The six-tile limit
allows three rows of development behind a 3×3 parking lot. Parking uses
space in that distance and never creates a second road. The same limit
applies to walking entrances for homes, shops and passenger stations.

```
siteTiles(i)   = the site's entire footprint or [i] for a single tile
siteRoadDist(i)= min roadDist over siteTiles(i)      — except a PLATFORM, below
served(i)      ⇔ siteRoadDist(i) <= ROAD_REACH (6)
doorSearch(i)  = a multi-source BFS out of siteTiles(i), through any tile a BARE WALL does not block
                 (§6b), stopping at the first depth that reaches road → { d, doors }
doorsOf(i)     = every road tile at that depth, ascending — ALL SIDES ARE ACCESS POINTS
passable(j)    = ground a citizen may stand on: not water, not a bare wall, not a building, not a
                 civic that is not a park. A BRIDGE and a TUNNEL are ways, not walls; trees, rubble,
                 a flood, a park, plain track and a platform are all ground. One row per ruling in
                 Part M', so each is a decision rather than an omission
asksAccess(i)  = a lot, a zoo, a station or a civic EMPLOYER — never a park, never open ground
nearestRoad(i, reach = nearReach()) = the same search, further out; the CARD's second question, asked by no rule
                 — it carries the site's own rule, so a platform is asked the WALKING question here too
nearReach()    = ROAD_REACH + 5, read at CALL time — a constant froze the card's horizon at import
```

`served`, `siteRoadDist`, `doorsOf`, `doorOf` and `nearestRoad` each take an
optional caller-owned `seen` buffer. §14 forbids the draw and street layers a
buffer on the world, and they are exactly who calls them — the access overlay
asks `siteRoadDist` of every tile in its screen-space bounding box (it does not
carry the per-tile cull the building pass uses, so roughly twice the visible
tiles; the whole-map figure in BACKLOG bounds it), the score overlay reaches
`served` through `lotScore`, the walker layer asks `doorsOf` for a doorstep —
and a platform's answer to any of them is a search.

One reader outside `js/sim` DECIDES with the raw field: `js/ui.js` chooses
which of the three refusals to print from `rep.roadDist`. That is deliberate
and it is the only one — the raw field is clamped at `ROAD_REACH + 1`, so it
can say "a road is right there" and nothing else, which is exactly the
distinction the middle refusal draws. Part M's Law 6 grep scans `js/sim` only,
so this line is held by the card checks instead.

**Two questions, not one.** A lot's access is a DISTANCE: nobody walks the
gap, the animal appears at its door, and a river or a neighbour's terrace
between lot and road has never been an obstacle to it. A PLATFORM's access is
a WALK: every tile of its forecourt goes into the stored path and is drawn
under a walker. So `siteRoadDist` sends a `rail === 2` tile through the same
search with `passable`, and `served`, `doorsOf`, the card and the overlay all
read their answer through that one branch — the field cannot call a station
served that the graph cannot reach. Without it the rig walked a rabbit
through a house and across a river and called the platform a station for it.

**Who is asked.** `asksAccess` — read by BOTH the access overlay's refusal
band and the hover card's warning, so "no road" is only ever SAID where it is
a refusal. A park never asks (a park is a place, not a service), and neither
does open ground. A distant street on empty land needs no warning.

The access overlay shows six distance bands and a separate warning colour.
If the configured reach exceeds the number of bands, served tiles keep
the last colour. The inspector searches five steps beyond the current
limit to give a direction and show the remaining distance.

**The field, the card and the graph are the same list.** `served`, `doorsOf`
and the edges in `computeStationDoors` are three readings of one search, and
a check asks every platform for all three after a build, after two years of
ticks, after a reload and after an op — same tiles, same ORDER, no extras and
no leftovers. The order is not cosmetic: it is the tie-break every downstream
number is settled by, and deleting the sort moved every published gate hash
and a scripted town by 10% while the suite stayed green.

`served` is the only test of a road's nearness in `js/sim`; `hasAccess` is
gone. Part M' greps for a second one (the one allowed reader of the raw
field is `lotReport`, which prints the tile's own number beside the site's
and decides nothing with it) and mutation-tests the rest. What each rule
became:

| asks | reads |
|---|---|
| R / C / I / M growth and decay (`lotScore`) | `served` — unchanged for a 1×1 |
| a 2×2 or 3×3 **block** (`joinable`, `troubled`) | The whole block stays served if an edge is within six tiles. Individual lots need their own access after a split. |
| **industry above tier 2** | `served`. SC2000's frontage rule (`roadDist <= 1`) is DELETED — the inside of an industrial block may now stand as tall as its edge; the millbelt gains 11 tier-3 works |
| a **rail station** | `served`. It was "a road tile ORTHOGONALLY beside the platform", which is the d = 1 case of the same rule |
| the **zoo** (3×3) | All nine tiles share a single access check for staffing and operation. |
| a **meat market** (its growth and its buying), the pacification centre, fire and police cover | `served` |
| a **park** | nothing. A park is a place, not a service; the owner did not list it |
| **doors** (job search, walkers, carts, the station) | `doorsOf` — every side |

**All sides.** `dial` takes one road tile or a LIST, and `commutePath` takes
a list at each end, so a commute is the cheapest pairing of any home door
with any job door: a citizen with roads north and south leaves by whichever
side its work is on. The open-job index lists a workplace under every door
it has and scores it ONCE, at the first (therefore cheapest) one the search
settles — a second door must not draw a second random weight.

**The platform's forecourt.** `computeStationDoors` (derived with `roadDist`,
never saved) gives every station tile an edge to each of its doors at `WALK`
per tile of the gap, and carries the tiles BETWEEN them. `nodePath` lays
those into the stored path, so every consecutive pair of walked entries is
still orthogonally adjacent: the gap costs a walk, `commuteTime` prices it
per tile, traffic counts it, and the walker crosses it on foot. Move a line
from three tiles off the road to one and the same journey loses exactly four
steps. The derived graph signature contains each station, door and exact
forecourt chain — not just the endpoints. If new construction reroutes an
equally short approach to the same door, `doorsMoved` still invalidates every
stored commute before anyone can keep walking through the new building.

**A shape change is a re-plan.** Merging or splitting a block changes the
site, so it changes the doors: `blocks.replanOn` marks everyone living or
working there stale. Without it a straight run kept a legal older path while
a reload computed the new one, and §15's save/load law caught it — the same
trap `placeHousehold` was fixed for.

**Live at the op.** `ops.apply` recomputes `roadDist` (and the station doors)
the moment a road, wall or rail is drawn, not at the next tick: every loaded
city opens PAUSED, and the card used to read "no road within 3" beside a
brand-new road until the player pressed Space. Hash-neutral — it is the same
field the tick would have built.

**The ground under a forecourt MOVES, and a move is a re-plan.** `passable`
reads `tier` and `civic`, so a building that GROWS across a forecourt — or a
civic dropped on one — closes a way that stored commutes are already walking,
and neither goes through the road/wall/rail branch above.
`computeStationDoors` keeps a signature of the door graph and raises
`world.doorsMoved` when it changes. **The signature is `platform > door :
chain`, per edge — the tiles BETWEEN, not only the door.** A door set is not
the graph: the chain is what `nodePath` lays into every stored path, what
`computeTraffic` counts, what `commuteTime` prices, what `exposure` reads the
player's line on, and what a walker is drawn standing on. A civic dropped on
the tile both of a platform's doors were reached through leaves BOTH doors
standing — it is entered from either side — and moves every chain; a signature
over door lists sees nothing, and 99 animals keep walking through a police
station.

The flag is acted on in four places, all with the same `invalidatePaths` a
road edit uses: `ops.apply` after every op (and `ops.undo` after every undo),
`tick.js` right after `lotsTick`, `tick.js` again after `eventsTick` — a fire
razes buildings and a sinkhole opens WATER at step 7, three steps after the
first settle, and everything below that line plans over the door graph — and
`refreshLast`, which consumes the flag on a path where the ground cannot have
moved (a rate op, a load) so that a raised flag is never left lying for the
next tick to act on. The fourth never fires; it exists so that nothing else has
to know it doesn't.

**A SETTLE INVALIDATES; SOMEBODY ELSE RE-PLANS.** `settleDoors` does one
thing, and who repairs the damage depends on where the caller stands:

| caller | who rebuilds |
|---|---|
| after `lotsTick` | `citizensTick`'s own stale pass, two steps later |
| after `eventsTick` | `tick` itself, immediately and unconditionally — `justiceTick` prices a trespass from `c.path` and `meatTick` routes carts on it, both inside this tick |
| `ops.apply` / `ops.undo` | the op, immediately — see below |
| `refreshLast` | nobody; it consumes the flag on a path where the ground cannot have moved |

and `tick` calls `citizens.replanStale` once more at the very end, as a
backstop for anything a future step might mark stale after justice. **That last
call is currently dead** — measured over 1,440 tick boundaries of four weathered
towns, nothing is ever left flagged there — and it stays because the law is
about the boundary and the cost is one pass over a list of clean citizens.

**Nothing may end a tick stale, and nothing may READ a stale commute.** A month
that ends with commutes null takes next month's traffic, riders and mean
commute from nothing in the straight run and from everything after a reload
(`save.rebuildDerived` re-plans unconditionally); §15's hash at the boundary is
equal either way, because `c.path` is not in `canonicalCitizen`, so the two
cities part a month later.

**An op re-plans too, and that is not only a save/load matter.** `ops.apply`
invalidates every commute; the next tick counts TRAFFIC at step 1 and repairs
at step 5, so for a long time the month after any op counted the whole town's
traffic from nothing — and pollution, land value and crime are computed from
traffic. It was farmable: one §1 repaint a month bought +4.6% population, -29%
pollution and more cash than doing nothing. `apply` and `undo` call
`replanStale` before they return.
Without any of this a straight run keeps the stale commutes while a reload
re-plans, and the two part company a month later — hidden at first, because
`c.path` is not in the saved citizen and §15's hash could not see it for two
years.

**Inspecting access.** A site seven tiles from the closest road reports
the road's location and the one-tile shortfall. A platform can be closer
and still lack a walkable route. If the inspector finds no usable entrance
within eleven tiles, it reports that limit.

**Placement and service.** Fire stations, police stations, markets and
other ordinary civic sites can be placed up to six tiles from a road.
Facing a parking space or paved plaza also allows construction before
service is connected. Recompute access when a street changes. A remote
zone stays undeveloped, and a stranded station shows the no-road symbol.

Truck gates, parking spots and strips require road frontage. Edge-connected 3×3 lots can share one street entrance.
Passenger stations can be built on track before passengers can reach them.
Parks are independent of the road network.

---

### 6d. Water and power (`js/sim/utilities.js`)

Each developed R, C or I tile and each tile of a civic building, including farms, markets and yards, requests one unit of water and one of power. Parks, open-air parking, utility sites, transport surfaces, empty zones and vacant land have no demand. The utility footprint is part of the saved civic grid. Supply, assignments and effects are derived on load, during edits and each month. Old cities keep their existing sites and treasury.

- The seven designs use `KNOBS.UTILITIES` and `KNOBS.COST`. Free play offers all seven. The campaign opens wells and wind in chapter 1, pumps and coal in 2, oil and solar in 3, and nuclear in 6.
- A site works at full capacity day and night anywhere on clear land, independently of roads, staffing and other utilities. Fire, flooding or rubble anywhere on its footprint suspends its output and local effects. Its annual upkeep continues.
- Allocate each network in expanding square rings from every active footprint. Ties go by source index and then consumer index in row order. Skip served tiles and retire full sources. There is no maximum range. Spare capacity is always available to the rest of the city. The meters read total operating capacity **of** requesting tiles. The map shows actual assignments, and a building's anchor controls its electric lights.
- Beavers and pigs earn 15 home preference points for nearby water. A working pump qualifies every supplied home. Without a pump, a supplied home needs an active well within six tiles. A river, natural pond, garden pond, Deco fountain or plaza fountain within the same square radius qualifies independently of utility service. Neither decorative nor natural water increases utility supply.
- Both water gardens unlock in Chapter 3. The 2×2 Pond costs §400 plus §60 a year and admits two guests. The 3×3 Deco fountain costs §1,200 plus §180 a year and admits five. Each occupies a single civic footprint on clear land and uses normal park routes and rest times. The large-park +6 land-value field extends five steps from any tile and counts once across all three types. Nearby water reaches six tiles from any tile. The blue outline ignores walls. These features add no population capacity or utility demand.
- Operating coal, oil and nuclear plants emit 60, 35 and 10 pollution next door and reduce land value by 50, 32 and 12. Their effects fade over 10, 8 and 5 tiles respectively. Coal follows the dump's exact land loss. Wind and solar add 3 next door, fading over 3 tiles. Only the strongest local loss, strongest gain and highest plant pollution apply. Plant emissions count in the pollution field and housing checks. The land penalty already includes that pollution, so the ordinary pollution deduction uses the non-plant share.
- Budget the annual upkeep of all facilities plus emergency provision of §2 per uncovered water tile and §4 per uncovered power tile. Charge these through ordinary monthly upkeep using the service at the opening of the month. Refresh the forecast after construction, growth or a change in outages. Emergency provision keeps essential services operating.

### 6e. Residential and public parking (`js/sim/parking.js`, `js/motor-trips.js`, `js/parking-motion.js`)

- In **Parks & parking**, a 1×1 **Resident spot** costs §20 with no upkeep. A 3×3 **Resident lot** holds eight cars for §150 plus §24 per year. Both open in Chapter 3. Save the civic footprint and derive the front gate, reservations and traffic on load. A spot needs its own paved street. A 3×3 lot needs a clear paved road along any part of an edge or a shared edge with another open 3×3 lot. Open one driveway per continuous paved stretch per side, centred where possible. Diagonals alone, bridges, walls and level crossings do not count.
- Resident and public lots share private aisles across any common edge, including a single tile in staggered rows. Diagonals, spots and strips do not link. The whole block shares all clear entrances. Prefer a connected street to an isolated stub when orienting the lot. Measure each home’s walk from its closest reachable entrance. Cars can leave through a different gate for the drive. Visitors compare the drive and walk between entrances to a block. All gates use the same bay reservations. No public road or through route is created. Fire, rubble, flooding or demolition can break a chain. Reroute to another gate where possible and reopen disconnected lots automatically when access returns. Standalone lots have eight bays. Each open linked lot has ten bays in two rows of five, with unchanged upkeep and meter rules. The private lanes run clockwise around each lot. Adjoining edges create two-way drives with a dashed yellow divider only along the shared stretch. Return to eight bays when a lot stands alone.
- **Resident strip** (`residentStrip`, civic 41) opens in Chapter 3. It uses the public strip’s orientation, five bays, three kerb entrances, §75 price and §12 annual upkeep. Only residents use these bays. No metering applies.
- Open resident spots, strips and lots start with one, five and eight cars respectively, rising to ten cars for a connected 3×3 lot. Match one car per occupied address within 20 connected road steps of its door, starting at the street entrance. Sort all candidate pairs by shortest walk first, then prefer affluent homes at equal distance. Break remaining ties by density (low for spots, high for strips and lots), then home index, number of private aisles and parking index. Unassigned cars wait at the site. Only the 3×3 lot yields unassigned bays to visitors. Rebuild matches on load, edits and monthly updates, independent of the traffic animation.
- Compare journeys to work and shops by the walking steps at both ends. Walking wins a tie with driving. A worker keeps their job destination. For shopping, compare reachable shop doors, including shops without a car park.
- A private car needs a resident, a reserved bay at home, a connected street route and a free visitor bay. Both walks have a 20-step limit each. Count the walk to the car and the walk from the visitor bay to the destination. Driving takes time on screen and adds zero walking steps. An absent resident keeps the bay. Freight, emergency services, sanitation and logistics operate independently.
- Drivers take turns in the shared aisle, pull into numbered bays, pause, reverse and return home. The simulation derives trips independently of frame rate.
- **Public lot** (`publicParking`) opens in Chapter 3. It has the same cost, 3×3 footprint, driveway and capacity as a resident lot. Every space serves existing visitors. Neither public facility creates cars or accepts resident reservations.
- **Public strip** (`parkingStrip`) opens in Chapter 3. The §75 strip costs §12 per year and automatically aligns its 1×3 footprint with three consecutive paved road tiles. Store the width on the anchor so removing the road cannot change the footprint. If neither long edge has a working frontage, the strip closes. Open-air parking has no utility demand.
- Each public strip has five visitor bays and no residential reservations. They serve existing private trips within the same 20-step limit. The two outer pairs turn from the end road tiles and the middle bay uses the centre road tile. Claim a specific bay when planning and release it as the driver backs out. Moving cars finish their planned journeys.
- **Parking meters** in Governance start off. When enabled, each arrival at a public strip or public lot pays §2. Use the crossing simulation’s monthly trips and count the visit leg once, excluding interrupted journeys. Reservations, resident spots and resident lots stay free. Occupancy animations and camera movement have no effect on receipts.

### 6f. Ground

In **Build → Land & zoning**, click a tile or drag a rectangle with **Grass (F7)**,
**Dirt (F8)** or **Concrete (F9)**. All three are free and have no upkeep.
The preview counts only changes, skips water and buildings, and shows
how many trees the brush preserves. Concrete leaves a circular opening of
soil beneath each existing tree. Clearing the tree removes the opening.
Repaint concrete with grass or dirt before planting a new tree.

The finish stays under roads, zones and buildings. Bulldozing exposes it
again. Use Grass to restore the original meadow. A dirt finish does not
create a walking path, and concrete provides no road access. Old cities
start with the default finish. Permanent conversion to water clears the
finish, while temporary flooding preserves it.

**Pedestrian plazas.** Footpaths on concrete and on the slab below elevated
rail use limestone paving. Connected sidewalks share a border that opens
onto streets, dirt paths and passenger stations. The same footpath costs
§5 on either surface, with no upkeep. Repainting under a path is free and
preserves its access rules. Grass or dirt restores a dirt path.

Placing a plaza clears trees. Painting concrete alone preserves existing trees.
An orthogonally connected plaza touching a station extends its entrance
to every edge of that plaza. A passenger pays only for the walk up to
the plaza and beyond the exit plaza. They still walk to and from the actual
platform. A trip without a train counts all of those walking steps.

The **Plaza** tool (Page Down) lays concrete and a pedestrian path in one
operation, billed at §5 per new path. Existing dirt paths upgrade free.
The rectangular brush skips trees, tents, zones, obstructions and existing
sidewalks. The two layers share one preview, undo and replay entry.

Alternatively, select **Roads & transport → Walking path** and start a drag with Ctrl
(Cmd on Mac) to fill a rectangle of open concrete, skipping existing
paths, zones, trees and obstructions. A direct
footpath stroke through a tree still charges for clearing. The operation
uses the same cost, route, undo and save rules as a regular path.
Pedestrians and porters can use the whole plaza. Vehicles require a road.

**Plaza decorations.** Bench (F3, §12), Flower bed (F4, §8) and Fountain
(F6, §40) are single-click tools in **Parks & parking**. Each occupies one
concrete footpath outside elevated structures. The path stays open. There
is no upkeep. Bulldozing removes the decoration first for §2. Clear it
before repainting the ground, upgrading to road or building overhead.
Saves without the optional decoration layer start with empty paths.

Each decoration adds the same +3 land value as a tree to each adjacent
square, including diagonals. The land calculation also records decoration
counts on those squares and on the decorated tile. Walking there refreshes
the existing tree memory, shown as Scenic walk. Multiple sightings cannot
raise the mood bonus above +3. A train ride does not refresh it.

When a commuter approaches a working station on foot, a bench on or
within three connected paved steps of the approach can trigger a wait
for the next train serving that trip. The wait reserves time to walk
to the platform. A visible passenger uses a free bench if there is time
to walk both ways and sit for at least 1.5 seconds. Others wait standing.
Each bench seats one reader. The simulation keeps the wait in the existing
saved commute offset. Drawing a seat or turning a page cannot delay the train.

On a walk of at least five steps to work or a shop, a resident may take
one voluntary break each way. Longer trips, shopping and slower walking
increase the chance of stopping. A bench must be on the route or one
step beside it. On a straight road, walkers only use their own side.
If the seat is busy they keep going. A short rest lasts about three to
five seconds, reading the paper about five to seven, plus the walk to
and from the seat. Unfinished stops are saved. Train trips keep their
own departure schedule and never add these extra breaks.

## 7. Citizens (`js/sim/citizens.js`, `js/sim/species.js`)

### 7.1 The individual
```
{ id, name, species, born (tick), deathAge (months, rolled at creation),
  home: lot|−1, job: lot|−1, household: id, friends: [<= 4 ids], mood: 0..100,
  jobless: months, path: Uint16Array|null }
```
Names: seeded per-species syllable generator on the `names` stream, plus a
pun surname per household (rabbit Burrowes, mouse Whiskerton, fox Slyfield,
beaver Gnawley, owl Hootsworth, bear Ursin, tortoise Shelby, raccoon
Binsworth). The card says "the Burrowes family, 4 rabbits".

### 7.2 Households — the owner of arrivals, births and departures
```
{ id, members: [ids], home: lot|−1, species (of arrival), surname, arrived, notice,
  companions?, homed?, burnedAt? }
```
- **`homed`** (2026-09-07) — the tick the household took its CURRENT home, stamped
  by `placeHousehold` on every real move (an arrival, a cub's first home, a
  rehome, a camper rehoused); a put-back on the same lot keeps it; a wedding's
  host keeps its own. Saved only when it differs from `arrived`; an old save
  loads it as `arrived`. Not `since`, which is the building-age tile array.
  **`burnedAt`** — the tick the home was on fire or in rubble at the no-ghosts
  pass, carried through the rehome or the tent; saved only when set. Both are
  read by the push (§7.4).
- Households ARRIVE single-species, 2–4 citizens (2 adults + 0–2 children).
- They leave together (emigration is per household, rolled once).
- Births need 2 fertile adults in the household; p = litter/96 per month. A
  FULL home breeds at ×0.25 (`BIRTH_FULL_MULT`) and goes OVER capacity — the
  Caesar crowding push toward a tier-up (a fill above 1 satisfies FILL_TO_GROW;
  `vacantR` counts only true headroom, Σ max(0, cap − occupants)). Promised here
  from the start, unwired until the owner's word on 2026-09-07 ("wire it"). A
  COMPANION household (below) keeps no litter. Cub species = a random parent's
  species; the cub takes the household's surname.
- At 16 a child SPLITS into a new one-member household and looks for a home
  within 12 road tiles; if none, stays (counted as an adult in W).
- **Weddings (2026-09-07; `citizens.weddings`, `joinHousehold`).** A SINGLE — the
  only present adult of a housed household with nobody in a pen — courts at
  `WED_P` 1/12 a month within `REHOME_RADIUS` 12 road tiles. One courtship in
  `WED_CROSS_P` 10 looks across the predator line (the owner: "about as rare as
  gay villagers"); otherwise its own species, or anyone but predator and prey
  when none is in reach. Among those the twelve temperaments weigh the choice
  (§7.11). Whichever lot has room HOSTS the other household — every present
  member moves, a widow's cubs included; the host keeps its surname and species
  label; the guest household is gone; a stale commute is re-planned by the tick.
  No room, no wedding. One couple in `WED_COMPANIONS_P` 10 are COMPANIONS and
  keep no litter (the owner's "10% gay", in a sim with no sex: a flag on the
  household, saved only when true). The two befriend; both get a WED chapter
  ("Married X in 2031"); story.js writes the WEDDING line. It was meant to
  flash (the proposal: the wedding procession is the ticker moment), but the
  news roster never gave WEDDING a row, so it has never popped up; since
  2026-09-27 it is a section of the news of its own (§11b), and whether it
  should pop up is the owner's call.
  Nothing parts a household but death, and the survivor is single again.
  Measured before it landed (docs/PROPOSAL-GENERATIONS-AND-SKILLS-2026-09-07.md
  §8): births rise by half, the fourth generation is alive at sixty years, the
  town is 53–65% town-born, and population itself moves within a few percent —
  size is jobs and homes; the rule decides who fills them.
- **Removal rule (the dangling-id law):** when a citizen dies or emigrates, it
  is removed from every friend's `friends` list, from its household's
  `members`, from its lot's occupant count and its job's staff count, in the
  same function (`removeCitizen`). An empty household is deleted. `check.mjs`
  asserts: no friend id refers to a missing citizen; every household member
  lists that household; occupant/staff counts equal recounts.
  **The street's books are in the law too (2026-12-31).** `removeCitizen`
  also takes the animal out of the ambulance's care (`world.patients`), drops
  an OUTBOUND ambulance call for it (nobody left to reach; a call at the scene
  or driving home stays until the crew is back, and puts nobody into care),
  and clears its crossing wait and bench rest; a bystander's records stand.
  When loading older saves, validate the dispatch records first. Cancel any
  outbound call whose patient has left the city. Keep the dispatch totals
  and the crews already at the scene or on their way back.
  The census does not test `dead`, it counts the list, so the list is
  compacted before anything counts it, whatever removed an animal. The tick
  compacts before its census: a penned animal sent to market at step 0 is no
  longer counted, or held in `byId`, for that month. An op that removes a
  family outright (a bulldozer that finds it nowhere to go) compacts at once,
  as the police actions do, so the panel's census between months counts the
  living too (`tools/check-removal.mjs`).

### 7.3 Aging, work, death
- `age++` on the birth month. Child < 16; worker 16..retire; elder ≥ retire
  (keeps the home, leaves W, walks at ×0.7 with a lighter fur step).
- `deathAge = lifespan·(0.8 + 0.4·u)` rolled at creation (deterministic). Monthly natural aging multiplies this roll by current healthcare: 1.02 for doctor-covered homes, 1.03 for hospital coverage (no stacking), 1.00 outside coverage with any operating facility, or 0.97 for everyone when none operate. Legacy care credits no longer affect aging.
- Job search: ≤ 64 searchers per tick in id order; BFS from the home's road
  tile over roads to any lot with open jobs, ≤ 80 tiles, preferring the
  species' zone by weight (never a gate). No path → `jobless++`, zot NO_JOB.

### 7.4 Arrivals and departures
```
vacantR = Σ R capacity − P
ARRIVE (V_R > 0): households this tick = floor(0.10·V_R·vacantR/3 + rng()) ;
        species by weight_s = base_s · fit_s(city)   (see 7.6); placed in the vacant R lot
        maximising LV − Pol·(1 − tolerance_s/100) + homePref_s ; walk in from the edge road
CAMPERS (V_R > 0 and vacantR == 0): up to 8 named campers with tents beside the
        edge road; they leave after 3 months. Unmet demand with a face.
SCOUT   (a species' arrival weight ≥ 2× base and it has no residents): ONE
        scout of that species walks the roads for a month. Hint before earned.
DOWNTURN (V_R <= 0): per housed household per month — a TENT, never the road
        p = (anyUnemployed ? 0.06 : 0.015) · (−V_R) · (1 − 0.2·meanFriends) · (1.5 − meanMood/100)
PUSH   (2026-09-07; `citizens.leaveChance`): nine grievances read at home each month,
        each yes or no, weighted — no work (an adult worker with no job) 2 · a burned home
        (`burnedAt` within LEAVE_BURNED_MONTHS 12) 2 · no friends (no adult has one) 1 ·
        low spirits (mean mood < LEAVE_MOOD_LOW 40) 1 · crime (> CRIME_HIGH at home) 1 ·
        smoke (pollution > the label species' tolerance) 1 · dread (a herbivore label at
        REHOME_DREAD) 1 · crowding (over capacity) 1 · taxes (R rate > neutral +
        LEAVE_TAX_OVER 1) 1. A camping household reads the five that need no lot.
        score ≥ LEAVE_THRESH 3 → p = LEAVE_P 0.05 · (score − 3 + 1) · roots a month
        roots = 1 / (1 + years at this home (`homed`) / LEAVE_ROOTS_YEARS 3)
                × (a town-born adult under the roof ? LEAVE_NATIVE_DAMP 0.5 : 1)
        NOTHING UNDER THE THRESHOLD DRAWS: not a fire, not a lost job, not an empty
        friends list — LEAVE_P 0 is the tree before the push, draw for draw. The line
        names the reasons ("MOVED AWAY — the Burrowes (4 rabbits) left (12,8): no work,
        no friends and the smoke."); the archive keeps "left town"; the walker layer
        gets the departure. FRICTION — 0.4% of friendless households a month wandering
        off regardless — is retired into this as one grievance (2026-09-07). Measured
        before it landed: docs/PROPOSAL-GENERATIONS-AND-SKILLS-2026-09-07.md §10.
HOMELESS (the no-ghosts pass): a home that is rubble, a road or gone → rehome within
        12 road tiles, else a TENT (as the evicted and the displaced; 2026-09-07 — a
        fire alone moves nobody out of town), else leave ("homeless" in the archive)
```

### 7.5 Friendships and mood
- Each tick 200 sampled citizens (id order, rotating window) roll
  `p = 0.05·affinity·compat` to befriend a co-worker, a neighbour (home within
  Chebyshev 1) or a fellow park-goer (both within 4 of the same park); `compat`
  is the temperaments' multiplier (§7.11: kindred 1.5, alike 1.25, crossed 0.5).
  Affinity 1.0 same or allied, 0.7 neutral, 0.4 wary (fox–rabbit, fox–mouse,
  owl–mouse); **raccoon 1.2 with everyone — the glue species.** Friends cap
  at 4; oldest link is dropped.
- **Funeral rule:** a citizen with ≥ 3 friends dies → each pair of its friends
  befriends with p = 0.5 ("they met at the wake"); cross-species pairs count
  toward H. Elders are a harmony engine.
- **Friendship on the map:** when a link forms between two citizens, the
  walker layer spawns a MEETING that month: both walk to the road tile between
  their homes and stand together for ~4 s with a small glyph. Cheap, visible,
  cosmetic (walker stream).
- Mood = 50 + 15·[has job] − 20·[unemployed adult] − 0.5·max(0, Pol_home −
  tolerance) + 5·friends + 10·[commute ≤ pref] + parkMood(parkMonths)
  + treeMood(treeMonths), clamped.
  PARK adds ceil(10 × remaining / 12) after a completed rest. NO_PARK
  identifies a missing walk to either size of park when the resident
  has no recent visit. Land value and housing class keep their own rules.
  Approval = mean mood.
- **Park visits.** A small park holds one guest. A 3×3 Large Park or
  legacy 2×2 garden holds five across the entire footprint. The visitor
  spends one month walking inside, two full months resting and one month
  leaving. The rest earns 12 months of memory, starting when it ends.
  The walk home starts as the place becomes available. The next outing
  can start once the resident returns and the memory expires. Losing
  access or moving before finishing the rest gives no reward.
- **Seen a tree.** Each citizen remembers up to six months of tree sightings.
  A walked tile with at least one tree among its eight neighbors refills
  the bar. Each month without a sighting removes one segment, down to zero.
  TREE_SIGHT adds ceil(3 × remaining / 6) to mood. Multiple trees refresh
  the same bar. Water contributes to land value separately. Owls, wolves and skunks
  retain their separate preference for homes within three tiles of trees.
  Saves omit an empty bar and older saves begin with zero segments.

### 7.6 The roster (weights, never gates; two soft home preferences that fall back in the same arrival pass)
| species | life (y) | litter | fertile | retire | job pref C:I | Pol tol | home pref | commute | arrival weight reads… | signature event |
|---|---|---|---|---|---|---|---|---|---|---|
| Rabbit | 40 | 3 | 16–30 | 35 | 0.5:0.5 | 40 | any | 48 | parks, trees | Rabbit warren |
| Mouse | 30 | 4 | 16–24 | 26 | 0.4:0.6 | 60 | High lots | 32 | tier-3 R vacancies | Mouse boom |
| Fox | 60 | 2 | 18–40 | 50 | 0.8:0.2 | 30 | LV ≥ 50 (strict search, then lenient, same pass) | 64 | high-LV vacancies | Fox market fair |
| Beaver | 55 | 2 | 18–40 | 48 | 0.2:0.8 | 70 | nearby water (§6d) | 56 | I jobs, water | Beaver dam |
| Owl | 70 | 1 | 20–45 | 60 | 0.6:0.4 | 40 | trees within 3 | 60 | trees, zoo | Owl academy (L1) |
| Bear | 80 | 1 | 20–45 | 65 | 0.4:0.6 | 50 | Low lots (strict search, then lenient, same pass) | 80 | low-density R, trees | Bear winter |
| Tortoise | 150 | 1 | 25–80 | 120 | 0.5:0.5 | 50 | any | 16 | base | Centenary |
| Raccoon | 35 | 3 | 16–28 | 30 | 0.6:0.4 | 80 | any | 40 | mean pollution | the smog readout with a face |
| Pig | 30 | 5 | 14–24 | 26 | 0.2:0.8 | 90 | nearby water (§6d) | 32 | I jobs, dirt | Truffle season (+§2,000) |
| Cow | 45 | 1 | 18–35 | 40 | 0.4:0.6 | 60 | Low lots + a park (pasture) | 40 | parks, Low vacancies | Dairy fair |
| Wolf | 50 | 3 | 18–40 | 45 | 0.5:0.5 | 50 | trees within 3; arrives as a PACK of 4–6 | 80 | woods, a prey-rich town | Wolf moon |
| Cat | 35 | 3 | 14–28 | 30 | 0.8:0.2 | 40 | flats (tier ≥ 2) | 48 | high-LV vacancies, shops, mice | the mouse's other problem |
| Hawk | 40 | 2 | 16–35 | 35 | 0.6:0.4 | 30 | High lots (towers) | 128 | tier-3 vacancies | sees the whole city |
| Skunk | 30 | 4 | 14–26 | 27 | 0.4:0.6 | 95 | trees within 3 | 40 | woods, dirt | nobody's prey; stinks (mess 1.0); only pigs and raccoons will sit next to one (affinity 0.5 for everyone else); the Skunk incident |

**Predators and prey (the owner: "there is also a notable absence of predator species.").**
`PREY_OF`: rabbit ← fox, wolf, hawk; mouse ← fox, owl, cat, hawk; pig ← wolf;
cow ← wolf. Three rules, all weights and mood terms, never gates:
- a predator–prey pair is *wary* (affinity 0.4) — such friendships form slowly;
- **prey flight**: a prey citizen loses 10 mood per predator species living
  next door (Chebyshev 1) — unless someone in its household is FRIENDS with
  that species. The bridge is a friendship, never a wall;
- a predator–prey friendship counts **twice** in H, the Zoo City index. The
  wolf befriending the rabbit is the town's proudest statistic.
**Pig mess (the owner's rule):** every pig adds 1.5 to its home lot's emission
over 1 tile — a full tenement of pigs smells like a small factory — and
raccoons' home preference is *dirt* (+12 for a lot with Pol ≥ 15), so the
raccoons settle beside the pigs. They are allied (affinity 1.0) and both
tolerate the smell (90 / 80); everyone else moves away from the block.
Livestock and predators arrive by weight like everyone else (pigs follow
industry and dirt, cows follow pasture, wolves follow woods and a prey-rich
town, cats follow shops and mice, hawks follow towers); wolves arrive as
packs of 4–6 and take a whole townhouse.

`fit_s(city)` reads what the player built: I jobs → beavers; tier-3 R
vacancies → mice; LV ≥ 50 vacancies → foxes; mean Pol → raccoons; trees +
zoo → owls; parks → rabbits; Low R + trees → bears. The species histogram is
a readout of the player's own choices.

### 7.7 Cost
2,000 citizens: O(P) birthdays/mood; ≤ 64 BFS job searches per tick; 200
friendship samples. Target ≤ 3 ms per tick in Node.

---

### 7.8 Use-zoning — the player's line (`use[i]`; `species.admits`; docs/PROPOSAL-ZONING-RAIL-WALLS.md §2)

The owner: *"zoning allows areas to be designated as being for predators,
prey, or mixed use. mixed use is the default, but players who want a more
granular control of their city have the option to control it"* and, later,
*"ideally this should be a list of check boxes, so you can have things zoned
for multiple things at once."* Tool `U` opens sixteen checkboxes: predator,
prey, rabbit, mouse, fox, beaver, owl, bear, tortoise, raccoon, pig, cow,
wolf, cat, hawk and skunk. No checks means mixed. Otherwise `admits(use,
species)` is an **OR**: a citizen matching any checked group or exact species
is admitted. Predator means the hunters (diet carn: fox, owl, wolf, cat,
hawk); prey means everyone else — omnivores are nobody's hunter and live on
the prey side. A rectangle brush paints the selected 16-bit mask on lots and
roads (§1 a changed tile; one undo step). **A gate, on purpose** — it is the player's line,
not the species' preference (§7.6's "weights never gates" is about what
species want): `vacantLots` and `searchJob` skip what does not admit, so
every arrival, move-out, rehome and hire goes through it. A lot repainted
against ANY of its occupants — a wedding (§7.2) can put two species under one
roof, and `householdSpecies` lists them, so `bestHome` admits a lot only when
it admits every one — gives the household `ZONED_OUT_MONTHS` 3 of notice
(`hh.notice`, saved), then rehomes within 12 road tiles under the gate or
leaves town ("ZONED OUT — …", `last.zonedOut`); its workers are released at
the next tick's stale pass and search again. Nobody moves in the month of
the click. **Commutes prefer the legal way:** the search is Dial's buckets
(`fields.dial`, integer costs: a step `WALK` 9, a step onto a forbidden road
`TRESPASS_STEP` × `WALK` = 54), so a citizen detours up to six times longer
before it trespasses and trespasses when that is the only way to work. With
no line every step costs the same and the settle order is the BFS's, so the
paths — and the traffic — are the ones the BFS made; the suite holds every
commuter's path tile-equal to `roadPath`. `save.rebuildDerived` uses the
same search, so a loaded city takes the roads the live one took. The `O`
overlay's `use` mode retains predator rust and prey teal, gives every species
a stable tint, and averages checked tints for a combined mask; the card names
the exact checks and every admitted species.

### 7.9 Rail (`rail[i]`; `fields.dial` two layers; docs/PROPOSAL-ZONING-RAIL-WALLS.md §3)

The owner: *"rail … shortens commute times, lightens traffic, and allows
neutral travel (as long as predators don't exit the train in a prey only
zone)."* Tool `7` lays rail like a road (an L-drag, §20 a tile, §3 a year;
grass or trees, across a wall — a tunnel; square-on across a road — a
**level crossing**, below; water creates a **rail bridge**, §60/tile and §16/year).
Bridges carry the existing commute/freight rail layer, with no pedestrian boarding
on the span. Any rail mask is supported, as with road bridges; isolated spans
can be extended to shore later. Road bridges and rail bridges cannot share tiles.
Raised deck artwork is rendered at both resolutions and riders sit at deck height.
Demolition, undo and saves preserve the water beneath the track. Beaver ponds
exclude rail, stations and walls. `8` places a **ground station** on three
straight, dry ground rail tiles (§300, §100 a year for the stop). Try the
clicked tile as the centre first, then as an end. Only the middle rail
is a stop. Its `groundStation` entry stores 1 for east–west or 2 for
north–south. Both ends remain through rails. A side track cannot turn
into the platform. Bulldozing any part clears the station for §6 and
leaves the three rails. Old saves and replays retain one-tile stops.

The nearest walkable roads and paths within `ROAD_REACH` 6 of the
platform are its doors (§6c). A passenger pays for every step across
the forecourt, including the step from either end to the boarding point.
**The commute graph** uses walk
nodes on roads, paths and stops (a step costs `WALK` 9, ×6 onto a forbidden
road). Ground and elevated rail each have their own ride nodes. A step on
either costs zero walking steps. Only ramps link rail layers.
At a station, boarding and alighting on its own level are free.
`dial` settles nodes in cost order; with no rail and no line it is the BFS
node for node. **The stored path** carries the ride bit (`fields.RIDE`, bit
15 of the `Uint16`) on the tiles the citizen rode onto; a station collapses
to one WALKED entry whether the animal boards or alights there, so
"predators don't exit the train in a prey only zone" is the same rule as any
forbidden tile.

**The level crossing.** One straight ground railway may cross one to three
adjacent road strips at right angles. Each strip must continue beyond both
sides of the railway. All strips must carry the same straight rail mask.
The rule permits widening an existing crossing one strip at a time. A side
street ending on the line, a bend, a switch or a fourth strip fails this
test. Stations at grade, walls, bridges and water cannot carry a crossing.

Evaluate masks after the entire drag. Repeat until refusals stabilise so
a discarded arm cannot invalidate an otherwise legal crossing. Check both
new crossings and neighbours. A bulldozer may leave a stub. Adjacent edits
can restore its straight runs. Bulldozing the crossing removes the ground
track and keeps the road.

**Routing.** `dial` walks any road tile and rides any rail tile and the layers
meet only at a station, so an animal crosses on foot at `WALK` and a rider
passes straight through at `RAIL_COST`, and nobody boards or alights there (a
crossing is `rail` 1, never 2). It is the first tile in the game that is a
walk node AND a ride node, so a stored path may name it TWICE — ridden
between the stations, walked back to a door; `computeTraffic` counts the
walked entry and not the ridden one, as it does everywhere. **It is a road
and a line, and pays for both:** `roadDist` seeds from it and `hasAccess` is
true on it (a lot's door may sit on a crossing — said here rather than
forbidden); the ledger charges `UPKEEP_ROAD` **and** `UPKEEP_RAIL`; the air
takes `EMIT_ROAD` with its traffic term **and** `EMIT_RAIL` — a ruling, not
an accident: both things are on the tile, so both are maintained and both
smoke. The bulldozer takes the LINE first (the cheaper, later layer) and
leaves the road; a second press takes the road; one undo step each. The
commute measure counts walking steps. Riding contributes zero. Train
speed and the visible walks to the platform are independent of this cost.
Only the walking parts contribute to foot traffic and exposure.

### 7.10 Lives and remembrance

Every citizen carries `life`, at most twelve compact triples
`[tick, kindId, arg]`. The first two chapters are pinned; the remaining ten
are the newest chapters. Creation, homes, work, friends, family, retirement,
justice, centenaries, and zoning all write through `life.remember`, which also
publishes the current month's `world.lifeEvents`. `lifeLines` is the sole
sentence writer: years begin at 2000, lots are coordinates with the family
living there now, and citizen ids resolve through the living roster before
the graveyard.

Every citizen who leaves the roster is reduced once to a permanent, versioned
shorthand row in `world.legacy`:
`version|id|first|surname|species|born|end|cause|origin|lastHome|household|flags`.
Numbers use base 36, common causes and species have frozen compact codes, and
names/unknown causes are URI-escaped. `legacyOf` is the one decoder/resolver;
it also migrates old object-shaped `world.names` graveyards at load without
duplicates. `compact()` never expires or rewrites civic memory. A seed-7
30-year town keeps 1,653 former citizens in 70,103 shorthand bytes (42.41
bytes each; 75,063 bytes including JSON syntax), while its live citizens use
375,871 bytes and the whole save 760,099 bytes. A 10,000-record stress archive
is 482 KB of JSON and builds in about 30 ms on the check host.

`world.deaths` remains a bounded `[tick,id]` ring for the trailing year, and
`memorial(world)` joins it to the permanent archive. Saves omit default-valued
citizen fields and restore them from the same defaults used at creation; the
canonical state hash retains the expanded citizen shape and non-empty archive.

### 7.11 Temperament — the twelve types (`js/sim/temper.js`; 2026-09-07)
The owner: *"lets add 12 personality types"* — rolled at birth, never inherited,
acting on who marries whom and who befriends whom. A temperament is READ, never
stored: `temperOf(c) = floor(12 · hash01(c.id, c.born, salt))`, so every animal
of every save has one and no field, migration or RNG draw is spent. The card
prints it after the age: *"rabbit, 23 · a Grumbler — nothing is as it was;
kindred with Stoics and Misers, crossed with Joiners"*.

| # | temperament | the line | kindred with | crossed with |
|---|---|---|---|---|
| 0 | Busybody | knows what everyone had for breakfast | Gossip, Joiner | Hermit |
| 1 | Hermit | keeps the curtains drawn | Stoic, Tinkerer | Busybody |
| 2 | Joiner | on every committee | Busybody, Climber | Grumbler |
| 3 | Grumbler | nothing is as it was | Stoic, Miser | Joiner |
| 4 | Climber | eyes on the estate | Joiner, Show-off | Idler |
| 5 | Idler | never once hurried | Dreamer, Miser | Climber |
| 6 | Tinkerer | fixes what is not broken | Hermit, Dreamer | Show-off |
| 7 | Gossip | the ticker's best source | Busybody, Show-off | Stoic |
| 8 | Stoic | takes the weather as it comes | Hermit, Grumbler | Gossip |
| 9 | Dreamer | plans a landmark | Idler, Tinkerer | Miser |
| 10 | Miser | counts the tax twice | Grumbler, Idler | Dreamer |
| 11 | Show-off | the mansion's future owner | Climber, Gossip | Tinkerer |

`compat(a, b)`: alike ×1.25 (`TEMPER_ALIKE`), kindred ×1.5 (`TEMPER_KINDRED`),
crossed ×0.5 (`TEMPER_CROSSED`), plain ×1 — symmetric by construction; each
temperament is kindred with exactly two and crossed with exactly one, and the
two lists never overlap. It multiplies the WEDDING's choice of partner (§7.2)
and the FRIENDSHIP roll (§7.5). Nothing else reads it.

## 8. Budget (`js/sim/budget.js`), integer §, monthly slice of yearly figures

```
income/yr  = rate_R · Σ_citizens (0.5 + LV_home/100) · 1.0  +  rate_C · Fc · 1.5  +  rate_I · Fi · 2.0
upkeep/yr  = 12·P + 5·roads + 12·bridges + 4·Σ lot tiers + 300·parks + 1500·zoos + 400·stations   (rules.js is the measurement; this line follows it)
monthly: post('tax', round(income/12)); post('upkeep', −round(upkeep/12))
```
The city posts actual parking fees under `parkingMeters` at month’s end.
While meters are on, the net annual estimate includes paid visits during
the last 12 months at existing public strips and public lots. Saves retain
those monthly visits by site. The lifetime ledger survives repeal and demolition.

Costs: zone R §5 / C §8 / I §8 per tile; road §10; bridge §40; bulldoze §2
(tree §4); plant tree §4; park §150; zoo §2,500. Cash < 0: no building.
Cash < −10,000: **Receivership** — rates forced to n+2, building frozen until
cash ≥ 0, grey banner. A failure state with a wait-it-out exit, never a game
over. The Rules tab prints net/yr so greed is visible: 13% nets more cash
while the city shrinks — the Tax Revolt carries a cash cost so the treasury
argues back.

**The cheat.** OPTIONS on the title screen (§11) unlocks a GIVE ME CASH
button, beside the treasury and on the panel. Each press is an op,
`{ kind: "cheat", amount }`: `budget.post` books it under the ledger key
`cheat` (still the only cash path), the input log records it, the suite
replays it to the same hash, it never touches the undo stack, and the
amount is clamped to `CHEAT_MAX`. A press that brings cash back to ≥ 0
lifts a receivership at once, through the same `exitReceivership()` the
budget tick uses. The switch is a browser preference (`zoo.pref`, §15),
never a field of the city: the sim never reads it; a city carries only the
ops, and the Budget tab's ledger says how much of the treasury came that way.

---

## 9. Events (`js/sim/events.js`)

One roll per tick with p = 1/30 from the armed roster (weights); disasters
never chain within 12 ticks; a "No disasters" toggle masks only disaster
kinds. Timed effects are `{id, until, params}` structs saved with the city.

| # | event | kind | gate / weight | effect | dig-out |
|---|---|---|---|---|---|
| 1 | Fire | disaster | w3 × season × **exposure** (§9b) | Two months to burnout. Spread to adjacent buildings has probability 0.3, reduced to 0.1 in preventive cover. Engine arrival stops spread and saves the structure with probability 1 in the first month or 0.7 in the last. | Keep the roads to the station open. Rubble clears after six months. |
| 2 | Flood | disaster | w2, needs water | tiles within Manhattan 3 of water flood 4 ticks; lots there −1 tier; parks immune | the floodplain has the best LV: that is the tension |
| 3 | Tornado | disaster | w1 | 12-tile straight path; lots → rubble (which clears itself in RUBBLE_MONTHS), trees felled, roads survive | wait, or bulldoze §2 each |
| 4 | Beaver dam | mixed | beavers ≥ 12% and water; w2 | a 2×2 pond appears beside the river; adjacent lots −1 tier once; permanent nature (+LV) | rezone around it or bulldoze §40 (beavers' mood −20 for a year) |
| 5 | Smog bank | disaster | mean Pol > 35; w2 | Pol +25 for 6 ticks; raccoon arrivals ×2 | trees, parks, thin the I belt |
| 6 | Mouse boom | boon/bust | mice ≥ 35%; w2 | births ×3 for 12 ticks | zone R ahead |
| 7 | Tax revolt | disaster | any rate ≥ n+4 for 12 ticks; w4 when armed | 8% of households leave in one tick as a visible column to the edge road; −§ (2% of cash); approval −20 | cut rates |
| 8 | Bear winter | seasonal | every December if bears ≥ 10% | bears leave W for 3 ticks; upkeep −20% those months; bear walkers vanish, return in March | zone a little extra R |
| 9 | Boom | boon | w3 | ext ×1.3 for 12–24 ticks | zone I and R ahead |
| 10 | Recession | disaster | w2 | ext ×0.6 for 18–30 ticks | cut rates 2–3 points for the duration |
| 11 | Fox market fair | boon | foxes ≥ 10% and any C tier ≥ 2; w2 | V_C +0.4 for 6 ticks; +§1,500 once | zone C near R |
| 12 | Rabbit warren | boon | rabbits ≥ 25% and parks ≥ 2; w2 | births ×2 for 12 ticks | zone R ahead |
| 13 | Founders' festival | boon | ≥ 5 species each ≥ 5% AND H ≥ 0.5 AND friendships ≥ P/4; once per 10 years; w6 armed | Cap +200 PERMANENTLY; mood +15 for 12 ticks; plaza glyph on the central park | the only permanent cap relief money cannot buy |
| 14 | County grant | boon | cash < 2,000 and approval ≥ 50, none in 10 years; w3 | +§5,000 | rewards a liked but poor mayor |
| 15 | Tortoise centenary | boon | a tortoise reaches 100 | LV +8 within 3 of its home, permanent; hat on the walker; plaque in the card | none — the city's memory |
| 16 | Scrubbers offer | CHOICE | I lots ≥ 15; w2 | card pauses the sim: pay §1,500 → all I emissions ×0.7 permanently, or decline | the one event that asks a question |
| 17 | Receivership | state | cash < −10,000 | see §8 | wait it out |
| 18 | Truffle season | boon | pigs ≥ 15% and trees ≥ 8% of the map; once per 5 years; w2 | +§2,000 | keep some woods |
| 19 | Dairy fair | boon | cows ≥ 15% and parks ≥ 2; w2 | V_C +0.3 for 6 ticks; +§1,000 | zone C near the pasture |
| 20 | Wolf moon | mixed | wolves ≥ 10%; w2 | 3 ticks: prey flight doubles for wolf-prey, friendships form ×2 | the month the town mixes |
| 21 | Heist | disaster | a shop with crime > 70 and a fox/raccoon/cat in town; w3 | −§100·tier, the shop loses a storey; the thief is named | a police station within 12 |
| 22 | Skunk incident | mixed | skunks ≥ 5% and any predator; w2 | every predator species −15 mood for 3 ticks; the sprayer and the sprayed are named | none — it is the skunk's whole point |

L1 (labelled, not started): road rot, owl academy, wedding, fire station,
school.

---

## Police actions (`js/sim/police-actions.js`)

**Infrastructure** shows **Interview** and **Collect** only while a police station exists.
Inspect a citizen first, then press either button. An operational, road-served
police station is required; missing citizens and citizens already in custody are
refused without a random draw.

Interview catches a citizen with an unresolved case with probability 90%; an
innocent citizen is wrongfully collected with probability 5%. Previous convictions
alone do not establish guilt. A failed interview releases the citizen without a
new charge. Collect skips that interview roll.

Both paths use the existing sentence (including prior thefts and affluent-victim
escalation) as the starting point: 60% normal, 20% one step harsher, 10% one step
lighter, 10% meat market. The ladder is Zoo prison → Pacification Centre → meat market;
steps clamp at the ends. An innocent citizen starts at jail. All existing custody,
pacification, death, family, ledger, and wrongful-conviction effects still apply.
If the chosen destination is unavailable/full, the citizen remains free and the
news explains the missing facility. No alternate sentence is substituted.

One interview and at most one collection attempt per citizen per month prevent
same-month rerolls. These limits live in saved `events.policeMonth`, independently
of the truncated news feed. Commands consume the saved simulation RNG and are
input-log replayable; they clear construction undo history and cannot be undone.

## 9b. Services — fire and police (`js/sim/fields.js`, `events.js`)

Doctors’ offices cover 14 tiles from their edges. Hospital preventive care covers the nearest half of the map.

Fire and police stations use a 3×3 site, cost §500 each, employ four
people and cost §400 per year. Older one-tile stations still work.
Each staffed or vacant station has one response vehicle. The prevention
field and vehicle access answer different questions.

The dispatch map starts at all accessible station doors. A vehicle can
drive 24 connected road steps, observing tunnel direction, bridge access
and closed roads. A reachable street serves lots within ROAD_REACH.
The build tool and pinned inspector use this same map. A gold line shows
the active route. Travel, time on scene and the return trip persist
through saves and map expansion. Fire crews spend one month at the scene.
An occupied station becomes available again when its vehicle returns.

A squad car travels eight steps per month on calls and four on patrol. Open cases take priority over
patrols. On arrival it adds 0.40 to that month's arrest probability,
capped at 0.95. An idle station periodically checks for reachable
addresses above CRIME_HIGH and sends its car to the highest one.
Police on scene prevent burglary at that address. The citywide force
continues investigating open files outside driving range.

If no high-crime address needs a guard, a free car can watch a busy
road or junction for two months. A squad on patrol can witness reckless
swerves in congestion or red-light violations up to three unobstructed
road tiles away in a straight line. The crossing simulation samples up
to 64 motor origins per month. Only named drivers qualify. Crashes take
priority. A ticket requires a clear route to a safe kerb beyond the
intersection. The same events occur off camera and survive a reload.

With three or more tiles left to run, a risk-taker has a 30% chance to
flee. The patrol follows the road for up to 11 tiles. Lead, speed and
congestion determine whether the driver can get away. A routine stop
adds §5 to fines. Catching a driver after a pursuit usually brings §20
without a criminal record. A getaway opens an evasion case.

On a chase, the simulation compares the fleeing driver's travel time
at each road tile with motor traffic and pedestrians already crossing
there. Each chase has one stable roll for loss of control. At an actual
encounter the threshold starts at 24%, with up to 11 percentage points
for congestion and six more on a bend. A driver can hit one other party.
Service fleets are excluded. A crash ends the chase at that tile and
the squad stays for two months before returning. A car collision costs
the city §25 to clear and the driver the usual §20 pursuit fine.

A pedestrian hit opens a vehicular assault file at the scene. The court
uses the murder law, including the victim's class and the city's equal
treatment policy. The pursuing squad counts as present on the first
investigation roll. Neither an evasion case nor a ticket is added.
The normal ambulance and meat cart race determines the medical outcome.
An injured survivor still has a case. This charge adds no predation or
market stock of its own.

```
fireCov(i)   = 1 within Chebyshev 12 of ANY TILE of a fire station — a 3×3 covers a 27×27 square centred on itself
               (session 17; before, the flood ran from the anchor alone and covered 13×13 hung off the north-west corner:
               six tiles of reach one way, four the other — tools/haloprobe.mjs)
exposure     = mean over BUILT lots of (fireCov ? 1/6 : 1)      — fields.fireExposure()
               THE FIRE CARD'S ROSTER WEIGHT IS w3 × season × exposure, so covering the town makes
               a fire RARER and not merely differently placed: ×1 uncovered, ×1/6 covered end to end.
               The same number picks the lot it starts on. One implementation, two questions.
               An engine travels 12 steps a month. A fire lasts two months unless a crew intervenes.
               An arriving engine prevents further spread and saves the structure in the first month
               or with probability FIRE_SAVED (0.7) in the last. A saved building loses one storey.
               A saved mansion stays intact. A lot that burns down becomes rubble.
               The month's outcome is published on world.fires {saved, razed}: per-tick, never saved,
               never hashed (a fire that is put out leaves no mark to count).
policeCov(i) = 60 within 6 of any tile of a police station, 30 within 12 (max over stations)
crime(i)     = clamp(40 − 0.5·LV + 0.4·animals in the 3×3 + 40·(U/W) + file stains (capped at
               FILE_CRIME_MAX 25 — a street where three things happened is a bad street, not three
               bad streets) − policeCov, 0, 100)
               (Micropolis: 128 − LV + density − police; 0 on empty unzoned tiles)
crime > 60   → LV −10 on that tile; a C lot's local score −0.2 ("shops need safe streets")
mood         −= 0.3 · max(0, crime_home − 40)
HEIST        event (w3): a C lot with crime > 70 and any fox / raccoon / cat in town →
               −§100·tier, the shop loses a storey, the thief is named
```
Unemployment is counted inside `computeCrime` rather than read from the
census so a loaded city and the straight run agree (the save/load hash law).
The crime overlay (`O`) shows crime in red and police cover in blue; the
hover card prints crime and both covers; the Rules tab has S1–S3.

## 9c. Crime and punishment — the meat market, the street, the killing, the file, the centre (`js/sim/justice.js`, `fields.js`, `events.js`, `lots.js`, `street.js`)

The owner (2026-09-02): *"lets think about how we can add predation to the
game as part of crime. perhaps with a custom zoned commercial space for grey
market meat markets. herbavores do not like living near meat markets, it
should have a similar negative devaluing as industrial, but perhaps even
stronger."* — *"lets add a pacification center … fixed animals cannot have
offspring and are no longer interested in attacking prey. prey can also be
pacified if they are caught in a crime … a 5% chance that the police arrest
the wrong person."* — *"multiple offenses should send the citizen to the meat
market … a better first stop for prey who commit crimes. 1. crime should be
weighted by unemployment, no jobs means hungry wolves. 2. no, random based
on proximity. i think it should be possible for prey to murder too, but just
much less likely. 3. yes."* Designed by two panels
(`docs/PROPOSAL-CRIME-AND-PUNISHMENT.md`), built as stated there with the
rulings applied. Then (2026-09-25/26): *"i want to change the meat market
into a placeable 3x3 for light and high density … the reason for multiple
sprites is to show the growth of the market"* — *"for light it should be
3-27 jobs / for heavy 27-180 … in stepped increments with different
sprites"* — *"what if you didn't have the meat market and people were just
trying to sell it on the street, this would turn the negative effects of the
meat market into a walking hazard."* Meat stopped being a zone: the market
is placed and grows, and where none reaches, the trade goes to the kerb
(`docs/PROPOSAL-MEAT-MARKET-2026-09-26.md`). Every constant is in KNOBS;
the rules tab has M1–M7, K1, P1–P3.

```
DIET     herb = rabbit, mouse, beaver, tortoise, pig, cow · omni = bear, raccoon, skunk · carn = fox, owl, wolf, cat, hawk
         (fox and owl hunt without the `predator` flag, which stays the skunk-incident gate)

MARKET   Both sizes use CIVIC.MARKET within six tiles of a road or beside parking or a paved plaza. civicSize on the anchor determines the building.
         Key 4 places a Light 3×3 shop for §12 at stage 0. H switches between Light and Grand before placement.
         Key & places a 9×9 Grand meat market for §600 at Heavy stage 4 from Chapter 5 or in free play.
         The anchor's tier is the stage, with MARKET_JOBS [0, 3, 9, 18, 27, 72, 180]. Light uses stages 1–4.
         Heavy uses stages 4–6. Both placement previews show the shop at stage 4.
         New Heavy placements use the Grand tool. Old saves and action logs retain existing Heavy 3×3 shops.
         a Heavy market that falls below 4 closes to its site — it never turns Light
         a stage stands for the zone tier it replaced (MARKET_TIER [0, 1, 1, 1, 1, 2, 3]: stall · hall · cold store) wherever a
         rule read a tier — the smell and crime, the pens, a raid's fine, the licence
         its own valve rM = clamp((0.06·carnivores + 10 − Jm)/max(Jm, 20), −1, 1), T_M = T_C — a 1,600 town wants ~72 meat jobs;
         Jm ∈ J and Lab, ∉ Jc (NOT a civic employer: no crowd-out of shops); local_M = 0.6·clamp(carnivores within 5 / 40 − 0.5,
         ±0.3) + 0.4·(50 − LV)/200 + 0.20·min(1, stock/8); a stage at a time, as a lot takes a storey (sprout, GROW_P, 70% full,
         decay below the line) — and only to a size the town would KEEP: the score it would settle at one stage up,
         clamp(term(Jm + the step's jobs) + T.M + boost.M) + local, may not be below the decay line (lots.js marketWouldHold,
         read from THIS month's census and demand, `world.now` — a reloaded city rebuilds `world.last` differently);
         without it a market grew past demand, decayed and grew again (stage moves a hall-decade 3–6 → 1.3–1.7)
         staffed by diet JOB_M {carn 0.9, omni 0.5, herb 0.1} (a weight — pigs and beavers, jobC 0.2, will walk to one)
         closing: the bulldozer, a fire (a burnt market falls to its site, never rubble) and a prohibition close the hall first
         (meat.closeHall: stock spoiled, pens released, staff sent home, inside meatBalance)
DREAD    world.dread (derived) uses MARKET_STALL_ORDER. A 3×3 shop has up to nine sources. A Grand market
         centres one source in each 3×3 section. Each active source gives 40 over 2 at stages 1–4 (1/3/6/9 sources),
         then the hall's 70 over 3 and the exchange's 105 over 4 from all nine, × (0.5 + 0.5·min(1, stock/8)); sources add, to
         100 (the pollution shape); LV −= 0.8·dread — land value reads world.dread ALONE
         → one tier-3 source −84/−67/−50/−34/−17 LV at d 0..4, exactly twice a works (−42/−34/−25/−17/−8)
         the street trade's pitches smell as stalls in their OWN field, world.streetDread (THE STREET, below)
         herbivores read the two together, smellAt = min(100, dread + streetDread): mood −min(25, 0.25·smell) (halved with a
                     carnivore friend); home score −smell; arrivals ×(1 − 0.3·min(1, markets/3));
                     REHOME: a herbivore household at smell ≥ 40 moves along the road (≤ 12 tiles) at 3%/month, to a lot with less
         carnivores: +5 mood inside either smell; home score +0.8·dread (net 0 — they do not mind); arrivals +0.3·min(1, Jm/40)
         omnivores: nothing. NOT pollution (pollution pulls raccoons and pigs and refuses R growth — the rule is herbivore-specific)
CRIME    crime += a market's [0, 10, 18, 25] over [0, 1, 2, 3] by the tier its stage stands for, from its stall tiles as the
         dread (×0.5 licensed), and a stall's at every street pitch, + 15 within 2 of every open FILE
         + 3 per unemployed adult in the 3×3 (a carnivore ×2)   ← "no jobs means hungry wolves", counted from live state
MONEY    unlicensed: the CUT, §25 per filled M job per year, ledger "cut", untaxed; a killing bought by a hall +§50; a convict sold +§100;
         meals are §20/unit to "cut" unlicensed, or the C-rate share to "tax" licensed — every cash change uses budget.post
         LICENCE (offered deterministically, to a town with no Governor, the month the first market reaches the hall — stage 5,
                 so a town of Light markets is never offered it; a governed town sets it in Governance; §2,000 + §400/yr
                 per market): M jobs taxed at the C rate,
                 the crime hill ×0.5, the buyer's pull ×0.5 (3 → 1.5); the smell is unchanged
         RAID (a BOON kind so the No-disasters toggle never masks it; w3; cooldown 24): an unlicensed market with police cover,
                 crime > 50 and staff → a stage shut (a Heavy market below the square closes), +§200 × the tier its stage
                 stood for (stall 1, hall 2, exchange 3) in fines, the last hired named and a file opened on them
         THE GREENS' LEAGUE (w2, 6 months): herbivores ≥ 40% and a killing's file standing → V_C −0.3, herbivore mood +5

THE KILLING (justice.js killingTick, every month, before the files):
         Σ = Σ over adults of KILL_DIET {carn 1, omni 0.1, herb 0.03} × 20 if unemployed × 3 with a market with space in H service reach
             (1.5 licensed) — or, with none, × 3 where the street trade's smell reaches the home (a seller is a buyer)
             × 2 if on a hall's staff × (0.5 + crime at home/100); fixed, held and cubs 0
         killings this month k = floor(0.00005·Σ + rng) — drawn once wherever an adult lives (the baseline hash moves; see §4)
         killer = weighted pick; victim = weighted pick of adults within Chebyshev 3 of the killer's home (not the household) —
                  and, for a seller, any prey whose walk passes within a tile of its pitch: the killer's prey ×1, anyone else
                  ×0.1, a friendship (the killer's, or of the killer's kind) ×0.1, and × (1 + tiles walked past a pitch, at most
                  3); none → nothing. A killing no market takes is sold off the kerb when the street reaches the killer
         → removeCitizen "killed"; the funeral rule (mourners ≥ 3 befriend at the wake; grief a year for mourners and household);
           the victim's species −15 mood city-wide for 6 months; −§200 inquest; a FILE at the victim's home; the line names both
THE FILE events.files [{tile, radius 2, crime 15, opened, until +24, culpritId, victimId, cause, line, closed}] — saved under events;
         opened by a killing, a heist (the thief is now any adult within 4, weighted: unemployed ×3, hot home ×2, fox/raccoon/cat ×2,
         a record ×2), a BURGLARY (once a month over built lots with crime > 60, p = min(0.3, 0.006·hot), −§20·tier —
         a burglary needs NO police station to happen, and the file opens either way because the file is the STREET's
         memory of it; a station buys somebody looking), a raid. INVESTIGATION for 6 months, five rolls:
         p = 0.02 + 0.10·min(1, stations/4) + 0.18·policeCov/60 + 0.05·record, and with NO station in town no roll is
         made at all — nothing is investigated and every file goes cold. The FORCE term is there because the cover term
         is read AT THE SCENE, and a scene is by construction the darkest tile in town: a burglary picks a lot with crime
         above 60, and crime is high exactly where the police are not (measured: 97.4% of scenes at zero cover with one
         station, 44.8% with four). A killing's file that lapses prints COLD and names the culprit; a burglary's prints a
         quieter line that is deliberately not in TICKER_FLASH — the record, not the news
THE WRONG ANIMAL 5% of arrests: any adult within 4 of the file, weighted 1/(1 + d) — no species weight ("random based on proximity")
         the innocent is sentenced like the guilty; the culprit stays; c.wrongful / c.wrongedBy saved; when the real one is later taken:
         EXONERATED, −§500 compensation, the town −5 mood for 6 months, "there is no way to unfix / unsell"
THE SENTENCE lighter crimes → Zoo prison (24 beds), 3 months; trespass 1 month.
         Murder or second theft → pacification (6 beds), 6 months, then fixed.
         Third theft or theft after pacification → a reachable meat market with space (none under a prohibition: the Zoo prison).
         Missing/full destination leaves the case open without a conviction.
         Every conviction increments record; only theft/burglary increments thefts.
CUSTODY  c.held = untilTick (saved), c.heldAt = the prison or centre (−1 only for legacy cells); `c.pen` is the separate market-pen state; the job is released (releaseJob — ONE function for retirement,
         decay, bulldoze, custody); home kept; `absent(world, c) = pen || held > tick` is ONE predicate read by isWorker, computeCrime's inline
         copy, prey flight, births, friendship sampling, the walkers and every pool; mood −15 while held, while a pen freezes the last street mood
FIXED    permanent, saved; no litter (a pair needs two unfixed fertile adults — skipped households count in last.littersLost);
         never a killer; PREY FLIGHT is proportional — flight = 10 × (unfixed adults of that species in the 3×3 / all of them);
         a fixed predator's friendship with its prey rolls at 0.7 (not 0.4) and counts ONCE in H (census.hKnife is the share
         "by pacification"); mood −5 for life; may keep any job, the counter included (the owner: "3. yes")
THE CENTRE CIVIC.CENTRE, 3×3, key V, §1,500, §900/yr, 4 C-type jobs (isCivicEmployer — NOT isStation, which is coverage),
         6 beds counted from heldAt; LV −6 within 2; carnivores −5 mood within 4 (the van); bulldozing it releases the inmates
         unfixed and is not undoable
THE STREET (street.js) — the hazard the market kept in one place, walking
         UNSERVED carnivores at home with no market within MEAT_ROAD 120 walked steps (hallReach) — every carnivore under a
                  prohibition; SELLERS ceil(unserved / 50) carnivore adults of those homes, the unemployed first, then by id —
                  no job slot and no valve: the trade is informal
         PITCH    the road tile (never rail) within 6 of the seller's home with the most unserved carnivores within 5; it moves
                  every month among the best 3 — the walking; no road near home, no pitch
         HAZARD   a pitch carries a stall: its smell (40 over 2) in world.streetDread, its crime (10 over 1), the buyer's pull
                  on the killing; a prey animal whose walk passes within a tile of a pitch is exposed (the victim weight above)
         SUPPLY   a killing sold off the kerb is killed and eaten the same month — no stock, no cut (meat.streetSale, FLOW
                  "street"); the mayor gets nothing: no cut, no licence, no raid
         POLICE   a seller on a covered pitch is stopped as a trespasser (§9d) at six tiles' exposure: p = min(0.3,
                  0.02·6·cover/60); a month in the Zoo prison, the record up — without a free bed the case waits
         DERIVED  rebuilt at the start of every month from the month before (tick.js step 0b) and at load before the fields;
                  draw-free, never saved or hashed; only the news of it opening and closing is saved (events.streetOpen)
         measured (30 y, balanced, seeds 7/3/5): with markets, 2–8 seller-months; with none, 74–141 herbivores a month live in
                  a smell (0 before) and killings 8/9/5 → 9/11/24; prohibited from year 10, 52–85 and 8/13/10 → 21/13/18
```

### Meat on hand (Part H, `js/sim/meat.js`)

One unit is one body. Stock lives on the anchor. An open 3×3 shop holds
`MEAT_CAP` (40) and an open Grand market holds four times that (160).
Hooks and trays show zero through four filled quarters, rounded up.
Inspect shows the exact count. The saved identity follows.

```
stock = opening + bought + killed + convicted + PEN_YIELD·slaughtered − eaten − spoiled
```

`spoiled` is explicit: stock on a hall that burns, decays or is bulldozed,
zoned meat in an old save (cleared on load through the same path), and the unavoidable
excess when a grown pen animal reaches a full hall. A full hall refuses a
dead body, killing or convict before it becomes supply; no counter or cash
moves. Bulldozing a stocked market is non-undoable. `meatBalance()` audits the
identity, and stock is consolidated in Number space before entering the
`Uint16Array`, so a block merge cannot wrap.

Pen capacity is independent of stock. A Light shop holds two animals at stages
1–4. A Grand market has four enclosures with a combined capacity of 8, 16
or 32 at stages 4, 5 and 6. Each occupant has a clickable spot inside the
ironwork. These figures are separate from the street walker limit.

```
live penned = opening penned + penBought − slaughtered − penReleased
```

`penReleased` names an animal freed alive by a removed/invalid or down-tiered
hall. A household move, zoning departure or revolt acts only on members
physically at home: an absent pen member is not counted, moved, remembered or
removed, and retains its household and return address until slaughter/release.

`hallReach(world, lot, max)` uses `fields.dial`'s real two-layer physical
path and returns `{hall, door, from, walkSteps, physicalSteps, path}`.
Walking road/platform edges cost one. For this H logistics policy only,
boarding, alighting and every rail edge cost **zero**: an arbitrarily long
ride adds physical path tiles and `RIDE` tags but no measured reach. The
nearest hall is by walked steps, then anchor tile id. A missing station, cut
track, disconnected door, or more than 120 walked steps gives no hall.
Ordinary citizen `commutePath` counts only the walks at the ends of a rail trip. Land value,
parks, the Zoo, centre/plaque halos and dread never read `hallReach` or Dial:
their distance is geographic/wall-aware and rail gives no distance discount
(rail smoke and a physical rail tunnel retain their separately stated
effects).

Inflows are a reachable killing (+1), a convicted sale (+1), each reachable
natural death bought with `MEAT_BUY_P` (+1), and livestock from the pen.
A full pig/cow household may sell its oldest cub into a reachable pen with
capacity 2 on the stall stages, 4 at the hall, 8 at the exchange. The named animal remains in its household but is
absent from work, friendship, mood, births, investigation and predation. On
the exact sixteenth birthday it is removed as `slaughtered`, yields two
units, and every remaining household member records `LOST_CHILD` without
grief. Losing the hall frees it alive. Carnivores are assigned to their
nearest reachable hall; saved fractional demand accumulates and integer
`min(stock,demand)` is sold each month. `world.meatTrips` and predation
records transiently carry the exact sim-selected RIDE path to the read-only
cart/sack walkers; they are neither saved nor hashed.

The hall card names on-hand stock, yearly sales, source breakdown and every
pen animal/market date. Census keeps meat units sold separate from
`events.justice.sold` convicts. `EMPTY HOOKS` flashes once when a market has
zero fresh cuts and no live pen occupants after monthly purchases and sales.
Restocking either resets the alert for that site. An empty counter with an
occupied pen shows the next expected date on the market card. `THE MARKET`
reports once each January.

Measured with the MARKET (`tools/playtest.mjs`, 30 years, rates 8, two markets, stations, a centre; 01aa0bb): meat jobs
87–100 → 54–72 in the balanced towns (the zoned halls overshot the valve, V_M −0.36 to −0.40; the markets sit where it wants
them), herbivores within the smell 8–45 → 6–14, killings 133 → 125 over six towns. Measured with ZONED halls, before
2026-09-26 (`tools/playtest.mjs`, 30 years, rates 8, seeds 7/3/5, disasters off): killings 3–7 per 30 years in a fed town
with no hall; 5–16 with two hall blocks (11–19 halls, ~70 jobs, the cut ≈ §1.4k/yr); arrests 4–9 per 30 years with a station
and a centre (fixed 1–7, sold 2–4, wrongful 0–1 — the 5% is rare at that volume); herbivores within a hall's smell 0–19 of ~750
(the push and the rehome empty the street); a jobless dormitory of 80 sees one killing every ~7 years. Population is cap-pinned
and never moves; read killings, arrests, fixed, littersLost, herbNear.

### 9d. Trespass (`justice.trespassTick`, `fields.exposure`)

The owner: *"i like the idea that citizens could get arrested for being in
the wrong section if the road is not zoned for multi use."* Each month, for
every adult at large: `E` = walking tiles on the commute whose use forbids
the species (a riding step never counts — rail's neutral travel; a station
in a forbidden zone is a walking tile, so "predators don't exit the train in
a prey only zone" is the same rule) + `TRESPASS_HOME` 4 for a forbidding
home or job lot; `p = min(TRESPASS_MAX 0.3, TRESPASS_P 0.02 · E ·
maxCover/60)` — **no police cover, no stop**. The stop is on the spot: a
file opened (cause `trespass`, stain 5 within 1) and closed in the same
`arrest()` call, never wrongful. The sentence is one month in a Zoo prison with a free bed and record++.
Trespass never increments the separate theft counter or escalates through it.
Without a prison bed the case remains open. The pinned citizen card prints
the exposure and the monthly chance. A street seller on a covered pitch is
stopped the same way, a month on the kerb counting as six tiles (§9c THE
STREET).

## 9d. The camera network (`js/sim/fields.js`, `justice.js`, `demand.js`, `ops.js`)

The owner: *"flock style security cameras … placed along roads and
intersections … crime fighting more effective but citizens less happy"*, then
the framing that decides every knob below: *"this is an element of satire,
there is nothing in the game saying that players need to add the meat markets,
police, pacification, cameras. they are arguably an expensive overbearing
element that does little to reduce crime"*, and *"one of the more effective
crime SOLVERS at a social cost, but it doesnt get at the root of crime, the
economic factors that caused one person to break the laws will still be
present when he is gone."*

**THE CAMERA CLEARS. IT NEVER DETERS.** `computeCrime` has no camera term, and
neither does `computeLandValue` or `computeDread`; a check reads those three
function bodies out of `fields.js` and asserts it. The whole feature is one
term in `filesTick`'s arrest probability.

THE TILE `world.cam`, `Uint8Array`, saved (player intent, not derived), in
`TILE_ARRAYS` and elided from the hash while all-zero, so a town that never
buys one keeps the identity it had before the network existed. Only `ops.js`
writes it, as with `road`/`rail`/`wall`.

PLACEMENT key `E`, an L-drag like the road tool, §100 a tile. On a plain road
ONLY: never a bridge, never the rail half of a level crossing, never a tunnel
(a camera under a wall sees the wall). It does not replace the road. A drag
that crosses a street and then a field takes the street and stays silent; only
a wholly refused drag gets a sentence. **The bulldozer takes the camera before
the road under it**, one press, §2 — and the road-clearing arm in `apply()`
also zeroes `cam`, so "no camera without a road under it" is true by
construction.

UPKEEP **§2,000 a year for the whole network, flat, however many cameras**
(the owner's ruling). The step is the point: the first camera costs §2,000 and
the fiftieth §100. `budget.js` and `ui.js` carry the row together or the panel
silently absorbs the difference into another line.

COVER `computeCamCover` fills `world.camCov` (derived, never saved). From each
camera, walk **connected road tiles** up to `CAM_REACH` 2 steps and paint each
road tile reached **and every tile within `ROAD_REACH` 6 of it** — the
frontages that street serves — at `CAM_EFFECT` 60 within `CAM_NEAR` 1
road-step and half beyond, keeping the maximum where two overlap. A wall
across the street breaks the sight-line, which is the network's one piece of
counterplay and costs §8.

> **Why the paint radius is `ROAD_REACH` and not 1.** A crime scene is NEVER a
> road tile: `burglaryTick` draws its candidates from `tier > 0` and a road
> has tier 0, and a killing's scene is the victim's home. Measured over seeds
> 7/3/5, 0 of 254 scenes were on a road; a radius of 1 reaches 46.7% of them,
> 2 reaches 86.7%, 3 reaches all of them. A camera marking only its own tile
> would read zero at every scene and the whole lever would be a dead knob.

> **The visited set is stamped with a GENERATION, one per camera.** Stamped
> with anything that repeats — the source tile — the first walk marks the
> neighbours and every later call refuses to expand: the field is right once
> and a single tile's halo for ever after (measured 91 tiles, then 49). One
> generation per camera, not per call: two cameras sharing a set under-paint
> the second, whose near tiles can be the first's far tiles.

CLEARANCE in `filesTick`, and nowhere else:

```
    force = min(1, policeStations / ARREST_FORCE_N)
    if (force <= 0) continue          ← no station, no roll, however watched
    p = ARREST_BASE 0.02 + ARREST_FORCE 0.10·force
      + ARREST_COVER 0.18·policeCov/60
      + CAM_ARREST  0.30·camCov/60          ← the whole feature
      + ARREST_PRIOR 0.05·record            capped 0.95
    wrongfulP = WRONGFUL_P 0.05 + CAM_WRONGFUL 0.10·camCov/60
```

Neither term adds an RNG draw; both move the threshold of a draw that was
already there. A camera-carried arrest prints `IDENTIFIED` (in
`TICKER_FLASH`), which names the camera's tile, whoever was taken — right or
wrong — and how long the file had been open. It does **not** say the file is
closed: a wrongful arrest leaves it open (§9c) and the town does not know
which kind it has just made.

THE BRAKE is **one term in the capacity law** (`demand.js`):

```
    cap = (CAP_BASE 1200 + CAP_PARK 150·parks + CAP_ZOO 500·zoos
           + festivalBonus − CAM_CAP 400·watchedShare) × (1 + CAP_H_GAIN 0.5·H)
```

`watchedShare` is the fraction of **occupied homes** (not tiles) at or above
`CAM_EFFECT/2` cover. The R valve is gated on `P / cap`, so a falling cap
closes the valve and the town plateaus and ages down.

> **It is here because every comparative seam is a no-op under a blanket.**
> `c.mood`'s only consumer is a departure roll gated on `V_R <= 0`, true on 0
> of 1,440 ticks in a balanced town; `bestHome` is a pure argmax, so a uniform
> penalty cancels exactly; a rehome wanting somewhere less watched finds
> nowhere when everywhere is watched. Dread's seams work because a meat hall
> is LOCAL AND FEW. **A global nuisance needs an ABSOLUTE brake.**

MOOD `CAM_MOOD` 12, scaled by cover, is **characterisation and not the
brake** — it exists so an animal can say what is wrong, through the `WATCHED`
needs code (*"a camera watches this door"*) and its remedy (*"bulldoze the
camera on this street"*). **Waived permanently for anyone already burgled**,
the owner's ruling; `VICTIMS` (§9c) is what makes a burglary have a victim at
all.

LAND VALUE is deliberately **not** touched. The symmetry with dread's
`−0.8·dread` is rejected because `computeCrime` reads `− CRIME_LV 0.5·lv`, so
lowering land value would **raise** crime and cameras would increase the thing
they are sold against.

**WHAT IT ALL MEASURES TO** (`tools/camprobe.mjs`, 4 seeds × 30y, one station):

| cameras | 0 | 1 | 2 | 4 | 8 | 10 | 20 | 40 |
|---|---|---|---|---|---|---|---|---|
| solved | 20.5% | 34.2% | 41.5% | 49.2% | 67.3% | 85.3% | 90.4% | 90.5% |
| wrongful arrests | 1.5 | 2.8 | 5.3 | 7.5 | 8.3 | 15.3 | 11.5 | 11.5 |
| exonerations | 0.0 | 1.3 | 2.8 | 3.3 | 4.5 | 8.8 | 9.0 | 8.5 |
| homes watched | 0% | 18% | 35% | — | — | 93% | — | 99% |
| population | 1221 | 1331 | 1192 | 1313 | — | 1053 | — | 1047 |
| mean crime | 39.34 | 39.29 | 39.63 | — | — | 36.98 | 39.88* | 36.84 |

\* the 20-camera crime figure is from the pre-brake sweep.

One to four cameras buy clearance for nothing: crime flat, population fine.
**A blanket costs a fifth of the town** — and its crime falls, 39.34 → 36.84,
not because the camera deters but because a smaller town is less dense. The
accurate statement of the joke is therefore: *a mayor who blankets the town in
cameras lowers its crime by driving a fifth of the animals out of it.*

## 9e. Knowledge and culture — four public buildings (`js/sim/fields.js`, `reach.js`, `demand.js`, `citizens.js`; session 17, 2026-09-05)

The owner asked for a University and an Amphitheater at 3×3, a Library and a
Gallery at 2×2, and RULED the reach: *five tiles* for the small ones, *half the
map's tiles* for the University, *an eighth* for the Amphitheater — an AREA,
never a radius. On the culture channel (2026-09-05): *"culture will be a boon to
both happiness as well as property desirability, but later when we start
getting into wealth/class it will be a prerequisite to more affluent housing."*
Specified in `docs/PROPOSAL-KNOWLEDGE-CULTURE-2026-09-05.md`, reviewed in
`docs/REVIEW-KNOWLEDGE-CULTURE-2026-09-05.md`, built in session 17.

```
CIVIC 9 LIBRARY (2×2) · 10 UNIVERSITY (3×3) · 11 GALLERY (2×2) · 12 AMPHITHEATER (3×3)   — appended after ZOO, never renumbered,
                                                                                                never inferred from a footprint's size
build          §1,000 / §4,000 / §800 / §3,000 (KNOBS.COST) · a road TOUCHING the footprint to place (like every service)
upkeep/yr      §350 / §1,200 / §300 / §900 — due whether or not a road reaches it (like every civic)
jobs           4 / 12 / 4 / 8, C-type (Jc), on the anchor, EXPLICIT in world.civicJobs (the review's F4: jobsOf used to fall through
               to STATION_JOBS for any employer it did not list)
operates       served (SPEC 6c, the one predicate) AND no tile of it flooded or alight; else billed, silent, and the card says why
knowledge[i]   0 none · 1 a Library · 2 a University reaches tile i        — derived, per tick and at the op, never saved
culture[i]     0 none · 1 a Gallery · 2 an Amphitheater                   — the STRONGEST source, never a sum
  small        reach KNOW_RADIUS 10 from every tile of the 2×2 footprint (reach.forEachWithinAll), covering 484 tiles on open ground
  campus       a BUDGET of the map's tiles, ceil(w·h · 1/2) for a University and ceil(w·h · 1/8) for an Amphitheater
               (reach.floodBudget): whole distance layers nearest first through the walls the way a smell goes, the
               final layer taken in ASCENDING TILE INDEX — exact, deterministic, no RNG. Water and open ground count;
               walls are never entered and never counted; near an edge the flood reaches farther in to fill the budget;
               a sealed quarter leaves it short. Classic → 2,048 and 512 tiles. Large → 8,192 and 2,048 tiles.
K              mean over living, housed, PRESENT animals of KNOWLEDGE[knowledge[home]]/100 (Library 50, University 100)
Cap            = (1200 + 150·parks + 500·large parks + festival + 600·K − 400·watched) · (1 + 0.5·H)      ← the absolute channel
CULTURE mood   +4 under a Gallery, +8 under an Amphitheater (moodTerms, sayable; children's floor of 50 hides it)
LV             += LV_CULTURE[culture[i]] = +4 / +8 over the catchment                                   ← the measurable channel
wish           NO_CULTURE at exactly NEED_MIN 4 for a home no culture reaches — it speaks only when nothing else is wrong,
               and never asks a Gallery's animal for an Amphitheater; CAPPED's remedy adds the Library when K < 1
```

Tools K Library · Y University · M Gallery · T Amphitheater (the free letters
after the review's collision audit; C was free and left alone because every
city-builder player reads it as Commercial). Overlays `knowledge` and `culture`
on O. The Inspect card on any tile of a building: cost, upkeep, jobs, its reach
on THIS map and the tiles it covers now (`fields.campusReach`, the same floods),
and whether it is in service. A home's card: "Library: 50 knowledge ·
Amphitheater: +8 culture, +8 land value". Census: the four counts, K → the
capacity it buys, the share of animals under culture and the mean bonus. Rules
D5 carries K; K1 is the rule.

Measured on the way in: a 40×40 University covers exactly 800 tiles, an
Amphitheater 200; on 80×48, 1,920 and 480; on 33×21, 347 and 87. A sealed 15×15
quarter holds a University to 225. Half the animals under a Library is K 0.25
and +150·(1 + 0.5H) capacity. Every published mayor rig is byte-identical: the
mayor builds none of these. A town with none has zero fields and the capacity
law of before.

Not built, said out loud: a range preview under the placement ghost (the
proposal asked for it; the overlay on O shows the catchment the moment the
building lands); a species-skinned set; any knowledge effect beyond the cap.
Open from the review: the University's +600·K against the Large Park's +500
for more upkeep is the owner's call, and the K-mean dynamic (a town outgrowing
its catchment lowers its own cap into camping) is pre-registered for measuring
with `tools/knowprobe.mjs`.

## 9f. Wealth and class — the checklist, the class field, the mansion that rises (in a dense block too), priority policing (`js/sim/wealth.js`, `fields.js`, `lots.js`, `justice.js`, `budget.js`; session 18, 2026-09-05/06)

The owner, in the morning of 2026-09-05: *"culture will be a boon to both
happiness as well as property desirability, but later when we start getting
into wealth/class it will be a prerequisite to more affluent housing. the
ultrawealthy want to have a 3x3 plot next to everything, they will need their
own sprites too for their mansions. any theft from the ultrawealthy gets
priority policing and one step harsher punishment."* In the evening, ruling on
the proposal's eight decisions: *"poverty, modest, affluent"* · *"class based
on the opportunities near you"* · *"same as 2, if there are enough positive
things near you it happens naturally like when the building upgrades to an
apartment building"* · *"yes, that's the right POV, less people are homed in
the same area"* · *"the option for a progressive tax is a wonderful idea and
would balance out that less people can live on the same plot"* · *"i like the
art you picked, at some point a species specific variation is welcome"* ·
*"this applies just to the home, yes harsher punishment"*. At night, on the
first measurement (under a ladder of hard gates no mansion ever rose inside a
dense block, because a dense block's heart reads crime 100 by the game's own
density law): *"mansions should rise in dense blocks too. the biggest factor
should be what amenities are near it."* And on 2026-09-06, on the points
ladder that followed: *"so it should not be about points in the sense that
each item has a variable amount of influence, its more about a checklist, the
affluent house MUST be in range of all of these, amphitheater, university,
library, gallery, large park within 5 tiles, police, fire. and a shop within
10 road tiles"*. Scouted in `docs/PROPOSAL-WEALTH-AND-CLASS-2026-09-05.md`;
built four times in session 18 — the proposal's defaults, the eight rulings
(gates), the night ruling (points), and this, the checklist. This is the rule
that stands.

```
CLASS      what the ADDRESS affords THIS MONTH: world.klass[i] = 0 POVERTY · 1 MODEST · 2 AFFLUENT on every R lot of its own or block
           anchor, derived by wealth.computeClass after the fields and relevant edits, never saved. A citizen's class is
           its home's (classOfCitizen); a household that moves reads its new street; nothing is carried or inherited. The
           Census's class histogram is a readout of what the player built, like the species histogram is.
THE SITE   a lot of its own is read at itself; a 3×3 — a block, a mansion, the window that would be one — is read at its HEART, the
           centre tile one in from the kerb (the reaches, the cover and the park's five tiles are counted from there; the shop's
           road walk starts from the site's doors); a 2×2 block at its anchor (wealth.siteOf)
THE LIST   a class is a CHECKLIST — every item required, none weighed against another (KNOBS.CLASS_NEEDS, by class; wealth.ITEMS
           says how each is read); attainableClass(world, lot, ctx?, footprint?) → { cls, next, list, have, unmet }:
             class      items                                    how each is read at the site                              knob
             poverty    none — the street with none of it
             modest     culture · park                           culture[heart] > 0 (a Gallery's or an Amphitheater's) · a Park or
                                                                 Large Park with a tile within CLASS_PARK_RADIUS of the heart       CLASS_NEEDS[1], CLASS_PARK_RADIUS 5
             affluent   amphitheater · university · library ·    world.civicReach[heart] carries the bit of EACH building whose own
                        gallery · largePark · police · fire ·    reach paints the tile (fields.computeKnowledgeCulture, REACH bits —
                        shop                                     a University's half the map, a Library's ten, painted beside the
                                                                 strongest-source fields, which cannot tell one from both) · a Large
                                                                 Park within 5 · policeCov[heart] > 0 · fireCov[heart] > 0 · a
                                                                 standing shop within CLASS_SHOP_ROAD road tiles of a door         CLASS_NEEDS[2], CLASS_SHOP_ROAD 20
           The affluent list is the owner's, word for word; the modest list is the proposal's default (the owner has not ruled on
           the modest). NOTHING ELSE is on a list: not the air, not the street's crime, not the land value, not the trees — so a
           3×3 in the densest block is affluent the month the last item lands ("mansions should rise in dense blocks too"), and
           the police station on the list is what a dense block's crime answers to. `have` and `unmet` name the items in the wish
           system's words; haveLine says what is ticked ("in range of an Amphitheater, a Gallery, police — 3 of 8 the affluent
           need"; "in range of everything the affluent need — …"), waitingLine what is not ("a University in reach · a Large Park
           within 5 · a fire station's cover"). The card and the Census say the same thing.
TAX        R income = rate_R · Σ over housed animals of (0.5 + LV_home/100) × TAX_CLASS[class at home], TAX_CLASS [1, 2, 5] — the
           owner's PROGRESSIVE tax, "to balance out that less people can live on the same plot"; budget.taxByClass, census.byClass,
           census.taxShareByClass print the counts and the shares.
THE MANSION RISES, like a storey (lots.lotScore): an R lot or block anchor i that is the north corner of a 3×3 of R tiles — on one use
           line, dry, no civic, none rubble, alight or flooded; each a lot of its own or a tile of a block lying WHOLLY inside the
           window (a 2×2 within it, or the 3×3 block that IS it — the apartment block becomes the mansion, the owner's "like when
           the building upgrades"); no standing mansion in it — whose SITE is affluent (wealth.mansionWindow: the CHEAP items of the
           affluent list — the reaches and the cover, one tile each at the heart — first; then the nine tiles; then the whole list)
           and whose score > GROW_THRESH reads MANSION_RISING at p = MANSION_P 0.25 · score a month — a storey's sprouting rate,
           because the address has done the work a storey's fill does — before any storey or merge there. lotsTick rolls it as it
           rolls a merge. wealth.raiseMansion: the nine tiles become the block FIRST (big 3 and its parts, tier 3 on every tile, a
           block or landmark there overwritten, world.mansion[anchor] = 1 — the twentieth tile array, left out of the save and the
           hash while zero) so nobody is rehomed onto the window they are leaving; the household that keeps the house is the largest
           that fits MANSION_CAP 8, ties to the earlier arrival then the lower id (a block's households live on its anchor, which is
           one of the nine); everyone else on the nine tiles is moved out (citizens.displaceFrom: rehomed within REHOME_RADIUS road
           tiles, else a tent, else they leave, "displaced" on the record); the keeper moves onto the anchor. MANSION — a mansion
           has risen at (11,24). The Fangleys (7 wolves) keep the house; 156 animals were moved out to make room. The address is in
           range of everything the affluent need — an Amphitheater, a University, a Library, a Gallery, a Large Park, police, fire,
           a shop; one household of up to 8 lives on nine tiles. — logged under its own id; it flashes.
WHO        one household at a time (citizens.vacantLots): a new arrival or a rehoming family may take an EMPTY mansion whoever they
           are — the address makes them affluent — and none may join while one lives there. THE ESTATE — the Slyfields (4 foxes)
           have moved into the mansion at (x,y). when one does. capacityOf a mansion is MANSION_CAP: eight where 270 could live.
STANDING   neither grows, decays nor merges (lotScore MANSION, p 0; NO_ROAD unserved) and keeps standing whatever the street does
           later — its class follows the street and the card says "the street has come down since it rose". blocks.splitLot on a
           mansion anchor breaks it into nine tier-1 COTTAGES (no block, no mansion) and evicts through the capacity path (a family
           of four fits, one of six rehomes); fire's toRubble then takes the cottages' storey as it takes a block's three; on the
           beat events.saveFromFire saves a mansion WHOLE (it has no storey to spare); events.lowerTier guards the Uint8 wrap. The
           address may raise another when the rubble clears.
JUSTICE    justice.openFile records victimClass — the class the burgled HOME's address attains this month (classAt; a shop, works,
           hall or trespass is 0), or the class at a killing's victim's home — written only when non-zero. justice.arrestChance is
           the ONE formula the monthly roll is made against and adds ARREST_PRIORITY [0, 0.05, 0.15]; a file from an affluent
           address is worked CASE_MONTHS_RICH 12 months (the cold line says which); the sentence takes ONE STEP for a theft from
           the affluent — a first theft to the centre, a second to the hall — and murder of the affluent, already the centre, goes
           to the hall; the counter records what happened; trespass is untouched. The lines: "(18,4), the Greyback estate" ·
           "A first theft from the affluent: one step harsher." Priority is PROBABILITY AND TIME, never order: files roll independently.
```

**The card, the tabs.** Any R lot: *class here: poverty · R tax ×1 · in range
of nothing the modest need (0 of 2) — modest needs culture in reach — a
Gallery or an Amphitheater · a Park or Large Park within 5*. A modest street:
*class here: modest · R tax ×2 · in range of an Amphitheater, a Gallery, police
— 3 of 8 the affluent need — affluent needs a University in reach · a Library
in reach · a Large Park within 5 · a fire station's cover · a shop within 20
road tiles*. Affluent chalk: *class here: affluent · R tax ×5 · in range of
everything the affluent need — … — a mansion may rise on the 3×3 of housing
anchored here*. A mansion: *3×3 mansion — the Fangley estate · a mansion: one
household, up to 8, on nine tiles · class here affluent · R tax ×5 · in range
of everything the affluent need — …*. A citizen's card: *the Fangley
household, affluent*. Census: *class at home (poverty · modest · affluent)*,
*R tax share by class (×1 / 2 / 5)*, *affluent addresses · mansions*. Budget:
*— of which the modest, ×2 · — and the affluent, ×5* under the R line. Rules
W1 is the rule; B1, P1 and P2 carry the class terms. Residential mansions
grow automatically. **Culture → Governor’s Mansion** places a civic building.
Art: `js/art/mansion.js` (§12.2g) — pale stone,
two wings round a fountain court, a portico, a glasshouse, gate lamps — lit and
marked through `characterSprite` like every home; the species-skinned set the
owner welcomes is a later art arc on the landmark pattern.
**Measured (`tools/wealthprobe.mjs`, which grafts a quarter into the scripted
mayor's town; `--layout estate`, seed 7, thirty years; the graft is the
checklist itself — §5,350 a year of upkeep).** `--dense` — the whole list
grafted into the first High block at year 0, the tenements left High: the
mansion rose in month 25, the shop the last item (22 months unmet — a corner
shop zoned on the ring road has to grow); the Russets (5 foxes) kept the house
and 149 animals were moved out, 3 households in tents that month and none a
year on. Its town at year 30: 983 animals, 794 in poverty, 116 modest carrying
17% of the R tax, 73 affluent carrying 30%; the treasury §1,444 — the list's
upkeep is the town's whole surplus, and with `--tax 1,1,1` (the same town, no
class tax) it ends at −§46,983: the progressive tax is what pays for the list.
`--at 5 --clear` — carved into the FULL block at year 5, the tenements hers
and full: month 66, the Fangleys (7 wolves), 158 moved out, 7 households in
tents then and none a year on; 194 affluent carrying 53% of the R tax;
−§3,974. The PLANNED quarter (the housing round it repainted Low): month 28
(the shop again, 25 months), the Tabbss (4 cats), 31 moved out; 33 affluent;
−§3,164. `--bare` (the four buildings and a park, a control): NONE ROSE in
thirty years — the Large Park, the police and the fire cover wanting every
month — and 457 modest carrying 60% of the tax, §54,214. Justice, four seeds
of `--dense` with the mayor's own stations: mansions on 3 of 4 seeds (months
30, 21 and 33), 364 animals moved out; two files from affluent addresses,
both killings, both cleared, both the hall; a mansion was never a hot lot
(crime at most 11 — the police cover is on the list). For the record, under
the POINTS ladder the same graft raised mansions in the dense block in months
10 and 27 and, carved in at year 5, one in month 63 (156 moved out); under the
GATES, none ever. The six published rigs are byte-identical: without culture
and a park nobody leaves poverty.

**Not built, said out loud.** The MODEST list is the proposal's default
(culture in reach and a park within five) — the owner has not ruled on it.
"In range" for the police and the fire station is read as their COVER (the
15×15 round the footprint); if the owner meant tiles, a radius like the park's
is one item away. The affluent "kept" look on ordinary buildings; shops as
affluent victims (shops have no owners yet); a class weight in the C valve;
the species-skinned mansion set; a progressive-tax OPTION switch (the
multipliers are always on). Open: MANSION_P 0.25 against the shop that binds
for two years; a mansion rises on EMPTY chalk the month the last item lands;
the centre bottleneck (a first theft from the affluent needs a centre bed)
stands whenever such a file exists.

## 10. Goals and pacing

- **Milestones** (plaque + advisor line, never a fail state): hamlet 50,
  village 200, town 500, city 1,000, metropolis 2,000.
- **The yearly report card** (every January): population, approval,
  native-born share, unemployment, net §/yr, species histogram, **Zoo City
  index** = H (cross-species friendship share), and the city-character line
  from the top-2 species ("a beaver mill-town with a fox problem"). Two
  mayors with the same seed can compare.
- **January advisor lines** (Micropolis SendMessages generalised): need
  R/C/I; need roads (2·lots > roads); taxes above n+3; the citizens want a
  Zoo (P ≥ 800 and no zoo); pollution > 40; cash < 0; "your city outgrew its
  rate" when the neutral line crosses a rate.
- Visible change at ×1: with SPROUT_P 0.25 a fresh 6×6 block shows a new
  building every ~1.5 s; arrivals walk in every tick while V_R > 0.

---

## 11. Zoning UX (`js/tools.js`, `js/palette.js`, `js/input.js`, `js/ui.js`)

The **Build** toolbox starts with **Inspect**, **Bulldoze** and six categories.
Opening a category gives it the full sidebar and starts at the first item.
Only the tool list scrolls. The **All tools** header or `Esc` within the
toolbox returns to the index without changing the active tool. Selecting
a tool by shortcut reveals it in its category.
`BUILD_MENUS` in `js/tools.js` defines the section order. The tool registry
supplies the keyboard reference (`?`) and the input bindings.

1. **Land & zoning** contains Grass, Dirt, Concrete, Tree, Residential,
   Commercial, Industrial, Farm, Meat market and Grand meat market.
2. **Roads & transport** contains Walking path, Plaza, Road, Rail, Ground station,
   Elevated rail, Elevated station, Rail yard, Commercial rail yard and
   Passenger station.
3. **Parks & parking** contains Resident spot, Resident strip, Resident lot, Public lot,
   Public strip, Plaza, Tree, Bench, Flower bed, Fountain, Park, Large park, Pond, Deco fountain and Wall.
4. **Culture** contains Library, University, Gallery, Amphitheater,
   Governor’s Mansion, Cemetery and The Great Work.
5. **Water & power** contains Well, Water pump, Coal plant, Oil plant,
   Wind turbine, Solar farm and Nuclear plant.
6. **Infrastructure** contains Police, Fire station, Doctor’s office,
   Hospital, Camera, Zoo, Pacification, Dump, Garbage depot, Delivery depot,
   Warehouse and the police actions Interview and Collect.

Both Tree entries select the same tool (`9`). The Residential (`1`),
Commercial (`2`) and Industrial (`3`) tools each offer Light and Heavy.
Their number keys retain the current density. The toolbar retains the
density control (`H`) and the Use checklist (`U`).

The top bar holds the treasury, yearly balance, residents, approval, Zoo City
index, simulation date, speed, pause, news, save and menu. On narrower screens
the full Budget and Census reports retain the extra metrics. The map bar holds
the panel switches, density, Use, undo, map layers, dusk and zoom controls.
The active tool and live price stay below the map. Load and New game are in
Menu. The existing command keys still work, including `N`, `L` and `Ctrl+S`.
WASD and the arrows only pan the map; the news reader steps on arrows, never
WASD. A focused form control owns its editing keys, so Space cannot both
activate a button and pause the city. The `O` overlay cycle is off → LV →
pollution → crime (an open file is a ring) → dread → use (rust predator-only,
teal prey-only) → **access** → score → cameras → knowledge → culture → health. Access paints `siteRoadDist` (§6c) —
the number the RULE reads, not the tile's own — in five bands. The road
is untinted. Six shades from sand to violet mark distances one through six. Rust
marks an unserved site. Like every overlay it is
painted on the GROUND, so a building hides its own tile's band.

- **Zones, trees, bulldoze:** rectangle drag; live cost in the strip
  ("R ×36 = §180"); an unaffordable drag draws the refused hatch and does
  nothing on release; water, roads and civics skipped; trees inside a zone
  drag are felled at §4 each (LV warning in the card). **One undo step** (`Backspace` or `Ctrl+Z`) restores the last op's tiles and
  refunds it — tiles, never people: a bulldoze that turned animals out is
  not undoable (the strip warns before you release), and a road laid over
  empty chalk says how many lots it replaced.
- **Road:** L-drag, horizontal leg then vertical; Shift = straight; over
  water = bridge §40. Auto-join by the 4-bit N/E/S/W mask into 16 tiles;
  busy variant when traffic > 40.
- **Park 1×1 §150, Large Park 3×3 §2,500, Zoo prison 3×3 §2,500, Meat market 3×3 §12, Grand meat market 9×9 §600** use a red ghost when
  blocked. A zone-M drag is refused: "meat is no longer zoned — place a Meat market (4)".
- **Density** (`H`) toggles the zoning brush. Light sets `maxTier = 1`
  and Heavy sets `maxTier = 3`. The chalk shows an inner diamond for
  high density. With either market selected, `H` switches between the Light
  3×3 shop (3 to 27 jobs) and the Heavy 9×9 Grand market (27 to 180 jobs,
  from Chapter 5). The price and placement preview change together.
- **Hover card** (always live; click pins):
  ```
  (23,41) R High  tier 2  occ 8/10  ▲ growing (V_R +0.31 + local +0.12 = +0.43, p 4.3%/mo)
  LV 62  Pol 14  road 1  traffic 12
  the Burrowes family (4 rabbits) · the Shelby household (tortoise, 2 owls)
  WHY NOT: —                      ← or: no road within 6 / smog 71 > 60 / demand −0.24 (R 12% vs neutral 8.2%) / capacity reached — build a park or a Large Park
  ```
- **Demand bars** show V_R, V_C and V_I from −1 to +1 with a centre line,
  tax tick and residential cap marker.
- **Reports** opens Overview, Budget, Census, Governance, News and Rules.
  Overview shows the city and chapter goals where applicable. Budget keeps
  tax controls and annual totals above expandable accounts. Census includes
  starred people, the population, services, species and yearly reports.
  Governance groups each policy with its current value and enactment controls.
  News follows the most recent 120 dispatches unless scrolled up (§11b).
  Rules groups live equations by subject. Scrolling and open sections survive
  monthly refreshes. Pinning a lot or citizen expands the inspector.
- **Zots** above a lot that wants to grow but cannot: no road, smog, no job,
  no demand.
- **The title screen** (`js/title.js`): the owner's painting
  (`img/titlescreen.png`, 1424×848, centre 32% / cover) sits behind a
  cream and gold masthead and a dark green menu. New game, Load and Options
  are available immediately. Continue and Save appear for an active city.
  The forms use the
  new-city dialog's own builders (`foundForm`, `savesPanel` in `ui.js`) so
  `N` and the title never drift apart. LOAD and SAVE are two entries to the
  same panel (`L` focuses the slot list; `Ctrl+S` focuses the save-as name). It
  stands at boot over whatever boot resumed — CONTINUE names the slot, and the "paused; Space
  resumes" flash fires when the map is actually seen — and returns on `Esc`
  (a drag or a pinned card is cleared first) or the strip's `menu`. Under
  it the clock is stopped (`modalOpen()` counts it) and the map is not
  drawn; a flash sent while it stands lands on its note line and is
  re-flashed on the map when it closes. A fresh default map behind it is
  not in play until NEW GAME founds one (`app.entered`): CONTINUE and SAVE
  stay off and no autosave of an untouched map can shadow a real city.
  OPTIONS: the cheat switch (§8) and the per-city no-disasters toggle (the
  same `toggle` op the found form uses).
- **Screen layout.** The map fills the space between collapsible sidebars.
  Reports becomes a drawer below 1000 px and the toolbox below 720 px.
  `renderer.resize()` reads the canvas’s actual post-layout box. The camera
  stops at ¼×, ½×, 1×, 2×, 3× and 4×. Fit scales the whole diamond to the
  available space and follows sidebar and window changes. The scale button
  and Home switch between Fit and the previous camera. Selecting a tile
  in Fit centers it at 1× without applying the active tool. The overview
  map in `js/atlas.js` uses the same projection, accepts clicks and drags,
  and tracks the camera.
- **Orientation.** The camera holds a clockwise quarter-turn count.
  `js/iso/rotation.js` maps tile centers, square footprints and continuous
  points into the view and back. Rotation preserves the location under
  the screen center and the saved return point from Fit. The minimap and
  compass follow it. Saved tiles, operations and transport routes keep
  world coordinates. Shift + comma and Shift + period turn the map.
  The compass restores the original view. `js/art/building-view.js` turns
  the building solids before rasterization, including their stamped props,
  service elevations and roof details. Depth and shadows use the new view.
- **Greenery previews.** `js/greenery.js` computes the direct land-value
  bonus in world coordinates from an accepted site or an inspected tree
  or park. Tree drags combine adjacent sources. Park reach uses the same
  wall and tunnel traversal as the simulation, seeded by every footprint
  tile. The teal outline and gold site follow the map orientation.
  Choosing a manual map layer suppresses the automatic preview.
  For trees the same eight neighbors also mark sighting tiles. A byte per
  tile records the number of adjacent trees. Play edits update neighboring
  counts immediately, including undo and disaster damage. Bulk terrain
  changes reconcile during the existing nature calculation for land value.
  The park card separates current visitors from people walking there.
  A visitor's name opens their resident card. The Park visit meter
  shows progress during a stay, then the remaining personal mood bonus.

---

## 11c. Citizen Inspect (`js/follow.js`, `js/input.js`, `js/ui.js`)

Inspect binds to a stable citizen id, never to the temporary walker picture.
`pinTarget(world, walkers, id)` is DOM-free and read-only: a visible walker is
`walking`, a resident between walks is `home`, custody, a market pen, bear
winter and an unsettled citizen are `away`, and a removed citizen is `gone` at
the last recorded home with the archive epitaph. Duplicate walker inputs use a
stable semantic order. Clicking a walker or a linked name pins that citizen;
clicking bare land still pins the lot; Esc, world replacement, or the next
selection clears the prior pin. The existing canvas thought bubbles remain
screen-space pop-outs beside walkers and still appear only under Inspect.
When a linked name is clicked in the side card, its walking citizen alone
keeps that in-world pop-out even while the pointer is over the card.

The citizen card paints the stable 16×16 portrait through
`render.paintPortrait`, then shows name/species/age, household, home, job,
mood, current state/activity, the exact `needOf` want with `voice.line` and its
`ACT` remedy, linked living friends, and the latest four `lifeLines`; a native
`details` disclosure reveals earlier retained chapters without rebuilding
inside a tick. House cards link every resident and show the household's leading
need. The Census recent memorial links each trailing-year death to its record.
If the citizen later dies or departs, the same pinned id becomes a
permanent civic-record card rather than disappearing.

---

### Favourites and camera follow

Citizen cards and Census → Starred residents provide Star and Follow buttons. Favourites
persist in `zoo.pref.stars`, keyed by city name and seed; they are excluded from
city exports and simulation identity. Archived or unavailable IDs remain removable,
including when loading an earlier checkpoint. Recorded `world.lifeEvents` for
starred citizens produce personal UI toasts, without creating news rows. This does
not promise notifications for every death: only events on that biography bus.

Follow uses the real walker when visible and its stable citizen location otherwise.
The display sampler attends that citizen first. Camera motion normally approaches
at four tiles/second, with catch-up keeping fast rail targets within three tiles
before map-edge clamping. Pause/modal freezes camera movement. Drag, pan, map
selection, a build tool, death/departure or world replacement cancels following;
explicit Stop retains the pinned card. Existing F (fire) and WASD keys are unchanged.

## 11b. The news (`js/news.js`; the News tab and the strip button in `ui.js`)

The owner: *"i'd like a news button, something where you can read the updates
that pop up on the screen in a sequential order."*

- **Why it was needed.** Measured over four seeds × 30 years, same layout:
  **74–84% of a city's dispatches never popped up at all.** Only
  `TICKER_FLASH` lines do, and they are 16–26% of the log; the rest lived
  only in a buried, newest-first tab. Separately `flash()` OVERWROTE itself —
  a month with four headlines showed the last — which is a real fault but a
  rare one, about one headline lost per thirty city-years in a scripted town.
  Expect it to matter in a crime-heavy city, where the sentence table can put
  SOLD, TAKEN IN and CELLS in one month. (handoff §13 has the table.)
- **One feed.** `newsRows(world)` is the single implementation (§0.6): it is
  `world.events.log` read where it lies, plus the reading — the month's
  label and which chip a row answers to — and no positional field at all, so
  nobody is tempted back into naming a row by its index. It is capped where
  the city caps it: `tick.js` keeps the last 400 lines and `save.js` the last
  200, so a long city's founding years are GONE, not hidden.
  Nothing is accumulated beside it, so a live session and
  the same city reloaded are the same document. The panel used to keep a
  second copy AND synthesize a yearly REPORT line out of `world.history` on
  load — a line the advisor already logs (tick.js) — so **every loaded city
  printed each year twice**, with two different net figures because the two
  were computed from different books. There is one narrator, and it is the
  richer one: the line the city actually said at the time.
- **A row's name is its words, never its place**: old/plain rows retain
  `keyOf(r) = t.fnv32(text)`; a named row adds its stable story id and sorted
  `who` ids to that hash. Thus two different citizens with identical printed
  obituaries do not share a read mark. The 400/200 cap may cut a month in
  half without rebinding either kind of row.
  tick.js caps the log at 400 and save.js keeps 200, so a roll can cut a
  month in half; a positional name would come back bound to its neighbour
  and every read mark in that month would point at the wrong dispatch.
- **The read mark is a SET of names in `zoo.pref`.news[city]** — this
  BROWSER's, never the city's; the sim must not know it exists (§0.4, the
  law the cheat obeys the other way round: a cheat is an op because it
  changes the city; being caught up on the news changes nothing). A set, not
  a high-water mark: under a filter you skip stories on purpose, and a
  high-water mark would swallow every one you stepped over. Pruned to the
  live feed on every write — 177 dispatches cost 2.6 KB. First sight of a
  city in a browser starts you CAUGHT UP: a loaded 40-year city must not
  open with a badge of 300 things you lived through.
- **The reader** (`R`, or the strip's `news`): the feed oldest first, a
  cursor stepped with ← → and ↑ ↓, PgUp/PgDn by ten, Home/End,
  `mark all read`, and seven chips: news (every dispatch but crime and
  weddings, `news.js` `inNews`) · headlines (only what popped up over the
  map, `TICKER_FLASH`) · trouble (`TICKER_BAD`) · good (`TICKER_GOOD`) ·
  people (rows carrying a nonempty `who`) — the four inside the news — · crime
  (the police blotter, its own section — below) · weddings (theirs — below).
  It opens on news. WASD belongs only to map movement
  and is swallowed while the modal reader stands (Part P).
  It opens on the FIRST UNREAD — and opening MARKS that row read, so the badge
  drops by one the moment you look. A row is read when the cursor LANDS on it,
  never when it is stepped over, which is why the mark is a set and not a
  high-water line. `Esc`, `R` again, the `×`, or a click on the scrim closes
  it; the clock is stopped while it stands (`modalOpen()` counts it, like the
  title and the choice card).
- **The strip button** carries the NEWS section's unread count (the crime
  and the weddings keep their own, in the reader's head and the button's
  tooltip) and goes
  ink-filled while any stands — the same "this is on" that pause / overlay / zoom use.
- **The News tab** (was Log) is the glance at the same feed: the last 120 of
  the news section, chronological, and a line each counting the crime and the
  weddings. It opens scrolled to the newest and follows it, unless you
  have scrolled up to read — then it stays where you put it.
- **A month's run of flashes queues** (`flashRun`): 2.6 s for one, 1.5 s each
  for a run, labelled `(2/6)`, five at most and then `+N more this month — R
  opens the news`. A flash the player caused (a refused op, a save, an undo) preempts
  the run: feedback on what you just did wins.
- **Crime is its own section** (the owner, 2026-09-26: *"crime should be its
  own news section, that way it doesnt flood the other news"*). Measured on a
  policed 30-year town — stations, a centre, a Zoo prison, the meat trade
  prohibited from year 10 — crime was 32–35% of the feed and 18–21 of its
  22–23 pop-ups a year: every arrest writes a CELLS line and a RELEASED line,
  and both were headlines. A row is in the NEWS or the CRIME section by one
  column of the news roster (`events.js` `TICKER_CRIME`, `CRIME_LEADS`):
  every crime and every step the police and the courts take about one —
  HEIST, RAID, KILLING, BURGLARY, SOLD, CELLS, TAKEN IN, HOME, RELEASED,
  EXONERATED, COLD and the burglary's closing file, IDENTIFIED, CASE WAITING,
  INTERVIEW, COLLECT — and THE STREET, the trade the police stop. The meat
  trade's own lines (EMPTY HOOKS, THE MARKET, BOUGHT, THE PEN) are commerce
  and stay in the news. The first five chips hold no crime, the last all of
  it; the badge counts the news. A month's crime pops up ONCE at most, after
  the news (`news.js` `monthFlashes`): the line itself when there is one,
  else `CRIME — N dispatches this month: KILLING, CELLS ×2, …` in the
  roster's order — presentation only, never logged. The policed towns'
  pop-ups went from 21.5–23.2 a year to 10.6–11.0 (crime 18.1–20.5 →
  7.6–8.0); a quiet town's did not move. The sim only publishes the column:
  it never names the reader (the check that says so caught a comment).
- **Weddings are a section too** (the owner, 2026-09-27: *"lets give
  weddings their own tab"*). With the blotter out of the news, the WEDDING
  line (§7.2) was most of what was left of a policed town's: 794 of 1,334
  news rows over 30 years on seed 7 (59.5%), 920 of 1,373 on seed 3 (67.0%);
  27–44% in newsprobe's towns. It is a section by the same roster column
  (`events.js` `TICKER_WEDDING`), so the first five chips hold no weddings
  and the seventh all of them; the badge does not count them, and the News
  tab counts them under the news. That is the whole change, because a
  WEDDING has never popped up: the roster had no row for it, so
  `TICKER_FLASH` never matched it, though story.js offers it and §7.2 said
  it flashed. It still does not — none of the 3,327 wedding lines six
  30-year towns wrote reached a pop-up, before or after — and whether it
  should (once a month, as crime's summary does) is the owner's call. The
  policed towns' news fell from 44.5–45.8 dispatches a year to 15.1–18.0,
  and the people share of it from 69–77% to 23–30%. A section with no rows
  is a regex that matches NOTHING (`prefixRx`): `^(?:)` would match every
  line, and a one-row section mistyped would have swallowed the feed.
- **People stories (Part F).** `storyTick`, after justice, is the sole bridge
  from this month's `lifeEvents` to named news rows. Three distinct
  `LOST_FRIEND` witnesses produce one obituary for a natural death or
  killing; sale/slaughter do not. Two parent `LITTER(1)` entries are two
  witnesses to the sim's one ordinary cub and produce no false “litter of
  two”; a declared `LITTER(n>=2)` is coalesced by household using `max(n)`,
  never a sum. The centenary plaque remains gameplay in `events.js`, while
  its one dispatch is written here. Rows save sorted stable `who` ids.
- **Named reports and links.** January recomputes `census.notables` after
  deaths/removals, then REPORT names the current oldest resident and largest
  household. Every rendered name is a real button created with `textContent`:
  it marks that row read, pins the durable citizen id, centres the home (or a
  gone citizen's last home), opens C's card/epitaph, and closes the reader.
  `who` is deliberately editorial—it is what puts a row under People.
  Existing operational rows such as KILLING, BURGLARY, arrest/release, HEIST,
  SKUNK INCIDENT, RAID, BOUGHT and THE PEN save the same ids as `links`: their
  printed citizens are clickable without turning two-thirds of an event-heavy
  paper into the People section.
  `NEWS_ROSTER` generates the primary trouble/good and flash regexes, so a
  roster card cannot silently miss every chip. Ordinary people stories never
  interrupt play; only the structurally tagged `OBITUARY 100 —` flashes (the
  WEDDING never has — above).
- **Budget and neutrality.** `newsprobe` retains all emitted rows beyond the
  live cap. Over seeds 7/3/5/11 × 30 years, people rows were 59/990 (6.0%),
  71/1,104 (6.4%), 53/345 (15.4%) and 62/1,111 (5.6%); every id resolved and
  survived the saved tail. Seed 7's 30-year normal hash moved
  `e2352679 → 771239e1`; `stateHashNoNews` stayed exactly `7efe937b`, proving
  that the newspaper is the only simulation-identity difference. Since the
  crime section the budget reads people against the NEWS section: 52.4 /
  42.3 / 56.4 / 33.3% over the same seeds (2026-09-26) — over 40% on three.
  The cause is the WEDDING story (`1e9d983`, 2026-09-07; 274 of seed 7's 808
  rows), not the section, which only stopped the blotter diluting it. Since
  the weddings took their own section (2026-09-27) the budget is met again:
  21.8 / 14.2 / 22.1 / 9.0%, the four no-news hashes unmoved.

---

## 12. Art (`js/art/*`)

### 12.1 Palette — cool shadows and warm highlights
| ramp | keys | hex |
|---|---|---|
| grass | m n o p | #3B4A22 #55672D #74863C #96A551 |
| canopy | a b c d e | #1E2A1C #2F4526 #47632F #6B8A3E #9DB255 |
| earth | q r s t u | #3A2A1C #57402A #7A5C3C #9E7D52 #C0A176 |
| water (cycled) | F G H I J K | #122E38 #1A3F4A #23515A #2F6168 #3C7274 #4B807F |
| asphalt | 1 2 3 4 | #2A2C33 #43464F #5C606B #8A8E99 |
| brick (R) | ! @ # $ | #4A2620 #7A3A2E #A8563F #D08A6A |
| concrete (C, civic) | % ^ & * ( | #3F4650 #5B6470 #7C8794 #A3ADB8 #CBD3DA |
| rust (I) | { } [ ] | #4A3214 #7A5420 #A87A2E #D0A756 |
| slate (roofs) | < > ? | #23262B #3D4148 #5A5F68 |
| fur-warm | w x y z | #4A2E1A #8A5A34 #C48D5C #EBC9A0 |
| fur-cool | W X Y Z | #3A3D45 #6E7380 #A6ABB5 #E4E6EA |
| olive (tortoise) | f g h i | #2A2E1B #45492A #62663A #8A8B52 |
| tile | B C D E | #46261C #6E3A24 #9C552F #C47A45 |
| timber | L M N O | #3D352C #5E5344 #85775F #AE9E82 |
| fabric | P Q R S | #4C443C #71665A #9C8F7E #C8BCA8 |
| limestone | T U V v | #504036 #967758 #D9B786 #FFE6B1 |
| verdigris | j k l &#124; | #193637 #28534F #448278 #81B2A0 |
| blue steel | _ : &#59; / | #1C2B36 #324656 #536C7C #849DAD |
| wine | , ) ~ &#96; | #442631 #723444 #A3454A #DE8570 |
| accents | 5 zone-R #B8C860 · 6 zone-C #3C6E8A · 7 zone-I #A88A2E · 8 fire #E8742A · 9 flame #F2C14E · 0 zot red #C8414A · + eye/shadow #2A2620 · = glass #7FA8C4 · - lit window #E9C158 |

grass mid is LIGHTER than canopy mid (trees read dark against ground) — the
Glades law, kept.

### 12.2 Buildings — box solids per zone and tier

Each tile is 16 world units wide. The following table describes the base masses
before `js/art/district.js` applies the exterior and `js/art/yards.js` fits the
building on the lot. The 54 standard single-tile plans each have three
elevations, selected by a stable hash of the address and variant byte. This
preserves the shop type and orientation. Owners can see occupancy and wear
change without the building changing style.

Cottages and walk-ups have the deepest gardens. Factory yards leave paved
access between workshops. Taller buildings use progressively more of the lot.
Shops keep their street frontage. These adjustments precede projection, shadow
generation and the search for clear positions for the species marks.
The simulation footprint is unchanged.

| zone | tier 1 | tier 2 | tier 3 |
|---|---|---|---|
| R (brick + terracotta roof, T2.2) | cottage 11×10×8 + hipped roof (two stepped boxes) + chimney 2×2×4 | 2-storey: ground floor 13×13×8, upper storey 10.5×10.5×8 set 2.5 back from both street faces under its hip, a terracotta porch roof in two courses round them (T3.2) | apartment: two storeys 14×14×16, then an L of two storeys round the back with the front corner an 8×8 terrace — balustrade, planter — balcony strips (T3.2) |
| C (concrete + glass) | **the shop pool** (§12.2d): eleven small businesses by the tile's variant byte; kind 0 the corner shop 13×11×10 + awning box (accent) | store: a glass shop floor 13.5×13.5×8 under a canvas awning on both street faces (stopping short of the door), two storeys of glass-strip rows 11.5×11.5×14 set 2 back (T3.2) | tower: a lobby podium 14×14×12, the shaft 10.5×10.5×36 set 3 back from both street faces, a roof stack (T3.2) |
| I (rust) | shed 14×11×8 + chimney 2×2×14 | factory 14×14×14 + 2 chimneys + sawtooth | works 15×15×20 + chimney 3×3×34 + tank |
Civics: park (low plinth 16×16×1 + 2 tree stamps + bench box), zoo 2×2
(fence boxes on 4 sides, gate box, 3 canopy clumps, a hut box). Overlays:
scaffold (1), fire (2 frames), flood (1), rubble (earth-ramp ground). Six
plans per original family: the first mirrored pair plus four authored plans
(§12.2e; `building-plans.js`), chosen by `variant % 6`. The first pair of the
R and C tier-2 and tier-3 families were one box with a lid until T3.2 stepped
them back — `tools/massprobe.mjs` measures it. Occupancy lights and
majority-species stamps identify the people in the building without changing
its zone ramp.

### 12.2b The blocks — box solids per zone × side (`js/art/blocks.js`; 2×2 plans a, b ∈ [0, 32], 3×3 [0, 48])
| zone | 2×2 | 3×3 |
|---|---|---|
| R | **terrace court** — two three-storey brick wings in an L round a courtyard: a round tree, a bench, path stones, a brick garden wall with gate gaps, a dormer, a chimney each wing | **the towers** — a U of five-storey blocks round a garden with a fountain and two trees; a stair tower a storey taller with a lamp; balcony strips; the garden wall with a wide gate |
| C | **arcade** — a two-storey glass-fronted hall, a glazed pavilion on its roof carrying a clock tower with a white face and a lamp, a colonnade along its front (five posts, a slab, canvas awnings between) | **emporium** — a department store in three setbacks: glass ground floor with awnings on both faces, window bands, a roof sign with lit letters on a bracket, a corner entrance under a canopy, a paved forecourt with two trees and a bench |
| I | **mill** — a long rust shed under a sawtooth roof, a tall brick stack, a water tank on legs, a two-step loading dock, a stack of crates | **foundry** — two sheds (sawtooth · lantern roof), a conveyor bridge between them, three stacks of three heights, a gantry across the yard, a coal heap, a loading apron |

Built from buildings.js's `KIT` (the same ramps, skins, grains, `walled`,
`flipPlan`) so a block reads as its zone; hub at the footprint's centre;
variant 1 the plan and its stamps mirrored across a = b. The footprint
gate holds (every box in [0, 16·side]²) and the ray audit (§13) runs over
all of them — twelve original plans now: zone 4's four (the abattoir and the
meat exchange) and its stock courts were retired on 2026-09-26, when meat
became a placed market (§12.2g). `art.building(zone, tier, variant, side, theme)` — side 2 | 3
returns the block, tier ignored; theme > 0 with side 3 returns that
landmark (§12.2c); until blocks.js registers, a block draws its zone's
tier-3 lot (a wrong picture, never a throw), and an unregistered theme
draws the zone's plain 3×3.

### 12.2c The landmarks — eleven 3×3s, one per roster row (`js/art/landmarks.js`; §3c has the table)

Each is its zone's block with the species' composition on top, built from
buildings.js's `KIT` and blocks.js's `BLOCK_KIT` (the eight families'
helpers: `hipRoof`, `chimney`, `pen`, `sawtooth`, `tank`, `bench`,
`fountain`, `van`, `family`) plus this file's own: still WATER (a pond, a
pool, a trough — the water ramp's middle keys, held still), MUD, COBBLE, a
whitewash (the concrete ramp without its darkest rung), rubble stone, log
courses (`logSkin`: three-unit courses with a dark seam), timber framing
(`framed`: plaster between studs), a round hole (`inRound`), a lamp, a
hive, a bin, a crate, a log, a stepped pyramid cap, a beehive kiln. Nothing
draws a face: the species is in what the animals BUILT. Two variants each
(mirrored), tags `building block <zone> landmark`, names
`<Z>3x3-<key>-<v>`; the footprint gate, the ray audit and the hi-res set
cover all twenty-two. `sheet-landmarks.png` is the contact sheet (roster
order, four to a row).

### 12.2d The shop pool — a tier-1 C lot is one of eleven small businesses (`js/sim/shops.js`, `js/art/shops.js`; session 13, 2026-09-03)

The owner: *"unique low density shops would be a good target."* A Low C
lot stays at tier 1 for good, and every one drew the corner shop. Now the
KIND is a function of the tile's `variant` byte — the per-tile random the
world was founded with, already saved and hashed: `variant & 1` is the
mirror of each specialist shop, `variant >> 1` (0..127) picks the kind, so a street
of low shops is a bakery, a bookshop, a barber, a florist, a pub … the same
ones every time the town is loaded, and NOTHING in the sim changes — no
state, no RNG, every town hashes as it did. Kind 0 is the corner shop, now four plans by `variant & 3` (§12.2e);
the first two are the shop the tier drew before: an old save keeps about one shop in eleven unchanged and
the rest become what they were always going to be. (SimCity 2000's low
commercial: one lot, many small businesses, the pick by position.)

| kind | shop | the tell at 1× |
|---|---|---|
| 0 | corner shop | the plain concrete shop, blue awning |
| 1 | bakery | brick, a round window, the oven's stack, gold-and-white awning, a rack of loaves |
| 2 | greengrocer | a green awning over crates of produce on the step |
| 3 | fishmonger | whitewash over a blue tiled dado, sea-and-white awning, a slab of ice on the counter, a barrel |
| 4 | bookshop | tall and narrow, two storeys, a timber shopfront with a bay window, a lamp on a bracket |
| 5 | barber | salmon-and-white awning, the striped pole, a bench for the queue |
| 6 | florist | a glass conservatory on the front, flower boxes, a green awning |
| 7 | tea room | a cottage with a bay window and a chimney, a porch, two tables with parasols |
| 8 | pub | brick below, timber-framed above, a dormer, the hanging sign, lamps, barrels |
| 9 | ironmonger | rust-ribbed, a ladder against the end wall, buckets, a sign slab |
| 10 | clockmaker | a clock tower on the roof, the face to the street, a lamp on its cap |

Ten new solids × two mirrored variants on the corner shop's footprint
(the door on the side face, END glass on the end, the awning off the lit
face), through `buildings.js`'s `KIT` and `blocks.js`'s `BLOCK_KIT`; the
footprint gate holds for every box (four props that reached b = 16.2 on
the first pass were pulled inside) and the hi-res set twins each.
`art.building(2, 1, variant)` takes the WHOLE byte (render.js passes it
for every lot; every other family still masks `& 1`). WHO KEEPS IT is not
state either: `shops.shopOf` reads `world.majority` (the staff's plurality
species, derived every tick) and the card reads *"tier 1 bookshop — the
Slyfields' bookshop (fox) — tall and narrow, …"*, or *"a bookshop,
nobody's yet"*. `sheet-shops.png` is the contact sheet.

### 12.2e Building character — People E (2026-09-05)

The twelve original R/C/I/M tier families have four pairwise-distinct plans.
Variants 2 and 3 are authored box arrangements in `building-plans.js`, not
mirrors: porches, bays, mansards, balconies and roof gardens; kiosks, clock
fronts, arcades and stepped/twin towers; open sheds, kilns, conveyors, cooling
towers and gantries; hook rails, tiled fronts and chimney halls. The old C3
mirror pair was accidentally symmetric; its roof stack now stands off-axis.
The existing saved variant byte selects `& 3`. The specialist shop-kind
mapping is unchanged: only kind 0 uses four plans, the other ten keep their
mirrored pair. Blocks and landmarks retain their authored paired plans.

All 106 unique building/retail/block/landmark sprites share occupancy lighting
and species marks through `art.building(..., {lit, majority, seed})`.
R fill is occupants/capacity; C/I/M fill is staff/jobs. The renderer reads
the simulation's existing counts and capacities, clamps `floor(4 * fill)`
to 0..3, and never writes them. Each explicitly tagged glass skin changes a
stable subset of its window cells to palette key `-`. Four stable phases
derive from the tile index; the pattern uses world coordinates at both
resolutions. Increasing fill never extinguishes an already lit window.
Painted blue awnings, ice, water and the fishmonger's blue tiles stay unlit.

`art.mark(species)` returns one unique 6×6 stamp for each of the fourteen
species. Each solid recipe records its own wall and roof socket after
mirroring. Socket selection tests candidate wall/roof points against the
solid's depth buffer, so a porch or bay cannot conceal the stamp. R uses
the wall socket and C/I/M the roof; the existing derived `world.majority`
selects residents or staff. Empty lots have no mark. The same description
reaches Inspect through `lotReport.mark`: “a warren door — rabbits live here”.
The marks are small fixtures, not lettering or a replacement of zone colours.

Appearance recipes are cached by base plan, light level, species and phase,
then rerasterised by the existing hi-res path at zoom 2. They are dynamic
building sprites; no ground invalidation or save-format change is needed.
The canonical suite checks all plans at both resolutions, mark visibility
and bounds, monotone glass pixels, cache identity, vacancy and resident/staff
descriptions, and thirty-year display-on/off simulation equality. The sheets
are `sheet-buildings.png`, `sheet-marks.png`, `sheet-building-lights.png`;
`people-e-before.png` / `people-e-after.png` show the same seed-7 June 2020.
Building age now uses saved Uint32 `world.since`: construction/expansion tick
plus one; zero means empty or unknown. A tier increase or changed block footprint
resets the date; ordinary tier decline preserves it. Demolition clears it and undo
restores it. Old exports and invalid dates start observation at the load tick,
without invented history. The array participates in the canonical saved-state hash.
After 180 months ivy recolours solid facade cells; after 300 months roof patches
appear on elevated roof faces (above eight world-height units). Ground lawns,
paths and low platforms retain their colours; neither stage changes geometry,
glazing, species stamps or simulation rules. Inspect shows years since construction
or expansion. `node tools/wear-sheet.mjs` regenerates the three-stage sheet.

### 12.2f Civic campuses and artwork

Fire, police, pacification, Large Park and Zoo use 3×3 footprints and
art.civic(kind, 3). Large Park preserves the garden design and recreation
benefits; Zoo uses a separate barred prison design and provides custody.
Measure up to six tiles from any footprint edge to the nearest street.
Direct contact with a paved path or a parking facility also qualifies
for placement. Bare concrete and dirt paths cannot serve as that frontage.
Vehicle routes still require real roads. Parks are exempt. One anchor owns every tile, job and bill.
Inspect, demolition, undo, road access and drawing resolve any part to it.
Save metadata preserves old 1×1 stations and 2×2 gardens without expansion.
Old garden civic IDs remain Large Park IDs. See docs/ART-CIVICS-3X3.md and
docs/HANDOFF-CIVIC-CAMPUSES-2026-09-05.md for migration and verification.

### 12.2g The meat market — seven stages (`js/art/market.js`; 2026-09-26)

A market's sprites are its GROWTH, one per stage (`art.civic("market", 3, stage)`; the renderer passes the anchor's
tier), and every stage is the one before with something added. The plan under all seven: flags inside a low brick
wall, the gate in the middle of the front (+ty) between two stone-capped piers, the sign on its post beside it, and nine
sawdust pitches on MARKET_STALL_ORDER's tiles — the tiles the sim smells from.

| stage | jobs | what stands |
|---|---:|---|
| 0 | 0 | the site: the yard, the wall, the gate and the nine empty pitches — also the placement ghost |
| 1 · 2 · 3 | 3 · 9 · 18 | one stall facing the gate; the front row; six and a barrow |
| 4 | 27 | the full square: nine stalls, a second barrow, crates by the gate |
| 5 | 72 | a glazed hall and clock over the back two rows, with the front row still outdoors |
| 6 | 180 | a windowless cold store out of the hall's back corner, its chimney, and the loading yard on the front-right pitch: the dock, the van, two pens |

The nine pitches have different canopy profiles, fabric panels and goods.
The low entrance carries brass scales and lamps. At close range the panel
seams, skylight ribs and shutters use their own detail functions. The stall
order and all seven stage footprints remain unchanged.

### 12.3 Citizens — hand-authored kit, the organic exception
12×20 px adults, 8×12 cubs; facings SE and NE authored, SW/NW mirrored and
re-lit; 2 walk frames + 1 stand. Kit = shared body rows (2 facings × 3
frames × 3 builds) + species head/ears/tail overlays (14 × 2 facings) + cub
body → composed at first use and cached. Elder = one step lighter where the
coat has headroom. Centenary hat = 1 piece. Anchor = feet at the tile centre.

**The coats are the art's** (`COATS` in `js/art/citizens.js`, T4.0,
2026-09-23; they were `fur`/`furShift` columns of the sim's roster, which the
art no longer reads). Every part is authored in the warm keys `w x y z` and
laid over with a `[ramp, shift]` coat at compose time; the composer hands its
later passes the figure in those authoring keys (`CITIZEN_DETAILS.authored`)
so the 2× pass knows fur and edges by what was drawn, not by colour. Fourteen
coats, from ramps the palette already had:

| species | coat | | species | coat |
|---|---|---|---|---|
| rabbit | furWarm +1 — cream | | raccoon | fabric +0 — warm grey |
| mouse | timber +1 — grey-brown | | pig | brick +1 — coral |
| fox | tile +1 — red-orange | | cow | furCool +1 — white (black patches) |
| beaver | furWarm +0 — warm tan | | wolf | fabric +1 — pale grey |
| owl | earth +1 — tawny | | cat | rust +1 — ginger |
| bear | earth +0 — dark brown | | hawk | tile +0 — rufous |
| tortoise | rust +0 — ochre limbs, earth shell | | skunk | timber +0 — dark grey-brown, white stripe |

Four rules hold the table, each a check in `tools/check-animals.mjs`, read
against the table the game wore before as a control in the same run: no two
species share a coat; two figures `tools/zooprobe.mjs` calls close (their
coat-free FORM under twice one animal's stride) never share a ramp; no coat's
shaded look lays one key on the lit and the shaded rung (no shift below 0 —
the pre-T4 dark coats went flat for half their wearers); and no coat's lit rung
is as near a key of the grass or the road as the olive tortoise's was (9.8
ΔE — the coat that vanished). The census histogram paints each species in its
coat.

**The builds are the art's too** (`BUILDS` in `js/art/citizens.js`, T4.2,
2026-09-24). Three bodies, one row plan — the shirt on body rows 0–4, fur
below, the feet on the anchor — so nothing placed by row moves between them:

| build | the body | worn by |
|---|---|---|
| small | narrow, long in the leg | rabbit, mouse, fox, beaver, owl, raccoon, cat, hawk, skunk |
| big | broad at the shoulder, straight to the hip | bear, tortoise, cow, wolf |
| stout | a round barrel on thin short legs, the belly pushed out on the side the figure faces, the back flat so a tail still shows | pig |

Six species wore the big build until T4.2, and four of them could not be told
apart without their fur: the bear and the pig stood 3.5 apart (coat-free FORM,
`tools/zooprobe.mjs`), the beaver and the bear 4.0 — closer than a bear is to
itself mid-stride (5.7) — and the beaver and the pig, in coats too alike to
split, 1.08 strides apart. The pig took the new build; the beaver moved to
small, where facing SE its paddle shows past its legs. Two rules hold the
table, each a check in `tools/check-animals.mjs`, read against the builds
before as a control in the same run (the old bodies drawn by the kit's own
composer): no two figures closer than one animal is to itself mid-stride; and
where two coats are too alike for the eye to split (COAT under the shade
floor), figures at least 1.4 strides apart — the rabbit and the mouse, long
ears against round, the closest such pair the kit already drew as two
animals, stand at 1.48. The bear and the wolf share the big build 1.18
strides apart, in coats twice the shade floor apart.

### 12.3b Looks, portraits and the idle pose

Appearance is cosmetic and derived, never save state. `art.look(citizenId)`
pure-hashes the signed integer id to `{ shade, mark }`, two bits and therefore
four stable looks. Shade 1 moves fur exactly one rung darker; elder lightening
then composes with it and both clamp inside the species ramp. Mark 1 selects
one authored piece, at most 6×6, on the adult/elder composer: rabbit lop ear,
mouse ear notch, fox white tail-tip, beaver pale chest, owl brow tufts, bear
muzzle, tortoise shell scute, raccoon lighter mask, pig cheek spot, cow
Holstein patch, wolf grey saddle, cat tabby stripe, hawk chest bars, or skunk
double stripe. The piece is applied after west-facing re-lighting, then
mirrored into its declared box, so a notch cannot change the light on the
opposite side. Half the elders — shade bit 1 — wear glasses.

In the original body kit, cubs carry no adult motif. All four cub rasters must be
distinct, so their mark bit is resolved as a second **shade-only** treatment:
two local four-pixel groups take opposite authored fur values. It changes no
silhouette, accent, or ramp and survives every walk frame and mirrored facing,
giving four identities without putting a Holstein patch or tail-tip on a cub.
This is the explicit resolution of the draft's “cubs: shade only” / “four
looks of every age differ” conflict.

`art.portrait(species, { age, shade, mark, expression })` returns a cached,
fully palette-keyed 16×16 bust composed from the same authored SE head, coat
map, age marks and look piece that walk the street, fitted to a common eye
line so small heads remain legible. Expression is `glad`, `flat`, or `low`;
its high-contrast eyes and four-pixel mouth shape differ. `render.paintPortrait`
`(canvas, sprite, scale)` expands these small portraits only by
integer nearest-neighbour pixels.

Frame 3 is the non-walking `idle` pose. A walker continuously standing for
more than one second selects it; each species in the base kit has its own pause (among them a
sitting rabbit, head-turning owl, scratching bear, washing cat and withdrawn
tortoise), while its feet keep the same anchor. Every render path — ordinary,
tent, hit-test, carried sack, and the removed predation victim's compact
record — passes the stored look made from that citizen's id.

### 12.3c Street figures and the inspector

The original animal kit supplies the coat, body masks, special hat and
carried equipment. The runtime composer in `js/art/residents.js` dresses
the standing body before the motion pass. Its eight styles and three
fabric combinations come from the citizen ID. The current home class still
selects the charcoal suit. No wardrobe or pose fields are saved.

At close range the new faces use species-specific ears, muzzles, bills,
markings and eyes. The 2× and 4× grids resolve new detail including the
children's faces. The inspector uses the 4× standing figure. Archived records
use the earlier portrait stamps because they lack current household data.

Each grid reserves two columns on either side and four rows above the head.
The feet stay at their original anchor after padding. At zooms 2 through 4
a standing adult occupies about 13 projection pixels vertically, roughly
half a sedan's length. Zoom 1 preserves a few extra pixels for readability.
A seated rider or a person on a bridge keeps the corresponding deck height
for drawing, hit testing and thought balloons. A bounded cache of poses
shares canvases across matching looks. `tools/check-residents.mjs` exercises
4,032 walking sprites and the live painting and picking paths.

### 12.4 Roads, ground, water, trees
Roads: 16 tiles from the 4-bit mask, composed from 3 authored strips
(straight, corner, stub) + busy variant. Bridge: deck box + 2 piers, road
strip on top. Ground: grass, zone chalk 3 × {Low, High}, rubble.
Water: 1 cycled tile; land/water edge gets a 1-px darker kerb (no shore
autotile in v1). Each tree family (round, tall, waterside willow)
has four crown variants with detailed branches at higher zoom levels.
Zots 4, tent 1, plaza glyph 1, cursor/ghost 2.

**The grass is keyed off its CORNERS, not its tile (T3.3, 2026-09-23).** Three
levels — kept · meadow · rough, which ARE grass-0 · grass-1 · grass-2 — live
on the tile vertices, and a tile draws its four corner levels interpolated
across the diamond (`art.meadow(corners, byte)`; 31 reachable combinations ×
6 dithers = 186 tiles, the three grasses among them). Two tiles that share an
edge share its corners, so the grass cannot change at the edge: the patches
are the shape of the land. `js/meadow.js` reads the corners off the world,
writing nothing: **kept wherever anything made touches a corner** (a road, a
rail, a lot, a civic, a wall, rubble — so every road and chalk margin, all
grass-0, meets kept grass); elsewhere the mean of the tile bytes over the 6×6
round it, in thirds; a rough corner beside a kept one steps down, so no tile
holds both. **Worn paths**: a walk crosses grass in one place — a station's
FORECOURT, which `fields.js` lays into a rider's stored commute tile by tile —
and `wornPaths(world)` reads those steps off the stored paths, so
`art.footpath(mask, worn)` (15 walked directions × trodden / worn from 4
walks; an overlay in earth keys) runs exactly where the walks run, meeting
its neighbour at their shared edge's midpoint. `tools/check-ground.mjs` is the gate; `tools/groundprobe.mjs`
measures, off the renderer's own frame, how much a tile's edge steps against
a line through it (the old quilt 3.8 at zoom 2, the meadow 1.0) and how often
a pixel repeats one tile over.

**Street life.** `js/street-life.js` uses the road network to route up to 48
decorative vehicles. They turn and yield, use the deck height on bridges and
respond to street edits. A vehicle stalled for 12 seconds can be replaced.
Industrial steam rises from the actual chimney of an operating building.
The renderer supplies a pause-aware time step and hides the street layer during
coverage and analytical overlays. `js/art/motorcars.js` caches three vehicle
models for 32 headings at each of three resolutions. `js/art/streetlights.js`
places cast-iron lamps, postboxes and hydrants on the kerb. Pools of light
fall on the ground before the sprite pass, with each halo at its lantern's
depth. None of these objects enter the simulation or the save.

### 12.4b Walls and tunnels (`js/art/walls.js`)

After Glades' DRYSTONE_WALL and its gateway: two solid bars (N–S and E–W)
clipped to the arms the road mask sets, 4 units thick and 9 high, in the
concrete ramp with a mortar course every third unit, the coping one step
lighter and the cut end one step darker than the near face (shaded alike a
bend reads as folded paper); a run is one tile long so two neighbours never
cover each other; a lone tile draws the straight E|W run. The tunnel is two
piers either side of the road's 10-unit width and a lintel across, a
STANDING sprite over the road tile so the road stays the road.

### 12.4c Rail and the station (`js/art/rail.js`)

The road's arm composition at a 6-unit bed: ballast in dark earth, a
sleeper every two units across the arm, two rails 1.2 units either side of
the centre line in the asphalt ramp's lightest key; the margins the road's
grass. A ground station has one three-tile platform along the +a side of
a N–S track (+b of an E–W one). Its clock, shelter and ticket window
stand beside the through track. Passengers walk along the platform edge.
The train passes in front of or behind the shelter as the view rotates.
Legacy one-tile stops keep the shorter canopy.

The **level crossing** is one ground diamond composed from BOTH masks: the
road's half by `roads.js`'s own predicate (`onRoad`/`roadKey`/`tarmacKey`)
and the line's half by this file's (`onRail`/`railKey`), so a crossing can
never disagree with the road beside it or the track beside it — and one whose
neighbour came down draws the stub it has become rather than a straight run
that is no longer there. Where the two overlap the ballast, the sleepers and
the lane dash all stop and the two rails run flush in the tarmac; in each
corner where the road's edge meets the bed's edge there is a concrete apron,
composed from both masks so a stub grows only the corners it still has. The
family is 16 road masks × 16 rail masks × busy = **512** tiles, so it is
composed LAZILY and cached — a city pays for the crossings it has, and a city
with none pays nothing — and each takes its 2× twin from its own recipe like
every other ground tile. The four square-on tiles the rule allows are on the
rail sheet with two stubs beside them.

### 12.5 Instruments
`tools/dom-shim.mjs` is enough DOM to RUN `js/ui.js` in Node — elements with
`append` / `classList` / `textContent` / `style` / `dataset` / `value`, a
`document` carrying the ids `createUI` looks up, a `stubApp(world)` with every
field the panel reads, and `textOf(el)` for what a player would read off it.
It cooperates with `headless-canvas.mjs` (it installs it, and still hands back
a real canvas for `createElement("canvas")`), so a check may drive the
renderer and the panel in the same process. It exists because the panel — the
game's largest text surface — was never executed by the suite until session
15, and a card that threw froze the game (§23 of the handoff). It is a shim,
not a browser: no layout, no CSS, nothing about how the card LOOKS. That is
still the browser round.

`tools/market-sheet.mjs` stands the meat market's seven stages in a row on
grass, each on its road, and photographs them through the real renderer —
zoom 1, zoom 2 (the twin) and dusk — into `docs/shots/market-stages.png`;
`--before <tree>` puts another checkout's on the same rig in the same process
(`market-before-after.png`), the only way a before survives a recipe change.

`tools/shots.mjs --sheet` renders every family to a contact sheet PNG;
`--scene` renders a 12×12 block with all 9 building families and 20 walkers
at fractional positions **including one on a tile seam and one in front of
the tallest tower** — the depth-sort proof, made before any sim is wired to
the renderer. `check.mjs`: every pixel a palette key; every anchor inside the
sprite; 16/16 road masks defined; a box solid emits no pixel outside its
projected footprint + height.

`tools/play.mjs` is the third eye: the scripted mayor of `tools/mayor.mjs`
builds a town in the real sim and **`js/render.js` itself** photographs it
through `tools/headless-canvas.mjs` — the browser's own renderer, in Node,
with no dependency and no second copy of the drawing. Shutters compose:
`--every N` months, `--at 2003-06`, `--film N` frames `--fps` apart so the
walkers move, and `--when REGEX`, which fires on a ticker line and **points
the camera at the coordinates the line itself carries** (`FIRE at (12,30)`);
`--after 0,2,4,6` then re-photographs that same spot months later, which is
how a burnt lot is watched clearing itself. Every shot prints a caption with
the month, the town and the watched tile in words (`RUBBLE 4mo left`),
because a photograph cannot tell you how many months are left and squinting
at a 12-px sprite to decide is how you see what you expected.

`tools/depthaudit.mjs` is the RAY AUDIT for oblong footprints: for a
building and a walker on each of the four roads round it, at 1/8-tile
steps in three lanes, every shared screen pixel is compared — the
building's depth from its z-buffer (re-rendered from its RECIPE), the
walker's as a point on its feet at that height, on the convention that an
item at (tx, ty) stands at the point (tx + ½, ty + ½) — and a pixel whose
nearer owner is the one painter.js paints first is mis-ordered (within
GRAZE 4 units it is a graze, the billboard's lean, reported not gated).
`--probe 3 --pullback 0.7` shows the flat pull-back failing a 3×3 by
4,185 pixels; the suite gates every oblong at 0.

### 12.6 Detail levels

Zoom 1 uses the base artwork. Zoom 2 uses a 2× raster, and zooms 3 and 4 use
the 4× raster. The renderer samples the same footprint and projection at each
resolution. Solids and ground diamonds retain their recipes in `solid.RECIPES`.
A material may add a `faces.detail` function for fine surface work after window
framing. This keeps the light and occupancy behavior of each window intact.
Tree crowns and courtyard trees use the same forks and leaf clusters at every
scale. Citizen details are refined inside their original silhouettes.
Tests check cached twins, anchor positions, footprint limits, the amount of ink
and visible differences from simple enlargement.

`tools/shots.mjs --sheet` writes `sheet-hires.png`, eighteen 1× sprites
scaled ×2 beside their twins.

---

## 13. Rendering (`js/render.js`, the only canvas module)

- Static layer: ground + chalk + roads + level crossings + **rubble** + water + kerbs, drawn
  back to front by (tx+ty) into an offscreen canvas the size of the viewport
  plus a margin; redrawn when the world changes (dirty flag) or the camera
  moves past the margin. Full redraw of 4,096 cells is a few ms.
  **Buildings and trees are NOT in it** — this line said they were until
  session 8, and the difference is load-bearing: a caller that forgets
  `invalidate()` sees a demolished building vanish on cue and its rubble
  never appear, because the building is per-frame and the rubble is cached.
  `main.js` invalidates on every tick and after every op; so must any other
  driver (`tools/play.mjs`). Two checks pin the halves apart.
- Dynamic layer per frame: **buildings, trees**, walkers, fire, campers,
  meeting glyphs, cursor, ghost, zots — inserted into the same (tx+ty) order
  by their fractional position: `key = (tx+ty)·1024 + zOrder`, ground 0,
  walker 512 + floor(64·frac), building 768.
- Water palette-cycles 4 frames per second on the static layer's water tiles
  only (separate small canvas per frame is fine).
- Pick: flat inverse of the projection (the map is flat).
- **Oblongs** (the zoo, the blocks): keyed by the front-most tile pulled
  back by `pullbackOf(side)` = 0.7 + (side − 2) — 0.7 for a 2×2, 1.7 for a
  3×3 — derived in painter.js FOOTPRINTS (back ∈ (s − 1.75, s − 0.44) on
  the tile-centre convention) and proved by the ray audit (§12.5). A
  pull-back past 0.75 keys a block before the ground of its own front tiles,
  which is fine because ground is never in the building's scene: the static
  layer here, its own pass in `shots.mjs --scene`. The cursor on a footprint
  tile borrows the block's key (`keyAt`, `footprint` item overrides), a hair
  under it.
- **Zoom and projection** follow §12.6. Ground buffers are rebuilt at the
  selected resolution. All zooms keep the ground anchor at the same world point.

## 14. Walkers (`js/walkers.js`, DOM-free, its own RNG stream)

- Up to 150 visible walkers are sampled from nearby residents. A followed
  resident gets priority. Regular trips use the stored commute or a walk
  to the nearest reachable shop within 80 road steps.
- `sim/parks.js` shares a reverse search from every park gate, retaining
  up to three park choices per tile. Homes share paths. Residents of all
  ages can visit. They can walk up to 80 steps from the door along roads,
  with up to six steps from the street to the park entrance. Neighbours
  can enter directly. Reservations use the time inside only. Nearby
  residents have priority, with low spirits first within a six-step band.
  First pick rotates. Booking uses no random draws.
- A save stores the home, park, gate, departure month, one-way duration
  and place for each current outing, plus any remaining mood memory.
  Rebuild paths and occupancy from that state. An outing temporarily
  replaces the visible routine without changing employment. The display
  follows the city clock between ticks. Guests pause at separate spots
  on the garden paths and show a small heart after resting.
- The display and the monthly tree check use the same clock in
  `sim/walks.js`. A citizen's id staggers their trip. The simulation tests
  the steps passed this month, including return trips and walked platforms.
  Ridden tiles and standing time give no sightings. A pinned card can
  show a crossing during the month. Only a simulation tick updates the
  saved bar, regardless of viewport, animation settings or frame rate.
  Special scenes such as a meeting or an arrival are cosmetic.
- Real walkers use tile-centre coordinates plus a per-person pavement
  offset of 0.355–0.445 tile on their right. The two edges meet at turns.
  Platforms and path endpoints use the centre. The painter accounts for
  the half-tile translation once. Walking speed is 1 tile/s at ×1, ×0.5
  tortoise, ×0.7 elder. Distance selects one of eight foot positions.
  Time at rest drives blinks, glances, waves and hat tips. Pause or an
  open modal freezes movement. Reduced motion holds a steady stance.
- Special movers: arrivals from the edge road, departures to it (tax revolt =
  a column), campers with tents, the scout, bears vanish in winter, meeting
  pairs, centenary hat.
- **Predation (the owner: *"one citizen puts a bag/sack over another citizen
  and then walks away with a bag over their shoulder"*).** `justice.kill`
  publishes the month's killings to `world.predations` — `{ killer,
  killerHome, victimHome, victim: { id, species, age, name } }`, recorded
  BEFORE the victim is scrubbed, per-tick like `world.meetings`, never saved
  or hashed. The walker layer plays each one: the killer walks from its own
  door to the neighbour's; the neighbour stands 0.32 tiles past the door
  facing it (a figure from the record — the citizen is already gone); over a
  2.4 s stand the OPEN sack falls over the neighbour (a quadratic drop from
  15 px, the first 45%), then the TIED sack stands where it stood and
  wriggles; then the killer walks home at ×0.8 with the sack over its
  screen-back shoulder (`art.citizen(…, { carry: "sack" })` — an 18-px grid,
  the figure 3 px in, the same feet). If the killer already has a walker it
  is released at its next tile centre and the sack waits for it (retried
  every frame for up to two months, then dropped).
  The card names who is in the sack all the way home.
- **The boundary law:** walkers read the sim, never write it. A walker whose
  citizen's home/job/alive changed this tick is released at the next tile
  centre (no pop). The sampler never draws a citizen whose state changed
  this tick. `check.mjs` hashes year-30 state with the walker layer on and
  off and requires equality.

### 14b. Actionable needs and Inspect thoughts (`sim/needs.js`, `sim/voice.js`)

- `needOf(world, citizen) -> { code, arg, act }` is pure and RNG-free. It
  ranks only pressures already used by the simulation: actionable negative
  `moodTerms`, unmet `homeTerms`, positive demand valves, the resident's
  `lotScore` reason, and a tax rate above neutral. Personal mood points beat
  the fixed valve (8) and lot/tax (6) weights; a result below 4 is `CONTENT`.
  Stable `hash(citizen.id, code)` breaks ties. Grief, friends, held and fixed
  status are biography, not buildable needs, so they are never bubbles.
- The complete stable code set is `CONTENT`, `SHOPS`, `ROOMS`, `WORKS`,
  `HOOKS`, `NO_JOB`, `SMOKE`, `NO_PARK`, `COMMUTE`, `FLIGHT`, `DREAD`,
  `CRIME`, `VAN`, `WATER`, `TREES`, `HIGH`, `LOW`, `PASTURE`, `LV`,
  `CLEAN`, `NO_ROAD`, `CAPPED`, `NO_DEMAND`, `TAX`. Every code has an
  `ACT` remedy and at least two default lines no longer than 30 characters;
  species/diet overrides change voice only. A citizen's line for one code is
  chosen from its id without advancing any city or walker stream.
- Inspect is the only switch. `walkers.setCursor([tx, ty], pinnedCitizen)`
  attaches a code—not text—to the nearest real walkers within Chebyshev 6,
  capped at 8; an active pinned walker's place in the eight is guaranteed.
  Clearing the cursor or choosing another tool clears every code. The walker
  module remains a read-only visual layer and its cursor is never saved or
  hashed.
- `drawBubbles` runs last with the canvas transform reset. It measures
  12 px Segoe UI text independently of map zoom. Nearby identical thoughts
  share a counter. Pinned residents have priority when the remaining bubbles
  are laid out to avoid overlaps and stay within the visible canvas.

- `world.last.needs` is the once-per-tick living-citizen histogram from the
  same `needOf` function. It is derived panel data, not saved state. Inspect
  cards and the Census UI consume that contract when Part C owns those views.
  `tools/peopleprobe.mjs` measures four seeds for 30 years across balanced,
  dormitory and millbelt towns. Six declared stress municipalities replace
  the final monthly samples of one balanced run to expose edge states a
  competent mayor normally avoids. Each is a full 1,300-resident city with
  valid households, occupied storeys, separate civic lots, capacity-bounded
  homes/jobs and road-only commutes; `refreshLast` derives its fields and raw
  demand. Thus the city-month samples themselves cover every code; focused
  truth fixtures separately prove why each witness won.

## 15. Save (`js/sim/save.js`)

- JSON: `{ version: 1, seed, w, h, tick, cash, rates, tiles (typed arrays as plain
  arrays), citizens, households, valves, events, history, rngs, log,
  festivalBonus, flags }`. Derived and NOT saved: roadDist, Pol, LV, traffic,
  paths, occupant/staff counts (all rebuilt on load by `rebuildDerived`).
- **The input log** `log: [{t, op}]` is every player op with its tick.
  `check.mjs` replays the log from the seed and requires the same hash; save
  at year 10 → load → 10 more years must hash-equal the straight run.
- **Expansion** copies a Classic city into the northern quarter of a Large
  map. Its coordinates stay fixed. `expandedCity` remaps tile IDs in live
  and historical records and rebuilds derived fields. To replay, start at
  the `expand` entry's `from` size if present, otherwise the saved size.
  Apply earlier operations at their original width. The expansion clears
  construction undo history like a load. It costs no cash or simulation time.
- **Large browser saves** store sparse tile layers in `tileEdits` as flat
  index and value pairs. The omitted tiles default to zero, or 3 for
  `maxTier`. Exports and simulation hashes always use the plain arrays.
- **Browser slots** (`js/slots.js`, DOM-free): any number of named manual
  slots per city plus exactly one overwritten autosave. The index is
  `zoo.slots:<city>` and values are `zoo.slot:<city>:<id>`; ids are counters
  and names are data, so punctuation is safe. `listSlots` is newest first.
  LOAD and SAVE share one panel with save-as, load, confirmed overwrite,
  confirmed one-slot delete, per-slot export, import and an estimated
  used/free byte count. CONTINUE loads the newest slot of `zoo.last`.
- Autosave runs every 12 ticks and on hide/page exit, updating its one row.
  A failed write returns a reason without changing earlier slots and leaves
  the current city JSON in the panel's export textarea for recovery.
- **A save between months is the same city (2026-12-31).** The autosave on
  hide lands in the month of an edit, and a loaded city is edited before its
  first month turns, so the reload law holds between months as well as at a
  tick boundary: save, load, then the same edits and months give the same
  city. What a save does not carry is brought level in three places.
  The STALE flag: `rebuildDerived` marks every employed resident stale and
  runs `citizens.replanStale(world, { release: false })`, the rule an op
  uses, so a worker an edit cut off keeps the job, is flagged, and the next
  tick decides, in the loaded city as in the running one. The FIELDS and the
  STREET TRADE: a bulldoze that turns residents out first recomputes the
  street's sellers and the fields (`computeStreet`, `computeFields`), so
  the family picks its next home from the city as it stands, not from what
  the month opened with. THE TICK READS NOTHING A SAVE DOES NOT CARRY: the
  panel (`world.last`), the class layer, the fields and the street are each
  recomputed by the tick before a rule inside it reads them. Two readers
  broke that and were moved: the county's forced rate in receivership asks
  this month's demand (`world.now`; the panel gave 11 against 10 in the
  month a town crossed 1,600 residents), and the class layer is derived
  before the street crossings, which ask it who owns a reserved space and so
  drives. `tools/check-same-month-reload.mjs` scribbles over every one of
  those layers before each month of a year and requires the same city, on
  a town in poverty and on a street with affluent addresses (the crossings
  ask the class only whether a home is affluent, so a town with none tests
  nothing but a hand-written class); every scribble is asserted to change
  what it writes over. The class is derived ONCE a month, right after the
  fields: the crossings, the census, the budget, the lots and justice read
  that one pass. Food assistance counts the POOR, so its count is made
  again right after the class (`progression.recountFood`; tick step 1 and
  `refreshLast`): the fields pass makes the first count before the class
  exists, and on load that layer is empty, which counted every resident as
  poor (2027-01-01: a hungry campaign town loaded as fed until its first
  edit or month). An edit or undo that changes a home's class also updates
  the census, tax breakdown and food aid before the clock advances. Two
  homes with equal walks to one driveway use their current class to settle
  the tie. The shared driveway check removes a large park, undoes the edit
  and compares the owner, aid and meter revenue with a reloaded city.
  One label still reads the panel inside the tick:
  `lots.lotScore` marks a stalled R lot CAPPED from
  `world.last.demand.capped`. The tick acts on a score's `grow`, `decay`
  and `p`, never on its reason, and between months the panel is the right
  source for the card, so that read stays.
  NOT IN THE SAVE, BY DESIGN: the undo stack. A loaded city cannot undo an
  edit made before the save, so an undo that reaches back across a save
  exists in the running city only.
- On boot, `migrate(store)` copies legacy `zoo.city:<city>`,
  `zoo.save:<city>` and `zoo.auto:<city>` values into slots idempotently;
  it never deletes the old keys. Migration markers live in the city index,
  not the migrated row, so deleting or overwriting that row cannot resurrect
  it. If the store is too full to copy an old value, the old key appears as a
  directly loadable/exportable recovery row instead of disappearing.
- `big` (§3b) is the fifteenth tile array; an all-zero `big` is omitted from
  the hash (as the keel's empty fields are), so a town with no block hashes
  as it did before the blocks. `occupants`, `staff`, `carnAt` are Uint16
  (derived): a 3×3 R block keeps 270 on its anchor.
- `theme` (§3c) is the sixteenth; an all-zero `theme` is omitted from the
  hash the same way, so a town with no landmark hashes as it did before the
  landmarks, and a save without the array loads to zeros (plain blocks).
- `mansion` (§9f) is the twentieth (after `since` and `cam`); an all-zero
  `mansion` is left out of the SAVE as well as the hash (as `civicSize` is),
  and a file's `victimClass` is written only when it is not 0 — so a town with
  no mansion and no class saves and hashes exactly as it did before the arc.
  Class itself is DERIVED (`world.klass`, never saved), so no household field
  joins the save.
- **The meat market** (§9c, 2026-09-26) adds no field: its form is the
  anchor's `maxTier`, its stage its `tier`. A save holding zone-4 tiles loads
  with its meat cleared through the bulldoze path (`meat.clearZonedMeat` —
  stock spoiled, pens released, one log line) and the rest of the town kept.
  The street trade saves only `events.streetOpen` (its news); `world.street`,
  `world.streetDread` and `world.now` are derived and never saved.
- `zoo.pref` — this browser's preferences (the cheat switch, §8): not a
  city, not saved with one, never read by the sim (the suite greps for it).

## 16. Module contracts (what parallel builders code against)

```js
// js/sim/world.js
createCity({ seed, campaign, size = 128 }) → world     // player-facing map sizes are 128 and 64
createWorld({ seed, w = 64, h = 64 }) → world           // terrain generated, starting edge road, cash 20000, rates {R:8,C:8,I:8}
idx(world, tx, ty) → i ;  inBounds(world, tx, ty)
// js/sim/tick.js
tick(world) → { notices: [string], events: [eventRecord] }   // one month
// js/sim/ops.js
apply(world, op) → { ok, cost, reason, replaced, evicts, undoable }   // op.kind ∈ zone (with density)|road|rail|station|wall|bulldoze|tree|park|largePark|zoo|fire|police|centre|library|university|gallery|amphitheater|use|rate|toggle|choice|cheat ; logs to world.log; deducts cash
undo(world) → { ok }
costOf(world, op) → { cost, tiles }        // for the live strip
// js/sim/fields.js — access, one standard (§6c)
served(world, i, seen?) → bool               // THE predicate: siteRoadDist ≤ ROAD_REACH, over the whole footprint
siteRoadDist(world, i, seen?) → 0..ROAD_REACH+1  // min roadDist over world.siteTiles(i) — except a PLATFORM (§6c)
doorsOf(world, i, seen?) → [tile]            // every road tile at that distance, ascending; [] when unserved
doorOf(world, i, seen?) → tile|null          // the lowest-numbered one, for readers that want a single tile
passable(world, j) → bool                   // ground a citizen may stand on; the question a FORECOURT is asked
nearReach() → ROAD_REACH + 5                // read at CALL time; a constant froze the card's horizon at import
doorSearch(world, i, seen, { reach, prev, passable }) → { d, doors }  // caller-owned scratch (§14: the draw and street layers own theirs)
nearestRoad(world, i, reach?, seen?) → { d, doors }          // the card's second question; no rule asks it
dial(world, species, from, maxCost, settle, policy)          // `from` is ONE road tile or a LIST of doors
commutePath(world, species, from, to, max) → { path, cost }  // a list at each end; the cheapest pairing wins
// js/sim/world.js — what a footprint is
siteTiles(world, i) → [tile]                // a block's or civic campus's tiles, or [i]
zooAnchorOf(world, i) → tile|−1 ; zooTiles(world, anchor) → [tile]
// js/sim/lots.js
lotScore(world, i) → { score, reason, p, parts: {valve, local} }
lotReport(world, i) → hover-card data (uses lotScore; households + names)
// js/sim/rules.js
RULES  // [{ id, title, formula, live(world) → string }] — the one object the Rules tab, hover card and playtest read
KNOBS  // { LOCAL_SCALE, GROW_THRESH, SPROUT_P, VALVE_LAG, ... } — pre-registered tuning knobs
// js/sim/save.js
save(world) → string ; load(string) → world ; stateHash(world) → string (FNV over the saved JSON minus log)
// js/sim/census.js
census(world) → { P, W, J, Jc, Ji, F, U, Lab, shares, H, friendships, approval, native, byClass, taxShareByClass, affluentLots, mansions }
// js/sim/wealth.js — wealth and class (§9f)
siteOf(world, lot, footprint?) → { anchor, tiles, heart }              // where a site's ladder is read: a 3×3 at its heart, nature round its border
attainableClass(world, lot, ctx?, footprint?) → { cls, next, unmet: [{ rung, want }] }   // the ladder as the fields stand
computeClass(world)                            // world.klass on every R lot of its own or block anchor — tick step 1, refreshLast; never saved
classAt(world, lot) → 0 | 1 | 2 ; classOfCitizen(world, c) → 0 | 1 | 2 ; estateName(world, lot) → "the Greyback estate" | "the empty mansion" | null
mansionWindow(world, lot) → { anchor, tiles } | null   // the 3×3 anchored at lot that could rise this month; lots.lotScore rolls it
raiseMansion(world, win) → { anchor, tiles, keeper, displaced } ; mansionLine(world, res) → string   // lots.lotsTick, as it merges a block
// js/sim/citizens.js
displaceFrom(world, tiles, keep) → n           // everyone on tiles but keep: rehomed within REHOME_RADIUS road tiles, a tent, or gone
// js/sim/justice.js
arrestChance(world, cen, f, culprit) → 0..0.95   // the ONE formula the monthly roll is made against (+ ARREST_PRIORITY[f.victimClass])
// js/walkers.js
createWalkers(world) → { update(dtSeconds, viewport), list() → [{ id, citizen, tx, ty, facing, frame, kind }] , notify(change) }
// js/render.js
createRenderer(canvas, world, art) → { draw(camera, hover, walkers, overlays), invalidate(), pick(sx, sy) → [tx, ty]|null }
// js/art/index.js
art.building(zone, tier, variant, side = 1, theme = 0) /* variant: the tile's whole byte — & 1 the mirror, >> 1 the shop kind for C tier 1 */ / art.mansion(variant, character) / art.civic(kind) / art.road(mask, busy) / art.crossing(roadMask, railMask, busy) / art.ground(kind, variant) / art.tree(kind)
art.citizen(species, facing, frame, age) / art.overlay(kind, frame)   // each → { rows, anchor } (rasterised lazily by the renderer)
```

## 17. Build order and acceptance

1. Sim core headless (world, fields, demand, lots, citizens, budget, events,
   save, rules) + `tools/playtest.mjs` with three canned layouts:
   `balanced` (must reach ≥ 800 by y30 with u ≤ 12%), `dormitory` (R only:
   stalls ≤ 300 with campers), `millbelt` (I-heavy: mean Pol > 60) — and the
   scripted-mayor scenarios A–J from the lumped run. **Tune here.** The first
   printed number on the real map: the fraction of zoned lots whose local
   term alone forbids growth at V = +0.1 (must be < 30%).
2. Art pack + `tools/shots.mjs --scene` (the depth-sort proof).
3. Render + walkers + input + UI + index.html.
4. `tools/check.mjs` invariants (§0.2, §0.3, §7.2, §12.5, §14, §15) and the
   Pages relative-import assertion.
5. README, commit, push, Pages.

Later layers, labelled in BACKLOG.md: L1 road rot, owl academy, wedding,
species building skins, minimap, school; L2 elevation (Glades'
level machinery), shore autotile, 128×128; L3 power; L4 sound; L5 scenarios.

## Economic camping (2026-09-05)

People G integration: Inspect resolves custody kinds and physical campsites;
tent cards link to real residents, and camping residents ask for housing even
after retirement. Exoneration clears only its own current custody, preserving
newer independent sentences. Saved-city probes and citizen recording are
specified with measured results in docs/HANDOFF-PEOPLE-INTEGRATION-2026-09-05.md.

Downturn departure rolls now move households to persistent campsites; housing decay first seeks another home, then a campsite. Resident identities and family ties survive. Camping residents have no occupied home or job, remain counted in population and do not consume housing vacancies. At positive residential demand, families rehouse before new arrivals when a suitable home exists.

Each tent occupies one saved free grass tile. Construction and bulldozing cannot overlap it, including multi-tile footprints and undo. Tents are drawn from simulation records and can be inspected. Visitor campers retain their timer; resident tents do not expire. Old untiled visitors receive sites on load. See docs/HANDOFF-ECONOMIC-CAMPING-2026-09-05.md for fallbacks, tests and intentional baseline changes.

## Knowledge and culture, wealth and class — built (2026-09-05)

The knowledge-and-culture proposal ([docs/PROPOSAL-KNOWLEDGE-CULTURE-2026-09-05.md](docs/PROPOSAL-KNOWLEDGE-CULTURE-2026-09-05.md)) was built in session 17 as §9e, and the wealth-and-class proposal ([docs/PROPOSAL-WEALTH-AND-CLASS-2026-09-05.md](docs/PROPOSAL-WEALTH-AND-CLASS-2026-09-05.md)) in session 18 as §9f; each proposal carries a BUILT note listing where the built thing differs from the specification. The rules above are the implemented behaviour.
