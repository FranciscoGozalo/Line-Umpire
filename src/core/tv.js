/* What television would bring up, of a match as it is being played: whether the next point matters, and one figure at a time, chosen for
   what has just happened. It is worked out from the match so far and nothing else, so the same points always show the same: there is no
   clock in it, no chance and no page.

     showOf(match, say)  { matters, cards }            say: how its words are put (wording.js)
       matters   null, or what the next point may win: { id: 'break', 'set' or 'match', side, words }. A break point is always the
                 receiver's, so its words are only that; a set or a match point says whose it is: "Set Point, Morag"
       cards     what to show, in turn: one as a rule, three at a change of ends, none while there is too little to go by. The last of
                 them stays, its numbers kept up, until there is something better
         a figure     { id, title, values: ['4 of 8', '3 of 7'], share: [each side's part of the bar, 0 to 1], line: a short sentence or '',
                      was: { values, share } before the last point }
         a run        { id: 'run', side, line: 'Morag has won the last 6 points.', points: the last ten, each the side that won it }
         a set's own  { id: 'set', title: 'Second Set', values: ['6', '3'], rows: that set's figures alone, as stats.js rowsOf's }

   What comes up, the first of these that is so:
     1  a set's end                         that set's own figures
     2  a break of serve, or a break point  Break Points Won
     3  an ace                              Aces
     4  a double fault                      Double Faults
     5  a run                               the run, once: 5 points in a row, or 8 of the last 10
     6  a winner                            Winners, once a game at most
     7  a change of ends                    three figures: what has just been claimed above, if anything has, then the widest apart of COMPARED
     8  any other game's end                the widest apart of COMPARED
   What is on show is never brought up again by 7 or 8, and what has only just been up waits its turn behind the others. */
import { isOver, ruleAt, rulesIn, sideLabels, stateOf } from './match.js';
import { statsFor } from './players.js';
import { REST, board, fromLove, point, restAfter, serverNow } from './score.js';
import { rowsOf, serveRows } from './stats.js';
import { plain } from './wording.js';

const COMPARED = ['First Serves In', 'Points Won on Serve', 'Won on First Serve', 'Winners', 'Points Won'];
const OF_A_SET = ['Points Won', 'Break Points Won', 'Winners', 'First Serves In', 'Won on First Serve', 'Points Won on Serve', 'Aces', 'Double Faults'];
const ROWS = 5; // of them, on a set's card
const FEW = 4; // serves a side, under which a percentage says nothing
const ENOUGH = { Winners: 6, 'Points Won': 20, 'Break Points Won': 2 }; // between the two sides, under which a count says little beside another
const RUN = { row: 5, most: 8, of: 10, over: 7 }; // it comes up at 5 in a row or 8 of 10, and is over once it is under 7
const WAITS = 2; // how many of those last on show let the others go first

const other = (side) => 1 - side;
const last = (list) => list[list.length - 1];
const ends = (events, type) => events.some((e) => e.type === type);

/* What the next point may win: the match, a set, or a game against the serve, whichever is the most. */
const MATTERS = ['break', 'set', 'match'];
function mattersIn(s) {
  let out = null;
  for (const side of s.over ? [] : [0, 1]) {
    const { events } = point(s, side);
    const id = ends(events, 'match') ? 'match' : ends(events, 'set') ? 'set' : ends(events, 'game') && !s.tiebreak && serverNow(s) !== side ? 'break' : null;
    if (id && (!out || MATTERS.indexOf(id) > MATTERS.indexOf(out.id))) out = { id, side };
  }
  return out;
}
// whether the next point can break the serve, whatever else it may win
const breakable = (s) => !s.over && !s.tiebreak && ends(point(s, other(s.server)).events, 'game');

/* The match walked through once: what each point was, and what came of it. Of one put in afterwards by hand (match.js filled) nothing
   is known but who won it, so it is only ever the end of a game or a set. */
function walk(match) {
  let s = fromLove(match);
  let game = 0;
  return [...match.won].map((c, i) => {
    const side = Number(c);
    const before = s;
    const server = serverNow(before);
    const { state, events } = point(before, side);
    const seen = !match.filled || match.filled[i] !== '1';
    s = state;
    const step = {
      side, server, seen, game, set: before.sets.length,
      ace: seen && !!match.shots && match.shots[i] === '2',
      winner: seen && !!match.shots && match.shots[i] === '1',
      double: seen && !!match.faults && match.faults[i] === '2',
      saved: seen && breakable(before) && side === server,
      broke: seen && breakable(before) && side !== server,
      wonGame: ends(events, 'game'), wonSet: ends(events, 'set'),
      rests: restAfter(state, events) === REST.ends,
      chance: breakable(state),
    };
    if (step.wonGame) game++;
    return step;
  });
}

