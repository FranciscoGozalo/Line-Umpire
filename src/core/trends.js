/* How somebody's tennis is changing, over the matches kept (Francisco, 29 December 2026: "What other metrics can we get from what we
   have? Have we tried to cross the health data… with the match graphs"; of the mock of it, "That looks great do all"). Trends
   (screens/Trends.js): the last five matches beside the five before them, each figure said to be getting better, holding steady or
   something to work on; and four closer looks, at the serve, at the return and the points that matter, at how a match goes on, and
   at the effort it took.

   Whose they are: whoever keeps the score, the first player of side 0. In singles every figure is their own. In doubles the serving is
   their own where it was said who served (match.js serverOf), the returning their own where they said which court they receive in
   (receivesIn), and everything else their pair's.

   A match counts once somebody has won it and twenty of its points were seen. Nothing is compared until there are six of them (the last
   three beside the three before; five and five from ten), and nothing is shown of fewer points than can say anything: a figure with
   too few behind it is left out, never guessed. What the Watch measured stays here, as it does everywhere (sync.js). */
import { ofKind } from './history.js';
import { courtOf, heartLine, receivesIn, serverOf, stateOf, winnerOf } from './match.js';
import { servedIn, statsFor } from './players.js';
import { board, fromLove, point } from './score.js';

export const FIRST = 2; // matches before there is anything to show
const COMPARED = 6; // before one stretch of them is set beside another
const SPAN = 5; // how many are in each, once there are twice as many
const LINE = 10; // matches on a line, and behind what is counted over "your last ten"
const SEEN = 20; // points seen, for a match to count
const QUARTERS = ['0–15', '15–30', '30–45', '45–60', '60 on']; // minutes from the first point
const LENGTHS = [['Up to five points', 5], ['Six to nine points', 9], ['Ten points or more', Infinity]];
const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

const pt = () => ({ won: 0, of: 0 });
const add = (to, won) => { to.of++; if (won) to.won++; };
const plus = (to, x) => { if (x) { to.won += x.won; to.of += x.of; } };
const share = ({ won, of }) => (of ? (won / of) * 100 : null);
const mean = (list) => (list.length ? list.reduce((n, v) => n + v, 0) / list.length : null);
const middle = (list) => { const x = [...list].sort((a, b) => a - b); return x.length ? (x[Math.floor((x.length - 1) / 2)] + x[Math.floor(x.length / 2)]) / 2 : null; };

/* ---------- one match ---------- */

const known = new WeakMap();
/* What one match says, for whoever kept its score; null for one that doesn't count. */
export function factsOf(match) {
  if (!known.has(match)) known.set(match, facts(match));
  return known.get(match);
}

