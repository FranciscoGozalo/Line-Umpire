/* What a figure in Trends means (src/core/insights.js): that there is something to say of every figure and chart shown, that what is said
   agrees with what is shown, and that the sums it quotes are the sums of the game as this app scores it. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { hold, insightOf, INSIGHTS, part, WRITTEN, firstPoint } from '../src/core/insights.js';
import { courtOf } from '../src/core/match.js';
import { pastMatches, trendMatches, yearOfMatches } from '../src/core/sample.js';
import { board, newScore, point } from '../src/core/score.js';
import { trendsOf } from '../src/core/trends.js';

const SETS = { trend: trendMatches(), few: trendMatches(true), year: yearOfMatches(), past: pastMatches() };
const each = (use) => { for (const [name, list] of Object.entries(SETS)) for (const kind of ['all', 'singles', 'doubles']) { const t = trendsOf(list, kind); if (t) use(t, `${name} ${kind}`); } };
const words = (x) => [x.title, x.means, ...x.why.flat(), ...x.tip, x.note];
// whole sentences, of words alone, with nothing that got in by mistake
function reads(x, where) {
  for (const w of words(x)) {
    assert.ok(typeof w === 'string' && w.trim() === w && w.length > 1, `${where}: ${JSON.stringify(w)}`);
    assert.doesNotMatch(w, /undefined|null|NaN|Infinity|\[object|\$\{|  |—|'|\.\.|\bnight\b|tonight/, `${where}: ${w}`);
  }
  for (const w of [x.means, ...x.why.map((y) => y[1]), ...x.tip, x.note]) assert.match(w, /^[A-Z0-9].*[.]$/s, `${where}: ${w}`);
  assert.ok(x.why.length >= 2 && x.why.length <= 3 && x.why.every((y) => y.length === 2) && x.tip.length === 2, where);
  assert.ok(x.means.length <= 330 && x.tip[1].length <= 175 && x.tip[0].length <= 32 && x.why.every((y) => y[1].length <= 175), `${where} is too long to read at a glance: ${x.means.length}`);
}

test('every figure and chart Trends shows has something said of it, and nothing it doesn’t show', () => {
  const said = new Set();
  each((t, where) => {
    const shown = [
      ...Object.keys(t.figures), ...(t.back.tiebreaks ? ['tiebreaks'] : []), ...(t.back.deciders ? ['deciders'] : []), ...t.back.next.map((n) => n.key),
      ...(t.serve.court.length ? ['courtServe'] : []), ...(t.back.court.length ? ['courtRet'] : []), ...(t.back.pair.length ? ['pair'] : []),
      ...(t.match.rows.length ? ['sets'] : []), ...(t.match.clock.length ? ['clock'] : []), ...(t.match.lengths.length ? ['lengths'] : []),
      ...(t.effort.thirds.length ? ['thirds'] : []), ...(t.effort.big ? ['big'] : []), ...(t.effort.work.now ? ['work'] : []), ...(t.effort.recovery ? ['recovery'] : []),
    ];
    for (const key of INSIGHTS) {
      const x = insightOf(t, key);
      assert.equal(!!x, shown.includes(key), `${where}: ${key}`);
      if (x) { said.add(key); reads(x, `${where}: ${key}`); }
    }
  });
  assert.deepEqual([...said].sort(), [...INSIGHTS].sort());
  assert.equal(insightOf(null, 'firstIn'), null);
  assert.equal(insightOf(trendsOf(SETS.trend), 'nothing'), null);
});

test('whatever a figure comes to, it reads, and no figure is quoted that isn’t shown', () => {
  let n = 7;
  const next = () => { n = (Math.imul(n, 1103515245) + 12345) & 0x7fffffff; return n / 2147483648; };
  const t0 = trendsOf(SETS.trend);
  const t1 = trendsOf(SETS.few);
  for (let i = 0; i < 1500; i++) {
    const from = i % 3 ? t0 : t1;
    const t = structuredClone(from);
    for (const f of Object.values(t.figures)) {
      const draw = () => (f.percent ? Math.round(next() * 100) : f.decimals ? Math.round(next() * 24) / 10 : f.key === 'heart' ? 90 + Math.round(next() * 90) : 10 + Math.round(next() * 40));
      const write = (v) => (f.percent ? `${v}%` : f.decimals ? v.toFixed(1) : String(v));
      const v = draw();
      f.value = v; f.words = write(v); f.of = 1 + Math.floor(next() * 40);
      if (t.span) {
        const was = draw();
        f.was = write(was); f.diff = Number((v - was).toFixed(1));
        f.way = Math.abs(f.diff) < f.step ? 'steady' : ['gap', 'heart'].includes(f.key) ? 'changed' : (f.diff > 0) === (f.key !== 'faults') ? 'better' : 'worse';
      }
      if (next() < 0.25 && f.key !== 'points') delete t.figures[f.key];
    }
    for (const g of Object.keys(t.groups)) t.groups[g] = Object.values(t.figures).filter((f) => f.way === g && !['heart', 'points'].includes(f.key)).map((f) => f.key);
    t.serving = next() < 0.2 ? null : next() * 100;
    t.serves = next() < 0.2 ? null : next() * 100;
    for (const b of [...t.serve.court, ...t.back.court, ...t.back.pair, ...t.match.clock, ...t.match.lengths]) b.percent = Math.round(next() * 100);
    for (const x of t.back.next) { x.percent = Math.round(next() * 100); x.value = `${x.percent}%`; x.usually = Math.round(next() * 100); x.usual = `${x.usually}%`; x.of = 6 + Math.floor(next() * 20); }
    for (const x of t.effort.thirds) x.values = [`${Math.round(next() * 100)}%`, `${Math.round(next() * 100)}%`];
    if (next() < 0.3) t.effort.thirds.splice(next() < 0.5 ? 0 : 1, 1);
    if (t.effort.big) t.effort.big = { big: 100 + Math.round(next() * 60), rest: 100 + Math.round(next() * 60) };
    if (t.effort.recovery) t.effort.recovery = next() < 0.3 ? { ends: null, points: [Math.round(next() * 20), Math.round(next() * 20)] } : { ends: [Math.round(next() * 40), Math.round(next() * 40)], points: null };
    for (const key of INSIGHTS) {
      const x = insightOf(t, key);
      if (!x) continue;
      reads(x, `${i}: ${key}`);
      // each share quoted is one that is shown (the hold it would come to is the one sum of its own)
      const shown = new Set([...Object.values(t.figures).flatMap((f) => [f.words, f.was]), ...[...t.serve.court, ...t.back.court, ...t.back.pair, ...t.match.clock, ...t.match.lengths].map((b) => `${b.percent}%`),
        ...t.back.next.flatMap((y) => [y.value, y.usual]), ...t.effort.thirds.flatMap((y) => y.values), ...t.match.rows.flatMap((r) => r.values), ...(t.serves == null ? [] : [`${Math.round(t.serves)}%`])]);
      for (const [said] of (x.means + x.tip[1]).matchAll(/\d+%/g)) if (!(key === 'held' && x.means.includes(`about ${said}`))) assert.ok(shown.has(said), `${i}: ${key} says ${said}: ${x.means}`);
    }
  }
});

test('the advice follows the figures', () => {
  const t = trendsOf(SETS.trend);
  const as = (key, v, more = {}) => {
    const c = structuredClone(t);
    const write = (f, x) => { f.value = x; f.words = f.percent ? `${x}%` : x.toFixed(1); };
    write(c.figures[key], v);
    for (const [k, x] of Object.entries(more)) write(c.figures[k], x);
    return insightOf(c, key);
  };
  assert.equal(as('firstIn', 48).tip[0], 'Take a little pace off.');
  assert.equal(as('firstIn', 63).tip[0], 'Move it around.');
  assert.equal(as('firstIn', 81).tip[0], 'Be a little braver.');
  // ten more first serves in, at 72 behind them and 44 behind a second, are 2.8 points
  assert.match(as('firstIn', 55, { onFirst: 72, onSecond: 44 }).means, /every ten more that go in are worth about three points/);
  assert.match(as('firstIn', 55, { onFirst: 50, onSecond: 49 }).means, /won’t change much by itself/);
  assert.equal(as('onFirst', 74, { firstIn: 51 }).tip[0], 'Play more of them.');
  assert.equal(as('onSecond', 38).tip[0], 'Swing just as fast.');
  assert.equal(as('onSecond', 55).tip[0], 'Keep it deep.');
  // hardly a double fault and little won behind the second serve: too careful, not too wild
  assert.match(as('faults', 0.1, { onSecond: 35 }).means, /too careful/);
  assert.equal(as('faults', 0.6).tip[0], 'Ten in a row.');
  assert.match(as('breaks', 30, { ret: 45 }).means, /some of them get away/);
  assert.match(as('breaks', 45, { ret: 45 }).means, /more chances/);
  assert.match(as('breaks', 60, { ret: 45 }).means, /return best when there’s a game to be won/);
  // what has slipped most for its size
  const c = structuredClone(t);
  c.groups.worse = ['saved', 'faults'];
  Object.assign(c.figures.saved, { diff: -4, was: '61%', words: '57%' });
  Object.assign(c.figures.faults, { diff: 0.4, was: '0.2', words: '0.6' });
  assert.match(insightOf(c, 'points').tip[1], /double faults a game, from 0\.2 to 0\.6/);
});

test('what is worked out is what a game, a set and a tie-break come to, scored as this app scores them', () => {
  const won = (p, start = []) => {
    // the chance of the game being served, from the score, every point alike
    const from = new Map();
    let s = newScore({ server: 0, format: {} });
    for (const side of start) s = point(s, side).state;
    const deuce = (p * p) / (p * p + (1 - p) * (1 - p));
    const go = (state, a, b) => {
      if (a === 3 && b === 3) return deuce;
      const k = `${a} ${b}`;
      if (!from.has(k)) from.set(k, [0, 1].reduce((n, side) => { const { state: then, events } = point(state, side); const w = side === 0 ? p : 1 - p; return n + w * (events.some((e) => e.type === 'game') ? (side === 0 ? 1 : 0) : go(then, a + (side === 0), b + (side === 1))); }, 0));
      return from.get(k);
    };
    return go(s, start.filter((x) => x === 0).length, start.filter((x) => x === 1).length);
  };
  for (const p of [0.35, 0.5, 0.55, 0.62, 0.7]) assert.ok(Math.abs(won(p) - hold(p)) < 1e-9, `${p}`);
  // what the first point is said to be worth, at each end of where it is said
  const between = (x, a, b) => assert.ok(x >= a && x <= b, `${x} is not from ${a} to ${b}`);
  for (const [says, at, ahead, behind] of [
    [/mostly yours\. Lose it and you’re back to about even/, [0.55, 0.604], [0.75, 0.9], [0.4, 0.6]],
    [/mostly yours\. Lose it and you still win more than half/, [0.605, 0.644], [0.75, 0.93], [0.55, 0.7]],
    [/hardly ever lose/, [0.645, 0.8], [0.89, 1], [0, 1]],
    [/you win most of those games\. Lose it and you lose more than half/, [0.5, 0.549], [0.6, 0.8], [0.3, 0.48]],
    [/a long way back\. Win it and the game is close to even/, [0.42, 0.499], [0.45, 0.67], [0.1, 0.35]],
  ]) for (const p of at) { assert.match(firstPoint(p), says); between(won(p, [0]), ...ahead); between(won(p, [1]), ...behind); }
  // "Win 55 points in a hundred and you'd win about 60 of every hundred games from deuce."
  assert.equal(Math.round((0.55 ** 2 / (0.55 ** 2 + 0.45 ** 2)) * 100), 60);
  // "Win 53 in every hundred and you'd expect to win about four matches in five."
  const p = 0.53;
  const game = hold(p);
  const memo = (use) => { const m = new Map(); return function at(a, b) { const k = `${a} ${b}`; if (!m.has(k)) m.set(k, use(a, b, at)); return m.get(k); }; };
  const tie = memo((a, b, at) => (a === 6 && b === 6 ? (p * p) / (p * p + (1 - p) ** 2) : a === 7 ? 1 : b === 7 ? 0 : p * at(a + 1, b) + (1 - p) * at(a, b + 1)))(0, 0);
  const set = memo((a, b, at) => (a === 7 || (a === 6 && b <= 4) ? 1 : b === 7 || (b === 6 && a <= 4) ? 0 : a === 6 && b === 6 ? tie : game * at(a + 1, b) + (1 - game) * at(a, b + 1)))(0, 0);
  assert.ok(Math.abs(set * set * (3 - 2 * set) - 0.8) < 0.02);
  // "About three in four break points are served to the ad court."
  for (const q of [0.5, 0.6, 0.65]) {
    const at = { D: 0, A: 0 };
    let now = new Map([['', { s: newScore({ server: 0, format: {} }), w: 1 }]]);
    for (let k = 0; k < 60; k++) {
      const then = new Map();
      for (const { s, w } of now.values()) {
        if (point(s, 1).events.some((e) => e.type === 'game')) at[courtOf(s)] += w;
        for (const side of [0, 1]) {
          const { state, events } = point(s, side);
          if (events.some((e) => e.type === 'game')) continue;
          const key = `${JSON.stringify(board(state).points || state.points)} ${courtOf(state)}`;
          const share = w * (side === 0 ? q : 1 - q);
          if (then.has(key)) then.get(key).w += share; else then.set(key, { s: state, w: share });
        }
      }
      now = then;
    }
    assert.ok(Math.abs(at.A / (at.A + at.D) - 0.75) < 0.03, `${q}: ${at.A / (at.A + at.D)}`);
  }
});

test('with Sudden-Death Deuce, nothing is said that is only so with advantages', () => {
  const t = trendsOf(SETS.trend);
  assert.equal(t.sudden, false);
  const s = trendsOf(SETS.trend.map((m, i) => (i === 2 ? { ...m, setup: { ...m.setup, format: { ...m.setup.format, deciding: true } } } : m)));
  assert.equal(s.sudden, true);
  const said = (x) => INSIGHTS.map((k) => insightOf(x, k)).filter(Boolean).flatMap(words).join(' ');
  for (const w of [/two good points in a row/, /three in four break points/, /games from deuce/]) { assert.match(said(t), w); assert.doesNotMatch(said(s), w); }
  assert.match(said(s), /Sudden-Death Deuce/);
  for (const k of INSIGHTS) { const x = insightOf(s, k); if (x) reads(x, `sudden: ${k}`); }
});

test('a share is said as people say one', () => {
  for (const [v, w] of [[73, 'about three in four'], [47, 'about half'], [66, 'about two in three'], [42, 'about two in five'], [98, 'nearly all'], [3, 'hardly any'], [12, 'about one in ten']]) assert.equal(part(v), w);
});

test('whose a figure is, where it came from, and that it isn’t about anybody’s health', () => {
  const t = trendsOf(SETS.trend);
  for (const key of INSIGHTS) {
    const { note, means, why, tip } = insightOf(t, key);
    assert.ok(note.endsWith(WRITTEN), key);
    assert.equal(/ask a doctor/.test(note), ['heart', 'sets', 'thirds', 'big', 'work', 'recovery'].includes(key), key);
    assert.equal(/your pair’s/.test(note), ['points', 'ret', 'breaks', 'saved', 'deuce', 'tiebreaks', 'deciders', 'fault', 'ace', 'broken', 'broke', 'long', 'sets', 'clock', 'lengths'].includes(key), key);
    // the heart is spoken of only where it was measured and is said to be
    if (/heart rate/i.test([means, ...why.flat(), ...tip].join(' '))) assert.match(note, /kept on this iPhone/, key);
    assert.doesNotMatch([means, ...why.flat(), ...tip].join(' '), /healthy|unhealthy|disease|condition|risk of|calorie deficit|weight/i, key);
  }
  assert.ok(!/your pair’s/.test(insightOf(trendsOf(SETS.trend, 'singles'), 'ret').note));
});

// what a model writes in place of "What it means" is test/reading.test.mjs's
test('Umpire’s own words are written here: no model is asked for them, and nothing is sent anywhere', () => {
  for (const [file, from] of [
    ['src/core/insights.js', /^\.\/|^\.\.\/core\//],
    ['src/screens/Insight.js', /^(react|react-native|\.\.\/core\/(insights|reading|trends)|\.\.\/reading|\.\.\/seasons|\.\.\/shown|\.\.\/ui\/(card|kit|page|summary|theme)|\.\/Trends)$/],
  ]) {
    const code = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    for (const [, what] of code.matchAll(/from '([^']+)'/g)) assert.match(what, from, `${file}: ${what}`);
    assert.doesNotMatch(code, /fetch\(|XMLHttp|https?:/, file);
  }
  assert.doesNotMatch(readFileSync(new URL('../src/core/insights.js', import.meta.url), 'utf8'), /from '[^']*(?:reading|summary|umpire)'/);
});
