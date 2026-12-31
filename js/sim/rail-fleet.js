// Rolling stock belongs to a yard. A line can split, flood or reconnect
// without losing a purchase. Only the roster is saved, never the animation.
import { CIVIC, ROAD, isRailYard, CIVIC_SIDE, YARD_LENGTH, civicAnchorOf, civicTiles } from "./world.js";
import { railNeighbour, groundApproach, rampDirection } from "./elevated.js";
import { KNOBS } from "./rules.js";

export const GAP = .81, PAD = .17;
export const R = .34, LEAD = .5-R, ARC = R*Math.PI/2;
export const HEADWAY = 1.65; // centres of the last car and following locomotive

// The nine tiles between the two gates are actual railway. A new yard
// follows an existing track or aligns with the rails just outside either
// gate. After construction the anchor stores its width, even if tracks
// change later. Only those two outer tiles can join this straight line.
export function yardLayout(w,site,width) {
  const x=site%w.w, y=Math.floor(site/w.w), short=CIVIC_SIDE.railYard;
  function layout(across) {
    const width=across ? YARD_LENGTH : short, height=across ? short : YARD_LENGTH;
    const at=k=>{
      const tx=x+(across?k:short>>1), ty=y+(across?short>>1:k);
      return tx<0 || ty<0 || tx>=w.w || ty>=w.h ? -1 : ty*w.w+tx;
    };
    const rails=Array.from({length:YARD_LENGTH},(_,i)=>at(i));
    const ends=[at(-1),at(YARD_LENGTH)];
    const links=ends.filter((i,k)=>{
      if (i<0 || !w.elevated?.[i] || w.rail[i]) return !!w.rail[i];
      const gate=rails[k?YARD_LENGTH-1:0];
      if (gate<0) return false;
      if (!w.rail[gate]) return rampDirection(w,i)===(across ? k?8:2 : k?1:4);
      return groundApproach(w,gate) & (across ? k?2:8 : k?4:1);
    });
    const score=rails.filter(i=>w.rail[i]).length+2*links.length;
    return {width,height,rails,ends,links,score,facing:across ? 1 : 0};
  }
  if (width) return layout(width===YARD_LENGTH);
  const vertical=layout(false), horizontal=layout(true);
  return horizontal.score>vertical.score ? horizontal : vertical;
}

// The hauling lane is private. Only its two mouths join public roads.
// Rotate the driveway with the building, independently of the camera.
// A supplied width means this is a preview on a still-empty site.
export function freightDrive(w,site,width) {
  const preview=width!=null;
  if (!preview && w.civic[site]!==CIVIC.FREIGHT_YARD) return null;
  const across=(width ?? w.civicSize[site])===YARD_LENGTH;
  function at(u,v) {
    const x=site%w.w+(across ? YARD_LENGTH-1-v : u);
    const y=Math.floor(site/w.w)+(across ? u : v);
    return x<0 || x>=w.w || y<0 || y>=w.h ? -1 : x+y*w.w;
  }
  const entry=at(-1,2), exit=at(-1,6);
  const lane=[at(0,2),at(1,2),at(1,3),at(1,4),at(1,5),at(1,6),at(0,6)];
  const closed=i=>w.flooded[i] || w.burning[i] || w.rubble[i];
  const clear=i=>i>=0 && w.road[i]===ROAD.ROAD && !w.rail[i] && !w.wall[i] && !closed(i);
  const entryOpen=clear(entry), exitOpen=clear(exit);
  const open=entryOpen && exitOpen && (preview || !civicTiles(w,site).some(closed));
  return {entry,exit,lane,entryOpen,exitOpen,open};
}