function facts(match) {
  const stats = statsFor(match);
  const winner = stats ? winnerOf(match) : null;
  if (!stats || winner == null || stats.played < SEEN) return null;
  const doubles = match.setup.kind === 'doubles';
  const timed = match.when.length === match.won.length ? match.when : null;
  const seen = (i) => !match.filled || match.filled[i] !== '1';
  const tapped = !!match.faults;
  const out = {
    id: match.id, doubles, won: winner === 0, minutes: stats.minutes, sudden: !!match.setup.format.deciding,
    points: { won: stats.points[0], of: stats.played },
    serve: servedIn(match, { side: 0, i: 0 }),
    ret: { won: stats.serve.of[1] - stats.serve.won[1], of: stats.serve.of[1] },
    breaks: { won: stats.breaks.won[0], of: stats.breaks.of[0] },
    saved: { won: stats.breaks.of[1] - stats.breaks.won[1], of: stats.breaks.of[1] },
    deuce: { won: stats.deuce[0], of: stats.deuce[0] + stats.deuce[1] },
    games: { won: stats.games[0], of: stats.games[0] + stats.games[1] },
    held: { won: stats.held.won[0], of: stats.held.of[0] },
    broke: { won: stats.held.of[1] - stats.held.won[1], of: stats.held.of[1] },
    tiebreaks: pt(), decider: null, gap: stats.gap || 0,
    court: { serve: { D: pt(), A: pt() }, ret: { D: pt(), A: pt() } }, mate: pt(),
    next: { fault: pt(), ace: pt(), broken: { won: stats.replied.won[0], of: stats.replied.of[0] }, broke: { won: stats.backed.won[0], of: stats.backed.of[0] }, long: pt() },
    sets: [], clock: QUARTERS.map(pt), lengths: LENGTHS.map(pt),
    body: match.body && match.body.heart ? { heart: match.body.heart, kcal: match.body.kcal, metres: match.body.metres, minutes: stats.minutes } : null,
    calm: stats.calm || null, thirds: null, recovery: null,
  };
  const over = stateOf(match);
  if (over.over && match.setup.format.sets === 3 && over.sets.length === 3) out.decider = winner === 0;
  let s = fromLove(match);
  let after = null; // a double fault or an ace, by their side, in the game being played
  let own = false; // whether the game being played is theirs to serve
  let whole = true; // whether every point of it was seen
  const felt = [];
  const setAt = [];
  const gameAt = [];
  let game = 0;
  [...match.won].forEach((ch, i) => {
    const side = Number(ch);
    const b = board(s);
    const set = s.sets.length;
    setAt.push(set);
    gameAt.push(game);
    if (!out.sets[set]) out.sets[set] = { points: pt(), first: pt(), faults: 0, served: 0, gaps: [], beats: [] };
    const here = out.sets[set];
    const serving = b.server === 0;
    const mine = serving && (!doubles || serverOf(match, s) === 0);
    own = mine && !s.tiebreak;
    const court = courtOf(s);
    if (!seen(i)) whole = false;
    if (seen(i)) {
      add(here.points, side === 0);
      if (timed) add(out.clock[Math.min(QUARTERS.length - 1, Math.floor(timed[i] / 900))], side === 0);
      if (court && mine) add(out.court.serve[court], side === 0);
      if (court && !serving) {
        const theirs = doubles ? receivesIn(match, set) : court;
        if (theirs === court) add(out.court.ret[court], side === 0);
        else if (theirs) add(out.mate, side === 0);
      }
      if (after && serving) add(out.next[after], side === 0);
      after = !serving ? null : tapped && match.faults[i] === '2' ? 'fault' : match.shots && match.shots[i] === '2' && side === 0 ? 'ace' : null;
      if (mine && tapped) { add(here.first, match.faults[i] === '0'); if (match.faults[i] === '2') here.faults++; }
      const beat = match.pulse && match.pulse[i];
      if (beat) { here.beats.push(beat); felt.push({ beat, won: side === 0, served: mine && tapped, first: mine && tapped && match.faults[i] === '0' }); }
    } else after = null;
    const { state, events } = point(s, side);
    if (events.some((e) => e.type === 'game')) { if (own && whole) here.served++; whole = true; after = null; game++; }
    s = state;
  });
  // game by game: how long each was, what came after a long one that got away, and the tie-breaks
  stats.list.forEach((g, k) => {
    if (g.tiebreak) { add(out.tiebreaks, g.side === 0); return; }
    if (g.unseen) return;
    const n = g.points[0] + g.points[1];
    add(out.lengths[LENGTHS.findIndex(([, most]) => n <= most)], g.side === 0);
    const then = stats.list[k + 1];
    if (n >= 10 && g.side === 1 && then && then.set === g.set && !then.tiebreak && !then.unseen) add(out.next.long, then.side === 0);
    if (timed) for (let i = g.from + 1; i < g.to; i++) if (seen(i) && seen(i - 1)) out.sets[g.set].gaps.push(timed[i] - timed[i - 1]);
  });
  // with the heart lower and higher: the calmest third of its points beside the hardest
  if (felt.length >= 30) {
    const beats = felt.map((x) => x.beat).sort((a, b) => a - b);
    const low = beats[Math.floor(beats.length / 3)];
    const high = beats[Math.ceil((beats.length * 2) / 3) - 1];
    if (high > low) {
      out.thirds = { low: { points: pt(), first: pt() }, high: { points: pt(), first: pt() } };
      for (const x of felt) {
        const where = x.beat <= low ? out.thirds.low : x.beat >= high ? out.thirds.high : null;
        if (!where) continue;
        add(where.points, x.won);
        if (x.served) add(where.first, x.first);
      }
    }
  }
  // how far the heart falls before the next point, and at a change of ends: from every reading of it, where they were kept
  const line = timed ? heartLine(match) : [];
  if (line.length >= 60) {
    const at = new Map(line.map((x) => [x.at, x.beat]));
    const near = (t) => { const k = Math.round(t / 5) * 5; return at.get(k) || at.get(k - 5) || at.get(k + 5) || 0; };
    const least = (from, to) => { let low = 0; for (let t = Math.ceil((from + 1) / 5) * 5; t <= to; t += 5) { const b = at.get(t); if (b && (!low || b < low)) low = b; } return low; };
    const rec = { points: [[], []], ends: [[], []] };
    for (let i = 1; i < timed.length; i++) {
      if (!seen(i) || !seen(i - 1)) continue;
      const wait = timed[i] - timed[i - 1];
      const from = near(timed[i - 1]);
      if (!from) continue;
      const later = setAt[i] > 0 ? 1 : 0;
      if (gameAt[i] === gameAt[i - 1] && wait >= 12 && wait <= 45) { const low = least(timed[i - 1], timed[i]); if (low) rec.points[later].push(Math.max(0, from - low)); }
      if (wait >= 60 && wait <= 240) { const low = least(timed[i - 1], Math.min(timed[i], timed[i - 1] + 90)); if (low) rec.ends[later].push(Math.max(0, from - low)); }
    }
    out.recovery = rec;
  }
  return out;
}

