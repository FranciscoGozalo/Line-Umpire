/* The sample matches (src/sample.js) are kept nowhere and told to nobody: the app's own modules over a disk and an Apple Watch played by this
   test (test/support/iphone.mjs). What is read here is every file the app has, as it was written. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { iphone } from './support/iphone.mjs';
import { disk } from './support/files.mjs';
import { playedOut } from '../src/core/sample.js';
import { besideOf } from '../src/core/reading.js';
import { insightOf } from '../src/core/insights.js';
import { trendsOf } from '../src/core/trends.js';
import { matchesToLookAt } from '../src/core/sample.js';

const umpire = await import('../src/umpire.js');
const { closeSample, isSample, openSample, sampleNow } = await import('../src/sample.js');
const shown = await import('../src/shown.js');
const { writeSummary } = await import('../src/summary.js');
const { insightsWritten, prepareInsights } = await import('../src/reading.js');

const NAMES = /Morag|Fiona|Callum|Priya|Ewan/;
const all = () => [...disk.entries()].map(([name, text]) => `${name} ${text}`).join('\n');
const told = () => JSON.stringify(iphone.told);
const HOUR = 3600 * 1000;
const own = (ago, seed) => playedOut({ at: new Date(Date.now() - ago * HOUR).toISOString(), players: [['Ailsa', ''], ['Lewis', '']], seed, edge: 0.02, final: 'tiebreak' });
const hears = (match) => iphone.heard({ by: 'watch', people: ['Ailsa', 'Lewis'], finished: match });
// a model that says what it was told of a match, a paragraph of what happened and one of what explains it: all of it true
iphone.writes = ({ content }) => content.split('\n\n').slice(0, 2).map((part) => part.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2)).slice(0, 4).join(' ')).join('\n\n');

test('opened, changed and closed, they leave every file and all the Watch is told as they were', () => {
  hears(own(30, 5));
  const [files, watch, { matches, people }] = [all(), told(), umpire.stateNow()];
  assert.match(files, /Ailsa/);
  assert.equal(sampleNow(), null);
  openSample();
  const { matches: theirs } = sampleNow();
  assert.ok(theirs.length === 14 && theirs.every((m) => isSample(m.id)) && matches.every((m) => !isSample(m.id)));
  shown.forget(theirs[0].id);
  assert.deepEqual(shown.renamePlayer('Fiona', 'Rhona').to, 'Rhona');
  assert.equal(shown.addPlayer('Isla'), 'Isla');
  shown.removePlayer('Callum');
  assert.equal(shown.correct(theirs[1].id, { retired: 0, sets: [[6, 1], [2, 0]] }), true);
  assert.equal(sampleNow().matches.length, 13);
  // one's own can't be reached from among them
  shown.forget(matches[0].id);
  assert.equal(shown.correct(matches[0].id, { sets: [[6, 0], [6, 0]] }), false);
  closeSample();
  assert.equal(umpire.stateNow().matches, matches);
  assert.equal(umpire.stateNow().people, people);
  assert.equal(all(), files);
  assert.equal(told(), watch);
  assert.ok(!NAMES.test(files));
  // and closed, the same are one's own again
  assert.equal(shown.addPlayer('Isla'), 'Isla');
  assert.ok(umpire.stateNow().people.includes('Isla'));
  shown.removePlayer('Isla');
});

test('what Apple’s model writes of one is there while the app is, and in no file', async () => {
  // asked for as a match comes in from the Watch
  const mine = own(20, 11);
  hears(mine);
  assert.ok(await writeSummary(mine), 'one’s own is written, and kept');
  assert.ok(JSON.parse(disk.get('documents/summaries.json')).by[mine.id]);
  // and what the model answered is there to be copied from Settings, with nobody's name in it
  const { answersText, summariesWritten } = await import('../src/answers.js');
  const { wrote, of } = summariesWritten();
  assert.ok(wrote >= 1 && of >= wrote, `${wrote} of ${of}`);
  assert.match(answersText('1.5.0'), /^The Tennis Umpire 1\.5\.0\n\n\d{4}-.* A match’s summary, on this iPhone, \d+\.\d s: used\n/);
  assert.doesNotMatch(disk.get('documents/answers.json'), /Ailsa|Lewis/);
  const files = all();
  openSample();
  const [one] = sampleNow().matches;
  const got = await writeSummary(one);
  assert.ok(got && got.paragraphs.length, 'the sample’s is written');
  const asked = iphone.asked.length;
  assert.deepEqual((await writeSummary(one)).paragraphs, got.paragraphs);
  assert.equal(iphone.asked.length, asked, 'and not asked for again');
  assert.equal(all(), files);
  closeSample();
});

test('nor is what a figure of theirs means, which one’s own never takes for its', async () => {
  openSample();
  const t = trendsOf(matchesToLookAt(), 'all');
  iphone.writes = ({ content }) => content.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2)).filter((s) => !/^“|^\d+ isn’t|^No |^It /.test(s)).slice(0, 4).join(' ');
  const before = iphone.asked.length;
  await prepareInsights(t, 'all', () => true);
  const wrote = insightsWritten();
  assert.ok(wrote && wrote.wrote > 3 && iphone.asked.length > before, `written: ${JSON.stringify(wrote)}`);
  assert.ok(insightOf(t, 'firstIn') && besideOf(t, 'firstIn') !== undefined);
  const { by, tally } = JSON.parse(disk.get('documents/insights.json'));
  assert.equal(by, undefined, 'only how many were written is kept, for Settings');
  assert.equal(tally.wrote, wrote.wrote);
  const again = iphone.asked.length;
  await prepareInsights(t, 'all', () => true);
  assert.ok(iphone.asked.length <= again + (wrote.of - wrote.wrote), 'none written is asked for again');
  // the same figures as one's own are asked for, and kept
  closeSample();
  await prepareInsights(t, 'all', () => true);
  assert.ok(Object.keys(JSON.parse(disk.get('documents/insights.json')).by).every((id) => !id.startsWith('sample')));
});

test('a match of one’s own, begun, sent or just over, closes them', async () => {
  openSample();
  hears(own(2, 9));
  assert.equal(sampleNow(), null);
  assert.equal(umpire.stateNow().matches.length, 3);
  openSample();
  // told again of one it had, nothing changes
  hears(umpire.stateNow().matches[0]);
  assert.ok(sampleNow());
  umpire.begin({ kind: 'singles', players: [['Ailsa', ''], ['Lewis', '']], server: 0 });
  assert.equal(sampleNow(), null);
  umpire.callOff();
  assert.ok(!NAMES.test(all()) && !NAMES.test(told()));
});
