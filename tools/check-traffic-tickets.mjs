import assert from "node:assert/strict";
import { createWorld, TERRAIN, ZONE } from "../js/sim/world.js";
import { apply, roadL } from "../js/sim/ops.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { filesTick, sentenceFor, arrestChance, arrest } from "../js/sim/justice.js";
import { CLASS } from "../js/sim/wealth.js";
import { KNOBS } from "../js/sim/rules.js";
import { dispatchResponses } from "../js/sim/responses.js";
import { post } from "../js/sim/budget.js";
import { save, load, toPlain, fromPlain, stateHash } from "../js/sim/save.js";
import { newsRows } from "../js/news.js";
import { TRAFFIC_FINE, PURSUIT_FINE, startChase, issueTicket, escapedDriver, recordPursuitCrash } from "../js/sim/traffic-tickets.js";

function street() {
  const w = createWorld({seed:"Market Street"});
  w.terrain.fill(TERRAIN.GRASS);
  w.road.fill(0);
  w.rail.fill(0);
  assert.ok(apply(w,{kind:"road",tiles:roadL(w,1,13,20,13)}).ok);
  assert.ok(apply(w,{kind:"police",tx:2,ty:10}).ok);
  assert.ok(apply(w,{kind:"zoo",tx:6,ty:10}).ok);
  const origin = 12*w.w + 15, tile = 13*w.w + 16;
  w.zone[origin] = ZONE.R;
  w.tier[origin] = 1;
  const hh = createHousehold(w,"fox",2);
  placeHousehold(w,hh,origin);
  const [passenger,c] = hh.members.map(id=>w.byId.get(id));
  c.born = passenger.born = -360;
  const stop = {driverId:c.id, origin, tile, reason:"red", fled:false, phase:"pulling"};
  return { w, c, passenger, r:{kind:"police",stop}, notices:[] };
}

const clocks = w => [w.rng.state,w.rngNames.state];

{
  const {w,c,passenger,r,notices} = street();
  assert.equal(TRAFFIC_FINE,5);
  assert.equal(PURSUIT_FINE,20);
  const old = toPlain(w);
  assert.ok(!("trafficStops" in old.events));
  assert.ok(old.citizens.every(x=>!("tickets" in x)));
  assert.equal(stateHash(fromPlain(old)),stateHash(w));

  post(w,"fines",200); // pre-existing raid revenue
  const cash = w.cash, before = clocks(w);
  assert.ok(issueTicket(w,r,notices));
  assert.equal(w.cash,cash+5);
  assert.equal(w.ledger.fines,205);
  assert.deepEqual(w.events.trafficStops,{tickets:1,chases:0,caught:0,escaped:0});
  assert.equal(c.tickets,1);
  assert.equal(passenger.tickets,0);
  assert.equal(w.events.files.length,0);
  assert.match(notices[0],/^TICKET .*§5 .*red light at \(16,13\)/);

  Object.assign(r.stop,{reason:"reckless",fled:true,phase:"chase"});
  assert.ok(startChase(w,r,notices));
  assert.equal(w.ledger.fines,205);
  assert.equal(c.tickets,1);
  const mid = load(save(w));
  assert.equal(stateHash(mid),stateHash(w));
  assert.ok(issueTicket(w,r,notices));
  assert.ok(issueTicket(mid,r,[]));
  assert.equal(stateHash(mid),stateHash(w));
  assert.equal(w.cash,cash+25);
  assert.equal(w.ledger.fines,225);
  assert.deepEqual(w.events.trafficStops,{tickets:2,chases:1,caught:1,escaped:0});
  assert.equal(c.tickets,2);
  assert.deepEqual([c.record,c.thefts,c.held,w.events.arrests.length,w.events.files.length],[0,0,0,0,0]);
  assert.match(notices[1],/^PURSUIT .*reckless driving/);
  assert.match(notices[2],/^TICKET .*caught.*§20 .*reckless driving/);
  const rows = newsRows(load(save(w)));
  assert.deepEqual(rows.map(row=>row.text),notices);
  assert.equal(rows.length,3);
  assert.deepEqual(rows.map(row=>row.flash),[false,true,false]);
  for (const row of rows) {
    assert.ok(row.crime && row.text.includes(c.name+" "+c.surname));
    assert.deepEqual(row.links,[c.id]);
  }
  assert.deepEqual(clocks(w),before);
}

