// Achievements (src/core/achievements.js): what wins each patch, what nearly does, and that they come of the matches kept and nothing else
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { achievementsOf, freshIn, keyOf, PATCHES, patchesOf, standsOf, timesOf, TO_WIN } from '../src/core/achievements.js';
import { PATCHES as DESIGNS } from '../studio/patches.js';
import { bagOf, behind, FILM, filmOf, heardIn, PHOTO, saidOf, sewingOf, sharedOf, softOf, tallOf, wholeOf } from '../src/core/bag.js';
import { COLOURS, lookOf } from '../src/core/looks.js';
import soft from '../src/studio/soft.js';
import { written } from '../tools/ball.mjs';
import { editMatch, endMatch, resultOf } from '../src/core/match.js';
import { patchMatches, scripted, trendMatches } from '../src/core/sample.js';

const ALT = '0101010100'; // 6–4, each side holding its serve
const LOST = '1010101011';
const day = (n) => new Date(Date.UTC(2026, 0, 1 + n, 10)).toISOString();
const on = (n, of) => scripted({ at: day(n), ...of });
const ids = (...matches) => { const all = achievementsOf(matches.sort((a, b) => (a.id < b.id ? 1 : -1))); return PATCHES.filter((p) => all.of[p.id].matches.length).map((p) => p.id); };
const has = (id, ...matches) => ids(...matches).includes(id);
const so = (id, ...matches) => achievementsOf(matches.sort((a, b) => (a.id < b.id ? 1 : -1))).of[id].so;

test('twelve are to be won and eight are just for fun, one of them given, each with its words and a place of its own', () => {
  assert.equal(TO_WIN, 12);
  assert.equal(PATCHES.length, 20);
  assert.equal(new Set(PATCHES.map((p) => p.id)).size, 20);
  assert.deepEqual(PATCHES.filter((p) => p.gift).map((p) => p.id), ['pride']);
  for (const p of PATCHES) {
    for (const words of [p.what, p.done, p.odds, p.note, p.last, p.small, ...(p.more || [])].filter(Boolean)) assert.match(words, /^[A-Z].*\.$/, p.id);
    if (!p.gift) assert.match(p.done, /^You /);
    // what is said of it besides is said before it is won and after, so of nobody's match
    assert.ok(p.gift ? p.more : /^[A-Z].*\.$/.test(p.story) && p.story.length < 130 && !/\b(you|your|yours)\b|night/i.test(p.story), `${p.id}: ${p.story}`);
    assert.ok(DESIGNS[p.id], `${p.id} has no design`);
    for (const like of ['', '-plain', ...(p.gift ? ['-glow'] : [])]) assert.ok(existsSync(new URL(`../assets/patches/${p.id}${like}.webp`, import.meta.url)), `${p.id}${like}: npm run patches`);
    assert.ok(!/night|\bzero\b/i.test(p.what + p.done));
  }
  // none over another (their shapes were fitted together beforehand; here only that no two are in one place), and one alone under the zips' pulls
  for (const a of PATCHES) for (const b of PATCHES) {
    if (a.id >= b.id) continue;
    assert.ok(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) > ((a.at[2] + b.at[2]) / 2) * 0.82, `${a.id} and ${b.id}`);
  }
  const under = PATCHES.filter(({ at: [x, y] }) => x > 236 && x < 332 && y > 672 && y < 794);
  assert.deepEqual(under.map((p) => p.id), ['clean']);
});

test('nothing is won of no matches, one that wasn’t finished, or one of a few games', () => {
  assert.deepEqual(ids(), []);
  assert.deepEqual(achievementsOf([]).latest, []);
  const stopped = endMatch(on(1, { sets: ['000000', '0000'] }), Date.parse(day(1)) + 3600000).match;
  assert.deepEqual(ids(stopped), []);
  const retired = endMatch(on(1, { sets: ['000000', '0000'] }), Date.parse(day(1)) + 3600000, 1).match;
  assert.deepEqual(ids(retired), []);
  // one set, however it went, has neither a Love Match nor an Untouchable in it
  assert.deepEqual(ids(on(1, { sets: ['000000'], format: { sets: 1 } })), []);
  assert.deepEqual(ids(on(1, { sets: ['0000', '0000'], format: { games: 4 } })), ['untouched']);
});

