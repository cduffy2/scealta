# Scéalta

Scrollytelling websites of Irish mythology.

The first story is **An Bradán Feasa, the Salmon of Knowledge**: six illustrated scenes,
read or listened to, that you scroll through. It opens on a 3D title you fly through
into the Well of Segais.

## Running the site

```bash
cd site
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in site/dist
```

### Pages

| Address | What's there |
|---|---|
| `/` | The landing page: every story, from `site/src/stories.js` |
| `/salmon-of-knowledge` | The Salmon, in English |
| `/an-bradan-feasa` | The same page in Irish (`site/vite.config.js` makes the copy) |

The stories hang as tea towels on a washing line (`site/src/cloth.js`, WebGL 2). Without a
graphics chip they show as plain pictures.

To adjust the cloth, open the landing page with `/?tune`. What you set there stays in your own
browser: to change it for everyone, copy the settings into `settings` in `site/src/cloth.js`.

To change a story's title, edit `site/src/stories.js`. The lettering on its towel is part of the
picture, one per language, so also change it in the Figma section "Tea towels · English and
Irish", export both frames at 3x to `assets/towels`, and run `cd site && npm run towels`.

### Fonts

- **Young Serif** (Bastien Sozeau) is under the SIL Open Font License. Only the logo uses it, as
  an outline (`site/src/logo.svg`), so no font file is loaded.
- **BioRhyme** (Aoife Mooney) is under the SIL Open Font License and is included.
- **Gaillimh** (Bobby Tannam / Unthink) is the Galway typeface, released free for all by
  Galway Culture Company as a public cultural asset:
  https://galwayculturecompany.ie/projects/clofhoireann-na-gaillimh-galway-printing-press-our-font/
  The web fonts and the 3D title glyphs made from it are in `site/public/`. To regenerate the
  glyphs after a font update: `cd site && node scripts/fonts3d.mjs`.

## Layout

| Folder | What's in it |
|---|---|
| `site/` | The website: Vite, plain JS, GSAP ScrollTrigger, Three.js for the 3D splash |
| `site/public/` | Web-ready images (AVIF/WebP), compressed 3D models (glTF + Draco) |
| `assets/` | Master artwork: Midjourney sources, cut-outs, height maps |
| `scripts/` | Python tools: cut-outs, height maps for inflating 2D art into 3D, the calm pool |
| `blender/` | Editable Blender files for the salmon, hazelnut and scene 01 layers |

`npm run images` (in `site/`) regenerates the web images from `assets/`.

## Credits

Retold, designed and developed by Ciarán Duffy. Illustrations generated with Midjourney,
art-directed by Ciarán Duffy. Original music by
[Kev Sheridan](https://soundcloud.com/kevsheridan). Type: Gaillimh by Unthink for Galway 2020, BioRhyme by Aoife
Mooney.

## Performance

The site is held to a budget: `npm run check:budget` after a build, and Lighthouse on every pull request (`.github/workflows/performance.yml`).

- Only the title and the salmon may hold up the opening. Everything else loads in a stage, after the first frame or after the reader first acts (`src/three/splash3d.js`).
- A new scene's images go through `createAssets()` (`src/three/assets.js`), and the scene stays hidden until they're all in. No `await` on assets in a scene.
- Paintings load at 1600 under 1000px wide, 2912 above.
- The music (about 6 MB) all downloads at the start, on purpose, but only once the opening picture is in view. Lighthouse's page weight limits allow 5.8 MB for it.
- A browser with no usable GPU gets the flat version. `/salmon-of-knowledge?3d=force` runs the 3D there, for testing.
