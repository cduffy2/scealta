// The soundscape, driven by the reading position (0 = splash, 1 = scene 01, ... 6).
//
// Rain plays at a steady level the whole way. The pipes start far off on the splash
// (muffled, quiet, mostly reverb) and come close as the reader scrolls into scene 01.
// Each scene has its own pipe loop, and only one is heard at a time. Halfway between two
// scenes the loop changes straight away, with a short equal-power crossfade so there is
// no gap or click. All the loops run silently in the background from the same moment.
//
// Scene 02 is underwater: as the camera dives in, everything (rain above the surface,
// pipes and all) goes through a resonant low-pass, the rain sinks, and the pipes waver
// slowly in pitch, the way sound bends through moving water. Coming back up into scene
// 03 the water lifts off again.
//
// Test stems (public/audio, sketch audio not yet cleared): every loop is an interior stretch of its
// file, so MP3 padding at the file's start never lands on a loop point.

const BEAT = 60 / 66;
const STEMS = {
  rain: { url: '/audio/rain.mp3', loop: [1, 1 + 64 * BEAT] },
  landing: { url: '/audio/bed-landing.mp3', loop: [36 * BEAT, 48 * BEAT] },
  scene2: { url: '/audio/bed-scene2.mp3', loop: [2, 2 + 12 * BEAT] }, // option A
  scene3: { url: '/audio/bed-scene3.mp3', loop: [2, 2 + 8 * BEAT] }, // option C
};
// the pipe loops in scene order: Landing carries the splash and scene 01
const LOOPS = ['landing', 'scene2', 'scene3'];
const DETUNE = -5; // cents, the pipes only, as in the Ableton set
const SWAP = 1.5; // seconds to crossfade from one scene's loop to the next
const HYSTERESIS = 0.05; // scrolling back a touch past halfway doesn't flip it back
const RAIN = 0.55;
const FADE = 0.6; // seconds for sound on or off
const SMOOTH = 0.12; // time constant for following the scroll
const WATER = { lowpass: 480, q: 4, body: 5, rain: 0.35, wet: 0.25, waver: 9, waverHz: 0.23 };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);

