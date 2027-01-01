// node tools/check-parking-ui.mjs
import assert from "node:assert/strict";
import {installDom,stubApp,textOf} from "./dom-shim.mjs";
import {createWorld,TERRAIN,CIVIC,ZONE,civicTiles} from "../js/sim/world.js";
import {CLASS} from "../js/sim/wealth.js";
import {apply} from "../js/sim/ops.js";
import {parkingGate} from "../js/sim/parking.js";
import {createStreetLife} from "../js/street-life.js";
import {createUI} from "../js/ui.js";
import {createPalette} from "../js/palette.js";
import {createInput} from "../js/input.js";
import {art} from "../js/art/index.js";

const doc=installDom(["palette","status","overview","cityName","mode","goal","brief","goStart"]);
const q=s=>doc.querySelector(s),read=s=>textOf(q(s)),click=b=>b.dispatch("click");
const w=createWorld({w:64,h:64,seed:"Valet"});
w.terrain.fill(TERRAIN.GRASS);
w.road.fill(0);
w.rail.fill(0);
w.cash=100000;
const at=(x,y)=>x+y*w.w;
const spot=at(8,9),lot=at(10,11),home=at(8,11);
const counts=new Map();
let assigned=-1, samples=0;
const app=stubApp(w,{
  art,walkers:{setCursor(){},list:()=>[]},
  renderer:{
    pick:(x,y)=>[x,y],pickWalker:()=>null,
    parkingAt(i){ samples++; return counts.get(i); },
    parkingSpotFor:i=>i===home ? assigned : -1,
  },
  doOp(op){
    const result=apply(w,op);
    if (result.ok) app.ui.refresh();
    return result;
  },
});
const handlers={};
const canvas={
  addEventListener(name,cb){ handlers[name]=cb; },
  focus(){},setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0}),
};
window.addEventListener=canvas.addEventListener;
app.input=createInput(canvas,app);
app.ui=createUI(app);
app.palette=createPalette(app);
const point=(type,x,y)=>handlers["pointer"+type]({button:0,clientX:x,clientY:y,preventDefault(){}});
const key=(key,code)=>handlers.keydown({key,code,shiftKey:true,preventDefault(){}});
const inspect=tile=>{app.ui.updateHover({tile,pinned:true});return read("#card");};
const tab=id=>{click(q("#tabs").children.find(b=>b.dataset.tab===id));return read("#tabBody");};