/* ---------- several of them ---------- */

function together(list) {
  const out = {
    matches: list.length, points: pt(), serve: pt(), first: pt(), second: pt(), faults: 0, served: 0, held: pt(), ret: pt(), breaks: pt(), saved: pt(), deuce: pt(),
    games: pt(), broke: pt(), gaps: [], hearts: [], kcal: 0, metres: 0, minutes: 0,
  };
  for (const f of list) {
    plus(out.points, f.points);
    plus(out.ret, f.ret);
    plus(out.breaks, f.breaks);
    plus(out.saved, f.saved);
    plus(out.deuce, f.deuce);
    plus(out.games, f.games);
    plus(out.broke, f.broke);
    if (f.gap) out.gaps.push(f.gap);
    if (f.body) { out.hearts.push(f.body.heart); out.kcal += f.body.kcal; out.metres += f.body.metres; out.minutes += f.body.minutes; }
    if (!f.serve) continue;
    plus(out.serve, f.serve.serve);
    plus(out.held, f.serve.held);
    // a match whose faults nobody tapped says nothing of first and second serves
    if (!f.serve.faults) continue;
    plus(out.first, f.serve.first);
    plus(out.second, f.serve.second);
    out.faults += f.serve.doubles;
    out.served += f.serve.held.of;
  }
  return out;
}

/* Each figure: what it is called, the page that looks closer at it, which way is better (none where neither is), how it is written,
   how much of a change is a change, and what it is of several matches: null where there is too little to say. least: [in a stretch of
   matches, in one match alone]. */
