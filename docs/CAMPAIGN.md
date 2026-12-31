# The river city campaign

Choose **Campaign** when founding a city. Open **Reports → Overview → City
Charter** to see the current targets, what still needs work and which tools
open next. Select any chapter to preview it or revisit its date. A special
edition of *The Zoo City Gazette* marks each new chapter. Free Play remains
the default and offers the full toolbox immediately.

## Chapters

Meet all the goals together at month end. A missed month resets the current
streak. You keep your completed chapters, grants, deliveries and awards.
Chapters I–V take three consecutive months each. Chapter VI takes six.
The harvest must cover the **target** population in every chapter with a
population goal. New births above the target won't spoil a qualifying harvest.

| Chapter | Residents | Food per farm | Additional goals | Grant on completion |
| --- | ---: | ---: | --- | ---: |
| I · The River Settlement | 100 | 25 | House 90% of residents. Supply all developed tiles with water and power. | §2,500 |
| II · Company Town | 350 | 50 | Employ 12 shop workers and 20 factory workers. | §3,500 |
| III · The Growing City | 650 | 100 | Open a doctor’s office and a library. Give two stops on one rail line street or footpath access. | §3,000 |
| IV · The Industrial Age | 950 | 150 | Haul 40 goods by truck, including exports, from Chapter IV onward. Meet demand at 60% of shops. | §3,500 |
| V · The Sanitation Crisis | 1,200 | 200 | Connect a dump, collect from 90% of residents and reduce the backlog to at most 25% of the population. | §2,500 |
| VI · The Metropolis | 1,500 | 400 | House 90%, supply water and power in full, collect from 85%, keep cash at or above zero and lay the foundation of the Great Work. | §1,200 |
| VII · The Great Work | — | 400 | Finish the monument. | Campaign victory |

Each of the first six chapters also offers a **§500 civic award**, paid once
during that chapter. In order, run five farms, make a van delivery, carry a
rail commuter, export by rail, operate a hospital and reach 75% approval.
Skipping an award never blocks promotion. Tooltips and the Charter show where
each tool opens. The heavy zoning options arrive in III, the warehouse and
commercial rail yard in IV, garbage services in V, and nuclear power in VI.

## The final stone

In Chapter VI, reserve a **13×13** plot by a road under **Culture → The Great
Work**. Keep labour, funding and materials coming. Unemployed residents who
can reach the site can sign on for two years before regular hiring. Shops
have priority on supplies. Nearby producers can send handcarts up to 20
steps, or delivery depots and warehouses can bring materials from farther
away. Pause the project for §1 a month to protect progress.

The Charter records six openings, from the Western Steps to the crown.
At full strength 30 workers take a century. Raising the monthly limit from
§46 to §136 allows 90 workers, who can finish in 33 years and four months
under ideal conditions. Interruptions extend both estimates.

**The last stone wins immediately**, even if the city has yet to hold all
six Metropolis months. The Gazette records the dedication and the game
attempts an autosave. Choose **Keep building** to return to the same city.
Reopen the edition from Chapter VII whenever you like. Removing the monument
later leaves the win on record.

## Farms and food

A farm occupies 2×2 tiles, costs §100 plus tree clearing, costs §20/year, and
offers 12 jobs. It must touch a road at placement — any road tile, not
necessarily one joined to the town's road: the machine checks adjacency, never
connection — with at least one footprint
tile within three tiles (including diagonals) of edge-connected river water.
Isolated ponds do not qualify. Selecting Farm highlights floodplain; the
placement ghost checks clear ground and road access for the whole footprint.

Output requires the existing whole-footprint road-access rule and no flooded,
burning or rubble footprint tile. Losing all nearby roads or flooding stops
production. Output has no staffing gate, consistent with existing public
services. Four farms support 100 villagers at first. Seven support 350
in Chapter II, 700 in III and 1,050 in IV. Farm workers earn wages and pay
taxes. Campaign farms leave room for shops in the commercial demand calculation.

Campaign births and new arrivals require remaining food capacity. The final
arriving household can be smaller to fill the remaining food places. Existing
residents survive shortages but receive −20 mood, and no chapter completes
without enough farm food for its target. Meat inventory, predation and
logistics remain separate; farm capacity supports all villagers. Food
assistance adds one place per poor resident to the mouths fed (arrivals,
births, the mood penalty) and is shown on the status line as "+N on aid"; it
does not count toward a chapter.

Four farms offer 48 jobs and feed 100 villagers. A fifth farm earns the
first civic award and provides extra jobs while you wait for Company Town.

## Cemeteries

A cemetery is 6×6, costs §300 and §60/year, and has no workers, road
requirement or coverage radius. As specified in the generations proposal,
it reads the permanent citywide archive. Inspect it to search remembered
citizens by name, species or departure/death cause and open their records.
The latest 200 matching records are shown; search covers the entire archive.
Existing funeral friendship and mourning rules remain unchanged.
Only one cemetery may exist per city, in both campaign and sandbox. It unlocks
in Chapter 2. Older 2×2 cemeteries remain intact and count toward the limit;
demolish and rebuild to use the new size. Demolition never deletes the archive.