test('Love Match is 6–0 6–0, and a game lost says how near', () => {
  assert.ok(has('love', on(1, { sets: ['000000', '000000'] })));
  const near = on(1, { sets: ['000000', '0000010'] });
  assert.equal(has('love', near), false);
  assert.deepEqual(so('love', near), ['Fewest games lost in a win', '1']);
});

test('Golden Set is a set without a point lost, and the run shows until there is one', () => {
  assert.ok(has('golden', on(1, { sets: ['000000', ALT], clean: [0] })));
  assert.equal(has('golden', on(1, { sets: ['000000', ALT], clean: [0], points: { '0.5': '00100' } })), false);
  // both sets of a match so are one patch
  assert.equal(achievementsOf([on(1, { sets: ['000000', '000000'], clean: [0, 1] })]).of.golden.matches.length, 1);
  // theirs is not yours
  assert.equal(has('golden', on(1, { sets: ['111111', ALT, 'T0'], clean: [0] })), false);
  assert.equal(so('golden', on(1, { sets: [ALT, ALT] }))[0], 'Most points in a row');
});

test('The Climb is from 0–5, not from 1–5, and only of a set won', () => {
  assert.ok(has('climb', on(1, { sets: ['111110000000', ALT] })));
  const near = on(1, { sets: ['011111000000', ALT] });
  assert.equal(has('climb', near), false);
  assert.deepEqual(so('climb', near), ['Furthest back', 'From 1–5']);
  assert.equal(has('climb', on(1, { sets: ['1111100000' + '11', ALT, 'T0'] })), false);
});

test('Untouchable and Clean Serve need two sets, and what nobody recorded wins neither', () => {
  const held = on(1, { sets: [ALT, ALT], missed: true });
  assert.ok(has('untouched', held) && has('clean', held));
  // no fault tapped: nothing is known of the serve
  assert.equal(has('clean', on(1, { sets: [ALT, ALT] })), false);
  // one break point, though it was saved
  const faced = on(1, { sets: [ALT, ALT], points: { '0.0': '11100000' } });
  assert.equal(has('untouched', faced), false);
  assert.deepEqual(so('untouched', faced), ['Fewest faced in a win', '3']);
  // a score put in by hand was seen by nobody
  const put = editMatch(on(1, { sets: [ALT, ALT], missed: true }), { sets: [[6, 4], [7, 5]] });
  assert.equal(resultOf(put).winner, 0);
  assert.equal(has('untouched', put) || has('clean', put), false);
});

test('Great Escape is three match points saved and the match won', () => {
  const sets = [LOST, '010101011000', 'T0'];
  assert.ok(has('escape', on(1, { sets, points: { '1.9': '11100000' } })));
  const two = on(1, { sets, points: { '1.9': '01110000' } });
  assert.equal(has('escape', two), false);
  assert.deepEqual(so('escape', two), ['Most saved', '2']);
});

test('Marathon is three hours on court and won', () => {
  assert.ok(has('marathon', on(1, { sets: [ALT, LOST, 'T0'], gap: 95 })));
  assert.equal(has('marathon', on(1, { sets: [ALT, LOST, 'T1'], gap: 95 })), false);
  assert.match(so('marathon', on(1, { sets: [ALT, ALT] }))[1], /^56 min$/);
});

test('Ten Aces are one’s own, won or lost', () => {
  assert.ok(has('aces', on(1, { sets: [LOST, LOST], aces: 10 })));
  assert.deepEqual(so('aces', on(1, { sets: [ALT, ALT], aces: 9 })), ['Most in a match', '9']);
});

test('Ten in a row, then another ten, and a loss begins again', () => {
  const won = (n) => on(n, { sets: [ALT, ALT] });
  const ten = Array.from({ length: 10 }, (_, i) => won(i));
  assert.ok(has('ten', ...ten));
  assert.equal(achievementsOf(Array.from({ length: 19 }, (_, i) => won(i)).reverse()).of.ten.matches.length, 1);
  assert.equal(achievementsOf(Array.from({ length: 20 }, (_, i) => won(i)).reverse()).of.ten.matches.length, 2);
  const broken = [...ten.slice(0, 9), on(20, { sets: [LOST, LOST] }), won(21)];
  assert.equal(has('ten', ...broken), false);
  assert.deepEqual(so('ten', ...broken), ['Won so far', '1 of 10']);
});