// a few seconds of decaying stereo noise: a plain hall for the far-off pipes
function impulse(ctx, seconds = 3.5) {
  const len = Math.round(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  return buf;
}

export function createSoundscape() {
  let ctx = null;
  let nodes = null;
  let loading = null;
  let pos = 0;
  let enabled = false;
  let current = 0; // the loop being heard (or fading in)

  async function build() {
    ctx = new AudioContext();
    const buffers = await Promise.all(
      Object.values(STEMS).map((s) =>
        fetch(s.url)
          .then((r) => r.arrayBuffer())
          .then((b) => ctx.decodeAudioData(b)),
      ),
    );
    const buf = Object.fromEntries(Object.keys(STEMS).map((k, i) => [k, buffers[i]]));

    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // the water: open above the surface, a muffled resonant low-pass below it, with a
    // little low-mid body so it sounds full rather than just quiet
    const water = ctx.createBiquadFilter();
    water.type = 'lowpass';
    water.connect(master);
    const body = ctx.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 220;
    body.Q.value = 0.8;
    body.connect(water);

    const rainGain = ctx.createGain();
    rainGain.gain.value = RAIN;
    rainGain.connect(body);

    // pipes: every loop -> distance filter -> dry + hall -> pipes level
    const pipes = ctx.createGain();
    pipes.connect(body);
    const dry = ctx.createGain();
    const wet = ctx.createGain();
    const hall = ctx.createConvolver();
    hall.buffer = impulse(ctx);
    dry.connect(pipes);
    hall.connect(wet).connect(pipes);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.5;
    filter.connect(dry);
    filter.connect(hall);
    const loopGains = LOOPS.map(() => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(filter);
      return g;
    });

    const source = (buffer, [start, end], out, detune = 0) => {
      const s = ctx.createBufferSource();
      s.buffer = buffer;
      s.loop = true;
      s.loopStart = start;
      s.loopEnd = end;
      s.detune.value = detune;
      s.connect(out);
      return s;
    };
    // one slow wobble shared by all the pipe loops, so they waver together and stay in step
    const waver = ctx.createOscillator();
    waver.frequency.value = WATER.waverHz;
    const waverDepth = ctx.createGain();
    waverDepth.gain.value = 0;
    waver.connect(waverDepth);
    const at = ctx.currentTime + 0.1;
    source(buf.rain, STEMS.rain.loop, rainGain).start(at, STEMS.rain.loop[0]);
    // every pipe loop from its file start at the same moment, silent until its scene
    LOOPS.forEach((k, i) => {
      const s = source(buf[k], STEMS[k].loop, loopGains[i], DETUNE);
      waverDepth.connect(s.detune);
      s.start(at);
    });
    waver.start(at);

    nodes = { master, pipes, dry, wet, filter, loopGains, water, body, rainGain, waverDepth };
    apply(true);
  }

  // where the reader is -> how near the pipes are and which loop is playing
  function apply(now = false) {
    if (!nodes) return;
    const t = now ? 0 : SMOOTH;
    const when = ctx.currentTime;
    const near = smooth(clamp(pos, 0, 1)); // 0 on the splash, 1 at scene 01
    switchLoop(now);
    // under the water for scene 02 only: down on the dive in, up again on the way to 03
    const under = smooth(clamp((pos - 1.35) / 0.5, 0, 1)) * (1 - smooth(clamp((pos - 2.3) / 0.5, 0, 1)));
    const set = (param, v) => (t ? param.setTargetAtTime(v, when, t) : param.setValueAtTime(v, when));
    set(nodes.filter.frequency, 650 * Math.pow(18000 / 650, near));
    set(nodes.dry.gain, 0.25 + 0.75 * near);
    set(nodes.wet.gain, 0.55 - 0.35 * near + WATER.wet * under);
    set(nodes.water.frequency, 20000 * Math.pow(WATER.lowpass / 20000, under));
    set(nodes.water.Q, 0.7 + (WATER.q - 0.7) * under);
    set(nodes.body.gain, WATER.body * under);
    set(nodes.rainGain.gain, RAIN * (1 - (1 - WATER.rain) * under));
    set(nodes.waverDepth.gain, WATER.waver * under);
    set(nodes.pipes.gain, 0.4 + 0.6 * near);
  }

  // the loop for this position: Landing until halfway to scene 02, then one per scene
  function loopFor(p) {
    const edge = (i) => i + 0.5 + (i <= current ? -HYSTERESIS : HYSTERESIS); // i -> i + 1 at i + 0.5
    let i = 0;
    while (i < LOOPS.length - 1 && p >= edge(i + 1)) i++;
    return i;
  }

  // an equal-power fade from wherever the level is now, so a swap that interrupts
  // another (scrolling back and forth) carries on smoothly from where it got to
  function fade(param, to) {
    const now = ctx.currentTime;
    const from = param.value;
    param.cancelScheduledValues(now);
    if (Math.abs(from - to) < 0.001) return param.setValueAtTime(to, now);
    const curve = new Float32Array(32).map((_, i) => {
      const x = (i / 31) * (Math.PI / 2);
      return to > from ? from + (to - from) * Math.sin(x) : to + (from - to) * Math.cos(x);
    });
    param.setValueCurveAtTime(curve, now, SWAP);
  }

  function switchLoop(now) {
    const target = loopFor(pos);
    if (!now && target === current) return;
    current = target;
    nodes.loopGains.forEach((g, i) => {
      const to = i === current ? 1 : 0;
      if (now) return g.gain.setValueAtTime(to, ctx.currentTime);
      fade(g.gain, to);
    });
  }

  async function setEnabled(on) {
    enabled = on;
    if (on && !ctx) {
      loading ??= build().catch((e) => console.warn('Soundscape unavailable:', e));
      await loading;
    }
    if (!nodes) return;
    if (enabled) await ctx.resume();
    const g = nodes.master.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(enabled ? 1 : 0, ctx.currentTime + FADE);
    if (!enabled) setTimeout(() => !enabled && ctx.suspend(), FADE * 1000 + 50);
  }

  function setPosition(p) {
    pos = p;
    apply();
  }

  // for checking by hand in the dev build: the context state and the current levels
  function debug() {
    if (!nodes) return { state: ctx?.state ?? 'none', pos };
    const v = (p) => +p.value.toFixed(3);
    const { filter, dry, wet, pipes, loopGains, master, water, rainGain, waverDepth } = nodes;
    return { state: ctx.state, pos: +pos.toFixed(3), master: v(master.gain), lowpass: Math.round(filter.frequency.value), dry: v(dry.gain), wet: v(wet.gain), pipes: v(pipes.gain), loops: Object.fromEntries(LOOPS.map((k, i) => [k, v(loopGains[i].gain)])), water: Math.round(water.frequency.value), rain: v(rainGain.gain), waver: v(waverDepth.gain) };
  }

  return { setEnabled, setPosition, debug };
}