## Health overlay

Use the ✚ health button or cycle overlays with O. Teal shows doctor coverage
(+2% lifespan), blue shows hospital coverage (+3%), and uncovered tiles remain
untinted while any medical facility operates. If none operate, residential
zones turn red to highlight the citywide −3% penalty. The legend shows the
operating facility count and remains visible while the overlay is selected.

## Doctors and hospitals

Doctors’ offices open in Chapter III and hospitals in Chapter IV.

| Facility | Footprint | Build | Annual upkeep | Jobs | Coverage |
| --- | --- | ---: | ---: | ---: | --- |
| Doctor’s office | 2×2 | §600 | §180 | 4 | Fourteen tiles from the footprint |
| Hospital | 3×3 | §4,000 | §1,200 | 16 | Nearest half of the map’s tiles, exactly like a university |

Both require adjacent roads for placement, and road access and a dry,
unburned footprint to operate. Coverage respects walls and gates. Selecting
either tool shows existing coverage. As with other public services, there is
no staffing gate. Healthcare also operates in sandbox cities.

Residents of homes within doctor coverage receive **+2% natural lifespan**;
hospital coverage gives **+3%**. Hospital care wins and overlapping facilities
never stack. Homes outside coverage have normal lifespan if at least one
medical facility operates anywhere in the city.

With **no operating doctors or hospitals**, everyone receives **−3% natural
lifespan**, including unhoused citizens, citizens in custody and livestock pens.
This also applies before healthcare unlocks. A facility without road access,
or with flooding, fire or rubble, does not count.

Effects follow current coverage and operation at the monthly aging check.
Moving or losing service removes the local bonus; restoring a facility removes
the citywide penalty. Residents past the adjusted lifespan can die at the next
aging check. Natural lifespan rolls remain unchanged. Older saves still load
former care credits for compatibility, but these no longer affect lifespan or
accumulate. Care changes natural aging deaths only, not violence or disasters.
Illness and hospital admissions are not simulated.

## Sanitation and garbage

| Facility | Footprint | Build | Annual upkeep | Jobs | Villagers served |
| --- | --- | ---: | ---: | ---: | ---: |
| City dump | 9×9 | §1,200 | §240 | 8 | Entire city |
| Garbage depot | 2×2 | §800 | §180 | 8 | 750 per depot |

**Site the dump first.** Place it on clear ground touching a road, preferably
away from homes. Land value drops 50 points next door, 45 two tiles away and
so on through 5 at ten tiles. The nearest edge counts, including diagonals.
The loss persists during closures. The red preview shows the affected area.

**Connect the neighborhoods.** Each dry, undamaged depot uses the road gate
closest to an operating dump. The gold line previews the connection. A haul
to the dump can be any length. A truck collects from homes with a road door
within 32 road steps of its depot. Bridges and road tunnels count. Closing
a link can interrupt a route. Inspect any depot for its status and stops.

Teal highlights pickup coverage. Amber marks missed homes. Addresses with
fewer possible trucks get priority, then nearer stops. Nearby depots can take
overflow. Each collected resident counts once. A fully served home emits half
its usual mess. Partial service earns a proportional reduction. The monthly
service calculation runs independently of the animation, game speed and view.

**Clear the backlog.** Chapter V gives six full months of grace. Each resident
then generates one unit of refuse a month. A pickup removes that unit. Spare
capacity on working rounds also removes old refuse in proportion to the share
of people served. The backlog caps at six months of current population and
adds eight residential pollution points per unit per resident, up to 40.

Reach 1,200 people, sufficient farm food, an open dump, **90% pickup coverage**
and a backlog of at most **25% of population** for three consecutive months
to enter Chapter VI. The grace period starts only once.

Older saves retain their 3×3 works as working disposal sites without expanding
over neighbors. If several exist, their penalties do not stack. New construction
allows one dump per city. Outstanding sewage transfers to the refuse backlog
on the next collection month.

## Persistence and verification

Older five-chapter cities retain their tools and farm yields. Chapters I–III
enter their new equivalents. Their changed goals start a fresh streak.
Sanitation Crisis cities enter V with their existing backlog and streak.
Metropolis cities enter VII with their existing Great Work progress, or
receive credit immediately if it was already complete. Missing historical
dates stay blank. Cities saved before Campaign remain in Free Play.

The campaign record saves chapter dates and streaks, grants earned through
promotion, optional award history, freight progress and refuse. The
dedication snapshot survives replacement of the monument and expiration
of old news items. Load validates these records. Replay starts from the
original seed and mode.

Run `node tools/check-campaign.mjs` for chapter goals, actual settlement
growth, grants, service failures, legacy migration, victory, continuing play
and replay. The full `npm run check` suite also exercises the toolbox,
infrastructure, budget, the Great Work and Free Play.