assert.deepEqual(q("#tools-parks").children.slice(0,3).map(b=>b.dataset.tool),["parkingSpot","residentStrip","parking"]);
const single=app.palette.buttons.get("parkingSpot"),sharedLot=app.palette.buttons.get("parking");
const strip=app.palette.buttons.get("residentStrip");
assert.match(textOf(strip),/Resident strip §75 · 1×3 PgUp/);
assert.match(textOf(single),/<svg.*Resident spot §20 · 1×1 \|/);
assert.match(textOf(sharedLot),/<svg.*Resident lot §150 · 3×3 ~/);
assert.match(single.title,/Nearest occupied home within 20 road steps.*Affluence breaks ties/);
assert.match(sharedLot.title,/8 spaces.*§24.*20 road steps/);
w.flags.campaign={chapter:1};
app.palette.refresh();
for (const button of [single,strip,sharedLot]) assert.match(button.title,/Chapter 3/);
w.flags.campaign.chapter=2;
app.palette.refresh();
for (const button of [single,strip,sharedLot]) assert.equal(button.getAttribute("aria-disabled"),"false");
delete w.flags.campaign;
app.palette.refresh();
assert.ok(app.doOp({kind:"road",tiles:Array.from({length:14},(_,x)=>at(x+1,10))}).ok);
key("|","Backslash");
assert.equal(app.input.tool,"parkingSpot");
assert.match(read("#cost"),/§20/);
point("move",8,7);
assert.equal(app.input.hover().ghost.ok,false);
assert.match(read("#cost"),/paved road/);
point("move",8,9);
const first=app.input.hover().ghost;
assert.deepEqual([first.w,first.h,first.ok,first.facing],[1,1,true,parkingGate(w,spot,1).facing]);
assert.match(read("#cost"),/1×1 · §20.*1 car.*20 road steps.*Entrance \(8, 10\)/);
const before=w.cash;
point("down",8,9);
assert.equal(w.civic[spot],CIVIC.PARKING_SPOT);
assert.equal(before-w.cash,20);
key("~","Backquote");
assert.equal(app.input.tool,"parking");
point("move",15,11);
assert.equal(app.input.hover().ghost.ok,false); // diagonal only
assert.match(read("#cost"),/paved road/);
point("move",14,11);
assert.equal(app.input.hover().ghost.ok,true);
assert.match(read("#cost"),/Entrance \(14, 10\)/);
point("move",10,11);
const second=app.input.hover().ghost;
assert.deepEqual([second.w,second.h,second.ok,second.facing],[3,3,true,parkingGate(w,lot,3).facing]);
assert.notEqual(first.facing,second.facing);
assert.match(read("#cost"),/3×3 · §150 · 8 shared spaces · Entrance \(11, 10\)/);
point("down",10,11);
assert.equal(w.civic[lot],CIVIC.PARKING);
assert.equal(before-w.cash,170);
app.input.setTool("library");
point("move",11,14);
assert.equal(app.input.hover().ghost.ok,true);
assert.match(read("#cost"),/Parking/);
assert.doesNotMatch(read("#cost"),/Road needed/,"the library across the parking lot is four tiles from the street");
point("move",13,12);
assert.equal(app.input.hover().ghost.ok,true);
assert.match(read("#cost"),/Parking/);
assert.doesNotMatch(read("#cost"),/Road needed/);
app.input.setTool("delivery");
point("move",13,12);
assert.equal(app.input.hover().ghost.ok,true);
assert.match(read("#cost"),/Parking.*Trucks need a road along one edge/);
app.input.setTool("library");
assert.ok(app.doOp({kind:"concrete",x0:25,x1:25,y0:10,y1:10}).ok);
point("move",25,11);
assert.equal(app.input.hover().ghost.ok,false);
assert.ok(app.doOp({kind:"footpath",tiles:[at(25,10)]}).ok);
point("move",25,11);
assert.equal(app.input.hover().ghost.ok,true);
assert.match(read("#cost"),/Paved plaza.*Road needed for service/);
app.input.setTool("inspect");
assert.match(tab("budget"),/shared parking lots §24/);
assert.match(tab("rules"),/Resident spot \(\|\).*lot \(~\).*Parks & parking.*nearest occupied homes within 20 connected road steps.*Affluence breaks ties.*1×3 resident strip.*5 cars.*kerb/);
tab("overview");
inspect(at(2,5));
assert.equal(samples,0);
const live={parked:3,arriving:1,reserved:4,highDensity:3,away:2,visitors:1,home:-1};
counts.set(lot,live);
for (const tile of civicTiles(w,lot)) {
  assert.match(inspect(tile),/Shared parking lot.*3 of 8 parked · 2 free.*4 reserved · 2 away.*High-density homes · 3 of 4 reservations.*1 parked · 1 approaching.*Entrance \(11, 10\)/);
  assert.doesNotMatch(read("#card"),/Water out|Power out|road access/);
}
const pin=lot+2+2*w.w;
const old=q(".parking-bays");
inspect(pin);
assert.equal(q(".parking-bays"),old); // stable between changes, even while pinned
live.highDensity=4;
assert.match(inspect(pin),/High-density homes · 4 of 4 reservations/);
live.arriving=3;
assert.match(inspect(pin),/3 of 8 parked · All reserved.*3 approaching/);
assert.notEqual(q(".parking-bays"),old);
Object.assign(live,{parked:8,arriving:0,away:0,visitors:4});
assert.match(inspect(pin),/8 of 8 parked · Full/);
w.flooded[lot+1]=1;
assert.match(inspect(pin),/Closed.*Floodwater/);
w.flooded[lot+1]=0;
inspect(pin);
w.road[at(11,10)]=0;
const twoGates=inspect(pin);
assert.match(twoGates,/2 street entrances/);
for (const x of [10,12]) assert.ok(twoGates.includes(`Entrance (${x}, 10)`));
w.road[at(10,10)]=w.road[at(12,10)]=0;
assert.match(inspect(pin),/Closed.*paved road along any edge/);
w.road[at(10,10)]=w.road[at(12,10)]=w.road[at(11,10)]=1;
const resident={parked:1,waiting:1,arriving:0,home:-1,reserved:0,away:0,visitors:0};
counts.set(spot,resident);
assert.match(inspect(spot),/Parking spot.*1 of 1 parked · Awaiting a home.*No upkeep/);
w.zone[home]=ZONE.R;
w.tier[home]=w.maxTier[home]=w.occupants[home]=1;
w.klass[home]=CLASS.AFFLUENT;
assert.match(inspect(home),/No reserved parking.*20 road steps/);
assigned=spot;
Object.assign(resident,{home,reserved:1,parked:0,waiting:0,away:1});
assert.match(inspect(spot),/Resident away.*Assigned home \(8, 11\)/);
resident.away=0;
resident.parked=1;
assert.match(inspect(spot),/1 of 1 parked.*Reserved/);
click(q(".parking-jump"));
assert.equal(app.input.state.pinned,home);
assert.match(read("#card"),/Reserved parking spot \(8, 9\)/);
click(q(".parking-jump"));
assert.equal(app.input.state.pinned,spot);
assigned=lot;
assert.match(inspect(home),/Reserved at shared lot \(10, 11\)/);

