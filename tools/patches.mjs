/* The patches as pictures (npm run patches), after any change to studio/patches.js, studio/stitch.js or assets/bag: each sewn in a browser by the
   studio's own code, once in its colours and once undyed, for one not won yet, in assets/patches; and the tennis bag's three pictures written into
   the app as words (src/studio/bagged.js), as the photographs are (tools/photographs.mjs), since the studio's page can't open the app's files.
   Needs Playwright's Chromium. Everything it writes is committed. */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('..', import.meta.url).pathname;
const made = await build({
  stdin: { contents: "import { PATCHES } from './patches.js'; import { sew, sewn } from './stitch.js'; import { ACROSS, CELL, ORDER } from './sheet.js'; window.made = { PATCHES, sew, sewn, ACROSS, CELL, ORDER };", resolveDir: join(root, 'studio') },
  bundle: true, write: false, format: 'iife', target: ['safari16'],
});
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<!doctype html><title>patches</title>');
await page.addScriptTag({ content: made.outputFiles[0].text });
const out = await page.evaluate(async () => {
  const { PATCHES, sew, sewn, ACROSS, CELL, ORDER } = window.made;
  const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const webp = (c, q) => c.toDataURL('image/webp', q).split(',')[1];
  const sheet = canvas(CELL * ACROSS, CELL * Math.ceil(ORDER.length / ACROSS));
  const all = {};
  ORDER.forEach((id, i) => {
    if (!PATCHES[id]) throw new Error(`no patch drawn for ${id}`);
    const big = canvas(1120);
    sew(big.getContext('2d'), 1120, sewn(PATCHES[id]));
    const at = (size, filter) => { const c = canvas(size); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; if (filter) g.filter = filter; g.drawImage(big, 0, 0, size, size); return c; };
    all[id] = { sewn: webp(at(560), 0.86), plain: webp(at(420, 'grayscale(1) contrast(.62) brightness(1.22)'), 0.8) };
    sheet.getContext('2d').drawImage(at(CELL), (i % ACROSS) * CELL, Math.floor(i / ACROSS) * CELL);
  });
  return { all, sheet: webp(sheet, 0.88) };
});
await browser.close();

mkdirSync(join(root, 'assets/patches'), { recursive: true });
let size = 0;
for (const [id, { sewn, plain }] of Object.entries(out.all)) {
  for (const [name, data] of [[id, sewn], [`${id}-plain`, plain]]) { const b = Buffer.from(data, 'base64'); size += b.length; writeFileSync(join(root, `assets/patches/${name}.webp`), b); }
}
const asset = (name) => readFileSync(join(root, `assets/bag/${name}.webp`)).toString('base64');
const words = `// Written by tools/patches.mjs: change assets/bag or studio/patches.js, then npm run patches.\nexport default {\n  photo: '${asset('photo')}',\n  where: '${asset('where')}',\n  patches: '${out.sheet}',\n};\n`;
writeFileSync(join(root, 'src/studio/bagged.js'), words);
console.log(`${Object.keys(out.all).length} patches, ${Math.round(size / 1024)} KB; the bag's three, ${Math.round(words.length / 1024)} KB`);
