/* What is kept between openings outlives an app stopped half way through writing it (src/store.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { disk, stop } from './support/files.mjs';

const fake = new URL('./support/files.mjs', import.meta.url).href;
registerHooks({ resolve: (name, context, next) => (name === 'expo-file-system' ? { url: fake, shortCircuit: true } : next(name, context)) });
const { fileStore } = await import('../src/store.js');
const opened = (name = 'umpire.json') => fileStore(name).read();

test('kept, and read again as the app is next opened', () => {
  disk.clear();
  assert.deepEqual(opened(), {});
  fileStore('umpire.json').write({ matches: ['a'] });
  assert.deepEqual(opened(), { matches: ['a'] });
  // one kept by a version before there was a copy of it
  disk.delete('documents/.umpire.json.copy');
  assert.deepEqual(opened(), { matches: ['a'] });
  assert.equal([...disk.keys()].length, 1);
});

test('stopped half way through either write, everything is still there', () => {
  for (const at of ['umpire.json', '.umpire.json.copy']) {
    disk.clear();
    stop.at = null;
    fileStore('umpire.json').write({ matches: ['a', 'b'] });
    stop.at = at;
    fileStore('umpire.json').write({ matches: ['a', 'b', 'c'] });
    stop.at = null;
    // the copy is written first: with it whole the last match is there too
    assert.deepEqual(opened().matches, at === 'umpire.json' ? ['a', 'b', 'c'] : ['a', 'b'], at);
    // and both are put right with the next
    fileStore('umpire.json').write({ people: ['Ana'] });
    for (const text of disk.values()) assert.equal(JSON.parse(text).people[0], 'Ana');
  }
});

test('a file kept out of sight has its copy out of sight too, and nothing readable is a new start', () => {
  disk.clear();
  fileStore('.secrets.json').write({ a: 1 });
  assert.deepEqual([...disk.keys()].sort(), ['documents/.secrets.json', 'documents/.secrets.json.copy']);
  for (const k of disk.keys()) disk.set(k, '{"a":');
  assert.deepEqual(opened('.secrets.json'), {});
});
