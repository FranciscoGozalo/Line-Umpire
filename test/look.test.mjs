// How the app is laid out (src/ui/shape.js), the line of a match and the words on it (src/core/chart.js), and a match being
// set up on iPhone (src/core/setup.js).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { curve, flowIn, marksOf, placed, setEnds, setWords, standing, through } from '../src/core/chart.js';
import { boardOf, formatOf, formatWords, give, playBegins, readMatch, resultOf, setupOf, startMatch, stateOf } from '../src/core/match.js';
import { rivalryOf, rosterOf, tallyOf } from '../src/core/players.js';
import { pastMatches, sampleFor } from '../src/core/sample.js';
import { formatItems, formatPicked, emptySeat, lengthWords, named, nextSetup, nobody, seat, seatOf, seatsOf, serveIn, serveItems, servePicked, serveWords } from '../src/core/setup.js';
import { readStart, startOf, takeIn } from '../src/core/state.js';
import { hours, statsOf } from '../src/core/stats.js';
import { CAP, FIGURES, fitted, LINE, shapeFor, sizeFor, STATUS, widthOf } from '../src/ui/shape.js';
import { SHAPES } from '../tools/preview.mjs';

const inset = ([top, right, bottom, left]) => ({ top, right, bottom, left });
const all = SHAPES.map(([name, w, h, i]) => [name, shapeFor(w, h, inset(i)), w, h, i]);

test('each shape of screen has its own layout, by its size alone', () => {
  assert.deepEqual(Object.fromEntries(all.map(([name, s]) => [name, s.kind])), {
    'iphone-upright': 'phone', 'iphone-sideways': 'low', 'duo-closed-upright': 'closed', 'duo-closed-sideways': 'low', 'duo-open-upright': 'tall', 'duo-open-sideways': 'open',
  });
  // the smallest and the largest iPhones there are
  assert.equal(shapeFor(375, 667, { top: 20 }).kind, 'phone');
  assert.equal(shapeFor(440, 956, { top: 62, bottom: 34 }).kind, 'phone');
  assert.equal(shapeFor(667, 375, {}).kind, 'low');
});

test('on an open Duo nothing lies across the fold', () => {
  const open = all.find(([n]) => n === 'duo-open-sideways')[1];
  const tall = all.find(([n]) => n === 'duo-open-upright')[1];
  assert.equal(open.mid, open.w / 2);
  assert.equal(tall.mid, tall.h / 2);
  assert.ok(open.pad.l + open.room < open.mid && open.apart > 20 && tall.apart > 20);
});

test('the points are as large as they can be and stay inside their half, clear of the system', () => {
  for (const [name, s, w, h, i] of all) {
    const across = s.points * FIGURES;
    assert.ok(across <= s.room + 1, `${name}: two figures fit across`);
    assert.ok(s.points >= 120, `${name}: ${s.points}`);
    if (s.side) {
      assert.ok(s.pad.l + across <= s.mid, `${name}: theirs end before the middle`);
      assert.ok(s.mid + s.apart + across <= w - i[1], `${name}: yours end before the system's side`);
      assert.ok(s.points * CAP <= h - s.pad.t - s.pad.b, name);
    } else {
      assert.ok(s.points * CAP + s.apart <= Math.min(s.mid - s.pad.t, h - s.pad.b - s.mid), `${name}: each half holds its own`);
    }
    for (const [side, at] of [['t', 0], ['r', 1], ['b', 2], ['l', 3]]) assert.ok(s.pad[side] >= i[at], `${name}: words keep clear of the system's ${side}`);
  }
});

test('words are set as large as their room lets them, between two sizes', () => {
  assert.equal(sizeFor('Ana', 400, 56), 56);
  assert.equal(sizeFor('Maximiliana & Christopher', 100, 30, 15), 15);
  assert.ok(sizeFor('Maximiliana', 300, 80) < 80);
});