test('Clean Sweep is five in straight sets; a match of one set neither counts nor breaks it', () => {
  const won = (n) => on(n, { sets: [ALT, ALT] });
  assert.ok(has('sweep', won(1), won(2), on(3, { sets: ['111111'], format: { sets: 1 } }), won(4), won(5), won(6)));
  assert.equal(has('sweep', won(1), won(2), on(3, { sets: [ALT, LOST, 'T0'] }), won(4), won(5), won(6)), false);
});

test('Giant Killer is beating whoever has won the last five, whatever capitals they are typed in', () => {
  const lost = (n, who = 'Callum') => on(n, { players: [['Morag', ''], [who, '']], sets: [LOST, LOST] });
  const beat = (n, who = 'callum') => on(n, { players: [['Morag', ''], [who, '']], sets: [ALT, ALT] });
  const five = [1, 2, 3, 4, 5].map((n) => lost(n));
  assert.ok(has('giant', ...five, on(6, { players: [['Morag', ''], ['Sam', '']], sets: [ALT, ALT] }), beat(7)));
  assert.equal(has('giant', ...five.slice(1), beat(7)), false);
  assert.equal(has('giant', ...five, beat(7, 'Sam')), false);
  assert.deepEqual(so('giant', ...five.slice(2)), ['Callum has beaten you', '3 times running']);
  assert.deepEqual(so('giant', ...five), ['Callum has beaten you', 'Beat them next']);
  // in doubles nobody has beaten you by themselves
  const pair = (n, sets) => on(n, { players: [['Morag', 'Ewan'], ['Callum', 'Priya']], sets });
  assert.equal(has('giant', ...[1, 2, 3, 4, 5].map((n) => pair(n, [LOST, LOST])), pair(6, [ALT, ALT])), false);
});

test('All Year Round is a win in each month of one year, on the match that made it twelve', () => {
  const months = Array.from({ length: 12 }, (_, i) => scripted({ at: `2025-${String(i + 1).padStart(2, '0')}-10T10:00:00.000Z`, sets: [ALT, ALT] }));
  const all = achievementsOf([scripted({ at: '2025-12-20T10:00:00.000Z', sets: [ALT, ALT] }), ...months.slice().reverse()]);
  assert.deepEqual(all.of.year.matches, [months[11].id]);
  assert.deepEqual(so('year', ...months.slice(1)), ['Months in 2025', '11 of 12']);
  // twelve months in a row over two years are not one year's
  assert.equal(has('year', ...months.slice(3), ...[1, 2, 3].map((m) => scripted({ at: `2026-0${m}-10T10:00:00.000Z`, sets: [ALT, ALT] }))), false);
});

test('the bakery: a doughnut is 0–6, a baguette 1–6, both the full bakery, and 0–6 twice a double bagel', () => {
  assert.deepEqual(ids(on(1, { sets: ['111111', LOST] })), ['doughnut']);
  assert.deepEqual(ids(on(1, { sets: ['0111111', LOST] })), ['baguette']);
  assert.deepEqual(ids(on(1, { sets: ['0111111', '111111'] })), ['doughnut', 'baguette', 'bakery']);
  assert.deepEqual(ids(on(1, { sets: ['111111', '111111'] })), ['bagel', 'doughnut']);
  // yours to give is not yours to have, and a set of four games is no doughnut
  assert.equal(has('doughnut', on(1, { sets: ['000000', ALT] })), false);
  assert.equal(has('doughnut', on(1, { sets: ['1111', '1111'], format: { games: 4 } })), false);
  const all = achievementsOf([on(1, { sets: ['111111', '111111'] })]);
  assert.deepEqual([all.won.length, all.fun.length], [0, 2]);
});

