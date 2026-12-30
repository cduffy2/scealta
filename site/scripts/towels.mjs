// The landing page's tea towels, from the masters in assets/towels: `npm run towels`.
// The masters are exports of the Figma section "Tea towels · English and Irish" at 3x.
import { mkdir, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const from = path.resolve(here, '../../assets/towels');
const to = path.resolve(here, '../public/images/towels');
await mkdir(to, { recursive: true });
for (const file of (await readdir(from)).filter((f) => /\.(png|webp)$/.test(f))) {
  const name = file.replace(/\.\w+$/, '');
  await sharp(path.join(from, file)).resize({ width: 720 }).webp({ quality: 76 }).toFile(path.join(to, `${name}.webp`));
}
