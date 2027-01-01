// Coach's Notes written whole by Apple's model (src/core/coaching.js): what it reads before it writes, never a name in it, and every word of it held to the figures
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coachOf, foundIn, ofMatch, ofSeveral } from '../src/core/coach.js';
import { PIECES, TRIES, askPiece, coachedBy, draftOf, evidenceOf, readPiece, readingOf } from '../src/core/coaching.js';
import { winnerOf } from '../src/core/match.js';
import { overallOf } from '../src/core/overall.js';
import { reportOf } from '../src/core/report.js';
import { dayOfMatches, pastMatches, trendMatches } from '../src/core/sample.js';
import { statsOf } from '../src/core/stats.js';

const viewOf = (m) => ofMatch(m, statsOf(m), winnerOf(m));
const MATCH = trendMatches()[0]; // won on the return, with a second serve that was attacked
const view = viewOf(MATCH);
const x = readingOf(view);
const READING = `FIGURES: 3, 8, 11
HOW: You won it on the return, with four breaks of serve to three. Your own serve did not do as much.
WHY: You won only 25% of the points when the second serve went in, and that cost you about four points.
KEEP: S1`;
const said = readPiece('reading', READING, x, {}).said;
const GOOD = {
  reading: READING,
  opening: 'You won this on the return. You broke serve four times and were broken three times yourself, so your own service games gave your opponent a way back in. Against a stronger player the return won’t always be there, and your serve will have to win more.',
  work: 'Your second serve goes in, but it isn’t holding its own once it does. You won four of the 16 points it started, or 25%, against 70% behind a first serve. That is the widest gap anywhere in your match, and it is why three service games got away.',
  steps: `WHY: Watch where the returner stands for your second serve. If they step in, the ball is landing short or sitting up.
PRACTICE: Aim second serves at the back third of the box, and count only the ones that land there.
MATCH: Move it around, into the body and then wide, so that the returner can’t start early.
AIM: You won 25% of the points when it went in. Look for 30% next time.`,
  strength: 'Your return is what won it. You won 62% of the points on their serve, when the server usually starts ahead. So receive if you win the toss, and when they miss a first serve, take a step in.',
  soon: 'You saved none of three break points. That is too few to say how you serve on them, so a report on more matches will tell you more.',
};
GOOD.plan = said.rows.map(([when]) => `${when}: ${{ 'The toss': 'choose to receive', 'Your second serve': 'keep it deep, and change where it goes' }[when] || 'step in and play it deep down the middle'}`).join('\n');
const pieceOf = ({ rules }) => (/^FIGURES:/m.test(rules) ? 'reading' : /^PRACTICE:/m.test(rules) ? 'steps' : /first paragraph/.test(rules) ? 'opening' : /one thing they should work on/.test(rules) ? 'work' : /already works/.test(rules) ? 'strength' : /too few of them/.test(rules) ? 'soon' : 'plan');
const writer = (answers = {}) => { const asked = []; return { asked, ask: async (what) => { const p = /rough draft/.test(what.rules) ? asked.at(-1)[0] : pieceOf(what); asked.push([p, what]); const a = answers[p] === undefined ? GOOD[p] : Array.isArray(answers[p]) ? answers[p].shift() : answers[p]; return a == null ? { state: 'failed', by: 'here' } : { text: a, by: 'here' }; } }; };

test('it reads every figure first, each said of whose serve it is, and nobody’s name', () => {
  const { rules, content } = askPiece('reading', x, {});
  assert.doesNotMatch(rules + content, new RegExp(MATCH.setup.players.flat().filter(Boolean).join('|')));
  assert.doesNotMatch(rules + content, /heart|pulse|calorie/i, 'nothing the Watch measured');
  assert.match(content, /\d+\. Your serve: points won when the second serve went in, 25%, 4 of 16, worse than usual\./);
  assert.match(content, /\d+\. Your return: won 62% of the points, 29 of 47, better than usual\./);
  assert.match(content, /3 break points on your serve, too few to judge/);
  assert.match(content, /W1\. Your second serve/);
  assert.match(content, /S1\. The return/);
});