// A simple ring runs continuously. On other layouts keep only those
// branches of a shortest-path tree which lead to platforms. A depth-first
// circuit then covers each branch in both directions, reversing only at
// terminals. Its length is bounded by twice the number of track tiles.
function routes(stations, nodes, edges) {
  const root = stations[0];
  // A single cycle has as many edges as vertices. Strip any dead ends
  // (including a one-ended yard) before checking for stations off the ring.
  if (nodes.reduce((sum,i)=>sum+edges[i].length,0)===2*nodes.length) {
    const degree=new Map(nodes.map(i=>[i,edges[i].length]));
    const tails=nodes.filter(i=>degree.get(i)===1);
    for (const i of tails) {
      degree.delete(i);
      for (const j of edges[i]) if (degree.has(j)) {
        degree.set(j,degree.get(j)-1);
        if (degree.get(j)===1) tails.push(j);
      }
    }
    if (stations.every(i=>degree.has(i))) {
      const ring=[root];
      let last=-1, i=root;
      while (true) {
        const next=edges[i].find(j=>j!==last && degree.has(j));
        if (next===root) break;
        ring.push(next);
        last=i;
        i=next;
      }
      return { paths:[ring], loop:true };
    }
  }
  const parent = new Map([[root, -1]]), q = [root];
  for (const i of q) for (const j of edges[i]) if (!parent.has(j)) {
    parent.set(j,i);
    q.push(j);
  }
  const tree = new Map([[root, []]]);
  for (let i of stations) {
    if (tree.has(i)) continue;
    tree.set(i, []);
    while (i !== root) {
      const p = parent.get(i), joined = tree.has(p);
      if (!joined) tree.set(p, []);
      tree.get(p).push(i);
      tree.get(i).push(p);
      if (joined) break;
      i = p;
    }
  }
  const start = stations.find(i => tree.get(i).length === 1);
  const paths = [], stack = [start], seen = new Set([start]);
  let path = [start];
  while (stack.length) {
    const i = stack.at(-1), next = tree.get(i).find(j => !seen.has(j));
    if (next != null) { seen.add(next); stack.push(next); }
    else stack.pop();
    if (!stack.length) break;
    const j = stack.at(-1);
    path.push(j);
    if (tree.get(j).length === 1) { paths.push(path); path = [j]; }
  }
  return { paths, loop:false };
}

// Measure actual curves, not the length of an imaginary straight line.
// At a branch the tail has to clear the points before reversing.
function clearance(paths,loop,n) {
  let limit = Infinity;
  for (let k=0;k<paths.length;k++) {
    const path=paths[k], next=paths[(k+1)%paths.length];
    let length=path.length;
    for (let i=loop?0:1;i<path.length-(loop?0:1);i++) {
      const a = path[i]%n-path[(i+path.length-1)%path.length]%n, b=path[(i+1)%path.length]%n-path[i]%n;
      if (a!==b) length -= 1-2*LEAD-ARC;
    }
    if (loop) return length;
    limit = Math.min(limit,length-1.18);
    let j=1;
    while (j<path.length && j<next.length && path.at(-1-j)===next[j]) j++;
    if (j<path.length && j<next.length) limit = Math.min(limit,(j-1)*(2*LEAD+ARC)+PAD);
  }
  return Math.max(GAP,limit);
}

// Build once on a track edit. The renderer and the spending gate use
// this same connected-component order, timetable and physical clearance.
export function railNetwork(w) {
  const {rail, burning, flooded} = w, n = rail.length;
  const size=w.elevated?.some(Boolean) ? n*2 : n;
  const shaped=size!==n || w.groundStation?.includes(1) || w.groundStation?.includes(2);
  const edges = new Array(size), links = new Array(size), lines = [], yards = new Map(), yardRails = new Map();
  const open = i => i>=0 && (i>=n ? w.elevated[i-n] : rail[i] && !burning[i] && !flooded[i]);
  for (let i=0;i<size;i++) if (open(i)) {
    const t=i%n, e=edges[i]=[];
    const connect=j=>{
      const next=shaped ? railNeighbour(w,i,j) : j;
      if (open(next)) e.push(next);
    };
    if (t>=w.w) connect(t-w.w);
    if (t%w.w!==w.w-1) connect(t+1);
    if (t+w.w<n) connect(t+w.w);
    if (t%w.w) connect(t-1);
  }
  let number=0;
  for (let start=0;start<size;start++) if (edges[start] && !links[start]) {
    const nodes=[start], stations=[];
    const net={ nodes, stations, line:null, yards:[] };
    lines.push(net);
    links[start]=net;
    for (const i of nodes) {
      if ((i>=n ? w.elevated[i-n] : rail[i])===2) stations.push(i);
      for (const j of edges[i]) if (!links[j]) { links[j]=net; nodes.push(j); }
    }
    if (stations.length<2) continue;
    Object.assign(net,routes(stations,nodes,edges));
    net.line=++number;
    net.limit=clearance(net.paths,net.loop,n);
  }
  for (let i=0;i<n;i++) if (isRailYard(w.civic[i])) {
    const layout=yardLayout(w,i,w.civicSize[i]);
    const track=layout.rails[YARD_LENGTH>>1], net=links[track];
    for (const t of layout.rails) yardRails.set(t,i);
    const closed=civicTiles(w,i).some(t=>burning[t] || flooded[t] || w.rubble[t]);
    if (net && !closed) net.yards.push(i);
    yards.set(i,{...layout,net,track,closed});
  }
  for (const net of lines) if (net.line) {
    net.fleet=fleetOf(w,net.yards);
    net.running=formation(net,net.fleet);
    net.shifts=alternateTrips(net,net.fleet,net.running);
  }
  return {links,lines,yards,yardRails,edges,tiles:n};
}