{
  const {w,c,r,notices} = street();
  const before = clocks(w), cash = w.cash;
  Object.assign(r.stop,{fled:true,phase:"chase"});
  assert.ok(startChase(w,r,notices));
  assert.ok(escapedDriver(w,r,notices));
  const [f] = w.events.files;
  assert.deepEqual(w.events.trafficStops,{tickets:0,chases:1,caught:0,escaped:1});
  assert.equal(w.events.files.length,1);
  assert.deepEqual([f.culpritId,f.tile,f.cause,f.closed,f.opened],[c.id,r.stop.tile,"evasion",false,w.tick]);
  assert.equal(w.cash,cash);
  assert.equal(c.tickets,0);
  assert.match(f.line,/^EVASION .*red light/);
  assert.equal(notices.length,2);
  assert.equal(notices[1],f.line);
  const restored = load(save(w));
  assert.equal(stateHash(restored),stateHash(w));
  assert.deepEqual(newsRows(restored).map(row=>row.text),notices);
  filesTick(w,{policeStations:1},notices);
  assert.deepEqual(clocks(w),before);
  assert.equal(c.record,0);

  // A file waits for ordinary investigative work. Force a correct arrest
  // next month and verify the minor-offence policy handles evasion.
  w.tick++;
  const next = w.rng.next;
  const rolls = [0,.99];
  w.rng.next = () => rolls.shift();
  try { filesTick(w,{policeStations:1},notices); } finally { w.rng.next = next; }
  assert.equal(w.events.arrests.length,1);
  assert.equal(w.events.arrests[0].cause,"evasion");
  assert.ok(f.closed && c.held>w.tick);
  assert.deepEqual([c.record,c.thefts,c.tickets],[1,0,0]);
}

function pursuit(scene, kind, id) {
  const {w,r,notices} = scene;
  Object.assign(r.stop,{phase:"chase",fled:true});
  assert.ok(startChase(w,r,notices));
  r.target = 13*w.w+14; // a different address from the original red light
  Object.assign(r.stop,{phase:"crash",impact:{kind,id}});
  return recordPursuitCrash(w,r,notices);
}

for (const anonymous of [false,true]) {
  const scene = street(), {w,r,c,passenger,notices} = scene;
  const before = clocks(w), cash = w.cash;
  assert.ok(pursuit(scene,"car",anonymous ? 0 : passenger.id));
  assert.deepEqual(w.events.trafficStops,{tickets:1,chases:1,caught:1,escaped:0,carCrashes:1});
  assert.equal(w.cash,cash+PURSUIT_FINE);
  assert.equal(w.ledger.fines,PURSUIT_FINE);
  assert.deepEqual([c.tickets,c.record,passenger.tickets,w.events.files.length],[1,0,0,0]);
  assert.deepEqual(clocks(w),before);
  const restored = load(save(w));
  assert.equal(stateHash(restored),stateHash(w));
  const rows = newsRows(restored);
  assert.equal(rows.length,2);
  assert.deepEqual(rows.map(row=>row.text),notices);
  const row = rows[1];
  assert.ok(row.crime && row.id==="trafficTicket");
  assert.equal(restored.events.log[1].tile,r.target);
  assert.match(row.text,/^TICKET .*§20 .*crashing .*vehicle .*\(14,13\)/);
  assert.deepEqual(row.links,anonymous ? [c.id] : [c.id,passenger.id]);
  assert.equal(row.text.includes(passenger.name+" "+passenger.surname),!anonymous);
}

