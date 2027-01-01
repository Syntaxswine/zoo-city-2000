// main.js — boot and the clock. SPEC §1 (cadence), §15 (saves).
//
// THE STEP IS NEVER SCALED, ONLY THE NUMBER OF STEPS: real time accumulates
// and whole ticks are stepped — speed 1 = one tick per 1.5 s, ×3, ×10, pause;
// catch-up is capped at 3 ticks a frame so a background tab does not lurch.
// The rAF loop draws every frame. Named slots live under zoo.slot:<city>:<id>,
// indexed by zoo.slots:<city>; one autosave per city is overwritten every 12
// ticks, on pagehide and on hide. Old checkpoint/autosave keys are migrated
// without deletion. `zoo.last` remembers which city's newest slot to reopen.
// A loaded or resumed city opens PAUSED (its speed kept in
// zoo.meta:<name>) so a month cannot pass before the panel is read.
// The title screen (title.js) stands over whatever boot found — CONTINUE
// drops it; NEW GAME / LOAD / SAVE / OPTIONS are its buttons — and comes
// back on Esc. `zoo.pref` is this browser's preferences (the cheat switch,
// and which dispatches you have read), never part of a city: the cheat's
// button posts an op because it changes the city; being caught up on the news
// changes nothing, so it is a preference and the sim never hears of it.

import { createCity } from "./sim/world.js";
import { canExpand, expandedCity } from "./sim/expand.js";
import { fitCamera, restoreCamera, zoomCamera } from "./iso/zoom.js";
import { tick, dateOf } from "./sim/tick.js";
import { apply, undo } from "./sim/ops.js";
import { save, load, exportSlot } from "./sim/save.js";
import { computeFields, recountRosters } from "./sim/fields.js";
import { art } from "./art/index.js";
import { toScreen, HALF_H } from "./iso/iso.js";
import { orientCamera, viewTile } from "./iso/rotation.js";
import { createRenderer } from "./render.js";
import { createDaylight } from "./daylight.js";
import { createWalkers } from "./walkers.js";
import { createInput } from "./input.js";
import { createUI } from "./ui.js";
import { createPalette } from "./palette.js";
import { manageDialogs } from "./controls.js";
import { createTitle } from "./title.js";
import { createNews } from "./news.js";
import { pinAndCentre } from "./person-link.js";
import { installPeople } from "./people.js";
import { KNOBS } from "./sim/rules.js";
import { listSlots, listAllSlots, writeSlot, readSlot, deleteSlot, bytesUsed, migrate } from "./slots.js";

const TICK_SECONDS = KNOBS.MONTH_SECONDS;
const SPEEDS = [1, 3, 10];
const MAX_CATCHUP = 3;
const AUTOSAVE_EVERY = 12;
const OVERLAYS = ["off", "lv", "pol", "crime", "dread", "use", "access", "score", "watch", "knowledge", "culture", "health", "water", "power"];
const META = (name) => `zoo.meta:${name}`;
const LAST = "zoo.last";
const PREF = "zoo.pref"; // UI preferences (the cheat switch, the news read marks) — this browser's, never the city's
const STORAGE_BUDGET = 5 * 1024 * 1024; // localStorage's usual floor; the menu labels this an estimate

const canvas = document.getElementById("map");
const app = {
  world: null,
  cityName: "",
  camera: { x: 0, y: 0, zoom: 1, turns: 0 },
  speed: 1,
  paused: false,
  overlays: "off",
  layers: OVERLAYS,
  art,
  renderer: null,
  walkers: null,
  input: null,
  ui: null,
  title: null,
  news: null,
  entered: false, // a city is in play behind the title (founded, loaded or resumed): CONTINUE, SAVE and the autosave need one
  acc: 0,
  sinceSave: 0,
  unsavedExport: null,
  storageWarning: null,
};

// ---- storage (guarded: private windows throw) ---------------------------------
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); return true; } catch { return false; } },
  keys() { try { return Object.keys(localStorage); } catch { return []; } },
};

