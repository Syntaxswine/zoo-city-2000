// The overview uses the map's projection. Its paper spans the whole world
// rectangle, including the half-tile at each edge of the isometric diamond.
import { TERRAIN, SURFACE, CIVIC, ZONE, isWaterGarden, civicAnchorOf } from "./sim/world.js";
import { HALF_W, HALF_H, toScreen, toWorld } from "./iso/iso.js";
import { restoreCamera } from "./iso/zoom.js";
import { viewTile } from "./iso/rotation.js";
import { outsideMarkers, drawGate } from "./goods-overlay.js";
import { isPavedGround } from "./sim/sidewalk.js";

function shade(w, i) {
  if (w.burning[i]) return 0xdb382a;
  if (w.elevated[i]) return w.elevated[i] === 2 ? 0xffce6e : 0x165753;
  if (w.road[i]) return 0xfbf0cc;
  if (w.footpath[i]) return isPavedGround(w,i) ? 0xdfc595 : 0xc68a49;
  if (w.rail[i] || w.wall[i]) return 0x3d433c;
  if (w.terrain[i] === TERRAIN.WATER || w.flooded[i]) return 0x4b929e;
  if (w.civic[i] === CIVIC.GREAT_WORK || w.civic[i]===CIVIC.GREAT_WORK_PART) {
    const p=w.civic[i]===CIVIC.GREAT_WORK ? 0 : w.civicSize[i];
    const x=Math.abs(p%13-6), y=Math.abs(Math.floor(p/13)-6);
    if (x===6 || y===6) return 0x593d29;
    if (x<=1 && y<=1) return w.greatWork.stage===6 ? 0xffefbb : 0x654132;
    if (x<=1 || y<=1) return 0xf1bd65;
    return w.greatWork.stage>=2 ? 0x226b5c : 0xb07749;
  }
  if (w.civic[i] && isWaterGarden(w.civic[civicAnchorOf(w,i)])) return 0x4b929e;
  if (w.civic[i]) return w.civic[i] <= CIVIC.LARGE_PARK_PART ? 0x377658 : 0x864e43;
  if (w.zone[i] === ZONE.R) return 0x38624a;
  if (w.zone[i] === ZONE.C) return 0x335a86;
  if (w.zone[i] === ZONE.I) return 0xce8433;
  if (w.terrain[i] === TERRAIN.TREE) return 0x698855;
  if (w.surface[i] === SURFACE.DIRT) return 0xb18a5f;
  if (w.surface[i] === SURFACE.CONCRETE) return 0xb5b2a7;
  return 0xacb870;
}

