# ZOO CITY 2000

An isometric city builder where anthropomorphic animals live and grow
together. Zone residential, commercial and industrial land, lay roads, set
three tax rates, and cope with what the years throw at the town — fires,
floods, booms, recessions, a beaver dam, a tax revolt, a tortoise's
hundredth birthday.

**Play:** https://syntaxswine.github.io/zoo-city-2000/

New Game offers two modes. **Free Play** (the default) opens every tool at
once. **Campaign** follows seven chapters from a river settlement to the
dedication of the Great Work. Open **Reports → Overview → City Charter** to
track goals, grants and upcoming tools. Choose **Civic assignments → Show me
how** for help in your own city. The 29 optional assignments credit earlier
work and stay available after their chapters end. Grow from 100 to
350, 650, 950, 1,200 and 1,500 residents as you establish trade, rail
and city services. Finishing the monument wins the campaign. Read the
special edition of *The Zoo City Gazette* and choose **Keep building** to
continue in the same city. You can revisit the edition from Chapter VII.
Saves from before Campaign load in Free Play. See [the campaign guide](docs/CAMPAIGN.md)
and [Governance](docs/GOVERNANCE.md) — the Governor's Mansion, meat regulation,
sentencing, oversight, cleaners, scrubbers, food aid and community programmes.

The population is not a number. It is a roster of named rabbits, mice,
foxes, beavers, owls, bears, tortoises and raccoons, each with a home, a
job, an age, friends and a mood. Buildings grow when the family in them is
crowded; children move out at sixteen; elders retire and stay; a funeral
introduces the mourners to each other. The town's growth ceiling rises with
how well the animals mix — the **Zoo City index** on the census card is the
share of friendships that cross species, and it multiplies the cap.

Inspect a resident to read their life, friendships and current need; names in
the newspaper open the same person. Displaced families keep their identities
while camping and can return to homes during recovery. [Watch one rabbit's
2010, month by month](docs/people-film/index.html), or read the
[People integration results](docs/HANDOFF-PEOPLE-INTEGRATION-2026-09-05.md).

## Run

```
node tools/serve.mjs          # http://localhost:8139
node tools/check.mjs          # invariant suite, exits 1 on any failure
node tools/playtest.mjs       # scripted mayor, 30 years, prints the curves
node tools/shots.mjs --sheet  # every sprite family to docs/shots/*.png
```

The game runs from source without a build step or runtime dependencies.
Use Node 22 or newer for the tools.

## Map size

**New game** starts both modes on **Large** by default. Its 128 × 128 map
has 16,384 tiles. Choose **Classic** for the original 64 × 64 map and seed
layout. Click or drag the minimap to jump across town at your current zoom.

To grow an existing Classic city, open **Reports → Overview → Expand map**
under the minimap and choose **Create larger copy**. Streets and addresses
stay in the northern quarter of the diamond. The river continues across the
new land. The copy opens paused at the same spot and gets its own autosave
under “Greater” followed by the city name. The original saves remain intact.
If browser storage is full, the game stays in the original city.

## Finding your way around

Open **Build** to see **Inspect**, **Bulldoze** and the six tool categories.
Choose a category to give its tools the full sidebar. Use **All tools** at
the top to go back without changing your selected tool. You can also press
`Esc` while the toolbox has keyboard focus.

| Section | What you’ll find |
| --- | --- |
| **Land & zoning** | Grass, Dirt, Concrete, Tree, Residential, Commercial, Industrial, Farm and both meat markets |
| **Roads & transport** | Walking path, Plaza, Road, rail lines, stations and rail yards |
| **Parks & parking** | Resident spot, Resident strip, Resident lot, Public lot, Public strip, Plaza, Tree, plaza furniture, parks, Pond, Deco fountain and Wall |
| **Culture** | Library, University, Gallery, Amphitheater, Governor’s Mansion, Cemetery and The Great Work |
| **Water & power** | Well, Water pump, Coal plant, Oil plant, Wind turbine, Solar farm and Nuclear plant |
| **Infrastructure** | Police, fire and health services, Camera, Zoo, Pacification, Dump, Garbage depot, Delivery depot, Warehouse, Interview and Collect |

For **Residential**, **Commercial** or **Industrial**, pick a density in
the toolbox, then drag across the map. **Light** limits buildings to the
first tier. **Heavy** allows growth through three tiers. The number keys
(`1`, `2`, `3`) keep the current density.

To **Interview** or **Collect**, build a police station, select a citizen
with **Inspect**, then open **Infrastructure**.

- **Reports** opens the city overview. Click or drag on its small map to move
  the camera, or use **Start road** to find the original junction. The three
  demand bars show how strongly homes, shops and industry want to grow.
  Campaign cities also show the current chapter and each goal.
- Select a treasury figure to open **Budget** or a population figure to open
  **Census**. Expand a topic in **Rules** to see its equations and live values.
  **Governance** lists each current policy with its available changes.
- **Layers** switches directly to any map overlay. The adjacent moon button
  toggles evening light. Select **Inspect** and click a lot or citizen to keep
  its details open. Use **Unpin** or `Esc` to clear the inspector.
- Hide either sidebar for a wider map. On small screens they open over the city.
  Selecting a tool closes the narrow toolbox. Tap the map behind a panel to
  dismiss it without building.

## The title screen

The painted title screen offers **New game**, **Load** and **Options**.
With an active city it also offers **Continue** and **Save**. At startup,
Continue resumes the latest save from the last city. Load and Save share a
panel for naming, loading, overwriting, deleting, exporting and importing
cities. `Ctrl+S` focuses the save name and `L` focuses the list.
The automatic save updates one row per city.
If browser storage fills up, the refused save's JSON is left in the export
box so the city can still be copied somewhere safe. `Esc` brings the title
back mid-game as the pause menu. OPTIONS
holds one cheat: a switch that unlocks a **GIVE ME CASH** button beside
the treasury — §100,000 a press, booked in the ledger under `cheat` and
written to the city's input log like any other op, so the Budget tab
always says how much of the treasury came that way. The switch is a
preference of the browser; the city only carries the ops. The same panel
toggles disasters for the current city.

## Controls