// ---- preferences and the cheat ---------------------------------------------------
// zoo.pref is the browser's, not the city's: the cheat switch unlocks a
// button; each press is an op the city records (SPEC §8, §11).
app.prefs = {
  get() { try { return JSON.parse(store.get(PREF) || "{}") || {}; } catch { return {}; } },
  set(patch) { const p = { ...app.prefs.get(), ...patch }; store.set(PREF, JSON.stringify(p)); return p; },
};
installPeople(app);
app.cheat = () => {
  if (!app.prefs.get().cheat) { app.ui.flash("Cheats are off — Options (Esc) turns them on."); return { ok: false }; }
  const res = app.doOp({ kind: "cheat", amount: KNOBS.CHEAT_CASH });
  if (res.ok) app.ui.flash(`§${res.amount.toLocaleString()} of cheat money booked — the ledger says so.${res.notice ? ` ${res.notice}` : ""}`);
  return res;
};

// ---- world lifecycle -------------------------------------------------------------
function centreOn(tx, ty) {
  const [sx, sy] = toScreen(...viewTile(app.world, tx, ty, app.camera.turns));
  app.camera.x = sx;
  app.camera.y = sy + HALF_H;
}

/** One citizen-link action for News and every future named surface. */
app.pinCitizen = (id) => {
  return pinAndCentre(app, id);
};

function adopt(world, name, { paused = false, expanded = false } = {}) {
  app.stopFollowing();
  if (expanded) orientCamera(app.camera, app.world, app.camera.turns, world);
  else {
    restoreCamera(app.camera);
    app.camera.turns = 0;
  }
  app.world = world;
  app.cityName = name;
  app.entered = true;
  app.acc = 0;
  app.sinceSave = 0;
  app.paused = paused;
  // A found city has no derived fields until its first month (roadDist, LV,
  // pollution are rebuilt at tick step 1) — the first hover card a new mayor
  // read said "LV 0 road 0" for a tile beside the road. Compute them now; they
  // are derived, never saved, never hashed, and the tick recomputes them.
  if (!world.last) { computeFields(world); recountRosters(world); }
  if (app.renderer) app.renderer.setWorld(world);
  if (app.walkers) app.walkers.setWorld(world);
  if (!expanded) app.overlays = "off";
  app.input?.resetForCity({ keepTool: expanded });
  if (!expanded) app.palette?.showAll();
  if (app.ui) app.ui.setWorld();
  // Look into the city from the edge road. On a narrow map (or when a
  // previous city left the camera zoomed in), keep the junction on screen.
  const inX = Math.sign(world.w / 2 - world.start.tx);
  const inY = Math.sign(world.h / 2 - world.start.ty);
  const step = Math.min(6, canvas.width / (230 * app.camera.zoom), canvas.height / (120 * app.camera.zoom));
  if (!expanded) centreOn(world.start.tx + step * inX, world.start.ty + step * inY);
  if (app.walkers) app.walkers.notify();
  if (world.events.choice) { app.paused = true; app.ui.showChoice(); }
  store.set(LAST, name);
  document.title = `ZOO CITY 2000 — ${name}`;
}

function unusedName(base) {
  const names = new Set(app.slots().map(slot => slot.city));
  let name = base;
  for (let n = 2; names.has(name); n++) name = `${base} ${n}`;
  return name;
}

app.newCity = ({ seed, noDisasters, campaign = false, size }) => {
  const world = createCity({ seed, campaign, size });
  if (noDisasters) apply(world, { kind: "toggle", key: "noDisasters", value: true });
  // Playing the same seed at another size must not replace an old autosave.
  adopt(world, unusedName(world.seed));
  // A farm needs a road TOUCHING it, not a road joined to the town's — the machine never checks the connection, so the words must not promise one.
  app.ui.flash(campaign ? "Start with a farm on the riverbank beside a road, then zone homes." : "Drag near the starting road to zone your first homes.");
};

