// One live construction ledger. Keep controls mounted while months pass,
// so that a new delivery or a shift change cannot cancel a click.
import { greatWorkInfo, WORK_BUDGETS, WORK_STAGES, capacityAt, materialsWanted } from "./sim/great-work.js";
import { worksDeliveryInfo } from "./sim/goods.js";
import { parkCapacity, parkRoster } from "./sim/parks.js";
import { legacyOf } from "./sim/legacy.js";
import { dateOf } from "./sim/tick.js";
import { KNOBS } from "./sim/rules.js";

const number = n => n.toLocaleString("en-US");
const money = n => "§" + number(n);
const last = WORK_STAGES.length - 1;
const date = (w,t) => dateOf(w,t).label;
const credits = record => WORK_STAGES.slice(1).filter((s,i) => record.parts & 1 << i).map(s => s.name).join(", ");
const status = { building:"Building", paused:"Paused", complete:"Complete", funds:"Needs funds",
  supplies:"Needs goods", access:"Access blocked", workers:"Hiring" };
const benefit = s => `+${s.mood} mood · +${number(s.cap)} city capacity`;

export function duration(effort, workers) {
  const months = Math.ceil(effort / workers);
  if (months < 12) return months === 1 ? "1 month" : months + " months";
  const years = Math.round(months / 12);
  return years === 1 ? "1 year" : years + " years";
}

export function greatWorkCredit(w, id, el, visit) {
  const record = w.greatWork?.roll?.[id];
  if (!record) return null;
  const block = el("div","work-credit");
  const name = el("button","work-return","The Great Work");
  name.type = "button";
  name.addEventListener("click",visit);
  block.append(name,el("span","",`${number(record.months)} ${record.months===1 ? "month" : "months"}`),
    el("div","",`Worked on ${credits(record)}.`),
    el("small","",`${date(w,record.first)} – ${date(w,record.last)}`));
  return block;
}

export function workNotice(w, button) {
  button.hidden = !w.greatWork;
  if (!w.greatWork) return;
  const info = greatWorkInfo(w);
  button.firstElementChild.textContent = `The Great Work · ${info.stage}/${last} open`;
  button.lastElementChild.textContent = info.next == null ? benefit(info) : `${status[info.status]} · ${WORK_STAGES[info.next].name}`;
}

function milestoneList(w, info, el) {
  const list = el("ol","work-stages");
  for (const [i,stage] of WORK_STAGES.entries()) {
    const open = i <= info.stage, building = i === info.next;
    const item = el("li",open ? "open" : building ? "building" : "");
    const title = el("div","work-line");
    const when = open ? date(w,info.opened[i]) : building ? "Next" : "Planned";
    title.append(el("b","",stage.name),el("span","",when));
    item.append(title);
    if (i) item.append(el("div","",benefit(stage)));
    list.append(item);
  }
  return list;
}

