/* What is kept, told and shared of a finished match: put right, over the months and years, in words, and the same here and elsewhere. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesToLookAt, pastMatches, playedOut } from '../src/core/sample.js';
import { editMatch, endMatch, isOver, readMatch, resultOf, sideLabels, stateOf, winnerOf } from '../src/core/match.js';
import { corrected, letGo, takeIn, withMatch } from '../src/core/state.js';
import { kindsIn, monthsOf, ofKind, recordsOf, yearOf, yearsOf } from '../src/core/history.js';
import { playerOf, tallyOf } from '../src/core/players.js';
import { partsOf } from '../src/core/figures.js';
import { statsOf } from '../src/core/stats.js';
import { askSummary, inParagraphs, readSummary, shownIn, summaryOf } from '../src/core/summary.js';
import { bare, markOf, sentOf, takeFrom, toSend, together } from '../src/core/sync.js';
import { initialsOf } from '../src/core/initials.js';
import { namedFor } from '../src/core/naming.js';
import { reportOf } from '../src/core/report.js';

const all = pastMatches();
const retired = (m, side) => editMatch(m, { sets: resultOf(m).sets.slice(0, 1).concat([[2, 3]]), retired: side });

test('put right on its page, a match keeps its points where they still stand, and says it was changed', () => {
  const m = all[0];
  const same = editMatch(m, { players: [['Morag', ''], ['Shona', '']] });
  assert.equal(same.won, m.won);
  assert.ok(same.rev > m.rev);
  assert.deepEqual(sideLabels(same.setup), ['Morag', 'Shona']);
  const list = corrected(all, m.id, { players: same.setup.players });
  assert.equal(list.length, all.length);
  // what the Watch says of it afterwards doesn't undo it, but for what it measured
  assert.equal(withMatch(list, m)[0], list[0]);
  assert.equal(corrected(all, 'no such match', {}), all);
});

test('somebody who couldn’t go on has lost, and nobody has won or lost a match not finished', () => {
  const m = retired(all[2], 1);
  assert.ok(isOver(m) && !stateOf(m).over);
  assert.equal(winnerOf(m), 0);
  const left = endMatch({ ...all[2], won: all[2].won.slice(0, 40), when: all[2].when.slice(0, 40), pulse: [] }, all[2].at).match;
  assert.equal(winnerOf(left), null);
  assert.deepEqual([tallyOf([m, left]).played, tallyOf([m, left]).won], [1, 1]);
  const live = { ...left, ended: null };
  const told = letGo({ match: live, matches: [] }, live.at + 1000, true, 0);
  assert.equal(told.ended.retired, 0);
  assert.equal(winnerOf(told.matches[0]), 1);
  // the Watch still telling of it as it was doesn't bring it back, nor make it a draw
  const heard = takeIn(told, { match: live, sentAt: live.at + 500 });
  assert.equal(heard.match || null, null);
  assert.equal(winnerOf(heard.matches[0]), 1);
});

test('the months, the kinds, the records and the year are of the matches there are', () => {
  assert.equal(monthsOf(all).reduce((n, x) => n + x.matches.length, 0), all.length);
  assert.ok(kindsIn(all).length === 3 && ofKind(all, 'doubles').every((m) => m.setup.kind === 'doubles'));
  assert.deepEqual(kindsIn(ofKind(all, 'singles')), []);
  for (const r of recordsOf(all)) assert.ok(all.some((m) => m.id === r.match) && r.value && r.title, r.id);
  assert.deepEqual(recordsOf([]), []);
  for (const y of yearsOf(all)) { const x = yearOf(all, y); if (x) assert.ok(x.played >= x.won); }
  const p = playerOf(all, 'Morag');
  assert.equal(p.form.length, p.played);
});

test('every number has a value for both sides, whatever the match', () => {
  for (const m of [...all, retired(all[1], 0), editMatch(all[1], { sets: [[6, 4], [6, 4]] }), ...matchesToLookAt()]) {
    for (const part of partsOf(m, statsOf(m))) for (const r of part.rows) {
      assert.ok(r.title && r.values.length === 2 && r.values.every((v) => v !== '' && !/NaN|undefined|null/.test(String(v))), `${part.id} ${r.title}: ${r.values}`);
      assert.ok(r.share.every((v) => Number.isFinite(v) && v >= 0), `${r.title} ${r.share}`);
    }
  }
});

test('in doubles a pair’s double faults are said by name: after a sentence that ended on the other pair, They would be the other’s', () => {
  let faults = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const { first, second } = summaryOf(playedOut({ at: '2026-12-16T18:05:00.000Z', players: [['Morag', 'Ewan'], ['Priya', 'Callum']], seed, edge: 0.02, shots: true, order: '00' }));
    for (const said of [...first, ...second].filter((x) => x.includes('double fault'))) {
      faults++;
      assert.match(said, /(Morag and Ewan|Priya and Callum) served|from (Morag and Ewan|Priya and Callum)/, `${seed}: ${said}`);
    }
  }
  assert.ok(faults > 20, `${faults} of them said`);
});

test('Umpire’s own summary passes the check it holds Apple’s to, and what is asked of Apple’s names nobody', () => {
  for (const m of [...all, retired(all[1], 0)]) {
    const own = inParagraphs(summaryOf(m));
    assert.ok(own.length >= 1 && own.length <= 2 && own.every((p) => /[.]$/.test(p)));
    const { rules, content } = askSummary(m);
    for (const n of m.setup.players.flat().filter(Boolean)) assert.ok(!`${rules} ${content}`.includes(n), n);
  }
  const m = all[0];
  const read = readSummary('Alder won 6–0 6–0 without losing a game, and she never looked back.', m);
  assert.ok(read.problems.length >= 2, 'an invented score, and she');
  assert.deepEqual(shownIn(['Alder beat Birch. Birch’s serve went.'], m), ['Morag beat Sam. Sam’s serve went.']);
});

test('the same matches here and with the account: each change goes once, and one deleted on either side goes on both', () => {
  let here = { matches: all, gone: [], had: {} };
  let server = new Map();
  const push = () => { const s = toSend(here); s.matches.forEach((m) => server.set(m.id, JSON.parse(JSON.stringify(m)))); s.gone.forEach((id) => server.delete(id)); here = { ...here, had: sentOf(here.had, s) }; return s; };
  assert.equal(push().matches.length, all.length);
  assert.ok([...server.values()].every((m) => !m.body && !m.pulse.length));
  assert.deepEqual(toSend(here), { matches: [], gone: [] });
  // read back from this iPhone's own file, they are still the same matches
  here.matches = here.matches.map((m) => readMatch(JSON.parse(JSON.stringify(m))));
  assert.deepEqual(toSend(here), { matches: [], gone: [] });
  // the same come back: nothing changes, and what the Watch measured is still there
  const again = takeFrom(here, { matches: [...server.values()], gone: [] });
  assert.equal(again.matches, here.matches);
  assert.equal(again.came, 0);
  // put right elsewhere
  const other = editMatch(all[0], { players: [['Morag', ''], ['Shona', '']] });
  here = takeFrom(here, { matches: [bare(other)], gone: [] });
  assert.equal(here.matches[0].setup.players[1][0], 'Shona');
  assert.deepEqual(here.matches[0].body, all[0].body);
  assert.deepEqual(toSend(here).matches, []);
  // deleted here, then there
  here = { ...here, matches: here.matches.slice(1), gone: [all[0].id] };
  assert.deepEqual(push().gone, [all[0].id]);
  assert.deepEqual(toSend(here).gone, []);
  here = takeFrom(here, { matches: [], gone: [all[1].id] });
  assert.ok(!here.matches.some((m) => m.id === all[1].id) && here.gone.includes(all[1].id));
  // a new iPhone has them all, and one deleted here before signing in is deleted there, never brought back
  const fresh = takeFrom({ matches: [], gone: [all[2].id], had: {} }, { matches: [...server.values()], gone: [] });
  assert.ok(!fresh.matches.some((m) => m.id === all[2].id));
  assert.deepEqual(toSend(fresh).gone, [all[2].id]);
  assert.equal(markOf(all[1]), markOf(bare(all[1])));
});

test('two iPhones of one person’s keep each other’s matches in iCloud', () => {
  const [a, b] = [all.slice(0, 2), all.slice(2)];
  assert.deepEqual(together({ matches: a, gone: [] }, b.map(bare)).map((m) => m.id), all.map((m) => m.id));
  assert.deepEqual(together({ matches: a, gone: [b[0].id] }, b).map((m) => m.id), all.filter((m) => m.id !== b[0].id).map((m) => m.id));
});

test('initials tell the players apart, and nobody’s name is left in what is shared', () => {
  assert.deepEqual([...initialsOf(['Morag', 'Ewan', 'Priya', 'Callum']).values()], ['M', 'E', 'P', 'C']);
  assert.deepEqual([...initialsOf(['Sam', 'Shona', 'Morag Dunn', 'Ana']).values()], ['Sa', 'Sh', 'MD', 'A']);
  assert.deepEqual([...initialsOf(['Sam', 'Samuel']).values()], ['Sa1', 'Sa2']);
  for (const m of all) {
    const shown = namedFor(m, 'initials');
    const html = reportOf(shown, { day: 'Sat 20 Dec 2026', time: '10:32', paragraphs: inParagraphs(summaryOf(shown)) });
    for (const n of m.setup.players.flat().filter(Boolean)) assert.ok(!html.includes(n), n);
    assert.ok(!/NaN|undefined|null/.test(html));
    // never what Apple Watch measured
    assert.ok(!/heart|calorie|bpm/i.test(html));
  }
});

// Francisco, 27 December 2026: "the smarter model should also write the match summary"
test('a summary is asked of Apple’s larger model first where it is there, and of the one on this iPhone wherever that one doesn’t answer', async () => {
  const { writtenBy, TRIES } = await import('../src/core/summary.js');
  const m = all[0];
  const good = inParagraphs(summaryOf(m, undefined)).join('\n\n');
  const own = () => { const { first, second } = summaryOf(m, [{ is: 'Alder', poss: 'Alder’s' }, { is: 'Birch', poss: 'Birch’s' }]); return [first.join(' '), second.join(' ')].filter(Boolean).join('\n\n'); };
  const fine = readSummary(own(), m).problems.length === 0 ? own() : good;
  assert.deepEqual(readSummary(fine, m).problems, []);
  const asked = [];
  const writer = (who, answers) => async (what) => { asked.push(who); const next = answers.shift(); return next === undefined ? { state: 'failed' } : next; };

  // the larger one writes it
  let got = await writtenBy(m, { there: writer('there', [{ text: fine }]), here: writer('here', [{ text: fine }]) });
  assert.equal(got.by, 'server');
  assert.deepEqual(asked.splice(0), ['there']);
  assert.ok(got.paragraphs.length >= 1);

  // it doesn't answer (its day's use is up, or no connection): the one on this iPhone does, and it isn't asked again
  got = await writtenBy(m, { there: writer('there', [{ state: 'limit' }]), here: writer('here', [{ text: 'Alder won 6–0 6–0, and she never looked back.' }, { text: fine }]) });
  assert.equal(got.by, 'here');
  assert.deepEqual(asked.splice(0), ['there', 'here', 'here']);

  // what it wrote wrong is said back to it
  const seen = [];
  got = await writtenBy(m, { there: async (what) => { seen.push(what.content); return { text: seen.length === 1 ? 'Alder won 6–0 6–0 without losing a game, and she never looked back.' : fine }; }, here: null });
  assert.equal(got.by, 'server');
  assert.equal(seen.length, 2);
  assert.ok(!seen[0].includes('It can’t be used') && seen[1].includes('It can’t be used'));

  // not there at all: as it has always been
  got = await writtenBy(m, { there: null, here: writer('here', [{ text: fine }]) });
  assert.equal(got.by, 'here');
  assert.deepEqual(asked.splice(0), ['here']);

  // neither can write it, or neither gets it right: Umpire's own words stand
  assert.equal(await writtenBy(m, { there: null, here: null }), null);
  assert.equal(await writtenBy(m, { there: writer('there', []), here: writer('here', []) }), null);
  asked.splice(0);
  const wrong = { text: 'Alder won 6–0 6–0 without losing a game, and she never looked back.' };
  assert.equal(await writtenBy(m, { there: writer('there', [wrong, wrong, wrong, wrong]), here: writer('here', [wrong]) }), null);
  assert.equal(asked.length, TRIES);

  // one slip doesn't lose the rest: what was right stands where no better one comes (core/mend.js)
  const slip = { text: `${fine} It had been a windy afternoon by the sea.` };
  got = await writtenBy(m, { there: null, here: writer('here', [slip, slip, slip]) });
  assert.equal(got.paragraphs.join('\n\n'), fine);
  assert.ok(readSummary(slip.text, m).problems.length, 'which is refused as it is');

  // nothing of it is in a build until Apple gives its leave: the two are set together, or neither (test/writers.test.mjs)
  const { readFileSync } = await import('node:fs');
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
  assert.equal(!!app.ios.infoPlist.UmpireServerModel, false);
  assert.equal(!!app.ios.entitlements['com.apple.developer.private-cloud-compute'], false);
});