// Save under a fresh city name before switching worlds. Near the browser
// quota a failed write must leave both the old saves and live city intact.
app.expandMap = () => {
  if (!canExpand(app.world)) return false;
  const name = unusedName(`Greater ${app.cityName}`);
  const world = expandedCity(app.world);
  const json = save(world, { compact: true });
  const result = writeSlot(store, name, "Autosave", json, "auto");
  if (!result.ok) {
    app.ui.flash(`Couldn’t save the larger copy. ${result.reason}. Your city is unchanged.`);
    return false;
  }
  adopt(world, name, { paused: true, expanded: true });
  app.input.syncCamera();
  rememberSave(name, json, result, true);
  app.ui.flash(`${name} · ${world.w} × ${world.h} · Saved and paused. Your original saves are unchanged.`);
  return true;
};

app.doOp = (op) => {
  const res = apply(app.world, op);
  if (res.ok) {
    app.renderer.invalidate();
    app.walkers.notify();
    app.ui.refresh();
    if (res.notices?.length) app.ui.flash(res.notices.join(" "));
    // ops.js reports what a tile op did to people and chalk: a road over
    // empty zoned lots unzones them (no refund; Backspace undoes), and a bulldoze
    // that turns animals out is not undoable (undo restores tiles, never people).
    const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
    if (res.evicts) app.ui.flash(`Bulldozed ${n(res.evicts, "lot", "lots")} with animals in ${res.evicts === 1 ? "it" : "them"} — they must move or find work again; this cannot be undone.`);
    else if (res.replaced) app.ui.flash(`Road laid over ${n(res.replaced, "zoned lot", "zoned lots")} — the zoning is gone, no refund (Backspace undoes).`);
  } else if (res.reason && res.reason !== "nothing to do") {
    app.ui.flash(res.reason === "insufficient funds" ? `§${res.cost.toLocaleString()} — cannot afford` : res.reason);
  }
  return res;
};

app.undo = () => {
  const r = undo(app.world);
  if (r.ok) { app.renderer.invalidate(); app.walkers.notify(); app.ui.refresh(); app.ui.flash("Undone and refunded."); }
  else app.ui.flash(r.reason === "nothing to undo" ? "Nothing to undo (a bulldoze that turned animals out, a police action or a governance change cannot be undone, and each clears the stack)." : r.reason || "Nothing to undo.");
};

function rememberSave(name, json, result, manual) {
  if (result.ok) {
    store.set(META(name), JSON.stringify({ speed: app.speed, paused: app.paused, at: Date.now() }));
    store.set(LAST, name);
    if (manual) {
      app.unsavedExport = null;
      app.sinceSave = 0;
    }
  } else {
    // A quota failure must not strand the city in memory: the saves panel
    // immediately exposes exactly this JSON for copying somewhere safe.
    app.unsavedExport = exportSlot(json);
  }
  return { ...result, json: result.ok ? json : app.unsavedExport };
}

/** Write a named manual slot for the current city, or replace one by id. */
app.saveAs = (slotName, replaceId = null) => {
  const json = app.exportText({ compact: true });
  return rememberSave(app.cityName, json, writeSlot(store, app.cityName, slotName, json, "manual", replaceId), true);
};

/** S opens the named-save panel. The clock calls the same entry point with auto=true. */
app.save = (name = app.cityName, quiet = false, auto = false) => {
  if (!auto) {
    app.title.open();
    app.title.showPanel("saves", "name");
    return { ok: true, panel: true };
  }
  const json = app.exportText({ compact: true });
  const result = rememberSave(name, json, writeSlot(store, name, "Autosave", json, "auto"), false);
  if (!quiet && !result.ok) app.ui.flash(`Autosave failed: ${result.reason}. Open SAVE to copy the city JSON.`);
  return result;
};

/** Adopt a saved city paused, at its saved speed. `what` names the slot for the flash. */
function adoptSaved(json, name, what) {
  const world = load(json);
  const meta = (() => { try { return JSON.parse(store.get(META(name)) || "null"); } catch { return null; } })();
  if (meta && SPEEDS.includes(meta.speed)) app.speed = meta.speed;
  adopt(world, name, { paused: true });
  if (!world.events.choice) app.ui.flash(`${what} "${name}" — ${dateOf(world).label}, paused; Space resumes.`);
  return true;
}

