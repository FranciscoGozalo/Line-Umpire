/* Lists every clip a recorded voice needs for the umpire's calls, exactly as it would be asked for, and what
   recording them would use of an ElevenLabs plan. It makes nothing and spends nothing.

     node tools/call-texts.mjs                    the umpire's style ("Out", "Fault") and the chair's lines
     node tools/call-texts.mjs --style where      "Long" and "Wide" in place of "Out"
     node tools/call-texts.mjs --names Morag,Sam  adds the score's lines for those players

   ElevenLabs counts characters. A short shout doesn't always come out right, so plan to make each take three
   times and keep the best: the totals show both. */
import { recordingList } from '../src/core/calls.js';
import { newMatch, point, announce, callPlay } from '../src/core/score.js';

const arg = (name) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : null; };
const style = arg('style') || 'umpire';
const names = (arg('names') || '').split(',').map((n) => n.trim()).filter(Boolean);

const list = recordingList({ style });

// Every sentence the chair can say in a match between two named players, by playing matches out.
function scoreLines(pair) {
  const said = new Set();
  let seed = 12345;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (const format of [{}, { finalSet: 'matchTiebreak' }, { noAd: true }]) {
    for (let m = 0; m < 400; m++) {
      let s = newMatch({ names: pair, server: m % 2, format });
      callPlay(s).forEach((t) => said.add(t));
      const bias = 0.35 + 0.3 * rand();
      while (!s.over) {
        const r = point(s, rand() < bias ? 0 : 1);
        s = r.state;
        announce(s, r.events).forEach((t) => said.add(t));
      }
    }
  }
  return [...said].sort();
}

const chars = (items) => items.reduce((n, c) => n + c.words.length, 0);
const line = list.filter((c) => c.voice === 'line');
const chair = list.filter((c) => c.voice === 'chair');
console.log(`The line umpire's voice: ${line.length} clips`);
for (const c of line) console.log(`  ${c.name.padEnd(22)} ${c.words.padEnd(8)} ${c.delivery}`);
console.log(`\nThe chair umpire's voice: ${chair.length} clips`);
for (const c of chair) console.log(`  ${c.name.padEnd(22)} ${c.words}`);
let total = chars(list);
if (names.length >= 2) {
  const lines = scoreLines(names.slice(0, 2));
  const withName = lines.filter((t) => names.some((n) => t.includes(n)));
  const fixed = lines.filter((t) => !names.some((n) => t.includes(n)));
  console.log(`\nThe score, ${names[0]} against ${names[1]}: ${lines.length} sentences (${fixed.length} the same for everyone, ${withName.length} with a name)`);
  for (const t of fixed) console.log(`  ${t}`);
  for (const t of withName) console.log(`  ${t}`);
  total += lines.reduce((n, t) => n + t.length, 0);
}
console.log(`\nCharacters, each clip once: ${total}. Made three times to keep the best: about ${total * 3}.`);
console.log('A delivery direction sent with each line (an audio tag) adds to this: allow about 30 characters a clip.');
