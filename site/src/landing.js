import { inject } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';
import { state, save, reducedMotion } from './state.js';

inject();
injectSpeedInsights();

const root = document.documentElement;
const wall = document.querySelector('.wall');
const arrows = document.querySelector('.arrows');

// ---- Language: every text carries both versions (see vite.config.js) --------
function renderLang() {
  const { lang } = state;
  root.lang = lang;
  for (const el of document.querySelectorAll('[data-en]')) el.textContent = el.dataset[lang];
  for (const el of document.querySelectorAll('[data-aria-en]')) el.setAttribute('aria-label', el.getAttribute(`data-aria-${lang}`));
  for (const el of document.querySelectorAll('[data-href-en]')) el.href = el.getAttribute(`data-href-${lang}`);
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
}
for (const b of document.querySelectorAll('[data-lang]')) {
  b.addEventListener('click', () => {
    state.lang = b.dataset.lang;
    save();
    renderLang();
  });
}
renderLang();

// ---- The wall: arrows for anyone who can't scroll sideways ------------------
function renderArrows() {
  const room = wall.scrollWidth - wall.clientWidth;
  arrows.hidden = room < 2;
  arrows.children[0].disabled = wall.scrollLeft < 2;
  arrows.children[1].disabled = wall.scrollLeft > room - 2;
}
arrows.addEventListener('click', (e) => {
  const step = e.target.closest('[data-step]')?.dataset.step;
  if (!step) return;
  const [a, b] = wall.querySelectorAll('li');
  const pitch = b.offsetLeft - a.offsetLeft;
  const by = Math.max(1, Math.floor(wall.clientWidth / pitch) - 1);
  wall.scrollBy({ left: step * by * pitch, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
});
wall.addEventListener('scroll', renderArrows, { passive: true });
new ResizeObserver(renderArrows).observe(wall);

// Night falls on the page once the story that can be read is behind you.
new IntersectionObserver(([e]) => root.classList.toggle('night', e.intersectionRatio < 0.3), { threshold: [0.3] }).observe(
  document.querySelector('a.poster'),
);
