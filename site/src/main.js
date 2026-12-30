import { inject } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createIcons, VolumeX, Volume2, Music, ArrowDown, ArrowUp, ArrowUpRight } from 'lucide';
import { state, save, reducedMotion } from './state.js';
import { salmonPaths } from './stories.js';
import { strings, applyStrings } from './i18n.js';
import { buildTitle, fontsReady, animateTitle, showTitle } from './title.js';
import { createPortal } from './portal.js';
import { createProgress } from './progress.js';
import { createSoundscape } from './soundscape.js';

// Initialize Vercel Web Analytics, and real visitors' load and response times
inject();
injectSpeedInsights();

gsap.registerPlugin(ScrollTrigger);

// Lucide's note, struck through: the set has no "music off" of its own
const [svg, attrs] = Music;
const MusicOff = [
  svg,
  attrs,
  [
    ['path', { d: 'M9 18V9' }],
    ['path', { d: 'M9 5l12-2v12' }],
    ['circle', { cx: '6', cy: '18', r: '3' }],
    ['path', { d: 'M15.4 14.6A3 3 0 0 0 19.5 18.6' }],
    ['path', { d: 'm2 2 20 20' }],
  ],
];
const icons = { VolumeX, Volume2, Music, MusicOff, ArrowDown, ArrowUp, ArrowUpRight };
const root = document.documentElement;
const musicBtns = document.querySelectorAll('[data-control="music"]'); // top bar, and the corner on narrow screens
const splash = document.getElementById('splash');
const titleEl = document.getElementById('splash-title');
const portalEl = splash.querySelector('.portal');

let title = null; // { chars, portal } for the current language
let portal = null; // 2D zoom (fallback)
let splash3d = null; // 3D title, salmon and fly-through
let introTl = null;
// The music waits for the opening picture: on a slow connection 6 MB of audio would hold up
// the salmon and the 3D version by half a minute.
let openingShown;
const opening = new Promise((resolve) => (openingShown = resolve));
let playing = false; // whether the browser is really letting the music out
const soundscape = createSoundscape((on) => {
  playing = on;
  showSound();
}, opening);
if (import.meta.env.DEV) window.soundscape = soundscape;
const progress = createProgress(document.querySelector('.progress'), document.querySelector('.rail'), (pos) => {
  soundscape.setPosition(pos);
  root.classList.toggle('past-splash', pos > 0.5);
});

// With motion off there is no zoom to report progress, so the plain scroll does.
let plainProgress = null;
function trackPlainScroll(on) {
  plainProgress?.kill();
  plainProgress = on
    ? ScrollTrigger.create({
        trigger: splash,
        start: 'top top',
        end: 'bottom top',
        onUpdate: (self) => progress.set(self.progress),
        onRefresh: (self) => progress.set(self.progress),
      })
    : null;
}

// In the flat version each later scene is its own section: the rail fills as it
// scrolls up into view. (In 3D the pinned splash reports the whole journey itself.)
let sceneProgress = [];
function trackScenes(on) {
  sceneProgress.forEach((t) => t.kill());
  sceneProgress = on
    ? [...document.querySelectorAll('.scene:not(.scene--first)')].map((el) => {
        const n = parseInt(el.id.slice(-2), 10);
        const set = (self) => self.progress > 0 && progress.set(n - 1 + self.progress);
        return ScrollTrigger.create({ trigger: el, start: 'top bottom', end: 'top top', onUpdate: set, onRefresh: set });
      })
    : [];
  // the story's name and scroll cue belong to the scenes: show them once scene 01 is half in
  if (on)
    sceneProgress.push(
      ScrollTrigger.create({
        trigger: '#scene-01',
        start: 'top 50%',
        onEnter: () => root.classList.add('in-scene'),
        onLeaveBack: () => root.classList.remove('in-scene'),
      }),
    );
}

// A browser with no usable GPU draws in software, far too slowly for the 3D: it gets the
// flat version. ?3d=force skips that check, to test the 3D path on such a machine. Too slow
// to answer counts as no GPU. A browser the worker can't test in is asked here instead,
// which is quick wherever there is no software fallback to start up.
const gpu = new Promise((resolve) => {
  const direct = () => {
    try {
      resolve(!!document.createElement('canvas').getContext('webgl2'));
    } catch {
      resolve(false);
    }
  };
  let worker;
  try {
    worker = new Worker(new URL('./gpu.worker.js', import.meta.url), { type: 'module' });
  } catch {
    return direct();
  }
  const timer = setTimeout(() => done(false), 2000);
  const done = (answer) => {
    clearTimeout(timer);
    worker.terminate();
    if (answer === null) direct();
    else resolve(answer);
  };
  worker.onmessage = (e) => done(e.data);
  worker.onerror = () => done(null);
  worker.postMessage(new URLSearchParams(location.search).get('3d') === 'force');
});

function setIcon(button, name) {
  const old = button.querySelector('svg, i');
  const i = document.createElement('i');
  i.dataset.lucide = name;
  i.setAttribute('aria-hidden', 'true');
  old.replaceWith(i);
  createIcons({ icons, nameAttr: 'data-lucide' });
}