// Each connected service retains its original free locomotive and car.
// The first entry at a yard counts additions to that car. Entries after it
// are the passenger car counts of engines bought at that yard.
function fleetOf(w,yards) {
  const first={cars:1,owner:null,index:0}, fleet=[first];
  for (const owner of yards) {
    const orders=w.railYards?.[owner];
    if (!orders) continue;
    first.cars+=orders[0];
    for (let i=1;i<orders.length;i++) fleet.push({cars:orders[i],owner,index:i});
  }
  return fleet;
}

export function formation(net,fleet,simultaneous=false) {
  // The limit describes a single passing block. When the entire fleet
  // cannot reverse together, let each engine take its own round trip.
  // Keep physically overlong cars in storage after a track edit.
  if (!simultaneous) {
    const capacity=Math.max(1,Math.floor((net.limit-(net.loop?HEADWAY:0)+1e-7)/GAP));
    return fleet.slice(0,KNOBS.MAX_TRAINS).map(t=>Math.min(t.cars,KNOBS.MAX_COACHES,capacity));
  }
  // If track is shortened keep surplus stock in the yard. Reopening the
  // line restores the complete train automatically, without a new charge.
  const running=[];
  let length=net.loop ? HEADWAY : 0;
  for (const train of fleet) {
    if (running.length>=KNOBS.MAX_TRAINS) break;
    const gap=running.length ? HEADWAY : 0;
    const room=Math.floor((net.limit-length-gap+1e-7)/GAP);
    if (room<1) break;
    const cars=Math.min(room,train.cars,KNOBS.MAX_COACHES);
    running.push(cars);
    length+=gap+GAP*cars;
    if (cars===room) break;
  }
  return running;
}

function alternateTrips(net,fleet,running) {
  if (running.length<2) return false;
  const together=formation(net,fleet,true);
  return running.some((cars,k)=>together[k]!==cars);
}

export function yardInfo(w,i,graph) {
  if (!Number.isInteger(i) || i<0 || i>=w.civic.length) return null;
  const site=civicAnchorOf(w,i);
  if (!isRailYard(w.civic[site])) return null;
  const yard=(graph || railNetwork(w)).yards.get(site);
  if (!yard) return null;
  const { net, track, closed }=yard;
  const reason=closed ? "Reopen the yard after the fire or flood."
    : !yard.links.length ? "Lay track at the middle of either short end of this yard."
    : !net ? "Reopen the track beside the yard."
    : !net.line ? "Connect two stations on this track to start service." : "";
  return {site,track,reason,net,connections:yard.links.length, fleet:reason ? fleetOf(w,[site]) : net.fleet,
    running:reason ? [] : net.running};
}

export function quoteOrder(info,train) {
  const buying=train===-1;
  const cost=buying ? KNOBS.COST.train : KNOBS.COST.railCar;
  const no=reason=>({cost,reason});
  if (!info) return no("Select a rail yard.");
  if (info.reason) return no(info.reason);
  const {fleet,net}=info;
  if (!Number.isInteger(train) || train< -1 || train>=fleet.length) return no("Select an existing train.");
  if (fleet.length>KNOBS.MAX_TRAINS || fleet[0].cars>KNOBS.MAX_COACHES)
    return no("Separate the joined lines to bring all stored trains and cars back into service.");
  if (buying && fleet.length>=KNOBS.MAX_TRAINS) return no(`This line has all ${KNOBS.MAX_TRAINS} trains.`);
  if (!buying && fleet[train].cars>=KNOBS.MAX_COACHES) return no(`Each train can pull up to ${KNOBS.MAX_COACHES} cars.`);
  const next=fleet.map(t=>({...t}));
  if (buying) next.push({cars:1});
  else next[train].cars++;
  // Check the changed train. Other trains may already have cars in
  // storage after shortening the line, which need no space on this trip.
  const fit=formation(net,next), changed=buying ? next.length-1 : train;
  if (fit[changed]!==next[changed].cars) return no(net.loop ?
    "Lengthen the loop to fit more rolling stock." : "Leave more track between a terminal and the next junction or end station.");
  return {cost,reason:"",shifts:alternateTrips(net,next,fit)};
}

export function orderStock(w,info,train) {
  const owner=info.fleet[train]?.owner ?? info.site;
  const cars=w.railYards[owner] ??= [0];
  if (train===-1) cars.push(1);
  else cars[info.fleet[train].index]++;
}
