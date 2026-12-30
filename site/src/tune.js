// The control panel for the tea towels, at /?tune. What you set here is kept in this browser
// only: to make it everyone's, copy the settings into `settings` in cloth.js.
import { settings } from './cloth.js';

const KEEP = 'scealta-towels';
const defaults = { ...settings };
const CONTROLS = [
  ['pull', 'Pull towards the cursor', 0, 2, 0.05],
  ['reach', 'How far away it’s felt', 60, 320, 5],
  ['thickness', 'Thickness, water to honey', 0, 1, 0.05],
  ['ripples', 'Ripples under the cursor', 0, 2, 0.05],
  ['folds', 'Folds in the cloth', 0, 2, 0.05],
  ['breeze', 'Breeze', 0, 1, 0.05],
  ['sag', 'Give in the line', 0, 3, 0.05],
  ['grow', 'Growth in focus', 0, 0.3, 0.01],
  ['soft', 'Blur on the others', 0, 16, 0.5],
  ['faded', 'Fade on coming soon', 0, 1, 0.05],
  ['linen', 'Linen texture', 0, 2, 0.05],
];

const make = (tag, props, ...inside) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...inside);
  return el;
};

export function openPanel(changed) {
  try {
    const kept = JSON.parse(localStorage.getItem(KEEP)) || {};
    for (const k in defaults) if (typeof kept[k] === typeof defaults[k]) settings[k] = kept[k];
  } catch {
    /* storage is blocked, so start from the defaults */
  }
  const update = () => {
    try {
      localStorage.setItem(KEEP, JSON.stringify(settings));
    } catch {
      /* as above */
    }
    render();
    changed();
  };

  const rows = CONTROLS.map(([key, name, min, max, step]) => {
    const input = make('input', { type: 'range', min, max, step });
    const value = make('output', {});
    input.addEventListener('input', () => {
      settings[key] = +input.value;
      update();
    });
    return { key, input, value, row: make('label', {}, make('span', { textContent: name }), value, input) };
  });
  const colour = make('input', { type: 'checkbox' });
  colour.addEventListener('change', () => {
    settings.colour = colour.checked;
    update();
  });
  const copy = make('button', { type: 'button', textContent: 'Copy settings' });
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(settings));
      copy.textContent = 'Copied';
    } catch {
      copy.textContent = 'Could not copy';
    }
    setTimeout(() => (copy.textContent = 'Copy settings'), 1500);
  });
  const reset = make('button', { type: 'button', textContent: 'Reset' });
  reset.addEventListener('click', () => {
    Object.assign(settings, defaults);
    update();
  });

  function render() {
    for (const { key, input, value } of rows) {
      input.value = settings[key];
      value.textContent = settings[key];
    }
    colour.checked = settings.colour;
  }
  render();
  changed();

  const panel = make(
    'details',
    { className: 'tune', open: true },
    make('summary', { textContent: 'Tea towel controls' }),
    ...rows.map((r) => r.row),
    make('label', {}, make('span', { textContent: 'Page takes the story’s colour' }), colour),
    make('div', {}, copy, reset),
  );
  panel.addEventListener('keydown', (e) => e.stopPropagation()); // arrow keys move a slider, not the line
  panel.addEventListener('wheel', (e) => e.stopPropagation());
  document.head.append(
    make('style', {
      textContent: `
.tune { position: fixed; right: 20px; bottom: 20px; z-index: 20; width: 270px; max-height: calc(100vh - 40px); overflow: auto; padding: 0 16px; border-radius: 12px; background: #10140a; color: #f6f3ea; font-size: 13px; line-height: 1.3; box-shadow: 0 0 0 1px #f6f3ea55; }
.tune:not([open]) { width: auto; }
.tune summary { padding: 12px 0; cursor: pointer; font-size: 15px; }
.tune label { display: grid; grid-template-columns: 1fr auto; gap: 2px 8px; margin-bottom: 9px; }
.tune input { margin: 0; accent-color: #b9d84a; }
.tune input[type='range'] { grid-column: 1 / -1; width: 100%; }
.tune div { display: flex; gap: 8px; padding: 4px 0 16px; }
.tune button { padding: 8px 14px; border-radius: 20px; background: #b9d84a; color: #10140a; }`,
    }),
  );
  document.body.append(panel);
}
