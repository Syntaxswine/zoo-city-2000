// A compact, live entry in Overview and the full, browsable municipal record.
import { CHAPTERS, FINAL } from "./sim/charter.js";
import { campaignGoals, graceLeft } from "./sim/progression.js";
import { greatWorkInfo, WORK_STAGES } from "./sim/great-work.js";
import { dateOf } from "./sim/tick.js";
import { KNOBS } from "./sim/rules.js";
import { TOOL_BY_ID, spriteForTool } from "./tools.js";
import { paintSprite } from "./render.js";
import { BY_CHAPTER, earned, complete, totals, rewardFor, REWARD_MULTIPLIER } from "./sim/civic-assignments.js";
import { createCivicGuide } from "./civic-guide.js";

const roman=["I","II","III","IV","V","VI","VII"];
const plates=["farm","delivery","passengerStation","freightYard","sanitation","university","greatWork"];
const number=n=>n.toLocaleString("en-US");
const money=n=>(n<0?"−":"")+"§"+number(Math.abs(n));
const date=(w,t)=>dateOf(w,t).label;
function elapsed(months) {
  const y=Math.floor(months/12), m=months%12;
  return [y&&y+" year"+(y===1?"":"s"),m&&m+" month"+(m===1?"":"s")].filter(Boolean).join(", ");
}
function reading(g,live=true) {
  if (g.unit==="flag") return live ? (g.met?"Open":"Needed") : "Required";
  if (g.unit==="cash") return live ? money(g.value) : "At least §0";
  if (g.unit==="tiles" && (!live || !g.target)) return live ? "No demand" : "All tiles";
  if (!live && g.max) return "≤ "+KNOBS.WASTE_GOAL*100+"% of residents";
  const suffix=g.unit==="%"?"%":"";
  return (live ? number(g.value)+suffix+" / " : "")+(g.max?"≤ ":"")+number(g.target)+suffix;
}

function unlocks(index) {
  const names=CHAPTERS[index].tools.map(id=>TOOL_BY_ID[id].label);
  if (index===1) names.push("Governance","Police actions");
  if (index===2) names.unshift("Heavy zoning");
  return names.join(", ");
}

