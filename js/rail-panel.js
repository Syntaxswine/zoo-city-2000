// The roster and the track use the same train sprites, paint and prices.
import { freightDrive, quoteOrder, yardInfo } from "./sim/rail-fleet.js";
import { canSpend } from "./sim/budget.js";
import { KNOBS } from "./sim/rules.js";
import { CIVIC } from "./sim/world.js";
import { siteRoadDist } from "./sim/fields.js";
import { trainSprite, trainTint } from "./art/trains.js";
import { rasterize } from "./art/format.js";

const names=["Maroon","Evergreen","Midnight","Amber","Olive","Russet"];
const images=new Map();
function carriage(engine,index) {
  const key=(index%names.length)*2+Number(engine);
  if (!images.has(key)) {
    const sprite=trainSprite(engine?"engine":"coach",28,2);
    const {w,h,data}=rasterize(sprite.rows,trainTint(false,index));
    const part=document.createElement("canvas");
    part.width=w; part.height=h;
    const ctx=part.getContext("2d"), img=ctx.createImageData(w,h);
    img.data.set(data);
    ctx.putImageData(img,0,0);
    images.set(key,part);
  }
  return images.get(key);
}

function silhouette(index,cars) {
  const canvas=document.createElement("canvas");
  canvas.width=84+74*cars;
  canvas.height=43;
  canvas.setAttribute("aria-hidden","true");
  const ctx=canvas.getContext("2d");
  for(let i=0;i<=cars;i++) ctx.drawImage(carriage(i===cars,index),74*i-2,-20);
  return canvas;
}

// A yard can dispatch trains while the truck lane is closed and vice versa.
// Keep each direction visible even when only one of the two roads is usable.
function truckGates(w,drive,delivery,el) {
  const {entry,exit,entryOpen,exitOpen,open}=drive;
  const box=el("div","service-state"+(open ? "" : " warn"));
  const gate=(label,i,connected)=>{
    if (i<0) return el("div","",label+" · Outside map");
    const at=`(${i%w.w}, ${Math.floor(i/w.w)})`;
    const status=connected ? "Connected" : w.flooded[i] || w.burning[i] || w.rubble[i] ? "Blocked" : "Needs plain road";
    return el("div","",`${label} · ${status} ${at}`);
  };
  box.append(el("b","",open ? "Truck lane open" : "Truck lane closed"),
    gate("Entry",entry,entryOpen),gate("Exit",exit,exitOpen));
  if (open && delivery?.drive) {
    const i=delivery.origin;
    box.append(el("div","",`Truck from (${i%w.w}, ${Math.floor(i/w.w)}) · ${delivery.route.length} steps round trip`));
  } else if (open) box.append(el("div","","Link both roads to the same high-density shop (tier 2+)."));
  else if (entryOpen && exitOpen) box.append(el("div","","Reopen the yard after damage clears."));
  return box;
}

export function yardPanel(app,i,pinned,el,money,plural,refresh,drive,delivery) {
  const w=app.world;
  const info=app.renderer?.rail?.yard?.(i) || yardInfo(w,i);
  const {site,net,reason,fleet,running}=info;
  const passenger=w.civic[site]===CIVIC.PASSENGER_STATION;
  const panel=el("div","rail-panel");
  const total=running.reduce((a,n)=>a+n,0);
  const banner=el("div","service-state"+(reason?" warn":""));
  banner.append(el("b","",reason ? "No departures" : `Line ${net.line} · ${plural(net.stations.length,"station")}`),
    el("div","",reason || `${plural(running.length,"train")} in service · ${plural(total,"passenger car")}`));
  if (!reason) banner.append(el("div","",info.connections===2 ? "Through track · Both ends connected" : "One end connected · Extend track from the other end for through service."));
  if (passenger) {
    const distance=siteRoadDist(w,info.track);
    const needsRoad=distance>KNOBS.ROAD_REACH;
    const needsStop=!reason && !needsRoad && (net.served != null ? net.served<2
      : !net.stations.some(j=>j!==info.track && siteRoadDist(w,j)<=KNOBS.ROAD_REACH));
    const status=needsRoad ? `Boarding unavailable. Give riders a clear walk to a road within ${KNOBS.ROAD_REACH} tiles of any edge.`
      : needsStop ? "Platform connected. A second stop needs road access for passenger trips."
      : `${reason ? "Central platform" : "Board and alight here"} · Road ${plural(distance,"tile")} away`;
    banner.append(el("div",needsRoad || needsStop ? "warn" : "",status));
  }
  panel.append(banner);
  if (w.civic[site]===CIVIC.FREIGHT_YARD) panel.append(truckGates(w,drive ?? freightDrive(w,site),delivery,el));
  if (!pinned) {
    panel.append(el("div","dim",`Select this ${passenger ? "station" : "yard"} to buy trains and add cars.`));
    return panel;
  }
  const notes=new Set();
  function order(train) {
    const buying=train===-1;
    const plan=quoteOrder(info,train);
    const can=canSpend(w,plan.cost);
    const warning=plan.reason || (can.ok ? "" : w.flags.receivership ?
      "Purchases are suspended during receivership." : "Insufficient funds.");
    const button=el("button",buying?"rail-buy":"rail-add");
    button.type="button";
    button.dataset.order=String(train);
    button.disabled=!!warning;
    const label=buying?"Buy train":"Add car";
    button.append(el("span","",label),el("b","",money(plan.cost)));
    button.setAttribute("aria-label",`${label}${buying?"":" to train "+(train+1)} for ${money(plan.cost)}`);
    button.title=warning || (buying ? "Steam locomotive with one passenger car" : "Couple one passenger car to train "+(train+1));
    if (warning && !reason) notes.add(warning);
    button.addEventListener("click",()=>{
      if (button.disabled || app.world!==w) return;
      const result=app.doOp({kind:"railOrder",yard:site,train});
      if (result.ok) refresh();
    });
    return button;
  }
  const purchase=el("div","rail-purchase");
  purchase.append(order(-1),el("span","dim","Locomotive + 1 car"));
  panel.append(purchase);
  if (!reason || w.railYards[site]) fleet.forEach(({cars},index)=>{
    const row=el("div","rail-train"), details=el("div","rail-details");
    const n=running[index]||0;
    const title=el("b","",`No. ${index+1} · ${names[index%names.length]}`);
    details.append(title,el("span","",plural(cars,"car")),silhouette(index,Math.min(cars,KNOBS.MAX_COACHES)));
    if (n!==cars) details.append(el("small","",n ? plural(cars-n,"car")+" in storage" : "In storage"));
    row.append(details,order(index));
    panel.append(row);
  });
  for (const note of notes) panel.append(el("div","dim rail-note",note));
  if (!reason && net.yards.length>1) panel.append(el("div","dim","The yards on this line share a fleet."));
  return panel;
}
