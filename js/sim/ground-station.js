// A local platform is a single stop on three tracks. Only its middle
// tile is a rail graph stop. The other two remain ordinary through rails.
import { TERRAIN } from "./world.js";
import { elevatedAnchor } from "./elevated.js";

function shape(w,center,code) {
  const ns=code===2, step=ns?w.w:1, anchor=center-step;
  return {center,anchor,axis:ns?"ns":"ew",width:ns?1:3,height:ns?3:1,
    tiles:[anchor,center,center+step]};
}

function fits(w,center,code) {
  return center>=0 && center<w.rail.length && (code===2
    ? center>=w.w && center+w.w<w.rail.length
    : center%w.w>0 && center%w.w<w.w-1);
}

// No map scan for a hover, door or vehicle. Old one-tile halts have
// rail=2 but no direction record. A passenger hall owns its own stop.
export function groundStationCenter(w,i) {
  if (!w.rail?.[i] || w.civic?.[i]) return -1;
  if (w.rail[i]===2) return i;
  const layer=w.groundStation;
  if (!layer) return -1;
  if (i%w.w && layer[i-1]===1) return i-1;
  if (i%w.w<w.w-1 && layer[i+1]===1) return i+1;
  if (layer[i-w.w]===2) return i-w.w;
  if (layer[i+w.w]===2) return i+w.w;
  return -1;
}

export function groundStationAt(w,i) {
  const center=groundStationCenter(w,i), code=w.groundStation?.[center];
  return code ? shape(w,center,code) : null;
}

function blocked(w,i) {
  return w.terrain[i]===TERRAIN.WATER || w.wall[i] || w.civic[i] ||
    w.road[i] || w.zone[i] || w.cam[i] || w.footpath[i] ||
    w.elevated[i] || elevatedAnchor(w,i)>=0;
}

const straight="Choose three straight ground rail tiles. You can click the middle or either end.";
export function groundStationPlan(w,i) {
  const rail=w.rail, valid=Number.isInteger(i) && i>=0 && i<rail.length;
  const vertical=valid && (rail[i-w.w] || rail[i+w.w]);
  const horizontal=valid && ((i%w.w && rail[i-1]) || (i%w.w<w.w-1 && rail[i+1]));
  const first=horizontal && !vertical ? 1 : 2;
  const fallback=shape(w,valid?i:0,first);
  let problem;
  if (valid && rail[i]) for (const shift of [0,1,-1]) for (const code of [first,3-first]) {
    const center=i+shift*(code===1?1:w.w);
    if (!fits(w,center,code)) continue;
    const p=shape(w,center,code);
    if (!p.tiles.every(t=>rail[t])) continue;
    let reason;
    if (p.tiles.some(t=>groundStationCenter(w,t)>=0)) reason="Keep all three tiles clear of other stations.";
    else if (p.tiles.some(t=>w.road[t])) reason="A station cannot stand on a level crossing.";
    else if (p.tiles.some(t=>rail[t]!==1 || blocked(w,t) || w.burning[t] || w.flooded[t] || w.rubble[t]))
      reason="Choose clear ground track away from bridges, tunnels and other structures.";
    else if (p.tiles.some(t=>code===1 ? rail[t-w.w] || rail[t+w.w]
      : (t%w.w && rail[t-1]) || (t%w.w<w.w-1 && rail[t+1])))
      reason="Keep bends and switches beyond the three platform tiles.";
    else return p;
    problem ??= {...p,reason};
  }
  return problem || {...fallback,reason:valid && w.road[i] && rail[i]
    ? "A station cannot stand on a level crossing." : straight};
}

// A line built alongside a finished platform cannot make a switch
// through it. Check both endpoints so the rail graph stays symmetric.
export function joinsPlatform(w,i,j) {
  if (!w.groundStation) return true;
  const crossed=Math.abs(j-i)===1 ? 2 : 1;
  return w.groundStation[groundStationCenter(w,i)]!==crossed &&
    w.groundStation[groundStationCenter(w,j)]!==crossed;
}

export function validateGroundStations(w,list) {
  if (list===undefined) return;
  const invalid=()=>{throw Error("Invalid ground station");};
  if (!Array.isArray(list) || list.length!==w.rail.length) invalid();
  const occupied=new Set();
  for (let i=0;i<list.length;i++) {
    const code=list[i];
    if (code===0) continue;
    if ((code!==1 && code!==2) || !fits(w,i,code)) invalid();
    for (const t of shape(w,i,code).tiles) {
      if (w.rail[t] !== (t===i ? 2 : 1) || blocked(w,t) || occupied.has(t)) invalid();
      occupied.add(t);
    }
  }
}
