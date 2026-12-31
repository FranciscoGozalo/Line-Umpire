/* What goes with a match as it is sent (src/core/sending.js; Francisco, 31 December 2026, of a link in WhatsApp: "the text is relatable to whatever is
   being shared"). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { endMatch, resultOf, turned } from '../src/core/match.js';
import { allNamedFor, namedFor } from '../src/core/naming.js';
import { overallOf } from '../src/core/overall.js';
import { dayOfMatches, playedOut } from '../src/core/sample.js';
import { matchFile, overallFile, sentWith } from '../src/core/sending.js';

const AT = 'https://the-tennis-umpire.netlify.app/m/abc';
const played = (players, seed = 5) => playedOut({ at: '2026-12-20T10:00:00.000Z', players, seed, edge: 0.1, format: { sets: 1 } });
const short = (m, n) => ({ ...m, won: m.won.slice(0, n), when: m.when.slice(0, n), faults: '', shots: '', order: '' });

test('a link goes with a sentence that says what it is: one message, its link last', () => {
  const m = played([['Morag', ''], ['Sam', '']]);
  const w = resultOf(m).winner; const [g] = resultOf(m).sets; const names = ['Morag', 'Sam'];
  assert.equal(sentWith(m, false, AT), `${names[w]} won ${g[w]}–${g[1 - w]} against ${names[1 - w]}. Here’s the whole match: ${AT}`);
  assert.equal(sentWith(turned(m), false, AT), sentWith(m, false, AT), 'whoever sends it');
  // one being played: never its score, which the chat would keep
  const live = sentWith(short(m, 23), true, AT);
  assert.equal(live, `Follow Morag v Sam live, point by point: ${AT}`);
  // not finished, retired, and with a side, or both, that nobody named
  assert.match(sentWith(short(m, 23), false, AT), /^Morag v Sam [\d– ]+, not finished\. Here’s the match: https/);
  const gone = endMatch(short(m, 23), m.at, 0).match;
  assert.match(sentWith(gone, false, AT), /^Sam won [\d– ]+ against Morag, who retired\. Here’s the whole match: /);
  assert.match(sentWith(played([['', ''], ['Sam', '']]), false, AT), /^(Beat|Lost to) Sam [\d– ]+\. Here’s the whole match: /);
  assert.match(sentWith(played([['', ''], ['', '']]), false, AT), /^(Won|Lost) [\d– ]+\. Here’s the whole match: /);
  assert.equal(sentWith(played([['', ''], ['Sam', '']]), true, AT), `Follow our match live, point by point: ${AT}`);
});

test('and with the names as they are to be shared, never in full unless that was chosen', () => {
  const m = played([['Morag Drummond', ''], ['Sam Okafor', '']]);
  for (const [style, a, b] of [['initial', 'Morag D.', 'Sam O.'], ['full', 'Morag Drummond', 'Sam Okafor'], ['initials', 'MD', 'SO']]) {
    const shown = namedFor(m, style);
    assert.equal(sentWith(shown, true, AT), `Follow ${a} v ${b} live, point by point: ${AT}`);
    assert.equal(matchFile(shown, '20 Dec 2026'), `${a} v ${b}, 20 Dec 2026`);
  }
  const link = readFileSync(new URL('../src/screens/Link.js', import.meta.url), 'utf8');
  assert.match(link, /Share\.share\(\{ message: sentWith\(shown, playing, address\) \}\)/, 'as they are shown there');
});

test('a report’s name says who, what and when, and nothing a file can’t be called', () => {
  assert.equal(matchFile(played([['', ''], ['Sam', '']]), '20 Dec 2026'), 'Match with Sam, 20 Dec 2026');
  assert.equal(matchFile(played([['', ''], ['', '']]), '20 Dec 2026'), 'Match, 20 Dec 2026');
  assert.equal(matchFile(played([['A/B:C\\D', ''], ['Sam', '']]), '20/12/2026'), 'A-B-C-D v Sam, 20-12-2026');
  const day = allNamedFor(dayOfMatches(), 'initial');
  assert.equal(overallFile(overallOf(day, 'Morag'), '22 Dec 2026'), 'Morag & Ewan, 4 Matches, 22 Dec 2026');
  assert.equal(overallFile(overallOf(day, 'Priya'), '22 Dec 2026'), 'Priya & Callum, 4 Matches, 22 Dec 2026', 'each side’s told from the other’s');
  assert.equal(overallFile(overallOf(day.slice(0, 1), 'Morag'), '22 Dec 2026'), 'Morag & Ewan, 1 Match, 22 Dec 2026');
  assert.equal(overallFile(overallOf(dayOfMatches().map((m) => ({ ...m, setup: { ...m.setup, players: [['', ''], ['', '']] } })), null), '22 Dec 2026'), '4 Matches, 22 Dec 2026');
  assert.ok(existsSync(new URL('../src/report.js', import.meta.url)));
});
