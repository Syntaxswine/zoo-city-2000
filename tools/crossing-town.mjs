import assert from "node:assert/strict";
import { createWorld, ZONE } from "../js/sim/world.js";
import { apply } from "../js/sim/ops.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { rebuildDerived } from "../js/sim/save.js";
import { crossingPlan } from "../js/sim/crossings.js";

// Two intersections and a working railway across the middle of a busy street.
export function avenue() {
  const w=createWorld({seed:"Fox Street",w:64,h:64});
  w.terrain.fill(0);w.road.fill(0);w.rail.fill(0);
  const at=(x,y=30)=>x+y*w.w;
  w.start={tx:5,ty:30}; w.outside=at(25,0); w.cash=40000;
  for (let x=0;x<=42;x++) w.road[at(x)]=1;
  for (let y=23;y<=37;y++) for (const x of [20,34]) w.road[at(x,y)]=1;
  for (let y=0;y<=44;y++) w.rail[at(25,y)]=1;
  w.rail[at(25,19)]=w.rail[at(25,41)]=2;
  w.roadsDirty=true;
  assert.ok(apply(w,{kind:"market",tx:21,ty:31,density:1}).ok);
  const hall=at(21,31);
  w.tier[hall]=1;
  const lot=(x,y,z)=>{
    const i=at(x,y);
    w.zone[i]=z; w.tier[i]=2; w.maxTier[i]=3; w.since[i]=1;
    return i;
  };
  const factory=lot(9,29,ZONE.I);
  for (let j=0;j<12;j++) {
    const home=lot(10+j%8,j<8 ? 29 : 31,ZONE.R);
    const shop=lot(27+j%6,j<6 ? 29 : 31,ZONE.C);
    const hh=createHousehold(w,["rabbit","cat","mouse","beaver"][j%4],4);
    placeHousehold(w,hh,home);
    for (const id of hh.members) {
      const c=w.byId.get(id);
      c.born=-240;c.deathAge=10000;c.job=shop;
    }
  }
  w.citizens.at(-1).job=factory;
  rebuildDerived(w);
  return {w,at,hall};
}

// In the pre-trait build (4247e3b), resident 13 waited at the first
// light. That left them at the railway when the train arrived. Restore
// their recorded walking clock from those two Fox Street snapshots so
// the cart and ambulance tests keep exercising those exact encounters.
// All of the encounter, injury, rescue and market rolls still run live.
export function legacyRailSample(month) {
  const town=sample(month);
  if (month===15) {
    // Keep this train/ambulance race isolated. Otherwise a lorry strikes
    // citizen 15 a second earlier and dispatches the only ambulance.
    town.w.motorPositions={"1888-21-1929-46":0};
    return town;
  }
  const held=new Map([[71,11.757126723066904],[127,22.757126723066904]]);
  assert.ok(held.has(month));
  town.w.safety.waits[13]=held.get(month);
  return town;
}

// Hold the same rosters and routes for a clock trace. Carry forward only
// signal delays so each test can resolve its own single encounter.
export function sample(month) {
  const town=avenue();
  const {w}=town;
  while (w.tick<month) {
    w.safety.waits=crossingPlan(w).waits;
    w.tick++;
  }
  return town;
}
