// Local traffic sounds. The renderer can call honk in a headless game, too.
let play;
export function honk(pan = 0) {
  return play?.(pan) ?? false;
}

export function siren(pan=0,chase=false) {
  return play?.(pan,chase ? 3 : 2) ?? false;
}

export function collision(pan=0) {
  return play?.(pan,4) ?? false;
}

// A dull chassis blow followed by a buckling panel and a loose hubcap.
// Use a local noise sequence so playback never advances the city's RNG.
function collisionBuffer(context) {
  const rate=24000, buffer=context.createBuffer(1,rate*.8,rate);
  const samples=buffer.getChannelData(0), tau=Math.PI*2;
  let state=7243, low=0, mid=0;
  for (let i=0;i<samples.length;i++) {
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    const t=i/rate, noise=state/2147483648-1;
    low+=(noise-low)*.06;
    mid+=(noise-mid)*.37;
    const thud=(.09*Math.sin(tau*t*(97-85*t))+.32*low)*Math.exp(-t*19);
    const crunch=(mid-low)*(.13+.045*Math.cos(224*t))*Math.exp(-t*9);
    let rattle=0;
    for (const delay of [.083,.24,.36]) {
      const u=t-delay;
      if (u>0) rattle+=(.018*Math.sin(7205*u)+.011*Math.sin(12530*u)+.05*noise)*Math.exp(-u*27);
    }
    samples[i]=(thud+crunch+rattle)*Math.min(1,t*900);
  }
  return buffer;
}

// A hand-switched motor siren. The slotted rotor coasts as the officer
// releases the switch. Another quick squeeze sustains a pursuit call.
function patrolBuffer(context,chase) {
  const rate=24000, duration=chase ? 2.24 : 1.08;
  const buffer=context.createBuffer(1,Math.ceil(rate*duration),rate);
  const samples=buffer.getChannelData(0);
  let phase=0, rpm=0;
  for (let i=0;i<samples.length;i++) {
    const t=i/rate, powered=t<.38 || (chase && t>.75 && t<1.39);
    rpm+=((powered?1:0)-rpm)/(rate*(powered ? .22 : .6));
    phase+=2*Math.PI*(185+578*rpm)/rate;
    const edge=Math.min(1,t/.056,(duration-t)/.24);
    const pulse=Math.sin(phase)+.31*Math.sin(2*phase+.3)+.17*Math.sin(3*phase);
    samples[i]=.074*edge*rpm*(.94+.06*Math.sin(phase/10))*pulse;
    if (i>=1440) samples[i]+=.12*samples[i-1440];
  }
  return buffer;
}

// Two short taps of a diaphragm horn, or the winding up and coasting down
// of a motor-driven klaxon. Bake each waveform once at a modest sample rate.
function hornBuffer(context, klaxon) {
  const rate = 24000;
  const buffer = context.createBuffer(1, Math.ceil(rate * (klaxon ? .61 : .43)), rate);
  const samples = buffer.getChannelData(0);
  const tau = 2 * Math.PI;
  function blast(start, duration, pitch) {
    const offset = Math.round(start * rate);
    let phase = 0;
    for (let i = 0; i < duration * rate; i++) {
      const t = i / rate;
      const rise = 1 - Math.exp(-t / (klaxon ? .055 : .008));
      const release = Math.max(0, 1 - (duration - t) / (klaxon ? .235 : .034));
      const rpm = klaxon ? .34 + .66 * rise - .72 * release : .91 + .09 * rise - .08 * release;
      phase += tau * pitch * rpm * (1 + .009 * Math.sin(tau * 18 * t)) / rate;
      const rasp = .13 * Math.sin(phase * 4.97) + .08 * Math.sin(phase * 7.06);
      const diaphragm = Math.sin(phase) + .62 * Math.sin(2 * phase + .4) + .39 * Math.sin(3 * phase);
      // A toothed cam buzzes once per turn. The electric horn instead has
      // a second vibrating reed that gives the two taps a little beating.
      const colour = klaxon
        ? (.68 * Math.sin(4 * phase) + .42 * Math.sin(5 * phase) + .25 * Math.sin(7 * phase)) * (1 + .42 * Math.sin(phase / 10))
        : .28 * Math.sin(1.138 * phase);
      const envelope = Math.min(1, t / .012) * (1 - release * release);
      samples[offset + i] = .095 * envelope * Math.tanh(1.4 * (diaphragm + rasp + colour));
    }
  }
  if (klaxon) blast(0, .54, 308);
  else { blast(0, .112, 376); blast(.19, .171, 371); }
  // A single quiet reflection from the opposite side of the street.
  const delay = Math.round(.047 * rate);
  for (let i = samples.length - 1; i >= delay; i--) samples[i] += .13 * samples[i - delay];
  return buffer;
}

export function setupHorns(app) {
  const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
  let available = typeof Context === "function";
  let enabled = app.prefs.get().horns !== false;
  let context, current, next = 0, nextImpact = 0, count = 0;
  const clips = [];

  // No context or queued sounds before a real gesture. A suspended context
  // can be retried on the next gesture without interrupting the map.
  function activate(event) {
    if (!available || !event.isTrusted || event.repeat || !enabled || document.hidden) return;
    try {
      context ??= new Context();
      if (context.state !== "running") context.resume().catch(() => {});
    } catch { available = false; }
  }

  function quiet() {
    if (!current) return;
    const { source, level } = current;
    level.gain.setTargetAtTime(0, context.currentTime, .003);
    source.stop(context.currentTime + .016);
    current = null;
  }

  function release() {
    quiet();
    context?.close().catch(() => {});
    context = null;
    next = nextImpact = 0;
  }

  if (available) {
    document.addEventListener("click", activate, true);
    document.addEventListener("keydown", activate, true);
    document.addEventListener("visibilitychange", () => { if (document.hidden) quiet(); });
    document.defaultView?.addEventListener("pagehide", release);
  }

  play = (pan,alert=0) => {
    const impact=alert===4;
    if (!enabled || context?.state !== "running" || context.currentTime < (impact ? nextImpact : next) ||
        document.hidden || !app.entered || app.paused || app.ui.modalOpen()) return false;
    try {
      // One cooldown for the entire visible street, independent of game speed.
      // A busy junction drops extra requests instead of playing them later.
      const variant = alert || (count % 3 === 1 ? 1 : 0);
      const source = context.createBufferSource();
      source.buffer = clips[variant] ??= impact ? collisionBuffer(context) :
        alert ? patrolBuffer(context,alert===3) : hornBuffer(context, variant);
      source.playbackRate.value = [1, .98, .89, 1.06, .93][count % 5];
      const level = context.createGain();
      source.connect(level);
      const panner = context.createStereoPanner?.();
      if (panner) {
        panner.pan.value = .65 * Math.max(-1, Math.min(1, pan));
        level.connect(panner);
      }
      (panner || level).connect(context.destination);
      source.onended = () => {
        if (current?.source === source) current = null;
        source.disconnect();
        level.disconnect();
        panner?.disconnect();
      };
      if (impact) {
        quiet();
        nextImpact=context.currentTime+.9;
      }
      source.start();
      current = { source, level };
      next = context.currentTime + [3.8, 6.2, 4.6, 5.3][count++ % 4];
      return true;
    } catch { return false; }
  };

  return {
    get enabled() { return available && enabled; },
    get available() { return available; },
    setEnabled(on) {
      enabled = on;
      app.prefs.set({ horns: on });
      if (!on) release();
    },
    quiet,
  };
}
