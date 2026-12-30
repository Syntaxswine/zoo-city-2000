// Animation follows the city clock. The same crew turns up in the
// dedication roll, on the streets and at the advancing work face.
import { greatWorkDetails } from "./art/great-work.js";
import { workHeight } from "./art/paint.js";
import { viewVector } from "./iso/rotation.js";
import { Z_BUILDING } from "./iso/painter.js";

const rosters=new WeakMap();
function roster(w,project) {
  let entry=rosters.get(w);
  if (entry?.project===project && entry.month===w.tick && entry.staff===w.staff[project.site]) return entry.crew;
  const crew=[];
  for (const c of w.citizens) if (!c.dead && c.job===project.site) {
    crew.push(c);
    if (crew.length===6) break;
  }
  rosters.set(w,{project,month:w.tick,staff:w.staff[project.site],crew});
  return crew;
}

// Each painted scene has its own small height map. Test at chest and
// eye level, including for guests on the promenade behind the building.
export function workActorVisible(sprite,x,y,z,turns) {
  const [a,b]=viewVector(x-104,y-104,turns);
  const u=2*(a-b),v=a+b-z;
  return workHeight(sprite,u,v-5)<z+7 && workHeight(sprite,u,v-10)<z+12;
}

export function appendCrew(items,w,art,draw,time,still) {
  const p=w.greatWork;
  if (p.paused || p.stage===6 || !w.staff[p.site]) return;
  const people=roster(w,p), tx=p.site%w.w, ty=Math.floor(p.site/w.w);
  const {workers}=greatWorkDetails(p.stage);
  for (let i=0;i<workers.length && i<Math.ceil(w.staff[p.site]/5);i++) {
    const c=people[i];
    if (!c) continue;
    const [x,y,z]=workers[i], beat=(time*.71+i*.37)%1;
    const person={id:c.id,species:c.species,age:"adult",look:art.look(c.id),citizen:c.id,
      facing:i%2 ? "se" : "sw",kind:"builder"};
    const pose=still ? "still" : beat<.17 ? "wave" : beat<.28 ? "tip" : beat<.45 ? "pause" : beat>.89 ? "look" : "still";
    const at={tx:tx+x/16-.5,ty:ty+y/16-.5,dy:-z};
    const figure=draw({...person,...at},at,pose);
    items.push({...figure,keyAt:[tx,ty],footprint:[13,13],z:Z_BUILDING+2+i,
      workPosition:[x,y,z],alpha:1});
  }
}

// Small streaks on the sheet of water accelerate toward the pool. Clip
// each highlight against the stone and foliage in the current view.
export function animateCascade(ctx,sprite,stage,time,turns,dusk) {
  const water=greatWorkDetails(stage).water;
  if (!water || turns>1) return;
  const {x,y,width,top,bottom,pool,radius}=water;
  const frac=u=>u-Math.floor(u);
  const dot=(a,b,c,w,h)=>{
    const u=turns ? -2*(a+b-208) : 2*(a-b), v=(turns ? a-b : a+b-208)-c;
    if (workHeight(sprite,u,v)<=c+2) ctx.fillRect(u,v,w,h);
  };
  ctx.fillStyle=dusk?"#a7ded9":"#ebfffc";
  for (let i=0;i<50;i++) {
    const f=frac(i*.713+time*(.72+.19*frac(i*.637)));
    const t=(f+f*f)*.5;
    ctx.globalAlpha=.19+.4*frac(i*.319);
    dot(x+.26,y+(frac(i*.382)-.5)*(width-.6),top-(top-bottom)*t,.49+.56*frac(i*.561),1.1+f*3.6);
  }
  for (let i=0;i<52;i++) {
    const f=frac(i*.945+time*(1.26+frac(i*.75)));
    ctx.globalAlpha=(1-f)*.82;
    dot(x+2+f*(3+4*frac(i*.51)),y+(frac(i*.379)-.5)*(width+2),bottom+17*f*(1-f),1.08,.8);
  }
  for (let i=0;i<28;i++) {
    const angle=i*2.41,r=radius*Math.sqrt(frac(i*.379));
    ctx.globalAlpha=.17+.16*Math.sin(time*2.6+i);
    dot(pool[0]+r*Math.cos(angle),pool[1]+r*Math.sin(angle),pool[2]+.12,1.5+.67*Math.cos(time+i),.52);
  }
  ctx.globalAlpha=1;
}
