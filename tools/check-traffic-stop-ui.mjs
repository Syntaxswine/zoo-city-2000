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
console.log("Traffic stop UI passed. Patrols, violations, driver links, map jumps, fines, pursuits, cases and totals.");
