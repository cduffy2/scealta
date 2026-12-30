import { pathLang } from './stories.js';

// Reader preferences. Storage is a convenience only: every read and write is guarded,
// and the page works the same when it is unavailable (private windows, blocked storage).
const KEY = 'bradan-prefs';

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

const saved = load();
export const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

export const state = {
  lang: pathLang(location.pathname) ?? (saved.lang === 'ga' ? 'ga' : 'en'), // a story's address decides
  motion: reducedMotion.matches ? 'off' : 'on', // the system setting decides
  // Music plays unless the reader has turned it off, now or on an earlier visit.
  sound: saved.music !== false,
};

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ lang: state.lang, music: state.sound }));
  } catch {
    /* storage unavailable: preferences last for this visit only */
  }
}