test('The Choke is three match points had and the match lost', () => {
  const sets = [ALT, '101010100111', 'T1'];
  assert.ok(has('choke', on(1, { sets, points: { '1.9': '00011111' } })));
  const two = on(1, { sets, points: { '1.9': '00101111' } });
  assert.equal(has('choke', two), false);
  assert.deepEqual(so('choke', two), ['Most had before losing', '2']);
  // had, and won in the end
  assert.equal(has('choke', on(1, { sets: [ALT, '101010100111', 'T0'], points: { '1.9': '00011111' } })), false);
});

test('Ad Nauseam is a game with ten deuces, whoever won it and the match', () => {
  const game = (n, end) => `000111${'01'.repeat(n - 1)}${end}`;
  assert.ok(has('nauseam', on(1, { sets: [ALT, ALT], points: { '0.0': game(10, '00') } })));
  assert.ok(has('nauseam', on(1, { sets: [LOST, LOST], points: { '0.0': game(10, '11') } })));
  const nine = on(1, { sets: [ALT, ALT], points: { '0.0': game(9, '00') } });
  assert.equal(has('nauseam', nine), false);
  assert.deepEqual(so('nauseam', nine), ['Most in a game', '9']);
});

test('Smash and Grab is fewer points and the match, never of one whose points nobody saw', () => {
  const m = on(1, { sets: ['0111111', ALT, 'T0'], clean: [0] });
  assert.ok(has('smash', m));
  assert.equal(has('smash', on(1, { sets: [ALT, ALT] })), false);
  assert.equal(has('smash', on(1, { sets: ['0111111', ALT, 'T1'], clean: [0] })), false);
  const put = editMatch(m, { sets: [[1, 6], [7, 5], [10, 8]] });
  assert.equal(resultOf(put).winner, 0);
  assert.equal(has('smash', put), false);
});

test('every one of them can be won, and the sample wins what it says', () => {
  const all = achievementsOf(patchMatches('all'));
  assert.deepEqual([all.won.length, all.fun.length], [12, 7]);
  const few = achievementsOf(patchMatches());
  assert.deepEqual(few.won.map((p) => p.id), ['love', 'untouched', 'escape', 'marathon', 'clean']);
  assert.deepEqual(few.fun.map((p) => p.id), ['doughnut', 'baguette', 'bakery']);
  assert.deepEqual(few.latest[0].id, 'love');
  assert.ok(achievementsOf(trendMatches()).won.length);
});

test('a match put right gives and takes away, and nothing else is changed', () => {
  const ms = patchMatches();
  const love = ms[0];
  assert.deepEqual(patchesOf(achievementsOf(ms), love.id).map((p) => p.id), ['love', 'untouched']);
  const fixed = editMatch(love, { sets: [[6, 0], [6, 2]] });
  const after = achievementsOf([fixed, ...ms.slice(1)]);
  assert.equal(after.of.love.matches.length, 0);
  assert.deepEqual(after.of.escape.matches, achievementsOf(ms).of.escape.matches);
  assert.equal(achievementsOf(ms.slice(1)).of.love.matches.length, 0);
});

test('Pride is given to everybody, and is had once it has been sewn on, whatever was played', () => {
  const when = '2026-12-24T18:00:00.000Z';
  const pride = PATCHES.find((p) => p.id === 'pride');
  for (const ms of [[], patchMatches('all')]) {
    const without = achievementsOf(ms);
    const all = achievementsOf(ms, { pride: when });
    assert.equal(without.of.pride.at, null);
    assert.ok(![...without.latest, ...without.fun, ...without.won].includes(pride));
    assert.deepEqual([all.of.pride.at, all.of.pride.matches], [when, []]);
    assert.ok(all.latest.includes(pride) && all.fun.includes(pride));
    assert.deepEqual([all.won, freshIn(all, new Set())], [without.won, freshIn(without, new Set())]); // neither won nor new
  }
  assert.equal(achievementsOf([], { pride: when }).latest[0], pride);
  assert.equal(achievementsOf([], { love: when }).latest.length, 0); // no other can be given
  assert.equal(standsOf(pride, { matches: [], at: null }), 'Be your true self on court. Not sewn on yet.');
  assert.equal(standsOf(pride, { matches: [], at: when }), 'Be your true self on court. Sewn on your bag.');
  const c = sharedOf(pride, { line: pride.line, day: '24 Dec 2026', look: {}, shape: 'story' });
  assert.equal(saidOf(c), 'The Pride patch on a tennis bag. Be your true self on court. Play as yourself. Play with pride.');
});