const pc = (v) => `${Math.round(v)}%`;
const tenth = (v) => v.toFixed(1);
const whole = (v) => String(Math.round(v));
const FIGURES = [
  { key: 'firstIn', title: 'First serves in', page: 'serve', better: 'up', write: pc, step: 3, least: [30, 12], of: (a) => a.first.of + a.second.of, value: (a) => share({ won: a.first.of, of: a.first.of + a.second.of }) },
  { key: 'onFirst', title: 'Won on first serve', page: 'serve', better: 'up', write: pc, step: 3, least: [20, 8], of: (a) => a.first.of, value: (a) => share(a.first) },
  { key: 'onSecond', title: 'Won on second serve', page: 'serve', better: 'up', write: pc, step: 3, least: [15, 6], of: (a) => a.second.of, value: (a) => share(a.second) },
  { key: 'faults', title: 'Double faults a game', page: 'serve', better: 'down', write: tenth, step: 0.15, least: [6, 3], of: (a) => a.served, value: (a) => (a.served ? a.faults / a.served : null) },
  { key: 'held', title: 'Service games held', page: 'serve', better: 'up', write: pc, step: 3, least: [8, 3], of: (a) => a.held.of, value: (a) => share(a.held) },
  { key: 'ret', title: 'Return points won', page: 'return', better: 'up', write: pc, step: 3, least: [30, 12], of: (a) => a.ret.of, value: (a) => share(a.ret) },
  { key: 'breaks', title: 'Break points won', page: 'return', better: 'up', write: pc, step: 3, least: [6, 3], of: (a) => a.breaks.of, value: (a) => share(a.breaks) },
  { key: 'saved', title: 'Break points saved', page: 'return', better: 'up', write: pc, step: 3, least: [6, 3], of: (a) => a.saved.of, value: (a) => share(a.saved) },
  { key: 'deuce', title: 'Deuce games won', page: 'return', better: 'up', write: pc, step: 3, least: [5, 3], of: (a) => a.deuce.of, value: (a) => share(a.deuce) },
  { key: 'gap', title: 'Time between points', unit: 'seconds', page: 'match', better: null, write: whole, step: 2, least: [1, 1], of: (a) => a.gaps.length, value: (a) => middle(a.gaps) },
  { key: 'heart', title: 'Average heart rate', page: 'effort', better: null, write: whole, step: 3, least: [1, 1], of: (a) => a.hearts.length, value: (a) => mean(a.hearts) },
  { key: 'points', title: 'Points won', page: null, better: 'up', write: pc, step: 2, least: [60, 20], of: (a) => a.points.of, value: (a) => share(a.points) },
];
const LISTED = ['firstIn', 'onFirst', 'onSecond', 'faults', 'held', 'ret', 'breaks', 'saved', 'gap']; // on Trends itself, in this order

const valueOf = (fig, a, alone = false) => (fig.of(a) >= fig.least[alone ? 1 : 0] ? fig.value(a) : null);
function figureOf(fig, now, was, each) {
  const value = valueOf(fig, now);
  if (value == null) return null;
  const before = was ? valueOf(fig, was) : null;
  // as they are written, so that "61%, was 55%" is never "up 5"
  const diff = before == null ? null : Number((Number.parseFloat(fig.write(value)) - Number.parseFloat(fig.write(before))).toFixed(1));
  const moved = diff != null && Math.abs(diff) >= fig.step;
  const way = diff == null ? null : !moved ? 'steady' : !fig.better ? 'changed' : (diff > 0) === (fig.better === 'up') ? 'better' : 'worse';
  // match by match, the latest last: back is how many matches ago each was
  const points = each.map((a, i) => ({ value: valueOf(fig, a, true), back: each.length - 1 - i })).filter((x) => x.value != null);
  return {
    key: fig.key, title: fig.title, unit: fig.unit || null, page: fig.page, of: fig.of(now), step: fig.step, value, before, words: fig.write(value), was: before == null ? null : fig.write(before),
    diff, change: diff == null ? null : !diff ? 'no change' : `${diff > 0 ? 'up' : 'down'} ${fig.write(Math.abs(diff)).replace('%', '')}`, way,
    points: points.length > 1 ? points : [], line: points.length > 1 ? points.map((x) => x.value) : [], decimals: fig.write === tenth ? 1 : 0, percent: fig.write === pc,
  };
}

