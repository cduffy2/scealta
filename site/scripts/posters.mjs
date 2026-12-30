// The landing page's posters, from the Figma exports in assets/posters: `npm run posters`.
import { mkdir, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const from = path.resolve(here, '../../assets/posters');
const to = path.resolve(here, '../public/images/posters');
await mkdir(to, { recursive: true });
for (const file of (await readdir(from)).filter((f) => f.endsWith('.png'))) {
  for (const w of [620, 930]) {
    const img = sharp(path.join(from, file)).resize({ width: w });
    const out = path.join(to, `${path.basename(file, '.png')}-${w}`);
    await img.clone().avif({ quality: 52 }).toFile(`${out}.avif`);
    await img.clone().webp({ quality: 78 }).toFile(`${out}.webp`);
  }
}