test('what is new is what hasn’t been seen', () => {
  const ms = patchMatches();
  const all = achievementsOf(ms);
  const every = freshIn(all, new Set());
  assert.ok(every.includes(keyOf('love', ms[0].id)));
  assert.deepEqual(freshIn(all, new Set(every)), []);
  assert.deepEqual(freshIn(all, new Set(every.slice(1))), [every[0]]);
});

test('words', () => {
  const [love, doughnut] = ['love', 'doughnut'].map((id) => PATCHES.find((p) => p.id === id));
  assert.deepEqual([1, 2, 3].map((n) => timesOf(love, n)), ['Won once', 'Won twice', 'Won 3 times']);
  assert.deepEqual([1, 2, 3].map((n) => timesOf(doughnut, n)), ['Once', 'Twice', '3 times']);
  const at = { matches: ['x'], at: 'x' };
  assert.deepEqual([standsOf(love, at), standsOf(doughnut, at)], [`${love.done} Won once.`, `${doughnut.done} Once.`]);
  const none = { matches: [], at: null };
  assert.deepEqual([standsOf(love, none), standsOf(doughnut, none)], [`${love.what} Not won yet.`, `${doughnut.what} Not yet.`]);
});

test('a story and a post say what the patch is for, to somebody who has never heard of it', () => {
  for (const p of PATCHES) {
    assert.ok(p.means && p.means.length > 8 && p.means.length < 60, `${p.id}: ${p.means}`);
    assert.doesNotMatch(p.means, p.gift ? /\.$/ : /\b(you|your)\b|\.$/i, `${p.id} is said of whoever shares it, to anybody`); // (one that is given says it to everybody)
    const line = p.many ? null : 'Morag beat Sam 6–0 6–0';
    for (const shape of ['story', 'post']) {
      const c = sharedOf(p, { line, day: '1 Jan 2027', look: {}, shape });
      assert.deepEqual([c.name, c.means, c.line], [p.name, p.means, line]);
      assert.equal(saidOf(c), `The ${p.name} patch on a tennis bag. ${p.means}.${line ? ` ${line}.` : ''}`);
    }
  }
});

test('a patch is shared where it is really sewn, close, with the others that are in the picture round it', () => {
  for (const p of PATCHES) for (const shape of ['story', 'post']) {
    const c = sharedOf(p, { on: PATCHES, day: '1 Jan 2027', look: {}, shape });
    const [x, y, wide] = p.at;
    assert.deepEqual(c.shown, { id: p.id, at: p.at });
    assert.equal(c.on.length, PATCHES.length - 1);
    assert.ok(!c.on.some((q) => q.id === p.id));
    // whole, a quarter of the picture across at the least, and clear of its words: under them in a story, over them in a post
    const [left, top] = [(x - c.view.x) / c.view.w, (y - c.view.y) / (c.view.w * tallOf(c))];
    const [half, high] = [wide / 2 / c.view.w, wide / 2 / (c.view.w * tallOf(c))];
    assert.ok(wide / c.view.w > 0.25 && left - half > 0.02 && left + half < 0.98, `${p.id}: ${left}`);
    assert.ok(shape === 'story' ? top - high > 0.4 && top + high < 0.85 : top - high > 0.1 && top + high < 0.62, `${p.id}, ${shape}: ${top}`);
  }
  const alone = sharedOf(PATCHES[0], { on: PATCHES, day: '1 Jan 2027', look: {}, shape: 'sticker' });
  assert.deepEqual([alone.on.length, alone.view, alone.shown, saidOf(alone)], [1, null, undefined, 'The Golden Set patch.']);
});