// ---- Language --------------------------------------------------------------
function renderLang() {
  applyStrings(state.lang);
  progress.refresh(); // the rail names the next scene
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang));
}
for (const b of document.querySelectorAll('[data-lang]')) {
  b.addEventListener('click', () => {
    if (b.dataset.lang === state.lang) return;
    state.lang = b.dataset.lang;
    save();
    history.replaceState(history.state, '', salmonPaths[state.lang] + location.search + location.hash);
    renderLang();
    setupTitle({ animate: false });
  });
}

// ---- Sound -----------------------------------------------------------------
// The music follows the reading position (see soundscape.js).
// It starts by itself where the browser allows it; elsewhere, with the reader's first click,
// tap or key press. The buttons show what is really playing, so until then they read "off".
const musicOn = () => state.sound && playing;
function showSound() {
  const on = musicOn();
  for (const b of musicBtns) {
    b.setAttribute('aria-pressed', String(on));
    setIcon(b, b.dataset.icons.split(' ')[on ? 0 : 1]);
  }
  root.dataset.sound = on ? 'on' : 'off';
}
function renderSound() {
  showSound();
  soundscape.setEnabled(state.sound && !document.hidden); // quiet while another tab is in front
}
for (const b of musicBtns) {
  b.addEventListener('click', () => {
    state.sound = !musicOn();
    save();
    renderSound();
  });
}
for (const type of ['pointerup', 'keydown', 'click']) {
  document.addEventListener(type, (e) => {
    if (state.sound && !playing && !e.target.closest?.('[data-control="music"]')) renderSound();
  });
}
document.addEventListener('visibilitychange', renderSound);

// ---- Motion ----------------------------------------------------------------
// Off (the system's reduced motion setting): CSS animations hold still, the intro jumps to its end,
// and the zoom through the title becomes a plain scroll.
function renderMotion() {
  const off = state.motion === 'off';
  root.dataset.motion = state.motion;
  if (!title) return; // first render, before the title exists
  if (off) {
    introTl?.progress(1); // never leave the title half-drawn
    if (splash3d) {
      splash3d.destroy();
      splash3d = null;
      moveCopy(false);
      startDOM({ animate: false });
    }
    portal?.disableZoom();
    trackPlainScroll(true);
  } else if (!splash3d) {
    setupTitle({ animate: false }); // try 3D again, or re-enable the 2D zoom
  }
}
reducedMotion.addEventListener('change', () => {
  state.motion = reducedMotion.matches ? 'off' : 'on';
  renderMotion();
});

// ---- Begin -----------------------------------------------------------------
document.querySelector('[data-begin]').addEventListener('click', () => {
  if (splash3d) return splash3d.goToScene(state.motion === 'off' ? 'auto' : 'smooth');
  const target = document.getElementById('scene-01');
  target.focus({ preventScroll: true });
  if (state.motion === 'off') return target.scrollIntoView({ behavior: 'auto' });
  // a slow glide through the 2D zoom, as in 3D; the reader's own scroll takes over
  const pos = { y: window.scrollY };
  const glide = gsap.to(pos, {
    y: target.getBoundingClientRect().top + window.scrollY,
    duration: 6,
    ease: 'power2.inOut',
    onUpdate: () => window.scrollTo(0, pos.y),
  });
  const stop = () => {
    glide.kill();
    for (const e of ['wheel', 'touchstart', 'keydown']) window.removeEventListener(e, stop);
  };
  for (const e of ['wheel', 'touchstart', 'keydown']) window.addEventListener(e, stop, { passive: true });
  glide.eventCallback('onComplete', stop);
});

// ---- Credits ---------------------------------------------------------------
// The chapter progress and scroll cue make way once the credits are in view, and the link
// at the bottom goes back to the title (the pinned 3D journey included).
new IntersectionObserver(([e]) => root.classList.toggle('at-end', e.isIntersecting)).observe(document.getElementById('credits'));
document.querySelector('[data-back-to-top]').addEventListener('click', (e) => {
  e.preventDefault();
  window.scrollTo({ top: 0, behavior: state.motion === 'off' ? 'auto' : 'smooth' });
  splash.focus({ preventScroll: true });
});

// ---- Rain ------------------------------------------------------------------
function makeRain() {
  const box = document.querySelector('.splash__rain');
  const count = window.innerWidth < 600 ? 40 : 70;
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const frag = document.createDocumentFragment();
  for (let k = 0; k < count; k++) {
    const s = document.createElement('span');
    s.style.left = `${rand() * 100}%`;
    s.style.top = `${rand() * 100}%`;
    s.style.height = `${[5, 7, 9, 12][Math.floor(rand() * 4)]}px`;
    s.style.opacity = [0.18, 0.28, 0.4][Math.floor(rand() * 3)];
    s.style.animationDuration = `${1.6 + rand() * 1.6}s`;
    s.style.animationDelay = `${-rand() * 3}s`;
    frag.append(s);
  }
  box.append(frag);
}

