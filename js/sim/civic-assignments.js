// A task is a standing invitation. Each step has a measurable outcome
// and a map, tool or report to take the player to. The first six charter
// awards keep their original identities, even in cities that already won.
import { CHAPTERS, FINAL } from "./charter.js";
import { KNOBS } from "./rules.js";
import { PRICE as CRATE_PRICE, sectionCost } from "./great-work.js";

// The council prices a standard job once for everyone. Route length,
// clearance, earlier construction and a player's choice of upgrade never
// change the offer. Where the brief explicitly offers two purchases, use
// their midpoint rounded to the nearest hundred as the estimated cost.
export const REWARD_MULTIPLIER=3;
const estimate=(a,b)=>100*Math.round((a+b)/200);
const C=KNOBS.COST;
const costs={
  harvest:n=>n*C.farm, shade:C.tree, utilities:C.well+C.wind,
  delivery:C.delivery, beat:C.police, trade:C.market+C.wall,
  firstTrain:2*C.station, parking:C.parkingSpot+C.parkingStrip,
  plaza:C.footpath+C.bench, district:C.zoneR+C.park,
  export:C.freightYard, avenue:3*C.road, fleet:estimate(C.railCar,C.train),
  bridge:3*C.elevatedRail+C.elevatedStation,
  hospital:C.hospital, rounds:C.sanitation+C.garbage,
  safety:C.police+C.fire+C.camera, garden:estimate(C.pond,C.decoFountain),
  law:C.governor, cleanPower:C.wind+C.solar,
  arts:C.university+estimate(C.gallery,C.amphitheater),
  roll:n=>n, // One paid shift per name on the roll.
  crates:n=>n*CRATE_PRICE, openings:n=>sectionCost(n)
};

const step=(key,label,how,action,target=1)=>({key,label,how,...action,target});
// Retain the old amount for receipts in existing cities. Goals with no
// requested expenditure (such as following a resident) keep their award.
const task=(chapter,id,title,by,story,impact,original,...steps)=>({
  chapter,id,title,by,story,impact,original,steps,
  get baseCost() {
    const cost=costs[id];
    return typeof cost==="function" ? cost(steps[0].target) : cost;
  },
  get reward() { return this.baseCost==null ? original : this.baseCost*REWARD_MULTIPLIER; }
});
const award=(chapter,id,by,story,impact,first)=>
  Object.assign(task(chapter,id,CHAPTERS[chapter].bonus,by,story,impact,500,first),{award:true});