/* So much of the match as a match of its own: as it stood after some of its points, or one of its sets. */
function part(match, from, to, setup = match.setup) {
  const of = (x) => (x ? x.slice(from, to) : x);
  const { earlier, ...rest } = match;
  return { ...rest, ...rulesIn(match, from, to, setup.format), setup, won: of(match.won), when: of(match.when), faults: of(match.faults), shots: of(match.shots), filled: of(match.filled), pulse: [], ended: null, retired: null };
}
function figuresOf(match) {
  const stats = statsFor(match);
  return stats && { stats, rows: [...rowsOf(stats), ...serveRows(stats)] };
}
/* A row there is something behind, for both sides, or null. least: between the two of them, for a count. */
function rowOf(figures, title, least = ENOUGH[title] || 1) {
  const row = figures && figures.rows.find((r) => r.title === title);
  if (!row || row.values.includes('–')) return null;
  const { serve, first, second, shots, points, breaks, doubles } = figures.stats;
  const serves = { 'Points Won on Serve': [serve.of], 'Won on First Serve': [first.of], 'First Serves In': [first.of, second.of] }[title];
  if (serves) return [0, 1].every((x) => serves.reduce((n, of) => n + of[x], 0) >= FEW) ? row : null;
  const count = { 'Points Won': points, 'Break Points Won': breaks.of, Aces: shots && shots.aces, Winners: shots && shots.winners, 'Double Faults': doubles }[title];
  return count[0] + count[1] >= least ? row : null;
}
/* The widest apart of COMPARED first, but for what is on show; and those only just up after the others. */
const apart = (row) => Math.abs(row.share[0] - row.share[1]);
function telling(figures, on, lately) {
  const rows = COMPARED.filter((title) => title !== on).map((title) => rowOf(figures, title)).filter(Boolean).sort((a, b) => apart(b) - apart(a));
  const waits = (r) => lately.slice(-WAITS).includes(r.title);
  return [...rows.filter((r) => !waits(r)), ...rows.filter(waits)].map((r) => r.title);
}

/* Who is on a run after so many points: { side, row: in a row, most: of the last ten }, or null. least: of ten, to be one. */
function runAt(steps, n, least) {
  const lately = steps.slice(Math.max(0, n - RUN.of), n);
  if (!lately.every((p) => p.seen)) return null;
  for (const side of [0, 1]) {
    const most = lately.filter((p) => p.side === side).length;
    let row = 0;
    while (row < lately.length && lately[lately.length - 1 - row].side === side) row++;
    if (row >= RUN.row || (lately.length === RUN.of && most >= least)) return { side, row, most };
  }
  return null;
}

/* What is on show after the last point: titles, 'run' or 'set'. It is gone through from the end of the set before, whose card is the same
   whatever was up before it. */
function chosen(match, steps) {
  let ids = [];
  let winners = null; // the game Winners last came up in
  const lately = []; // what has been up, the last of it last
  const from = steps.reduce((at, p, i) => (p.wonSet ? i : at), 0);
  let run = from ? (runAt(steps, from, RUN.over) || {}).side ?? null : null; // the side whose run has been up, until it is over: a set's end doesn't end it
  for (let n = from + 1; n <= steps.length; n++) {
    const p = steps[n - 1];
    const on = last(ids);
    const figures = () => figuresOf(part(match, 0, n));
    const going = runAt(steps, n, RUN.over);
    if (!going || going.side !== run) run = null;
    const runs = runAt(steps, n, RUN.most);
    const claim = p.wonSet ? 'set'
      : p.broke || (p.chance && rowOf(figures(), 'Break Points Won')) ? 'Break Points Won'
        : p.ace ? 'Aces'
          : p.double && rowOf(figures(), 'Double Faults') ? 'Double Faults'
            // once, as it is reached; and at a game's end that belongs to it, where it is still up
            : runs && runs.side === p.side && (run == null || (on === 'run' && p.wonGame)) ? 'run'
              : p.winner && winners !== p.game ? 'Winners' : null;
    if (claim === 'run') run = p.side;
    if (claim === 'Winners') winners = p.game;
    if (claim === 'set' || (claim && !p.rests)) ids = [claim];
    else if (p.rests) ids = [...(claim ? [claim] : []), ...telling(figures(), claim || on, claim ? [...lately, on] : lately)].slice(0, 3);
    else if (p.wonGame || (on === 'run' && !runs)) ids = [...telling(figures(), on, lately), ...lately.filter((id) => id !== 'run' && id !== 'set').slice(-1)].slice(0, 1);
    else ids = on ? [on] : [];
    for (const id of ids) if (id !== last(lately)) lately.push(id);
  }
  return ids;
}

