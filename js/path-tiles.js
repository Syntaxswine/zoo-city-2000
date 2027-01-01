// A sidewalk is a skin on an ordinary pedestrian route. Derive the
// border from the surrounding paths, including pending edits during a drag.
import { CIVIC, civicAnchorOf } from "./sim/world.js";
import { elevatedAnchor } from "./sim/elevated.js";
import { groundStationCenter } from "./sim/ground-station.js";
import { isPavedGround } from "./sim/sidewalk.js";
import { viewMask } from "./iso/rotation.js";
import { pedestrianPath } from "./art/crossings.js";
import { sidewalkSprite } from "./art/sidewalk.js";

function neighbours(w,i,visit) {
  const x=i%w.w;
  if (i>=w.w) visit(i-w.w,1);
  if (x+1<w.w) visit(i+1,2);
  if (i+w.w<w.footpath.length) visit(i+w.w,4);
  if (x) visit(i-1,8);
}

function platform(w,i) {
  return w.rail[i]===2 || groundStationCenter(w,i)>=0 || elevatedAnchor(w,i)>=0 ||
    (w.civic[i] && w.civic[civicAnchorOf(w,i)]===CIVIC.PASSENGER_STATION);
}

// A lamp stands on the outside corner of a square at least three tiles
// across. Leave narrow bends and the underside of a station clear.
function cornerLamp(w,i,join) {
  if (join!==3 && join!==6 && join!==9 && join!==12) return null;
  if (w.flooded[i] || w.elevated[i] || elevatedAnchor(w,i)>=0) return null;
  const x=i%w.w, y=Math.floor(i/w.w), dx=join&2 ? 1 : -1, dy=join&4 ? 1 : -1;
  const a=i+2*dx,b=i+2*dy*w.w;
  if (x+2*dx<0 || x+2*dx>=w.w || !w.footpath[a] || !w.footpath[b] ||
      !isPavedGround(w,a) || !isPavedGround(w,b)) return null;
  return {tx:x-.32*dx,ty:y-.32*dy};
}

export function pathTile(w,i,turns,preview=null) {
  const paved = j => preview?.surface && preview.selected.has(j)
    ? preview.surface==="concrete" : isPavedGround(w,j);
  const path = j => w.footpath[j] || (preview?.path && preview.selected.has(j));
  const stone=paved(i);
  let join=0, open=0;
  neighbours(w,i,(j,bit)=>{
    if (path(j)) {
      if (stone && paved(j)) join |= bit;
      else open |= bit;
    } else if (w.road[j] || (stone && platform(w,j))) open |= bit;
  });
  if (!stone) return {stone,sprite:pedestrianPath(viewMask(open,turns),w.variant[i])};
  const missing=j=>!path(j)||!paved(j);
  // Both side neighbours must exist, so these diagonals cannot wrap.
  const corners=((join&3)===3 && missing(i-w.w+1) ? 1 : 0)
    | ((join&6)===6 && missing(i+w.w+1) ? 2 : 0)
    | ((join&12)===12 && missing(i+w.w-1) ? 4 : 0)
    | ((join&9)===9 && missing(i-w.w-1) ? 8 : 0);
  const sprite=sidewalkSprite(viewMask(join,turns),viewMask(open,turns),w.variant[i],viewMask(corners,turns));
  return {stone,sprite,lamp:preview ? null : cornerLamp(w,i,join)};
}

// Existing paths just outside the selection also lose or acquire a
// border. Redraw their edge without adding them to the construction bill.
export function pathPreview(w,brush) {
  const selected=new Set(brush.tiles), adjacent=new Set();
  for (const i of selected) {
    if (brush.surface && !brush.path && !w.footpath[i]) continue;
    const x=i%w.w;
    for (let dy=-1;dy<=1;dy++) for (let dx=-1;dx<=1;dx++) {
      const j=i+dy*w.w+dx;
      if (x+dx>=0 && x+dx<w.w && w.footpath[j] && !selected.has(j)) adjacent.add(j);
    }
  }
  return { tiles:brush.tiles, surface:brush.surface, path:brush.path || !brush.surface, selected, adjacent };
}
