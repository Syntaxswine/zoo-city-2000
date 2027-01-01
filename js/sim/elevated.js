// The upper railway is a separate graph. Physical addresses stay in [0,n)
// for maps, operations and saves. Rail graph addresses add n upstairs.
import { TERRAIN } from "./world.js";
import { groundStationCenter, joinsPlatform } from "./ground-station.js";

export const deckHeight=24;
export function railMaskAt(w,i,layer) {
  const x=i%w.w;
  let mask=(layer[i-w.w]?1:0) | (x+1<w.w && layer[i+1]?2:0) |
    (layer[i+w.w]?4:0) | (x && layer[i-1]?8:0);
  // At the foot of a ramp the next tile must continue straight. A parallel
  // track beside a platform cannot form a switch there, even during edits.
  if (layer===w.rail && w.groundStation) {
    if ((mask&1) && !joinsPlatform(w,i,i-w.w)) mask&=~1;
    if ((mask&2) && !joinsPlatform(w,i,i+1)) mask&=~2;
    if ((mask&4) && !joinsPlatform(w,i,i+w.w)) mask&=~4;
    if ((mask&8) && !joinsPlatform(w,i,i-1)) mask&=~8;
  }
  return mask;
}
export function elevatedAxis(w,i) {
  if (!w.elevated?.[i]) return null;
  const mask=railMaskAt(w,i,w.elevated);
  return mask===5 ? "ns" : mask===10 ? "ew" : null;
}
export function elevatedAnchor(w,i) {
  const upper=w.elevated;
  if (!upper || i<0 || i>=upper.length) return -1;
  if (upper[i]===2) return i;
  const x=i%w.w;
  for (let j=i-w.w;j<=i+w.w;j+=w.w) {
    if (x && upper[j-1]===2) return j-1;
    if (upper[j]===2) return j;
    if (x+1<w.w && upper[j+1]===2) return j+1;
  }
  return -1;
}
export function platformTiles(w,i) {
  const s=w.w;
  return [i-s-1,i-s,i-s+1,i-1,i,i+1,i+s-1,i+s,i+s+1];
}
export function stairCorner(w,center,i) {
  const offset=Math.abs(i-center);
  return offset===(elevatedAxis(w,center)==="ns" ? w.w+1 : w.w-1);
}
export function platformProblem(w,i,placed=false) {
  const x=i%w.w, axis=elevatedAxis(w,i);
  if (x<1 || x>=w.w-1 || i<w.w || i>=w.elevated.length-w.w || !axis)
    return "Select the middle of three straight elevated tracks with room for a 3×3 station.";
  const step=axis==="ns"?w.w:1;
  for (const t of platformTiles(w,i)) {
    const a=elevatedAnchor(w,t);
    if ((a!==-1 && (!placed || a!==i)) || w.elevated[t] && t!==i && Math.abs(t-i)!==step)
      return "Keep the two platform rows clear of other elevated lines and stations.";
    // Water, fire and rubble refuse a NEW station only. A standing one keeps
    // standing on its piers: a beaver pond can flood the ground beside the
    // track after it is built (events.js beaverDam), and the loader asks this
    // same question with `placed`, so it must accept what the game can make.
    if (w.zone[t] || w.civic[t] || w.tier[t] ||
        w.wall[t] || w.cam[t] || w.rail[t]===2 || (w.rail[t] && groundStationCenter(w,t)>=0) ||
        (!placed && (w.terrain[t]===TERRAIN.WATER || w.burning[t] || w.rubble[t])))
      return "The station needs 3×3 clear land. A street or plain railway can pass underneath.";
    if ((w.road[t] || w.rail[t]) && stairCorner(w,i,t))
      return "Keep both corner stairs clear. Cross underneath through the middle.";
    if (!placed && rampMask(w,t)) return "Leave a straight elevated track between the station and the ground line for a ramp.";
  }
  return "";
}

// A ramp may replace the last tile of a straight raised line on open
// ground. Only opposing ends connect. Crossing a lower line never creates
// an interchange, nor does running beside it or over one of its ends.
export const downhillStep=(w,bit)=>bit===1?-w.w:bit===2?1:bit===4?w.w:bit===8?-1:0;
// Placement previews can see which way an open end would descend
// before a new yard supplies the ground track at its foot.
export function rampDirection(w,i) {
  if (w.elevated?.[i]!==1 || w.rail[i] || w.road[i] || w.footpath[i] ||
      w.terrain[i]===TERRAIN.WATER) return 0;
  const side=railMaskAt(w,i,w.elevated);
  const down=side===1?4:side===2?8:side===4?1:side===8?2:0;
  return down && elevatedAnchor(w,i)===-1 ? down : 0;
}
export function rampMask(w,i) {
  const down=rampDirection(w,i);
  if (!down || !(railMaskAt(w,i,w.rail)&down)) return 0;
  const j=i+downhillStep(w,down);
  if (w.elevated[j] || w.wall[j] || w.road[j] || w.terrain[j]===TERRAIN.WATER) return 0;
  return railMaskAt(w,j,w.rail)===down ? down : 0;
}
export function underpassBlocked(w,i) {
  const a=elevatedAnchor(w,i);
  return a>=0 ? stairCorner(w,a,i) : !!rampMask(w,i);
}
export function upperMask(w,i) {
  return railMaskAt(w,i,w.elevated)|rampMask(w,i);
}
export function groundApproach(w,i) {
  if (!w.rail[i] || w.elevated?.[i]) return 0;
  const x=i%w.w;
  return (rampMask(w,i-w.w)===4?1:0) | (x+1<w.w && rampMask(w,i+1)===8?2:0) |
    (rampMask(w,i+w.w)===1?4:0) | (x && rampMask(w,i-1)===2?8:0);
}
// The adjacent rail node, or -1 if the rails do not meet at this height.
export function railNeighbour(w,node,j) {
  const n=w.rail.length, up=node>=n, i=up?node-n:node;
  if (up ? w.elevated[j] : w.rail[j]) return up ? j+n : joinsPlatform(w,i,j) ? j : -1;
  if (up ? !w.rail[j] : !w.elevated?.[j]) return -1;
  const high=up?i:j, ground=up?j:i;
  return high+downhillStep(w,rampMask(w,high))===ground ? (up?j:j+n) : -1;
}
export function validateElevated(w,list) {
  if (!list) return;
  if (!Array.isArray(list) || list.length!==w.rail.length ||
      list.some((v,i)=>v!==0 && ((v!==1 && v!==2) || w.wall[i] || w.zone[i] || w.civic[i] ||
        w.rail[i]===2 || w.cam[i] || w.terrain[i]===TERRAIN.TREE ||
        (v===2 && platformProblem(w,i,true)))))
    throw Error("Invalid elevated railway");
}
