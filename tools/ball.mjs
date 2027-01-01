/* The ball that bounces in beside the tennis bag, or past it (studio/ball.js), written into the app as one module: node tools/ball.mjs (npm run ball),
   after any change to assets/ball. As words, so that an update brings it too. src/studio/ball.js is committed.
   assets/ball: ball.webp (the ball and its shadow, frame by frame, 30 a second), ball.json (where each of them is), grass.webp (the blades its shadow
   lies on), stay.mp3 and past.mp3 (each film's bounces). README.md, Achievements, says where they come from. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const asset = (name) => readFileSync(join(root, 'assets/ball', name)).toString('base64');
export const written = () => `// Written by tools/ball.mjs: change assets/ball, then npm run ball.\nexport default {\n${[['ball', 'ball.webp'], ['grass', 'grass.webp'], ['stay', 'stay.mp3'], ['past', 'past.mp3']]
  .map(([id, name]) => `  ${id}: '${asset(name)}',`).join('\n')}\n};\n`;

if (import.meta.url === `file://${process.argv[1]}`) {
  const module = written();
  writeFileSync(join(root, 'src/studio/ball.js'), module);
  console.log(`The ball: ${Math.round(module.length / 1024)} KB`);
}
