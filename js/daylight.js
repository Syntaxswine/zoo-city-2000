// A visual clock in seconds of active play. The monthly simulation and
// save format have no dependency on it. One hour of light lasts 25 seconds.
export const CYCLE_SECONDS = 600;
const HOUR = CYCLE_SECONDS / 24;
const smooth = t => t*t*(3-2*t);
const DAY = Object.freeze({ phase:"Day", night:0, gold:0, blue:0 });
const NIGHT = Object.freeze({ phase:"Night", night:1, gold:0, blue:0 });

// Dawn from 05–08 and sunset from 17–20. The peak of the warm wash is
// on the daylight side of each crossing, followed by a cool blue hour.
export function skyAt(seconds) {
  const hour = (seconds % CYCLE_SECONDS + CYCLE_SECONDS) % CYCLE_SECONDS / HOUR;
  const dawn = hour >= 5 && hour < 8;
  const sunset = hour >= 17 && hour < 20;
  if (dawn || sunset) {
    const t = dawn ? (8-hour)/3 : (hour-17)/3;
    const night = smooth(t);
    const gold = Math.sin(Math.PI * Math.min(t/.8,1)) ** 2;
    const blue = Math.sin(Math.PI * Math.max((t-.52)/.48,0)) ** 2;
    return { phase:dawn?"Dawn":"Sunset", night, gold, blue };
  }
  // Prepare the opposite palette a few drawings at a time before the
  // sun reaches the horizon. This does not change the light yet.
  if (hour >= 8 && hour < 17) return hour >= 15 ? { ...DAY, prepare:1 } : DAY;
  return hour >= 3 && hour < 5 ? { ...NIGHT, prepare:0 } : NIGHT;
}

export function createDaylight(prefs = {}) {
  // Existing players who last used Dusk begin at nightfall on the first
  // automatic cycle. A chosen fixed mode persists across browser sessions.
  let seconds = (prefs.dusk ? 20 : 9) * HOUR;
  let mode = "auto";
  let sky;
  function setMode(next) {
    mode = next === "day" || next === "night" ? next : "auto";
    sky = mode === "auto" ? skyAt(seconds) : mode === "night" ? NIGHT : DAY;
  }
  function advance(dt) {
    if (mode !== "auto" || !(dt > 0) || !Number.isFinite(dt)) return;
    seconds = (seconds + dt) % CYCLE_SECONDS;
    sky = skyAt(seconds);
  }
  setMode(prefs.lighting);
  return {
    get mode() { return mode; },
    get sky() { return sky; },
    get next() { return mode === "auto" ? "night" : mode === "night" ? "day" : "auto"; },
    advance, setMode,
  };
}

// Directional colour comes from the east in the morning, the west in
// the evening. This wash is applied below the speech bubbles and HUD.
export function colourSky(ctx, width, height, sky) {
  if (!sky.gold && !sky.blue) return;
  const morning = sky.phase === "Dawn";
  function wash(a,b,strength) {
    if (strength < .001) return;
    if (ctx.createLinearGradient) {
      const g = ctx.createLinearGradient(morning ? 0 : width, 0, morning ? width : 0, height);
      g.addColorStop(0,a);
      g.addColorStop(1,b);
      ctx.fillStyle=g;
    } else ctx.fillStyle=a;
    ctx.globalAlpha=strength;
    ctx.fillRect(0,0,width,height);
  }
  // Keep the streets dark while the bright stone and copper catch light.
  ctx.globalCompositeOperation="soft-light";
  wash(morning?"#ffdf98":"#ffab42", morning?"#8ca3ca":"#943648", sky.gold*(morning?.47:.6));
  ctx.globalCompositeOperation="source-over";
  wash(morning?"#ffe4c1":"#ffb35c", morning?"#9ab3d8":"#873846", sky.gold*.078);
  wash("#785b89","#16304f",sky.blue*.14);
  ctx.globalAlpha=1;
}