export function greatWorkPanel(app, el, personLink, changed) {
  const w = app.world, project = w.greatWork;
  const root = el("div","work-panel"), hero = el("div","work-hero");
  const title = el("div","work-line"), subtitle = el("div","work-line");
  const state = el("span"), phase = el("b"), count = el("span");
  const track = el("div","work-track"), fill = el("div");
  title.append(el("strong","","The Great Work"),state);
  subtitle.append(phase,count);
  track.append(fill);
  const total = el("div","work-total");
  hero.append(title,subtitle,track,total);
  const preview = el("div","dim","Select for funding, dates and dedications.");
  const nav = el("div","work-tabs");
  const site = el("div","work-site"), history = el("div","work-history"), builders = el("div","work-builders");
  const pages = [site,history,builders];
  let page = 0, start = 0, activeOnly = false, previousStage = -1, pinned = false;
  let finalCount;
  const valid = () => app.world === w && w.greatWork === project;
  function button(label,fn,cls="") {
    const b = el("button",cls,label);
    b.type = "button";
    b.addEventListener("click",()=>{ if (valid() && pinned) fn(); });
    return b;
  }
  const tabs = ["Site","Milestones","Dedications"].map((label,i)=>button(label,()=>{
    page=i;
    refresh(pinned);
    root.parentElement.scrollTop=0;
  }));
  nav.append(...tabs);
  root.append(hero,preview,nav,...pages);

  const warning = el("div","work-warning"), funding = el("div","work-funding");
  const budgetTitle = el("div","work-line");
  const pause = button("Pause",()=>fund(project.budget,!project.paused),"work-pause");
  budgetTitle.append(el("b","","Monthly limit"),pause);
  const amounts = el("div","work-budgets");
  amounts.setAttribute("role","group");
  amounts.setAttribute("aria-label","Construction spending limit per month");
  function fund(budget,paused) {
    if (project.budget===budget && project.paused===paused) return;
    const result = app.doOp({kind:"fundGreatWork",budget,paused});
    if (result.ok) changed();
  }
  const limits = WORK_BUDGETS.map(amount=>{
    const b = button(money(amount),()=>fund(amount,project.paused));
    b.title = `Up to ${capacityAt(amount)} workers · About ${duration(WORK_STAGES[last].threshold,capacityAt(amount))} from foundation with full crews and supplies`;
    b.setAttribute("aria-label",money(amount)+" per month. "+b.title);
    return b;
  });
  amounts.append(...limits);
  funding.append(budgetTitle,amounts);
  const facts = el("div","work-facts");
  function fact(label) {
    const block = el("div"), value = el("strong");
    block.append(el("span","",label),value);
    facts.append(block);
    return value;
  }
  const crew = fact("Crew"), stock = fact("Crates"), cost = fact("Last month");
  const pace = el("div","work-pace"), shipping = el("div","work-shipping"), expenses = el("div","dim");
  const live = el("div","work-live"), visitors = el("div","work-visitors");
  const visits = el("div"), guests = el("div","park-guests");
  visitors.append(visits,guests);
  const account = el("div","work-account");
  site.append(warning,funding,facts,pace,shipping,expenses,live,visitors,account);

  // Each date and each credited section belongs to the current project.
  // Page the roll so long-running cities never create a button per resident.
  const roster = el("div"), controls = el("div","work-line");
  const filter = button("On site",()=>{activeOnly=!activeOnly;start=0;refresh(pinned);});
  const rollTitle = el("b");
  controls.append(rollTitle,filter);
  const pager = el("div","work-line"), range = el("span"), size = 6;
  const back = button("Previous",()=>{start-=size;refresh(pinned);});
  const next = button("Next",()=>{start+=size;refresh(pinned);});
  pager.append(back,range,next);
  builders.append(controls,roster,pager);
  function drawRoll(info) {
    const rows = Object.values(info.roll).filter(r=>!activeOnly || w.byId.get(r.id)?.job===info.site)
      .sort((a,b)=>b.months-a.months || a.first-b.first || a.id-b.id);
    const n=rows.length;
    start = Math.max(0,Math.min(start,Math.floor((n-1)/size)*size));
    rollTitle.textContent = `${number(n)} ${n===1 ? "builder" : "builders"}`;
    filter.hidden = info.next == null;
    filter.setAttribute("aria-pressed",String(activeOnly));
    const entries = rows.slice(start,start+size);
    const focus = document.activeElement?.dataset?.builder;
    roster.replaceChildren();
    for (const r of entries) {
      const row = el("div","work-name"), heading = el("div","work-line");
      const link = w.byId.has(r.id) || legacyOf(w,r.id) ? personLink(r,r.name) : el("b","",r.name);
      link.dataset.builder = String(r.id);
      heading.append(link,el("span","",`${number(r.months)} mo`));
      row.append(heading,el("div","",credits(r)),el("small","dim",`${date(w,r.first)} – ${date(w,r.last)} · ${r.species}`));
      roster.append(row);
      if (focus===link.dataset.builder) link.focus({preventScroll:true});
    }
    if (!n) roster.append(el("p","dim",activeOnly ? "No credited builders on site." : "Builders appear after their first paid month."));
    pager.hidden = n<=size;
    range.textContent = `${start+1}–${Math.min(n,start+size)} of ${number(n)}`;
    back.disabled = start===0;
    next.disabled = start+size>=n;
  }

  function drawSite(info, complete) {
    const deliveries = worksDeliveryInfo(w);
    const closed = info.status !== "building" && !complete;
    warning.hidden = !closed;
    warning.textContent = ({
      access:"Clear site damage or flooding and reconnect a road to its edge.",
      funds:"The treasury cannot cover the next shift. Restore funds to resume.",
      workers:w.flags.campaign ? "Hiring unemployed residents for two-year terms. Connect homes to the site by road or rail." :
        "Hiring after other employers. Connect homes to the site so job seekers can commute.",
      paused:"Progress is safe. Completed sections stay open. Protection costs §1 a month.",
    })[info.status] || info.reason;
    funding.hidden = facts.hidden = shipping.hidden = expenses.hidden = pace.hidden = complete;
    if (!complete) {
      pause.textContent = info.paused ? "Resume" : "Pause";
      limits.forEach((b,k)=>b.setAttribute("aria-pressed",String(info.budget===WORK_BUDGETS[k])));
      crew.textContent = `${info.workers} / ${info.capacity}`;
      stock.textContent = `${info.materials} / ${info.materialCap}`;
      cost.textContent = money(info.monthly);
      const full = duration(info.remaining,capacityAt(info.budget));
      const section = duration(info.stageTotal-info.stageProgress,capacityAt(info.budget));
      pace.textContent = `With a full crew and steady supplies, about ${info.next===last?"":section+" to open this section and "}${full} to finish.`;
      if (!closed && info.workers && info.workers<info.capacity)
        pace.textContent += ` At current staffing, about ${duration(info.remaining,info.workers)}.`;
      const loads = [];
      if (deliveries.trucks) loads.push(`${deliveries.trucks} ${deliveries.trucks===1?"vehicle":"vehicles"}`);
      if (deliveries.porters) loads.push(`${deliveries.porters} ${deliveries.porters===1?"porter":"porters"}`);
      if (deliveries.delayed) loads.push(`${deliveries.delayed} delayed`);
      // One crate covers four worker-months. After the foundation, show
      // routing advice only below four months of fully staffed reserves.
      shipping.hidden = !deliveries.incoming && (!materialsWanted(w) || info.progress>0 && info.materials>=info.capacity);
      shipping.textContent = deliveries.incoming ? `${deliveries.incoming} ${deliveries.incoming===1?"crate":"crates"} inbound · ${loads.join(" · ")}`
        : `Connect a depot or warehouse by road, or use a producer within ${KNOBS.WALK_GOODS} steps on foot. Shops get priority.`;
      expenses.textContent = `Last month · ${money(info.wages)} wages · ${money(info.supplies)} materials${info.protection ? " · "+money(info.protection)+" protection" : ""}`;
    }
    live.hidden = !info.stage;
    live.textContent = `Open now · ${benefit(info)}`;
    visitors.hidden = !info.stage;
    if (info.stage) {
      const here = (parkRoster(w).get(info.site) || []).filter(({v})=>v.arrive<=w.tick && w.tick<v.leave);
      visits.textContent = `Visitors ${here.length} / ${parkCapacity(w,info.site)}`;
      guests.replaceChildren(...here.map(({c})=>personLink(c)));
    }
    const years = Math.floor(info.elapsed/12), months = info.elapsed%12;
    const elapsed = complete ? "" : [years && years+" yr",months && months+" mo"].filter(Boolean).join(" ");
    if (complete) {
      finalCount ??= Object.keys(info.roll).length;
      const time = [years && years+(years===1?" year":" years"),months && months+(months===1?" month":" months")].filter(Boolean).join(" ");
      live.textContent = `${number(finalCount)} ${finalCount===1?"builder":"builders"} · ${time} in the making`;
    }
    const effort = complete ? ` · ${number(info.total)} worker-months` : ` · ${number(info.progress)} / ${number(info.total)} worker-months`;
    account.textContent = `Founded ${date(w,info.started)}${elapsed?" · "+elapsed:""}${effort} · ${number(info.used)} crates used · ${money(info.spent)} spent plus ${money(KNOBS.COST.greatWork)} foundation`;
  }

  function refresh(isPinned) {
    pinned = isPinned;
    const info = greatWorkInfo(w);
    const complete = info.next == null;
    if (complete) activeOnly=false;
    state.textContent = status[info.status];
    phase.textContent = complete ? "Opened "+date(w,info.opened[last]) : "Next · "+WORK_STAGES[info.next].name;
    count.textContent = `${info.stage}/${last} open`;
    fill.style.width = (complete ? 100 : 100*info.stageProgress/info.stageTotal)+"%";
    total.textContent = complete ? benefit(info) :
      `${number(info.stageProgress)} / ${number(info.stageTotal)} worker-months for this section`;
    preview.hidden = pinned;
    nav.hidden = !pinned;
    pages.forEach((p,i)=>{
      p.hidden = !pinned || i!==page;
      tabs[i].setAttribute("aria-pressed",String(i===page));
    });
    if (!pinned) return;
    if (page===0) drawSite(info,complete);
    if (page===1 && previousStage!==info.stage) {
      previousStage=info.stage;
      history.replaceChildren(el("div","dim","Citywide totals after each opening. Bonuses replace the previous level."),
        milestoneList(w,info,el));
    }
    if (page===2) drawRoll(info);
  }
  return {root,refresh,valid,focus:()=>tabs[page].focus({preventScroll:true})};
}
