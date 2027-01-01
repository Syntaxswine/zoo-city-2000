// rules.js — THE ONE OBJECT the Rules tab, the hover card and the playtest
// read. Every constant the sim uses lives in KNOBS; every equation the player
// can read lives in RULES with a `live(world, c)` that substitutes the current
// numbers. If a rule is changed here, the game, the panel and the sweep all
// change together — there is no second copy. SPEC §4–§9.

import { USE_SPECIES } from "./use.js";

export const KNOBS = {
  // Citywide networks. Capacities count developed tiles. Value and
  // pollution are measured at the first tile outside the site.
  UTILITIES: {
    well: { label: "Well", side: 1, service: "water", capacity: 36, upkeep: 12, pollution: 0, value: 0, radius: 0 },
    pump: { label: "Water pump", side: 3, service: "water", capacity: 480, upkeep: 108, pollution: 0, value: 0, radius: 0 },
    coal: { label: "Coal plant", side: 5, service: "power", capacity: 640, upkeep: 300, pollution: 60, value: -50, radius: 10 },
    oil: { label: "Oil plant", side: 4, service: "power", capacity: 440, upkeep: 240, pollution: 35, value: -32, radius: 8 },
    wind: { label: "Wind turbine", side: 2, service: "power", capacity: 64, upkeep: 36, pollution: 0, value: 3, radius: 3 },
    nuclear: { label: "Nuclear plant", side: 7, service: "power", capacity: 2400, upkeep: 804, pollution: 10, value: -12, radius: 5 },
    solar: { label: "Solar farm", side: 4, service: "power", capacity: 288, upkeep: 96, pollution: 0, value: 3, radius: 3 },
  },
  OUTAGE_COST: { water: 2, power: 4 }, // cost per unserved tile per year
  WATER_NEAR_HOME: 6,       // local wells, fountains, rivers and ponds
  // Narrative campaign and public infrastructure.
  FARM_CAPACITY: [25, 50, 100, 150, 200, 400, 400],
  FARM_JOBS: 12,
  CHAPTER_MONTHS: 3,
  CHARTER_TERM: 24, // campaign builders return to the job market after two years
  GARBAGE_STEPS: 32, // from the depot gate to a doorstep, along roads
  DUMP_RADIUS: 10,
  LV_DUMP: 50,
  SANITATION_MESS_CUT: 0.5,
  INFRA_CAPACITY: 750,
  SANITATION_GRACE: 6,
  SANITATION_GOAL: 0.9,
  WASTE_GOAL: 0.25,
  WASTE_MAX_MONTHS: 6,
  UPKEEP_FARM: 20,
  UPKEEP_CEMETERY: 60,
  UPKEEP_SANITATION: 240,
  UPKEEP_GARBAGE: 180,
  UPKEEP_PARKING: 24,
  PARKING_SPACES: 8,
  PARKING_LINKED_SPACES: 10, // five bays per row when the cross aisle moves to the ends
  UPKEEP_PARKING_STRIP: 12,
  PARKING_STRIP_SPACES: 5,
  PARKING_FEE: 2,           // one payment per arrival at a metered public lot or strip
  PARKING_WALK: 20,          // road steps between a gate and a home or visitor destination
  UPKEEP_DELIVERY: 120,
  UPKEEP_WAREHOUSE: 720,
  WALK_GOODS: 20,          // total walking steps, including both doorways
  DELIVERY_RANGE: 56,
  WAREHOUSE_RANGE: 192,
  WAREHOUSE_TRUCKS: 12,
  DELIVERY_LOAD: 20,
  WAREHOUSE_LOAD: 80,
  WAREHOUSE_STOCK: 720,
  RAIL_MARKET: 0.55,       // industrial demand from a working export yard
  GOODS_CONGESTION: 18,    // trips per two-lane street before deliveries slow
  // cadence
  TICKS_PER_YEAR: 12,
  // capacities per tier (index 0..3)
  R_CAP: [0, 4, 10, 24],
  C_JOBS: [0, 3, 8, 20],
  I_JOBS: [0, 4, 10, 24],
  // (No LARGE_PARK_JOBS: parks have no workers — the owner, 2026-09-07. The twelve a Large Park listed were a leftover from when the garden was the zoo.)
  ZOO_JOBS: 8,
  ZOO_BEDS: 24,
  UPKEEP_ZOO: 1500,
  STATION_JOBS: 4,          // a fire or police station employs four (C-type jobs)
  // demand
  VALVE_LAG: 0.15,          // leaky integrator gain: 63% of a step in 6 months
  JOB_SEED: 40,             // +40 jobs pull on an empty map
  C_PER_CITIZEN: 0.22,      // internal market: shop jobs wanted per citizen
  C_SEED: 20,
  I_EXT_GAIN: 1.15,
  EXT_CYCLE_TICKS: 150,     // 12.5-year external cycle
  EXT_CYCLE_AMP: 0.10,
  EDGE_ROAD_BASE: 0.85,
  EDGE_ROAD_STEP: 0.15,
  EDGE_ROAD_MAX: 3,
  TAX_BELOW_GAIN: 0.04,
  TAX_ABOVE_LIN: 0.10,
  TAX_ABOVE_SQ: 0.0125,
  NEUTRAL_MAX: 9,
  NEUTRAL_MIN: 6,
  NEUTRAL_PER_P: 1 / 1600,  // n(P) = clamp(9 − P/1600, 6, 9)
  CAP_BASE: 1200,
  CAP_PARK: 150,
  CAP_LARGE_PARK: 500,
  CAP_H_GAIN: 0.5,          // Cap × (1 + 0.5·H)
  // lots
  ROAD_REACH: 6,             // from the nearest edge of a site, including across parking
  LOCAL_SCALE: 200,
  LOCAL_CLAMP: 0.3,
  SMOG_REFUSE: 60,
  GROW_THRESH: 0.05,
  SPROUT_P: 0.25,
  GROW_P: 0.10,
  DECAY_THRESH: -0.15,
  DECAY_P: 0.10,
  FILL_TO_GROW: 0.7,
  R_FILL_TO_DECAY: 0.5,
  LV_TIER: [30, 60],        // LV < 30 → tier 1 max, < 60 → 2, else 3 (R and C)
  // Blocks (SPEC §3b, sim/blocks.js): a tier-3 High lot with three High lots of its zone at tier ≥ 2 round it, ≥ 70% full together, may join them into a 2×2; a 2×2 with five such round it into a 3×3.
  BIG_BONUS: 1.25,          // a block holds side² × 1.25 of a tier-3 lot: R 120 / 270 · C 100 / 225 · I 120 / 270 · M 80 / 180
  BIG_P: 0.10,              // p = BIG_P · score a month for a window that qualifies (GROW_P's number; FILL_TO_GROW is its fill gate)
  // fields
  // Pollution: SC4-style additive sources with linear falloff over a radius
  // (a single works stinks next door; a block interior saturates). No wind.
  EMIT_I: [0, 25, 45, 70],
  EMIT_I_RADIUS: [0, 2, 3, 4],
  EMIT_C: [0, 0, 4, 10],
  EMIT_C_RADIUS: [0, 0, 1, 2],
  EMIT_ROAD: 2,
  EMIT_TRAFFIC_DIV: 4,
  EMIT_TRAFFIC_MAX: 28,
  EMIT_ROAD_RADIUS: 1,
  EMIT_TREE: -4,
  EMIT_PARK: -12,
  EMIT_PARK_RADIUS: 2,
  EMIT_FIRE: 50,
  EMIT_FIRE_RADIUS: 3,
  MESS: { pig: 1.5, skunk: 1.0 },  // mess/stink per animal at home, over 1 tile — a full tenement of pigs is a small factory
  MESS_RADIUS: 1,
  // services (the owner: "police and fire is noticeably absent")
  FIRE_RADIUS: 12,          // prevention spreads from every tile of the station
  RESPONSE_RANGE: 24,       // road steps from a station door
  FIRE_SPEED: 12,           // engines can reach the last covered street in two months
  SQUAD_SPEED: 8,           // dispatched police can reach the edge in three months
  AMBULANCE_RANGE: 60,
  FIRE_SPREAD: 0.3,
  FIRE_SPREAD_COVERED: 0.1,
  FIRE_START_COVERED: 1 / 6, // a covered lot is picked as a fire's origin at one-sixth the weight: unlikely, never impossible
  FIRE_SAVED: 0.7,          // last-month rescue chance. An engine arriving the first month always saves the walls instead of
                            // going to rubble. Until session 8 a covered lot burned down exactly as often as an uncovered
                            // one — serviceprobe measured 1.00 buildings lost per fire at 0%, 28%, 71% and 100% cover.
  RUBBLE_MONTHS: 6,         // rubble clears ITSELF after this long and the plot is eligible again (the owner: "it just takes
                            // a few months before its eligible again"). The bulldozer is now a way to be impatient, not a tax.
  POLICE_RADIUS: 12,        // half strength beyond POLICE_NEAR
  POLICE_NEAR: 6,
  POLICE_EFFECT: 60,
  // THE CAMERA NETWORK (SPEC §9d, docs/PROPOSAL-CAMERAS.md). A camera watches
  // the STREET, not a circle: from the tile it stands on it walks connected
  // road tiles CAM_REACH steps and paints each one and the frontages that
  // street serves. It never enters computeCrime — clearance, never deterrence.
  CAM_REACH: 2,             // connected road steps. Each watched kerb covers ROAD_REACH tiles.
  CAM_NEAR: 1,              // full effect within one road-step, half beyond; at CAM_REACH 2 this is what makes the field graded at all
  CAM_EFFECT: 60,           // the same scale as POLICE_EFFECT, so the card can print both and a player can compare them
  CAM_ARREST: 0.30,         // added to the ARREST roll at a covered scene, and to NOTHING else. Larger than ARREST_COVER 0.18 because it is bought one tile at a time: a covered scene clears at 88.2% over the five rolled months against 21.8% dark
  CAM_WRONGFUL: 0.10,       // … and names the wrong animal 15% of the time against the standing 5%. The picture is not a witness
  CAM_MOOD: 12,             // what a watched street costs an animal that lives on it — against CRIME's mean −5.14, a killing's fear −15 and the dread cap 25. Waived for anyone already burgled: the owner's ruling
  CAM_CAP: 400,             // THE BRAKE, and the only one. Taken off the capacity law in proportion to the watched share of homes — ABSOLUTE, not comparative, so a blanket is the case it bites hardest in. Between CAP_PARK 150 and CAP_ZOO 500: a fully watched town gives back nearly three parks of desirability
  CRIME_BASE: 40,           // crime = 40 − 0.5·LV + 0.4·density3 + 40·(U/W) − police, 0..100 (Micropolis: 128 − LV + density − police)
  CRIME_LV: 0.5,
  CRIME_DENSITY: 0.4,
  CRIME_UNEMP: 40,
  CRIME_HIGH: 60,           // above this: LV −10, shops' local score −0.2
  CRIME_LV_PENALTY: 10,
  CRIME_C_PENALTY: 0.2,
  CRIME_MOOD: 0.3,          // mood lost per point of crime at home above 40
  CRIME_MOOD_FROM: 40,
  HEIST_CRIME: 70,          // a shop above this can be robbed
  LV_BASE: 35,
  LV_CENTRE: 40,
  LV_CENTRE_RADIUS: 24,
  LV_NATURE: 3,
  TREE_MONTHS: 6,           // personal memory, refreshed by walking past a tree
  TREE_MOOD: 3,
  PARK_GUESTS: 1,
  LARGE_PARK_GUESTS: 5,
  POND_GUESTS: 2,
  DECO_FOUNTAIN_GUESTS: 5,
  PARK_STAY: 2,             // whole months relaxing between entry and exit
  PARK_MOOD: 10,
  PARK_MONTHS: 12,
  PARK_WALK: 80,            // travel only, separate from the local land value radii
  MONTH_SECONDS: 1.5,       // at normal speed, shared by the clock and walkers
  LV_PARK: 12,
  LV_PARK_RADIUS: 4,
  LV_LARGE_PARK: 6,
  LV_LARGE_PARK_RADIUS: 5,  // from every tile of the park (reach.forEachWithinAll); the centre's van shadow the same
  LV_POL: 0.6,
  COMMUTE_MAX: 80,
  C_SHOP_TRAVEL: 48,        // shopping journey budget, in equivalent walking steps
  C_RAIL_CUSTOMER_WEIGHT: 0.04, // distant shoppers visit less often; fades to zero at the budget
  C_RAIL_CUSTOMER_CAP: 80,  // effective customers, before the existing local-score clamp
  // citizens
  ARRIVE_GAIN: 0.10,
  ARRIVE_DIV: 3,
  LEAVE_P_UNEMP: 0.06,
  LEAVE_P_EMP: 0.015,
  LEAVE_FRIEND_DAMP: 0.2,
  // The PUSH (SPEC §7.4; citizens.leaveChance; the owner, 2026-09-07: "it should take more than just
  // a fire for people to leave, it would have to be a combination of factors"). Nine grievances read
  // at home each month, weighted; at LEAVE_THRESH a household may leave. FRICTION_P (a friendless
  // house wandering off at 0.4% a month) is retired into it as one grievance. LEAVE_P 0 is the tree
  // before the push, draw for draw.
  LEAVE_THRESH: 3,          // weighted grievances before a household may leave
  LEAVE_P: 0.05,            // a month per point at or over: p = LEAVE_P · (score − LEAVE_THRESH + 1) · roots
  LEAVE_W_ACUTE: 2,         // a lost job; a burned home
  LEAVE_W_CHRONIC: 1,       // no friends, low mood, crime, smoke, dread, crowding, taxes
  LEAVE_MOOD_LOW: 40,       // mean mood under this is a grievance
  LEAVE_TAX_OVER: 1,        // the R rate this many points above neutral is a grievance
  LEAVE_BURNED_MONTHS: 12,  // a burned home counts for this long
  LEAVE_ROOTS_YEARS: 3,     // roots = 1 / (1 + years at this home / LEAVE_ROOTS_YEARS); scoped at 10, set at 3 when measured — at 10 the estate drained to 56–74% of its control across three seeds, at 3 it keeps 91–98% (proposal §10e)
  LEAVE_NATIVE_DAMP: 0.5,   // × when a town-born adult lives under the roof
  BIRTH_DIV: 96,
  BIRTH_FULL_MULT: 0.25,
  // The twelve temperaments (temper.js, SPEC §7.11): the multiplier a pair puts on a courtship weight and a friendship roll.
  TEMPER_KINDRED: 1.5,
  TEMPER_ALIKE: 1.25,
  TEMPER_CROSSED: 0.5,
  // Weddings (citizens.weddings, SPEC §7.2; the owner, 2026-09-07).
  WED_P: 1 / 12,            // a single courts once a year on average, within REHOME_RADIUS road tiles
  WED_CROSS_P: 0.10,        // one courtship in ten looks across the predator line — "about as rare as gay villagers"
  WED_COMPANIONS_P: 0.10,   // one couple in ten are companions and keep no litter — the owner's "10% gay", with no sex in the sim
  ADULT_AGE: 16,
  FRIEND_SAMPLES: 200,
  FRIEND_P: 0.05,
  FRIEND_MAX: 4,
  FUNERAL_P: 0.5,
  PREY_FLIGHT: 10,          // mood lost per predator species next door without a bridging friend
  PREDPREY_WEIGHT: 2,       // a predator–prey friendship counts twice in H
  H_FLOOR: 20,              // H fades in over the first 20 friendships (a sample of one is not an index)
  JOB_SEARCHES: 64,
  CAMPERS_MAX: 8,
  CAMPER_TICKS: 3,
  REHOME_RADIUS: 12,
  // budget (per year)
  TAX_R_PER_CITIZEN: 1.0,
  TAX_C_PER_JOB: 1.5,
  TAX_I_PER_JOB: 2.0,
  UPKEEP_CITIZEN: 12,
  UPKEEP_ROAD: 5,
  UPKEEP_BRIDGE: 12,
  UPKEEP_RAIL_BRIDGE: 16,
  UPKEEP_TIER: 4,
  UPKEEP_PARK: 300,
  UPKEEP_LARGE_PARK: 1500,
  UPKEEP_POND: 60,
  UPKEEP_DECO_FOUNTAIN: 180,
  UPKEEP_STATION: 400,
  DOCTOR_JOBS: 4,
  HOSPITAL_JOBS: 16,
  UPKEEP_DOCTOR: 180,
  UPKEEP_HOSPITAL: 1200,
  DOCTOR_RADIUS: 14,
  DOCTOR_CARE: 0.02, // fraction of natural lifespan while home is covered
  HOSPITAL_CARE: 0.03,
  HEALTH_BONUS_MAX: 0.03, // legacy saved careBonus validation
  NO_MEDICAL_PENALTY: 0.03, // citywide, while no medical facility operates
  MAX_TRAINS: 6,
  MAX_COACHES: 6,
  COST: { bench: 12, flowers: 8, fountain: 40, parkingSpot: 20, parking: 150, publicParking: 150, parkingStrip: 75, residentStrip: 75, well: 90, pump: 900, coal: 1150, oil: 1250, wind: 360, nuclear: 6800, solar: 1640, greatWork: 2500, railYard: 1200, freightYard: 1200, passengerStation: 1200, train: 600, railCar: 150, governor: 3000, doctor: 600, hospital: 4000, farm: 100, cemetery: 300, sanitation: 1200, garbage: 800, delivery: 400, warehouse: 3000, zoneR: 5, zoneC: 8, zoneI: 8, market: 12, largeMarket: 600, road: 10, footpath: 5, bridge: 40, bulldoze: 2, bulldozeTree: 4, tree: 4, park: 150, largePark: 2500, zoo: 2500, pond: 400, decoFountain: 1200, fire: 500, police: 500, centre: 1500, wall: 8, use: 1, rail: 20, railBridge: 60, station: 300, elevatedRail: 60, elevatedStation: 900, camera: 100, library: 1000, university: 4000, gallery: 800, amphitheater: 3000 },
  // ---- knowledge and culture (the owner, 2026-09-05; docs/PROPOSAL-KNOWLEDGE-CULTURE-2026-09-05.md, its review and the owner's ruling) ----
  // Four public buildings: Library 2×2 and University 3×3 give KNOWLEDGE, Gallery 2×2 and Amphitheater 3×3 give CULTURE.
  // C-type jobs, a road touching to build, served to operate. Coverage is a fixed radius for the small
  // ones, HALF THE MAP'S TILES for the University, an EIGHTH for the Amphitheater — an AREA, never a radius.
  LIBRARY_JOBS: 4,
  UNIVERSITY_JOBS: 12,
  GALLERY_JOBS: 4,
  AMPHITHEATER_JOBS: 8,
  UPKEEP_LIBRARY: 350,
  UPKEEP_UNIVERSITY: 1200,
  UPKEEP_GALLERY: 300,
  UPKEEP_AMPHITHEATER: 900,
  KNOW_RADIUS: 10,          // Library and Gallery, measured from every footprint tile
  KNOW_UNI_SHARE: 1 / 2,    // the University's catchment: ceil(w·h/2) tiles of the whole map, nearest first through the walls (reach.floodBudget)
  CULT_AMPH_SHARE: 1 / 8,   // the Amphitheater's: ceil(w·h/8). Near an edge the flood reaches farther in to fill the budget; a sealed quarter leaves it short
  KNOWLEDGE: [0, 50, 100],  // by the strongest source on the tile: none / Library / University — the MAX where they overlap, never a sum
  CULTURE_MOOD: [0, 4, 8],  // none / Gallery / Amphitheater — the mood term, the half an animal can SAY (the owner: "a boon to happiness")
  LV_CULTURE: [0, 4, 8],    // … and the half the town can MEASURE: land value over the same catchment (the owner: "property desirability")
  CAP_KNOWLEDGE: 600,       // × K, the mean knowledge/100 over housed, present animals — inside the capacity law's (1 + 0.5·H) like the parks.
                            // K is a MEAN: a town that grows past its catchment lowers its own cap. The review pre-registers measuring that.
  NEED_CULTURE_PTS: 4,      // the culture wish sits exactly on NEED_MIN — it speaks only when nothing else is wrong
  // ---- wealth and class (the owner, 2026-09-05; docs/PROPOSAL-WEALTH-AND-CLASS-2026-09-05.md; sim/wealth.js) ----
  // Class is what the ADDRESS attains this month (the owner: "class based on the opportunities near you" · "mansions should
  // rise in dense blocks too. the biggest factor should be what amenities are near it" · "its more about a checklist, the
  // affluent house MUST be in range of all of these"): 0 poverty · 1 modest · 2 affluent, derived on every R lot by
  // wealth.computeClass from a CHECKLIST per class — every item required, none weighed against another; nothing else (not
  // the air, the crime, the land value or the trees) is on a list. A 3×3 is read at its heart. wealth.ITEMS names the items.
  TAX_CLASS: [1, 2, 5],          // × the R tax base per animal, by the class at home — the owner's PROGRESSIVE tax, "to balance out that less people can live on the same plot"; the Census prints the share
  MANSION_CAP: 8,                // a mansion houses ONE household — two adults and their cubs — on nine tiles that would hold 270 ("less people are homed in the same area")
  MANSION_P: 0.25,               // p = MANSION_P·score a month for a 3×3 of housing whose address is affluent — SPROUT_P's rate, not a block's BIG_P: the address has done the work a storey's fill does
  CLASS_NEEDS: [                 // the CHECKLISTS, by class — every item required (wealth.ITEMS says how each is read)
    [],                          //   poverty: the street with none of it
    ["culture", "park"],         //   modest: culture in reach (a Gallery or an Amphitheater) and a park within CLASS_PARK_RADIUS — the proposal's default; the owner has not ruled on the modest
    ["amphitheater", "university", "library", "gallery", "largePark", "police", "fire", "shop"], // affluent: the owner's list, word for word — "the affluent house MUST be in range of all of these, amphitheater, university, library, gallery, large park within 5 tiles, police, fire. and a shop within 10 walking steps"
  ],
  CLASS_PARK_RADIUS: 5,          // a park within this many tiles of the heart — the owner's "large park within 5 tiles"
  CLASS_SHOP_ROAD: 20,           // road walk from a household door to a shop
  ARREST_PRIORITY: [0, 0.05, 0.15], // added to the ARREST roll by the class at the victim's address — "priority policing" as probability, since files roll independently
  CASE_MONTHS_RICH: 12,          // … and a file from an affluent address is worked twice as long (CASE_MONTHS 6 for everyone else)
  // ---- crime and punishment (the owner, 2026-09-02; docs/PROPOSAL-CRIME-AND-PUNISHMENT.md) ----
  // Zone M — the grey-market meat hall: stall / meat hall / cold store. Since 2026-09-26 no lot is zoned M: the
  // hall is the MEAT MARKET below, and these per-tier numbers are what one of its stages smells, fines and pens like.
  M_JOBS: [0, 3, 8, 16],
  // Both sizes use the anchor's tier for stage and maxTier for form
  // (1 Light or 3 Heavy). A 3×3 starts at stage 0, a Grand market at
  // stage 4. A closed site reopens at the floor of its original form.
  MARKET_JOBS: [0, 3, 9, 18, 27, 72, 180],
  MARKET_STALLS: [0, 1, 3, 6, 9, 9, 9],    // active sources of dread and crime
  MARKET_TIER: [0, 1, 1, 1, 1, 2, 3],      // maps growth stage to dread, fines and pen capacity
  MARKET_FLOOR: [0, 1, 0, 4],
  MARKET_TOP: [0, 4, 0, 6],
  // THE STREET TRADE (street.js; the proposal's Part B): meat sold off the kerb where no market reaches.
  STREET_PER_SELLER: 50,     // unserved carnivores per seller: the valve's 0.06 jobs a carnivore, at a stall's 3 jobs
  STREET_REACH: 6,           // a pitch is a road tile within this of the seller's home (Chebyshev)
  STREET_BEST: 3,            // … and it moves each month among the best this many (most unserved carnivores within 5)
  STREET_EXPOSURE_MAX: 3,    // walking tiles near a pitch that count toward a victim's weight (×1 + this)
  STREET_STOP_E: 6,          // a seller's month on a covered kerb, as trespass exposure: p = TRESPASS_P · this · cover/POLICE_EFFECT
  MEAT_PER_CARN: 0.06,      // rM = (0.06·carnivores + 10 − Jm)/max(Jm, 20): a 1,600 town wants two halls
  MEAT_SEED: 10,
  MEAT_CAP: 40,             // stock in a regular market
  LARGE_MARKET_SCALE: 4,    // Grand market stock and pen capacity at each stage
  MEAT_ROAD: 120,           // paid WALK steps; Part H freight rides rail for zero distance
  MEAT_RAIL_COST: 0,        // H logistics only — citizen commutes retain RAIL_COST below
  MEAT_BUY_P: 0.6,          // a reachable natural death is bought at the door
  MEAT_EAT: 0.05,           // units wanted by each assigned carnivore per month
  MEAT_SALE: 20,            // till per unit eaten; licensed halls pay the C-rate share
  MEAT_LOCAL: 0.2,          // stocked hooks add up to this much local M score
  PEN_BUY_P: 0.25,          // eligible full livestock household per month
  PEN_PRICE: 30,            // the mayor's cut when a cub enters a hall pen
  PEN_YIELD: 2,             // units when that animal reaches adulthood
  PEN_CAP: [0, 2, 4, 8],    // penned animals by hall tier
  M_CUSTOMERS_DIV: 40,      // local_M reads carnivores housed within 5 (shops use residents/80)
  JOB_M: { carn: 0.9, omni: 0.5, herb: 0.1 },   // job preference by diet (jobC/jobI are per species)
  // Dread — what a hall does to the street: exactly twice a works' LV shadow at every ring.
  DREAD: [0, 40, 70, 105],
  DREAD_RADIUS: [0, 2, 3, 4],
  LV_DREAD: 0.8,
  DREAD_MOOD_HERB: 0.25,    // herbivore mood −0.25·dread at home, capped, halved with a carnivore friend
  DREAD_MOOD_CAP: 25,
  DREAD_HOME_HERB: 1.0,     // herbivore home score −dread
  DREAD_HOME_CARN: 0.8,     // carnivore home score +0.8·dread — net 0 against the LV term: they do not mind
  DREAD_CARN_MOOD: 5,       // a carnivore inside the smell
  MARKET_PUSH: 0.3,         // herbivore arrival weight ×(1 − 0.3·min(1, halls/3))
  MARKET_PULL: 0.3,         // carnivore arrival weight +0.3·min(1, Jm/40)
  REHOME_DREAD: 40,         // a herbivore household at this much dread may move along the road
  REHOME_DREAD_P: 0.03,     // per month
  // A hall is part of crime.
  CRIME_M: [0, 10, 18, 25],
  CRIME_M_RADIUS: [0, 1, 2, 3],
  CRIME_UNEMP_LOCAL: 3,     // per unemployed adult in the 3×3 ("no jobs means hungry wolves")
  CRIME_UNEMP_HUNTER: 2,    // ×2 if the unemployed adult is a carnivore
  FILE_CRIME: 15,           // an incident's file stains the crime field this much …
  FILE_RADIUS: 2,           // … over this radius …
  FILE_MONTHS: 24,          // … for this long; the INVESTIGATION lasts CASE_MONTHS of it
  FILE_CRIME_MAX: 25,       // … and the stains of overlapping files CAP here: a street where three things happened is a bad
                            // street, not three bad streets. Uncapped they stacked, and since the burglary rate reads the
                            // hot-lot count, crime fed itself: serviceprobe measured 116 files in 40 years at one station
                            // against 35 at four and 10 at twelve — the town with the least policing had the most crime to police.
  // The killing — any adult may kill a neighbour; weights, never gates.
  KILL_P: 0.00005,          // expected killings/month = KILL_P × Σ weights (≈ 0.3/yr in a fed, market-less town)
  KILL_DIET: { carn: 1, omni: 0.1, herb: 0.03 },
  KILL_HUNGRY: 20,          // an unemployed adult ("no jobs means hungry wolves")
  KILL_MARKET: 3,           // a meat hall within the smell of home — a buyer
  KILL_MARKET_LICENSED: 1.5,
  KILL_STAFF: 2,            // a hall's own staff has the knives
  KILL_RADIUS: 3,           // victims live within Chebyshev 3 of the killer
  KILL_OTHER: 0.1,          // a victim that is not the killer's prey
  KILL_BRIDGE: 0.1,         // a victim who is the killer's friend, or has a friend of the killer's kind
  FEAR_MOOD: 15,            // the victim's species, city-wide, for FEAR_MONTHS
  FEAR_MONTHS: 6,
  INQUEST: 200,             // the city pays for every inquest
  MEAT_PRICE: 50,           // what the hall pays the mayor's cut for a body
  // The file, the arrest, the wrongful 5%.
  CASE_MONTHS: 6,
  // p/month = base + force·min(1, stations/N) + cover·policeCov/60 + prior·record, rolled on each of the five months
  // between the file opening and CASE_MONTHS. The FORCE term is the detectives, and it is the answer to the owner's
  // "even if you have a ton of them … most go unsolved": the cover term is read AT THE SCENE, and a crime scene is by
  // construction the darkest tile in town — the burglary picks a lot with crime above CRIME_HIGH, and crime is high
  // exactly where police cover is not. serviceprobe measured 97.4% of scenes at zero cover with one station and 44.8%
  // with four, so `cover` was almost always multiplied by nothing and the base alone decided every case.
  SQUAD_ARREST: 0.40,       // once, when the squad car reaches an open case
  ARREST_BASE: 0.02,        // 10% of files closed over five months …
  ARREST_FORCE: 0.10,       // … a town WITH a force works its files wherever they happened …
  ARREST_FORCE_N: 4,        // … at full strength from this many stations (beyond it more stations buy cover, not detectives)
  ARREST_COVER: 0.18,       // … and a scene on a beat is worked harder still
  ARREST_PRIOR: 0.05,
  WRONGFUL_P: 0.05,         // the owner's 5%: the wrong animal, random by proximity
  INTERVIEW_GUILTY_P: 0.9,
  INTERVIEW_INNOCENT_P: 0.05,
  WRONGFUL_RADIUS: 4,
  // Custody and the sentence.
  CELLS_MONTHS: 3,
  PACIFY_MONTHS: 6,
  CENTRE_BEDS: 6,
  CENTRE_JOBS: 4,
  RECORD_WEIGHT: 2,         // ×2 per conviction in the thief pool
  FIXED_MOOD: 5,            // a fixed animal, for life
  HELD_MOOD: 15,            // the cells or the centre, while held
  FIXED_AFFINITY: 0.7,      // a fixed predator's friendship rolls with its prey (0.4 wary otherwise); counted ONCE in H
  RETURN_MOOD: 10,          // the household of an animal home from the centre, for RETURN_MONTHS
  RETURN_MONTHS: 12,
  SOLD_PRICE: 100,          // the hall's price for a convict
  COMPENSATION: 500,        // paid when the wrong animal is named
  NAMED_MOOD: 5,            // the town, for NAMED_MONTHS, when an exoneration prints
  NAMED_MONTHS: 6,
  // Burglary — where crime is high and there is a station to file it.
  BURGLARY_P: 0.006,        // p/month = min(BURGLARY_MAX, 0.006 × hot lots) — a big town's 7–17 hot lots ≈ 1/yr (0.02 gave a 150-animal town six a year)
  BURGLARY_MAX: 0.3,
  BURGLARY_RADIUS: 4,
  BURGLARY_LOSS: 20,        // × tier
  THIEF_UNEMP: 3,
  THIEF_HOME_CRIME: 2,
  THIEF_SPECIES: { fox: 2, raccoon: 2, cat: 2 },
  // The cut, the licence, the raid, the van.
  CUT_PER_JOB: 25,          // an unlicensed hall pays the mayor §25 per filled job per year, untaxed
  LICENCE_COST: 2000,
  UPKEEP_LICENCE: 400,      // per hall per year while licensed
  LICENCE_CRIME_MULT: 0.5,
  RAID_CRIME: 50,
  RAID_FINE: 200,           // × tier
  UPKEEP_CENTRE: 900,
  UPKEEP_WALL: 1,           // a tile a year — masonry needs pointing
  // use-zoning and trespass (SPEC §7.8, §9c; docs/PROPOSAL-ZONING-RAIL-WALLS.md §2)
  TRESPASS_STEP: 6,         // a forbidden road step costs six legal ones in the commute search — a preference, not a refusal
  TRESPASS_P: 0.02,         // per forbidden tile a month under full police cover
  TRESPASS_MAX: 0.3,        // the cap on that
  TRESPASS_HOME: 4,         // living or working on a forbidding lot counts as four tiles
  TRESPASS_MONTHS: 1,       // the minor sentence: the cells
  TRESPASS_CRIME: 5,        // the stain a stop leaves (radius 1)
  RECORD_HARD: 3,           // legacy knob; escalation now uses the separate theft counter
  ZONED_OUT_MONTHS: 3,      // a household's notice when its lot is painted against it
  // rail (SPEC §7.9; docs/PROPOSAL-ZONING-RAIL-WALLS.md §3)
  UPKEEP_RAIL: 3,           // a tile a year
  UPKEEP_STATION_RAIL: 100, // a station a year
  WALK: 9,                  // one walking step on Dial's integer commute scale
  RAIL_COST: 2,             // one ordinary citizen ride step: 2/9 of a walk
  get RIDE_SPEED() { return KNOBS.WALK / KNOBS.RAIL_COST; }, // visual motion is the exact reciprocal: ×4.5
  UPKEEP_CAM_NET: 2000,     // the whole NETWORK a year, flat, while the town has one or more cameras — the owner's ruling. The step is the point: the first camera costs §2,000, the fiftieth §100
  EMIT_RAIL: 1,             // a rail tile's pollution, flat over 1; no traffic term
  LV_VAN: 6,                // land value near the centre
  LV_VAN_RADIUS: 2,
  VAN_MOOD: 5,              // carnivores within VAN_RADIUS of a centre
  VAN_RADIUS: 4,
  START_CASH: 20000,
  RECEIVERSHIP: -10000,
  CHEAT_CASH: 100000,       // one press of the Options cheat's GIVE ME CASH button — an op, booked under "cheat", in the input log
  CHEAT_MAX: 10000000,      // the most one cheat op may post (a hand-edited log cannot post Infinity)
  // events
  EVENT_P: 1 / 30,
  DISASTER_COOLDOWN: 12,
  MILESTONES: [[50, "hamlet"], [200, "village"], [500, "town"], [1000, "city"], [2000, "metropolis"]],
};

