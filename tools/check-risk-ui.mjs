// node tools/check-risk-ui.mjs
import assert from "node:assert/strict";
import { El, installDom, stubApp, textOf } from "./dom-shim.mjs";
import { driveway } from "./parking-fixture.mjs";
import { createWorld, TERRAIN, ROAD, ZONE } from "../js/sim/world.js";
import { createHousehold, placeHousehold, removeCitizen, compact } from "../js/sim/citizens.js";
import { load, save } from "../js/sim/save.js";
import { apply } from "../js/sim/ops.js";
import { isRiskTaker, RISK_SHARE, RISK_CRIME_WEIGHT } from "../js/sim/risk.js";
import { temperOf, TEMPERS } from "../js/sim/temper.js";
import { CLASS } from "../js/sim/wealth.js";
import { createStreetLife } from "../js/street-life.js";
import { art } from "../js/art/index.js";
import { createInput } from "../js/input.js";
import { createUI } from "../js/ui.js";

const doc = installDom();
// The shim traverses a real canvas for each resident and archive portrait.
const make = doc.createElement;
doc.createElement = tag => {
  const node = make(tag);
  if (tag === "canvas") {
    const { tagName, children, classList, attrs } = new El(tag);
    Object.assign(node, { tagName, children, classList, attrs, setAttribute: El.prototype.setAttribute });
  }
  return node;
};
const w = createWorld({ w:64, h:64, seed:"Bell street" });
w.terrain.fill(TERRAIN.GRASS);
w.road.fill(0);
w.rail.fill(0);
for (let x = 5; x < 56; x++) {
  const lot = 12*w.w + x;
  w.zone[lot] = ZONE.R;
  w.tier[lot] = w.maxTier[lot] = 1;
  w.road[lot+w.w] = ROAD.ROAD;
  placeHousehold(w,createHousehold(w,"rabbit",1),lot);
}
const selected = w.citizens.filter(c => isRiskTaker(w,c.id));
const [risk, elder] = selected;
const other = w.citizens.find(c => !isRiskTaker(w,c.id));
assert.ok(risk && elder && other);
removeCitizen(w,elder,"left");
compact(w);
const stars = [risk.id,other.id,elder.id,99999];
const street = risk.home+w.w;
driveway(w,street+w.w); // The assigned spot is directly across the street from the home.
// A remote workplace with visitor parking across the street gives this
// driver a real reason to take the car when a closer home is walkable.
const x=risk.home%w.w<30 ? 50:10;
risk.job=14*w.w+x;
risk.born=-265;
w.zone[risk.job]=ZONE.I;
w.tier[risk.job]=w.maxTier[risk.job]=1;
w.roadsDirty=true;
const parking=apply(w,{kind:"parkingStrip",tx:x+1,ty:14});
assert.ok(parking.ok,parking.reason);
let trips = [];
const app = stubApp(w,{
  art, starIds: () => stars,
  renderer: { tripsAt: tile => tile === street ? trips : [] },
  walkers: { setCursor() {}, list: () => [] },
});
window.addEventListener = () => {};
app.input = createInput({ addEventListener() {}, focus() {} }, app);
app.ui = createUI(app);
const card = doc.getElementById("card");
const inspect = (citizen,pinned=true) => app.ui.updateHover({ citizen,pinned });
const road = () => app.ui.updateHover({ tile:street,pinned:true });
const tab = id => {
  doc.getElementById("tabs").children.find(b => b.dataset.tab === id).dispatch("click");
  return doc.getElementById("tabBody");
};
const tag = () => card.querySelector(".risk-tag");
inspect(risk.id,false);
assert.equal(textOf(tag()),"Risk-taker");
assert.equal(card.querySelector(".risk-note"),null);
assert.match(tag().title,/jaywalk.*red lights/);

// Reload the same city and verify that a name, temperament, star and
// existing archive record can coexist with the independent trait.
app.world = load(save(w));
app.ui.setWorld();
app.world.klass[risk.home] = CLASS.AFFLUENT;
const before = save(app.world);
inspect(risk.id);
assert.equal(textOf(tag()),"Risk-taker");
assert.ok(textOf(card).includes(TEMPERS[temperOf(risk)].name));
assert.match(textOf(card),/Starred.*Follow/);
assert.match(textOf(card.querySelector(".risk-note")),/jaywalk.*red lights.*pass stopped cars.*warning bell.*offence/);
assert.equal(app.world.byId.get(risk.id).record || 0,0);
inspect(other.id);
assert.equal(tag(),null);
assert.equal(card.querySelector(".risk-note"),null);
inspect(elder.id);
assert.equal(textOf(tag()),"Risk-taker");
assert.match(textOf(card),/permanent civic record/);
assert.doesNotMatch(textOf(card),/recorded offence/);
assert.equal(tab("census").querySelectorAll(".risk-tag").length,2);
const rules = textOf(tab("rules"));
assert.match(rules,/Risk-takers.*independent of temperament/);
assert.ok(rules.includes(Math.round(RISK_SHARE*100)+"% chance"));
assert.ok(rules.includes(RISK_CRIME_WEIGHT+"× their usual weight"));

// Use the real street renderer to choose a resident and dispatch a car.
trips = createStreetLife(app.world).tripsAt(street);
assert.equal(trips[0].driverId,risk.id);
road();
assert.equal(textOf(tag()),"Risk-taker");
assert.equal(textOf(card.querySelector(".driver-link")),risk.name+" "+risk.surname);
card.querySelector(".driver-link").dispatch("click");
assert.equal(app.input.state.pinnedCitizen,risk.id);
assert.equal(textOf(tag()),"Risk-taker");

// The same road can show another driver without a new tick. Neither
// an unnamed trip nor a retired route can borrow a resident's tag.
const trip = { ...trips[0], driverId:0 };
trips = [trip];
road();
assert.equal(card.querySelector(".route-driver"),null);
trips = [trip,{...trip, driverId:risk.id, purpose:"Shopping"}];
road();
assert.match(textOf(card),/Active routes.*2 cars.*Shopping.*Driver.*Risk-taker/);
assert.equal(textOf(card.querySelector(".driver-link")),risk.name+" "+risk.surname);
trips[1].driverId = other.id;
road();
assert.equal(tag(),null);
assert.equal(textOf(card.querySelector(".driver-link")),other.name+" "+other.surname);
trips[1].driverId = elder.id;
road();
assert.equal(card.querySelector(".route-driver"),null);
assert.ok(save(app.world) === before, "Inspecting citizens and routes must leave the city untouched.");
console.log("Risk UI passed. Resident, archive, reload, Census stars, Rules, changing drivers and profile links.");
