// node tools/check-traffic-stop-ui.mjs
import assert from "node:assert/strict";
import { El, installDom, stubApp, textOf } from "./dom-shim.mjs";
import { createWorld, TERRAIN, ZONE, civicTiles } from "../js/sim/world.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { apply } from "../js/sim/ops.js";
import { refreshLast } from "../js/sim/tick.js";
import { isRiskTaker } from "../js/sim/risk.js";
import { TRAFFIC_FINE, PURSUIT_FINE } from "../js/sim/traffic-tickets.js";
import { advanceStop, takeStop } from "../js/sim/traffic-stops.js";
import { stopAtCrash } from "../js/sim/pursuit-crashes.js";
import { dispatchAid, advanceAid } from "../js/sim/aid.js";
import { post } from "../js/sim/budget.js";
import { CLEARANCE_COST } from "../js/sim/crossings.js";
import { VEHICULAR_ASSAULT } from "../js/sim/justice.js";
import { save } from "../js/sim/save.js";
import { createInput } from "../js/input.js";
import { createUI } from "../js/ui.js";
import { art } from "../js/art/index.js";

const doc = installDom();
// Let the DOM shim walk a real resident portrait.
const make = doc.createElement;
doc.createElement = tag => {
  const node = make(tag);
  if (tag === "canvas") {
    const { tagName, children, classList, attrs } = new El(tag);
    Object.assign(node, { tagName, children, classList, attrs, setAttribute: El.prototype.setAttribute });
  }
  return node;
};
const w = createWorld({ w:64,h:64,seed:"Bell street" });
w.terrain.fill(TERRAIN.GRASS);
w.road.fill(0);
w.rail.fill(0);
w.cash = 25000;
const at = (x,y=15) => x + y*w.w;
const station = at(8,12), tile = at(14);
assert.ok(apply(w,{kind:"road",tiles:Array.from({length:41},(_,x)=>at(6+x))}).ok);
assert.ok(apply(w,{kind:"police",tx:8,ty:12}).ok);
assert.ok(apply(w,{kind:"hospital",tx:18,ty:12}).ok);
for (let x=6;x<=46;x++) {
  const lot = at(x,16);
  w.zone[lot] = ZONE.R;
  w.tier[lot] = w.maxTier[lot] = 1;
  placeHousehold(w,createHousehold(w,"rabbit",1),lot);
}
refreshLast(w);
const bold = w.citizens.find(c=>isRiskTaker(w,c.id));
const other = w.citizens.find(c=>!isRiskTaker(w,c.id));
const route = c => ({driverId:c.id,origin:c.home,destination:at(22),purpose:"Visit",route:[{i:tile}]});
const app = stubApp(w,{
  art,walkers:{ setCursor(){}, list:()=>[] },
  renderer:{ tripsAt:i=>i===tile ? [route(other),route(bold)] : [] },
});
app.input = createInput(doc.getElementById("map"),app);
app.ui = createUI(app);
const card = doc.getElementById("card");
const inspect = (tile,pinned=true) => {
  app.ui.updateHover({tile,pinned});
  return textOf(card);
};
const click = cls => card.querySelector(cls).dispatch("click");
const tab = id => {
  doc.getElementById("tabs").children.find(b => b.dataset.tab === id).dispatch("click");
  return textOf(doc.getElementById("tabBody"));
};
assert.match(inspect(station),/Police car · On standby/);
assert.match(tab("census"),/Traffic enforcement.*tickets issued 0.*pursuits started 0/);
assert.match(textOf(doc.getElementById("tabBody")),/pursuit crashes 0.*car collisions \/ pedestrians hit 0 \/ 0/);
assert.equal(w.events.trafficStops,undefined);
assert.match(tab("rules"),/Traffic patrols & pursuits.*red light.*reckless.*evasion case/);

// One car leaves the station. Keep time still to check same-month changes
// of duty and the exact transition from patrol to a witnessed violation.
const run = {kind:"police",station,patrol:true,traffic:true,phase:"outbound",
  path:Array.from({length:9},(_,k)=>at(10+k)),target:at(18),progress:2};