const sum = (list, pick) => { const out = pt(); for (const f of list) plus(out, pick(f)); return out; };
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const small = (n) => SMALL[n] || String(n);
// a bar: how much of it was won, and of how much
const bar = (title, x, of, least) => (x.of >= least ? { title, percent: Math.round(share(x)), of: of(x.of) } : null);
// two figures side by side: null where either has too little behind it
const beside = (title, a, b, least, note = null) => (a.of >= least && b.of >= least ? { title, note, values: [pc(share(a)), pc(share(b))] } : null);

/* Everything Trends shows, for all the matches kept or the singles or the doubles alone; null with fewer than two that count.
     played     how many matches count; span: how many are in each stretch compared, 0 while nothing is compared
     words      what is compared, in a line
     form       { won, of: in the stretch looked at, before: won in as many before them, null with none to compare, results: the last ten, the latest last, true for one won, points: the figure of points won }
     figures    by key, those there is enough for: { key, title, unit, page, of: how many points, games or matches are behind it, step: how much
                of a change is a change, value, before, words, was, change, way: better, steady, changed or worse
                (null while nothing is compared), line: match by match, the latest last, points: the same with how many matches back each was }
     groups     { better, steady, changed, worse }: the keys on Trends itself, as they are sorted
     serve, back, match, effort   what each closer look has besides its figures (below); doubles: whether any of them is a doubles match;
                sudden: whether any was played with Sudden-Death Deuce */
