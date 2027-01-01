/* The patches as pictures (npm run patches), after any change to studio/patches.js, studio/stitch.js or assets/bag: each sewn in a browser by the
   studio's own code, once in its colours and once undyed, for one not won yet, in assets/patches; and the tennis bag's three pictures written into
   the app as words (src/studio/bagged.js), as the photographs are (tools/photographs.mjs), since the studio's page can't open the app's files;
   and the bag small and soft, in every colour, for while that is on its way (src/studio/soft.js).
   Needs Playwright's Chromium. Everything it writes is committed. */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('..', import.meta.url).pathname;
const made = await build({
  stdin: { contents: "import { PATCHES } from './patches.js'; import { sew, sewn } from './stitch.js'; import { ACROSS, CELL, ORDER } from './sheet.js'; import { broughtBag, brought, drawBag } from './bag.js'; import { COLOURS, lookOf } from '../src/core/looks.js'; import { PATCHES as ALL } from '../src/core/achievements.js'; const GIFTS = ALL.filter((p) => p.gift).map((p) => p.id); window.made = { GIFTS, PATCHES, sew, sewn, ACROSS, CELL, ORDER, brought, broughtBag, drawBag, COLOURS, lookOf };", resolveDir: join(root, 'studio') },
  bundle: true, write: false, format: 'iife', target: ['safari16'],
});
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<!doctype html><title>patches</title>');
await page.addScriptTag({ content: made.outputFiles[0].text });
const out = await page.evaluate(async () => {
  const { PATCHES, sew, sewn, ACROSS, CELL, ORDER, GIFTS } = window.made;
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
    // the one that is given has the light of its colours behind it, half as wide again as it is
    if (GIFTS.includes(id)) { const c = canvas(330); const g = c.getContext('2d'); g.filter = 'blur(20px) saturate(1.25)'; g.drawImage(big, 55, 55, 220, 220); all[id].glow = webp(c, 0.8); }
    sheet.getContext('2d').drawImage(at(CELL), (i % ACROSS) * CELL, Math.floor(i / ACROSS) * CELL);
  });
  return { all, sheet: webp(sheet, 0.88) };
});
const asset = (name) => readFileSync(join(root, `assets/bag/${name}.webp`)).toString('base64');
// the whole photograph with nothing on the bag, small and soft, in each colour there is to choose and twelve hues for Any Colour
const soft = await page.evaluate(async ([photo, where, patches]) => {
  const { brought, broughtBag, drawBag, COLOURS, lookOf } = window.made;
  brought('photo', photo); brought('where', where); brought('patches', patches);
  await broughtBag();
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const looks = [...COLOURS.filter((c) => c.id !== 'any').map((c) => [c.id, lookOf(c.id)]), ...Array.from({ length: 12 }, (_, n) => [n * 30, lookOf('any', n * 30)])];
  return Object.fromEntries(looks.map(([id, look]) => {
    const big = canvas(768, 1344);
    drawBag(big, { of: 'bag', picture: true, scene: 'room', view: { x: 0, y: 0, w: 768, h: 1344 }, on: [], look });
    const small = canvas(192, 336);
    const g = small.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.filter = 'blur(4px)';
    g.drawImage(big, -5, -8.75, 202, 353.5); // a little past each edge, where a blur would thin
    return [id, small.toDataURL('image/webp', 0.9).split(',')[1]];
  }));
}, [asset('photo'), asset('where'), out.sheet]);
await browser.close();

mkdirSync(join(root, 'assets/patches'), { recursive: true });
let size = 0;
for (const [id, { sewn, plain, glow }] of Object.entries(out.all)) {
  for (const [name, data] of [[id, sewn], [`${id}-plain`, plain], ...(glow ? [[`${id}-glow`, glow]] : [])]) { const b = Buffer.from(data, 'base64'); size += b.length; writeFileSync(join(root, `assets/patches/${name}.webp`), b); }
}
const words = `// Written by tools/patches.mjs: change assets/bag or studio/patches.js, then npm run patches.\nexport default {\n  photo: '${asset('photo')}',\n  where: '${asset('where')}',\n  patches: '${out.sheet}',\n};\n`;
writeFileSync(join(root, 'src/studio/bagged.js'), words);
const blurs = `// Written by tools/patches.mjs: the tennis bag small and soft, for while its photograph gets ready (src/ui/bag.js Soft).\nexport default {\n${Object.entries(soft).map(([id, data]) => `  ${id}: '${data}',\n`).join('')}};\n`;
writeFileSync(join(root, 'src/studio/soft.js'), blurs);
console.log(`${Object.keys(out.all).length} patches, ${Math.round(size / 1024)} KB; the bag's three, ${Math.round(words.length / 1024)} KB, and soft, ${Math.round(blurs.length / 1024)} KB`);
