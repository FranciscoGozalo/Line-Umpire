/* What a match was made of, worked out from who won each point and when (match.js): the numbers on iPhone's match page
   and in its reel. Sides are 0 and 1 throughout; a figure for both is [side 0's, side 1's]. */
import { board, isDecider, newScore, point } from './score.js';
import { plain } from './wording.js';
import { isPair, playNames, serverOf, sideLabels, sideNames, startOfPlay, stateOf, wholeOf, winnerOf } from './match.js';

const other = (side) => 1 - side;
const HARD = 6; // points in a row worth a mention
const LONG = 10; // points in a game that make it a long one

/* Returns null for a match without a point, else:
     minutes, played (points that were seen), points; unseen: how many games were put in with nobody seeing them (match.js filled), which
                count in the score and in no other figure here
     serve      { won, of } for each side's own service points
     held       { won, of } for each side's service games
     breaks     { won, of } for each side's break points
     first      { won, of } for each side's points on its first serve, and second on its second, double faults among them
     doubles    each side's double faults
     missed     each side's serves that missed, both of a double fault's among them
     big        first and second serves, and double faults, on the points that matter most, break points and deuces: each
                [side 0's, side 1's]
     bySet      { match: whether it is a match tie-break, first, second: [each side's] } for each set begun
     shots      { aces, winners }, each [side 0's, side 1's], an ace not among the winners; null where none was recorded
     pulse      the wearer's heart rate: { line: [{ at: the point's number, beat }], top: { beat, set, games, tiebreak: whether it was in one }, end: at the last
                point, or 0 }; null where it was measured on fewer than a dozen points
     tapped     whether any fault was tapped for each side: without one, nothing is said of how it served
     games      games won
     deciders   sudden-death deuces won
     players    in doubles, how each of a pair served, for each pair whose server was known all match: { side, i, name,
                serve, first, second: { won, of }, missed, doubles, aces, held: service games { won, of } }; the pairs' figures split
     flow       after each point, how many points side 0 is ahead by (starting at 0)
     marks      where each set ended: { at: the point's number, games }
     run        the most points in a row: { side, points, from: how many had been played before them }
     game       the longest game: { points, deuces, set, score: games before it, winner, seconds }
     saved      match points saved by whoever won: a number
     brink      the number of points played when the first of them came, or null
     back       the biggest lead in games overturned to win a set: { side, set, from: [own, theirs], to: [own, theirs] }
     ahead      the last point after which the winner was never behind or level (its number), or null
     sets       { games, seconds } each
     list       every game: { side: whoever won it, server, set, before: games before it, points: [won by each], deuces,
                seconds, tiebreak: false, 'set' or 'match', from and to: its first point's number and its last's }
     runs       { points, games }: the most in a row for each side, games within one set
     lead       { most: the furthest ahead each side was, in points; changes: how often the lead changed hands; at: after which point each time }
     deuce      the games that went to deuce, won by each side
     love       games won to love; opened { won, of }: games won having won their first point; level: points won at thirty all, at deuce
                and where the next point decides it; fromLove: games won from love–forty
     setPoints, matchPoints   { won, of }: those had, and whether it was won on one of them
     backed     { won, of }: having broken, the next service game held; replied { won, of }: having been broken, serve broken straight back
     front      how many points each side was ahead after, in points
     gap        the seconds from one point to the next within a game, as it usually was; 0 where there are too few
     taken      how many seconds a side's service games usually took, 0 for one that served none
     calm       the wearer's heart rate on the points that mattered most and on the rest, { big, rest }, or null
     body       what the Watch measured, or null */
