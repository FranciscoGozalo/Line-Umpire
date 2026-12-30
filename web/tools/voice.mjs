/* The umpire's recordings for whoever hears a match's calls on its page (site/live.js), from the app's own masters (../assets/voice): those a
   point may be called with, or a match ended with, by the ids src/core/calls.js gives them, and no others. MP3, 64 kilobits, which every
   browser plays. The copies are committed: Netlify has no ffmpeg.

     node tools/voice.mjs    makes the copies that are missing or older than their masters, and takes away any no longer asked for */
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { recordings } from '../../src/core/calls.js';

// the coin, the warm-up, what is to be played, a court's time and a serve missed are for the court alone
const COURT = /^(toss_|warm|left_|best_of|one_set|one_short|pro_set|play|time|fault$|let_|correction$|score_love_all$)/;
export const CALLED = [...recordings().keys()].filter((id) => !COURT.test(id));

if (import.meta.url === `file://${process.argv[1]}`) {
  const from = (id) => fileURLToPath(new URL(`../../assets/voice/${id}.wav`, import.meta.url));
  const to = (id) => fileURLToPath(new URL(`../public/voice/${id}.mp3`, import.meta.url));
  mkdirSync(new URL('../public/voice/', import.meta.url), { recursive: true });
  for (const f of readdirSync(new URL('../public/voice/', import.meta.url))) if (!CALLED.includes(f.replace(/\.mp3$/, ''))) rmSync(new URL(`../public/voice/${f}`, import.meta.url));
  const old = CALLED.filter((id) => !existsSync(to(id)) || statSync(to(id)).mtimeMs < statSync(from(id)).mtimeMs);
  const run = promisify(execFile);
  while (old.length) await Promise.all(old.splice(0, 3).map((id) => run('ffmpeg', ['-v', 'error', '-y', '-i', from(id), '-map_metadata', '-1', '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', '-bitexact', to(id)])));
  console.log(`${CALLED.length} recordings, ${Math.round(CALLED.reduce((n, id) => n + statSync(to(id)).size, 0) / 1024)} KB`);
}
