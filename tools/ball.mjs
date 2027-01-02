/* The ball that bounces in beside the tennis bag, or past it (studio/ball.js), and what the umpire calls over it, written into the app as two modules:
   node tools/ball.mjs (npm run ball), after any change to assets/ball. As words, so that an update brings them too. Both are committed.
   assets/ball: ball.webp (the ball and its shadow, frame by frame, 30 a second), ball.json (where each of them is), grass.webp (the blades its shadow
   lies on), stay.mp3 and past.mp3 (each film's bounces), and calls: each patch's name by its id (src/core/achievements.js), and bag.mp3, "New balls,
   please.". README.md, Achievements, says where they come from. */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const words = (from, files) => `// Written by tools/ball.mjs: change assets/ball, then npm run ball.\nexport default {\n${files
  .map((name) => `  ${name.split('.')[0]}: '${readFileSync(join(root, from, name)).toString('base64')}',`).join('\n')}\n};\n`;
export const written = () => ({
  'src/studio/ball.js': words('assets/ball', ['ball.webp', 'grass.webp', 'stay.mp3', 'past.mp3']),
  'src/studio/called.js': words('assets/ball/calls', readdirSync(join(root, 'assets/ball/calls')).sort()),
});

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [name, module] of Object.entries(written())) {
    writeFileSync(join(root, name), module);
    console.log(`${name}: ${Math.round(module.length / 1024)} KB`);
  }
}