export function statsOf(match) {
  if (!match || !match.won) return null;
  const timed = match.when && match.when.length === match.won.length ? match.when : null;
  const pair = () => ({ won: [0, 0], of: [0, 0] });
  const out = { played: 0, unseen: 0, points: [0, 0], games: [0, 0], serve: pair(), held: pair(), breaks: pair(), flow: [0], marks: [], run: { side: 0, points: 0 }, game: null, saved: 0, brink: null, back: null, ahead: null, sets: [], first: pair(), second: pair(), doubles: [0, 0], missed: [0, 0], big: { first: [0, 0], second: [0, 0], doubles: [0, 0] }, bySet: [], shots: { aces: [0, 0], winners: [0, 0] }, pulse: null, tapped: [false, false], deciders: [0, 0], players: [], list: [], runs: { points: [0, 0], games: [0, 0] }, lead: { most: [0, 0], changes: 0, at: [] }, deuce: [0, 0], body: match.body || null, love: [0, 0], opened: pair(), level: [0, 0], fromLove: [0, 0], setPoints: pair(), matchPoints: pair(), backed: pair(), replied: pair(), front: [0, 0], gap: 0, taken: [0, 0], calm: null };
  let s = newScore({ server: match.setup.server, format: match.setup.format });
  let run = 0;
  let deuces = 0;
  let from = 0; // where the game being played began
  let worst = [0, 0]; // each side's biggest deficit in games in this set
  let worstAt = [null, null];
  const matchPoints = [0, 0];
  const brink = [null, null];
  const one = () => ({ won: 0, of: 0 });
  const each = [0, 1].map((side) => (isPair(match.setup, side) ? playNames(match.setup)[side].map((name, i) => ({ side, i, name, serve: one(), first: one(), second: one(), missed: 0, doubles: 0, aces: 0, held: one() })) : null));
  const at = (n) => (timed ? (n > 0 ? timed[n - 1] : 0) : 0);
  let setFrom = 0;
  let streak = 0; // games in a row, by whoever won the last
  let leader = null;
  const places = []; // where the match stood as each point was played
  const seen = (i) => !match.filled || match.filled[i] !== '1';
  // a point played before one put in, in the same set: at what score, the app has only its own order of the games to say (Edit Match puts them in last)
  const adrift = [];
  if (match.filled) {
    let k = newScore({ server: match.setup.server, format: match.setup.format });
    const sets = [...match.won].map((ch) => { const n = k.sets.length; k = point(k, Number(ch)).state; return n; });
    for (let i = sets.length - 1, last = -1; i >= 0; i--) { if (!seen(i)) last = sets[i]; adrift[i] = sets[i] === last; }
  }
  out.adrift = adrift;
  const gaps = [];
  const served = [[], []];
  const beats = { big: [], rest: [] };
  let whole = true; // every point of the game being played was seen
  let broken = null; // the side whose serve has just been broken
  [...match.won].forEach((ch, i) => {
    const side = Number(ch);
    const b = board(s);
    const saw = seen(i);
    if (!saw) whole = false;
    places.push({ set: s.sets.length, games: s.games.slice(), tiebreak: !!s.tiebreak });
    if (saw) for (const x of [0, 1]) {
      const next = point(s, x).events;
      if (next.some((e) => e.type === 'game') && !s.tiebreak && b.server !== x) { out.breaks.of[x]++; if (x === side) out.breaks.won[x]++; }
      if (adrift[i]) continue;
      if (next.some((e) => e.type === 'set')) { out.setPoints.of[x]++; if (x === side) out.setPoints.won[x]++; }
      if (next.some((e) => e.type === 'match')) { matchPoints[x]++; if (brink[x] == null) brink[x] = i; out.matchPoints.of[x]++; if (x === side) out.matchPoints.won[x]++; }
    }
    if (saw && !s.tiebreak && s.points[0] === s.points[1] && s.points[0] >= 2) out.level[side]++;
    if (saw && timed && i > from && seen(i - 1)) gaps.push(at(i + 1) - at(i));
    const held = side === b.server;
    const big = !s.tiebreak && ((s.points[0] >= 3 && s.points[0] === s.points[1]) || point(s, 1 - b.server).events.some((e) => e.type === 'game'));
    if (!out.bySet[s.sets.length]) out.bySet[s.sets.length] = { match: !!(s.tiebreak && s.tiebreak.match), first: [0, 0], second: [0, 0] };
    const by = each[b.server] && serverOf(match, s);
    // nobody said who was serving: the pair's figures are all there is of it
    if (by == null) each[b.server] = null;
    const server = each[b.server] && each[b.server][by];
    const count = (to) => { to.of++; if (held) to.won++; };
    if (saw) {
      out.serve.of[b.server]++;
      if (held) out.serve.won[side]++;
      if (server) count(server.serve);
      const beat = match.pulse && match.pulse[i];
      if (beat) beats[big ? 'big' : 'rest'].push(beat);
    }
    if (saw && match.faults) {
      const missed = Number(match.faults[i]);
      const on = missed ? out.second : out.first;
      on.of[b.server]++;
      if (held) on.won[side]++;
      else if (missed === 2) out.doubles[b.server]++;
      out.missed[b.server] += missed;
      const serve = missed ? 'second' : 'first';
      out.bySet[s.sets.length][serve][b.server]++;
      if (big) { out.big[serve][b.server]++; if (missed === 2) out.big.doubles[b.server]++; }
      if (missed) out.tapped[b.server] = true;
      if (server) { count(server[serve]); server.missed += missed; if (missed === 2) server.doubles++; }
    }
    if (match.shots && match.shots[i] === '2') { out.shots.aces[side]++; if (server) server.aces++; }
    if (match.shots && match.shots[i] === '1') out.shots.winners[side]++;
    if (saw) {
      if (isDecider(s)) out.deciders[side]++;
      out.played++;
      out.points[side]++;
      run = i && run && match.won[i - 1] === ch ? run + 1 : 1;
      if (run > out.run.points) out.run = { side, points: run, from: i - run + 1 };
      out.runs.points[side] = Math.max(out.runs.points[side], run);
    } else run = 0;
    out.flow.push(out.flow[i] + (saw ? (side ? -1 : 1) : 0));
    const by1 = out.flow[i + 1];
    if (saw && by1) out.front[by1 > 0 ? 0 : 1]++;
    if (by1) {
      const ahead = by1 > 0 ? 0 : 1;
      out.lead.most[ahead] = Math.max(out.lead.most[ahead], Math.abs(by1));
      if (leader != null && leader !== ahead) { out.lead.changes++; out.lead.at.push(i + 1); }
      leader = ahead;
    }

    const before = s;
    const { state, events } = point(s, side);
    if (!state.tiebreak && !before.tiebreak && state.points[0] >= 3 && state.points[0] === state.points[1]) deuces++;
    if (events.some((e) => e.type === 'game')) {
      const points = i + 1 - from;
      const prior = out.list[out.list.length - 1];
      const kind = before.tiebreak ? (before.tiebreak.match ? 'match' : 'set') : false;
      const taken = [0, 0];
      for (let k = from; k <= i; k++) if (seen(k)) taken[Number(match.won[k])]++;
      // how far behind anybody was before a game nobody saw, nobody can say: only the score as it is from there on
      if (!whole) { out.unseen++; worst = [0, 0]; worstAt = [null, null]; }
      out.list.push({ side, server: before.tiebreak ? null : b.server, set: before.sets.length, before: before.games.slice(), points: taken, deuces, seconds: at(i + 1) - at(from), tiebreak: kind, from, to: i + 1, ...(whole ? null : { unseen: true }) });
      // in what order games nobody saw were won, and on whose serve, is only how the app puts them in: they are in no row, and nobody's held
      if (kind !== 'match' && whole) {
        streak = prior && !prior.unseen && prior.side === side && prior.set === before.sets.length ? streak + 1 : 1;
        out.runs.games[side] = Math.max(out.runs.games[side], streak);
      }
      if (deuces && whole) out.deuce[side]++;
      if (whole) {
        const opener = Number(match.won[from]);
        out.opened.of[opener]++;
        if (opener === side) out.opened.won[side]++;
        if (!kind) {
          if (!taken[other(side)]) out.love[side]++;
          if (points >= 5 && [0, 1, 2].every((k) => Number(match.won[from + k]) !== side)) out.fromLove[side]++;
          if (timed) served[b.server].push(at(i + 1) - at(from));
        }
      }
      if (!kind && whole) {
        // the service game after a break, whichever side has it
        if (broken != null && prior && prior.set === before.sets.length) {
          if (b.server !== broken) { out.backed.of[b.server]++; if (held) out.backed.won[b.server]++; out.replied.of[broken]++; if (!held) out.replied.won[broken]++; }
        }
        broken = held ? null : b.server;
      } else broken = null;
      out.games[side]++;
      if (!before.tiebreak && whole) {
        out.held.of[b.server]++;
        if (held) out.held.won[side]++;
        if (server) count(server.held);
      }
      if (whole && !before.tiebreak && (!out.game || points > out.game.points)) {
        out.game = { points, deuces, set: before.sets.length, score: before.games.slice(), winner: side, seconds: at(i + 1) - at(from) };
      }
      from = i + 1;
      deuces = 0;
      whole = true;
      const set = events.find((e) => e.type === 'set');
      if (!set) {
        for (const x of [0, 1]) {
          const down = state.games[other(x)] - state.games[x];
          if (down > worst[x]) { worst[x] = down; worstAt[x] = [state.games[x], state.games[other(x)]]; }
        }
      } else {
        const w = set.winner;
        const last = state.sets[state.sets.length - 1];
        if (!last.match && worst[w] >= 2 && (!out.back || worst[w] > out.back.from[1] - out.back.from[0])) {
          out.back = { side: w, set: state.sets.length - 1, from: worstAt[w], to: [last.games[w], last.games[other(w)]] };
        }
        out.marks.push({ at: i + 1, games: (last.match ? last.tiebreak : last.games).slice() });
        out.sets.push({ games: (last.match ? last.tiebreak : last.games).slice(), seconds: at(i + 1) - at(setFrom) });
        setFrom = i + 1;
        worst = [0, 0];
        worstAt = [null, null];
      }
    }
    s = state;
  });
  if (!whole) out.unseen++; // the game it was stopped in
  if (s.over) {
    out.saved = matchPoints[other(s.winner)];
    out.brink = brink[other(s.winner)];
    const sign = s.winner ? -1 : 1;
    let k = out.flow.length - 1;
    while (k > 0 && out.flow[k] * sign > 0) k--;
    out.ahead = out.flow[out.flow.length - 1] * sign > 0 ? k + 1 : null;
  }
  out.players = each.flatMap((pair) => pair || []);
  if (![...out.shots.aces, ...out.shots.winners].some(Boolean)) out.shots = null;
  out.pulse = pulseOf(match, places);
  if (gaps.length >= ENOUGH) out.gap = middle(gaps);
  out.taken = served.map((x) => (x.length ? middle(x) : 0));
  const mean = (x) => Math.round(x.reduce((n, v) => n + v, 0) / x.length);
  if (out.pulse && beats.big.length >= 4 && beats.rest.length >= 4) out.calm = { big: mean(beats.big), rest: mean(beats.rest) };
  out.minutes = Math.max(1, Math.round((match.at - startOfPlay(match)) / 60000)); // as Your Matches has it (match.js resultOf)
  return out;
}

