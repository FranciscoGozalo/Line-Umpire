/* The photographs a reel stands on, written into the app as one module: node tools/photographs.mjs (npm run photographs), after any
   change to assets/photographs. As words rather than files, so that the app's pages and the reel's own page (a web view, which can't
   open the app's files) read the same ones, in a build and in an update alike. src/studio/photographs.js is committed. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PHOTOGRAPHS } from '../src/core/photographs.js';

const root = new URL('..', import.meta.url).pathname;
export const written = () => `// Written by tools/photographs.mjs: change assets/photographs, then npm run photographs.\nexport default {\n${PHOTOGRAPHS
  .map(({ id }) => `  ${id}: '${readFileSync(join(root, `assets/photographs/${id}.jpg`)).toString('base64')}',`).join('\n')}\n};\n`;

if (import.meta.url === `file://${process.argv[1]}`) {
  const module = written();
  writeFileSync(join(root, 'src/studio/photographs.js'), module);
  console.log(`The photographs: ${Math.round(module.length / 1024)} KB`);
}
