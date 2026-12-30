import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { stories, salmonPaths } from './src/stories.js';

const root = path.dirname(fileURLToPath(import.meta.url));

// A text in both languages: landing.js swaps it when the reader changes language.
const both = (tag, cls, en, ga) => `<${tag} class="${cls}" data-en="${en}" data-ga="${ga}">${en}</${tag}>`;

function poster({ id, en, ga, tagline, paths }, i) {
  const src = (type) => [620, 930].map((w) => `/images/posters/${id}-${w}.${type} ${w}w`).join(', ');
  const sizes = '(max-width: 600px) calc(100vw - 60px), 310px';
  const load = i === 0 ? 'fetchpriority="high"' : i > 3 ? 'loading="lazy"' : '';
  const inner = `
          <picture class="poster__art">
            <source type="image/avif" srcset="${src('avif')}" sizes="${sizes}" />
            <img src="/images/posters/${id}-620.webp" srcset="${src('webp')}" sizes="${sizes}" width="620" height="910" alt="${ga}. ${tagline}." ${load} />
          </picture>
          <span class="poster__caption">
            ${both('span', 'poster__title', en, ga)}
            ${paths ? both('span', 'poster__status', 'Read the story', 'Léigh an scéal') : both('span', 'poster__status', 'Coming soon', 'Ag teacht go luath')}
          </span>`;
  return paths
    ? `<li><a class="poster" href="${paths.en}" data-href-en="${paths.en}" data-href-ga="${paths.ga}">${inner}</a></li>`
    : `<li><div class="poster poster--soon">${inner}</div></li>`;
}

// Puts the logo and the posters into the pages, so they're there before any script runs.
const partials = {
  name: 'partials',
  transformIndexHtml: {
    order: 'pre',
    async handler(html) {
      const logo = (await readFile(path.join(root, 'src/logo.svg'), 'utf8')).trim();
      return html.replaceAll('<!-- logo -->', logo).replace('<!-- posters -->', stories.map(poster).join('\n        '));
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
    const { en, ga } = stories[0];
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