// Exercise the same card against the game's live street simulation too.
const street=createStreetLife(w);
app.renderer.parkingAt=street.parkingAt;
app.renderer.parkingSpotFor=street.parkingSpotFor;
assert.match(inspect(home),/Reserved parking spot \(8, 9\)/);
assert.match(inspect(spot),/Assigned home \(8, 11\)/);
w.flooded[spot]=1;
street.refresh();
assert.match(inspect(home),/Reserved at shared lot \(10, 11\)/);
assert.match(inspect(lot),/1 reserved.*Nearest occupied homes.*Affluence breaks ties/);
// The single spot is closer. A resident lot serves both densities and
// every income when the spot closes. Both ends of the assignment are linked.
w.klass[home]=CLASS.MODEST;
w.flooded[spot]=0;
street.refresh();
assert.match(inspect(home),/Reserved parking spot \(8, 9\)/);
assert.match(inspect(spot),/Assigned home \(8, 11\).*Nearest occupied homes of any income/);
w.flooded[spot]=1;
street.refresh();
assert.match(inspect(home),/Reserved at shared lot/);
w.maxTier[home]=3;
street.refresh();
assert.match(inspect(home),/Reserved at shared lot/);
assert.match(inspect(lot),/7 awaiting homes.*Home \(8, 11\).*any income/);
click(q(".parking-jump"));
assert.equal(app.input.state.pinned,home);
key("PageUp","PageUp");
assert.equal(app.input.tool,"residentStrip");
point("move",6,9);
assert.ok(!app.input.hover().ghost.ok); // the flooded spot is still a site
point("move",4,9);
const row=app.input.hover().ghost;
assert.ok(row.ok && row.w===3 && row.h===1 && row.strip.gates.length===3);
assert.equal(row.sprite.name,"civic-residentStrip-3x1");
assert.match(read("#cost"),/§75.*5 resident cars/);
point("down",4,9);
assert.equal(w.civic[at(4,9)],CIVIC.RESIDENT_STRIP);
w.zone[home]=ZONE.R;
w.tier[home]=w.occupants[home]=1;
street.refresh();
assert.match(inspect(at(6,9)),/Resident parking strip.*5 of 5 parked.*4 awaiting homes.*Home \(8, 11\)/);
assert.doesNotMatch(read("#card"),/meter policy|Visitors/);
assert.match(inspect(home),/Reserved at resident strip \(4, 9\)/);
assert.match(tab("budget"),/resident parking strips §12/);
tab("overview");
app.input.setTool("publicParking");
point("move",10,14);
const rear=app.input.hover().ghost;
assert.ok(rear.ok && rear.entry.court.parent.anchor===lot);
assert.match(read("#cost"),/10 visitor bays.*Shared entrance \(11, 10\)/);
point("down",10,14);
app.input.setTool("inspect");
street.refresh();
assert.match(inspect(at(11,15)),/Public parking lot.*Shared entrance \(11, 10\).*2 lots share this entrance · 20 bays total.*Show entrance/);
click(q(".parking-jump"));
assert.equal(app.input.state.pinned,at(11,10));
w.road[at(11,10)]=0;
street.refresh();
assert.match(inspect(at(11,15)),/2 street entrances.*2 connected lots · 20 bays total/);
w.road[at(10,10)]=w.road[at(12,10)]=0;
street.refresh();
assert.match(inspect(at(11,15)),/Closed.*reconnect to an open 3×3 lot/);
w.road[at(10,10)]=w.road[at(12,10)]=w.road[at(11,10)]=1;
street.refresh();
assert.match(inspect(at(11,15)),/Shared entrance.*20 bays total/);
console.log("Parking UI passed. Tools, costs, chapter, facing, pinned occupancy, reservations, home links, closures, budget and Rules.");