test('what it makes of them is its own: the figures that decided it, how it was won, and what to work on', () => {
  assert.equal(said.work.key, 'attacked');
  assert.equal(said.strong.key, 'returns');
  assert.match(said.how, /^You won it on the return/);
  assert.equal(said.key.length, 4, 'who won, and the three it picked');
  assert.match(askPiece('opening', x, said).content, /Your own reading of it:\n- You won it on the return/);
  // a sentence of its reading that isn't so is left out of what the rest is written from
  const some = readPiece('reading', READING.replace('Your own serve did not', 'You held 9 of 11 service games. Your own serve did not'), x, {});
  assert.deepEqual(some.problems, []);
  assert.doesNotMatch(some.said.how, /9 of 11/);
  // one it gives no reason for that holds is asked for again, and can be written from without
  const none = readPiece('reading', READING.replace(/WHY:.*/, 'WHY: Your second serve keeps missing.'), x, {});
  assert.ok(none.problems.length && none.fair);
});

test('the notes are all its own words, a piece at a time, and marked as they are', async () => {
  const { asked, ask } = writer();
  const steps = [];
  const got = await coachedBy(view, { ask, step: (n, of) => steps.push(`${n}/${of}`) });
  assert.deepEqual(asked.map(([p]) => p), PIECES);
  assert.deepEqual(steps, ['0/7', '1/7', '2/7', '3/7', '4/7', '5/7', '6/7']);
  const own = coachOf(view);
  const { notes } = got;
  assert.equal(notes.apple, 'here');
  assert.equal(notes.opening, GOOD.opening);
  assert.deepEqual(notes.work.says, [GOOD.work]);
  assert.deepEqual(notes.work.chart, own.work.chart, 'the chart is of the figures, and stays');
  assert.equal(notes.work.steps.length, 4);
  for (const t of [own.opening, ...own.work.says, ...own.work.steps.map(([, how]) => how), own.strength.says, own.strength.then]) assert.ok(!JSON.stringify(notes).includes(t), `Umpire’s own words among them: ${t}`);
  const page = reportOf(MATCH, { notes });
  assert.match(page, /<svg class="ai"[^>]*aria-label="Written by Apple Intelligence"/);
  assert.match(page, /It can make mistakes, and it can’t see your strokes\./);
  assert.ok(!reportOf(MATCH, { notes: own }).includes('<svg class="ai"'), 'and Umpire’s own aren’t marked');
});

test('asked again with what was wrong, three times at most; and never some of its words among Umpire’s', async () => {
  const twice = writer({ opening: ['Well done!', GOOD.opening] });
  assert.equal((await coachedBy(view, { ask: twice.ask })).notes.opening, GOOD.opening);
  const second = twice.asked.filter(([p]) => p === 'opening')[1][1];
  assert.match(second.content, /You wrote this:\nWell done!\n\nIt can’t be used:\n- /);
  const never = writer({ work: Array(9).fill('No.') });
  assert.equal(await coachedBy(view, { ask: never.ask }), null);
  assert.equal(never.asked.filter(([p]) => p === 'work').length, TRIES);
  // the last time it is given a rough draft to put in its own words, and nothing of what it wrote before
  const last = never.asked.at(-1)[1];
  assert.match(last.content, /^The draft:\n/);
  assert.doesNotMatch(last.content, /You wrote this/);
  // and every draft, given back as it is, would do
  for (const p of ['opening', 'work', 'strength', 'steps']) { const d = draftOf(p, x, said); assert.deepEqual(readPiece(p, d.content.replace('The draft:\n', ''), x, said, [d.content]).problems, [], p); }
  // what it is too soon to say, and the plan, can be left out
  const without = (await coachedBy(view, { ask: writer({ soon: null, plan: null }).ask })).notes;
  assert.deepEqual([without.soon, without.plan], [null, []]);
  assert.equal(await coachedBy(view, { ask: async () => ({ state: 'failed' }) }), null);
});

