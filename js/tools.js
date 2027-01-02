// tools.js — the one DOM-free registry behind the build palette, keys and help.
//
// A tool describes intent, not a particular drag. input.js adds coordinates,
// density and the selected Use value when it turns `op` into a real sim op.

import { ZONE, CIVIC_SIDE, CIVIC_OF_KIND, isRailYard } from "./sim/world.js";
import { KNOBS } from "./sim/rules.js";
import { RESPONSE_RANGE } from "./sim/response-routes.js";

export const BUILD_EDGE = `within ${KNOBS.ROAD_REACH} tiles of a road or beside parking or a paved plaza`;
export const TRUCK_EDGE = "with a road along one edge for trucks";

const row = (order, id, key, label, op, sprite, hint) => Object.freeze({
  id, key, label, op: Object.freeze(op), sprite: Object.freeze({ ...sprite, args: Object.freeze([...sprite.args]) }), order, hint,
});

function utility(order, kind, key) {
  const u = KNOBS.UTILITIES[kind];
  const effect = kind === "well" ? `. Counts as nearby water within ${KNOBS.WATER_NEAR_HOME} tiles`
    : kind === "pump" ? ". Counts as nearby water at every supplied home"
    : !u.value ? "" : ` · ${u.value > 0 ? "+" : ""}${u.value} nearby land value`;
  return row(order, kind, key, u.label, { kind }, { kind: "civic", args: [kind, u.side] },
    `${u.side}×${u.side} · ${u.capacity.toLocaleString()} tiles of ${u.service} · §${u.upkeep}/year${effect}. Place on clear ground.`);
}

