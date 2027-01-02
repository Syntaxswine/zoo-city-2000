// Shop, warehouse and export trucks are the consignments in the ledger.
// Paint vehicles at the simulation's sub-month position on the road.
import { goodsPosition, goodsRouteOpen } from "./sim/goods.js";
import { CIVIC, civicHeight, YARD_LENGTH } from "./sim/world.js";
import { viewTile } from "./iso/rotation.js";
import { Z_BUILDING } from "./iso/painter.js";
import { freightPose } from "./street-life.js";
import { HEADINGS } from "./art/motorcars.js";
import { logisticsPatch, logisticsVehicle } from "./art/logistics.js";

import { dispatchedSite } from "./art/civics-infrastructure.js";
import { KNOBS } from "./sim/rules.js";

export function parkedAt(w,fraction,range) {
  if (!w.goods.runs.length) return null;
  const out=new Map(), sites=new Map();
  for (const r of w.goods.runs) {
    if (r.hub<0 || (r.lag && fraction<r.lag) || goodsPosition(r,fraction)>=r.path.length-1) continue;
    out.set(r.hub,1+(out.get(r.hub)||0));
  }
  for (const [hub,n] of out) {
    const x=hub%w.w, y=Math.floor(hub/w.w);
    if (x>range.x1 || y>range.y1 || x+9<=range.x0 || y+9<=range.y0) continue;
    if (w.civic[hub]===CIVIC.DELIVERY) sites.set(hub,dispatchedSite("delivery",0));
    if (w.civic[hub]===CIVIC.WAREHOUSE && KNOBS.WAREHOUSE_TRUCKS-n<6)
      sites.set(hub,dispatchedSite("warehouse",Math.max(0,KNOBS.WAREHOUSE_TRUCKS-n)));
  }
  return sites;
}

export function appendGoods(items,w,range,scale,turns,night,fraction,queue=null) {
  const passing=new Set();
  for (const r of w.goods.runs) {
    if (r.kind==="walk") continue;
    const s=goodsPosition(r,fraction);
    if (s<0 || s>=r.path.length-1) continue;
    const pose=queue ? queue.get(r) : freightPose(w,r.path,s);
    if(!pose)continue;
    const {tx:x,ty:y}=pose, i=Math.round(x)+Math.round(y)*w.w;
    if (x<range.x0-2 || x>range.x1+2 || y<range.y0-2 || y>range.y1+2 ||
        !goodsRouteOpen(w,r)) continue;
    const [tx,ty]=viewTile(w,pose.tx,pose.ty,turns);
    const heading=(Math.round(pose.angle*HEADINGS/(Math.PI*2))+turns*HEADINGS/4+HEADINGS)%HEADINGS;
    const sprite=logisticsVehicle(r.kind,heading,scale);
    const item={tx,ty,sprite,kind:"walker",ambientScale:scale,liftY:pose.liftY};
    if (r.mode==="rail" && Math.abs(s-r.drop)<4) {
      // Paint trucks between the yard and the foreground crane.
      const a=r.target, width=w.civicSize[a], height=civicHeight(w,a,width);
      const near=((turns+(width===YARD_LENGTH ? 1 : 0))&3)>=2;
      item.keyAt=viewTile(w,a%w.w,Math.floor(a/w.w),turns,width,height);
      item.footprint=turns&1 ? [height,width] : [width,height];
      item.z=Z_BUILDING+(near?4:1)+(tx+ty-item.keyAt[0]-item.keyAt[1])*.08;
      passing.add(a);
    }
    items.push({...item,sprite:logisticsPatch(r.kind,heading,scale),alpha:.48});
    if (night && !w.wall[i]) items.push({...item,sprite:logisticsPatch(r.kind,heading,scale,true),alpha:.26});
    items.push(item);
  }
  return passing;
}