/* "At its highest at 5–4 in the second set. 164 at match point." The highest isn't given: read once a point, it can fall short of
   the Watch's own. over: the match was won, so its last point was a match point. */
export function heartWords(match, stats, over) {
  const { top, end } = stats.pulse;
  const where = top.tiebreak && (match.setup.format.games === 0 || (match.setup.format.final === 'tiebreak' && top.set === 2)) ? 'in the match tie-break' : top.tiebreak ? `in the ${setWords(match, top.set)}’s tie-break` : `at ${top.games.join('–')} in the ${setWords(match, top.set)}`;
  return `At its highest ${where}.${over && end ? ` ${end} at match point.` : ''}`;
}
const ENOUGH = 12; // points with a heart rate that make a line of it
const middle = (list) => { const x = [...list].sort((a, b) => a - b); return Math.round((x[Math.floor((x.length - 1) / 2)] + x[Math.floor(x.length / 2)]) / 2); };
function pulseOf(match, places) {
  const line = (match.pulse || []).map((beat, at) => ({ at, beat })).filter((x) => x.beat);
  if (line.length < ENOUGH) return null;
  const top = line.reduce((a, x) => (x.beat > a.beat ? x : a));
  return { line, top: { beat: top.beat, ...places[top.at] }, end: match.pulse[match.pulse.length - 1] };
}