export const TOOLS = Object.freeze([
  row(1, "R", "1", "Residential", { kind: "zone", zone: ZONE.R }, { kind: "building", args: [ZONE.R, 1, 0] }, "zone residential (drag)"),
  row(2, "C", "2", "Commercial", { kind: "zone", zone: ZONE.C }, { kind: "building", args: [ZONE.C, 1, 0] }, "zone commercial (drag)"),
  row(3, "I", "3", "Industrial", { kind: "zone", zone: ZONE.I }, { kind: "building", args: [ZONE.I, 1, 0] }, "zone industrial (drag)"),
  // THE MEAT MARKET (docs/PROPOSAL-MEAT-MARKET-2026-09-26.md): placed, not zoned, since 2026-09-26 — a 3×3 that grows
  // from a bare site a stage at a time; H picks Light (3–27 jobs) or Heavy (27–180, from Chapter 5). Its id is its op kind.
  row(4, "market", "4", "Meat market", { kind: "market" }, { kind: "civic", args: ["market", 3, 4] }, `Light · 3×3 butcher’s shop ${BUILD_EDGE}. Grows through stages 1–4. H switches to the Grand market.`),
  row(5, "road", "5", "Road", { kind: "road" }, { kind: "road", args: [5, false] }, "Drag beside a road for 3+ tiles to make a 4-lane boulevard. Add a third road for 6 lanes."),
  row(6, "wall", "6", "Wall", { kind: "wall" }, { kind: "wall", args: [5] }, "L-drag; Shift = straight; a road or rail through it is a tunnel"),
  row(7, "rail", "7", "Rail", { kind: "rail" }, { kind: "rail", args: [5] }, "Drag track between two stations to start a steam train. Hold Shift for a straight line."),
  row(8, "station", "8", "Ground station", { kind: "station" }, { kind: "groundStation", args: ["ns"] },
    "1×3 · Click a stretch of three straight rail tiles. The platform follows the track and shifts inward at line ends."),
  row(9, "tree", "9", "Tree", { kind: "tree" }, { kind: "tree", args: ["round"] }, "Plant on open grass or dirt. To surround a tree with concrete, plant it first."),
  row(10, "park", "0", "Park", { kind: "park" }, { kind: "civic", args: ["park"] }, `1×1 park · +${KNOBS.CAP_PARK} base city capacity`),
  row(11, "zoo", "Z", "Zoo", { kind: "zoo" }, { kind: "civic", args: ["zoo", 3] }, `Place a 3×3 prison zoo ${BUILD_EDGE}`),
  row(12, "centre", "V", "Pacification", { kind: "centre" }, { kind: "civic", args: ["centre", 3] }, `Place a 3×3 pacification centre ${BUILD_EDGE}`),
  row(13, "police", "P", "Police", { kind: "police" }, { kind: "civic", args: ["police", 3] }, `3×3 ${BUILD_EDGE}. One police car drives up to ${RESPONSE_RANGE} road steps. Crime deterrence reaches ${KNOBS.POLICE_RADIUS} tiles.`),
  row(14, "fire", "F", "Fire station", { kind: "fire" }, { kind: "civic", args: ["fire", 3] }, `3×3 ${BUILD_EDGE}. One fire engine drives up to ${RESPONSE_RANGE} road steps. Fire prevention reaches ${KNOBS.FIRE_RADIUS} tiles.`),
  row(15, "inspect", "I", "Inspect", { kind: "inspect" }, { kind: "overlay", args: ["cursor"] }, "pin a lot or citizen; left-drag pans"),
  row(16, "bulldoze", "B", "Bulldoze", { kind: "bulldoze" }, { kind: "ground", args: ["rubble"] }, "clear (drag); occupied lots cannot be undone"),
  row(17, "largePark", "G", "Large park", { kind: "largePark" }, { kind: "civic", args: ["largePark", 3] }, `3×3 park · +${KNOBS.CAP_LARGE_PARK} base city capacity`),
  row(18, "camera", "E", "Camera", { kind: "camera" }, { kind: "camera", args: [0] }, "L-drag along a street; needs a police station to do anything, and watches the lots the street serves"),
  // Knowledge and culture (SPEC §9e, 2026-09-05). Keys from the free set after the collision audit in the review: K Y M T.
  row(19, "library", "K", "Library", { kind: "library" }, { kind: "civic", args: ["library", 2] }, `2×2 ${BUILD_EDGE}. Knowledge 50 within ${KNOBS.KNOW_RADIUS} tiles raises the town’s capacity.`),
  row(20, "university", "Y", "University", { kind: "university" }, { kind: "civic", args: ["university", 3] }, `Place a 3×3 university ${BUILD_EDGE}. Knowledge 100 over the nearest half of the map's tiles`),
  row(21, "gallery", "M", "Gallery", { kind: "gallery" }, { kind: "civic", args: ["gallery", 2] }, `2×2 ${BUILD_EDGE}. Adds 4 mood and land value within ${KNOBS.KNOW_RADIUS} tiles.`),
  row(22, "amphitheater", "T", "Amphitheater", { kind: "amphitheater" }, { kind: "civic", args: ["amphitheater", 3] }, `Place a 3×3 amphitheater ${BUILD_EDGE}. Culture +8 over the nearest eighth of the map's tiles`),
  row(23, "farm", "X", "Farm", { kind: "farm" }, { kind: "civic", args: ["farm", 2] }, `Place a 2×2 farm ${BUILD_EDGE}. Look for tall grass. At least one tile must be on the floodplain. Provides 12 jobs and feeds 25/50/100/150/200/400 villagers by chapter.`),
  row(24, "cemetery", "C", "Cemetery", { kind: "cemetery" }, { kind: "civic", args: ["cemetery", 6] }, "6×6 citywide memorial; one per city; no workers or road required; inspect to search permanent citizen records"),
  row(25, "sanitation", "J", "Dump", { kind: "sanitation" }, { kind: "civic", args: ["sanitation", CIVIC_SIDE.sanitation] }, `Place one 9×9 dump ${TRUCK_EDGE}, away from homes. Connect garbage depots by road.`),
  row(26, "garbage", "Q", "Garbage depot", { kind: "garbage" }, { kind: "civic", args: ["garbage", CIVIC_SIDE.garbage] }, `Place a 2×2 depot ${TRUCK_EDGE}. Connect it to the dump by road.`),
  row(27, "doctor", "[", "Doctor’s office", { kind: "doctor" }, { kind: "civic", args: ["doctor", 2] }, `2×2 ${BUILD_EDGE}. Preventive care within ${KNOBS.DOCTOR_RADIUS} tiles. Unlocks after Chapter 2.`),
  row(28, "hospital", "]", "Hospital", { kind: "hospital" }, { kind: "civic", args: ["hospital", 3] }, `3×3 ${BUILD_EDGE}. Stronger preventive care over the nearest half of the map. Chapter 4`),
  row(29, "governor", ";", "Governor’s Mansion", { kind: "governor" }, { kind: "civic", args: ["governor", 3] }, `Unique 3×3 estate ${BUILD_EDGE}. §3,000, §360/year, 12 jobs. Unlocks policy changes in Governance`),
  row(30, "railYard", "'", "Rail yard", { kind: "railYard" }, { kind: "civic", args: ["railYard", CIVIC_SIDE.railYard] }, "Centre the 7×9 yard over straight rail or connect its two ends. Inspect the yard to buy trains and add passenger cars."),
  row(31, "freightYard", "\\", "Commercial rail yard", { kind: "freightYard" }, { kind: "civic", args: ["freightYard", CIVIC_SIDE.freightYard] }, "7×9 rail yard with separate truck entry and exit. Lay plain road beside tiles 3 and 7 on the marked long side."),
  row(32, "passengerStation", "`", "Passenger station", { kind: "passengerStation" }, { kind: "civic", args: ["passengerStation", CIVIC_SIDE.passengerStation] }, `7×9 rail yard with a central passenger stop. Riders need a road or footpath within ${KNOBS.ROAD_REACH} tiles of any edge.`),
  row(33, "delivery", "{", "Delivery depot", { kind: "delivery" }, { kind: "civic", args: ["delivery", CIVIC_SIDE.delivery] }, `3×3 depot ${TRUCK_EDGE}. One van collects and delivers goods within ${KNOBS.DELIVERY_RANGE} road steps.`),
  row(34, "warehouse", "}", "Warehouse", { kind: "warehouse" }, { kind: "civic", args: ["warehouse", CIVIC_SIDE.warehouse] }, `9×9 ${TRUCK_EDGE}. ${KNOBS.WAREHOUSE_TRUCKS} trucks collect, deliver and export within ${KNOBS.WAREHOUSE_RANGE} road steps.`),
  row(35, "footpath", "%", "Walking path", { kind: "footpath" }, { kind: "pedestrianPath", args: [5] }, "Drag a path. Hold Shift to draw straight. Ctrl-drag over concrete to fill a plaza (Cmd-drag on Mac)."),
  row(36, "largeMarket", "&", "Grand meat market", { kind: "largeMarket" }, { kind: "civic", args: ["largeMarket", 9, 4] }, `Heavy · 9×9 ${BUILD_EDGE}. Opens at stage 4 and grows to stage 6. H switches to the Light shop.`),
  row(37, "elevatedRail", "^", "Elevated rail", { kind: "elevatedRail" }, { kind: "elevatedTrack", args: [5] }, "Drag above roads or rail. Meet a ground track end to end in a straight line for a ramp."),
  row(38, "elevatedStation", "*", "Elevated station", { kind: "elevatedStation" }, { kind: "elevatedStation", args: ["ns"] }, "Centre the 3×3 platform on three straight elevated tracks. Leave the two opposite corner stairs clear."),
  row(39, "greatWork", "!", "The Great Work", { kind: "greatWork" }, { kind: "civic", args: ["greatWork", 13, 6] }, `One 13×13 monument per city. Place one edge ${BUILD_EDGE}. Fund crews and deliver goods to open six sections.`),
  utility(40, "well", "@"),
  utility(41, "pump", "#"),
  utility(42, "coal", "$"),
  utility(43, "oil", "("),
  utility(44, "wind", ")"),
  utility(45, "nuclear", ":"),
  utility(46, "solar", "\""),
  row(47, "parkingSpot", "|", "Resident spot", { kind:"parkingSpot" }, { kind:"civic", args:["parkingSpot", 1] },
    `1×1 · One car. Place beside a paved road. Nearest occupied home within ${KNOBS.PARKING_WALK} road steps. Affluence breaks ties.`),
  row(48, "parking", "~", "Resident lot", { kind:"parking" }, { kind:"civic", args:["parking", CIVIC_SIDE.parking] },
    `3×3 · ${KNOBS.PARKING_SPACES} spaces · §${KNOBS.UPKEEP_PARKING}/year. Each paved street along an edge gets an entrance. Link 3×3 lots edge to edge for ${KNOBS.PARKING_LINKED_SPACES} bays each. Cars go to nearby homes within ${KNOBS.PARKING_WALK} road steps.`),
  row(49, "parkingStrip", "F2", "Public strip", { kind:"parkingStrip" }, { kind:"civic", args:["parkingStrip", CIVIC_SIDE.parkingStrip] },
    `1×3 · ${KNOBS.PARKING_STRIP_SPACES} visitor spaces · §${KNOBS.UPKEEP_PARKING_STRIP}/year. Build along three paved road tiles. Only existing cars park here.`),
  row(50, "grass", "F7", "Grass", {kind:"grass"}, {kind:"ground",args:["grass",0]},
    "Restore grass or turn a sidewalk back into a dirt path. Keeps trees."),
  row(51, "dirt", "F8", "Dirt", {kind:"dirt"}, {kind:"ground",args:["dirt",0]},
    "Paint bare earth or turn a sidewalk into a dirt path. Keeps trees. Use Walking path for pedestrian routes."),
  row(52, "concrete", "F9", "Concrete", {kind:"concrete"}, {kind:"ground",args:["concrete",0]},
    "Pave open land or turn footpaths into sidewalks. Keeps existing trees with exposed soil around each trunk. Paint grass or dirt before planting new trees."),
  row(53, "bench", "F3", "Bench", {kind:"bench"}, {kind:"decoration",args:["bench"]},
    "Place on an open outdoor sidewalk. On longer walks, residents may stop to rest or read. Passengers can sit while waiting for a train."),
  row(54, "flowers", "F4", "Flower bed", {kind:"flowers"}, {kind:"decoration",args:["flowers"]},
    "Plant a flower bed on an open outdoor sidewalk. The path stays walkable."),
  row(55, "fountain", "F6", "Fountain", {kind:"fountain"}, {kind:"decoration",args:["fountain"]},
    `Set a fountain on an open outdoor sidewalk. The path stays walkable. Counts as nearby water for homes within ${KNOBS.WATER_NEAR_HOME} tiles.`),
  row(56, "publicParking", "F10", "Public lot", { kind:"publicParking" }, { kind:"civic", args:["publicParking", CIVIC_SIDE.publicParking] },
    `3×3 · ${KNOBS.PARKING_SPACES} visitor bays · §${KNOBS.UPKEEP_PARKING}/year. Each paved street along an edge gets an entrance. Link 3×3 lots edge to edge for ${KNOBS.PARKING_LINKED_SPACES} bays each. Visitors walk up to ${KNOBS.PARKING_WALK} road steps.`),
  row(57, "pond", "Insert", "Pond", {kind:"pond"}, {kind:"civic", args:["pond",2]},
    `2×2 garden pond · §${KNOBS.UPKEEP_POND}/year. Room for ${KNOBS.POND_GUESTS} visitors. Nearby water within ${KNOBS.WATER_NEAR_HOME} tiles.`),
  row(58, "decoFountain", "End", "Deco fountain", {kind:"decoFountain"}, {kind:"civic", args:["decoFountain",3]},
    `3×3 illuminated travertine terraces · §${KNOBS.UPKEEP_DECO_FOUNTAIN}/year. Room for ${KNOBS.DECO_FOUNTAIN_GUESTS} visitors. Nearby water within ${KNOBS.WATER_NEAR_HOME} tiles.`),
  row(59, "residentStrip", "PageUp", "Resident strip", {kind:"residentStrip"}, {kind:"civic",args:["residentStrip",3]},
    `1×3 · ${KNOBS.PARKING_STRIP_SPACES} cars · §${KNOBS.UPKEEP_PARKING_STRIP}/year. Place along three paved road tiles. Cars go to the nearest homes within ${KNOBS.PARKING_WALK} road steps.`),
  row(60, "plaza", "PageDown", "Plaza", {kind:"plaza"}, {kind:"sidewalk",args:[0,0]},
    `Drag to pave paths. Dirt paths upgrade free. Clearing a tree adds §${KNOBS.COST.bulldozeTree}. Join a station to extend its entrance.`),
]);
// Residential mansions (SPEC §9f) are never placed; the Governor’s Mansion is a separate public civic. A residential mansion rises, like a storey, where an address has become affluent —
// the owner: "if there are enough positive things near you it happens naturally like when the building upgrades to an apartment building".