test('the whole bag to share says what is true of what is on it', () => {
  const as = { day: '1 Jan 2027', look: {} };
  const of = (ids, won) => { const c = wholeOf(PATCHES.filter((p) => ids.includes(p.id)), { ...as, won }); return [c.means.replace(/\u00a0/g, ' '), c.line]; };
  assert.deepEqual(of(['love', 'doughnut', 'pride'], 1), ['The best of my tennis, and the bits we don’t talk about', '1 of 12 won']);
  // nothing lost on it, though one or two are just for fun
  assert.deepEqual(of(['love', 'clean', 'smash', 'pride'], 2), ['The best of my tennis. The rest stays on court.', '2 of 12 won']);
  for (const ids of [['pride'], ['doughnut', 'baguette'], ['nauseam']]) assert.deepEqual(of(ids, 0), ['The best of my tennis is still to come', 'All 12 still to win']);
  assert.deepEqual(of(PATCHES.map((p) => p.id), 12), ['The best of my tennis, and the bits we don’t talk about', 'All 12 won']);
  assert.deepEqual(PATCHES.filter((p) => p.low).map((p) => p.id), ['bagel', 'doughnut', 'baguette', 'bakery', 'choke']);
  for (const shape of ['story', 'post']) {
    const c = wholeOf(PATCHES, { ...as, won: 12, shape });
    assert.deepEqual([c.scene, c.name, c.foot, c.on.length], [shape, 'My Tennis Bag', 'The Tennis Umpire · 1 Jan 2027', 20]);
    for (const { at: [x, y, wide] } of c.on) assert.ok(x - wide / 2 > c.view.x && x + wide / 2 < c.view.x + c.view.w && y - wide / 2 > c.view.y && y + wide / 2 < c.view.y + c.view.w * tallOf(c));
  }
  assert.equal(wholeOf(PATCHES, { ...as, won: 12, shape: 'sticker' }).scene, 'story');
  assert.equal(saidOf(wholeOf(PATCHES.slice(0, 1), { ...as, won: 1 })), 'A tennis bag with one patch on it. The best of my tennis. The rest stays on court. 1 of 12 won.');
  assert.equal(saidOf(wholeOf(PATCHES, { ...as, won: 12 })), 'A tennis bag with 20 patches on it. The best of my tennis, and the bits we don’t talk about. All 12 won.');
});

test('a story can be a video: the ball stays beside the whole bag, and goes past one patch before the picture comes close on it', () => {
  const as = { day: '1 Jan 2027', look: {}, shape: 'story' };
  const whole = wholeOf(PATCHES, { ...as, won: 12 });
  const one = sharedOf(PATCHES[0], { ...as, on: PATCHES });
  const [stay, past] = [whole, one].map(filmOf);
  assert.deepEqual([stay.film, stay.picture, stay.ms, stay.view], ['stay', false, FILM, whole.view]);
  // it starts on the whole bag, every patch on it, and ends where the picture is
  assert.deepEqual([past.film, past.picture, past.ms, past.view, past.close], ['past', false, FILM, whole.view, one.view]);
  assert.equal([...past.on, past.shown].length, 20);
  for (const [film, picture] of [[stay, whole], [past, one]]) { const { film: a, ms, close, view, picture: b, ...rest } = film; const { view: c, picture: d, ...was } = picture; assert.deepEqual(rest, was); }
  assert.equal(saidOf(stay), `${saidOf(whole)} A tennis ball bounces in and comes to rest beside the bag.`);
  assert.equal(saidOf(past), `${saidOf(one)} A tennis ball bounces past.`);
});