test('what the figures don’t bear out isn’t used, and is told why', () => {
  const wrong = (piece, from, to, why) => { const text = GOOD[piece].replace(from, to); assert.notEqual(text, GOOD[piece]); const { problems } = readPiece(piece, text, x, said); assert.ok(problems.some((p) => why.test(p)), `${to}: ${problems.join(' | ') || 'nothing wrong'}`); };
  for (const p of Object.keys(GOOD)) assert.deepEqual(readPiece(p, GOOD[p], x, said).problems, [], p);
  wrong('opening', 'four times', '11 times', /11 isn’t a number you were given/);
  wrong('opening', 'You won this on the return', 'You lost the match on your serve', /wrong way round/);
  wrong('opening', 'You won this on the return', 'You held well on their serve', /wrong way round/);
  wrong('opening', 'You won this on the return', 'You won the match, but lost it on their serve', /wrong way round/);
  wrong('opening', 'Against a stronger player', 'That is about the same as before. Against a stronger player', /how you were before/);
  wrong('opening', 'Against a stronger player', 'Your backhand let you down. Against a stronger player', /backhand/i);
  wrong('opening', 'Against a stronger player', 'You won the match on your serve. Against a stronger player', /it was won on the return, not on serve/);
  wrong('work', '25%, against', '62%, against', /62/);
  wrong('work', 'You won four of the 16 points it started, or 25%, against 70% behind a first serve', 'It goes in only 25% of the time, against 70% for your first', /25% is the points won, not how often it went in/);
  wrong('work', 'You won four of the 16 points it started, or 25%', 'It was attacked 25% of the time', /Nobody counted/);
  wrong('opening', 'Against a stronger player', 'Your second serve let you down, with 4 of 16 going in. Against a stronger player', /those are the points won/);
  wrong('opening', 'Against a stronger player', 'You won four percent of the points behind your second serve. Against a stronger player', /4% isn’t a share/);
  wrong('opening', 'Against a stronger player', 'That is a little below your usual. Against a stronger player', /players in general/);
  wrong('opening', 'Against a stronger player', 'When we serve, we win more. Against a stronger player', /write “you”/);
  wrong('opening', 'Against a stronger player', 'Your second serve succeeds 25% of the time. Against a stronger player', /not how often it went in/);
  wrong('opening', 'Against a stronger player', 'One second serve went into the net. Against a stronger player', /where a ball went/);
  wrong('opening', 'Against a stronger player', 'That is a clear drop in consistency. Against a stronger player', /it has changed/);
  wrong('opening', 'Against a stronger player', 'Your second serve isn’t reliable enough. Against a stronger player', /it goes in/);
  wrong('work', 'You won four of the 16 points it started, or 25%', 'Its success rate is 25%', /25% is the points won, not how often it went in/);
  wrong('work', 'it isn’t holding its own once it does', 'it keeps missing', /isn’t what the figures show about your second serve/);
  wrong('work', /^.*$/, 'You held four of seven service games and your opponent held three of seven, which is about as even as it gets, and the rest of the match was played much the same way from the first game of it to the last.', /about what you chose|isn’t what you were given|number/);
  wrong('steps', 'Look for 30% next time', 'Look for more next time', /next aim/);
  wrong('steps', /PRACTICE:.*\n/, '', /PRACTICE is missing/);
  wrong('strength', 'Your return is what won it', 'Your return was confident', /confiden/);
  wrong('plan', /^The toss:.*\n/, '', /“The toss” is missing/);
  wrong('soon', 'so a report', 'so you need to practise them, and a report', /advice/);
});