// two people "have" where one "has"
const both = (words) => words.replace('{name} has ', '{name} have ');

/* A short sentence under a figure, only where the game being played has something to add to its two numbers. What it counts is in the
   figure's title, just above it; and what a game meant for the match is for the words above them both (sofar.js). */
function lineOf(title, steps, names, say) {
  const now = last(steps);
  const game = steps.filter((p) => p.game === now.game);
  const put = (words, side, n) => { const many = names[side].includes(' & '); return say(many ? both(words) : words, { name: names[side], n, many }); };
  if (title === 'Break Points Won') {
    const saved = now.wonGame ? 0 : game.filter((p) => p.saved).length;
    return saved > 1 ? put('{name} has saved {n} in this game.', now.server, saved) : '';
  }
  // so many of them in the game being played, or in the one that has just ended
  const kind = { Aces: ['ace', 2, '{name} has served {n} in this game.', '{name} served {n} in that game.'], 'Double Faults': ['double', 2, '{name} has served {n} in this game.', '{name} served {n} in that game.'], Winners: ['winner', 3, '{name} has hit {n} in this game.', '{name} hit {n} in that game.'] }[title];
  if (!kind) return '';
  const [what, least, still, then] = kind;
  const each = [0, 1].map((x) => game.filter((p) => p[what] && (what === 'double' ? p.server : p.side) === x).length);
  const side = each[1] > each[0] ? 1 : 0;
  return each[side] >= least ? put(now.wonGame ? then : still, side, each[side]) : '';
}

/* The set that has just ended, by itself: played as a match of one's own, from whoever served first in it. */
function setCard(match, steps, say) {
  const to = steps.reduce((at, p, i) => (p.wonSet ? i + 1 : at), 0);
  const from = steps.slice(0, to - 1).reduce((at, p, i) => (p.wonSet ? i + 1 : at), 0);
  const state = stateOf(part(match, 0, to));
  const { format } = match.setup;
  const tie = last(state.sets).match; // a match tie-break, in a set's place or on its own
  const own = { ...match.setup, server: steps[from].server, format: { ...format, ...ruleAt(match, to - 1), ...(tie ? { sets: 1, games: 0 } : null) } };
  const figures = figuresOf({ ...part(tie ? { ...match, earlier: null } : match, from, to, own), order: '' });
  const title = tie ? 'Match Tie-Break' : format.sets === 1 ? 'Final Score' : ['First Set', 'Second Set', 'Third Set'][state.sets.length - 1];
  return { id: 'set', title: say(title), values: last(board(state).sets).map(String), rows: OF_A_SET.slice(tie ? 1 : 0).map((x) => rowOf(figures, x, 1)).filter(Boolean).slice(0, ROWS).map((r) => ({ ...r, title: say(r.title), values: r.values.map((v) => say(v)) })) }; // a match tie-break's points are its score
}

function runCard(steps, names, say) {
  const points = steps.slice(-RUN.of).map((p) => p.side);
  const { side, row, most } = runAt(steps, steps.length, RUN.over);
  // 9 of the last 10 says more than 5 or 6 in a row do
  const words = row >= RUN.row && !(most === RUN.of - 1 && row < 7) ? '{name} has won the last {n} points.' : '{name} has won {n} of the last {of} points.';
  const many = names[side].includes(' & ');
  return { id: 'run', side, line: say(many ? both(words) : words, { name: names[side], n: words.includes('{of}') ? most : row, of: RUN.of, many }), points };
}

export function showOf(match, say = plain) {
  const names = sideLabels(match.setup, say);
  const matters = isOver(match) ? null : mattersIn(stateOf(match));
  if (matters) matters.words = say({ break: 'Break Point', set: 'Set Point, {name}', match: 'Match Point, {name}' }[matters.id], { name: names[matters.side] });
  const steps = walk(match);
  if (!steps.length) return { matters, cards: [] };
  const now = figuresOf(match);
  const before = figuresOf(part(match, 0, steps.length - 1));
  const cards = chosen(match, steps).map((id) => {
    if (id === 'set') return setCard(match, steps, say);
    if (id === 'run') return runCard(steps, names, say);
    const { values, share } = now.rows.find((r) => r.title === id);
    const old = before && before.rows.find((r) => r.title === id && !r.values.includes('–'));
    return { id, title: say(id), values: values.map((v) => say(v)), share, was: { values: old ? old.values.map((v) => say(v)) : ['0', '0'], share: old ? old.share : [0.5, 0.5] }, line: lineOf(id, steps, names, say) };
  });
  return { matters, cards };
}