export function createAtlas(app) {
  const mini = document.getElementById("mini");
  const frame = document.getElementById("viewFrame");
  const map = document.getElementById("map");
  const atlas = document.getElementById("atlas");
  const raster = document.createElement("canvas");
  const ctx = raster.getContext("2d");
  let pixels;
  const margins = document.getElementById("margins");
  const survey = document.getElementById("survey");
  const rose = margins.firstElementChild;
  const links = document.createElement("div");
  links.className = "outside-links";
  const gates = ["road", "rail"].map((name, k) => {
    const button = document.createElement("button");
    button.type = "button";
    const sign = document.createElement("canvas");
    sign.width = sign.height = 44;
    sign.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    button.append(sign, label);
    links.append(button);
    button.addEventListener("click", () => {
      const mark = outsideMarkers(app.world)[k];
      if (mark.i < 0) return;
      visit(mark.i);
      app.ui.dismissDrawers();
      map.focus({ preventScroll: true });
    });
    return { name, button, sign, label };
  });
  atlas.after(links);

  function visit(i) {
    const w = app.world;
    jump(...viewTile(w, i % w.w + .5, Math.floor(i / w.w) + .5, app.camera.turns, 0));
  }
  // The small world raster is rebuilt on a month or edit. Panning only
  // moves the view frame, and never redraws the isometric sprites.
  function paint() {
    const w = app.world;
    // One canvas upload per edit or month, even at 16,384 tiles.
    if (!pixels || raster.width !== w.w || raster.height !== w.h) {
      raster.width = w.w;
      raster.height = w.h;
      pixels = ctx.createImageData(w.w, w.h);
    }
    const { data } = pixels;
    const turns = app.camera.turns;
    for (let i = 0; i < w.w * w.h; i++) {
      const rgb = shade(w, i);
      const [x,y] = viewTile(w, i % w.w, Math.floor(i / w.w), turns);
      const p = (y * w.w + x) * 4;
      data[p] = rgb >> 16;
      data[p + 1] = (rgb >> 8) & 255;
      data[p + 2] = rgb & 255;
      data[p + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    const paper = mini.getContext("2d");
    const k = mini.width / (w.w + w.h);
    paper.resetTransform();
    paper.clearRect(0, 0, mini.width, mini.height);
    paper.imageSmoothingEnabled = false;
    paper.setTransform(k, k / 2, -k, k / 2, k * w.h, 0);
    paper.drawImage(raster, 0, 0);
    outsideMarkers(w).forEach((mark, n) => {
      const gate = gates[n], { button, label, sign, name } = gate;
      button.hidden = !(mark.i >= 0);
      if (button.hidden) return;
      const x = mark.i % w.w, y = Math.floor(mark.i / w.w);
      const [u,v] = viewTile(w, x, y, turns);
      // Inset signs just enough to clear the crop at each corner.
      gate.x = Math.max(23, Math.min(mini.width - 23, (u-v+w.h)*k));
      gate.y = Math.max(23, Math.min(mini.height - 23, (u+v+1)*k/2));
      gate.i = mark.i;
      drawGate(paper, mark, gate.x, gate.y, 18);
      const small = sign.getContext("2d");
      small.clearRect(0,0,44,44);
      drawGate(small, mark, 22,22,17);
      label.textContent = `Outside ${name}`;
      const title = `Go to outside ${name} at (${x}, ${y})${mark.missing ? " · Needs " + name : ""}`;
      button.title = title;
      button.setAttribute("aria-label", title);
      button.classList.toggle("missing", mark.missing);
    });
    position();
  }

  let previous = "";
  function position() {
    const { camera: c, world: w } = app;
    const stamp = [c.x, c.y, c.turns, c.zoom, c.fit?.x, c.fit?.y, c.fit?.zoom, map.width, map.height, w.w, w.h].join("/");
    if (stamp === previous) return;
    previous = stamp;
    rose.style.transform = "rotate(" + (c.turns || 0) * 90 + "deg)";
    const pct = 100 / (w.w + w.h);
    frame.hidden = !!c.fit;
    frame.style.left = (c.x / HALF_W + w.h) * pct + "%";
    frame.style.top = c.y / HALF_H * pct + "%";
    frame.style.width = (map.width / c.zoom / HALF_W) * pct + "%";
    frame.style.height = (map.height / c.zoom / HALF_H) * pct + "%";

    // Cartographic hatching on the paper outside the playable diamond.
    // Keep the rose clear of the city, even when a tall building is at its edge.
    const width = map.width, height = map.height;
    const x = Math.round(width / 2 - c.x * c.zoom);
    const y = Math.round(height / 2 - c.y * c.zoom);
    const east = w.w * HALF_H * c.zoom, west = w.h * HALF_H * c.zoom;
    const point = (u, v) => `${u}px ${v}px`;
    const boundary = [point(x,y), point(x + 2*east,y + east), point(x + 2*(east-west),y + east + west), point(x - 2*west,y + west)];
    // Move the minimap's viewport marker onto the full-size survey.
    // Clip to the diamond when the old view straddles the map edge.
    if (c.fit) {
      survey.style.clipPath = `polygon(${boundary.join(",")})`;
      const box = survey.firstElementChild.style;
      box.left = x + c.fit.x * c.zoom + "px";
      box.top = y + c.fit.y * c.zoom + "px";
      box.width = width * c.zoom / c.fit.zoom + "px";
      box.height = height * c.zoom / c.fit.zoom + "px";
    }
    margins.style.clipPath = `polygon(evenodd, 0 0,100% 0,100% 100%,0 100%,0 0,${boundary.join(",")},${boundary[0]})`;
    // Diagonal distance to the map's four sides in vertical screen pixels.
    const gaps = [y + x/2, y + (width-x)/2, height - y - 2*west + x/2, height - y - 2*east + (width-x)/2];
    const corner = gaps.indexOf(Math.max(...gaps));
    rose.hidden = width < 350 || height < 300 || gaps[corner] < 175;
    rose.className = (corner % 2 ? "east" : "west") + (corner > 1 ? " south" : " north");
  }

  function jump(tx, ty) {
    const { world: w, camera: c } = app;
    app.stopFollowing();
    const wasFitted = restoreCamera(c);
    [c.x, c.y] = toScreen(Math.max(0, Math.min(w.w, tx)), Math.max(0, Math.min(w.h, ty)));
    if (wasFitted) app.ui.refresh();
    app.input.syncCamera();
    position();
  }
  function point(event) {
    const w = app.world;
    const rect = mini.getBoundingClientRect();
    if (event.type === "pointerdown") {
      for (const gate of gates) {
        if (gate.button.hidden) continue;
        const dx = event.clientX - rect.left - gate.x * rect.width / mini.width;
        const dy = event.clientY - rect.top - gate.y * rect.height / mini.height;
        if (dx*dx + dy*dy < 12*12) return visit(gate.i);
      }
    }
    const x = (event.clientX - rect.left) / rect.width * (w.w + w.h) - w.h;
    const y = (event.clientY - rect.top) / rect.height * (w.w + w.h);
    jump(...toWorld(x * HALF_W, y * HALF_H));
  }
  atlas.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    atlas.setPointerCapture(event.pointerId);
    point(event);
  });
  atlas.addEventListener("pointermove", event => {
    if (atlas.hasPointerCapture(event.pointerId)) point(event);
  });
  atlas.addEventListener("pointerup", () => app.ui.dismissDrawers());
  document.getElementById("goStart").addEventListener("click", () => {
    const { tx, ty } = app.world.start;
    jump(...viewTile(app.world, tx + .5, ty + .5, app.camera.turns, 0));
    app.ui.dismissDrawers();
    map.focus({ preventScroll: true });
  });

  return { paint, position };
}