w.responses = [run];
assert.match(inspect(station),/Traffic patrol.*Heading to.*month/);
run.traffic = false;
assert.match(inspect(station),/High-crime patrol/);
run.patrol = false;
run.phase = "scene";
assert.match(inspect(station),/Police car · Investigating/);
run.phase = "outbound";
run.traffic = run.patrol = true;
const notices = [];
function begin(driver,reason,fled=false,slipped=false) {
  const path = Array.from({length:9},(_,k)=>at(12+k));
  const stop = {driverId:driver.id,origin:driver.home,model:"saloon",tile,reason,fled,slipped,
    phase:fled ? "chase" : "pulling",path,end:6,cross:2,head:1,start:2,duration:2,elapsed:0};
  const squad = Array.from({length:slipped?6:8},(_,k)=>at(10+k));
  assert.ok(takeStop(w,run,{path:squad,target:at(18),stop},notices));
}
function finish() {
  assert.ok(advanceStop(w,run,notices));
  assert.ok(advanceStop(w,run,notices));
}
begin(other,"red");
for (const i of civicTiles(w,station)) {
  const status = inspect(i);
  assert.match(status,/Pulling over.*red light at \(14, 15\).*Heading to \(18, 15\)/);
  assert.doesNotMatch(status,/months? to|Ticket issued|Caught/);
}
finish();
assert.ok(inspect(station).includes("Ticket issued · §"+TRAFFIC_FINE));
click(".driver-link");
assert.equal(app.input.state.pinnedCitizen,other.id);
assert.match(textOf(card),/Ticket issued.*Lifetime traffic tickets · 1/);
assert.equal(card.querySelector(".driver-link"),null);

// Pinning an incident only identifies the patrol's driver, even with
// another household's trip listed first on this road.
begin(bold,"reckless",true);
const before = save(w);
assert.doesNotMatch(inspect(at(33)),/Police pursuit/);
assert.doesNotMatch(inspect(at(13)),/Police pursuit/); // An unoccupied tile along the route.
assert.match(inspect(at(12)),/Police pursuit/); // Patrol position.
assert.match(inspect(at(15)),/Police pursuit/); // Driver position.
assert.doesNotMatch(inspect(tile,false),/Police pursuit/);
assert.match(inspect(station),/Police pursuit.*Reckless driving/);
click(".stop-jump");
assert.equal(app.input.state.pinned,tile);
assert.equal(card.querySelectorAll(".driver-link").length,1);
assert.equal(card.querySelectorAll(".risk-tag").length,1);
assert.equal(textOf(card.querySelector(".driver-link")),bold.name+" "+bold.surname);
click(".driver-link");
assert.equal(app.input.state.pinnedCitizen,bold.id);
assert.match(textOf(card),/Police pursuit.*Reckless driving/);
click(".stop-jump");
click(".stop-jump");
assert.equal(app.input.state.pinned,station);
assert.ok(save(w) === before,"Reading the stop must not modify the city");
finish();
assert.ok(inspect(station).includes("Caught · §"+PURSUIT_FINE));

begin(bold,"reckless",true,true);
assert.match(inspect(station),/Police pursuit/);
assert.doesNotMatch(textOf(card),/escaped|Caught|Evasion case/);
finish();
assert.match(inspect(station),/Driver escaped.*Evasion case opened/);
const expired = card.querySelector(".stop-jump");
assert.ok(advanceStop(w,run,notices));
assert.match(inspect(station),/Returning.*month.*station/);
app.input.unpin();
expired.dispatch("click");
assert.equal(app.input.state.pinned,null);
assert.doesNotMatch(inspect(tile),/Driver escaped|Police pursuit/);
assert.match(tab("census"),/tickets issued 2.*pursuits started 2.*drivers caught \/ escaped 1 \/ 1/);