/** L opens the same saves panel as S, focused on its list. */
app.load = () => {
  app.title.open();
  app.title.showPanel("saves", "list");
  return true;
};

app.slots = (city = null) => city == null ? listAllSlots(store) : listSlots(store, city);
app.slotText = (city, id) => exportSlot(readSlot(store, city, id)?.json || "");
app.storageUsage = () => ({ used: bytesUsed(store), limit: STORAGE_BUDGET });
app.loadSlot = (city, id) => {
  const slot = readSlot(store, city, id);
  if (!slot) { app.ui.flash("That save no longer exists."); return false; }
  try { return adoptSaved(slot.json, city, `Loaded “${slot.name}” from`); }
  catch (e) { app.ui.flash(`Load failed: ${e.message}`); return false; }
};
app.deleteSlot = (city, id) => deleteSlot(store, city, id);
app.exportText = options => save(app.world, options);
app.importText = (text) => {
  const world = load(text.trim());
  const name = `${world.seed}-import`;
  adopt(world, name);
  app.ui.flash(`Imported as "${name}".`);
};

// ---- clock ------------------------------------------------------------------------------
// The speed keys only set the speed; they never resume a pause (a paused
// game stays paused until Space / the pause button — the clock says so).
app.setSpeed = (dir) => {
  const i = SPEEDS.indexOf(app.speed);
  const progress = app.acc * app.speed;
  app.speed = SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, i + dir))];
  app.ui.refresh();
  app.acc = progress / app.speed;
  if (app.paused) app.ui.flash(`Speed ×${app.speed} — still paused; Space resumes.`);
};
app.togglePause = () => {
  if (app.world.events.choice) { app.ui.showChoice(); return; }
  app.paused = !app.paused;
  app.ui.refresh();
};
app.resume = () => { app.paused = false; app.ui.refresh(); };
app.cycleOverlay = () => app.setOverlay(OVERLAYS[(OVERLAYS.indexOf(app.overlays) + 1) % OVERLAYS.length]);
app.setOverlay = (id) => {
  if (!OVERLAYS.includes(id)) return;
  app.overlays = id;
  app.ui.overrideCoverage();
  app.ui.refresh();
  // The two utility layers have a persistent key in place of a flash.
  app.ui.flashLayer({
    off: "Map layers off",
    lv: "Land value rises from pale to deep green.",
    pol: "Darker brown marks heavier pollution.",
    crime: "Red marks crime, blue marks police cover and a ring marks an open case.",
    dread: "Wine marks the smell that herbivores avoid.",
    use: "Rust admits predators, teal admits prey. Species colours blend where groups overlap.",
    access: `Overlay: road access and footpaths · Sand to violet marks 1–${KNOBS.ROAD_REACH} tiles. Rust marks an unserved site.`,
    score: "Blue lots favour growth. Red lots are at risk of decay.",
    watch: "Overlay: camera cover — blue marks coverage. Each ring is a camera.",
    knowledge: "Light blue marks library reach and dark blue marks university reach.",
    culture: "Light copper marks gallery reach and deep copper marks amphitheater reach.",
    health: "Teal marks doctors, blue marks hospitals. Red homes have no citywide medical service."
  }[id]);
};
// Lighting belongs to the browser. Keep the old boolean for callers that
// explicitly request a fixed view, and keep all phases out of city saves.
app.setLighting = mode => {
  app.light.setMode(mode);
  app.prefs.set({ lighting:app.light.mode, dusk:app.light.sky.night >= .5 });
  app.renderer.setSky(app.light.sky);
  app.ui.refreshLighting();
};
app.setDusk = on => app.setLighting(on ? "night" : "day");
app.toggleDusk = () => {
  app.setLighting(app.light.next);
  app.ui.flash({
    auto:"Automatic lighting · One full day every 10 minutes of play.",
    night:"Night · Press / for daylight.",
    day:"Daylight · Press / to resume automatic lighting."
  }[app.light.mode]);
};
function cameraChanged() {
  if (app.camera.fit) {
    app.stopFollowing();
    app.ui.dismissDrawers();
    app.input.resetGesture();
  }
  app.input.syncCamera();
  if (!app.camera.fit) app.input.refreshCost();
  app.ui.refresh();
}
app.zoomAt = (dir, sx, sy) => {
  if (zoomCamera(app.camera, dir, canvas.clientWidth, canvas.clientHeight, sx, sy, app.world)) cameraChanged();
};
app.rotate = dir => {
  const camera = app.camera;
  const turns = dir === 0 ? 0 : (camera.turns + dir) & 3;
  if (turns === camera.turns) return;
  app.input.resetGesture();
  orientCamera(camera, app.world, turns);
  app.ui.dismissDrawers();
  cameraChanged();
};
app.toggleFit = () => {
  if (!restoreCamera(app.camera)) fitCamera(app.camera, app.world, canvas.clientWidth, canvas.clientHeight);
  cameraChanged();
};
app.visitTile = (tx, ty) => {
  if (!restoreCamera(app.camera)) return;
  centreOn(tx, ty);
  app.camera.zoom = 1;
  cameraChanged();
};

