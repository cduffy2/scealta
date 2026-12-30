// The washing line: every story is a tea towel folded over it. Each towel is a sheet of points
// joined by springs. The points nearest the cursor move first and the rest follow, so it hangs
// like cloth when it's left alone and moves like liquid when it's touched.
import { stories, towelSrc, SOON } from './stories.js';
import { state, reducedMotion } from './state.js';

// Try these out at /?tune, then paste the copied settings here.
export const settings = {
  pull: 0.5, // how strongly the cursor draws the cloth
  reach: 120, // how far away it's felt, in px
  thickness: 0.5, // from water (0) to honey (1)
  soft: 3, // blur on the towels that aren't in focus
  grow: 0.14, // how much the one in focus grows
  breeze: 0.4,
  folds: 1, // how deep the cloth folds as it hangs
  ripples: 0.2, // the swell and ripples under the cursor
  sag: 1, // how much the line gives
  faded: 0.7, // how washed out the stories still to come are
  linen: 1, // how rough the weave looks
  colour: false, // the page takes the colours of the story in focus
};
const RATIO = 515 / 330; // a towel's height to its width
const REST = { page: '#f6f3ea', ink: '#10140a' };

// How far the cloth stands out at a point: folds that deepen towards the hem, and a soft swell
// under the cursor with ripples that trail its movement.
const FOLD = `
uniform vec2 size, touch, wake; uniform float time, breeze, seed, focus, grip, folds;
float fold(vec2 p){
  float v = clamp(p.y, 0., 1.);
  float drape = sin(p.x*8.5 + v*1.6 + seed) * (.12 + .3*v);
  float blow = (sin(p.x*6.5 + v*3. - time*1.7 + seed) * .85 + sin(p.x*12. + v*5. - time*2.6 + seed*2.) * .3) * v * breeze * 1.5;
  vec2 d = (p - touch) * size / size.x;
  float r2 = dot(d, d), speed = length(wake);
  float swell = exp(-r2*5.) * 1.5;
  float ripple = sin(dot(d, wake/max(speed, .001))*15. + time*7.) * exp(-r2*4.) * speed * .55;
  return (drape*folds + blow) * (1. - .5*focus) + (swell + ripple) * grip; // drawn flatter in focus, so it reads
}`;
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 pos; layout(location=1) in vec2 uv; uniform vec2 view; out vec2 vUv; out vec2 vPos;
${FOLD}
void main(){
  vUv = uv; float v = clamp(uv.y, 0., 1.);
  vPos = pos + vec2(fold(uv + vec2(.1, 0.)) * .016, fold(uv) * .02) * size.y * v;
  gl_Position = vec4(vPos.x/view.x*2.-1., 1.-vPos.y/view.y*2., 0., 1.);
}`;
const FS = `#version 300 es
precision highp float;
in vec2 vUv; in vec2 vPos; out vec4 o;
uniform sampler2D tex, next, label, nextLabel; uniform vec2 mouse; uniform float others, soft, turn, faded, linen; uniform bool soon; uniform vec2 patchAt; uniform vec3 inks[3], patchInk, patchText;
${FOLD}
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
vec2 art(vec2 p){ return clamp((p - .5)*1.09 + .5, 0., 1.); } // a wider plain border than the picture has
vec3 blurred(sampler2D t, float b, float lod, float spin){
  vec3 s = vec3(0.);
  for (int i=0; i<20; i++) {
    float k = float(i), r = sqrt((k+.5)/20.) * b, a = k*2.39996 + spin*.12;
    s += textureLod(t, art(vUv + vec2(cos(a), sin(a))*r/size), lod).rgb;
  }
  return s / 20.;
}
void main(){
  // Sharpness spreads out from the cursor with an uneven edge, like ink soaking into paper.
  float d = distance(vPos, mouse) + (noise(vPos/70. + time*.25) - .5) * 130.;
  float r = focus * size.y * 1.9;
  float b = soft * others * (1. - smoothstep(r, r*.5 - 1., d));
  vec2 q = abs(vUv - .5) * size - size * .5;
  float edge = length(max(q, 0.)) + min(max(q.x, q.y), 0.);
  float w = max(.7, b);
  float a = 1. - smoothstep(-w, w, edge);
  vec2 dx = dFdx(vUv), dy = dFdy(vUv);
  vec3 c = textureGrad(tex, art(vUv), dx, dy).rgb;
  if (turn > 0.) c = mix(c, textureGrad(next, art(vUv), dx, dy).rgb, turn);
  if (a < .002) discard;
  if (b > .05) {
    float lod = max(0., log2(b * 720. / size.x / 3.)), spin = hash(gl_FragCoord.xy) * 6.283;
    vec3 s = blurred(tex, b, lod, spin);
    if (turn > 0.) s = mix(s, blurred(next, b, lod, spin), turn);
    c = mix(c, s, smoothstep(.05, .8, b));
  }
  // One dot per ink, as printed fabric carries along its edge
  for (int i=0; i<3; i++) {
    float far = distance(vUv*size, vec2((.9135 - .05*float(2 - i))*size.x, .907*size.y)), rad = size.x*.0175;
    c = mix(c, inks[i], 1. - smoothstep(rad - w*.7, rad + w*.7, far));
  }
  c = mix(c, vec3(.937, .906, .835), faded * (1. - focus)); // stories still to come are washed out until you're near
  if (soon) {
    // "Coming soon" on a patch of cloth, sewn on a little crooked
    vec2 l = mat2(.9984, .0567, -.0567, .9984) * ((vUv - patchAt) * size), half_ = vec2(.27, .06) * size.x;
    vec2 e2 = abs(l) - half_;
    float pe = length(max(e2, 0.)) + min(max(e2.x, e2.y), 0.);
    c *= 1. - .3 * smoothstep(size.x*.03, 0., pe) * step(0., pe);
    vec2 at = l / half_ * .5 + .5;
    float lod = max(0., log2(b * 900. / (half_.x*2.) + .001)), run = abs(e2.x) < abs(e2.y) ? l.y : l.x;
    vec2 px = fwidth(at) * vec2(900., 200.);
    lod = max(lod, log2(max(max(px.x, px.y), 1.)) - .5);
    float word = mix(textureLod(label, at, lod).r, textureLod(nextLabel, at, lod).r, turn);
    float sewn = smoothstep(1.1, .4, abs(pe + size.x*.011)) * step(.4, fract(run/5.)) * .75 * (1. - smoothstep(0., 2., b));
    c = mix(c, mix(patchInk, patchText, max(word, sewn)), 1. - smoothstep(-w, w, pe));
  }
  float e = .012, slope = (fold(vUv + vec2(e, 0.)) - fold(vUv - vec2(e, 0.))) / (2.*e);
  float down = (fold(vUv + vec2(0., e)) - fold(vUv - vec2(0., e))) / (2.*e) * size.x/size.y;
  float lit = clamp(1. + slope*.05 + down*.03 + fold(vUv)*.05, .62, 1.16); // light falls from the top left
  // Folded over the line: a rounded top edge, with the line showing through as a ridge
  float y = vUv.y * size.y;
  lit *= 1. - .22*exp(-pow((y - size.x*.03)/(size.x*.012), 2.)) + .08*exp(-pow((y - size.x*.012)/(size.x*.01), 2.));
  // Linen: uneven threads both ways, and a line of stitching just inside the hem
  vec2 th = vUv * size / 1.05;
  float weave = (noise(vec2(th.x, th.y*.07)) + noise(vec2(th.x*.07, th.y)) - 1.) * .095 * linen * (1. - smoothstep(0., 3., b));
  float along = abs(q.x) < abs(q.y) ? vUv.x*size.x : vUv.y*size.y;
  float stitch = smoothstep(1.1, .4, abs(edge + size.x*.013)) * step(.35, fract(along/6.)) * .3 * (1. - smoothstep(0., 2., b));
  o = vec4(clamp(c * lit * (1. + weave) * (1. - stitch), 0., 1.), 1.) * a;
}`;

const NX = 25;
const NY = 37;
const N = NX * NY;
const MARGIN = 0.07; // room around the cloth for soft edges to fade
const LN = 121; // points along the line
const DT = 1 / 120;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const css = (c) => `rgb(${c.map(Math.round).join()})`;

async function program(gl) {
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  // let the shaders compile in the background: asking for the result too soon freezes the page
  const later = gl.getExtension('KHR_parallel_shader_compile');
  while (later && !gl.isContextLost() && !gl.getProgramParameter(prog, later.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 16));
  return gl.getProgramParameter(prog, gl.LINK_STATUS) ? prog : null;
}

// Hangs the towels, or returns null where WebGL 2 is missing. `onStory` hears which story is in
// focus (or null), `onEnds` whether there's more of the line to the left and right, and `onLost`
// that the graphics context has gone.
export async function hangTowels(wall, { onStory, onEnds, onLost }) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  const prog = gl && (await program(gl));
  if (!prog) return null;
  const lineCanvas = document.createElement('canvas');
  const ctx = lineCanvas.getContext('2d');
  for (const c of [lineCanvas, canvas]) {
    c.className = 'cloth-canvas';
    c.setAttribute('aria-hidden', 'true');
    wall.prepend(c);
  }
  wall.prepend(lineCanvas); // the line runs behind the towels
  const root = document.documentElement;
  root.classList.add('cloth');

  gl.useProgram(prog);
  const names = 'view size mouse focus others soft time touch wake breeze seed grip tex next label nextLabel turn faded inks folds linen soon patchAt patchInk patchText';
  const U = Object.fromEntries(names.split(' ').map((n) => [n, gl.getUniformLocation(prog, n)]));
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1i(U.tex, 0);
  gl.uniform1i(U.next, 1);
  gl.uniform1i(U.label, 2);
  gl.uniform1i(U.nextLabel, 3);

  // ---- the sheets ----
  const uv = new Float32Array(N * 2);
  for (let y = 0, k = 0; y < NY; y++)
    for (let x = 0; x < NX; x++, k += 2) {
      uv[k] = -MARGIN + ((1 + 2 * MARGIN) * x) / (NX - 1);
      uv[k + 1] = -MARGIN * 0.65 + ((1 + 1.3 * MARGIN) * y) / (NY - 1);
    }
  const idx = [];
  for (let y = 0; y < NY - 1; y++)
    for (let x = 0; x < NX - 1; x++) {
      const a = y * NX + x;
      idx.push(a, a + 1, a + NX, a + 1, a + NX + 1, a + NX);
    }
  const uvBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
  gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
  const idxBuf = gl.createBuffer();

  const items = [...wall.querySelectorAll('[data-story]')];
  const towels = stories.map((s, i) => {
    const p = {
      ...s, i, el: items[i], colours: s.inks.flatMap(rgb).map((v) => v / 255), patch: [s.ink, s.page].map((c) => rgb(c).map((v) => v / 255)),
      off: new Float32Array(N * 2), vel: new Float32Array(N * 2), pos: new Float32Array(N * 2),
      near: 0, inside: 0, push: 0, tex: {}, shows: null, turnsTo: null, turn: 0,
    };
    p.vao = gl.createVertexArray();
    gl.bindVertexArray(p.vao);
    p.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, p.buf);
    gl.bufferData(gl.ARRAY_BUFFER, p.pos.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    if (!i) gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    return p;
  });

  // ---- pictures, one per language ----
  function texture(source) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }
  // the words on the patch: white on black, coloured in the shader
  function words(text) {
    const c = Object.assign(document.createElement('canvas'), { width: 900, height: 200 });
    const t = c.getContext('2d');
    t.fillRect(0, 0, 900, 200);
    t.font = '500 100px Gaillimh';
    const { width } = t.measureText(text);
    t.font = `500 ${Math.min(112, 77000 / width)}px Gaillimh`;
    const m = t.measureText('Cg');
    const caps = t.measureText('C').actualBoundingBoxAscent;
    t.fillStyle = '#fff';
    t.textAlign = 'center';
    t.fillText(text, 450, 100 + (caps - m.actualBoundingBoxDescent * 0.3) / 2);
    return texture(c);
  }
  await document.fonts.load('500 100px Gaillimh').catch(() => {});
  const labels = { en: words(SOON.en), ga: words(SOON.ga) };
  function picture(p, lang) {
    p.tex[lang] ??= new Promise((done, fail) => {
      const im = new Image();
      im.onload = () => {
        const tex = texture(im);
        tex.lang = lang;
        done(tex);
      };
      im.onerror = () => {
        delete p.tex[lang]; // so the next switch tries again
        fail(new Error(`${p.id}-${lang} did not load`));
      };
      im.src = towelSrc(p.id, lang);
    });
    return p.tex[lang];
  }
  function show(lang) {
    return towels.map((p) =>
      picture(p, lang).then(
        (tex) => {
          if (state.lang !== lang) return; // switched again while it loaded
          if (!p.shows) p.shows = tex;
          else if (p.turnsTo !== tex) {
            if (p.turnsTo && p.turn > 0.5) p.shows = p.turnsTo;
            p.turnsTo = p.shows === tex ? null : tex;
            p.turn = -p.i * 0.12; // one after another along the line
          }
        },
        () => {},
      ),
    );
  }

  // ---- layout ----
  let vw, vh, dpr, W, H, GAP, PAD, LINE, box, maxScroll, shown;
  let scroll = 0;
  let scrollTo = 0;
  // Picks a size and spacing so the right edge always cuts a towel roughly in half, which shows
  // there's more to come. Prefers the biggest towels that allow it.
  function fit(most) {
    const all = towels.length;
    if (PAD * 2 + most * (all + (all - 1) * 0.16) <= vw) return { w: most, gap: most * 0.16, n: all };
    let best = null;
    for (let n = 1; n < all; n++)
      for (let cut = 0.4; cut < 0.61; cut += 0.05)
        for (let g = 0.12; g < 0.33; g += 0.02) {
          const w = (vw - PAD) / (n * (1 + g) + cut);
          if (w > most) continue;
          const score = w * (1 - Math.abs(cut - 0.5) * 0.3 - Math.abs(g - 0.16) * 0.3);
          if (!best || score > best.score) best = { w, gap: w * g, n, score };
        }
    return best || { w: most, gap: most * 0.16, n: all - 1 };
  }
  function layout() {
    vw = root.clientWidth;
    vh = window.innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    const [cw, ch] = [Math.round(vw * dpr), Math.round(vh * dpr)];
    if (canvas.width !== cw || canvas.height !== ch) {
      for (const c of [canvas, lineCanvas]) Object.assign(c, { width: cw, height: ch });
      gl.viewport(0, 0, cw, ch);
    }
    box = wall.getBoundingClientRect();
    PAD = parseFloat(getComputedStyle(root).getPropertyValue('--gutter'));
    const room = (box.height - 28) / (1 + settings.grow * 0.6);
    ({ w: W, gap: GAP, n: shown } = fit(Math.min(room, vh * 0.58, vw * 1.15) / RATIO));
    H = W * RATIO;
    LINE = box.top + 14 + Math.max(0, box.height - 28 - H * (1 + settings.grow * 0.6)) * 0.4;
    maxScroll = Math.max(0, PAD * 2 + towels.length * W + (towels.length - 1) * GAP - vw);
    scrollTo = Math.min(scrollTo, maxScroll);
    scroll = Math.min(scroll, maxScroll);
    wall.style.setProperty('--w', `${W}px`);
    wall.style.setProperty('--h', `${H}px`);
    wall.style.setProperty('--middle', `${LINE + H / 2 - box.top}px`);
  }

  // ---- input ----
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, vx: 0, vy: 0, wx: 0, wy: 0, on: false };
  let drag = null;
  let dragged = false;
  let keyed = null; // the towel that has keyboard focus: it stands in for the cursor
  function point(x, y) {
    if (!mouse.on) Object.assign(mouse, { sx: x, sy: y, on: true });
    mouse.x = x;
    mouse.y = y;
  }
  wall.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button')) return;
    keyed = null;
    point(e.clientX, e.clientY);
    drag = { x: e.clientX, s: scrollTo, lastX: e.clientX, lastT: e.timeStamp, v: 0 };
    dragged = false;
  });
  wall.addEventListener('pointermove', (e) => {
    keyed = null;
    if (!drag && e.target.closest('button')) {
      mouse.on = false; // on an arrow, not on the towel behind it
      return;
    }
    point(e.clientX, e.clientY);
    if (!drag) return;
    if (!dragged && Math.abs(e.clientX - drag.x) > 6) {
      dragged = true;
      wall.setPointerCapture(e.pointerId); // only now, so a plain click still reaches the link
    }
    if (!dragged) return;
    const dt = Math.max(1, e.timeStamp - drag.lastT);
    drag.v += ((e.clientX - drag.lastX) / dt - drag.v) * 0.4;
    drag.lastX = e.clientX;
    drag.lastT = e.timeStamp;
    scrollTo = clamp(drag.s - (e.clientX - drag.x) * 1.2, 0, maxScroll);
  });
  const release = (e) => {
    if (drag && dragged && e.timeStamp - drag.lastT < 80) scrollTo = clamp(scrollTo - drag.v * 260, 0, maxScroll);
    drag = null;
    if (e.pointerType !== 'mouse' && (dragged || e.type === 'pointercancel')) mouse.on = false; // a tap keeps its towel in focus
  };
  wall.addEventListener('pointerup', release);
  wall.addEventListener('pointercancel', release);
  wall.addEventListener('pointerleave', (e) => {
    if (!drag && !keyed && e.pointerType === 'mouse') mouse.on = false;
  });
  wall.addEventListener('click', (e) => dragged && e.preventDefault(), true); // a drag that ends on the link isn't a click
  wall.addEventListener('dragstart', (e) => e.preventDefault());
  window.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || !maxScroll || root.scrollHeight > vh + 1) return; // leave zooming and a page that scrolls alone
      e.preventDefault();
      const by = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      scrollTo = clamp(scrollTo + by * (e.deltaMode ? 30 : 1), 0, maxScroll);
    },
    { passive: false },
  );
  for (const p of towels) {
    const link = p.el.querySelector('a');
    link?.addEventListener('focus', () => {
      wall.scrollLeft = 0;
      if (!link.matches(':focus-visible')) return;
      keyed = p;
      scrollTo = clamp(PAD + p.i * (W + GAP) + W / 2 - vw / 2, 0, maxScroll);
    });
    link?.addEventListener('blur', () => {
      if (keyed !== p) return;
      keyed = null;
      mouse.on = false;
    });
  }

  // ---- simulation ----
  const line = { y: new Float32Array(LN), v: new Float32Array(LN) };
  const lineAt = (x) => {
    const f = clamp(x / vw, 0, 1) * (LN - 1);
    const i = Math.min(LN - 2, f | 0);
    return line.y[i] + (line.y[i + 1] - line.y[i]) * (f - i);
  };
  let time = 0;
  let strongest = 0;
  let nudge = false;
  let ready = false;

  function step(dt) {
    time += dt;
    const calm = reducedMotion.matches;
    const ease = (rate) => 1 - Math.exp(-rate * dt);
    const old = scroll;
    scroll += (scrollTo - scroll) * (calm ? 1 : ease(nudge ? 3.5 : 7));
    if (Math.abs(scrollTo - scroll) < 1) nudge = false;
    const slid = scroll - old;
    if (keyed) point(keyed.cx || 0, (keyed.top || 0) + H * 0.45);
    const { sx, sy } = mouse;
    mouse.sx += (mouse.x - mouse.sx) * ease(16);
    mouse.sy += (mouse.y - mouse.sy) * ease(16);
    mouse.vx += ((mouse.sx - sx) / dt - mouse.vx) * ease(12);
    mouse.vy += ((mouse.sy - sy) / dt - mouse.vy) * ease(12);
    // the wake builds quickly and settles slowly
    const fast = Math.max(900, Math.hypot(mouse.vx, mouse.vy));
    const settle = ease(Math.hypot(mouse.vx, mouse.vy) / fast > Math.hypot(mouse.wx, mouse.wy) ? 9 : 2.2);
    mouse.wx += (mouse.vx / fast - mouse.wx) * settle;
    mouse.wy += (mouse.vy / fast - mouse.wy) * settle;
    const mx = mouse.sx;
    const my = mouse.sy;

    // How close the cursor is to each towel. The nearest one wins, without a hard switch.
    let best = 0;
    for (const p of towels) {
      p.cx = PAD + p.i * (W + GAP) + W / 2 - scroll + p.push;
      p.top = LINE - W * 0.012 + lineAt(p.cx);
      p.qx = clamp(mx, p.cx - W / 2, p.cx + W / 2);
      p.qy = clamp(my, p.top, p.top + H);
      p.d = Math.hypot(mx - p.qx, my - p.qy);
      p.want = mouse.on ? Math.exp(-((p.d / settings.reach) ** 2)) : 0;
      best = Math.max(best, p.want);
    }
    strongest = 0;
    for (const p of towels) {
      const t = best > 0.001 ? p.want * (p.want / best) ** 3 : 0;
      p.near += (t - p.near) * ease(t > p.near ? 5.5 : 3.2);
      p.inside += ((mouse.on && p.d < 1 ? 1 : 0) - p.inside) * ease(6);
      strongest = Math.max(strongest, p.near);
      if (p.turnsTo) {
        p.turn = calm ? 1 : p.turn + dt / 0.55;
        if (p.turn >= 1) Object.assign(p, { shows: p.turnsTo, turnsTo: null, turn: 0 });
      }
    }
    for (const p of towels) {
      let push = 0;
      for (const q of towels) push += Math.sign(p.i - q.i) * q.near * W * settings.grow * 0.62;
      p.push += (push - p.push) * ease(5);
    }

    // The line gives a little under the towels, and towards the cursor.
    for (let i = 0; i < LN; i++) {
      const x = (i / (LN - 1)) * vw;
      let t = 0;
      if (!calm) {
        for (const p of towels) t += (p.near * 0.022 + 0.016) * settings.sag * H * Math.exp(-(((x - p.cx) / (W * 0.75)) ** 2));
        if (mouse.on) {
          const dy = my - LINE;
          t += dy * 0.4 * settings.pull * Math.min(1, settings.sag) * Math.exp(-((dy / 60) ** 2) - ((x - mx) / 90) ** 2);
        }
      }
      line.v[i] += (130 * (t - line.y[i]) - 11 * line.v[i]) * dt;
    }
    for (let i = 0; i < LN; i++) line.y[i] += line.v[i] * dt;

    const wind = calm ? 0 : settings.breeze;
    const stiff = 90 - settings.thickness * 54;
    const damp = 3.8 + settings.thickness * 10;
    const s2 = 2 * (H * 0.27) ** 2;
    for (const p of towels) {
      p.seen = p.cx > -W * 1.5 && p.cx < vw + W * 1.5;
      if (!p.seen) {
        p.off.fill(0);
        p.vel.fill(0);
        continue;
      }
      const s = 1 + settings.grow * p.near;
      const felt = Math.exp(-((p.d / settings.reach) ** 2)) * (mouse.on ? 1 : 0);
      // Outside the towel: its nearest edge is drawn out towards the cursor.
      const ex = (mx - p.qx) * 1.05 * settings.pull * felt;
      const ey = (my - p.qy) * 1.05 * settings.pull * felt;
      // Inside: the whole sheet leans after the cursor and swells beneath it.
      const lx = (mx - p.cx) * 0.07 * settings.pull * p.inside;
      const ly = (my - p.top - H / 2) * 0.05 * settings.pull * p.inside;
      const { off, vel, pos } = p;
      const gust = wind * W * (0.03 + 0.05 * Math.sin(time * 0.7 - p.i * 0.8) + 0.02 * Math.sin(time * 1.9 - p.i * 1.4));
      const fastX = clamp(mouse.vx, -1500, 1500);
      const fastY = clamp(mouse.vy, -1500, 1500);
      for (let k = 0, n = 0; n < N; n++, k += 2) {
        const u = uv[k];
        const v = uv[k + 1];
        const hx = p.cx + (u - 0.5) * W;
        const hy = p.top + v * H;
        const low = Math.max(0, v);
        let tx = (u - 0.5) * W * (s - 1);
        let ty = v * H * (s - 1);
        let lead = 0;
        ty += (lineAt(hx + tx) - lineAt(p.cx)) * Math.exp(-low * 3) * (1 - 0.4 * p.near);
        if (!calm) {
          const r2 = ((hx - p.qx) ** 2 + (hy - p.qy) ** 2) / s2;
          const near = 0.45 * Math.exp(-r2) + 0.55 * Math.exp(-r2 * 7); // a broad swell with a narrow tip
          const m2 = ((hx - mx) ** 2 + (hy - my) ** 2) / s2;
          const under = Math.exp(-m2) * p.inside * settings.pull;
          const hang = Math.min(1, low * 2); // the line holds the top fast
          tx += (ex * near + lx + ((hx - mx) * 0.17 + fastX * 0.022) * under) * hang;
          ty += (ey * near + ly + ((hy - my) * 0.13 + fastY * 0.022) * under) * hang;
          tx += gust * low ** 1.4;
          ty -= Math.abs(gust) * 0.25 * low * low;
          // A quick pass of the cursor stirs the air, even over towels it doesn't touch.
          const air = Math.exp(-m2 / 1.6) * low * dt;
          vel[k] += fastX * air * 1.6;
          vel[k + 1] += fastY * air * 0.5;
          lead = Math.max(near * felt, under);
          off[k] += slid * 0.3 * low ** 1.3;
        }
        // Points near the cursor answer quickly, points further away follow late.
        const x = n % NX;
        const l = x ? k - 2 : k;
        const r = x < NX - 1 ? k + 2 : k;
        const t = n >= NX ? k - NX * 2 : k;
        const b = n < N - NX ? k + NX * 2 : k;
        const ks = stiff * (0.45 + 1.25 * lead);
        vel[k] += (ks * (tx - off[k]) + 900 * ((off[l] + off[r] + off[t] + off[b]) / 4 - off[k]) - damp * vel[k]) * dt;
        vel[k + 1] += (ks * (ty - off[k + 1]) + 900 * ((off[l + 1] + off[r + 1] + off[t + 1] + off[b + 1]) / 4 - off[k + 1]) - damp * vel[k + 1]) * dt;
      }
      for (let k = 0; k < N * 2; k += 2) {
        off[k] += vel[k] * dt;
        off[k + 1] += vel[k + 1] * dt;
        pos[k] = p.cx + (uv[k] - 0.5) * W + off[k];
        pos[k + 1] = p.top + uv[k + 1] * H + off[k + 1];
      }
    }
    colour(dt, ease(3.2));
  }

  // ---- the page takes the colours of the story in focus ----
  const page = { page: rgb(REST.page), ink: rgb(REST.ink), held: 0, on: null, now: null };
  function colour(dt, e) {
    const top = towels.reduce((a, b) => (b.near > a.near ? b : a));
    const want = top.near > 0.7 ? top : top.near < 0.25 ? null : page.on;
    if (want !== page.now) Object.assign(page, { now: want, held: 0 });
    page.held += dt;
    if (page.held > 0.35 && page.on !== page.now) {
      page.on = page.now; // after a beat, so sweeping across doesn't flash
      onStory(page.on);
    }
    for (const k of ['page', 'ink']) {
      const to = rgb(((settings.colour && page.on) || REST)[k]);
      for (let i = 0; i < 3; i++) page[k][i] += (to[i] - page[k][i]) * e;
    }
  }

  // ---- drawing ----
  let painted = '';
  let ends = '';
  function draw() {
    const [paper, ink] = [css(page.page), css(page.ink)];
    if (painted !== paper + ink) {
      painted = paper + ink;
      root.style.setProperty('--paper', paper);
      root.style.setProperty('--ink', ink);
    }
    const more = [scrollTo > 4, scrollTo < maxScroll - 4];
    if (ends !== String(more)) {
      ends = String(more);
      onEnds(...more);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(3, vh * 0.0045);
    ctx.beginPath();
    for (let i = 0; i < LN; i++) ctx.lineTo((i / (LN - 1)) * vw, LINE + line.y[i]);
    ctx.stroke();

    const calm = reducedMotion.matches;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.view, vw, vh);
    gl.uniform2f(U.size, W, H);
    gl.uniform2f(U.mouse, mouse.sx, mouse.sy);
    gl.uniform2f(U.wake, mouse.wx, mouse.wy);
    gl.uniform1f(U.others, clamp(strongest * 1.15, 0, 1));
    gl.uniform1f(U.time, calm ? 0 : time);
    gl.uniform1f(U.breeze, calm ? 0 : settings.breeze);
    gl.uniform1f(U.soft, settings.soft);
    gl.uniform1f(U.folds, settings.folds);
    gl.uniform1f(U.linen, settings.linen);
    for (const p of [...towels].sort((a, b) => a.near - b.near)) {
      const { el, near } = p;
      // the real link and label ride along with the cloth
      el.style.transform = `translate3d(${p.cx - W / 2}px, ${p.top - box.top}px, 0)`;
      el.style.setProperty('--grown', 1 + settings.grow * near);
      if (!ready || !p.seen || !p.shows) continue;
      gl.uniform1f(U.focus, near);
      gl.uniform1f(U.seed, p.i * 2.4);
      gl.uniform1f(U.faded, p.paths ? 0 : settings.faded);
      gl.uniform1i(U.soon, p.paths ? 0 : 1);
      gl.uniform2f(U.patchAt, ...(p.patchAt ?? [0.68, 0.822]));
      gl.uniform3fv(U.patchInk, p.patch[0]);
      gl.uniform3fv(U.patchText, p.patch[1]);
      gl.uniform3fv(U.inks, p.colours);
      gl.uniform2f(U.touch, (p.qx - p.cx) / W + 0.5, (p.qy - p.top) / H);
      gl.uniform1f(U.grip, calm ? 0 : near * settings.ripples);
      gl.uniform1f(U.turn, p.turnsTo ? clamp(p.turn, 0, 1) : 0);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, labels[p.shows.lang]);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, labels[(p.turnsTo || p.shows).lang]);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, p.turnsTo || p.shows);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, p.shows);
      gl.bindVertexArray(p.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, p.buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, p.pos);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    }
  }

  let last = 0;
  let bank = 0;
  let frame;
  function loop(now) {
    bank += Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    while (bank >= DT) {
      step(DT);
      bank -= DT;
    }
    draw();
    frame = requestAnimationFrame(loop);
  }

  layout();
  const resized = new ResizeObserver(layout);
  resized.observe(wall);
  window.addEventListener('resize', layout);
  window.addEventListener('scroll', layout, { passive: true });
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame);
    resized.disconnect();
    canvas.remove();
    lineCanvas.remove();
    root.classList.remove('cloth');
    for (const k of ['--paper', '--ink']) root.style.removeProperty(k);
    for (const p of towels) p.el.removeAttribute('style');
    onLost();
  });

  // Once the first towels are here, the line slides in from the right to show that it moves.
  const first = show(state.lang).slice(0, shown + 1);
  Promise.all(first).then(() => {
    if (!reducedMotion.matches && scrollTo === 0 && maxScroll > 0) {
      scroll = -W * 0.9;
      nudge = true;
    }
    ready = true;
    root.classList.add('hung');
  });
  step(DT);
  frame = requestAnimationFrame(loop);

  return {
    layout,
    show,
    preload: (lang) => towels.forEach((p) => picture(p, lang).catch(() => {})),
    // along by whole towels, so the one that was half hidden comes fully into view
    move(dir) {
      const one = W + GAP;
      scrollTo = clamp((Math.round(scrollTo / one) + dir * Math.max(1, shown)) * one, 0, maxScroll);
    },
    debug: () => ({ W, H, LINE, scroll, maxScroll, shown, time, near: towels.map((p) => +p.near.toFixed(2)), on: page.on?.id ?? null }),
  };
}