// The pedestrian's address differs from the driver's. A later change of
// address (or death) must not change police priority or sentencing.
for (const level of [CLASS.POVERTY,CLASS.MODEST,CLASS.AFFLUENT]) {
  const scene = street(), {w,c,r,notices} = scene;
  assert.ok(apply(w,{kind:"centre",tx:10,ty:10}).ok);
  const hh = createHousehold(w,"mouse",1), home = 12*w.w + 18;
  w.zone[home] = ZONE.R;
  w.tier[home] = 1;
  placeHousehold(w,hh,home);
  const victim = w.byId.get(hh.members[0]);
  w.klass[home] = level;
  w.klass[c.home] = level===CLASS.AFFLUENT ? CLASS.POVERTY : CLASS.AFFLUENT;
  const before = clocks(w), cash = w.cash;
  assert.ok(pursuit(scene,"pedestrian",victim.id));
  assert.deepEqual(w.events.trafficStops,{tickets:0,chases:1,caught:1,escaped:0,pedestrianHits:1});
  assert.deepEqual([w.cash,c.tickets,c.record,w.events.killings],[cash,0,0,0]);
  assert.ok(!victim.dead && !w.ledger.fines);
  assert.equal(w.events.files.length,1);
  const [file] = w.events.files;
  assert.deepEqual([file.tile,file.culpritId,file.victimId,file.cause,file.victimClass||0],
    [r.target,c.id,victim.id,"vehicular assault",level]);
  assert.equal(file.squadArrived,w.tick+1);
  assert.equal(file.line,notices[1]);
  assert.match(file.line,/^PURSUIT .*pedestrian .*\(14,13\).*vehicular assault/);
  const rows = newsRows(w);
  assert.equal(rows.length,2);
  assert.deepEqual(rows.map(row=>row.text),notices);
  assert.deepEqual(rows[1].links,[c.id,victim.id]);
  assert.ok(rows[1].crime && rows[1].id==="trafficChase");
  assert.equal(w.events.log[1].tile,r.target);
  w.klass[home] = CLASS.POVERTY;
  filesTick(w,{policeStations:1},notices);
  assert.deepEqual(clocks(w),before);
  const restored = load(save(w));
  assert.equal(stateHash(restored),stateHash(w));
  assert.deepEqual(restored.events.files[0],file);
  dispatchResponses(restored);
  assert.ok(!restored.responses.some(response=>response.culpritId===c.id));
  // A real open file at this location would otherwise need a squad.
  delete restored.events.files[0].squadArrived;
  dispatchResponses(restored);
  assert.ok(restored.responses.some(response=>response.culpritId===c.id));

  w.tick++;
  const force = {policeStations:1};
  const chance = arrestChance(w,force,file,c);
  assert.ok(chance>arrestChance(w,force,{...file,squadArrived:null},c));
  const rich = level===CLASS.AFFLUENT;
  for (const [laws,expected] of [
    [{},rich ? "hall" : "centre"],
    [{violentSentence:"zoo"},rich ? "centre" : "zoo"],
    [{violentSentence:"zoo",equalTreatment:true},"zoo"],
    [{violentSentence:"centre",meatTrade:"prohibited"},rich ? "zoo" : "centre"],
    [{violentSentence:"hall"},"hall"],
  ]) {
    w.events.governance=laws;
    const result = sentenceFor(w,file,c);
    assert.equal(result.sentence,expected);
    assert.deepEqual(result,sentenceFor(w,{...file,cause:"killing"},c));
  }
  delete w.events.governance;
  if (rich) {
    // Test the enhanced sanction on a second copy. The pedestrian
    // survived, so even the conviction notice must not claim a death.
    const trial = load(save(w));
    assert.ok(apply(trial,{kind:"market",tx:15,ty:14}).ok);
    trial.tier[14*trial.w+15] = 1;
    const line = arrest(trial,trial.events.files[0],trial.byId.get(c.id),false,[]);
    assert.match(line,/^SOLD .*vehicular assault/);
    assert.doesNotMatch(line,/murder|killing/i);
    assert.ok(!trial.byId.get(victim.id).dead);
    // The priority file remains open for twice as long.
    w.tick = file.opened+KNOBS.CASE_MONTHS;
    filesTick(w,{policeStations:0},notices);
    assert.ok(!file.closed);
    w.tick = file.opened+KNOBS.CASE_MONTHS_RICH;
    filesTick(w,{policeStations:0},notices);
    assert.ok(file.closed);
    assert.match(notices.at(-1),/^COLD .*vehicular assault/);
  } else {
    const next = w.rng.next, rolls = [0,.99];
    w.rng.next = () => rolls.shift();
    try { filesTick(w,force,notices); } finally { w.rng.next = next; }
    assert.ok(file.closed);
    assert.equal(c.heldAt,10*w.w+10);
    assert.deepEqual([c.record,c.tickets,c.thefts,c.held],[1,0,0,w.tick+KNOBS.PACIFY_MONTHS]);
    assert.equal(w.events.arrests[0].cause,"vehicular assault");
  }
}

