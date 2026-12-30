// Interface line art, shared by the clock, map controls and city reports.
const paths = {
  tree: "M12 22v-9m0 4-4-4m4 2 4-4M8 22h8M8 18a5 5 0 0 1-2-9 6 6 0 0 1 12 0 5 5 0 0 1-2 9",
  bench: "M4 5h16v6H4zM7 11v3m10-3v3M2 14h20v3H2zM6 17l-1 4m13-4 1 4",
  menu: "M4 6h16M4 12h16M4 18h16",
  save: "M4 3h13l4 4v14H3V3h1M7 3v6h9V3M7 21v-8h10v8",
  news: "M5 19V4h16v15q0 2-2 2H5q-3 0-3-3V8h3M9 8h8M9 12h3v5H9zM15 12h2m-2 4h2",
  build: "m3 21 10-10 2 2L5 23zM8 6l4-4 9 9-4 4-4-4-2 2-3-3 2-2z",
  reports: "M4 3h16v18H4zM8 16v-3m4 3V7m4 9v-6",
  density: "M3 20h18M5 20v-8h4v8m1-12h4v12m1 0V4h4v16",
  use: "M2 19v-2q0-5 6-5t6 5v2zM11 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0m5 5q6 0 6 6v1h-5m-2-9a3 3 0 1 0 0-6",
  undo: "M10 5 4 11l6 6M4 11h9q7 0 7 7v1",
  layers: "M2 8 12 3l10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5",
  dusk: "M19 16A9 9 0 0 1 8 4a9 9 0 1 0 12 12zM18 3v6m-3-3h6",
  daylight: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  dawn: "M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M12 8V2m-3 3 3-3 3 3M3 9l2 2m14 0 2-2",
  sunset: "M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M12 2v6m-3-3 3 3 3-3M3 9l2 2m14 0 2-2",
  plus: "M5 12h14M12 5v14", minus: "M5 12h14",
  fit: "M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M4 12l8-4 8 4-8 4z",
  rotateLeft: "M3 4v6h6M3.5 10A9 9 0 1 1 5 18",
  rotateRight: "M21 4v6h-6m5.5 0A9 9 0 1 0 19 18",
  compass: "M12 2L19 20 12 16 5 20Z",
  slower: "M12 6 6 12l6 6m6-12-6 6 6 6", faster: "m6 6 6 6-6 6m6-12 6 6-6 6",
  pause: "M7 5h3v14H7zM14 5h3v14h-3z", play: "M6 4v16l13-8z",
  cash: "M2 5h20v14H2zM8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M5 12h.2M19 12h.2",
  net: "M3 4v16h18M6 15l5-5 3 3 7-8M15 5h6v6",
  people: "M9 7A3 3 0 1 1 3 7A3 3 0 1 1 9 7M2 19q0-7 5-7m8-4a3 3 0 1 1 6 0m-4 4q5 0 5 7M7 21v-2q0-4 5-4t5 4v2zM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  approval: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M8 14q4 6 8 0M9 9v1m6-1v1",
  index: "M3 12l6-7 6 7-6 7zM9 12l6-7 6 7-6 7z",
  keys: "M2 5h20v14H2zM6 9h.2m3.8 0h.2m3.8 0h.2m3.8 0h.2M6 12h.2m3.8 0h.2m3.8 0h.2m3.8 0h.2M8 15h8",
};

export function icon(name) {
  const node = document.createElement("span");
  node.className = "symbol";
  node.setAttribute("aria-hidden", "true");
  node.innerHTML = `<svg viewBox="0 0 24 24" fill="${name === "pause" || name === "play" ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`;
  return node;
}

// Both sidebars can be put away. When the map is narrow they share space
// with it as drawers, so a tool selection can return the whole map to touch.
export function createDrawers(app) {
  const byId = id => document.getElementById(id);
  const report = byId("panel"), build = byId("palette");
  const buttons = [byId("btnBuild"), byId("btnReports")];
  const narrow = window.matchMedia("(max-width: 999px)");
  const compact = window.matchMedia("(max-width: 719px)");
  function show(panel, visible) {
    const button = buttons[panel === build ? 0 : 1];
    panel.hidden = !visible;
    button.setAttribute("aria-expanded", String(visible));
  }
  function layout() {
    show(report, !narrow.matches);
    show(build, !compact.matches);
  }
  function dismiss() {
    if (narrow.matches) show(report, false);
    if (compact.matches) show(build, false);
  }
  function open(panel) {
    if (compact.matches) dismiss();
    show(panel, true);
  }
  function escape() {
    const openDrawer = narrow.matches && !report.hidden || compact.matches && !build.hidden;
    if (openDrawer) dismiss();
    return openDrawer;
  }
  for (const [index, panel] of [build, report].entries()) {
    buttons[index].addEventListener("click", () => panel.hidden ? open(panel) : show(panel, false));
  }
  for (const mq of [narrow, compact]) mq.addEventListener("change", layout);
  build.addEventListener("tool-picked", dismiss);
  byId("map").addEventListener("pointerdown", e => {
    // Tapping the map behind a drawer dismisses it without spending money.
    if (escape()) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  byId("clearPin").addEventListener("click", () => {
    app.input.unpin();
    app.ui.updateHover(app.input.hoverInfo());
    byId("map").focus({ preventScroll: true });
  });
  layout();
  return { dismiss, escape, reports: () => open(report) };
}

// Only the foremost dialog is interactive. A save can resume at an event
// choice behind the title, so restoring focus must respect the stacking order.
export function manageDialogs() {
  const game = document.getElementById("game");
  const dialogs = ["title", "shortcuts", "news", "newcity", "choice"].map(id => document.getElementById(id));
  function sync() {
    const top = dialogs.find(d => !d.hidden);
    game.inert = !!top;
    for (const dialog of dialogs) dialog.inert = !dialog.hidden && dialog !== top;
    if (top && !top.contains(document.activeElement)) {
      const target = top.id === "news" ? top : top.querySelector("input:not(:disabled),button:not(:disabled)");
      target?.focus({ preventScroll: true });
    } else if (!top && document.activeElement === document.body) {
      document.getElementById("map").focus({ preventScroll: true });
    }
  }
  const observer = new MutationObserver(sync);
  for (const dialog of dialogs) observer.observe(dialog, { attributes: true, attributeFilter: ["hidden"] });
  sync();
}