function stepTick() {
  const campaign=app.world.flags.campaign;
  const alreadyWon=campaign?.victory;
  const { notices } = tick(app.world);
  const won=!!campaign?.victory && !alreadyWon;
  app.renderer.invalidate();
  app.walkers.notify();
  app.ui.onTick(notices,won);
  if (app.world.events.choice) { app.paused = true; app.ui.showChoice(); }
  if (++app.sinceSave >= AUTOSAVE_EVERY || won) {
    const result = app.save(app.cityName, !won, true);
    if (result.ok) app.sinceSave = 0;
  }
}

/** Console / verifier hook: step n whole months now (the same path the clock uses). */
app.advance = (n = 1) => { for (let k = 0; k < n; k++) stepTick(); return app.world.tick; };

function clampCamera() {
  const w = app.world;
  if (app.camera.fit) {
    fitCamera(app.camera, w, canvas.clientWidth, canvas.clientHeight);
    return;
  }
  const [minX] = toScreen(0, w.h);
  const [maxX] = toScreen(w.w, 0);
  const maxY = toScreen(w.w, w.h)[1];
  app.camera.x = Math.max(minX, Math.min(maxX, app.camera.x));
  app.camera.y = Math.max(0, Math.min(maxY, app.camera.y));
}

let last = performance.now();
let hoverAt = 0;
let frameFaults = 0; // one throw used to end the game — see `frame` below

/**
 * ONE BAD FRAME MUST NOT END THE GAME. `requestAnimationFrame(frame)` is the
 * last line of the loop, so anything that threw above it — a card that read a
 * table row it did not have, a sprite that came back undefined — stopped the
 * loop for good: no ticks, no drawing, no input. It reads to a player as a
 * hang with nothing in the window to explain it, and it cost the owner a
 * session (a hover on a lot they had just zoned; handoff §23).
 *
 * So the body is guarded and the loop always reschedules. The fault is NOT
 * swallowed: the first few go to the console with their stack, and the player
 * is told once that the panel stumbled, so a real bug is still loud — it is
 * simply no longer fatal. The suite, not this catch, is what keeps the card
 * honest (check.mjs Part U' runs the real one over every tile state).
 */
function frame(now) {
  try {
    frameBody(now);
  } catch (e) {
    frameFaults++;
    if (frameFaults <= 5) console.error(`frame ${frameFaults}:`, e);
    if (frameFaults === 1 && app.ui) app.ui.flash("Something in the panel stumbled — the game keeps running; the console has it.");
  }
  requestAnimationFrame(frame);
}

