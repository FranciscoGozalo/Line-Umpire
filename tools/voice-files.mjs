/* Writes src/voice-files.js: every recording in assets/voice, each by a require of its own (Metro only takes a
   recording into the app's update when its file is named in a require written out in full), with its length from
   assets/voice/lengths.json.

     node tools/voice-files.mjs           write it
     node tools/voice-files.mjs --check   say whether it is up to date (test/voice.test.mjs does the same)

   Run it whenever a recording is added, taken away or made again. */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const folder = join(root, 'assets', 'voice');
const target = join(root, 'src', 'voice-files.js');

export function voiceFilesSource() {
  const lengths = JSON.parse(readFileSync(join(folder, 'lengths.json'), 'utf8'));
  const names = readdirSync(folder).filter((f) => f.endsWith('.wav')).map((f) => f.slice(0, -4)).sort();
  const missing = names.filter((n) => !(lengths[n] > 0));
  if (missing.length) throw new Error(`no length in lengths.json for ${missing.join(', ')}`);
  const out = [];
  out.push('/* Every recording in assets/voice, made by tools/voice-files.mjs: run it again rather than editing this.');
  out.push('   FILES: each recording, as Metro takes it into the app (a module to hand to expo-asset). LENGTHS: seconds. */');
  out.push('export const LENGTHS = {');
  for (const n of names) out.push(`  ${n}: ${lengths[n]},`);
  out.push('};');
  out.push('');
  out.push('export const FILES = {');
  for (const n of names) out.push(`  ${n}: require('../assets/voice/${n}.wav'),`);
  out.push('};');
  out.push('');
  return out.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const text = voiceFilesSource();
  if (process.argv.includes('--check')) {
    let now = '';
    try { now = readFileSync(target, 'utf8'); } catch (e) { now = ''; }
    if (now !== text) { console.error('src/voice-files.js is out of date: node tools/voice-files.mjs'); process.exit(1); }
    console.log('src/voice-files.js is up to date');
  } else {
    writeFileSync(target, text);
    console.log(`Wrote ${target}`);
  }
}
