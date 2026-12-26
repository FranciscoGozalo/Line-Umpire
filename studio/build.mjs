/* The studio as one page for the app's web view: node studio/build.mjs (npm run studio), after any change here. The page
   it writes (src/studio/page.js) is committed, so a build needs nothing more. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

const here = new URL('.', import.meta.url).pathname;
export async function page() {
  const made = await build({ entryPoints: [join(here, 'entry.js')], bundle: true, write: false, format: 'iife', target: ['safari16'], minify: true, legalComments: 'none', logLevel: 'warning' });
  const js = made.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"><style>html,body{margin:0;height:100%;overflow:hidden;background:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}canvas,video{display:block;width:100%;height:100%;object-fit:contain}[hidden]{display:none!important}</style></head><body><canvas id="view" width="1080" height="1920" aria-hidden="true"></canvas><video id="film" hidden playsinline controls disablepictureinpicture></video><script>${js}</script></body></html>`;
}
export const written = (html) => `// Written by studio/build.mjs: change studio/, then npm run studio.\nexport default ${JSON.stringify(html)};\n`;

if (import.meta.url === `file://${process.argv[1]}`) {
  const html = await page();
  mkdirSync(join(here, '../src/studio'), { recursive: true });
  writeFileSync(join(here, '../src/studio/page.js'), written(html));
  console.log(`The studio's page: ${Math.round(html.length / 1024)} KB`);
}