export const TOOL_BY_ID = Object.freeze(Object.fromEntries(TOOLS.map((tool) => [tool.id, tool])));
export const TOOL_BY_KEY = Object.freeze(Object.fromEntries(TOOLS.map((tool) => [tool.key.toUpperCase(), tool])));
export const SURFACE_TOOLS = Object.freeze(["grass","dirt","concrete"]);
export const PLAZA_TOOLS = Object.freeze(TOOLS.filter(t=>t.sprite.kind==="decoration").map(t=>t.id));

// The toolbox and keyboard guide share a reading order. Each id still
// has a single shortcut and operation, even when shown in two places.
export const BUILD_MENUS = [
  ["land", "Land & zoning", [...SURFACE_TOOLS, "tree", "R", "C", "I", "farm", "market", "largeMarket"]],
  ["transport", "Roads & transport", ["footpath", "plaza", "road", "rail", "station", "elevatedRail", "elevatedStation", "railYard", "freightYard", "passengerStation"]],
  ["parks", "Parks & parking", ["parkingSpot", "residentStrip", "parking", "publicParking", "parkingStrip", "plaza", "tree", ...PLAZA_TOOLS, "park", "largePark", "pond", "decoFountain", "wall"]],
  ["culture", "Culture", ["library", "university", "gallery", "amphitheater", "governor", "cemetery", "greatWork"]],
  ["utilities", "Water & power", ["well", "pump", "coal", "oil", "wind", "solar", "nuclear"]],
  ["infrastructure", "Infrastructure", ["police", "fire", "doctor", "hospital", "camera", "zoo", "centre", "sanitation", "garbage", "delivery", "warehouse"]],
];
export const PLACE_TOOLS = Object.freeze(TOOLS.filter((tool) => PLAZA_TOOLS.includes(tool.id) || KNOBS.UTILITIES[tool.id] || isRailYard(CIVIC_OF_KIND[tool.op.kind]) ||
  ["market", "largeMarket", "parkingSpot", "parking", "parkingStrip", "residentStrip", "publicParking", "greatWork", "governor", "doctor", "hospital", "farm", "cemetery", "sanitation", "garbage", "delivery", "warehouse", "station", "elevatedStation", "park", "largePark", "pond", "decoFountain", "zoo", "centre", "police", "fire", "library", "university", "gallery", "amphitheater"].includes(tool.op.kind)).map((tool) => tool.id));
