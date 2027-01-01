// How several matches went, by Apple's larger model (src/core/coached.js): what it is asked, never a name in it, and what comes back used only where the figures bear it out
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { askTold, askedOf, readTold, toldIn, TRIES } from '../src/core/coached.js';
import { overallOf } from '../src/core/overall.js';
import { dayOfMatches } from '../src/core/sample.js';

const o = overallOf(dayOfMatches(), 'Morag');
const DAY = 'Tue 22 Dec 2026';
const NAMES = /Morag|Ewan|Priya|Callum/;

const SAID = 'Alder and Birch won three of four matches against Cedar and Elder on Tue 22 Dec 2026, though 54% of the points says it was closer than that. The third was the tightest, won 5–4.\n\nThey took six of the eight break points that came their way, but saved only two of eight.';

test('how the matches went is asked for with trees for names, kept so, and shown with the names', () => {
  const { content } = askTold(o, DAY);
  assert.doesNotMatch(content, NAMES);
  assert.match(content, /Alder and Birch won three of four matches against Cedar and Elder/);
  const got = readTold(SAID, o, DAY);
  assert.deepEqual(got.problems, []);
  assert.doesNotMatch(got.paragraphs.join(' '), NAMES, 'nothing kept has a name in it');
  assert.match(toldIn(got.paragraphs, o)[0], /^Morag and Ewan won three of four matches against (Priya and Callum|Callum and Priya)/);
  const as = (from, to, why) => { const { problems } = readTold(SAID.replace(from, to), o, DAY); assert.ok(problems.some((p) => why.test(p)), problems.join(' | ')); };
  as('5–4', '4–5', /4–5 isn’t a score/);
  as('Cedar and Elder', 'Cedar and Rowan', /somebody you weren’t given/);
  as('54%', '64%', /64 isn’t a number/);
  as(/Alder and Birch/, 'They', /never says/);
});

test('asked again with what was wrong, three times at most, and then Umpire’s own words stand', async () => {
  const asked = [];
  const there = (answers) => async (what) => { asked.push(what); return answers.shift(); };
  const ask = (problems, before) => askTold(o, DAY, problems, before);
  const readIt = (t) => readTold(t, o, DAY);
  const got = await askedOf(there([{ text: 'Well done!' }, { text: SAID }]), ask, readIt);
  assert.deepEqual(got.problems, []);
  assert.match(asked[1].content, /You wrote this:[\s\S]*It can’t be used:[\s\S]*It is too short/);
  assert.equal(await askedOf(there(Array(5).fill({ text: 'No.' })), ask, readIt), null);
  assert.equal(asked.length, 2 + TRIES);
  assert.equal(await askedOf(there([{ state: 'failed' }]), ask, readIt), null);
  assert.equal(await askedOf(null, ask, readIt), null);
});
