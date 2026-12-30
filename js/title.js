// title.js — the title screen and the pause menu. SPEC §11 (the title screen).
//
// One full-window overlay over the map: the owner's painting, the name in
// the sky, a menu across the base and one card for the panels. Continue
// and Save appear once there is a city to return to. It opens at boot, and
// from the game on Esc or the strip's "menu". While it stands the clock is
// stopped (ui.modalOpen() counts it) and the map is not drawn.
//
// OPTIONS holds the cheat. The checkbox is a preference of this browser
// (zoo.pref — never a field of the city) that UNLOCKS a GIVE ME CASH
// button, here and beside the treasury. Every press is an op,
// { kind: "cheat" }: budget.post books it under "cheat", the input log
// records it, the suite replays it — the same law as a zoning drag. The
// Budget tab's ledger says how much of the treasury came that way.
//
// The panels are the new-city dialog's own builders (ui.js foundForm /
// savesPanel), so the N key and the title never drift apart. SAVE and LOAD
// are two doors into that one panel: the name field and the slot list.

import { dateOf } from "./sim/tick.js";
import { KNOBS } from "./sim/rules.js";
import { setupHorns } from "./horns.js";

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const money = (v) => `§${Math.round(v).toLocaleString()}`;

export function createTitle(app) {
  const horns = setupHorns(app);
  const root = document.getElementById("title");
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  let shown = false;
  let panel = null; // null | "new" | "saves" | "options"
  let returnTo = null;
  let bootCity = null; // { name, tick, slot } while the boot-time title stands: what CONTINUE resumes
  let said = null; // the last line a flash routed here while the painting covered #flash

  // ---- the frame: mast, card, bar -------------------------------------------------
  const mast = el("div", "mast");
  const heading = el("h1", "", "Zoo City ");
  heading.append(el("span", "", "2000"));
  mast.append(heading, el("div", "tag", "Where animals live and grow together"));
  const card = el("div", "modalbox wide tcard");
  card.hidden = true;
  const bar = el("div", "tbar");
  const menu = el("nav", "tmenu");
  menu.setAttribute("aria-label", "Main menu");
  const note = el("div", "tnote");
  note.setAttribute("role", "status");
  bar.append(menu, note);
  root.append(mast, card, bar);

  const buttons = {};
  const mk = (id, label, fn) => {
    const b = el("button", "", label);
    b.addEventListener("click", fn);
    menu.append(b);
    buttons[id] = b;
    return b;
  };
  mk("new", "New game", () => showPanel("new"));
  mk("continue", "Continue", () => close());
  mk("load", "Load", () => app.load());
  mk("save", "Save", () => app.save());
  mk("options", "Options", () => showPanel("options"));

  const cityLine = () => {
    const w = app.world;
    return `"${app.cityName}" — ${dateOf(w).label} · ${w.citizens.length.toLocaleString()} animals · ${money(w.cash)}`;
  };

  /** Enable what applies and say what CONTINUE would do. */
  function renderMenu() {
    const inPlay = !!app.entered;
    buttons.continue.hidden = buttons.save.hidden = !inPlay;
    menu.classList.toggle("playing", inPlay);
    buttons.continue.title = "Return to the map (Esc)";
    buttons.load.title = "Open a saved city or import city data";
    buttons.save.title = "Save a named copy of this city";
    for (const b of Object.values(buttons)) b.classList.remove("primary");
    (inPlay ? buttons.continue : buttons.new).classList.add("primary");
    if (!inPlay) note.textContent = "";
    else if (bootCity && bootCity.name === app.cityName && bootCity.tick === app.world.tick) note.textContent = `Continue “${bootCity.slot}” · ${cityLine()}`;
    else note.textContent = cityLine();
  }

  // Keep Tab inside the open menu or form, including after the saves list is rebuilt.
  root.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const items = [...(panel ? card : menu).querySelectorAll("button, input, textarea, select, a[href]")]
      .filter((item) => !item.disabled && item.getClientRects().length);
    const first = items[0], last = items.at(-1);
    if (event.target === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  });

  /** A flash while the painting stands: the bar's note line carries it, and close() re-flashes it on the map. */
  function say(msg) {
    note.textContent = msg;
    said = msg;
  }

  // ---- the panels -----------------------------------------------------------------------
  function backRow() {
    const row = el("div", "btnrow back-row");
    const b = el("button", "", "Back");
    b.title = "Return to the menu (Esc)";
    b.addEventListener("click", hidePanel);
    row.append(b);
    card.append(row);
  }
  function hidePanel() {
    panel = null;
    card.hidden = true;
    card.innerHTML = "";
    root.classList.remove("showing-panel");
    root.setAttribute("aria-label", "Zoo City 2000");
    renderMenu();
    returnTo?.focus({ preventScroll: true });
    returnTo = null;
  }
  function showPanel(which, focus = "list") {
    panel = which;
    // Ctrl+S can reach this panel from a fresh menu before a name field exists.
    if (!app.entered) focus = "list";
    returnTo = which === "saves" ? (focus === "name" ? buttons.save : buttons.load) : buttons[which];
    root.classList.add("showing-panel");
    root.setAttribute("aria-label", { new: "A new city", saves: "Saved cities", options: "Options" }[which]);
    note.textContent = "";
    card.innerHTML = "";
    card.hidden = false;
    if (which === "new") {
      card.append(el("h2", "", "A new city"));
      const seed = app.ui.foundForm(card, close, hidePanel);
      seed.focus();
      seed.select();
    } else if (which === "saves") {
      app.ui.savesPanel(card, close, () => showPanel("saves", focus), focus);
      backRow();
    } else {
      card.append(el("h2", "", "Options"));
      const first = optionsPanel(card);
      backRow();
      first.focus({ preventScroll: true });
    }
  }

  function optionsPanel(box) {
    function setting(id, label, detail, checked, change) {
      const row = el("div", "setting");
      const input = el("input");
      input.type = "checkbox";
      input.id = id;
      input.checked = !!checked;
      input.addEventListener("change", () => change(input.checked));
      const name = el("label", "", label);
      name.htmlFor = id;
      const description = el("div", "note", detail);
      description.id = `${id}Help`;
      input.setAttribute("aria-describedby", description.id);
      row.append(input, name, description);
      box.append(row);
      return input;
    }

    // Display, sound and cheat preferences belong to this browser. Each cash grant
    // and change to the disaster rules is an operation saved with the city.
    const lighting = el("div", "setting lighting");
    const name = el("label", "", "City lighting");
    name.htmlFor = "optDusk";
    const light = el("select");
    light.id = name.htmlFor;
    for (const [value, text] of [["auto","Auto"],["day","Day"],["night","Night"]]) {
      const option = el("option", "", text);
      option.value = value;
      light.append(option);
    }
    light.value = app.light.mode;
    light.addEventListener("change", () => app.setLighting(light.value));
    const info = el("div", "note", "Auto takes 10 minutes of play to go from one sunrise to the next. Press / on the map to switch modes.");
    info.id = "optDuskHelp";
    light.setAttribute("aria-describedby", info.id);
    lighting.append(name, light, info);
    box.append(lighting);
    setting("optMist", "City mist", "Let fog drift over distant rooftops. Map layers always stay clear.",
      app.prefs.get().mist !== false, (on) => { app.prefs.set({ mist:on }); app.renderer.setMist(on); });
    const sound = setting("optHorns", "Traffic horns & sirens",
      horns.available ? "Hear car horns, police sirens and vehicle collisions on visible streets." : "Traffic sounds are unavailable in this browser.",
      horns.enabled, horns.setEnabled);
    sound.disabled = !horns.available;
    const disasters = setting("optNoDisasters", "No disasters",
      app.entered ? "Prevent new disaster events, including fires, floods, heists and recessions." : "Start or load a city to change its disaster settings.",
      app.entered && app.world.events.noDisasters, (on) => app.doOp({ kind: "toggle", key: "noDisasters", value: on }));
    disasters.disabled = !app.entered;

    const amount = money(KNOBS.CHEAT_CASH);
    const cb = setting("optCheat", "Cash cheat",
      `Show a button here and beside the treasury to add ${amount} at a time. The budget records every grant.`,
      app.prefs.get().cheat, (on) => { app.prefs.set({ cheat: on }); app.ui.refresh(); sync(); });
    const give = el("div", "row cash-grant");
    const btn = el("button", "primary", `Give me ${amount}`);
    const now = el("span", "dim", "");
    now.setAttribute("role", "status");
    give.append(btn, now);
    box.append(give);
    function sync() {
      give.hidden = !cb.checked;
      btn.disabled = !app.entered;
      now.textContent = app.entered ? `Treasury ${money(app.world.cash)} · Grants ${money(app.world.ledger.cheat || 0)}` : "Start or load a city first.";
    }
    btn.addEventListener("click", () => { app.cheat(); sync(); });
    sync();
    return light;
  }

  // ---- open / close ----------------------------------------------------------------------
  /** `boot` + the newest slot's name: the boot-time title over what boot found. */
  function open({ boot = false, slot = null } = {}) {
    if (shown) return;
    horns.quiet();
    shown = true;
    said = null;
    bootCity = boot && app.entered ? { name: app.cityName, tick: app.world.tick, slot: slot || "city" } : null;
    if (app.input) app.input.unpin();
    if (app.ui) app.ui.setCost("");
    hidePanel();
    root.hidden = false;
    (app.entered ? buttons.continue : buttons.new).focus({ preventScroll: true });
  }

  function close() {
    if (!shown || !app.entered) return;
    shown = false;
    panel = null;
    returnTo = null;
    card.hidden = true;
    root.hidden = true;
    const same = bootCity && bootCity.name === app.cityName && bootCity.tick === app.world.tick;
    const w = app.world;
    if (said) app.ui.flash(said);
    else if (same && !w.events.choice) app.ui.flash(`Loaded “${bootCity.slot}” from "${app.cityName}" — ${dateOf(w).label}, paused; Space resumes.`);
    bootCity = null;
    said = null;
    document.getElementById("map").focus({ preventScroll: true });
  }

  /** Esc: a panel goes back to the menu; the menu closes when a city is in play. */
  function back() {
    if (panel) hidePanel();
    else if (app.entered) close();
    else say("Choose New game to start a city or Load to open a saved one.");
  }

  return { open, close, back, say, showPanel, isOpen: () => shown };
}