test('the line of a match takes all its room, and its words lie clear of it, of each other and of the edges', () => {
  for (const match of pastMatches()) {
    const stats = statsOf(match);
    for (const [w, h] of [[286, 150], [345, 210], [520, 180], [396, 260], [180, 110]]) {
      const { x, y } = flowIn(stats.flow, w, h);
      for (const i of stats.flow.keys()) assert.ok(x(i) >= 0 && x(i) <= w && y(i) >= 0 && y(i) <= h);
      const words = placed(marksOf(stats, stateOf(match).winner), stats.flow, w, h, setEnds(stats).slice(0, -1));
      for (const m of words) {
        assert.ok(m.left >= 0 && m.left + m.width <= w && m.top >= -4 && m.top + m.height <= h + 4);
        stats.flow.forEach((v, i) => assert.ok(!(x(i) > m.left && x(i) < m.left + m.width && y(i) > m.top && y(i) < m.top + m.height), 'over the line'));
      }
      if (words.length === 2) {
        const [a, b] = words;
        assert.ok(a.left + a.width < b.left || b.left + b.width < a.left || a.top + a.height < b.top || b.top + b.height < a.top);
      }
      const sets = setWords(match, stats, w);
      for (let i = 1; i < sets.length; i++) if (!sets[i].right) assert.ok(sets[i].left > sets[i - 1].left + sets[i - 1].words.length * 6);
    }
    assert.equal(setEnds(stats).at(-1), stats.played);
assert.equal(standing(match, stats, stats.played), boardOf(match).sets.map((x) => x.join('–')).join('   '));
  }
});

test('how things stood at any point of a match, in figures', () => {
  const match = pastMatches()[0];
  const stats = statsOf(match);
  assert.equal(standing(match, stats, 0), '0–0');
  assert.match(standing(match, stats, 1), /^0–0 {3}(15–0|0–15)$/);
  for (let n = 0; n <= stats.played; n++) assert.ok(!/undefined|NaN|null/.test(standing(match, stats, n)));
});

const setup = setupOf({ kind: 'doubles', players: [['Ana', 'Ben'], ['Cat', 'Dan']], server: 0, format: { sets: 3, final: 'tiebreak' } });

test('who serves first is one of the players, or the coin', () => {
  assert.equal(serveWords(setup, 0), 'Ana Serves');
  assert.equal(serveWords(setup), 'Ana & Ben Serve');
  assert.equal(serveWords(setupOf(null)), 'You Serve');
  assert.equal(serveIn(setup, 0, 200), 'Ana Serves');
  assert.equal(serveIn(setup, 0, 40), 'Ana');
  assert.deepEqual(serveItems(setup, 1).map((x) => [x.name, x.on]), [['Ana', false], ['Ben', true], ['Cat', false], ['Dan', false], ['Toss a Coin', undefined]]);
  assert.deepEqual(servePicked('11'), { server: 1, first: 1 });
  assert.deepEqual(servePicked('0'), { server: 0, first: null });
  assert.equal(servePicked('toss'), null);
});

test('players are ticked into the seats one after another, and out again', () => {
  let s = setupOf({ kind: 'doubles' });
  let at = emptySeat(s);
  assert.ok(nobody(s));
  for (const name of ['Ana', 'Ben', 'Cat', 'Dan']) ({ setup: s, at } = seat(s, name, at));
  assert.deepEqual(s.players, [['Ana', 'Ben'], ['Cat', 'Dan']]);
  assert.equal(emptySeat(s), null);
  // full: the next takes the seat still being filled
  assert.deepEqual(seat(s, 'Eve', at).setup.players, [['Ana', 'Ben'], ['Cat', 'Eve']]);
  // one already in goes out, and theirs is the seat to fill
  const out = seat(s, 'ben', at);
  assert.deepEqual(out.setup.players, [['Ana', ''], ['Cat', 'Dan']]);
  assert.deepEqual(out.at, { side: 0, i: 1 });
  assert.deepEqual(seat(out.setup, 'Eve', out.at).setup.players[0], ['Ana', 'Eve']);
  // in singles a partner nobody sees is never left to come back twice
  const singles = { ...s, kind: 'singles' };
  assert.equal(seatsOf(singles).length, 2);
  assert.equal(seatOf(singles, 'Ben'), null);
  assert.deepEqual(seat(singles, 'Ben', { side: 1, i: 0 }).setup.players, [['Ana', ''], ['Ben', 'Dan']]);
});

test('the players kept, A to Z, each with how they have done', () => {
  const list = rosterOf(['Zoe', 'morag', 'Ewan'], pastMatches());
  assert.deepEqual(list.map((p) => p.name), ['Ewan', 'morag', 'Zoe']);
  assert.deepEqual([list[1].played, list[1].won], [3, 2]);
  assert.deepEqual([list[2].played, list[2].won], [0, 0]);
});