const f2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
const f1 = (v) => (Math.round(v * 10) / 10).toFixed(1);

/**
 * The player-readable rule table. `c` is the census for this tick (see
 * census.js) and `d` the demand breakdown (demand.js) — both are recomputed
 * every tick and cached on the world as `world.last`.
 */
/** G6's live line: the landmarks standing, by name (the census names them; rules.js imports nothing of the landmarks — world.js imports rules.js, and landmarks.js imports world.js). */
function landmarksLive(w) {
  const c = w.last.census;
  if (!c.landmarks) return `no landmark yet · ${c.blocks3 || 0} plain 3×3`;
  const parts = Object.entries(c.landmarkCounts || {}).map(([name, n]) => `${name}${n > 1 ? ` ×${n}` : ""}`);
  return `${c.landmarks} landmark${c.landmarks === 1 ? "" : "s"}: ${parts.join(" · ")}`;
}

export const RULES = Object.freeze([
  {
    id: "T1", title: "Neutral tax rate falls with size",
    formula: "n = clamp(9 − P/1600, 6, 9)",
    live: (w) => `n = clamp(9 − ${w.last.census.P}/1600, 6, 9) = ${f1(w.last.demand.n)}%  (rates R ${w.rates.R} · C ${w.rates.C} · I ${w.rates.I})`,
  },
  {
    id: "T2", title: "Tax term (additive to the valve)",
    formula: "T = 0.04·(n − rate) below n;  −(0.10·d + 0.0125·d²) above, d = rate − n",
    live: (w) => `T_R ${f2(w.last.demand.T.R)} · T_C ${f2(w.last.demand.T.C)} · T_I ${f2(w.last.demand.T.I)}`,
  },
  {
    id: "D1", title: "Residential wants jobs",
    formula: "rR = (J + 40 − W) / max(W, 40)",
    live: (w) => `rR = (${w.last.census.J} + 40 − ${w.last.census.W}) / max(${w.last.census.W}, 40) = ${f2(w.last.demand.r.R)}`,
  },
  {
    id: "D2", title: "Commerce wants customers (and workers)",
    formula: "rC = (0.22·P + 20 − Jc) / max(Jc, 40) + 0.5·min(0, W/J − 1)",
    live: (w) => `rC = (0.22·${w.last.census.P} + 20 − ${w.last.census.Jc}) / max(${w.last.census.Jc}, 40) + … = ${f2(w.last.demand.r.C)}`,
  },
  {
    id: "D3", title: "Industry sells to the outside world",
    formula: "rI = (ext · 1.15 · Lab − 1) · 2 ;  ext = cycle × (0.85 + 0.15·min(edgeRoads,3)) × events",
    live: (w) => `ext ${f2(w.last.demand.ext)} · Lab ${f2(w.last.census.Lab)} · edge roads ${w.last.census.edgeRoads} → rI = ${f2(w.last.demand.r.I)}`,
  },
  {
    id: "D4", title: "Demand is a leaky integrator",
    formula: "V ← V + 0.15·(clamp(r + T, −1, 1) − V)",
    live: (w) => `V_R ${f2(w.valves.R)} · V_C ${f2(w.valves.C)} · V_I ${f2(w.valves.I)}`,
  },
  {
    id: "W1", title: "Walls: a field spreads by flood fill, not by a square",
    formula: "Σ amount·(1 − d/(R+1)), d = the shortest walk round the walls (8-connected, unit diagonals = the old square where none intervene); a wall blocks and receives nothing; a tunnel is open along its road — pollution, dread, crime, cover, land-value halos and a killer's reach all go round",
    live: (w) => `${w.wallCount || 0} wall tile${w.wallCount === 1 ? "" : "s"}${w.last.census.tunnels ? ` · ${w.last.census.tunnels} tunnel${w.last.census.tunnels === 1 ? "" : "s"}` : ""}`,
  },
  {
    id: "U1", title: "Use-zoning: the player's line admits",
    formula: `Use is a checkbox mask on lots and roads: predator, prey, ${USE_SPECIES.join(", ")}; no checks is mixed and admits all, otherwise an animal is admitted when it matches ANY checked group or species — a GATE on homes and jobs; a household with a member the lot no longer admits (a wedding can put two species under one roof) has 3 months to rehome, to a lot admitting every one of them, or leaves; a forbidden road step costs ×6 in the commute search`,
    live: (w) => { const by = w.last.census.useSpecies || {}; const one = Object.values(by).reduce((n, v) => n + (v || 0), 0); const kinds = Object.values(by).filter(Boolean).length; return `${w.last.census.usePred || 0} predator checks · ${w.last.census.usePrey || 0} prey checks · ${one} species checks (${kinds} kind${kinds === 1 ? "" : "s"})${w.last.zonedOut ? ` · ${w.last.zonedOut} zoned out last month` : ""}`; },
  },
  {
    id: "U2", title: "Trespass",
    formula: "E = forbidden walking tiles on the commute (+4 for a forbidding home or job); p = min(0.3, 0.02·E·cover/60) a month — no police, no arrest; the zoo prison for a month and a record; minor trespass does not count as theft",
    live: (w) => `${w.events.justice.trespass || 0} stop${w.events.justice.trespass === 1 ? "" : "s"} since founding`,
  },
  {
    id: "R1", title: "Rail: a commute is the cheapest walk-and-ride",
    formula: `walk 1 a step (×${KNOBS.TRESPASS_STEP} onto a road the line forbids), ride ${f2(KNOBS.RAIL_COST / KNOBS.WALK)} a step between stations (visually ×${f1(KNOBS.RIDE_SPEED)}); a station served by road within ${KNOBS.ROAD_REACH} tiles is reached across its forecourt on foot, then boarding and alighting are free; rail bridges cost §60/tile and §16/tile/year; a level crossing is walked and ridden through, and boards nobody; traffic and trespass count walking steps only — neutral travel, until you step off`,
    live: (w) => `${w.last.census.railTiles || 0} rail tiles · ${w.last.census.stations || 0} stations · ${w.last.census.riders || 0} riders · mean commute ${(w.last.census.meanCommute || 0).toFixed(1)} walk-steps`,
  },
  {
    id: "D5", title: "The cap: a city can only hold so many until it mixes",
    formula: "Cap = (1200 + 150·parks + 500·large parks + festival + 600·K − 400·watched share) · (1 + 0.5·H) ;  K = mean knowledge/100 over housed animals (Library 50, University 100) ;  V_R ≤ 1 − P/Cap ;  H fades in over the first 20 friendships ;  large parks work without roads",
    live: (w) => `Cap = (1200 + 150·${w.last.census.parks} + 500·${w.last.census.largeParks} + ${w.festivalBonus} + 600·${f2(w.last.census.K || 0)} − 400·${f2(w.last.census.watchedShare || 0)}) · (1 + 0.5·${f2(w.last.census.H)}) = ${Math.round(w.last.demand.cap)} ; P ${w.last.census.P}`,
  },
  {
    id: "K1", title: "Knowledge and culture: two public services, four buildings",
    formula: `Library 2×2 (§1,000, §350/yr, 4 jobs) and Gallery 2×2 (§800, §300/yr, 4 jobs) reach ${KNOBS.KNOW_RADIUS} tiles from the footprint ; University 3×3 (§4,000, §1,200/yr, 12 jobs) covers the nearest HALF of the map's tiles, Amphitheater 3×3 (§3,000, §900/yr, 8 jobs) the nearest EIGHTH — through walls the way a smell goes, nearest first, ties by tile index ; a building serves only while a road is within ${KNOBS.ROAD_REACH} tiles and no tile of it is flooded ; knowledge 50 / 100 and culture 4 / 8 by the STRONGEST source at home, never summed ; knowledge raises the cap by 600·K ; culture is +4 / +8 mood AND +4 / +8 land value over the catchment`,
    live: (w) => { const c = w.last.census; return `${c.libraries || 0} librar${c.libraries === 1 ? "y" : "ies"} · ${c.universities || 0} universit${c.universities === 1 ? "y" : "ies"} · ${c.galleries || 0} galler${c.galleries === 1 ? "y" : "ies"} · ${c.amphitheaters || 0} amphitheater${c.amphitheaters === 1 ? "" : "s"} · K ${f2(c.K || 0)} (+${Math.round(KNOBS.CAP_KNOWLEDGE * (c.K || 0))} capacity before the H multiplier) · ${Math.round(100 * (c.cultureShare || 0))}% of animals under culture, mean +${f2(c.cultureMean || 0)} mood${(c.knowledgeNoRoad || 0) + (c.cultureNoRoad || 0) ? ` · ${(c.knowledgeNoRoad || 0) + (c.cultureNoRoad || 0)} without a road (upkeep due, no service)` : ""}`; },
  },
  {
    id: "W1", title: "Wealth and class: an address is what the opportunities near it afford, this month",
    formula: `every R lot is in POVERTY, MODEST or AFFLUENT by its own street each month, and its households with it (a 3×3 is read at its heart, one in from the kerb) ; a class is a CHECKLIST, every item required and none weighed: MODEST = culture in reach (a Gallery or an Amphitheater) + a park within 5 ; AFFLUENT = an Amphitheater + a University + a Library + a Gallery each in reach + a Large Park within 5 + a police station's cover + a fire station's cover + a shop within ${KNOBS.CLASS_SHOP_ROAD} walking steps — the owner's list; nothing else (not the air, the crime, the land value or the trees) is on it ; R tax × 1 / 2 / 5 (progressive) ; where a 3×3 of housing — lots of their own or whole blocks inside it — would be affluent and demand is positive it may rise as a MANSION at 0.25·score a month: one household keeps the house, everyone else on the nine tiles is moved out, and eight animals live where 270 could`,
    live: (w) => { const c = w.last.census; const by = c.byClass || [0, 0, 0]; const sh = c.taxShareByClass || [0, 0, 0]; return `${by[0]} in poverty · ${by[1]} modest · ${by[2]} affluent of ${c.P} · R tax share ${Math.round(100 * sh[0])}% / ${Math.round(100 * sh[1])}% / ${Math.round(100 * sh[2])}% · ${c.mansions || 0} mansion${c.mansions === 1 ? "" : "s"}${c.affluentLots ? ` · ${c.affluentLots} affluent address${c.affluentLots === 1 ? "" : "es"}` : ""}`; },
  },
  {
    id: "G1", title: "Street and footpath access",
    formula: `Homes, shops and passenger stations need a street or footpath within ${KNOBS.ROAD_REACH} tiles of any side. Measure from the closest edge, including across parking. A platform needs a walkable entrance. Walls block access, and tunnels open along their own axis. Industry and public services need roads within the same distance. Truck depots, warehouses and the dump need direct road access for their vehicles. Parks stay open without a road. Footpaths become sidewalks on concrete. Each path tile costs §5 plus §4 to clear a tree. Converting it to a road costs another §5. Paths have no upkeep. Pedestrians can commute, stroll and carry parcels along them. Vehicles stay on roads.`,
    live: (w) => `${w.last.census.lotsNoRoad} zoned lots lack access`,
  },
  {
    id: "G2", title: "Local score: land value minus smog",
    formula: `local_R = clamp((LV − Pol − 40)/200, ±0.3), refused if Pol > 60 ; local_C = 0.6·clamp(customers/80 − 0.5, ±0.3) + 0.4·(LV−50)/200 ; customers = residents within 5 tiles + rail visitors (4% of distant residents, fading to zero over ${KNOBS.C_SHOP_TRAVEL} walking-equivalent steps; at most 80 extra). Only actual train routes count; nearby residents count once. local_I = 0.4·(50−LV)/200`,
    live: (w) => `mean LV ${f1(w.last.census.meanLV)} · mean Pol ${f1(w.last.census.meanPol)}`,
  },
  {
    id: "G3", title: "Grow and decay",
    formula: "score = V + local ; grow if score > 0.05 and (empty or 70% full): p = (0.25 | 0.10)·score /month ; decay if score < −0.15: p = 0.10·(−score)",
    live: (w) => `last tick: ${w.last.grew} grew · ${w.last.decayed} decayed`,
  },
  {
    id: "G5", title: "Blocks: a full High block joins into one building",
    formula: "a tier-3 lot with three lots of its zone at tier ≥ 2 round it in a 2×2, all High, served, untroubled, ≥ 70% full together → p = 0.10·score a month → one 2×2 at tier 3 holding ×1.25 four tier-3 lots (R 120 · C 100 · I 120 · M 80); a 2×2 with five such lots round it → a 3×3 (R 270 · C 225 · I 270 · M 180); a block that would decay splits back into tier-3 lots, and fire, flood or the bulldozer take the whole footprint",
    live: (w) => `${w.last.census.blocks2 || 0} 2×2 · ${w.last.census.blocks3 || 0} 3×3 block${(w.last.census.blocks2 || 0) + (w.last.census.blocks3 || 0) === 1 ? "" : "s"}`,
  },
  {
    id: "G6", title: "Landmarks: a 3×3 takes the name of the species that made it",
    formula: "when a 3×3 forms, its residents (R) or staff (C, I) are counted by species, kin together (rabbit + mouse; beaver + bear + wolf; owl + hawk; pig + raccoon + skunk; cat + fox); the largest group names the block and chooses its picture — R Warren Towers · the Lodge · the Roost · the Wallows · the Mews; C the Fox & Cat · the Night Market; I the Dairy · the Truffle Works · the Honey Works · the Sawmill — a tie, or a leading species with no landmark, leaves the plain block; the name is kept until the block comes apart. A landmark is a picture and a name, never a bonus",
    live: (w) => landmarksLive(w),
  },
  {
    id: "G4", title: "Land value permits density",
    formula: "R and C: LV < 30 → 1 storey, < 60 → 2, else 3 ; I: always 3 ; Low density brush caps at 1",
    live: () => "",
  },
  {
    id: "F1", title: "Pollution",
    formula: "each source spreads linearly over its radius: I tier 25/45/70 over 2/3/4 tiles, C tier 3 10 over 2, roads 2 + traffic/4 over 1, fire 50 over 3, pigs 1.5 and skunks 1.0 each over 1 (mess); parks −12 over 2, trees −4; additive, capped 100 — no wind",
    live: (w) => `mean Pol ${f1(w.last.census.meanPol)} · max ${w.last.census.maxPol}`,
  },
  {
    id: "F2", title: "Land value",
    formula: `LV = 35 + 40·(1 − dCentre/24) + 3·nature8 + 12·[park within 4] + 6·[large park within 5] − 0.6·non-plant pollution + local utility effect − dump impact (${KNOBS.LV_DUMP} next door, fading by ${KNOBS.LV_DUMP/KNOBS.DUMP_RADIUS} per tile). Coal −50, oil −32, nuclear −12, wind or solar +3 next door. Plant effects include their pollution.`,
    live: (w) => `mean LV ${f1(w.last.census.meanLV)}`,
  },
  {
    id: "B1", title: "Tax income per year",
    formula: "rate_R · Σ(0.5 + LV_home/100) × class at home [1 poverty · 2 modest · 5 affluent — the progressive tax] + rate_C · 1.5·C jobs filled + rate_I · 2.0·I jobs filled",
    live: (w) => `≈ §${w.last.budget.incomeYr}/yr`,
  },
  {
    id: "B2", title: "Upkeep per year",
    formula: "12·P + 5·roads + 12·road bridges + 3·land rails + 16·rail bridges + 4·Σ tiers + 300·parks + 1500·large parks + 1500·zoos + 400·stations",
    live: (w) => `≈ §${w.last.budget.upkeepYr}/yr → net §${w.last.budget.netYr}/yr`,
  },
  {
    id: "C1", title: "Animals arrive when there are homes and demand",
    formula: "households/month = 0.10 · V_R · vacantR / 3 ; species by what you built",
    live: (w) => `vacant homes ${w.last.census.vacantR} · arrived last tick ${w.last.arrived}`,
  },
  {
    id: "C2", title: "Downturns create temporary camps",
    formula: "p/household = (0.06 unemployed | 0.015) · (−V_R) · (1 − 0.2·friends) · (1.5 − mood/100); at V_R ≤ 0 this moves a family to a free campsite; occupied tents block construction; at V_R > 0 camping families take suitable vacant homes before newcomers",
    live: (w) => `${w.campers.filter(c => c.householdId).length} resident households camping · unemployed ${w.last.census.U}`,
  },
  {
    id: "C3", title: "Live and grow together",
    formula: "friendships form at work, next door and in parks (p = 0.05·affinity·temperament; predator–prey pairs 0.4, 0.7 if the predator is fixed; the twelve temperaments kindred ×1.5, alike ×1.25, crossed ×0.5) ; H = cross-species share, a predator–prey friendship counts twice — ONCE if the predator is fixed (the knife buys quiet, not the index) ; a funeral befriends the mourners",
    live: (w) => `${w.last.census.friendships} friendships · ${w.last.census.predPrey} predator–prey · Zoo City index ${f2(w.last.census.H)} · approval ${Math.round(w.last.census.approval)}`,
  },
  {
    id: "C4", title: "Weddings: a single courts within twelve walking steps",
    formula: "a single (the only adult at home) courts at 1/12 a month within 12 walking steps: 1 in 10 looks across the predator line, else its own species, else anyone but predator and prey; the twelve temperaments weigh the choice (kindred ×1.5, alike ×1.25, crossed ×0.5); the lot with room hosts the other household; 1 couple in 10 are companions and keep no litter ; a FULL home breeds at ×0.25 and goes over capacity — the push toward a storey",
    live: (w) => { const hhs = w.households.filter((h) => !h.gone); const mixed = hhs.filter((h) => new Set(h.members.map((id) => w.byId.get(id)?.species).filter(Boolean)).size > 1).length; return `${w.last.weddings || 0} wedding${w.last.weddings === 1 ? "" : "s"} last tick · ${hhs.filter((h) => h.companions).length} companion households · ${mixed} mixed households`; },
  },
  {
    id: "C5", title: "Moving away takes a combination",
    formula: "nine grievances read at home each month — no work 2 · a burned home 2 · no friends 1 · low spirits (mood < 40) 1 · crime 1 · smoke 1 · dread 1 · crowding 1 · taxes (R rate > neutral + 1) 1; a tent reads the five that need no lot ; at 3 a household may leave: p = 0.05 · (score − 2) · roots a month, roots = 1/(1 + years at this home/3), halved with a town-born adult under the roof ; nothing under 3 moves anyone — not a fire, not a lost job, not an empty friends list ; the line names the reasons, the archive keeps them as \"left town\" ; a downturn (V_R ≤ 0) still pitches tents",
    live: (w) => `${w.last.left} left last tick · ${w.last.atThreshold || 0} household${w.last.atThreshold === 1 ? "" : "s"} at the threshold now`,
  },
  {
    id: "C4", title: "Prey flight",
    formula: "a rabbit, mouse, pig or cow loses 10 mood per predator species living next door, × the unfixed share of that species in the 3×3 — unless someone in the household is friends with that species",
    live: (w) => `${w.last.census.fixed} fixed animals in town · the bridge is a friendship, never a wall`,
  },
  {
    id: "S1", title: "Crime",
    formula: "crime = 40 − 0.5·LV + 0.4·animals in the 3×3 + 3·unemployed adults in the 3×3 (carnivores ×2) + 40·unemployed share + a meat market's 10/18/25 over 1/2/3 from its selling areas (a street pitch's 10 over 1) + up to 25 within 2 of open files (their stains cap there) − police ; above 60: LV −10, shops −0.2, a shop above 70 can be robbed ; mood −0.3 per point above 40 at home",
    live: (w) => `mean crime on built lots ${f1(w.last.census.meanCrime)} · max ${w.last.census.maxCrime} · unemployed share ${f2(w.last.census.W ? w.last.census.U / w.last.census.W : 0)}`,
  },
  {
    id: "S2", title: "Police cover",
    formula: `A police station (§500, §400/year, four jobs) reduces crime by 60 within ${KNOBS.POLICE_NEAR} tiles and 30 within ${KNOBS.POLICE_RADIUS}. The police force investigates open cases citywide. Without a station, cases go cold. The monthly arrest chance starts at 2% plus 2.5 points for each of the first four stations. Local cover, cameras, case priority and prior convictions can raise it. A squad car can drive ${KNOBS.RESPONSE_RANGE} connected road steps, ${KNOBS.SQUAD_SPEED} per month on a call. Its arrival adds 40 percentage points to that month’s arrest roll, capped at 95%. On patrol the car guards a high-crime address against burglary.`,
    live: (w) => `${w.last.census.policeStations} police station${w.last.census.policeStations === 1 ? "" : "s"} · arrest floor ${f2(w.last.census.policeStations ? KNOBS.ARREST_BASE + KNOBS.ARREST_FORCE * Math.min(1, w.last.census.policeStations / KNOBS.ARREST_FORCE_N) : 0)}/month`,
  },
  {
    id: "S4", title: "The camera network",
    formula: `A camera looks along ${KNOBS.CAM_REACH} connected road tiles and covers lots within ${KNOBS.ROAD_REACH} tiles of each one. Its effect is ${KNOBS.CAM_EFFECT} within ${KNOBS.CAM_NEAR} road step and half beyond. A wall across the street blocks its view. Police gain +0.30 × coverage on the arrest roll. Cameras name the wrong animal 15% of the time, compared with 5% otherwise. Watched residents lose 12 mood unless previously burgled. City capacity falls by ${KNOBS.CAM_CAP} × the watched share. Cameras cost §100 each and the network costs §2,000 a year.`,
    live: (w) => `${w.last.budget.cams || 0} cameras · ${Math.round(100 * (w.last.census.watchedShare || 0))}% of homes watched · capacity −${Math.round(KNOBS.CAM_CAP * (w.last.census.watchedShare || 0))} · ${w.last.census.policeStations ? "a force to work the pictures" : "NO POLICE STATION — the pictures go nowhere"}`,
  },
  {
    id: "S3", title: "Fire cover",
    formula: `Each fire station (§500, §400/year, four jobs) cuts ignition risk to one sixth within ${KNOBS.FIRE_RADIUS} tiles and reduces spread from 30% to 10%. Cover more buildings and fewer fires start citywide. Its engine drives ${KNOBS.FIRE_SPEED} road steps per month, up to ${KNOBS.RESPONSE_RANGE}. Arrival stops the spread. The crew saves the building in month one and has a 70% chance in month two. A rescued building usually loses one storey.`,
    live: (w) => `${w.last.census.fireStations} fire station${w.last.census.fireStations === 1 ? "" : "s"} · ${w.last.census.burning} burning · fires roll at ×${f2(w.last.census.fireExposure)} of an uncovered town`,
  },
  {
    id: "M1", title: "Meat market sizes and jobs",
    formula: "A 3×3 Light meat market costs §12 and grows from a bare site. It offers 3, 9, 18 or 27 jobs at stages 1–4. The Heavy option is the 9×9 Grand meat market (§600). It unlocks in Chapter 5, opens at stage 4 and offers 27, 72 or 180 jobs at stages 4–6. Every market needs an adjoining road at construction and enough demand to sustain each new stage. Demand follows (0.06 × carnivores + 10 − Jm) / max(Jm, 20). Hiring weights are 0.9 for carnivores, 0.5 for omnivores and 0.1 for herbivores. Each filled, unlicensed job pays the city §25.",
    live: (w) => `${w.last.census.markets} markets · ${w.last.census.Jm} jobs · V_M ${f2(w.valves.M)} · cut §${w.last.budget.cutYr}/yr${w.events.licence ? " · LICENSED (taxed at the C rate, §400/yr each)" : ""}`,
  },
  {
    id: "M2", title: "Dread — herbivores smell it four tiles off",
    formula: "Stages 1–4 produce 40 dread over two tiles from up to nine selling areas. Stage 5 produces 70 over three tiles and stage 6 produces 105 over four. The Grand market spreads its nine selling areas across the site. Empty markets smell half as strong. Eight units restore full strength. Each point of dread reduces land value by 0.8 and herbivore mood by 0.25. At 40 dread, herbivore households have a 3% monthly chance to move. Carnivores gain 5 mood within reach.",
    live: (w) => `max dread ${w.last.census.maxDread} · ${w.last.census.herbNear} herbivores within the smell`,
  },
  {
    id: "M3", title: "The licence, the raid",
    formula: "Licensing costs §2,000 plus §400 a year for each operating market. Licensed jobs pay commercial tax, and crime and buying pressure around the market halve. Police can raid an unlicensed market under their coverage with crime above 50. A raid closes one stage and fines the market §200 at stages 1–4, §400 at stage 5 or §600 at stage 6.",
    live: (w) => (w.events.licence ? "licensed" : "unlicensed"),
  },
  {
    id: "M4", title: "Meat on hand is conserved",
    formula: "A 3×3 market holds 40 units. A 9×9 Grand market holds 160. Stock equals opening inventory plus purchases, killings, convicted sales and two units per animal raised to maturity, less meals sold and spoilage. Stock adds up to 0.20 to the local growth score.",
    live: (w) => `${w.last.census.meatOnHand || 0} on hand · ${w.last.census.meatSold || 0} meals sold this year`,
  },
  {
    id: "M5", title: "The market buys by a real service route",
    formula: `nearest market within ${KNOBS.MEAT_ROAD} WALKED road steps; board, alight and every rail edge cost ZERO for meat carts and sacks, and their visible path carries those rail tiles. Citizen commutes price rail at ${f2(KNOBS.RAIL_COST / KNOBS.WALK)} of a walk. Property value, parks, Large Parks, plaques and smell use geographic distance — rail never shortens them`,
    live: (w) => `${w.last.census.railTiles || 0} rail tiles · freight rail distance 0 · property distance unchanged`,
  },
  {
    id: "M6", title: "Livestock grows in the pen",
    formula: "A full pig or cow household may sell a cub to a market with a reachable pen. Light shops have 2 places at stages 1–4. Grand markets have 8, 16 and 32 places at stages 4, 5 and 6. Each animal yields two units on its sixteenth birthday. Closure releases all animals alive, and a drop in capacity releases any surplus.",
    live: (w) => `${w.last.census.penned || 0} in pens · ${w.last.census.meatSlaughtered || 0} units from pens this year`,
  },
  {
    id: "M7", title: "The street trade — where no market reaches",
    formula: `carnivores with no market within ${KNOBS.MEAT_ROAD} walked steps (every one of them under prohibition) are unserved ; one seller per 50 of them — carnivore adults of those homes, the unemployed first — works a pitch: the road tile within 6 of home with the most unserved carnivores within 5, moving each month among the best 3 ; a pitch carries a stall's dread (40 over 2 — herbivores' mood, home and leaving, never land value), a stall's crime (10 over 1), the killing's ×3 pull, and ×(1 + tiles walked near it, up to 3) on a passing prey's weight as a victim ; a killing near a pitch is sold off the kerb, killed and eaten at once ; the mayor gets nothing ; police may stop a seller at a covered pitch like a trespasser`,
    live: (w) => `${w.last.census.streetSellers || 0} sellers · ${w.last.census.streetUnserved || 0} carnivores no market reaches · ${w.meatStats?.total?.street || 0} sold off the kerb · ${w.events.justice?.street || 0} taken to the cells`,
  },
  {
    id: "K1", title: "The killing — no jobs means hungry wolves",
    formula: `killings/month = 0.00005 × Σ over adults of: carnivore 1, omnivore 0.1, herbivore 0.03 ; ×20 unemployed ; ×3 with a market with space in the ${KNOBS.MEAT_ROAD}-step service network (×1.5 licensed), or where the street trade's smell reaches home ; ×2 market staff ; ×(0.5 + crime at home/100) ; fixed 0 ; victims live within 3 (a seller's also walk past its pitch): prey ×1, anyone else ×0.1, a friendship ×0.1, ×(1 + tiles walked past a pitch) ; adults only ; the wake befriends the mourners`,
    live: (w) => `${w.events.killings} killings since founding · ${w.last.census.U} unemployed · ${w.events.files.filter((f) => !f.closed).length} open files`,
  },
  {
    id: "P1", title: "The file and the arrest",
    formula: "every incident opens a file for 6 months ; each month p = 0.02 + 0.18·police cover/60 + 0.05·record → 11% / 50% / 74% over the file at cover 0 / 30 / 60 ; 5% of arrests take the wrong animal, random by proximity ; a file also stains crime +15 within 2 for 24 months ; the class at the victim's address adds +0.05 (modest) or +0.15 (affluent) to the roll, and a file from an affluent address is worked for 12 months — priority policing is probability and time, never order",
    live: (w) => `taken in ${w.events.justice.takenIn} · cells ${w.events.justice.cells} · wrongful ${w.events.justice.wrongful} · exonerated ${w.events.justice.exonerated} · cold ${w.events.justice.cold}`,
  },
  {
    id: "P2", title: "The sentence",
    formula: "Default laws, editable in Governance: lighter crimes: Zoo prison (24 beds, release unchanged); murder or second theft: Pacification Centre (6 beds, six months, home FIXED); third theft, or theft after pacification: a meat market (§100 cut). A missing or full destination leaves the case open. Species does not determine sentencing. Unless Equal treatment is enacted, theft from the affluent is one step harsher: a first theft goes to the centre and a second to the market; murder of the affluent goes to the hall.",
    live: (w) => `${w.last.census.centres} centre${w.last.census.centres === 1 ? "" : "s"} · ${w.last.census.held} held · pacified ${w.events.justice.pacified} · sold ${w.events.justice.sold}`,
  },
  {
    id: "P3", title: "Fixed",
    formula: "no litter (a pair needs two unfixed fertile adults) ; never a killer ; prey next door fear only the unfixed share ; prey friendships at 0.7, counted once in H ; mood −5 for life ; may keep any job, the counter included ; permanent",
    live: (w) => `${w.last.census.fixed} fixed (${w.last.census.wrongful} wrongful) · litters lost last tick ${w.last.littersLost || 0}`,
  },
  {
    id: "X1", title: "Traffic is a readout, not a gate",
    formula: "traffic(road) = commuter paths through it ; feeds pollution and the busy sprite only",
    live: (w) => `busiest road ${w.last.census.maxTraffic} commuters`,
  },
]);
