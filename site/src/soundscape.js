// The soundscape, driven by the reading position (0 = opening page, 1 = scene 01, ... 6).
//
// Original music by Kev Sheridan. Each layer is one part of a tune, looping the whole time
// the sound is on; scrolling only moves its volume. The parts are ambient, with no beat to
// keep, so they needn't start together and each comes in as soon as it has loaded.
//
// `levels` are [position, volume] points. The volume glides between them with the scroll,
// and holds before the first and after the last. The volumes also balance the parts: the
// water recording is much quieter than the drone, so its numbers are higher.
//
// Every file is a seamless loop of `length` seconds with PAD seconds more of the same loop
// on either side, so the silence MP3 adds at a file's ends never lands inside the loop.
//
// A layer with an `intro` opens with that many seconds before its loop begins, and plays
// from the top each time the reader arrives, so its entrance is always heard.
const LAYERS = {
  water: { url: '/audio/water.mp3', length: 61, levels: [[0, 0.8], [1, 1.5], [4, 1.5], [5, 0]] },
  drone1: { url: '/audio/drone1.mp3', length: 53, levels: [[0, 0], [1, 0.5], [3, 0.5], [4, 0]] },
  drone2: { url: '/audio/drone2.mp3', length: 43, levels: [[1, 0], [2, 0.9], [3, 0.9], [4, 0]] },
  drone3: { url: '/audio/drone3.mp3', length: 59, levels: [[3, 0], [4, 1.8], [5, 0]] },
  guitar: { url: '/audio/guitar.mp3', length: 75, intro: 4.5, levels: [[2, 0], [3, 0.7]] }, // this and the rest are from Imbolc
  atmos: { url: '/audio/atmos.mp3', length: 67, levels: [[3, 0], [4, 0.25]] },
  tinkles: { url: '/audio/tinkles.mp3', length: 71, intro: 4.5, levels: [[5, 0], [6, 0.9]] },
};
const PAD = 0.5;
const REST = 1; // seconds a layer must have been silent before it starts over
const MASTER = 0.9; // a little headroom, for when the parts' peaks coincide
const FADE = 0.6; // seconds for sound on or off
const SMOOTH = 0.12; // time constant for following the scroll

// Scene 02 is underwater. As the camera dives in, everything sinks through two low-passes
// in a row, steep enough to swallow all but the lowest notes (most of the drone sits under
// 480 Hz, so a gentle cut up there is barely heard). What's left is held up by a low-mid
// boost, blurs into a dark reverb, and sways slowly in both tone and pitch, the way sound
// bends through moving water. Coming back up into scene 03 it all lifts off again.
const WATER = {
  lowpass: 230, // Hz
  q: 3.5, // the resonance at the cut-off, on the second low-pass
  body: 2, // dB at 160 Hz
  wet: 0.7, // reverb
  tone: 450, toneHz: 0.13, // cents the cut-off sways either way, and how often
  pitch: 14, pitchHz: 0.21, // cents the parts sway either way, and how often
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);

function levelAt(levels, pos) {
  const i = levels.findIndex(([p]) => p > pos);
  if (i === 0) return levels[0][1];
  if (i < 0) return levels[levels.length - 1][1];
  const [p0, v0] = levels[i - 1];
  const [p1, v1] = levels[i];
  return v0 + (v1 - v0) * smooth((pos - p0) / (p1 - p0));
}

