import { suggestSite, farmApproach } from "./civic-sites.js";
import { earned, complete, rewardFor } from "./sim/civic-assignments.js";
import { CIVIC, isRailYard } from "./sim/world.js";
import { HALF_W, HALF_H, toScreen, toWorld } from "./iso/iso.js";
import { viewTile } from "./iso/rotation.js";
import { restoreCamera } from "./iso/zoom.js";
import { TOOL_BY_ID } from "./tools.js";
import { KNOBS } from "./sim/rules.js";

// Keep the tutorial off the canvas and out of the saved simulation.
// Highlighted cells remain in world coordinates through zoom, pan and turns.
export function createCivicGuide(app,el,actions) {
  const bar=document.getElementById("civic-guide"), mark=document.getElementById("civic-site");
  let active=null, cells=[], lastFrame="", lastState="", preview=null;
  function button(name,fn,cls="") {
    const b=el("button",cls,name);
    b.type="button";
    b.addEventListener("click",fn);
    return b;
  }
  function clearSite() {
    cells=[];
    lastFrame="";
    preview=null;
    mark?.replaceChildren();
  }
  function stop(restore=true) {
    const old=active;
    active=null;
    lastState="";
    clearSite();
    if (bar) { bar.hidden=true; bar.replaceChildren(); }
    if (restore && old) {
      if (old.tool===app.input.tool && old.tool!=="inspect") app.input.setTool("inspect");
      if (old.overlay===app.overlays && old.before!==app.overlays) app.setOverlay(old.before);
    }
  }
  function position() {
    if (!cells.length) return;
    const c=app.camera, key=[c.turns,c.x,c.y,c.zoom].join("/");
    if (lastFrame===key) return;
    lastFrame=key;
    mark.style.transform="scale("+c.zoom+")";
    mark.style.setProperty("--dot-scale",Math.max(.65,1/c.zoom));
    for (const {tile,node} of cells) {
      const w=app.world;
      const [x,y]=toScreen(...viewTile(w,tile%w.w,Math.floor(tile/w.w),c.turns));
      node.style.transform="translate("+(x-c.x-HALF_W)+"px,"+(y-c.y)+"px)";
    }
  }
  function centre(i) {
    const w=app.world,c=app.camera;
    app.stopFollowing?.();
    // The pointer is over the guide. A prior touch on the map must
    // not leave a second, unrelated building ghost on this new site.
    app.input.state.mouse.inside=false;
    app.input.resetGesture();
    restoreCamera(c);
    const [x,y]=toScreen(...viewTile(w,i%w.w,Math.floor(i/w.w),c.turns));
    c.x=x;
    c.y=y+HALF_H;
    c.zoom=Math.max(1,Math.min(c.zoom,2));
    app.input.syncCamera();
  }
  function label(id) {
    return id==="R" ? "Heavy residential" : TOOL_BY_ID[id].label;
  }
  function pick(tool) {
    clearSite();
    const s=active.step;
    actions.dismiss();
    app.input.unpin();
    if (app.camera.fit) app.toggleFit();
    if (app.overlays!=="off") app.setOverlay("off");
    app.input.setTool(tool,s.density);
    if (s.layer && tool===s.tool) app.setOverlay(s.layer);
    active.overlay=app.overlays;
    active.tool=tool;
    active.note="";
    draw();
  }
  function find() {
    let {tool}=active;
    if (active.step.tool==="farm") tool="farm";
    const w=app.world;
    if (app.input.tool!==tool || active.tool!==tool) pick(tool);
    actions.dismiss();
    clearSite();
    const [x,y]=toWorld(app.camera.x,app.camera.y);
    const [u,v]=viewTile(w,x,y,-app.camera.turns,0);
    const origin=Math.max(0,Math.min(w.w-1,Math.floor(u)))+w.w*Math.max(0,Math.min(w.h-1,Math.floor(v)));
    let plan=suggestSite(w,tool,origin);
    if (!plan && tool==="farm") {
      plan=farmApproach(w,origin);
      if (plan) { tool="road"; pick(tool); }
    }
    if (!plan) {
      active.note=({
        farm:"No clear riverside site by a road. Extend a road along the shaded riverbank first.",
        bench:"No empty paved path. Use Plaza or lay a walking path on concrete first.",
        station:"Lay three straight rail tiles first. Leave bends and crossings clear.",
        elevatedStation:"Lay a straight elevated run with room on each side for stairs.",
        road:"Leave one clear strip beside at least three straight road tiles.",
        footpath:"Paint clear ground with concrete first.",
        camera:"Give a police station a clear paved street in its coverage.",
      })[tool] || "No suitable site found nearby. Try another neighbourhood or clear more space.";
      draw();
      return;
    }
    const i=plan.anchor;
    centre(i);
    if (plan.tiles.length>1) {
      const c=app.camera, map=document.getElementById("map");
      // On a phone the river can be several screens away even at ¼×.
      // Offer a straight, visible stretch. The next search starts from
      // the extended road. A turn on the map cannot change its course.
      if (plan.farm) {
        const viewLimit=Math.max(3,Math.floor(Math.min((map.clientWidth-36)/HALF_W,
          (map.clientHeight-94)/HALF_H)*4)-2);
        const d=plan.tiles[1]-i;
        const bend=plan.tiles.findIndex((j,k)=>k && j-i!==d*k);
        const count=Math.min(viewLimit,bend<0 ? plan.tiles.length : bend);
        if (count<plan.tiles.length) {
          plan.tiles=plan.tiles.slice(0,count);
          plan.cost=KNOBS.COST.road*count;
        }
      }
      const points=plan.tiles.map(j=>toScreen(...viewTile(w,j%w.w,Math.floor(j/w.w),c.turns)));
      const xs=points.map(([x])=>x),ys=points.map(([,y])=>y);
      c.x=(Math.min(...xs)+Math.max(...xs))/2;
      c.y=(Math.min(...ys)+Math.max(...ys))/2+HALF_H;
      c.zoom=[1,.5,.25].find(z=>(Math.max(...xs)-Math.min(...xs)+80)*z<map.clientWidth &&
        (Math.max(...ys)-Math.min(...ys)+80)*z<map.clientHeight) || .25;
    }
    preview={log:w.log.length,tool};
    cells=plan.tiles.map((tile,k)=>{
      const node=el("i",tile===i?"anchor":plan.farm && k===plan.tiles.length-1?"end":"");
      mark.append(node);
      return {tile,node};
    });
    position();
    const drag=plan.op.tiles?.length>1;
    const instruction=plan.farm ? (drag?"Road first. Drag from gold dot to white dot.":"Place a road at the gold dot.")+" Then use Find a site again." :
      drag?"Drag along the gold strip":"Place at the gold dot";
    active.note=instruction+" · ("+i%w.w+", "+Math.floor(i/w.w)+") · §"+plan.cost.toLocaleString("en-US")+(plan.cost>w.cash?" · Insufficient cash":"");
    draw();
  }
  function person(kind) {
    const list=app.world.citizens.filter(c=>!c.dead && c.home>=0);
    const first=kind==="unhappy" ? list.reduce((a,b)=>!a || b.mood<a.mood ? b : a,null) :
      list.find(c=>c.path?.length && (kind!=="walker" || c.treeMonths)) || list.find(c=>c.path?.length) || list[0];
    if (first && app.pinCitizen(first.id)) {
      actions.reports();
      return;
    }
    active.note="Give residents homes by a road, then return when the first families arrive.";
  }
  function pointAtYard() {
    const w=app.world;
    const site=w.civic.findIndex(isRailYard);
    if (site<0) return false;
    actions.inspect(w,site);
    actions.reports();
    return true;
  }
  function start(a,index) {
    if (!bar || a.chapter>app.world.flags.campaign.chapter) return;
    const s=a.steps[index];
    stop();
    const before=app.overlays;
    active={task:a,index,step:s,before,tool:null,overlay:app.overlays,note:"",
      review:earned(app.world.flags.campaign,a)};
    bar.hidden=false;
    actions.dismiss();
    draw();
    if (s.tab) actions.tab(s.tab);
    else if (s.person) person(s.person);
    else if (s.project && app.world.greatWork) actions.project();
    else if (s.report && app.world.civic.includes(CIVIC.GOVERNOR)) actions.tab(s.report);
    else if (s.inspect!=="yard" || !pointAtYard()) pick(s.tool || "greatWork");
    draw();
  }

  function refresh() {
    if (!active) return;
    const w=app.world,p=w.flags.campaign;
    if (!p) return stop(false);
    if (preview && (w.log.length!==preview.log || app.input.tool!==preview.tool)) {
      clearSite();
      active.note="";
      lastState="";
    }
    const a=active.task;
    const state=[earned(p,a),...a.steps.map(s=>p.civic?.best[s.key]||0)].join("/");
    if (lastState!==state) draw();
  }
  function draw() {
    const {task:a,index,step:s,tool,note}=active;
    const p=app.world.flags.campaign,best=p.civic.best;
    const done=earned(p,a),ready=complete(best,a),met=best[s.key]>=s.target;
    lastState=[done,...a.steps.map(t=>best[t.key]||0)].join("/");
    const head=el("div","civic-bar-head");
    const status=done?"✓ Awarded":ready?"✓ Due next month":a.steps.length>1?"Step "+(index+1)+" of "+a.steps.length:"Optional";
    const badge=status+" · §"+rewardFor(p,a).toLocaleString("en-US");
    head.append(button(a.title,()=>actions.back(a),"civic-back"),el("b","",badge),button("Dismiss",()=>stop(),"civic-end"));
    const finished=done && !active.review;
    const copy=el("p","",finished ? a.impact : s.how);
    if (note) copy.append(el("b","civic-result",note));
    const row=el("div","civic-bar-tools");
    const next=a.steps.findIndex(t=>!(best[t.key]>=t.target));
    if (finished) row.append(button("More assignments",()=>actions.back(a)));
    else {
      if (met && next>=0) row.append(button("Next step ›",()=>start(a,next),"primary"));
      else if (a.steps.length>1) row.append(button(index===0?"Next step ›":"‹ First step",()=>start(a,(index+1)%a.steps.length)));
      if (s.tool) {
        row.append(button(label(s.tool),()=>pick(s.tool),tool===s.tool?"selected":""));
        if (s.then) row.append(button(label(s.then),()=>pick(s.then),tool===s.then?"selected":""));
      } else if (s.project) {
        row.append(button("Visit site",()=>start(a,index)));
        if (s.then) row.append(button(label(s.then),()=>pick(s.then),tool===s.then?"selected":""));
      } else row.append(button(s.person?"Find resident":"Open "+s.tab,()=>start(a,index)));
      if (s.report) row.append(button("Governance",()=>actions.tab(s.report)));
      if (s.inspect) row.append(button("Inspect yard",()=>{if(!pointAtYard()){active.note="Build a rail yard first.";draw();}}));
      if (s.landmark && app.world.outside>=0) row.append(button("Outside rail",()=>{actions.dismiss();clearSite();centre(app.world.outside);active.note="Join this edge track to the yard.";draw();}));
      if (tool && tool!=="rail" && (tool!=="road" || s.tool==="road" || s.tool==="farm"))
        row.append(button("Find a site",find,"civic-find"));
      if (s.key==="riders" && tool==="station") row.append(button("Rail",()=>pick("rail")));
      if (s.tool==="farm" || s.tool==="garbage") row.append(button("Road",()=>pick("road"),tool==="road"?"selected":""));
    }
    bar.replaceChildren(head,copy,row);
  }
  return {start,stop,refresh,position};
}
