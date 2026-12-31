// A report's words by Apple's larger model (src/core/coached.js): what it is asked, never a name in it, and what comes back used only where the figures bear it out
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coachOf, ofSeveral } from '../src/core/coach.js';
import { askNotes, askTold, askedOf, notedWith, readNotes, readTold, rowsIn, toldIn, TRIES } from '../src/core/coached.js';
import { partsOf } from '../src/core/figures.js';
import { overallOf } from '../src/core/overall.js';
import { overallReportOf } from '../src/core/overallreport.js';
import { dayOfMatches } from '../src/core/sample.js';

const o = overallOf(dayOfMatches(), 'Morag');
const notes = coachOf(ofSeveral(o));
const rows = rowsIn(partsOf({ setup: { format: { sets: 1 } } }, o.stats));
const DAY = 'Tue 22 Dec 2026';
const NAMES = /Morag|Ewan|Priya|Callum/;
const GOOD = `READ: You won three of four matches, but with only 54% of the points, so there wasn’t much in it. Your side held nine of 15 service games, and against a stronger pair that leaves too much to do on theirs.
WORK: Your side saved two of eight break points. On all the points your side served it won 54%, so the ones that decided a service game went the other way far more than the rest did. It may be no more than a day’s luck, because eight points is very few.
STRENGTH: Your side won 53% of the points on their serve, and 21 of the 39 that began with a second serve. Most servers start ahead, and these didn’t.`;

test('the notes are asked for with every figure, and with nobody’s name', () => {
  const { rules, content } = askNotes(notes, rows);
  assert.doesNotMatch(rules + content, NAMES);
  assert.match(content, /The one thing to work on is serving at break point, and there isn’t enough yet to be sure of it/);
  assert.match(content, /- First Serves In: 60% and 53%/);
  assert.match(content, /- Serving under pressure, Double Faults: 0 of 2 and 1 of 6/);
  assert.match(rules, /Give no advice/);
  for (const [, how] of notes.work.steps) assert.ok(!content.includes(how), 'what to do about it is not the model’s, so it isn’t given');
});

test('what it wrote takes the place of what is said, never of what to do', () => {
  const got = readNotes(GOOD, notes, rows);
  assert.deepEqual(got.problems, []);
  const put = notedWith(notes, got.parts);
  assert.match(put.opening, /^You won three of four matches, but/);
  assert.equal(put.work.says.length, 1);
  assert.deepEqual([put.work.steps, put.work.chart, put.work.yet, put.strength.then, put.plan, put.soon], [notes.work.steps, notes.work.chart, notes.work.yet, notes.strength.then, notes.plan, notes.soon]);
  assert.match(overallReportOf(o, { day: DAY, one: true, notes: put }), /Written by Apple Intelligence from your figures\./);
  assert.equal(notedWith(notes, null), notes);
});

test('an answer the figures don’t bear out isn’t used, and is told why', () => {
  const wrong = (from, to, why) => { const { problems } = readNotes(GOOD.replace(from, to), notes, rows); assert.ok(problems.some((p) => why.test(p)), `${to}: ${problems.join(' | ')}`); };
  wrong('two of eight', 'two of 11', /WORK, 11 isn’t a number/);
  wrong('Most servers', 'Your backhand did it. Most servers', /backhand/i);
  wrong('It may be no more', 'You should bend your knees. It may be no more', /advice/);
  wrong('so there wasn’t much in it', 'what a great job, so there wasn’t much in it', /praise|big word/);
  wrong(/STRENGTH:[\s\S]*/, '', /STRENGTH is missing/);
  wrong(/WORK:.*\n/, 'WORK: Your side won 54% of the points when it served and 53% of the points when it didn’t, which is about as even as a day of tennis can be, and it is the sort of thing that comes and goes.\n', /WORK has to be about serving at break point/);
  wrong('there wasn’t much in it', 'there wasn’t much in it!', /exclamation/);
});

test('how the matches went is asked for with trees for names, kept so, and shown with the names', () => {
  const { content } = askTold(o, DAY);
  assert.doesNotMatch(content, NAMES);
  assert.match(content, /Alder and Birch won three of four matches against Cedar and Elder/);
  const said = 'Alder and Birch won three of four matches against Cedar and Elder on Tue 22 Dec 2026, though 54% of the points says it was closer than that. The third was the tightest, won 5–4.\n\nThey took six of the eight break points that came their way, but saved only two of eight.';
  const got = readTold(said, o, DAY);
  assert.deepEqual(got.problems, []);
  assert.doesNotMatch(got.paragraphs.join(' '), NAMES, 'nothing kept has a name in it');
  assert.match(toldIn(got.paragraphs, o)[0], /^Morag and Ewan won three of four matches against (Priya and Callum|Callum and Priya)/);
  const as = (from, to, why) => { const { problems } = readTold(said.replace(from, to), o, DAY); assert.ok(problems.some((p) => why.test(p)), problems.join(' | ')); };
  as('5–4', '4–5', /4–5 isn’t a score/);
  as('Cedar and Elder', 'Cedar and Rowan', /somebody you weren’t given/);
  as('54%', '64%', /64 isn’t a number/);
  as(/Alder and Birch/, 'They', /never says/);
});

test('asked again with what was wrong, three times at most, and then Umpire’s own words stand', async () => {
  const asked = [];
  const there = (answers) => async (what) => { asked.push(what); return answers.shift(); };
  const ask = (problems, before) => askNotes(notes, rows, problems, before);
  const readIt = (t) => readNotes(t, notes, rows);
  const got = await askedOf(there([{ text: 'READ: Well done!' }, { text: GOOD }]), ask, readIt);
  assert.deepEqual(got.problems, []);
  assert.match(asked[1].content, /You wrote this:[\s\S]*It can’t be used:[\s\S]*WORK is missing/);
  assert.equal(await askedOf(there(Array(5).fill({ text: 'No.' })), ask, readIt), null);
  assert.equal(asked.length, 2 + TRIES);
  assert.equal(await askedOf(there([{ state: 'failed' }]), ask, readIt), null);
  assert.equal(await askedOf(null, ask, readIt), null);
});