test('the ball is in the app as its files are: each frame of it on its sheet, in from the side, and at rest or gone by the end', () => {
  const at = (name) => readFileSync(new URL(`../${name}`, import.meta.url));
  for (const [name, module] of Object.entries(written())) assert.equal(at(name).toString(), module, `npm run ball: ${name}`);
  const size = (name) => { const b = at(`assets/ball/${name}`); assert.equal(b.toString('latin1', 8, 16), 'WEBPVP8X', name); return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]; };
  const where = JSON.parse(at('assets/ball/ball.json'));
  const [w, h] = size('ball.webp');
  assert.deepEqual(size('grass.webp'), [1080, where.grass[1]]);
  for (const film of ['stay', 'past']) {
    for (const [it, shade] of where[film]) for (const r of [it, shade]) if (r) assert.ok(r[0] >= 0 && r[1] >= 0 && r[2] > 0 && r[3] > 0 && r[0] + r[2] <= w && r[1] + r[3] <= h, `${film} ${r}`);
    // a shadow (half its size) is always on the grass there is, and fits where it is laid
    for (const [, shade] of where[film]) if (shade) assert.ok(shade[5] >= where.grass[0] && shade[5] + shade[3] * 2 <= where.grass[0] + where.grass[1] + 1 && shade[2] * 2 <= 640 && shade[3] * 2 <= 200, `${film} ${shade}`);
    const middle = ([it]) => it && it[4] + it[2] / 2;
    const there = where[film].map(middle).filter((x) => x != null);
    assert.ok(there[0] < 120, `${film} starts at ${there[0]}`);
    for (let i = 1; i < there.length; i++) assert.ok(there[i] >= there[i - 1] - 1, `${film} goes back at ${i}`);
    if (film === 'stay') assert.ok(there.at(-1) > 500 && there.at(-1) < 900 && there.at(-1) - there.at(-2) < 4, 'at rest'); else assert.ok(there.at(-1) > 1000, 'gone');
  }
  // its sound lasts as long as its film: a recorder stops as the sound does
  for (const film of ['stay', 'past']) { const b = at(`assets/ball/${film}.mp3`); assert.ok(b.length * 8 / 48000 > FILM / 1000, film); }
});

test('over a video the umpire calls each patch by its name, or asks for new balls, unless there is to be no voice', () => {
  const ball = { stay: 'bounces', past: 'passing' };
  const as = { day: '1 Jan 2027', look: {}, shape: 'story' };
  const calls = Object.fromEntries(readdirSync(new URL('../assets/ball/calls', import.meta.url)).map((f) => [f.split('.')[0], f]));
  assert.deepEqual(Object.keys(calls).sort(), ['bag', ...PATCHES.map((p) => p.id)].sort());
  for (const p of PATCHES) {
    const film = filmOf(sharedOf(p, { ...as, on: PATCHES }));
    const [bounces, call] = heardIn(film, { ball, calls });
    assert.deepEqual(bounces, { at: 0, ms: FILM, data: ['passing'], beside: true });
    assert.deepEqual([call.data, call.beside], [[`${p.id}.mp3`], true]);
    // it is over before the film is: 48,000 bits a second
    const long = (readFileSync(new URL(`../assets/ball/calls/${p.id}.mp3`, import.meta.url)).length * 8) / 48000;
    assert.ok(long > 0.6 && call.at + long < FILM / 1000 - 0.3, `${p.id}: ${long}`);
    assert.equal(heardIn(film, { ball, calls: null }).length, 1);
  }
  assert.deepEqual(heardIn(filmOf(wholeOf(PATCHES, { ...as, won: 12 })), { ball, calls })[1].data, ['bag.mp3']);
});

test('while the bag’s photograph gets ready there is a soft one, in the colour chosen and in the same place', () => {
  for (const { id } of COLOURS) if (id !== 'any') assert.ok(soft[softOf(lookOf(id))], id);
  for (let hue = 0; hue < 360; hue += 1) assert.ok(soft[softOf(lookOf('any', hue))], `hue ${hue}`);
  const look = lookOf('sky');
  const day = '1 Jan 2027';
  for (const c of [bagOf(PATCHES, look), ...PATCHES.map((p) => sewingOf(p, PATCHES, look)), ...PATCHES.flatMap((p) => ['story', 'post'].map((shape) => sharedOf(p, { day, look, shape }))), ...['story', 'post'].map((shape) => wholeOf(PATCHES, { day, look, shape, won: 12 }))]) {
    const [at, tall] = [behind(c), tallOf(c)];
    // a point of the photograph is where the view has it, and the whole frame has some of it behind
    assert.ok(Math.abs(at.left + (c.view.x / PHOTO.w) * at.width) < 1e-9 && Math.abs(at.top + (c.view.y / PHOTO.h) * at.height) < 1e-9);
    assert.ok(Math.abs((at.height * tall) / at.width - PHOTO.h / PHOTO.w) < 1e-9, 'its own shape');
    assert.ok(at.left <= 0 && at.top <= 0 && at.left + at.width >= 1 && at.top + at.height >= 1, JSON.stringify(c.view));
  }
});