for (const order of [["car","pedestrian"],["pedestrian","car"]]) {
  const scene = street(), {w,passenger} = scene;
  for (const kind of order) assert.ok(pursuit(scene,kind,passenger.id));
  assert.equal(stateHash(load(save(w))),stateHash(w));
  assert.deepEqual(w.events.trafficStops,{tickets:1,chases:2,caught:2,escaped:0,carCrashes:1,pedestrianHits:1});
}

{
  const {w,r,c,notices} = street();
  r.target = r.stop.tile + 1;
  Object.assign(r.stop,{fled:true,phase:"crash"});
  for (const impact of [{kind:"pedestrian",id:0},{kind:"car",id:c.id},{kind:"pedestrian",id:w.nextId}]) {
    r.stop.impact=impact;
    assert.equal(recordPursuitCrash(w,r,notices),false);
  }
  assert.equal(notices.length+w.events.files.length,0);
  assert.equal(w.events.trafficStops,undefined);
  assert.equal(w.ledger.fines,undefined);
}

{
  const {w,c,r,notices} = street();
  for (const cause of ["anonymous","missing","underage","custody","departed","invalid scene"]) {
    r.stop.driverId = cause==="anonymous" ? 0 : cause==="missing" ? w.nextId : c.id;
    c.born = cause==="underage" ? -12 : -360;
    c.held = cause==="custody" ? w.tick+1 : 0;
    c.dead = cause==="departed";
    if (cause==="invalid scene") r.stop.tile=-1;
    for (const applyStop of [startChase,issueTicket,escapedDriver]) assert.equal(applyStop(w,r,notices),false,cause);
  }
  assert.equal(notices.length,0);
  assert.equal(w.events.log.length+w.events.files.length,0);
  assert.equal(w.events.trafficStops,undefined);
  assert.equal(w.ledger.fines,undefined);
}

{
  const {w,r,notices} = street();
  issueTicket(w,r,notices);
  const data = toPlain(w);
  const restored = fromPlain(data);
  restored.events.trafficStops.tickets++;
  assert.equal(data.events.trafficStops.tickets,1);
  for (const n of [-1,1.5,"3",null,2**53]) {
    const copy = structuredClone(data);
    copy.citizens[0].tickets=n;
    assert.throws(()=>fromPlain(copy),/Invalid traffic tickets/);
  }
  const stats = data.events.trafficStops;
  for (const invalid of [null,[],{}, {...stats,tickets:-1}, {...stats,chases:"2"},
      {...stats,caught:1}, {...stats,escaped:1}, {...stats,chases:2,caught:2},
      {...stats,carCrashes:-1}, {...stats,pedestrianHits:.5}, {...stats,pedestrianHits:null},
      {...stats,chases:1,caught:1,carCrashes:1,pedestrianHits:1},
      {...stats,chases:1,caught:1,tickets:0,carCrashes:1}]) {
    data.events.trafficStops=invalid;
    assert.throws(()=>fromPlain(data),/Invalid traffic stops/);
  }
}

console.log("Traffic tickets passed. Ledger, chases, collisions, evasion, sentencing, news, save validation and driver identity.");