Use the toolbox or press `1` for Residential, `2` Commercial,
`3` Industrial, `4` Meat market, `&` Grand meat market, `5` Road, `6` Wall, `7` Rail, `8` Ground station, `'` Rail yard,
<kbd>\</kbd> Commercial rail yard, <kbd>&#96;</kbd> Passenger station,
`{` Delivery depot, `}` Warehouse, `9`
Tree, `E` Camera, `0` Park, `G` Large Park, `Z` Zoo (prison), `V` Pacification, `P` Police, `F` Fire, `I` Inspect,
`B` Bulldoze, the four public buildings — `K` Library, `Y` University, `M` Gallery, `T` Amphitheater (knowledge
raises the town's capacity and culture lifts mood and land value). Libraries and galleries reach 10 tiles from their edges. A university covers half the map and an amphitheater covers an eighth. Doctors’ offices reach 14 tiles.

The Governor’s Mansion in **Culture** is a civic building. Residential mansions
grow automatically. Every street is in poverty, modest or affluent by a CHECKLIST of what stands near it — the
modest need culture in reach and a park within five; the affluent need every one of an Amphitheater, a University, a Library
and a Gallery in reach, a Large Park within five, a police and a fire station's cover, and a shop within 20 road steps —
and where a 3×3 of housing sits on an affluent address, dense tenements and apartment blocks included, a mansion rises on its
own, like a storey: one household keeps the house and the rest are moved out (their tax is ×5, their burglaries are worked
first and sentenced a step harder; every lot's card says which items are in range and which the next class still wants).

The map toolbar lets you change density (`H`) and open the **Use** checklist
(`U`) to set access rules. WASD and the arrows only pan. `Backspace` or
`Ctrl+Z` undoes the last edit. `Ctrl+S` opens save-as and
`L` opens the saves list. Open **Shortcuts** or press `?` for the full
keyboard reference, including pause, speed, layers, news, zoom and city management.

## Residential and public parking

Find all five parking tools in **Build → Parks & parking**. They open in Chapter 3. Resident cars appear as soon as you build, even while paused. Each occupied home can claim one car within 20 connected road steps of the parking entrance. The shortest walk wins. Affluence breaks equal-distance ties. If still tied, a single spot favours low density and strips and lots favour high density. Pin the parking site to see which homes have cars.

- **Resident spot** (`|`) costs §20 with no upkeep. It holds one car on a single tile beside a paved road.
- **Resident strip** (`Page Up`) costs §75 plus §12 a year. Place its long edge along three paved road tiles. Five resident cars park beside the flower border. Each driver backs out onto the road and returns to the same bay.
- **Resident lot** (`~`) costs §150 plus §24 a year. It holds eight cars on its own. Unassigned cars wait at the lot and make room for visitors.
- **Public lot** (`F10`) costs §150 plus §24 a year. All eight standalone spaces are for visitors, even beside homes.
- **Public strip** (`F2`) costs §75 plus §12 a year. The 1×3 strip turns to follow three consecutive paved road tiles and holds five visiting cars.

**Build a larger parking area.** Put a clear paved road beside any tile on the edge of a 3×3 lot. Each continuous stretch of pavement along a side gets an entrance. A short road can end at a single tile. Add resident or public lots along any edge, even in staggered rows. Each linked lot holds **10 cars** in two rows of five. Each side contributes one lane to a two-way driveway with a yellow divider. One shared tile of edge is enough. Diagonal corners do not connect. Drivers can use any entrance in the block. They follow private aisles to their bay. Through traffic stays on public roads. Pin a lot to see the total capacity and jump to each entrance. If a link closes, cars use another available entrance. Isolated lots reopen when you restore the connection.

Public parking never generates cars. Turn on **Governance → Parking meters** to collect §2 per visit at either public facility. Visitors can park within 20 road steps of their destination or stop at the kerb. Pin a lot or strip to see how many cars are parked, how many are on their way and how many spaces are still free. Inspect a home to find its assigned parking.

## Water & power

Open **Build → Water & power**. A well and a wind turbine cost §450 together on clear ground. Place them anywhere on open land. They work immediately, even without road access, power lines or pipes.

**Overview** shows supply first. **64 of 100 tiles** means 36 tiles need service. **120 of 100 tiles** leaves 20 spare. Click either meter to see the map. Teal shows water, gold shows power and red shows shortages. Select a facility to preview its effect on nearby land. Inspect a site to see how much capacity it uses.

| Facility | Size | Build | Yearly | Tiles supplied | Land value from the edge |
| --- | --- | ---: | ---: | ---: | --- |
| Well | 1×1 | §90 | §12 | 36 water | Neutral |
| Water pump | 3×3 | §900 | §108 | 480 water | Neutral |
| Coal plant | 5×5 | §1,150 | §300 | 640 power | −50 over 10 tiles |
| Oil plant | 4×4 | §1,250 | §240 | 440 power | −32 over 8 tiles |
| Wind turbine | 2×2 | §360 | §36 | 64 power | +3 over 3 tiles |
| Solar farm | 4×4 | §1,640 | §96 | 288 power | +3 over 3 tiles |
| Nuclear plant | 7×7 | §6,800 | §804 | 2,400 power | −12 over 5 tiles |

Beavers and pigs want water near home. A working pump meets that preference at every home receiving water. With wells alone, keep a working well within six tiles. A fountain, river or pond within six tiles also satisfies the preference, even during a shortage. Decorative water features add no supply.

Each developed tile needs one of each service. Empty zones, roads, tracks, parks, parking and the utilities themselves use none. Facing a shortage, plants supply nearby tiles first. A building can receive partial service. Its main tile controls its night lights.

The city pays §2 per tile missing water and §4 per tile missing power each year for emergency provision. Essential services stay open. Older cities start with their existing buildings and no utility sites, so check the meters before resuming. Fire, flooding and rubble take an affected facility offline.

## Supplying your shops

Inspect a shop to see its shelves, monthly sales, incoming deliveries and
nearby fleets. New shops have three months of stock. Farms and factories
produce goods every month. Without trucks a producer can send one parcel
of up to three goods a month on foot. The walk can be at most 20 tiles,
including the gaps between the road and both buildings.

Choose a **Delivery depot** or **Warehouse** in **Infrastructure** and
place it alongside a road. The preview shows which suppliers and shops
its drivers can reach along the streets.
A depot by a factory delivers across town. A depot near the shops sends
its van out to collect. Both ends need a continuous road route.

| Building | Footprint | Fleet | Road reach | Load per vehicle | Build | Yearly upkeep |
| --- | --- | --- | --- | --- | --- | --- |
| Delivery depot | 3×3 | 1 van | 56 steps | 20 | §400 | §120 |
| Warehouse | 9×9 | 12 trucks | 192 steps | 80 | §3,000 | §720 |

Empty shops get priority. A truck can supply several shops along a route.
Busy roads slow deliveries. Inspect a road for delays and try a parallel
road to widen a bottleneck. A month of missed sales cuts the affected
shop's tax contribution by 35%. Repeated shortages also hold back growth.
Warehouse space for 720 goods lets a district keep selling between shipments.

**Exporting surplus.** Select **Outside road** or **Outside rail** below
the minimap to find each connection. Warehouse trucks can export directly
by the starting road. Either fleet can take goods to a commercial rail yard.
Connect its tracks to the outside rail and put roads at both marked gates.
The open market adds 0.55 to industrial demand before the city's normal
limits. Actual rail shipments can add another 0.30 and road exports up to
0.15. Passenger trains are optional for freight.

Every new city has a short rail line at a seeded map edge. Older cities keep
their streets and buildings. If there was no existing edge track, use
**Outside rail** to see where you can build the link.

## Trees, walks and parks

**Plant along a walking route to lift people's mood.** Select a resident
with **Inspect** to see their **Seen a tree** bar. Walking through any of
the eight tiles beside a tree refills all six segments, even far from home.
This gives up to **+3 mood**. One segment fades each game month without a
sighting, and another sighting refreshes the bar. Mood updates monthly.

Residents see trees on their usual walks to work, shops and parks. The
walking parts of a train journey count, including the platforms. The ride
itself gives no bonus. Residents outside the camera view take the same walks.
Inspect a road to check whether it has any trees beside it.

**Small parks hold one visitor. Large parks hold five.** Animals walk
in, find a spot, rest for two game months and walk home. A heart marks
the moment they earn **+10 mood**. The bonus fades over 12 months.
Living nearby alone gives no mood bonus.

**Inspect** a park to see who is inside and how many are on the way.
Select a name to see the resident's **Park visit** bar or follow them
home. Paths can run for up to 80 steps from the home door. Put a street
within six steps of the park and keep the approach clear. Animals
can also walk straight in from next door. A full park can send a
visitor to another garden nearby.

**Water gardens** open in Chapter 3 alongside the parks. Place them on clear
land and give visitors a route to the perimeter walk. They use the same
rest and mood rules as parks. Neither increases the population cap.

| Water garden | Shortcut | Footprint | Build | Per year | Visitors |
| --- | --- | --- | ---: | ---: | ---: |
| Pond | Insert | 2×2 | §400 | §60 | 2 |
| Deco fountain | End | 3×3 | §1,200 | §180 | 5 |

Look for koi among the lily pads in the pond. Three bronze pigs with green
verdigris stand on separate travertine terraces of the Deco fountain. At night,
amber lights pick out the falls and brass chevrons along the lower rim.

The blue outline shows which homes are within six tiles of the edge.
Beavers and pigs there get the nearby-water benefit, even during an
outage. Wells and pumps still supply the water network.

Choose a tree, park or water garden in **Parks & parking** to preview its reach.
**Tree** is also in **Land & zoning**. Gold marks the site and teal
marks the lots in range. **Inspect** a planted
tree or any part of a park to see the same outline and the number of
tiles it reaches. Select **Layers off** to hide the outline.

| Source | Direct land value bonus | Reach |
| --- | ---: | --- |
| Tree | +3 | All eight adjacent tiles |
| Park | +12 | Up to 4 steps from the park |
| Large park, Pond or Deco fountain | +6 | Up to 5 steps from the nearest tile of the site |

These land-value effects are separate from the walking bonus. Diagonal
steps count. Trees and water share a maximum land-value bonus of +24.
Large parks and water gardens share one bonus per lot. A small park can
combine for +18. Park reach follows gaps and tunnels around walls.
While paused, measured land values can take until the next month to update.

## A closer look at the city

Use the curved arrows beside the compass to rotate the city a quarter turn.
On the keyboard, use **Shift + comma** to turn left and **Shift + period**
to turn right. Click the compass to return to the original orientation.
The same location stays centered and the minimap turns with the city.
Rotation works in Fit too. Each city opens in its original orientation.

Scroll or use `+` and `−` to move through **¼×, ½×, 1×, 2×, 3× and 4×**.
Keep zooming out to fit the whole city on screen. On large displays,
the view switches to Fit as soon as the map fits.
Click the zoom number or press **Home** to jump straight to **Fit**.
The light rectangle marks your previous view. Zoom in with `+` toward
that area, or press **Home** again to restore the exact view.
Click or tap a neighborhood to visit it
at 1×. The first tap in Fit only moves the camera, even with a construction
tool selected.

At 1×, look for the gardens between homes, the paved service lanes at
the mills and the continuous shopfronts downtown. A full market has nine
individual stalls.
As it grows, the back rows move into a glazed hall with a clock.

At 2× you can pick out roof shapes and trim. At 3× and 4× the game uses
a 4× raster for masonry, awning seams, shop windows, tree branches, iron
street fittings and vehicle detail. Each of the 54 standard one-tile
building plans has three exterior treatments. A building keeps its
appearance as people move in and out.

Look up from a striped awning and you might see a fire escape, a rooftop
sign or the copper lantern of an office tower. Above the factories,
steam rises through sawtooth roofs. Close to the street, look for
weathered stone, patched asphalt and tyre tracks along the kerb.

On the riverbank, look for a red grain barn and silo, a market garden
with a turning windpump, or an apple orchard with a packing shed.
All three farms use the same 2×2 plot and feed the same number of
villagers. At night the fields go dark and one window stays lit.

**Auto** lighting takes ten minutes of active play from sunrise to sunrise,
at every simulation speed. Dawn and sunset each last 75 seconds. Pausing,
opening a menu or switching tabs stops the light clock. Press **/** or
click the sun or moon to switch between **Auto**, **Night** and **Day**.
You can also choose **City lighting** in **Menu → Options**. The browser
remembers that choice. City saves and monthly finances are unaffected.

Try **Night** at a busy intersection. Streetlights pool on the pavement,
windows light up as buildings fill and the terraced towers catch the
light from below. **Menu → Options → City mist** switches off the drifting
fog for this browser. Planning layers always give you a clear view.

**Street traffic** includes saloons and the occasional taxi leaving their
reserved parking spaces for work, shops and other destinations.
Rail commuters keep their train journeys. Staffed tier 2 and 3 businesses
on high-density commercial land send delivery vans and stake trucks for
stock. Watch a truck load crates at a factory and drop them at the store.
Without a supplier, businesses can import from an edge road or deliver
an order to another shop or a home.

**Footpaths.** Choose **Roads & transport → Walking path** (`%`, or Shift + 5).
Drag across open ground to link streets, homes, shops, parks and platforms.
Hold Shift during a drag for a straight path. Each tile costs §5 plus tree
clearing, with no upkeep. Pedestrians and porters can use either surface.
Convert a path to **Road** for another §5 per tile to allow vehicles.

**Pedestrian plazas.** Choose **Plaza** (`Page Down`) in **Roads & transport** or **Parks & parking**.
Click one tile or drag a rectangle. Each new paved walking path costs §5.
Existing dirt paths upgrade for free. One undo restores the whole area.

You can also paint the forecourt with **Land & zoning → Concrete** (F9).
Select **Roads & transport → Walking path**. Drag to lay a sidewalk or hold
**Ctrl** (**Cmd** on Mac) as you start dragging to fill a rectangle of
open paving. The slab under elevated rail works too. Adjoining sidewalks
share a border. You can also paint concrete under existing paths for free,
or restore dirt paths
by painting grass or dirt. Concrete preserves existing trees and leaves a
small circle of soil around each trunk. A plaza fill goes around the trees.
Repaint a tile with grass or dirt before planting a new tree there.

**Furnish a plaza.** Open **Parks & parking** and click an outdoor sidewalk
to place a **Bench** (F3, §12), **Flower bed** (F4, §8) or **Fountain**
(F6, §40). Each tile can hold one decoration and stays walkable. There is
no upkeep. Bulldoze once to remove just the decoration before repainting.

Each piece adds +3 land value to its eight neighbors, just like a tree.
Walking on or beside the tile refreshes the same **Scenic walk** mood
bonus, up to +3. Put benches on or beside long walking routes. Shoppers
and commuters may take a short breather or read the paper before setting
off again. Passengers can also sit while they wait for a train. Inspect
an occupied bench to see who is there and what they are doing.

**Crossings.** At normal speed, a small lamp on the curb turns green for
pedestrians every six seconds. It goes dark when their turn ends.
Pedestrians queue on each sidewalk and step off in order. They also
line up at closed rail crossings.
Watch for jaywalkers crossing midblock or against the light. A train
can strike someone who slips past the bell.

**Risk-takers.** About 15% of residents have a gold **Risk-taker** tag.
It stays with them through moves, saves and map expansions. Look for it
on a resident’s card or in the starred list in **Census**. Pin a road
and click the driver’s name on an active route to open their card.

Risk-takers jaywalk more often. Behind the wheel they honk sooner, may
pull around a stopped vehicle and can run a red even in light traffic.
They’re also more likely to chance a railway crossing or flee a crash.
When the game picks an offender, a risk-taker gets four times the weight
of an otherwise equally eligible adult. The tag alone carries no penalty.

Inspect a street or level crossing to see its risk and accident history.
Open **Census** for totals or **News** for individual incidents. Survivors
lose mood for four months. A driver who flees can face a police case.

**Ambulances.** An operating hospital can send one ambulance up to 60
road steps. A meat market with room can send a cart up to 120 road steps to the same accident.
Watch both arrival times in **Overview** and click **Show scene** to go
straight to the crossing. Traffic slows both vehicles, but drivers yield to
the ambulance. A short street connection to a hospital can save a life.

When an ambulance arrives first or ties, the risk of death drops by 80%.
For an ordinary road accident, that means 5% instead of 25%. A cart that
wins can collect only a fatality. If the pedestrian survives, it returns
empty. With no ambulance available, the normal accident and market rules
apply. Check **Census → Pedestrian safety** for lives saved.

**Widen a road** with the regular **Road** tool (**5**). Drag a second
road beside the first for four lanes. Add a third along either edge for
six lanes, three each way. The strips must run side by side for at least
three straight tiles. The preview shows how many sections of each width
you'll build. You pay the usual §10 per new tile plus any clearing.

On long stretches, cars use the inside lanes while delivery trucks and
garbage trucks keep to the outside. Inspect any strip to see combined
commuter traffic and active routes.

**Narrow a boulevard** by continuing just one strip for two lanes or
two adjacent strips for four lanes. To go from six lanes to two,
continue the middle strip to bring both curbs inward or an outer strip
to keep that curb straight. Leave three clear tiles on the wider road
for a gentle curve. Allow five when six lanes merge into two along one
edge. The curve shortens near junctions. Bridges, tunnels and level
crossings keep their own designs. Existing cities pick up the change
automatically.

**Inspect** a dispatching building or a road to see the purpose and
destination of an active trip. Both ends need accessible streets. Vehicles
share limited road space and take turns leaving crowded blocks. A trip
ends back at the address that sent it.

At a tight corner, cars, delivery trucks and garbage trucks can back up
to let another driver through. Some honk and edge into the gap. A long
queue keeps its vehicles, even when a train is blocking the crossing.
To silence traffic, switch off **Traffic horns & sirens** in **Menu → Options**.
The little lettering above the bonnet stays visible with the sound off.

Street animation leaves city finances, traffic calculations and saved
cities unchanged. Pause freezes motion. The game honors reduced motion
settings, and map overlays hide street decorations. When inspecting a
crowd, repeated thoughts share a count and a pinned resident gets priority.

### Meet the residents

Use **Inspect** on a passerby for a full-length portrait and choose **Follow**
to travel with them. Street clothes include suspenders, work overalls, argyle
pullovers, belted trench coats, pleated dresses and waistcoats. The eight
designs each come in three fabric combinations. Cubs wear school clothes.
An outfit stays with its owner through a save and reload.

At 3× and 4×, look for the brass fasteners, collar stitching, buck teeth,
tabby stripes and elder spectacles. Residents use both pavements, take eight
poses per stride and sometimes tip a hat or wave when meeting a friend.
**Pause** stops the walkers. Reduced motion keeps their routes visible
with a steady pose. The inspector shows the same outfit even between walks.

Affluent citizens wear charcoal suits with white shirts, burgundy ties and
dress shoes. Their outfit follows their home's current class, including
when they move or the address changes class. All fourteen species, cubs and
elders share the suit option at every zoom level. Tails, wings, shells and
carried items retain their usual layering.

`npm run check` includes the close-up audit. Run `node tools/check-closeups.mjs`
alone to check every solid recipe and 2,688 citizen combinations and generate
before/after sheets in `out/closeups/` (old left, new right).

Inspect a citizen and use **Star** to keep them in Census → Starred residents, or **Follow**
to track their walks and train rides. Stars persist in this browser for that city;
dragging, panning or selecting a build tool stops following. Personal life-event
toasts accompany starred citizens' recorded chapters.

Zoned buildings acquire ivy after 15 years and roof repairs after 25 years since
construction or expansion. Inspect shows the age; old exports begin tracking it
when first loaded. [People finishing work](docs/HANDOFF-PEOPLE-EXTRAS-2026-09-05.md).

Rail drawn over water builds a bridge (§60 per tile; §16 yearly upkeep).
Stations remain on land. Commuters and freight can cross the span.

## The rules are the game

Every equation the sim runs is printed live in the **Rules** tab with the
current numbers substituted, and every constant lives in one file
(`js/sim/rules.js`). The model is the Micropolis `SetValves()` lineage,
re-derived for a 2,000-animal town and measured before it was written down
(`SPEC.md` §4 has the lumped-run numbers; `tools/playtest.mjs` reproduces
them on the real map):

| what | rule |
|---|---|
| residential wants jobs | `rR = (J + 40 − W) / max(W, 40)` |
| commerce wants customers | `rC = (0.22·P + 20 − Jc) / max(Jc, 40) + 0.5·min(0, W/J − 1)` |
| industry sells outside | `rI = (ext · 1.15 · Lab − 1) · 2`, `ext` from a 12.5-year cycle × edge roads × events |
| taxes | neutral rate `n = clamp(9 − P/1600, 6, 9)`; `T = 0.04·(n − rate)` below it, `−(0.10·d + 0.0125·d²)` above |
| demand | leaky integrator, 63% of a step in six months |
| the cap | `Cap = (1200 + 150·parks + 500·large parks + festival) · (1 + 0.5·H)` |
| a lot grows | road within 6 tiles (a footpath also serves homes and shops), `score = V + (LV − Pol − 40)/200 > 0.05`, 70% full, land value permits the storey |
| pollution | every source spreads linearly over its radius; a lone works stinks next door, pigs and skunks dirty their lot, parks are sinks; no wind |
| crime | `40 − 0.5·LV + 0.4·density + 3·jobless in the 3×3 + 40·unemployed share + a market's hill + a street pitch's + open files − police`; above 60 it costs land value and shops; it is also the killing's hazard |
| dread | a meat market smells from its stalls — a stall's 40 over 2 from each, then the hall's 70 over 3 and the exchange's 105 over 4 from all nine tiles; LV −0.8·dread (twice a works); herbivores mind it, carnivores do not; a street seller's pitch smells like a stall and never lowers land value |
| use-zoning | `U` opens predator, prey and all 14 species checkboxes, then paints lots and roads; no checks is mixed, otherwise matching any check is allowed; a gate on homes and jobs; a forbidden road step costs ×6; a repainted household has 3 months to rehome or leaves |
| trespass | `E` forbidden walking tiles on the commute (+4 for a forbidding home or job); `p = min(0.3, 0.02·E·cover/60)` a month — no police, no stop; Zoo prison for a month and a record; trespass does not count as theft |
| rail | a commute is the cheapest walk-and-ride: a step 1, a ride 2/9 (0.22) between stations served by a road or footpath within 6 tiles (the forecourt is walked); riders move at ×4.5, 50% faster than before; traffic and trespass count walking steps only — neutral travel until you step off; a road and a line cross square-on on one tile |
| walls | every area effect radiates by flood fill; a wall blocks it and receives nothing; a road through it is a tunnel, open along the road; a killer's reach stops at a wall (Glades of Arcadia's law) |

The hover card's **WHY NOT** line is computed by the same function that
decides growth — it can only ever say what the rule did.

## Camping through downturns

Families that would leave during a downturn can pitch tents on free land and
remain citizens. Occupied tents block construction and bulldozing. When housing
demand recovers, camping households get suitable homes before new arrivals.
Inspect a tent to see its household and recovery condition.

## Civic campuses

Fire, police, pacification, Large Park and Zoo are 3×3 buildings. Service buildings
can face a road, parking area or paved plaza along any edge. Lay a walking path
on concrete to make a plaza. Vehicles still need roads, and the preview warns
when a site is beyond road service range. Small and large parks can stand alone.
The garden artwork belongs to Large Park and retains its recreation benefits.
Zoo is a separate walled prison with 24 beds. First thefts and lighter crimes
use prison; murder and second thefts use pacification; third thefts or theft
after pacification go to a meat market. A missing or full destination leaves
the case open. Existing saves retain the physical sizes of old buildings.

## The animals

| species | what they want | what they do to the town |
|---|---|---|
| rabbit | parks, trees | litters of three; the Rabbit Warren boon |
| mouse | towers | short lives, big litters; the Mouse Boom |
| fox | land value ≥ 50 | shops; the Fox Market Fair |
| beaver | water, industry | the mill-town workforce; they build dams |
| owl | trees, the zoo | shopkeepers; long lives |
| bear | cottages, trees | sleep from December to March; loyal |
| tortoise | a short commute | live 150 years; a centenary raises the street's value forever |
| raccoon | nothing — they come when it is dirty | the smog readout with a face |
| pig | mud, industry | litters of five; the works' workforce; messy — a tenement of pigs smells like a small factory, and raccoons move in next door; truffle season |
| cow | pasture: cottages and parks | slow, calm; the Dairy Fair |
| wolf | woods, and a town full of things to eat | arrive as a pack; the Wolf Moon |
| cat | flats, shops, mice | shopkeepers; the mouse's other problem |
| hawk | towers | commute anywhere; see the whole city |
| skunk | woods, dirt | nobody's prey; stinks; only pigs and raccoons will live next door; sprays a predator now and then |

**Fire and police.** Both stations cost §500 and §400 a year. Select
Fire station (**F**) or Police (**P**) to see the roads a vehicle can
reach in teal, the lots those roads serve in pale teal, and the six-tile
prevention area outlined in ivory. Inspect a station for its current
assignment, arrival estimate and route in gold.

Each station has one vehicle and can respond up to 24 connected road
steps from its doors. Engines drive 12 steps a month. A crew arriving
during the first month saves the structure. In the second month its
chance falls to 70%. A rescued building usually loses a storey.
Fire prevention reaches 12 tiles from the station. Police deter crime at full strength within six tiles and half strength out to 12.

Squad cars drive eight steps a month on calls and four on patrol. They respond to open cases first.
Arrival gives the investigation a one-time 40 percentage point boost
to the chance of arrest, capped at 95%. Between calls a squad car can
patrol a high-crime building and prevent a burglary while on scene.
The **O** layer shows crime in red and local police cover in blue.

**Traffic stops.** Free squads watch busy junctions between calls.
An officer can spot a driver running a red light or swerving recklessly
up to three tiles away on a straight, open road. Follow the flashing
red lamp or pin the road, station or driver. A routine ticket costs §5
and stays off the driver’s criminal record.

With room to run, a risk-taker has a 30% chance of trying to escape.
A head start and an open road help. Traffic gives the squad time to catch
up. A getaway opens an evasion case. If caught, the driver pays §20.

**Pursuit crashes.** A fleeing driver can skid into another car or a
pedestrian. Bends and congestion make a crash more likely. A collision
ends the chase and traffic backs up while the police secure the scene.
For a vehicle collision, the driver pays the usual §20 pursuit fine and
the city spends §25 on clearance.

Hitting a pedestrian during a pursuit leads to a **vehicular assault**
case in place of the ticket. The courts apply the same sentencing law
as for a predator killing, even when an ambulance saves the patient.
Pin the road or station to see who was involved. Follow the outcome in
**News** and find the totals in **Census**.

**Road access.** Measure up to **six tiles** from the nearest edge of the building.
A 3×3 parking lot can sit between the street and three rows of homes, shops
or factories. The seventh row from the road needs another connection.

Homes, shops and passenger stations also accept footpaths. Stations need a
clear walk across the forecourt. Factories and city services need a road.
Parking areas need one street entrance. Truck depots, warehouses and the dump need a street
along their edge for vehicles. Parks can stand on their own.

Press `O` to cycle to **Roads & paths**. The six shades run from sand
at one tile to deep violet at six. Rust marks a site without access.

**Walls.** `6` lays a wall like a road (§8 a tile). Smells, dread, the
crime a hall casts, fire and police cover and the land value a park lends
all go *round* a wall instead of through it, and so does a killer's reach —
a walled prey compound is safe from the wolf next door. Lay a road across
the wall and it is a tunnel: the traffic passes, and so does the smell,
along the road and nowhere else.

**The player's line.** `U` opens a checklist for *predators*, *prey* and
each of the 14 species, then paints any lot or road. No checks means *mixed*
(the default, which plays exactly as before); otherwise an animal is allowed
when it matches **any** checked box. Thus a district can be fox + rabbit,
predators + bears, or any other union. A household whose street is repainted
against it has three months to find a home within twelve road tiles or it leaves. The trip budget for jobs and shopping walks is 80 walking steps. Comfortable commute length varies by species. Commutes
prefer the legal way round — a forbidden road step costs six legal ones in
the search — but an animal whose only way to work crosses the line walks
it, and under police cover it is stopped: a month in the cells and a record,
and the third offence meets the sentence table. Rail is neutral
travel; only where you step off counts. The `O` overlay keeps rust for
predators and teal for prey, gives each species a stable colour, and blends
the checked colours for a combined zone; the tile card names the exact union.

**Waste collection.** In **Infrastructure**, place one 9×9 city dump (`J`)
along a road away from homes. Red shading shows the drop in land value, up to 50 points at
the edge and fading over ten tiles. Add 2×2 garbage depots (`Q`) along
roads that lead to the dump. Each sends one truck to collect from up to
750 residents within 32 road steps of its gate. A truck can haul its
load any distance to the dump. Preview a depot to see pickup streets in
teal and the haul to the dump in gold. Amber marks missed homes. Inspect
any depot for its route, stops and workload. [Campaign details](docs/CAMPAIGN.md#sanitation-and-garbage).

**The Great Work.** In Free Play or from Chapter VI, choose **Culture →
The Great Work** or press `!`. Reserve a 13×13 site with one edge against a
road. The §2,500 foundation includes 60 crates. Clearing trees costs extra.
Once the site exists, the same shortcut takes you back to it.

Inspect the site to set a monthly spending limit or pause construction.
In Campaign, unemployed residents within reach can take two-year terms
before regular hiring. In Free Play, regular employers hire first.
Supply it with nearby workshops, a delivery depot or a warehouse. Shops
get first call on goods. At the standard §46 limit, 30 builders can open
the plaza in four years and finish the monument in a century. At §136,
90 builders can finish in 33 years and four months. A shortage of labour,
cash or deliveries slows the work. Pausing preserves progress for §1 a
month and leaves completed sections open.

Each opening welcomes five more visitors. The dedication roll records
their neighbours’ names, months on the crew and contributions to each
section. The finished limestone boar overlooks room for 30 visitors,
with +8 mood and +1,800 population capacity across the city.

**Rail.** In **Roads & transport**, lay tracks with `7` and add two ground
stations with `8`. Each §300 platform spans three straight ground rail
tiles. Click the middle or click the end of the line to fit the platform
inward. Leave bends, switches and crossings outside the platform.
Bulldozing any part removes
the whole station for §6 and keeps the track. Existing one-tile stops
in saved cities keep their original size.

Each connected network runs a steam locomotive and coach automatically.
Riders can approach from a road or footpath within six tiles of any
part of the platform and board at the middle. Inspect the platform to
check access and see the trains on the line.
The commuter calculation still charges 2/9 of a walking step per rail
step. Rail travel adds no road traffic, and a wolf may ride through
prey-only streets until it steps off. The Census counts riders separately
from trains.

**Level crossings.** Drag straight rail across a two-, four- or six-lane
road, or build the road across an existing line. Continue past both edges.
The gates close across the whole street until the last car clears. A driver
who runs the gate can hit the train. Crews close the crossing briefly and
charge the city §25. Inspect the crossing for its collision count.

**Elevated rail.** In **Roads & transport**, choose **Elevated rail** (`Shift+6`,
§60 per tile). Bring the straight end of a raised line up to the end of a
ground line on clear land to form a ramp. A train can then climb from a
ground yard onto the viaduct. A track crossing underneath stays separate.

Choose **Elevated station** (`Shift+8`, §900) and click the middle of three
straight raised tracks. Leave room for a 3×3 platform with stairs at two
opposite corners. Give passengers a road or footpath within six tiles of
the platform edge. The viaduct and station come with concrete paving on land.
Lay a road, railway or footpath through the middle before or after building
the station. Keep the stair landings and ramps clear. Bulldozing removes
the station first, then the raised track, leaving the route underneath.

**Rail yards and stations.** Under **Roads & transport**, choose a design.

- **Rail yard** houses the locomotive workshops and water tower.
- **Commercial rail yard** has a gantry crane, delivery trucks and freight cars.
  Connect plain roads to both arrowed gates on the same long side, at tiles
  three and seven. Delivery vans and warehouse trucks enter at the first gate,
  unload at the crane and return by the second. Inspect the yard for the
  outside rail connection, gate status and goods exported last month.
- **Passenger station** adds a working stop under a glass vault. Animals
  can board and alight at the central platform. Provide a clear walk to a
  road or footpath within six tiles of any edge and connect another accessible station.
  Inspect the building to check access.

Place any of the three on a 7×9 patch of
open ground, over a straight railway or in a gap between two pieces of track.
The preview aligns with existing rails and marks both entrances. Connect the
middle of each short end for through service. The sidings merge into one track
at each gate. The yard costs §1,200 plus any tree clearing and includes the
nine tiles of main line. Its controls open when you build it.
Inspect any of its 63 tiles or choose **Manage trains** on a connected
line to return. With two connected stations, **Buy train** adds an engine
and one passenger car for §600. Use **Add car** beside a train to attach
one more for §150. Each train's colours match the picture in the inspector.

A line can schedule up to six trains with up to six cars each. On short
lines trains take turns making a round trip. On longer lines they can run
together. Yards on one line share the fleet. If you cut or shorten the
track, surplus stock waits in storage until it fits again. Bulldozing a
yard removes its rolling stock and leaves the railway open.
Removing a passenger station also converts its central stop back to plain track.

**Meat markets.** Place either market within six tiles of a road or next to parking or a paved plaza. Press `H` before placing it to switch between Light and Grand. The preview shows the new footprint and cost. Existing shops in older saves keep their original size and growth limits.

The counter shows cuts ready for sale. Each animal in the pen has a scheduled market date. If the counter is bare, inspect the market to see the next expected date. **Empty Hooks** appears only when that market has run out of cuts and its pens are empty.

| Build tool | Cost | Growth | Fresh cuts | Pen places |
| --- | ---: | --- | ---: | ---: |
| `4` Meat market, 3×3 | §12 | Light. Grows from a bare site through stages 1–4. | 40 | 2 |
| `&` Grand meat market, 9×9 | §600 | Heavy. Opens at stage 4 and can reach stage 6. Available in free play or from Chapter 5. | 160 | 8, 16 or 32 across four enclosures |

**Crime and punishment.** Any adult may kill a neighbour — carnivores
likely, the unemployed twenty times likelier ("no jobs means hungry
wolves"), prey rarely — and a grey-market meat market is the buyer.
It pays the mayor an untaxed cut, casts a dread that takes twice the land value
a works does, and herbivores move away from it. Where no market reaches — or
the trade is prohibited — carnivores sell meat off the kerb instead, and the
pitch moves from street to street every month: the smell and the killing
walk with it.
Every incident opens a six-month file; police cover is the monthly chance of
an arrest, and one arrest in twenty takes the wrong animal, chosen by
proximity. The street sees it: the killer walks to the neighbour's door, a
sack falls over the neighbour and is tied, and the killer walks home with
it over a shoulder (click it — the card says who is in the sack). A convicted predator goes to the **pacification centre** (`V`)
and comes home fixed: no litters, never a killer, prey next door stop
fearing it; a convicted prey animal, or anyone already fixed, is sold at the
hall. The Butchers' Guild will sell you a licence. Nothing in it is a gate,
and the ticker names everyone.

**Predators and prey.** Rabbits fear foxes, wolves and hawks; mice fear
foxes, owls, cats and hawks; pigs and cows fear wolves. A prey household
loses mood for every predator species living next door — unless someone in
it is *friends* with that species. Such friendships form slowly (the pair is
wary) and count double in the Zoo City index. The bridge is a friendship,
never a wall.

Species are weights, never gates: a factory belt by the river fills with
beavers, a leafy suburb with owls, a dirty core with raccoons. The census
card prints the histogram and a one-line city character ("a beaver
mill-town with a fox problem").

## Instruments

- `tools/playtest.mjs --layout balanced|dormitory|millbelt --schedule 15:13,22:7`
  — a scripted mayor on the real map; the SPEC's acceptance targets.
- `tools/camprobe.mjs --cams 0,1,2,4,10,40 --police 1 [--cap 0]` — what a
  camera network buys and what it costs: clearance, wrongful arrests,
  exonerations, and the columns that must NOT move. `--cap 0` switches the
  brake off so it can be A/B'd at the same camera count.
- `tools/check.mjs` — 534 checks: ledger conservation to the §, valves
  bounded, no NaN, the dangling-id law, rosters and capacities, commutes on
  roads, determinism, save → load → continue hash-equal, input-log replay,
  the crime-and-punishment invariants, the walls (the flood reproduces the
  square byte-for-byte on a wall-less city, then cuts a works' smell behind
  a wall and leaks it through a tunnel), the player's line (the weighted
  commute is the BFS tile-for-tile with no line; a rabbit takes the legal way
  round a predator-only road and a fox the short way; two years after a
  repaint nobody lives or works where the line forbids; a forced month stops
  the exposed and the third offence meets the table), rail (a line beside
  a road rides at a known cost with the ride bit on the track and not at
  the platforms, traffic counts walking steps only, a wall across the line
  is a tunnel open along the track, bulldozing a station makes the commute
  walk, riders on the scripted city each no slower than the walk), what a
  station buys (covering the town makes a fire rarer and not merely
  differently placed; off a beat the building always goes and on one the
  engine saves most of them; the rubble clock counts itself down and the
  bulldozer is only impatience; a burglary needs no police station to happen
  and none at all means nothing is investigated; the file stains cap; every
  line the events tick says goes on the record), the play camera (a town
  renders to something that is not a blank rectangle; the cached GROUND layer
  does not follow the world without an `invalidate()` and a per-frame BUILDING
  does; a blit scales by the transform; `rgba()` fills blend instead of
  painting black; both instruments import the one mayor), the cheat op (booked under `cheat`,
  logged, replayed, clamped, never undone, lifts a receivership at once),
  road access as ONE standard (the field and the door search are the same
  number two ways, walls and all; a block is asked about the whole of it and a
  zoo about all nine of its tiles; every side is a door and a citizen leaves by
  the near one; a platform three tiles off the road is a door, its forecourt is
  walked tile by tile and priced by who is crossing, and it is refused if that
  ground is a river or a house; a bare wall shuts a door and a tunnel opens it;
  the growth rule reads the road ONLY through `served` — two lots at one and
  three tiles cap and score alike; the doors the card lists and the edges the
  commute graph rides are the same list in the same order, after a build, two
  years, a reload and an op; a building that GROWS across a forecourt closes it
  and everyone walking it re-plans that month; `ROAD_REACH` is a knob and the
  overlay survives it moving; the overlay paints six distance bands and a warning colour, reddens only what
  asked, and the card says the distance in words),
  `budget.post` as the only cash mutator, relative imports, no
  `Math.random`, the sim blind to browser preferences, the title screen
  mounted over the owner's art, every sprite pixel a palette key, every
  anchor inside its sprite, 16/16 road masks, the painter key.
- `tools/play.mjs --years 20 --every 24` — **watch the game play itself.** The
  scripted mayor builds a town in the real sim and `js/render.js` — the file
  the browser loads — photographs it through `tools/headless-canvas.mjs`. No
  browser, no dependencies, no second copy of the drawing. The shutter can be
  a clock (`--every`, `--at 2003-06`), a camera roll (`--film 24 --fps 12`, so
  the walkers move), or **the news itself**: `--when "^FIRE" --after 0,2,4,6`
  fires on a ticker line, points the camera at the coordinates that line
  carries, and comes back months later to the same spot. Every shot is
  captioned with the town and the watched tile in words.
- `tools/accessprobe.mjs --rig deep` — a town the scripted mayor would NOT
  build (quarters seven deep roaded on one side, a line set three tiles back),
  because she rings every 6×6 and lays her line along a ring, so in her towns
  the footprint rule lifts nothing and no animal ever crosses a forecourt.
  In the deep rig at its default thirty years: 418 zoned lots the rule
  refuses with the real distance on each, 2 of 2 platforms that are doors only
  under the standard, and **46 commutes crossing 184 tiles of forecourt** (at
  `--years 20`, 39 crossing 156). Those last two move with the years, with the
  rail knobs — a faster train carries more of the town — and with the weather,
  because this rig runs WITH disasters: it exists for the case a fire moves a
  forecourt, so switching fires off would be switching the case off. A number
  quoted beside a command has to be the number that command gives, and these
  were re-measured at HEAD. `--cost` times the two hot paths and prints the
  town it timed them on; `--rig many` is a cost worst case rather than a
  town.
- `tools/accessprobe.mjs --layout millbelt` — what road access reaches and
  what it refuses: zoned lots by the distance the RULE reads beside the
  distance their own tile reads, how many sides each lot is entered from,
  the works the old frontage rule capped, every platform and whether the old
  adjacency rule would have reached it, served and unserved zoos, and the
  reason on every lot the rule refuses. `--save FILE` reads a real town.
- `tools/mayor.mjs` — the scripted mayor, hers alone. `playtest.mjs` prints her
  curves and `play.mjs` photographs her town; when the two disagree it is a
  flag and never a second mayor.
- `tools/serviceprobe.mjs --only fire --forced 6` / `--only police` — what a
  fire station and a police station actually BUY, over 40-year runs at 0 / 1 /
  2 / 4 / 12 of each. Fire asks its two questions with two instruments,
  because a fire is a supercritical branching process (two months × four
  neighbours × 0.3) that eats a whole block or none of one, and a 40-year run
  rolls about three: HOW OFTEN is exact arithmetic off `fireExposure()`, HOW
  BAD is measured with fires forced through the real roster card.
- `tools/shots.mjs --scene` — the depth-sort proof: a 12×12 block with every
  building family and twenty walkers at fractional positions, including one
  on a tile seam and one in front of the tallest tower.

## Design record

`SPEC.md` is the specification a three-design panel converged on
(systems-first, zoo-first, ship-first; three judges). `BACKLOG.md` holds the
labelled later layers. The art is text: every sprite is rows of palette keys,
built things are box solids through a z-buffer rasteriser, animals are
hand-authored.

The civic buildings are satire and are designed to earn it. The meat market,
the police station, the Pacification Centre and the camera network are all
optional, all expensive, and none of them fixes the thing it is sold against:
a town blanketed in cameras solves nine crimes in ten instead of two, takes in
ten times as many innocent animals, and its crime number falls only because a
fifth of the animals have left. `docs/PROPOSAL-CAMERAS.md` is the design
record for the newest of them; SPEC §9d is what shipped.

## Licence

MIT.