export const ASSIGNMENTS=[
  award(0,"harvest","Growers’ union",
    "The first hundred mouths are fed by four farms. The growers want a reserve for the next boatload of families.",
    "An extra harvest makes room for new families. Every working farm improves as the city grows.",
    step("farms","Working riverbank farms","Choose a 2×2 plot on the highlighted floodplain. Touch a road with one edge. Flooded farms stop producing.",{tool:"farm"},5)),
  task(0,"neighbour","Meet a neighbour","City desk",
    "The Gazette needs a local voice. Pick one of the first settlers and see where the day takes them.",
    "The inspector connects a resident’s home, work, mood and biography. A star keeps their news easy to find.",100,
    step("follow","Follow a resident","Select a resident with Inspect and press Follow on their card. Resume time to travel with them. Use Stop following to return to the map.",{person:"resident"})),
  task(0,"shade","The shady side of the street","Garden club",
    "A walk to work can be a walk in the park. Give a busy street some shade.",
    "Passing greenery refreshes a resident’s tree memory. Open a resident’s card to see how long the benefit lasts.",150,
    step("tree","Plant a tree","Plant on grass beside a road or path. Trees survive later paving, but you cannot plant through concrete.",{tool:"tree"}),
    step("memory","A resident remembers greenery","Follow someone on a route beside a tree. Inspect their mood after a month of walking. A plaza or clean power can help too.",{person:"walker"})),
  task(0,"utilities","Lights in the cottages","Water & power board",
    "The engineer wants clean water and electric lights before the next family arrives.",
    "Supply reaches the whole city. Compare supply with tiles served in Overview and look for shortages on each layer.",100,
    step("well","Open a well","Place a well on clear land. The water layer shows served and unserved buildings. A nearby well also satisfies the local water preference.",{tool:"well",layer:"water"}),
    step("wind","Run a wind turbine","Place a turbine on clear ground. Check power supply against demand in Overview. No cables are needed.",{tool:"wind",layer:"power"})),

  award(1,"delivery","Merchants’ association",
    "The grocer has sold the last tin. A supplier across town has crates to spare.",
    "A van connects distant suppliers and shops. Pin the depot to check its route and watch for delays.",
    step("van","Deliver goods by truck","Connect a depot by paved road to a farm or factory and a shop. Beyond "+KNOBS.WALK_GOODS+" steps a porter cannot fill the order.",{tool:"delivery"})),
  task(1,"books","A penny in the black","City treasurer",
    "The treasury can look healthy while the annual accounts are bleeding ink.",
    "The annual forecast reflects recurring costs. Cash in hand can also include one-time grants.",200,
    step("rate","Adjust a tax rate","In Budget, change a residential, commercial or industrial rate. Compare it with the neutral rate and watch the demand bars.",{tab:"budget"}),
    step("surplus","Forecast a balanced year","Reach at least 100 residents and a net annual forecast of zero or better. Watch upkeep before adding another service.",{tab:"budget"})),
  task(1,"beat","A watch on the corner","Police desk",
    "The night desk has a stack of unsolved cases. Give the detectives a station close to homes.",
    "Police investigate crime across town. Nearby homes also get a local deterrent.",200,
    step("police","Open a police station",`Build within ${KNOBS.ROAD_REACH} tiles of a road. The outline shows deterrence and teal streets show where the squad car can drive.`,{tool:"police"}),
    step("patrol","Bring an occupied home under police cover","The Crime layer shows blue coverage and red trouble spots. Cover an occupied home from a nearby station.",{tool:"police",layer:"crime"})),
  task(1,"trade","The butcher’s neighbours","Market inspector",
    "Meat sellers need customers. Their neighbours would like some distance from the hooks.",
    "Inspect the pens and cuts separately. Walls stop smells, but can also block access to work and services.",200,
    step("market","Build a meat market",`Place a light market within ${KNOBS.ROAD_REACH} tiles of a road away from prey homes. A Grand market counts too. Inspect the pens as the shop grows.`,{tool:"market",layer:"dread"}),
    step("wall","Build a wall","Read the wine-coloured smell layer. Draw a wall on clear ground between uses. Leave a route for workers.",{tool:"wall",layer:"dread"})),

  award(2,"firstTrain","Stationmaster",
    "There is steam in the boiler. Will anyone ride the first train?",
    "A train starts between two connected stops. The Census counts residents whose commute actually uses rail.",
    step("riders","Carry a rail commuter","Join two straight platforms with rail. Put one near homes and one near jobs. Leave walking access within "+KNOBS.ROAD_REACH+" tiles of each.",{tool:"station"})),
  task(2,"rush","Mill workers late again","The Zoo City Gazette",
    "Mill hands are wearing out their shoes. The stationmaster thinks a morning service could shorten ten commutes.",
    "A useful line connects homes with jobs. More track alone does not guarantee passengers.",350,
    step("riders","Rail commuters in one month","Use Census to check rail commuters. Connect dense homes to distant workplaces and make sure both stops have walking access.",{tab:"census"},10)),
  task(2,"parking","A place at the kerb","Motor club",
    "A motorist wants a space at home and another at the shops. The two spaces do different jobs.",
    "Resident spaces generate private cars. Public spaces serve visits and can earn meter revenue under Governance.",150,
    step("residentBay","Build resident parking","Place a resident spot, strip or lot along a paved road near homes. A 3×3 lot can also share an edge with an open lot. Cars go to the closest occupied addresses. Affluence breaks ties.",{tool:"parkingSpot"}),
    step("visitorBay","Add public parking","Use a three-tile stretch of paved frontage for a public strip, or add a 3×3 public lot beside a road or another open lot. Inspect it during business hours.",{tool:"parkingStrip"})),
  task(2,"plaza","A bench and the evening paper","Parks commission",
    "The station crowd has nowhere to sit. Turn part of the walk into a furnished plaza.",
    "Paved walking paths remain pedestrian only. Benches give tired walkers a place to stop and read.",150,
    step("paving","Lay a concrete walking path","Drag Plaza near a street or station. You can also paint Concrete and lay a Walking path on top.",{tool:"plaza"}),
    step("bench","Place a bench","Place a bench directly on a paved walking path. Leave access to the street for passing residents.",{tool:"bench"})),
  task(2,"district","A taller neighbourhood","Housing office",
    "New apartment dwellers would like a green place to spend the afternoon.",
    "Heavy lots can house more residents. A park visit earns a rest bonus after the guest has spent time there.",200,
    step("heavy","House residents on heavy zoning",`Drag Heavy residential within ${KNOBS.ROAD_REACH} tiles of a road. Use the growth layer to find promising sites near jobs. Allow time for families to move in.`,{tool:"R",density:3,layer:"score"}),
    step("park","A resident finishes a park visit","Put a park near a connected walk. A pond, large park or Deco fountain also welcomes visitors. Inspect it to see arrivals.",{tool:"park"})),

  award(3,"export","Port authority",
    "A buyer across the county line has ordered a shipment. Connect the loading crane to the outside railway.",
    "The rail link raises industrial demand. Trucks move the surplus after local shops are supplied.",
    step("export","Send surplus through a commercial rail yard","Join the middle track to Outside rail. Connect BOTH marked side gates to plain road and route a depot or warehouse to the yard.",{tool:"freightYard",then:"rail",landmark:"outside"})),
  task(3,"avenue","Two abreast","Traffic bureau",
    "Lorries are stacking up behind the grocers’ vans. The works crew can widen a street without a new permit.",
    "Two parallel strips make four lanes. A third makes six. A shorter strip tapers into the narrower street.",150,
    step("wide","Create a boulevard","Run a second road immediately beside at least three straight road tiles. Watch for the four-lane preview before releasing.",{tool:"road"})),
  task(3,"fleet","A longer morning train","Stationmaster",
    "The platforms are busy. The line superintendent has a coach for sale.",
    "Longer trains need room between stops. Inspect the line to see which cars fit and which wait in the yard.",150,
    step("stock","Buy a train or passenger car","Connect a rail yard to a working line. Inspect the yard, then use Add car or Buy train. A passenger station or commercial yard works too.",{tool:"railYard",inspect:"yard"})),
  task(3,"bridge","Over the crossroads","Public works",
    "The crossing bell keeps ringing. Give trains and street traffic separate levels.",
    "An elevated crossing removes the level conflict. Straight ends can form a ramp between ground and raised track.",250,
    step("overpass","Carry raised track over a road or ground rail","Draw elevated rail across a road or plain track. Give it clear land on both sides for the approaches.",{tool:"elevatedRail"}),
    step("platform","Build an elevated station","Click the middle of three straight elevated tracks. Leave a clear 3×3 site with room for the corner stairs.",{tool:"elevatedStation"})),

  award(4,"hospital","Health department",
    "A doctor’s office can look after a neighbourhood. The city now needs an ambulance.",
    "Hospital care and ambulance travel have different ranges. A short clear road gives patients a better chance.",
    step("hospital","Operate a hospital",`Build a 3×3 hospital within ${KNOBS.ROAD_REACH} tiles of a road. The Health layer shows preventive care. Inspect the hospital for ambulance calls.`,{tool:"hospital",layer:"health"})),
  task(4,"rounds","Nothing left at the kerb","Sanitation foreman",
    "The collection crews want a month with every street on the route and the backlog cleared.",
    "Unused truck capacity clears old waste. A route needs a working dump, a depot and access to homes.",250,
    step("clean","Collect from 95% with no backlog","Serve at least 100 residents. Connect a dump and depots by road. Look for amber homes outside "+KNOBS.GARBAGE_STEPS+" road steps or on full routes.",{tool:"garbage",then:"sanitation"})),
  task(4,"safety","The two sirens","Emergency services",
    "A long way to the engine house can cost a family its home. Give one occupied address both kinds of protection.",
    "Prevention spreads across nearby land. Emergency vehicles follow roads and can be delayed by congestion.",200,
    step("safe","Cover a home with police and fire prevention","Overlap the two station outlines at an occupied home. Each crew can drive up to "+KNOBS.RESPONSE_RANGE+" road steps.",{tool:"fire",then:"police"}),
    step("camera","Put a camera under police cover","Place a camera on a road inside police coverage. The Crime layer shows blue coverage and red trouble spots.",{tool:"camera",layer:"crime"})),
  task(4,"garden","A refuge from the smokestacks","Parks commission",
    "Workers ask for a quiet pool at the end of a dusty shift.",
    "Water gardens give visitors a break and satisfy nearby water wishes. They do not supply the water network.",150,
    step("waterGarden","Build a pond or a Deco fountain","Place a water garden near homes. Add a path for visitors. Use the Pollution layer to find a neighbourhood in need.",{tool:"pond",then:"decoFountain",layer:"pol"})),

  award(5,"approval","Mayor’s office",
    "Can the city earn the confidence of three residents in four?",
    "Inspect individual mood breakdowns to see why the citywide average moves.",
    step("approval","Reach 75% approval","Inspect a resident’s strongest complaints. Check homes, job access, parks and pollution. Approval is a citywide average.",{person:"unhappy"},75)),
  task(5,"law","Council in session","Council clerk",
    "The aldermen have a proposal on the desk. What should change as the city grows?",
    "Policies have lasting effects. Compare the Governance outcomes with the costs on the Budget tab.",250,
    step("law","Change a city policy",`Build the Governor’s Mansion within ${KNOBS.ROAD_REACH} tiles of a road. Open Governance, expand a policy and weigh the cost before adopting a change. Laws cannot be undone.`,{tool:"governor",report:"governance"})),
  task(5,"cleanPower","Sun over the valley","Power board",
    "The power board wants to diversify the grid without adding another smokestack.",
    "Wind and solar improve their surroundings. A fuel plant meets demand in less space but lowers nearby desirability.",250,
    step("wind","Run a wind turbine","Put a turbine on clear ground. An existing turbine counts. Inspect output and the effect on neighbouring land.",{tool:"wind",layer:"power"}),
    step("solar","Run a solar farm","Set aside clear land for solar. Check the Power layer before retiring any fuel plant.",{tool:"solar",layer:"power"})),
  task(5,"arts","An evening on the town","Arts council",
    "The graduating class is planning a night out. Bring higher learning and the arts to town.",
    "Knowledge and culture have separate coverage. The two layers show which districts can benefit.",300,
    step("university","Build a university",`Place the campus within ${KNOBS.ROAD_REACH} tiles of a road. Compare its reach with the neighbourhood libraries on the Knowledge layer.`,{tool:"university",layer:"knowledge"}),
    step("culture","Build a gallery or amphitheater",`Put a gallery or amphitheater within ${KNOBS.ROAD_REACH} tiles of a road. The Culture layer shows its reach.`,{tool:"gallery",then:"amphitheater",layer:"culture"})),

  task(6,"roll","Names in the stone","Guild of masons",
    "The foreman wants fifty names on the dedication roll. Every shift leaves its mark.",
    "The roll keeps former workers as well as today’s crew. Each builder has a record of the sections they worked on.",300,
    step("builders","Different builders on the roll","Visit the site and open Dedications. Keep routes open from homes and fund work for unemployed residents. New crews join over time.",{project:true},50)),
  task(6,"crates","The next hundred crates","Freight office",
    "The first sixty crates came with the foundation. Now the project needs a steady supply.",
    "A crate funds four worker-months of material. Shops get first call on supplies, so the site needs surplus output.",300,
    step("crates","Use crates beyond the first 60","Check supplies at the site. Provide nearby factories or farms, or connect a warehouse by road. Keep crews funded to use the stock.",{project:true,then:"warehouse"},100)),
  task(6,"openings","A plaza for the people","Civic architect",
    "The tower is years away. Open the steps, gardens and cascade while the scaffolding is still up.",
    "Every opening adds visitor spaces and a citywide benefit. Completed sections stay open when work pauses.",350,
    step("sections","Open sections of the Great Work","Visit Milestones. Fund the crew and check for material or labour shortages. Avoid a closure by keeping road access clear.",{project:true},3)),
  task(6,"legacy","The next generation","Historical society",
    "Twenty-five years separate a child on the steps from a mason on the tower. Keep their city going.",
    "A quarter century of work spans different lives. The foundation date and openings remain in the Charter.",500,
    step("years","Years from foundation","Inspect the work’s dates and crew. A cemetery keeps the city’s permanent archive of former residents. Explore it as the project ages.",{project:true,then:"cemetery"},25))
];