test('a name is cleaned as it is kept', () => {
  assert.equal(named(setup, 1, 0, 'eve').players[1][0].toLowerCase(), 'eve');
  assert.deepEqual(named(setup, 1, 0, 'Eve').players[0], ['Ana', 'Ben']);
});

test('the format’s menu ticks what is chosen and changes one thing at a time', () => {
  assert.equal(lengthWords(setup), 'Best of Three');
  const one = formatPicked(setup, 'one');
  assert.equal(lengthWords(one), 'One Set');
  assert.ok(!formatItems(one).some((x) => x.id === 'final'));
  assert.equal(formatPicked(one, 'three').format.final, 'tiebreak');
  assert.equal(formatPicked(setup, 'deciding').format.deciding, true);
  assert.equal(formatPicked(setup, 'singles').kind, 'singles');
  assert.equal(formatItems(setup).filter((x) => x.on).length, 3);
});

test('how long a match is: one of four, and with sets to play they can be short ones', () => {
  const on = (x) => formatItems(x).filter((i) => i.on).map((i) => i.id);
  const pick = (...ids) => ids.reduce((x, id) => setupOf(formatPicked(x, id)), setup);
  const words = (...ids) => [lengthWords(pick(...ids)), formatWords(pick(...ids).format)];
  assert.deepEqual(words('short'), ['Short Sets', 'Best of three short sets · match tie-break']);
  assert.deepEqual(words('one', 'short'), ['One Short Set', 'One short set']);
  assert.deepEqual(words('pro', 'deciding'), ['Pro Set', 'Pro set · sudden-death deuce']);
  assert.deepEqual(words('deciding', 'tiebreak'), ['Tie-Break to 10', 'Match tie-break']);
  assert.deepEqual(on(pick('tiebreak')), ['doubles', 'tiebreak']);
  assert.ok(!formatItems(pick('tiebreak')).some((x) => ['short', 'final', 'deciding', 'timed'].includes(x.id)), 'nothing it has no use for');
  assert.ok(!formatItems(pick('pro')).some((x) => ['short', 'final'].includes(x.id)));
  assert.deepEqual([pick('short', 'one').format.games, pick('short', 'pro').format.games, pick('pro', 'three').format.games], [4, 8, 6]);
  // a match kept before there were any but sets to six, and what can’t be read
  for (const f of [{ sets: 1 }, { sets: 3, games: 8 }, { sets: 3, games: 0 }, { sets: 1, games: 5 }]) assert.equal(formatOf(f).games, 6);
});

test('the warm-up comes before a match, and is no part of how long it was', () => {
  const warm = setupOf(formatPicked(setup, 'warm'));
  assert.equal(warm.format.warm, true);
  assert.equal(formatWords(warm.format), formatWords(setup.format), 'nor of what kind it was');
  const t = Date.UTC(2026, 11, 26, 10, 0);
  let m = playBegins(startMatch(setupOf({ ...warm, kind: 'singles', format: { sets: 1, games: 0, warm: true } }), t), t + 300000);
  for (let i = 1; i <= 10; i++) m = give(m, 0, {}, t + 300000 + i * 30000).match;
  assert.deepEqual([m.when[0], m.when.at(-1), resultOf(m).minutes, statsOf(m).minutes], [30, 300, 5, 5]);
  assert.equal(readMatch(JSON.parse(JSON.stringify(m))).from, t + 300000);
  assert.equal(playBegins(m, t), m, 'and once there is a point there is no going back to it');
  // iPhone hears of it from the Watch, for as long as it lasts
  const begun = startMatch(warm, t);
  const mine = takeIn({ match: null, matches: [], people: [] }, { by: 'watch', match: begun, sentAt: t, warm: { until: t + 300000 } });
  assert.deepEqual(mine.warm, { until: t + 300000 });
  assert.equal(takeIn(mine, { by: 'watch', match: playBegins(begun, t + 100000), sentAt: t + 100000 }).warm, null);
  assert.equal(takeIn(mine, { by: 'watch', sentAt: t + 100000 }).warm, null, 'nor without a match');
});

test('the next match starts from the last, with the other side serving', () => {
  const last = pastMatches()[0];
  assert.equal(nextSetup(null, [last]).server, 1 - last.setup.server);
  assert.deepEqual(nextSetup(null, [last]).players, last.setup.players);
  assert.deepEqual(nextSetup(setup, [last]).players, setup.players);
  assert.equal(nextSetup(null, []).kind, 'singles');
});