// ---- Title, portal and 3D ---------------------------------------------------
// With motion on and WebGL available the title, salmon and fly-through are 3D
// (src/three/). Otherwise, or if 3D takes too long to load, the 2D version runs.
function showPortal(animate) {
  gsap.to(portalEl, { autoAlpha: 1, duration: animate ? 1.4 : 0, ease: 'power1.out' });
}

const FADE = ['.splash__salmon', '.splash__choice', '.splash__rain'];

function startDOM({ animate }) {
  root.classList.remove('is-3d', 'flat-off');
  portal ??= createPortal({
    splash,
    title: titleEl,
    letter: () => title.portal,
    portal: portalEl,
    image: portalEl.querySelector('.portal__img'),
    fade: FADE,
    onChapter: progress.set,
  });
  if (animate) {
    // letters thicken in, and the window into scene 01 opens once its letter is drawn
    introTl = gsap
      .timeline()
      .add(
        animateTitle(titleEl, title.chars, {
          onPortalLetterDone: () => {
            portal.refresh(); // kerning returns once the letters are released, so re-measure
            showPortal(true);
          },
        }),
      )
      .from('.splash__salmon img', { xPercent: -6, autoAlpha: 0, duration: 2, ease: 'power3.out' }, 0.9)
      .from('.splash__choice', { y: 12, autoAlpha: 0, duration: 0.9, ease: 'power3.out' }, 1.8);
  } else {
    showTitle(titleEl, title.chars);
    showPortal(false);
  }
  portal.refresh();
  if (state.motion === 'on') portal.enableZoom();
  trackPlainScroll(state.motion !== 'on');
  trackScenes(true);
  ScrollTrigger.refresh();
}

// In 3D each scene's text sits on the pinned splash, over the live scene; it goes back
// into its own section for the flat version. data-scene-copy is the scene number.
const sceneCopy = [...document.querySelectorAll('[data-scene-copy]')];
const sceneOf = (el) => document.getElementById(`scene-${el.dataset.sceneCopy.padStart(2, '0')}`);
const moveCopy = (to3d) => {
  for (const el of sceneCopy) (to3d ? splash : sceneOf(el)).append(el);
  gsap.set(sceneCopy, { clearProps: 'all' });
  root.classList.toggle('in-scene', !to3d);
};
const shown = {};
function showScene(n, t) {
  // t: 0 hidden -> 1 shown, scrubbed with the scroll as you arrive in scene n
  if (shown[n] === t) return;
  shown[n] = t;
  gsap.set(sceneCopy.filter((el) => el.dataset.sceneCopy === String(n)), { autoAlpha: t, y: (1 - t) * 14 });
  root.classList.toggle('in-scene', Object.values(shown).some((v) => v > 0.5));
}

async function start3D({ animate }) {
  root.classList.add('is-3d');
  moveCopy(true);
  showTitle(titleEl, title.chars); // the invisible DOM title is the 3D title's layout
  if (animate) gsap.set('.splash__choice', { autoAlpha: 0 }); // the 3D intro brings the choice in
  if (!splash3d) {
    const pending = import('./three/splash3d.js').then(({ createSplash3D }) =>
      createSplash3D({
        splash,
        host: splash.querySelector('.splash__stage'),
        titleEl,
        getTitle: () => title,
        salmonEl: splash.querySelector('.splash__salmon'),
        fade: '.splash__choice',
        onScene: showScene,
        onChapter: progress.set,
      }),
    );
    const timeout = new Promise((resolve) => setTimeout(() => resolve(null), 2500));
    splash3d = await Promise.race([pending, timeout]).catch((e) => (console.warn('3D unavailable:', e), null));
    if (!splash3d) pending.then((late) => late?.destroy()).catch(() => {});
  } else {
    splash3d.relayout();
  }
  if (!splash3d || state.motion !== 'on') {
    splash3d?.destroy();
    splash3d = null;
    root.classList.remove('is-3d');
    moveCopy(false);
    gsap.set('.splash__choice', { clearProps: 'opacity,visibility,transform' });
    return false;
  }
  portal?.disableZoom();
  trackPlainScroll(false);
  trackScenes(false);
  if (animate) introTl = splash3d.intro();
  else splash3d.showStill();
  splash3d.enableZoom();
  ScrollTrigger.refresh();
  return true;
}

async function setupTitle({ animate }) {
  title = buildTitle(titleEl, strings[state.lang].title);
  const [hasGPU] = await Promise.all([gpu, fontsReady()]);
  if (state.motion === 'on' && hasGPU && (await start3D({ animate }))) return;
  startDOM({ animate: animate && state.motion === 'on' });
}

createIcons({ icons, nameAttr: 'data-lucide' });
save(); // the landing page follows the language of the address they came in by
renderLang();
renderMotion();
renderSound();
makeRain();
setupTitle({ animate: state.motion === 'on' }).finally(() => {
  // by 2 s into the intro the salmon is in view; the timer covers an intro that is cut short
  if (introTl) introTl.call(openingShown, null, 2);
  setTimeout(openingShown, introTl ? 6000 : 500);
});
requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('ready')));