export const BY_ID=new Map(ASSIGNMENTS.map(a=>[a.id,a]));
export const BY_CHAPTER=CHAPTERS.map((_,i)=>ASSIGNMENTS.filter(a=>a.chapter===i));
export const CHAPTER_AWARD=BY_CHAPTER.map(group=>group.find(a=>a.award));
export const LIMITS=new Map();
for (const a of ASSIGNMENTS) for (const s of a.steps)
  LIMITS.set(s.key,Math.max(LIMITS.get(s.key)||0,s.target));

export function validRecord(r,p) {
  return !!r && !!r.best && typeof r.best==="object" && !Array.isArray(r.best) &&
    Object.entries(r.best).every(([k,n])=>LIMITS.has(k) && Number.isSafeInteger(n) && n>0 && n<=LIMITS.get(k)) &&
    Array.isArray(r.paid) && r.paid.length<=ASSIGNMENTS.length && new Set(r.paid).size===r.paid.length &&
    r.paid.every(id=>BY_ID.has(id) && !BY_ID.get(id).award && complete(r.best,BY_ID.get(id))) &&
    (r.receipts===undefined || (!!r.receipts && typeof r.receipts==="object" && !Array.isArray(r.receipts) &&
      Object.entries(r.receipts).every(([id,n])=>BY_ID.has(id) && earned(p,BY_ID.get(id)) && Number.isSafeInteger(n) && n>0)));
}

export const earned=(p,a)=>a.award ? p.awards.includes(a.chapter) : !!p.civic?.paid.includes(a.id);
export const rewardFor=(p,a)=>earned(p,a) ? p.civic?.receipts?.[a.id]??a.original : a.reward;
export const complete=(best,a)=>a.steps.every(s=>best[s.key]>=s.target);
export function totals(p,index=FINAL) {
  const available=ASSIGNMENTS.filter(a=>a.chapter<=Math.min(index,p.chapter));
  return {done:available.filter(a=>earned(p,a)).length,total:available.length};
}