// a few seconds of decaying stereo noise: a plain reverb
function impulse(ctx, seconds = 4) {
  const len = Math.round(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  return buf;
}

// `onPlaying` is told whenever sound really starts or stops: browsers hold audio back until
// the reader has clicked, tapped or pressed a key, however long it has been enabled.
// All the music downloads together, once `ready` resolves.
export function createSoundscape(onPlaying = () => {}, ready = Promise.resolve()) {
  let ctx = null;
  let nodes = null;
  let pos = 0;
  let enabled = false;

  function build() {
    ctx = new AudioContext();
    ctx.addEventListener('statechange', () => onPlaying(ctx.state === 'running'));
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    const lowpass = () => {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      return f;
    };
    const sway = (hz) => {
      const o = ctx.createOscillator();
      o.frequency.value = hz;
      const depth = ctx.createGain();
      depth.gain.value = 0;
      o.connect(depth);
      o.start();
      return depth;
    };

    // parts -> body -> low-pass -> low-pass -> master, plus reverb off the filtered sound
    const body = ctx.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 160;
    body.Q.value = 0.8;
    const water1 = lowpass();
    const water2 = lowpass();
    body.connect(water1).connect(water2).connect(master);
    const wet = ctx.createGain();
    wet.gain.value = 0;
    const reverb = ctx.createConvolver();
    reverb.buffer = impulse(ctx);
    water2.connect(wet).connect(reverb).connect(master);
    const tone = sway(WATER.toneHz);
    tone.connect(water1.detune);
    tone.connect(water2.detune);
    const pitch = sway(WATER.pitchHz); // reaches each part as it loads

    nodes = { master, body, water1, water2, wet, tone, pitch, layers: {} };
    apply(true);
    for (const key of Object.keys(LAYERS)) load(key);
  }

  // A layer that fails to load stays silent, and is tried again the next time sound goes on.
  async function load(key) {
    const { url, levels } = LAYERS[key];
    const layer = (nodes.layers[key] = { gain: null });
    try {
      await ready;
      const r = await fetch(url, { priority: 'low' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      layer.buffer = await ctx.decodeAudioData(await r.arrayBuffer());
      const gain = ctx.createGain();
      gain.gain.value = 0; // rises to its level from silence, however late it loads
      gain.connect(nodes.body);
      layer.gain = gain;
      play(key);
      const level = levelAt(levels, pos);
      layer.silentSince = level > 0 ? null : ctx.currentTime;
      gain.gain.setTargetAtTime(level, ctx.currentTime, FADE / 2);
    } catch (e) {
      delete nodes.layers[key];
      console.warn(`Soundscape: ${key} unavailable:`, e);
    }
  }

  function play(key) {
    const { length, intro } = LAYERS[key];
    const layer = nodes.layers[key];
    if (layer.source) {
      layer.source.stop();
      nodes.pitch.disconnect(layer.source.detune);
    }
    const s = (layer.source = ctx.createBufferSource());
    s.buffer = layer.buffer;
    s.loop = true;
    s.loopStart = intro ?? PAD;
    s.loopEnd = s.loopStart + length;
    nodes.pitch.connect(s.detune);
    s.connect(layer.gain);
    s.start(0, intro ? 0 : PAD);
  }

  // where the reader is -> how loud each layer is, and whether we're under the water
  function apply(now = false) {
    if (!nodes) return;
    const when = ctx.currentTime;
    const set = (param, v) => (now ? param.setValueAtTime(v, when) : param.setTargetAtTime(v, when, SMOOTH));
    for (const [key, layer] of Object.entries(nodes.layers)) {
      if (!layer.gain) continue;
      const level = levelAt(LAYERS[key].levels, pos);
      if (level === 0) layer.silentSince ??= when;
      else if (layer.silentSince !== null) {
        if (LAYERS[key].intro && when - layer.silentSince > REST) play(key);
        layer.silentSince = null;
      }
      set(layer.gain.gain, level);
    }
    const under = smooth(clamp((pos - 1.35) / 0.5, 0, 1)) * (1 - smooth(clamp((pos - 2.3) / 0.5, 0, 1)));
    const cutoff = 20000 * Math.pow(WATER.lowpass / 20000, under);
    set(nodes.water1.frequency, cutoff);
    set(nodes.water2.frequency, cutoff);
    set(nodes.water2.Q, WATER.q * under);
    set(nodes.body.gain, WATER.body * under);
    set(nodes.wet.gain, WATER.wet * under);
    set(nodes.tone.gain, WATER.tone * under);
    set(nodes.pitch.gain, WATER.pitch * under);
  }

  async function setEnabled(on) {
    enabled = on;
    if (on && !ctx) build();
    else if (on) for (const key of Object.keys(LAYERS)) if (!nodes.layers[key]) load(key);
    if (!ctx) return;
    if (on) await ctx.resume();
    const g = nodes.master.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(enabled ? MASTER : 0, ctx.currentTime + FADE);
    if (!enabled) setTimeout(() => !enabled && ctx.suspend(), FADE * 1000 + 50);
  }

  function setPosition(p) {
    if (p === pos) return;
    pos = p;
    apply();
  }

  // for checking by hand in the dev build: the context state and the current levels
  function debug() {
    const v = (p) => +p.value.toFixed(3);
    return {
      state: ctx?.state ?? 'none',
      pos: +pos.toFixed(3),
      ...(nodes && {
        master: v(nodes.master.gain),
        cutoff: Math.round(nodes.water1.frequency.value),
        layers: Object.fromEntries(Object.entries(nodes.layers).map(([k, l]) => [k, l.gain ? v(l.gain.gain) : 'loading'])),
      }),
    };
  }

  return { setEnabled, setPosition, debug };
}