// A collision replaces the planned roadside destination with an earlier
// tile. Both the station and the original offence should link to that tile.
const wreck = at(16);
const strike = (kind,c) => {
  begin(bold,"reckless",true);
  const hit = {tile:wreck,k:4,at:.25,kind,id:c.id};
  if (kind === "car") hit.car = {origin:c.home,from:wreck+1,model:"saloon"};
  assert.ok(stopAtCrash(w,run,hit,notices));
};
strike("car",other);
post(w,"clearance",-CLEARANCE_COST); // crossingMonth books this separately.
const crash = () => textOf(card.querySelector(".traffic-stop"));
assert.match(inspect(station),/Pursuit crash.*Car collision at \(16, 15\).*Fleeing driver caught/);
assert.equal(crash().split("§"+PURSUIT_FINE).length-1,1);
assert.equal(textOf(card.querySelector(".impact-link")),other.name+" "+other.surname);
assert.equal(textOf(card.querySelector(".driver-link")),bold.name+" "+bold.surname);
run.stop.impact.id = 0; // An unnamed car should not borrow a citizen from the route list.
inspect(station);
assert.equal(card.querySelector(".impact-link"),null);
run.stop.impact.id = other.id;
inspect(station);
click(".stop-jump");
assert.equal(app.input.state.pinned,wreck);
click(".impact-link");
assert.equal(app.input.state.pinnedCitizen,other.id);
assert.equal(card.querySelector(".impact-link"),null);
assert.match(crash(),/Car collision.*Fleeing driver caught/);
click(".driver-link");
assert.equal(app.input.state.pinnedCitizen,bold.id);
assert.match(crash(),/Other driver/);
assert.equal(card.querySelector(".driver-link"),null);
inspect(tile);
click(".stop-jump");
assert.equal(app.input.state.pinned,wreck);
assert.match(tab("budget"),/crash clearance/);
assert.doesNotMatch(textOf(doc.getElementById("tabBody")),/train crash clearance/);

// A charge is independent of the pedestrian's eventual medical outcome.
// Use the actual aid clock and a successful rescue from a fatal roll.
const pedestrian = w.citizens.find(c=>c !== bold && c !== other);
const tickets = bold.tickets;
strike("pedestrian",pedestrian);
assert.equal(bold.tickets,tickets);
const call = dispatchAid(w,{id:pedestrian.id,tile:wreck,rail:false,fled:false,fatal:true},pedestrian.name);
assert.ok(call?.ambulance);
call.treatable = true;
const pending = save(w);
assert.match(inspect(station),/Pedestrian hit at \(16, 15\).*Violent charge filed.*Help en route/);
assert.doesNotMatch(crash(),/fine|ticket|died|killed|survived|convicted/i);
click(".stop-jump");
assert.equal(app.input.state.pinned,wreck);
assert.match(textOf(card),/Pedestrian hit.*En route · Ambulance only/);
assert.equal(card.querySelectorAll(".aid").length,1);
click(".impact-link");
assert.equal(app.input.state.pinnedCitizen,pedestrian.id);
assert.match(textOf(card),/Pursuit crash.*Fleeing driver caught.*En route/);
assert.ok(save(w) === pending, "Inspecting a crash must leave its participants and dispatch unchanged");
for (let n=0;n<12 && call.phase==="outbound";n++) advanceAid(w,()=>{});
assert.equal(call.fatal,false);
assert.ok(w.events.files.some(f=>f.cause===VEHICULAR_ASSAULT && !f.closed &&
  f.culpritId===bold.id && f.victimId===pedestrian.id && f.tile===wreck));
assert.match(inspect(wreck),/Pedestrian hit.*Patient survived/);
assert.doesNotMatch(textOf(card),/Patient died|killed|convicted/i);
click(".driver-link");
assert.match(crash(),/Violent charge filed.*Patient survived/);
assert.doesNotMatch(crash(),/fine|ticket|killed/i);
assert.match(tab("census"),/tickets issued 3.*pursuits started 4.*drivers caught \/ escaped 3 \/ 1.*pursuit crashes 2.*car collisions \/ pedestrians hit 1 \/ 1/);
assert.match(tab("rules"),/car collision.*violent charge.*pedestrian survives.*no additional ticket/i);
console.log("Traffic stop UI passed. Patrols, linked participants, fines, pursuit crashes, charges, treatment and Census.");
