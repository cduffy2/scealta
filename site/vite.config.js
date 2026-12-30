import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { stories, salmonPaths, towelSrc } from './src/stories.js';

const root = path.dirname(fileURLToPath(import.meta.url));

// A text in both languages: landing.js swaps it when the reader changes language.
const both = (tag, cls, t) => `<${tag} class="${cls}" data-en="${t.en}" data-ga="${t.ga}">${t.en}</${tag}>`;
const attr = (name, t) => `${name}="${t.en}" data-${name}-en="${t.en}" data-${name}-ga="${t.ga}"`;

// The pictures are what shows without WebGL. With it, cloth.js draws the towels and these stay
// as the links, labels and descriptions.
function towel({ id, title, about, paths }, i) {
  const src = { en: towelSrc(id, 'en'), ga: towelSrc(id, 'ga') };
  const inner = `
          <img class="towel__art" ${attr('src', src)} ${attr('alt', title)} width="720" height="1124" draggable="false" ${i > 3 ? 'loading="lazy"' : ''} />
          ${paths ? both('span', 'towel__status', { en: 'Read the story', ga: 'Léigh an scéal' }) : both('span', 'towel__status', { en: 'Coming soon', ga: 'Ag teacht go luath' })}`;
  return `<li data-story="${id}">
        ${paths ? `<a class="towel" ${attr('href', paths)} draggable="false">${inner}</a>` : `<div class="towel towel--soon">${inner}</div>`}
          ${both('p', 'towel__about', about)}
        </li>`;
}

// Puts the logo and the towels into the pages, so they're there before any script runs.
const partials = {
  name: 'partials',
  transformIndexHtml: {
    order: 'pre',
    async handler(html) {
      const logo = (await readFile(path.join(root, 'src/logo.svg'), 'utf8')).trim();
      return html.replaceAll('<!-- logo -->', logo).replace('<!-- towels -->', stories.map(towel).join('\n        '));
    },
  },
};

// The Salmon has an address in each language. Both are the same page: the Irish one is a copy
// whose head is in Irish, for search results and shared links.
const irishAddress = {
  name: 'irish-address',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const [p, query] = req.url.split('?');
      if (p === salmonPaths.ga) req.url = salmonPaths.en + (query ? `?${query}` : '');
      next();
    });
  },
  async writeBundle({ dir }) {
    const html = await readFile(path.join(dir, `${salmonPaths.en}.html`), 'utf8');
    const { en, ga } = stories[0].title;
    const swaps = [
      ['<html lang="en"', '<html lang="ga"'],
      [`<title>${en} ·`, `<title>${ga} ·`],
    ];
    let out = html;
    for (const [from, to] of swaps) {
      if (!out.includes(from)) throw new Error(`irish-address: "${from}" is not in the story page`);
      out = out.replace(from, to);
    }
    await writeFile(path.join(dir, `${salmonPaths.ga}.html`), out);
  },
};

export default defineConfig({
  plugins: [partials, irishAddress],
  build: {
    rollupOptions: {
      input: { landing: path.join(root, 'index.html'), story: path.join(root, 'salmon-of-knowledge.html') },
    },
  },
});