export function createCharter(app,el,actions) {
  const guide=createCivicGuide(app,el,{...actions,back:a=>open(a.chapter,true,a.id)});
  const host=document.getElementById("charter");
  const entry=document.getElementById("goal");
  const button=(label,fn,cls="")=>{
    const b=el("button",cls,label);
    b.type="button";
    b.addEventListener("click",fn);
    return b;
  };
  const close=()=>{if (host?.open) host.close();};
  const go=()=>{close();actions.project();};
  function show(sheet,label) {
    host.setAttribute("aria-labelledby",label);
    host.replaceChildren(sheet);
    if (!host.open) host.showModal();
    host.scrollTop=0;
  }
  function picture(index,stage=WORK_STAGES.length-1,tool=plates[index]) {
    const frame=el("div","charter-plate");
    frame.setAttribute("aria-hidden","true");
    if (app.art) {
      const canvas=el("canvas");
      const sprite=tool==="greatWork" ? app.art.civic("greatWork",13,stage) : spriteForTool(app.art,tool);
      paintSprite(canvas,sprite);
      frame.append(canvas);
    }
    return frame;
  }

  function announce(flash) {
    const index=app.world.flags.campaign.chapter;
    const dispatch=button("",()=>open(),"charter-dispatch");
    const copy=el("span");
    copy.append(el("small","","The Zoo City Gazette  ·  Chapter "+roman[index]),
      el("strong","",CHAPTERS[index].name),
      el("span","",money(CHAPTERS[index-1].grant)+" grant  ·  Goals & civic assignments ›"));
    dispatch.append(picture(index,index===FINAL ? app.world.greatWork?.stage : undefined),copy);
    flash.replaceChildren(dispatch);
  }

  // Keep the same button mounted for keyboard focus and clicks during a tick.
  function refresh() {
    guide.refresh();
    if (!entry) return;
    const w=app.world,p=w.flags.campaign;
    entry.hidden=!p;
    if (!p || !w.infrastructure) return;
    const ch=CHAPTERS[p.chapter], win=p.victory;
    const head=el("span","charter-link");
    head.append(el("b","",win?"Campaign won":"City Charter"),el("span","","Open ›"));
    let status,progress;
    if (win) {
      status="Dedication edition · "+date(w,win.tick);
      progress=1;
    } else if (ch.target) {
      const {goals}=campaignGoals(w);
      const unmet=goals.filter(g=>!g.met);
      progress=1-unmet.length/goals.length;
      const next=unmet.find(g=>g.label==="Farm capacity") || unmet[0];
      status=next ? next.label+" · "+reading(next) :
        "All goals met · "+p.stable+" / "+ch.months+" months";
    } else {
      const info=greatWorkInfo(w);
      status=info ? info.stage+" of 6 open · "+number(info.workers)+" builders" : "Choose a 13×13 site in Culture";
      progress=info ? info.progress/info.total : 0;
    }
    const bar=el("progress");
    bar.max=1;
    bar.value=progress;
    bar.setAttribute("aria-label",ch.target?"Chapter goals met":"Construction progress");
    entry.replaceChildren(head,el("strong","",roman[p.chapter]+" · "+ch.name),bar,el("span","",status));
    if (p.civic) {
      const count=totals(p);
      entry.append(el("span","civic-tally","Civic assignments · "+count.done+" / "+count.total));
    }
  }

  function ledger(w,section,index) {
    const p=w.flags.campaign, ch=CHAPTERS[index], live=index===p.chapter, done=index<p.chapter;
    const {goals}=campaignGoals(w,index);
    const block=el("div","charter-rows");
    for (const g of goals) {
      const met=done || (live && g.met);
      const row=el("div","charter-row"+(met?" met":""));
      row.append(el("span","check",met?"✓":live?"○":"·"),el("span","",g.label),el("b","",reading(g,live)));
      row.title=g.hint;
      block.append(row);
    }
    const streak=el("div","charter-streak");
    streak.append(el("b","",done ? "Chapter completed" : "Hold all goals for "+ch.months+" consecutive months"));
    if (live) {
      const count=el("span","",p.stable+" / "+ch.months);
      count.setAttribute("aria-label",p.stable+" months held");
      streak.append(count);
    }
    section.append(block,streak);
    if (live) {
      const missing=goals.filter(g=>!g.met);
      const next=missing.find(g=>g.label==="Farm capacity") || missing.find(g=>g.label!=="Residents" && g.label!=="Residents housed") || missing[0];
      const grace=graceLeft(w);
      const hint=next ? next.hint : "All requirements are met. Keep them steady until the next charter is issued.";
      section.append(el("p","charter-hint",(grace ? "Waste starts in "+grace+" month"+(grace===1?"":"s")+". " : "")+hint));
    }
  }

  function openings(w,section) {
    const p=w.flags.campaign, info=greatWorkInfo(w), dates=p.victory?.opened || info?.opened || [];
    const list=el("div","charter-rows");
    for (const [i,stage] of WORK_STAGES.entries()) if (i) {
      const open=dates[i]!=null;
      const row=el("div","charter-row"+(open?" met":""));
      row.append(el("span","check",open?"✓":"○"),el("span","",stage.name),
        el("b","",open ? date(w,dates[i]) : info?.next===i ? Math.floor(100*info.stageProgress/info.stageTotal)+"%" : number(stage.threshold)));
      list.append(row);
    }
    section.append(list);
    if (!p.victory) section.append(el("p","charter-hint",info ?
      number(info.progress)+" / "+number(info.total)+" worker-months. "+info.reason :
      "Choose the Great Work in Culture from Chapter VI. Each figure is the total worker-months needed to open that section."));
    if (p.victory) {
      if (p.births || p.deaths) section.append(el("p","charter-hint",
        "By dedication day the Charter had recorded "+number(p.births)+" births and "+number(p.deaths)+" deaths from old age."));
      section.append(button("Read the dedication edition",edition,"primary"));
    }
    else if (info) section.append(button("Visit the building site",go,"primary"));
  }

  function assignments(w,section,index,focus) {
    const p=w.flags.campaign, best=p.civic?.best||{};
    const tasks=BY_CHAPTER[index], unlocked=index<=p.chapter;
    const heading=el("div","civic-board-heading");
    const title=el("div");
    title.append(el("div","charter-kicker","Chapter "+roman[index]+" · "+CHAPTERS[index].name),
      el("h2","","Civic assignments"));
    heading.append(title,button("Chapter goals",()=>open(index)));
    section.append(heading,el("p","civic-intro",unlocked ?
      "Optional · Earlier work counts. Unfinished assignments stay open." :
      "Preview · Credit is saved now. Rewards open in Chapter "+roman[index]+"."));
    const chosen=tasks.find(a=>a.id===focus) || tasks.find(a=>!earned(p,a) && !complete(best,a)) ||
      tasks.find(a=>!earned(p,a)) || tasks[0];
    const board=el("div","civic-board");
    const buttons=[];
    for (const a of tasks) {
      const paid=earned(p,a), ready=complete(best,a), selected=chosen===a, prize=money(rewardFor(p,a));
      const state=paid?"Awarded":ready?(unlocked?"Due next month":"Ready"):"";
      const box=el("section","civic-item"+(selected?" chosen":"")+(paid?" paid":""));
      const summary=button("",()=>open(index,true,a.id),"civic-heading");
      summary.setAttribute("aria-expanded",String(selected));
      const count=a.steps.filter(s=>best[s.key]>=s.target).length;
      summary.append(el("span","civic-check",paid?"✓":ready?"★":"○"),
        el("b","",a.title),el("small","",state||(a.steps.length>1?count+" / "+a.steps.length:"")),
        el("strong","",prize));
      buttons.push(summary);
      box.append(summary);
      if (selected) {
        const detail=el("div","civic-detail");
        const story=el("div","civic-story");
        const text=el("div");
        text.append(el("b","charter-kicker",a.by),el("p","",a.story));
        story.append(text);
        if (app.art) story.append(picture(index,w.greatWork?.stage,a.steps[0].tool));
        detail.append(story);
        const first=Math.max(0,a.steps.findIndex(s=>!(best[s.key]>=s.target)));
        for (const [j,s] of a.steps.entries()) {
          const done=paid || best[s.key]>=s.target;
          const value=done?s.target:best[s.key]||0;
          const row=el("div","civic-step"+(done?" met":""));
          const pct=s.key==="approval"?"%":"";
          row.append(el("span","",done?"✓":"○"),el("span","",s.label));
          if (s.target>1) row.append(el("b","",value+pct+" / "+s.target+pct));
          detail.append(row);
        }
        detail.append(el("p","civic-benefit",paid||ready?a.impact:a.steps[first].how));
        if (!paid && a.baseCost!=null) {
          detail.append(el("p","civic-price","Estimated cost "+money(a.baseCost)+" × "+REWARD_MULTIPLIER+" = "+prize+" fixed reward"));
        }
        const controls=el("div","civic-actions");
        if (unlocked) {
          controls.append(button("Show me how",()=>{close();guide.start(a,first);},"primary"));
          controls.append(el("span","",paid?"✓ "+prize+" paid":ready?"Credit earned · Paid next month":"Paid once at month end"));
        } else controls.append(el("span","","Guidance opens with this chapter."));
        detail.append(controls);
        box.append(detail);
      }
      board.append(box);
    }
    section.append(board);
    return focus ? buttons[tasks.indexOf(chosen)] : null;
  }

  function assignmentLink(p,index) {
    const tasks=BY_CHAPTER[index], count=tasks.filter(a=>earned(p,a)).length;
    const link=button("",()=>open(index,true),"civic-link");
    link.append(el("span","","★"),el("b","","Civic assignments"),
      el("span","",index>p.chapter?"Preview":count+" / "+tasks.length+" · Optional"),el("b","","›"));
    return link;
  }

  function open(index=app.world.flags.campaign?.chapter,board=false,focus="") {
    const w=app.world,p=w.flags.campaign;
    if (!host || !p || w.events.choice) return;
    const ch=CHAPTERS[index], live=p.chapter===index, done=index<p.chapter || !!p.victory;
    const sheet=el("div","charter-sheet");
    const top=el("header","charter-head");
    const title=el("h2","","City Charter");
    title.id="charter-heading";
    top.append(title,el("span","",app.cityName+" · "+date(w,w.tick)),button("Close",close));
    const body=el("div","charter-body");
    const nav=el("nav","charter-nav");
    nav.setAttribute("aria-label","Campaign chapters");
    for (const [i,c] of CHAPTERS.entries()) {
      const passed=i<p.chapter || p.victory;
      const when=p.dates[i];
      const state=passed ? (when!=null ? date(w,when):"Completed") : i===p.chapter ? "In progress" :
        c.target ? number(c.target)+" residents" : "Finish the monument";
      const jump=button("",()=>open(i,board),passed?"passed":i===p.chapter?"current":"");
      jump.setAttribute("aria-label",roman[i]+" · "+c.name+" · "+state);
      jump.setAttribute("aria-pressed",String(i===index));
      const tasks=BY_CHAPTER[i];
      const tally=tasks.filter(a=>earned(p,a)).length;
      jump.append(el("b","",roman[i]),el("span","",c.name),
        el("small","",board?(i>p.chapter?"Preview":tally+" / "+tasks.length+" awarded"):state));
      nav.append(jump);
    }
    const section=el("section","charter-page");
    if (board) {
      const selected=assignments(w,section,index,focus);
      body.append(nav,section);
      sheet.append(top,body);
      show(sheet,"charter-heading");
      (selected || nav.querySelectorAll("button")[index]).focus({preventScroll:true});
      if (selected) selected.scrollIntoView({block:"nearest"});
      return;
    }
    const lead=el("div","charter-lead"), copy=el("div");
    copy.append(el("div","charter-kicker","Chapter "+roman[index]+" · "+(done?"Completed":live?"In progress":"Coming up")),
      el("h2","",ch.name),el("p","",ch.story));
    lead.append(copy,picture(index,index===FINAL && w.greatWork && !p.victory ? w.greatWork.stage : undefined));
    section.append(lead);
    if (index===FINAL) openings(w,section);
    else ledger(w,section,index);
    section.append(assignmentLink(p,index));
    const next=index+1, footer=el("footer","charter-footer");
    if (!live) footer.append(button("Back to current chapter",()=>open()));
    if (live && index===FINAL) {
      footer.append(el("b","",p.victory ? "Victory is recorded. Keep building as long as you like." :
        "The final stone wins the campaign. Your city stays playable."));
    } else {
      const rewards=el("div");
      if (live) {
        rewards.append(el("b","","Next · "+CHAPTERS[next].name+" · "+money(ch.grant)+" grant"),
          el("p","",unlocks(next)||"Open six sections of the monument to win the campaign."));
      } else rewards.append(el("b","","Available in Chapter "+roman[index]),
        el("p","",unlocks(index)||"All building tools are available."));
      footer.append(rewards);
    }
    body.append(nav,section);
    sheet.append(top,body,footer);
    show(sheet,"charter-heading");
    nav.querySelectorAll("button")[index].focus({preventScroll:true});
  }

  function edition() {
    const w=app.world,p=w.flags.campaign,v=p?.victory;
    if (!host || !v) return;
    const paper=el("div","charter-edition");
    const mast=el("header");
    mast.append(el("div","charter-kicker","Special edition  ·  "+date(w,v.tick)),
      el("h2","","The Zoo City Gazette"));
    const line=el("div","gazette-line");
    line.append(el("b","",app.cityName),el("b","","Campaign won"));
    const headline=el("h2","","The Great Work stands complete");
    headline.id="dedication-heading";
    const article=el("section");
    const text=el("div");
    text.append(el("p","",(v.last ? v.last+" set the final stone" : "The final stone was set")+" today after "+elapsed(v.elapsed)+" of construction. The dedication roll names "+number(v.builders)+" builders."),
      el("p","",(v.first ? v.first+" was among the first to break ground. " : "")+"The Western Steps opened in "+date(w,v.opened[1])+". Today all six sections belong to the city."));
    const stats=el("div","charter-stats");
    const population=v.people==null ? ["Builders",number(v.builders)] : ["Residents",number(v.people)];
    const count=totals(p);
    for (const [name,value] of [population,["Peak population",number(p.peak)],["Assignments",count.done+" / "+count.total],["Project cost",money(v.spent)]]) {
      const stat=el("div");
      stat.append(el("b","",value),el("span","",name));
      stats.append(stat);
    }
    article.append(picture(FINAL),text);
    const actions=el("div","charter-actions");
    actions.append(button("Keep building",close,"primary"),button("City Charter",()=>open()),
      button("Main menu",()=>{close();app.title.open();}));
    paper.append(mast,line,headline,article,stats,el("p","edition-note","Your victory is recorded. The city, its history and all unlocked tools are yours to keep."),actions);
    show(paper,"dedication-heading");
    actions.firstElementChild.focus({preventScroll:true});
  }

  entry?.addEventListener("click",()=>open());
  return {refresh,close,announce,edition,isOpen:()=>!!host?.open,
    position:guide.position,reset:()=>guide.stop(false)};
}