/**
 * Tools that get a GHOST under the cursor — the ground diamond
 * (`art.overlay("ghost")`), green where the tile will take the thing and red
 * where it will not, plus a costed plan so the strip can price it.
 *
 * Cameras, trees and ground brushes preview one tile before a drag begins.
 * Only PLACE_TOOLS commit on pointerdown.
 */
export const GHOST_TOOLS = Object.freeze([...PLACE_TOOLS, "camera", "tree", ...SURFACE_TOOLS]);

/** Resolve a concrete op back to the registry row that names it. */
export function toolForOp(op) {
  if (!op) return null;
  if (op.kind === "zone") return TOOLS.find((tool) => tool.op.kind === "zone" && tool.op.zone === op.zone) || null;
  return TOOLS.find((tool) => tool.op.kind === op.kind) || null;
}

export function labelForOp(op) {
  return toolForOp(op)?.label || (op?.kind === "use" ? "Use" : String(op?.kind || "Tool"));
}

/** Resolve a registry sprite through the public art API. */
export function spriteForTool(art, toolOrId) {
  const tool = typeof toolOrId === "string" ? TOOL_BY_ID[toolOrId] : toolOrId;
  if (!tool || typeof art?.[tool.sprite.kind] !== "function") throw new Error(`tool sprite: cannot resolve '${tool?.id || toolOrId}'`);
  return art[tool.sprite.kind](...tool.sprite.args);
}

/** The build part of the footer is generated from the registry, never copied. */
export function toolHelp(ids = TOOLS.map(tool => tool.id)) {
  return ids.map(id => `${TOOL_BY_ID[id].key} ${TOOL_BY_ID[id].label}`).join(" · ");
}
