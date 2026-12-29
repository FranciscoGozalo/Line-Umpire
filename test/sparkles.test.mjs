/* What an AI wrote is marked by its sparkles (src/ui/sparkles.js), everywhere and in one way: no page says it in a sentence of its own. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const at = (path) => new URL(`../${path}`, import.meta.url);
const all = (dir) => readdirSync(at(dir), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? all(`${dir}/${f.name}`) : /\.js$/.test(f.name) && f.name !== 'page.js' ? [`${dir}/${f.name}`] : []));
// what is on the screen: a file without its comments
const said = (file) => readFileSync(at(file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('an AI’s words have their sparkles, and no sentence under them', () => {
  for (const file of all('src')) assert.doesNotMatch(said(file), /Written on this iPhone by|is writing this\b|Each says so/, file);
  // the three places that show them: a match's summary and what a figure means, and a reel's story
  for (const file of ['src/ui/summary.js', 'src/screens/ReelSound.js']) assert.match(said(file), /<Marked [^>]*mark=/, file);
  assert.match(said('src/screens/ReelSound.js'), /const mark = writing \|\| !\(story\.pasted \|\| theirs\) \? null/, 'Umpire’s own story has none');
});

test('the sparkles are one picture with one meaning', () => {
  const icons = said('src/ui/icons.js');
  assert.equal(icons.split('name="sparkles"').length, 2);
  for (const file of all('src')) if (file !== 'src/ui/icons.js') assert.doesNotMatch(said(file), /['"]sparkles['"]/, file);
});