export function trendsOf(matches, kind = 'all') {
  const all = ofKind(matches || [], kind).map(factsOf).filter(Boolean);
  if (all.length < FIRST) return null;
  const span = all.length >= 2 * SPAN ? SPAN : all.length >= COMPARED ? Math.floor(all.length / 2) : 0;
  const latest = all.slice(0, span || all.length);
  const now = together(latest);
  const was = span ? together(all.slice(span, 2 * span)) : null;
  const recent = all.slice(0, LINE);
  const each = [...recent].reverse().map((f) => together([f]));
  const figures = {};
  for (const fig of FIGURES) { const one = figureOf(fig, now, was, each); if (one) figures[fig.key] = one; }
  const groups = { better: [], steady: [], changed: [], worse: [] };
  for (const key of LISTED) if (figures[key] && figures[key].way) groups[figures[key].way].push(key);
  const doubles = recent.some((f) => f.doubles);
  const said = (n) => (n === 1 ? 'match' : `${n} matches`);
  const out = {
    played: all.length, span, doubles,
    sudden: recent.some((f) => f.sudden), // whether any was played with Sudden-Death Deuce, where one point at deuce wins the game
    words: span ? `Your last ${span} matches against the ${span} before them.` : `${all.length <= 12 ? small(all.length).replace(/^./, (c) => c.toUpperCase()) : all.length} matches so far.`,
    more: span ? null : `${small(COMPARED - all.length).replace(/^./, (c) => c.toUpperCase())} more ${COMPARED - all.length === 1 ? 'match' : 'matches'} and Trends starts comparing: your last three against the three before.`,
    form: { won: latest.filter((f) => f.won).length, of: latest.length, before: span ? all.slice(span, 2 * span).filter((f) => f.won).length : null, results: [...recent].reverse().map((f) => f.won), points: figures.points || null },
    figures, groups, listed: LISTED.filter((key) => figures[key]),
    // of the points served in the stretch looked at, how many were won: by them, and by them or their pair
    serving: now.serve.of >= 30 ? share(now.serve) : null,
    serves: now.points.of - now.ret.of >= 30 ? share({ won: now.points.won - now.ret.won, of: now.points.of - now.ret.of }) : null,
    over: recent.length, // how many matches the closer looks count over, and the lines are of: the first and last of them
    overWords: `From your last ${said(recent.length)}.`,
    days: [recent[recent.length - 1].id, recent[0].id],
  };

  // the serve: the court served to, and what came next
  const court = (which, c) => sum(recent, (f) => f.court[which][c]);
  const points = (n) => count(n, 'point');
  out.serve = { court: [bar('Deuce court', court('serve', 'D'), points, 20), bar('Ad court', court('serve', 'A'), points, 20)].filter(Boolean) };
  if (out.serve.court.length < 2) out.serve.court = [];

  // the return, and the points that matter
  const mine = [bar('Deuce court', court('ret', 'D'), points, 20), bar('Ad court', court('ret', 'A'), points, 20)].filter(Boolean);
  const mate = sum(recent, (f) => f.mate);
  const own = sum(recent.filter((f) => f.doubles), (f) => { const x = pt(); plus(x, f.court.ret.D); plus(x, f.court.ret.A); return x; });
  const lately = (pick) => { const a = sum(latest, pick); const b = was ? sum(all.slice(span, 2 * span), pick) : pt(); return a.of + b.of ? { now: a, was: was ? b : null } : null; };
  const usual = { serve: sum(recent, (f) => (f.serve ? f.serve.serve : null)), broke: sum(recent, (f) => f.broke), held: sum(recent, (f) => f.held), games: sum(recent, (f) => f.games) };
  const next = (key, title, noun, label, base, least) => {
    const x = sum(recent, (f) => f.next[key]);
    return x.of >= least && base.of ? { key, title, note: `of ${noun(x.of)}`, of: x.of, value: pc(share(x)), label, usual: pc(share(base)), percent: Math.round(share(x)), usually: Math.round(share(base)) } : null;
  };
  out.back = {
    court: kind === 'doubles' ? [] : mine.length === 2 ? mine : [],
    // in doubles: the points served to them, beside those served to whoever they played with
    pair: own.of >= 20 && mate.of >= 20 ? [bar('When you received', own, points, 20), bar('When your partner did', mate, points, 20)] : [],
    tiebreaks: lately((f) => f.tiebreaks),
    deciders: lately((f) => (f.decider == null ? null : { won: f.decider ? 1 : 0, of: 1 })),
    next: [
      next('fault', 'After a double fault', (n) => count(n, 'double fault'), 'next point', usual.serve, 8),
      next('ace', 'After an ace', (n) => count(n, 'ace'), 'next point', usual.serve, 8),
      next('broken', 'After being broken', (n) => count(n, 'time'), 'broke back', usual.broke, 6),
      next('broke', 'After breaking', (n) => count(n, 'time'), 'then held', usual.held, 6),
      next('long', 'After a long game lost', (n) => `${count(n, 'game')} of ten points or more`, 'next game', usual.games, 6),
    ].filter(Boolean),
  };

  // as the match goes on: set by set, by the clock, and by how long a game was
  const sets = [0, 1, 2].map((k) => {
    const list = recent.map((f) => f.sets[k]).filter(Boolean);
    const gaps = list.filter((x) => x.gaps.length >= 8).map((x) => middle(x.gaps));
    const beats = list.map((x) => mean(x.beats)).filter((v) => v != null);
    return { matches: list.length, points: sum(list, (x) => x.points), first: sum(list, (x) => x.first), faults: list.reduce((n, x) => n + x.faults, 0), served: list.reduce((n, x) => n + x.served, 0), gap: gaps.length ? mean(gaps) : null, beat: beats.length ? mean(beats) : null };
  });
  const cols = [0, 1, 2].filter((k) => sets[k].points.of >= 60);
  const names = ['First set', 'Second', 'Final set'];
  const row = (title, pick, write, key) => {
    const values = cols.map((k) => pick(sets[k]));
    return values.every((v) => v != null) ? { key, title, values: values.map(write), numbers: values } : null;
  };
  out.match = {
    columns: cols.length > 1 ? cols.map((k) => names[k]) : [],
    rows: cols.length > 1 ? [
      row('Points won', (x) => share(x.points), pc, 'points'),
      row('First serves in', (x) => (x.first.of >= 20 ? share(x.first) : null), pc, 'first'),
      row('Double faults a game', (x) => (x.served >= 6 && x.first.of >= 20 ? x.faults / x.served : null), tenth, 'faults'),
      row('Time between points', (x) => x.gap, (v) => `${Math.round(v)} s`, 'gap'),
      row('Heart rate', (x) => x.beat, whole, 'beat'),
    ].filter(Boolean) : [],
    clock: QUARTERS.map((label, k) => { const x = sum(recent, (f) => f.clock[k]); return x.of >= 40 ? { label, percent: Math.round(share(x)), of: x.of } : null; }),
    lengths: LENGTHS.map(([title], k) => bar(title, sum(recent, (f) => f.lengths[k]), (n) => count(n, 'game'), 12)).filter(Boolean),
    say: null,
  };
  // a clock with a quarter missing in the middle says nothing: it is shown as far as it goes
  const gone = out.match.clock.findIndex((x) => !x);
  out.match.clock = (gone < 0 ? out.match.clock : out.match.clock.slice(0, gone));
  if (out.match.clock.length < 3) out.match.clock = [];
  if (out.match.lengths.length < 2) out.match.lengths = [];
  out.match.say = sayOf(out.match);

  // the effort: the heart beside the tennis, the work, and how fast it comes back down
  const felt = recent.filter((f) => f.thirds);
  const third = (which, pick) => sum(felt, (f) => pick(f.thirds[which]));
  const calm = recent.map((f) => f.calm).filter(Boolean);
  const work = (a) => (a && a.minutes >= 30 ? { kcal: Math.round((a.kcal / a.minutes) * 60), km: a.metres ? (a.metres / a.minutes) * 0.06 : null } : null);
  const fall = (which) => {
    const first = recent.flatMap((f) => (f.recovery ? f.recovery[which][0] : []));
    const later = recent.flatMap((f) => (f.recovery ? f.recovery[which][1] : []));
    const least = which === 'points' ? 12 : 3;
    return first.length >= least && later.length >= least ? [Math.round(mean(first)), Math.round(mean(later))] : null;
  };
  out.effort = {
    measured: recent.some((f) => f.body),
    thirds: [
      beside('Points won', third('low', (x) => x.points), third('high', (x) => x.points), 40, 'the calmest third of each match against the hardest'),
      beside('First serves in', third('low', (x) => x.first), third('high', (x) => x.first), 20),
    ].filter(Boolean),
    big: calm.length ? { big: Math.round(mean(calm.map((c) => c.big))), rest: Math.round(mean(calm.map((c) => c.rest))) } : null,
    work: { now: work(now), was: work(was) },
    recovery: { ends: fall('ends'), points: fall('points') },
    say: null,
  };
  if (!out.effort.recovery.ends && !out.effort.recovery.points) out.effort.recovery = null;
  const heart = figures.heart;
  const won = figures.points;
  if (heart && heart.diff != null && won && won.diff != null) {
    if (heart.diff <= -3 && won.diff >= -1) out.effort.say = 'The same tennis is costing you less.';
    else if (heart.diff >= 3 && won.diff <= 1) out.effort.say = 'You are working harder for the same tennis.';
  }
  return out;
}

/* How a match goes on, in a sentence, from its sets: null where they say nothing either way. */
function sayOf({ columns, rows }) {
  if (columns.length < 2) return null;
  const last = columns.length - 1;
  const by = (key) => { const r = rows.find((x) => x.key === key); return r ? r.numbers[last] - r.numbers[0] : null; };
  const points = by('points');
  if (points == null) return null;
  const end = columns[last] === 'Final set' ? 'a final set' : 'the second set';
  const first = by('first');
  const gap = by('gap');
  const lead = points <= -4 ? 'You start strongest.' : points >= 4 ? 'You finish stronger than you start.' : 'You hold your level from the first set to the last.';
  const parts = [];
  if (first != null && Math.abs(first) >= 5) parts.push(`your first serve is ${small(Math.round(Math.abs(first)))} points ${first < 0 ? 'down' : 'up'}`);
  if (gap != null && Math.abs(gap) >= 3) parts.push(`the points come ${gap > 0 ? 'slower' : 'quicker'}`);
  return parts.length ? `${lead} By ${end} ${parts.join(' and ')}.` : lead;
}
