// The overview uses the map's projection. Its paper spans the whole world
// rectangle, including the half-tile at each edge of the isometric diamond.
import { TERRAIN, CIVIC, ZONE } from "./sim/world.js";
import { HALF_W, HALF_H, toScreen, toWorld } from "./iso/iso.js";

function shade(w, i) {
  if (w.burning[i]) return "#db382a";
  if (w.road[i]) return "#fbf0cc";
  if (w.rail[i] || w.wall[i]) return "#3d433c";
  if (w.terrain[i] === TERRAIN.WATER || w.flooded[i]) return "#4b929e";
  if (w.civic[i]) return w.civic[i] <= CIVIC.LARGE_PARK_PART ? "#377658" : "#864e43";
  if (w.zone[i] === ZONE.R) return "#38624a";
  if (w.zone[i] === ZONE.C) return "#335a86";
  if (w.zone[i] === ZONE.I) return "#ce8433";
  return w.terrain[i] === TERRAIN.TREE ? "#698855" : "#acb870";
}

export function createAtlas(app) {
  const mini = document.getElementById("mini");
  const frame = document.getElementById("viewFrame");
  const map = document.getElementById("map");
  const atlas = document.getElementById("atlas");
  const raster = document.createElement("canvas");
  const margins = document.getElementById("margins");
  const rose = margins.firstElementChild;
  // The small world raster is rebuilt on a month or edit. Panning only
  // moves the view frame, and never redraws the isometric sprites.
  function paint() {
    const w = app.world;
    raster.width = w.w;
    raster.height = w.h;
    const ctx = raster.getContext("2d");
    for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) {
      ctx.fillStyle = shade(w, x + y * w.w);
      ctx.fillRect(x, y, 1, 1);
    }
    const paper = mini.getContext("2d");
    const k = mini.width / (w.w + w.h);
    paper.resetTransform();
    paper.clearRect(0, 0, mini.width, mini.height);
    paper.imageSmoothingEnabled = false;
    paper.setTransform(k, k / 2, -k, k / 2, k * w.h, 0);
    paper.drawImage(raster, 0, 0);
    position();
  }

  let previous = "";
  function position() {
    const { camera: c, world: w } = app;
    const stamp = [c.x, c.y, c.zoom, map.width, map.height, w.w, w.h].join("/");
    if (stamp === previous) return;
    previous = stamp;
    const pct = 100 / (w.w + w.h);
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
    [c.x, c.y] = toScreen(Math.max(0, Math.min(w.w, tx)), Math.max(0, Math.min(w.h, ty)));
    app.input.syncCamera();
    position();
  }
  function point(event) {
    const w = app.world;
    const rect = mini.getBoundingClientRect();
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
    jump(tx + 0.5, ty + 0.5);
    app.ui.dismissDrawers();
    map.focus({ preventScroll: true });
  });

  return { paint, position };
}
