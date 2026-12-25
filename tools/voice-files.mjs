/* The recordings, from their masters to where each app takes them. A master (assets/voice/<id>.wav, 24 kHz mono 16-bit)
   is kept once, by the id src/core/calls.js gives its words, and _t2, _t3… for its other takes; this makes a smaller copy (AAC, 64 kilobits) of each in the
   iPhone module's folder, the browser's list, and the Watch's, which asks iPhone for them by name and has none itself.
   The copies are committed: the build has no ffmpeg.

     node tools/voice-files.mjs            makes the copies that are missing or older than their masters
     node tools/voice-files.mjs --missing  lists what is still to be recorded, and how many characters that is */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { allTakes } from '../src/core/calls.js';

const root = new URL('..', import.meta.url).pathname;
export const MASTERS = join(root, 'assets/voice');
export const COPIES = join(root, 'modules/umpire/ios/voice');
export const WATCH_LIST = join(root, 'targets/watch/Recordings.swift');
export const mastersHere = () => readdirSync(MASTERS).filter((f) => f.endsWith('.wav')).map((f) => f.slice(0, -4)).sort();
export const webList = (ids) => `/* Written by tools/voice-files.mjs: the recordings, for a browser. */\nexport const CLIPS = {\n${ids.map((id) => `  ${id}: require('../../assets/voice/${id}.wav'),`).join('\n')}\n};\n`;
export const watchList = (ids) => `// Written by tools/voice-files.mjs: the recordings built into the iPhone app, by name.

enum Recordings {
    static let all: Set<String> = Set("""
${ids.join('\n')}
""".split(separator: "\\n").map(String.init))
}
`;

if (import.meta.url === `file://${process.argv[1]}`) {
  const all = allTakes();
  const here = mastersHere();
  if (process.argv.includes('--missing')) {
    const missing = all.filter(({ id }) => !here.includes(id));
    for (const { id, words } of missing) console.log(`${id.padEnd(26)} ${words}`);
    console.log(`\n${missing.length} of ${all.length} to record, ${missing.reduce((n, { words }) => n + words.length, 0)} characters`);
  } else {
    mkdirSync(COPIES, { recursive: true });
    for (const f of readdirSync(COPIES)) if (!here.includes(f.replace(/\.m4a$/, ''))) rmSync(join(COPIES, f));
    let made = 0;
    for (const id of here) {
      const from = join(MASTERS, `${id}.wav`);
      const to = join(COPIES, `${id}.m4a`);
      if (existsSync(to) && statSync(to).mtimeMs >= statSync(from).mtimeMs && !process.argv.includes('--all')) continue;
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', from, '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', to]);
      made++;
    }
    writeFileSync(join(root, 'modules/umpire/clips.web.js'), webList(here));
    writeFileSync(WATCH_LIST, watchList(here));
    console.log(`${here.length} recordings, ${made} copies made`);
  }
}