test('a match set up here says which of a pair serves first, for the Watch not to ask', () => {
  const now = Date.now();
  assert.equal(startOf(setup, null, now, 1).first, 1);
  assert.equal(startOf(setup, null, now).first, null);
  assert.equal(startOf(setup, null, now, 7).first, null);
  assert.equal(readStart(JSON.parse(JSON.stringify(startOf(setup, null, now, 0))), now).first, 0);
});

test('every page photographed can be made from the sample', () => {
  for (const q of ['screen=new&menu=serve', 'screen=board&match=third', 'screen=board&start=away', 'screen=match', 'screen=player', 'screen=voice']) assert.ok(sampleFor(q).state, q);
  assert.equal(sampleFor('match=play'), null);
});

// iOS centres words only in a line as tall as the font's own; in a shorter one large figures ride up, a browser's don't.
test('no words are set in a line shorter than the font’s own', () => {
  const files = ['src/screens', 'src/ui'].flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`));
  let seen = 0;
  for (const f of files) {
    const code = readFileSync(f, 'utf8');
    for (const [, size, line] of code.matchAll(/fontSize: ([\d.]+), lineHeight: ([\d.]+)/g)) { seen++; assert.ok(line / size >= LINE, `${f}: ${line} for ${size}`); }
    for (const [, by] of code.matchAll(/lineHeight: Math\.round\(\w+(?: \* ([\w.]+))?\)/g)) { seen++; assert.ok(by === 'LINE' || Number(by) >= LINE, `${f}: ${by}`); }
  }
  assert.ok(seen > 20, String(seen));
});

// Francisco's Duo, 25 December 2026: the page's round buttons ran into the battery's ring, closed and open on its side.
test('the page’s buttons in a Duo’s column stand on the status’s line, clear of it', () => {
  for (const [name, s] of all) {
    if (!s.column) continue;
    assert.equal(s.column.in, 48, name);
    const status = STATUS[s.kind];
    if (status) assert.ok(s.column.top >= status.end + 10, `${name}: ${s.column.top}`);
    assert.ok(s.column.top + 2 * 54 < s.h - s.inset.bottom, `${name}: room for two`);
  }
  assert.equal(all.filter(([, s]) => s.column).length, 3);
});

// WCAG's contrast of a colour laid on another: 'rgba(…)' or '#…' over [r, g, b].
const parse = (c) => (c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).concat(1) : c.match(/[\d.]+/g).map(Number));
const over = (c, ground) => { const [r, g, b, a = 1] = parse(c); return [r, g, b].map((v, i) => v * a + ground[i] * (1 - a)); };
const light = (c) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test('every small word on the green card reads, its lights at their strongest', () => {
  const code = readFileSync('src/ui/theme.js', 'utf8');
  const card = code.slice(code.indexOf('export const CARD'), code.indexOf('for (const C of'));
  const [, top, foot, right, , leftColour, left] = card.match(/top: '(#\w+)', foot: '(#\w+)', lamps: \[\[LIME, ([\d.]+)\], \[('(#\w+)'), ([\d.]+)\]\]/).map((x) => x.replace(/'/g, ''));
  const lime = [215, 242, 74];
  // where a lamp is brightest, at the card's top; both at once is more than there ever is
  const lit = [parse(foot).slice(0, 3), over(`rgba(${lime.join(', ')}, ${right})`, parse(top).slice(0, 3)), over(`rgba(${parse(leftColour).slice(0, 3).join(', ')}, ${left})`, parse(top).slice(0, 3))];
  for (const ground of lit) {
    assert.ok(contrast(over(card.match(/soft: '([^']+)'/)[1], ground), ground) >= 4.5, `soft ${contrast(over(card.match(/soft: '([^']+)'/)[1], ground), ground).toFixed(2)}`);
    assert.ok(contrast(lime, ground) >= 4.5, 'lime');
    assert.ok(contrast(over(card.match(/faint: '([^']+)'/)[1], ground), ground) >= 3, 'faint, which is only ever large');
  }
});

test('a name takes no more room than it is thought to', () => {
  for (const [name, room] of [['Morag', 92], ['Opponent', 92], ['Bartholomew', 252], ['Maximiliana', 252], ['Sam', 300]]) {
    const size = fitted(name, room, 60);
    assert.ok(size * widthOf(name) <= room + 0.01 && size >= 13, `${name}: ${size}`);
  }
});

test('two sides over the matches between them, whichever side each was on', () => {
  const past = pastMatches();
  const singles = (a, b) => setupOf({ kind: 'singles', players: [[a, ''], [b, '']] });
  assert.deepEqual(rivalryOf(past, singles('Morag', 'Sam')), { played: 1, won: [1, 0] });
  assert.deepEqual(rivalryOf(past, singles('sam', 'MORAG')), { played: 1, won: [0, 1] });
  assert.deepEqual(rivalryOf(past, singles('Morag', 'Priya')), { played: 0, won: [0, 0] });
  assert.equal(rivalryOf(past, singles('Morag', '')), null);
  assert.deepEqual(rivalryOf(past, setupOf({ kind: 'doubles', players: [['Callum', 'Priya'], ['Morag', 'Ewan']] })), { played: 1, won: [1, 0] });
  assert.equal(rivalryOf(past, setupOf({ kind: 'doubles', players: [['Callum', ''], ['Morag', 'Ewan']] })), null);
  assert.deepEqual(rivalryOf(past, singles('Morag', 'Sam'), past[0].id), { played: 0, won: [0, 0] });
  const all = tallyOf(past);
  assert.deepEqual([all.played, all.won], [4, 3]);
  assert.equal(all.minutes, past.reduce((n, m) => n + statsOf(m).minutes, 0));
  assert.deepEqual([45, 60, 95, 280].map(hours), ['45 min', '1 h', '1½ h', '4½ h']);
});

test('every line is the same curve, and one with a dot at each of its points goes through them and no higher', () => {
  const stats = statsOf(pastMatches()[0]);
  const { x, y, path } = flowIn(stats.flow, 345, 210);
  assert.match(path, /^M[\d.]+ [\d.]+(Q[\d. ]+)+L[\d.]+ [\d.]+$/);
  // y is where the curve is, point by point
  const quads = [...path.matchAll(/Q([\d. ]+)/g)].map((m) => m[1].trim().split(' ').map(Number));
  const start = path.slice(1).split('Q')[0].split(' ').map(Number);
  quads.forEach((q, n) => { const from = n ? quads[n - 1].slice(2) : start; if (!n) return; assert.ok(Math.abs((from[1] + 2 * q[1] + q[3]) / 4 - y(n + 1)) < 0.2 && Math.abs((from[0] + 2 * q[0] + q[2]) / 4 - x(n + 1)) < 0.2); });
  assert.deepEqual([curve([0, 1, 2]), curve([0, 3, 0])], [[0, 1, 2], [0, 1, 0]]);
  const points = [[0, 40], [10, 20], [20, 60], [30, 60], [40, 10]];
  const d = through(points);
  let from = null;
  for (const [, kind, n] of d.matchAll(/([MC])([^MC]+)/g)) {
    const v = n.trim().split(' ').map(Number);
    if (kind === 'C') { const lo = Math.min(from, v[5]); const hi = Math.max(from, v[5]); assert.ok(v[1] >= lo - 0.1 && v[1] <= hi + 0.1 && v[3] >= lo - 0.1 && v[3] <= hi + 0.1); }
    from = v[v.length - 1];
  }
  assert.equal((d.match(/C/g) || []).length, 4);
});

/* A page that names something as what it imports is named hides it, and what was imported is then no longer there to be called: New Match failed
   so as soon as two players were chosen (27 December 2026). */
test('no file hides what it imports behind a name of its own', () => {
  const files = [];
  const walk = (at) => { for (const f of readdirSync(at, { withFileTypes: true })) { if (f.isDirectory()) walk(`${at}/${f.name}`); else if (f.name.endsWith('.js')) files.push(`${at}/${f.name}`); } };
  walk(new URL('../src', import.meta.url).pathname);
  assert.ok(files.length > 90);
  const hidden = [];
  for (const f of files) {
    const s = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const ours = [...s.matchAll(/^import [^;]*?\{([^}]*)\} from/gm)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(/\s+as\s+/).pop())).filter(Boolean);
    for (const name of ours) if (new RegExp(`^\\s+(?:const|let) (?:\\[?${name}\\b|\\{[^}=\\n]*\\b${name}\\b(?!:)[^}=\\n]*\\} =)`, 'm').test(s)) hidden.push(`${f.split('/src/')[1]}: ${name}`);
  }
  assert.deepEqual(hidden, []);
});