export const percent = (won, of) => (of ? Math.round((won / of) * 100) : null);
export const long = (minutes) => (minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`);
// a longer time, to the nearest half hour once it is hours: "4½ h"
export const hours = (minutes) => { if (minutes < 60) return `${minutes} min`; const n = Math.round(minutes / 30) / 2; return `${Math.floor(n)}${n % 1 ? '½' : ''} h`; };
export const setWords = (match, i) => (match.setup.format.sets === 1 ? wholeOf(match.setup.format) : ['first set', 'second set', 'final set'][i]);

/* The rows two sides are compared in: { title, values: [as shown], share: [0 to 1 of the row's bar] }. */
export function rowsOf(stats) {
  const rows = [];
  const share = ([a, b]) => (a + b ? [a / (a + b), b / (a + b)] : [0.5, 0.5]);
  rows.push({ title: 'Points Won', values: stats.points.map(String), share: share(stats.points) });
  const serve = [0, 1].map((x) => percent(stats.serve.won[x], stats.serve.of[x]));
  if (serve.every((x) => x != null)) rows.push({ title: 'Points Won on Serve', values: serve.map((x) => `${x}%`), share: share(serve) });
  if (stats.breaks.of[0] + stats.breaks.of[1]) rows.push({ title: 'Break Points Won', values: [0, 1].map((x) => (stats.breaks.of[x] ? `${stats.breaks.won[x]} of ${stats.breaks.of[x]}` : '0')), share: share(stats.breaks.won) });
  if (stats.shots) rows.push(...[['Aces', stats.shots.aces], ['Winners', stats.shots.winners]].filter(([, n]) => n[0] + n[1]).map(([title, n]) => ({ title, values: n.map(String), share: share(n) })));
  return rows;
}

// A row of two figures, a dash for a side whose faults nobody tapped.
const rowIn = (tapped) => (title, figures, unit = '') => {
  const [a, b] = figures.map((x, side) => (tapped[side] ? x : null));
  return { title, values: [a, b].map((x) => (x == null ? '–' : `${x}${unit}`)), share: a == null || b == null || a + b === 0 ? [0.5, 0.5] : [a / (a + b), b / (a + b)] };
};

/* How each side served, from the faults tapped: rows as rowsOf's, [] when none was. A side with none tapped has a dash for
   each, never every first serve in: whoever scores may have tapped only their own. */
export function serveRows(stats) {
  const { first, second, doubles, missed, tapped } = stats;
  if (!tapped[0] && !tapped[1]) return [];
  const row = rowIn(tapped);
  const each = (won, of) => [0, 1].map((x) => percent(won[x], of[x]));
  return [
    row('First Serves In', each(first.of, [0, 1].map((x) => first.of[x] + second.of[x])), '%'),
    row('Won on First Serve', each(first.won, first.of), '%'),
    row('Won on Second Serve', each(second.won, second.of), '%'),
    row('Faults', missed),
    row('Double Faults', doubles),
  ];
}

const FEW = 4; // serves that say nothing in percent
const inOf = (first, second) => [0, 1].map((x) => (first[x] + second[x] < FEW ? null : percent(first[x], first[x] + second[x])));
const some = (rows) => rows.filter((r) => r.values.some((v) => v !== '–'));

/* How each side served when it mattered most, on break points and at deuce, beside the rest of the match; [] where no fault
   was tapped, or there was hardly such a point. */
export function pressureRows(stats) {
  const { first, second, doubles, big, tapped } = stats;
  if (!tapped[0] && !tapped[1]) return [];
  const row = rowIn(tapped);
  const then = inOf(big.first, big.second);
  if (!tapped.some((t, x) => t && then[x] != null)) return [];
  const less = (all, part) => all.map((n, x) => n - part[x]);
  const twice = row('Double Faults', big.doubles);
  return some([
    row('First Serves In', then, '%'),
    row('On Other Points', inOf(less(first.of, big.first), less(second.of, big.second)), '%'),
    { ...twice, values: twice.values.map((v, x) => (v === '–' ? v : doubles[x] ? `${v} of ${doubles[x]}` : '0')) },
  ]);
}

/* First serves in, set by set; [] where no fault was tapped, or there was one set alone. */
export function bySetRows(stats, match) {
  const { bySet, tapped } = stats;
  if (!tapped[0] && !tapped[1]) return [];
  const rows = some(bySet.map((x, i) => rowIn(tapped)(x.match ? 'Match Tie-Break' : ['First Set', 'Second Set', 'Final Set'][i], inOf(x.first, x.second), '%')));
  return match.setup.format.sets > 1 && rows.length > 1 ? rows : [];
}

/* The rows that tell a match, the most telling first: points and break points, the faults, what was won outright, how else
   each side served, then the rest. */
export function tellingOf(stats) {
  const all = [...rowsOf(stats), ...serveRows(stats)];
  const first = ['Points Won', 'Break Points Won', 'Faults', 'Double Faults', 'Winners', 'Aces', 'First Serves In', 'Won on First Serve', 'Won on Second Serve', 'Points Won on Serve'];
  return first.flatMap((title) => all.filter((r) => r.title === title));
}

/* How many sudden-death deuces each side won, a row as rowsOf's, or null where there was none. */
export function decidersRow(stats) {
  const [a, b] = stats.deciders;
  return a + b ? { title: 'Sudden-Death Deuces Won', values: [String(a), String(b)], share: [a / (a + b), b / (a + b)] } : null;
}

/* The figures of one server: a side in singles, one of a pair in doubles, or several matches of either put together.
   s: { serve, first, second, held: { won, of }, missed, doubles, faults: whether the serves that missed are known, aces: or
   null where none was recorded for anybody }. Each row
   { title, value (as shown, '–' where there is nothing to say), at (what it is compared by, or null) }. */
export function servedRows(s) {
  const figure = (title, won, of, known = true) => { const v = known ? percent(won, of) : null; return { title, value: v == null ? '–' : `${v}%`, at: v }; };
  return [
    figure('First Serves In', s.first.of, s.first.of + s.second.of, s.faults),
    figure('Won on First Serve', s.first.won, s.first.of, s.faults),
    figure('Won on Second Serve', s.second.won, s.second.of, s.faults),
    // whoever serves more misses more: nobody is the better for fewer
    { title: 'Faults', value: s.faults ? String(s.missed) : '–', at: null },
    { title: 'Double Faults', value: s.faults ? String(s.doubles) : '–', at: s.faults ? -s.doubles : null },
    { title: 'Aces', value: s.aces == null ? '–' : String(s.aces), at: s.aces },
    { title: 'Service Games Held', value: s.held.of ? `${s.held.won} of ${s.held.of}` : '–', at: s.held.of ? s.held.won / s.held.of : null },
    figure('Points Won on Serve', s.serve.won, s.serve.of),
  ];
}

/* The players of a doubles match side by side: { names, sides, rows: [{ title, values, best: [whether it is the best of
   them] }] }; null where nobody said who served. What nobody recorded is left out. */
export function playersTable(stats) {
  const { players, tapped, shots } = stats;
  if (!players.length) return null;
  const each = players.map((p) => servedRows({ ...p, faults: tapped[p.side], aces: shots && p.aces }));
  const rows = each[0].map((r, k) => {
    const at = each.map((x) => x[k].at);
    const known = at.filter((v) => v != null);
    const top = Math.max(...known);
    const apart = known.some((v) => v < top);
    return { title: r.title, values: each.map((x) => x[k].value), best: at.map((v) => apart && v === top) };
  });
  return { names: players.map((p) => p.name), sides: players.map((p) => p.side), rows: some(rows) };
}

// a side with no name, inside a sentence
const within = (name) => (['You', 'Us', 'Them'].includes(name) ? name.toLowerCase() : name);
/* A side inside a sentence put through say (wording.js): { who, many, own: whether it is an unnamed side that is yours, doubles }. */
export const whoIs = (match, side, say = plain) => {
  const name = sideNames(match.setup)[side];
  const doubles = match.setup.kind === 'doubles';
  return { who: name || say(side ? 'them' : doubles ? 'us' : 'you', { doubles }), many: name ? name.includes(' & ') : doubles, own: !name && !side, doubles };
};
const severalIn = (name) => name.includes(' & ') || ['You', 'Us', 'Them'].includes(name);

/* The shape of the match in a line, about whoever won it; what stood out in it is momentsOf's. */
export function storyOf(match, stats) {
  const s = stateOf(match);
  if (!s.over) return winnerOf(match) == null ? 'Not finished.' : `${cap(within(sideLabels(match.setup)[match.retired]))} retired.`;
  const w = s.winner;
  const name = sideLabels(match.setup)[w];
  const own = { You: 'You', Us: 'We', Them: 'They' }[name] || name;
  const sets = s.sets.map((x) => (x.match ? x.tiebreak : x.games)).map((g) => (g[w] > g[other(w)] ? w : other(w)));
  const last = s.sets[s.sets.length - 1];
  if (stats.points[w] < stats.points[other(w)]) return `${own} won it with fewer points.`;
  if (sets.length === 1) return last.tiebreak && !last.match ? 'It took a tie-break.' : stats.ahead === 1 ? `${own} led from start to finish.` : `${own} ${severalIn(name) ? 'take' : 'takes'} the ${wholeOf(match.setup.format)}.`;
  if (sets[0] !== w) return `${own} came from a set down.`;
  if (sets.length === 3) return last.match ? 'It went to a match tie-break.' : 'It went to a final set.';
  const led = stats.ahead === 1 && !(stats.back && stats.back.side === w);
  return led ? `${own} led from start to finish.` : `${own} ${severalIn(name) ? 'win' : 'wins'} in straight sets.`;
}

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/* The match in one sentence, under its score: how it was won, then the most telling thing about it. */
export function taleOf(match, stats, say = plain) {
  const s = stateOf(match);
  if (!s.over) return winnerOf(match) == null ? say('Not finished.') : cap(say('{who} couldn’t go on.', whoIs(match, match.retired, say)));
  const w = s.winner;
  const last = s.sets[s.sets.length - 1];
  const sets = s.sets.map((x) => (x.match ? x.tiebreak : x.games)).map((g) => (g[w] > g[other(w)] ? w : other(w)));
  const how = sets[0] !== w ? 'From a set down' : sets.length === 3 ? (last.match ? 'In a match tie-break' : 'In a final set')
    : sets.length === 1 ? (last.match ? 'In a match tie-break' : last.tiebreak ? 'In a tie-break' : 'In one set') : 'In straight sets';
  const more = stats.saved ? (stats.saved === 1 ? ['with one match point saved'] : ['with {n} match points saved', { n: COUNT[stats.saved] || stats.saved, count: stats.saved }])
    // whose the points were of games nobody saw, nobody can say
    : !stats.unseen && stats.points[w] < stats.points[other(w)] ? ['with fewer points won']
      : stats.back && stats.back.side === w ? (sets.length > 1 ? ['after trailing {score} in the {set}', { score: stats.back.from.join('–'), set: say(setWords(match, stats.back.set)) }] : ['after trailing {score}', { score: stats.back.from.join('–') }])
        : !stats.unseen && stats.ahead === 1 ? ['never behind'] : null;
  return `${say(how)}${more ? `, ${say(...more)}` : ''}.`;
}

/* The moments worth a scene, the best first, two at most: { label, big, line }. */
export function momentsOf(match, stats, say = plain) {
  const names = sideLabels(match.setup, say);
  const out = [];
  if (stats.back && stats.back.from[1] - stats.back.from[0] >= 2) {
    const { side, set, from, to } = stats.back;
    out.push({ label: say('Comeback'), big: `${to[0]}–${to[1]}`, line: say('{name}, from {score} down in the {set}', { name: names[side], score: from.join('–'), set: say(setWords(match, set)) }) });
  }
  if (stats.game && stats.game.points >= LONG) {
    const { points, set, score } = stats.game;
    out.push({ label: say('Longest Game'), big: say('{n} points', { n: points }), line: say('At {score} in the {set}', { score: `${Math.max(...score)}–${Math.min(...score)}`, set: say(setWords(match, set)) }) });
  }
  if (stats.run.points >= HARD) out.push({ label: say('Longest Run'), big: say('{n} in a row', { n: stats.run.points }), line: say('Points won by {who}', whoIs(match, stats.run.side, say)) });
  if (stats.saved) out.unshift({ label: say('Match Points Saved'), big: String(stats.saved), line: say('By {who}', whoIs(match, stateOf(match).winner, say)) });
  return out.slice(0, 2);
}