function frameBody(now) {
  const elapsed = Math.max(0, (now - last) / 1000);
  const dt = Math.min(0.25, elapsed);
  last = now;
  if (!app.paused && !app.ui.modalOpen()) {
    app.acc += dt;
    const step = TICK_SECONDS / app.speed;
    let n = 0;
    while (app.acc >= step && n < MAX_CATCHUP && !app.paused && !app.ui.modalOpen()) { app.acc -= step; stepTick(); n++; }
    if (n === MAX_CATCHUP) app.acc = 0;
  }
  app.input.update(dt);
  clampCamera();
  app.input.syncCamera(); // a clamp/zoom can move the world tile under a still Inspect cursor
  if (!app.title.isOpen()) { // the painting covers the map; nothing to draw under it
    const wdt = app.paused || app.ui.modalOpen() ? 0 : dt * Math.min(app.speed, 3);
    app.walkers.update(wdt, app.renderer.viewportTiles(), app.acc * app.speed);
    app.updateFollowing(!app.paused && !app.ui.modalOpen() ? dt : 0);
    clampCamera();
    app.input.syncCamera();
    const playing = !app.paused && !app.ui.modalOpen() && !document.hidden;
    const ambientDt = playing ? dt * Math.min(app.speed, 1.6) : 0;
    // Count actual visible play time, independent of month speed and
    // the catch-up cap used for simulation ticks and vehicle motion.
    if (playing) {
      const phase = app.light.sky.phase;
      app.light.advance(elapsed);
      app.renderer.setSky(app.light.sky);
      if (phase !== app.light.sky.phase) app.ui.refreshLighting();
    }
    app.renderer.draw(app.camera, app.input.hover(), app.walkers, app.overlays, dt, app.ui.coverageTool, ambientDt, app.acc * app.speed / TICK_SECONDS);
    app.ui.positionAtlas();
    if (now - hoverAt > 90) { hoverAt = now; app.ui.updateHover(app.input.hoverInfo()); }
  }
}

// ---- boot ----------------------------------------------------------------------------------
function boot() {
  const migration = migrate(store);
  if (!migration.ok) app.storageWarning = `Legacy saves could not be copied: ${migration.reason}. They remain available directly below.`;
  const lastName = store.get(LAST);
  let slot = null;
  let what = null; // the named slot the title's CONTINUE names
  if (lastName) {
    const newest = listSlots(store, lastName)[0];
    if (newest) {
      slot = readSlot(store, lastName, newest.id);
      what = newest.name;
    }
  }
  let world = null;
  let name = lastName || "zoo";
  let resumed = false;
  if (slot) { try { world = load(slot.json); resumed = true; } catch { world = null; } }
  if (!world) { name = "zoo"; world = createCity({ seed: name }); }
  app.world = world;
  app.cityName = name;
  app.renderer = createRenderer(canvas, world, art);
  app.light = createDaylight(app.prefs.get());
  app.renderer.setSky(app.light.sky);
  app.walkers = createWalkers(world);
  app.ui = createUI(app);
  app.news = createNews(app); // after the UI: its close() refreshes the badge on the strip
  app.input = createInput(canvas, app);
  app.palette = createPalette(app);
  app.renderer.resize(); // the canvas measures its real box after the left remote is populated
  app.renderer.setMist(app.prefs.get().mist !== false);
  app.title = createTitle(app);
  if (resumed) {
    const meta = (() => { try { return JSON.parse(store.get(META(name)) || "null"); } catch { return null; } })();
    if (meta && SPEEDS.includes(meta.speed)) app.speed = meta.speed;
    adopt(world, name, { paused: true });
  } else {
    // A fresh default map behind the title, not in play until NEW GAME founds
    // one: CONTINUE and SAVE stay off, and no autosave of an untouched map
    // can shadow a real city.
    adopt(world, name);
    app.entered = false;
  }
  // The title stands over whatever boot found; its CONTINUE names the slot
  // and flashes the "paused; Space resumes" line when the map is actually seen.
  app.title.open({ boot: true, slot: what });
  manageDialogs();
  const autosave = () => { if (app.entered) app.save(app.cityName, true, true); };
  window.addEventListener("resize", () => app.renderer.resize());
  window.addEventListener("pagehide", autosave);
  document.addEventListener("visibilitychange", () => {
    last = performance.now();
    if (document.hidden) autosave();
  });
  requestAnimationFrame((t) => { last = t; frame(t); });
}

boot();
window.zoo = app; // for the console and the verifier
