// Utility layers show actual tile assignments. A placement preview adds
// the proposed plant's local land effect without moving existing customers.
import { utilityDistance, utilityEffect } from "./sim/utilities.js";
import { TERRAIN } from "./sim/world.js";
import { KNOBS } from "./sim/rules.js";
import { HALF_W, HALF_H } from "./iso/iso.js";

const supplied = {water:"rgba(20,199,182,.91)",power:"rgba(255,190,58,.93)"};
const missing = "rgba(226,66,65,.92)";

export function drawUtilities(ctx,w,service,range,project,diamond,zoom,tool,ghost) {
  const u=w.utilities, spec=KNOBS.UTILITIES[tool];
  if (!u) return;
  const show=spec?.radius && ghost?.ok;
  const benefit=spec?.value>0;
  const tint=benefit ? "68,197,107" : "164,56,16";
  ctx.save();
  for (let ty=range.y0;ty<=range.y1;ty++) {
    for (let tx=range.x0;tx<=range.x1;tx++) {
      const i=ty*w.w+tx, need=u.need[i];
      if (!need && !show) continue;
      const d=show ? utilityDistance(tx-ghost.tx,ty-ghost.ty,spec.side) : 0;
      const value=d && utilityEffect(tool,d);
      if (!need && (!value || w.terrain[i]===TERRAIN.WATER)) continue;
      const [x,y]=project(tx,ty);
      diamond(x,y);
      ctx.fillStyle=need ? (u[service].served[i] ? supplied[service] : missing)
        : `rgba(${tint},${.15+.57*value/spec.value})`;
      ctx.fill();
      // Keep the service colour in the centre of any affected lot.
      if (need && value) {
        ctx.lineWidth=2+2*value/spec.value;
        ctx.strokeStyle=benefit ? "#83ef8a" : "#91340d";
        ctx.stroke();
      }
    }
  }
  for (const site of u.sites.values()) {
    if (site.service!==service) continue;
    const {side,anchor}=site;
    const tx=anchor%w.w, ty=Math.floor(anchor/w.w);
    if (tx+side<=range.x0 || ty+side<=range.y0 || tx>range.x1 || ty>range.y1) continue;
    const centre=(side-1)/2;
    const [x,top]=project(tx+centre,ty+centre);
    const y=top+HALF_H, a=HALF_W*side, b=HALF_H*side;
    ctx.beginPath();
    ctx.moveTo(x,y-b);
    ctx.lineTo(x+a,y);
    ctx.lineTo(x,y+b);
    ctx.lineTo(x-a,y);
    ctx.closePath();
    ctx.fillStyle=site.active ? "rgba(255,247,200,.4)" : missing;
    ctx.fill();
    ctx.lineWidth=Math.max(2,2/zoom);
    ctx.strokeStyle=site.active ? "#fff8db" : "#fc8984";
    ctx.stroke();
  }
  ctx.restore();
}
