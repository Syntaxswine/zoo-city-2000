import assert from "node:assert/strict";
import { createWorld, TERRAIN, ZONE } from "../js/sim/world.js";
import { apply, roadL } from "../js/sim/ops.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { filesTick } from "../js/sim/justice.js";
import { post } from "../js/sim/budget.js";
import { save, load, toPlain, fromPlain, stateHash } from "../js/sim/save.js";
import { newsRows } from "../js/news.js";
import { TRAFFIC_FINE, PURSUIT_FINE, startChase, issueTicket, escapedDriver } from "../js/sim/traffic-tickets.js";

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
      {...stats,caught:1}, {...stats,escaped:1}, {...stats,chases:2,caught:2}]) {
    data.events.trafficStops=invalid;
    assert.throws(()=>fromPlain(data),/Invalid traffic stops/);
  }
}

console.log("Traffic tickets passed. Ledger, chases, evasion, case work, news, save validation and driver identity.");
