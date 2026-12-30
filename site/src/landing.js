import { inject } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';
import { state, save, reducedMotion } from './state.js';
import { gpu } from './gpu.js';
import { hangTowels } from './cloth.js';

inject();
injectSpeedInsights();

const root = document.documentElement;
const wall = document.querySelector('.wall');
const summary = document.querySelector('.summary');
const [back, next] = document.querySelectorAll('.arrow');
const langButtons = document.querySelectorAll('[data-lang]');
let line = null; // the washing line, or null where the towels are plain pictures
let story = null; // the one in focus

// ---- Language: every text carries both versions (see vite.config.js) --------
function renderLang() {
  const { lang } = state;
  root.lang = lang;
  for (const el of document.querySelectorAll('[data-en]')) el.textContent = el.dataset[lang];
  for (const attr of ['aria-label', 'alt', 'href', 'src'])
    for (const el of document.querySelectorAll(`[data-${attr}-en]`)) el.setAttribute(attr, el.getAttribute(`data-${attr}-${lang}`));
  for (const b of langButtons) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
  if (story) summary.textContent = story.about[lang];
  line?.show(lang);
}
for (const b of langButtons) {
  b.addEventListener('pointerenter', () => line?.preload(b.dataset.lang));
  b.addEventListener('click', () => {
    state.lang = b.dataset.lang;
    save();
    renderLang();
  });
}

// ---- What the story in focus is about ---------------------------------------
let telling;
function tell(p) {
  story = p;
  clearTimeout(telling);
  summary.classList.remove('on');
  if (!p) return;
  // the old one fades out before the new one comes in
  telling = setTimeout(
    () => {
      summary.textContent = p.about[state.lang];
      summary.classList.add('on');
    },
    summary.textContent ? 180 : 0,
  );
}

// ---- Arrows, for anyone who doesn't scroll sideways -------------------------
function renderArrows(before, after) {
  back.disabled = !before;
  next.disabled = !after;
}
function plainEnds() {
  if (!line) renderArrows(wall.scrollLeft > 2, wall.scrollLeft < wall.scrollWidth - wall.clientWidth - 2);
}
function move(dir) {
  if (line) line.move(dir);
  else wall.scrollBy({ left: dir * wall.clientWidth * 0.7, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
}
back.addEventListener('click', () => move(-1));
next.addEventListener('click', () => move(1));
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
  if (e.key === 'ArrowRight') move(1);
  else if (e.key === 'ArrowLeft') move(-1);
});
wall.addEventListener('scroll', plainEnds, { passive: true });
window.addEventListener('resize', plainEnds);

renderLang();
plainEnds();
gpu
  .then((ok) =>
    ok
      ? hangTowels(wall, {
          onStory: tell,
          onEnds: renderArrows,
          onLost() {
            line = null;
            tell(null);
            plainEnds();
          },
        })
      : null,
  )
  .catch(() => null)
  .then((hung) => {
    line = hung;
    root.classList.add('ready');
    plainEnds();
    if (line && new URLSearchParams(location.search).has('tune')) import('./tune.js').then((m) => m.openPanel(line.layout));
    if (import.meta.env.DEV) window.washing = line;
  });