test('talk before the first word, and a word nobody knows, go; the rest is read as it stands', () => {
  const as = (piece, text) => readPiece(piece, text, x, said);
  for (const talk of ['Okay, here’s a revised paragraph for you:\n\n', 'Right, let’s look at this match. ', 'Here is the paragraph: ']) { const got = as('opening', talk + GOOD.opening); assert.deepEqual(got.problems, [], talk); assert.equal(got.said, readPiece('opening', GOOD.opening, x, said).said); }
  assert.equal(as('opening', GOOD.opening.replace('You won this on the return', 'You won this, mostly on the return')).said, as('opening', GOOD.opening.replace('You won this on the return', 'You won this on the return')).said);
  // labels on lines of their own, a rule between them
  const spread = GOOD.steps.replace(/^(WHY|PRACTICE|MATCH|AIM): /gm, '---\n**$1**\n');
  assert.deepEqual(as('steps', spread).said, as('steps', GOOD.steps).said);
  assert.deepEqual(as('steps', GOOD.steps.replace('Look for 30% next time', 'Let’s look for 30% next time')).said, as('steps', GOOD.steps).said);
});

test('the weak one isn’t called good, a drill may count, and a half is five in ten', () => {
  const got = readPiece('work', GOOD.work.replace(/$/, ' That second serve is a promising start.'), x, said);
  assert.ok(got.problems.some((p) => /“promising” isn’t so: your second serve/.test(p)), got.problems.join(' | '));
  assert.deepEqual(readPiece('steps', GOOD.steps.replace(/^PRACTICE: .*$/m, 'PRACTICE: Play second serves until six out of ten go in, at the back third of the box.').replace(/^WHY: .*$/m, 'WHY: Watch where the returner stands for your second serve. Do they step in to it?'), x, said).problems, []);
  assert.ok(readPiece('opening', GOOD.opening.replace('You broke serve four times', 'You won fifty-four out of ninety-four of the points, sixty-nine out of one hundred and twenty-seven'), x, said).problems.some((p) => /^69 isn’t a number/.test(p)));
});

test('of the four steps each stands by itself: one slip in one doesn’t lose the other three', () => {
  const slip = GOOD.steps.replace(/^MATCH: (.*)$/m, 'MATCH: $1 It will build your confidence.');
  const got = readPiece('steps', slip, x, said);
  assert.ok(got.problems.some((p) => /^In MATCH/.test(p)));
  assert.deepEqual(Object.values(got.parts), readPiece('steps', GOOD.steps, x, said).said.map(([, t]) => t));
  assert.equal(readPiece('steps', GOOD.steps.replace('Look for 30% next time', 'Look for more next time'), x, said).parts.AIM, null);
});

test('a share turned round is so too: what was not won was lost', () => {
  assert.deepEqual(readPiece('work', GOOD.work.replace('You won four of the 16 points it started, or 25%', 'You lost 75% of the points it started'), x, said).problems, []);
  assert.ok(readPiece('work', GOOD.work.replace('You won four of the 16 points it started, or 25%', 'You won 75% of the points it started'), x, said).problems.length);
});

test('whatever a match shows, there is a coach’s handbook for it, and something to be asked', () => {
  const several = ofSeveral(overallOf(dayOfMatches(), 'Morag'));
  const views = [...[...trendMatches(), ...pastMatches(), ...dayOfMatches()].map(viewOf), several];
  const met = new Set();
  for (const v of views) {
    const all = readingOf(v);
    assert.equal(!all, !coachOf(v));
    if (!all) continue;
    assert.equal(evidenceOf(v).rows.length, all.rows.length);
    for (const w of all.works.length ? all.works : [null]) {
      const read = readPiece('reading', `FIGURES: 1, 2\nHOW: It was close.\nWORK: W${all.works.indexOf(w) + 1}\nWHY: It cost the most.\nKEEP: S1`, all, {}).said;
      assert.equal(read.work, w);
      met.add(w ? w.key : 'none');
      for (const p of PIECES) {
        if ((p === 'steps' && !read.work) || (p === 'strength' && !read.strong) || (p === 'soon' && !read.soon)) continue;
        const { rules, content } = askPiece(p, all, read);
        assert.doesNotMatch(rules + content, /undefined|null|NaN|\[object/, p);
        assert.doesNotMatch(content, /Morag|Ewan|Priya|Callum/);
      }
    }
  }
  assert.ok(met.size >= 6, [...met].join());
  assert.match(askPiece('reading', readingOf(several), {}).rules, /their last 4 matches/);
  assert.match(foundIn(several).f.matches.toString(), /4/);
});
