/* A match's trailer: half a minute for its reel in which a narrator tells it as a film's trailer would, cut against what
   the umpire called on the day (Francisco, 25 December 2026: an assessment of the match "narrated on the reel"; "More like
   trailer highlights, that example is too robotic"; "It just needs a framework built so that it can use that every time").

   What makes one a trailer rather than a report is here, the same for every match:
     plotOf      what happened, from the points alone: the kind of story it was, the facts there are to say, and the calls
                 there are to cut to. No name in it and nothing the Watch measured: a side is {A} (whoever won) or {B}
     checked     whether a script tells the truth and is a trailer: every number belongs to a fact it names, nothing said
                 that a scoreboard can't know, the ending kept back, few words, the calls in the order they were made
     cutOf       when each part is heard and what is on screen with it, to fit a track of the reel's music
   The words come from Claude (trailerBrief.js), or where there is no signal, no key or no script that passes, from the
   app's own (trailerWords.js). Both are held to the same check, so neither can say what didn't happen.

   A script is { beats: [{ who: 'narrator' | 'umpire' | 'silence', line, facts, tone, call }] }: the narrator's line, the
   ids of the facts it rests on and how it is said; the umpire's call by its id; or a moment with nothing said. */
import { announce, say, whoFor } from './calls.js';
import { isOver, isPair, sideLabels, sideNames, stateOf, wayOf } from './match.js';
import { fnv } from './names.js';
import { board, newScore, point } from './score.js';
import { long, statsOf } from './stats.js';

const other = (side) => 1 - side;
const SETS = ['first set', 'second set', 'final set'];

/* ---------- what happened ---------- */

/* The kinds of story, the first that fits being the match's own. secret: whether the ending is kept for the umpire's last
   call. how: what the telling is built on, for whoever writes it. */
export const ARCS = {
  unfinished: { title: 'To Be Continued', secret: false, how: 'It was stopped before anyone won. Build it as if it were heading for a finish, then leave it open. The story is that it isn’t over.' },
  escape: { title: 'The Escape', secret: true, how: 'Whoever won was a point from losing it. Everything leads to that one point. Go quiet there, then turn.' },
  comeback: { title: 'The Comeback', secret: true, how: 'Whoever won lost the first set. Make the first half sound finished, then turn it.' },
  rematch: { title: 'The Rematch', secret: true, how: 'These sides have met before and {B} kept winning. Set up the past first, then let this one break it.' },
  decider: { title: 'The Decider', secret: true, how: 'It went to the very end, neither side able to shake the other off. It is about how little there was between them.' },
  turnaround: { title: 'The Turnaround', secret: true, how: 'In one set {B} were well ahead and {A} came back to win it. That set is the story.' },
  margins: { title: 'Fine Margins', secret: true, how: 'Straight sets that were far closer than they sound. The score says one thing, the points another.' },
  wall: { title: 'The Wall', secret: false, how: '{A} never lost a service game. It is about something that would not break.' },
  runaway: { title: 'The Runaway', secret: false, how: 'It was one-sided and quick. Keep it short, sure of itself and generous to {B}. It is about form, never about how badly anyone lost.' },
  control: { title: 'In Control', secret: false, how: '{A} won it without a crisis. Find the one passage of play that decided it and build to that.' },
};
export const TONES = ['low', 'building', 'hushed', 'struck', 'warm', 'wry'];

/* The match again from its first point: the score before each (states[i] after i points), what each point did, and each
   game { side, set, before, after, at }. */
function replay(match) {
  let s = newScore({ server: match.setup.server, format: match.setup.format });
  const states = [s];
  const events = [];
  const games = [];
  [...match.won].forEach((ch, i) => {
    const before = s;
    const next = point(s, Number(ch));
    s = next.state;
    states.push(s);
    events.push(next.events);
    if (next.events.some((e) => e.type === 'game')) {
      const after = before.games.slice();
      after[Number(ch)]++;
      games.push({ side: Number(ch), set: before.sets.length, before: before.games.slice(), after, at: i + 1, tiebreak: before.tiebreak });
    }
  });
  return { states, events, games };
}

// The most games in a row won by a side within one set: { games, set, from, to, at }, or null.
function streakOf(games, side) {
  let best = null;
  let from = null;
  let n = 0;
  let last = null;
  for (const g of games) {
    if (g.tiebreak && g.tiebreak.match) continue;
    if (g.side !== side || !last || last.set !== g.set || last.side !== side) { n = 0; from = g; }
    if (g.side === side) {
      n++;
      if (!best || n > best.games) best = { games: n, set: g.set, from: from.before, to: g.after, at: g.at };
    }
    last = g;
  }
  return best;
}

// How the same two sides' earlier matches went, or null where they haven't met: { met, won: [side 0's, side 1's], lost: how
// many in a row the winner of this one had lost }.
function pastOf(match, matches, winner) {
  const names = (setup, side) => (setup.kind === 'doubles' ? setup.players[side] : [setup.players[side][0]]).map((n) => n.toLowerCase()).sort().join('|');
  const all = (setup, side) => (setup.kind === 'doubles' ? setup.players[side].every(Boolean) : !!setup.players[side][0]);
  if (![0, 1].every((side) => all(match.setup, side))) return null;
  const [a, b] = [0, 1].map((side) => names(match.setup, side));
  if (a === b) return null;
  const won = [0, 0];
  let lost = 0;
  let run = true;
  const before = matches.filter((m) => m.id < match.id && m.setup.kind === match.setup.kind && stateOf(m).over).sort((x, y) => (x.id < y.id ? 1 : -1));
  for (const m of before) {
    const them = [0, 1].map((side) => names(m.setup, side));
    if (!all(m.setup, 0) || !all(m.setup, 1) || !(them.includes(a) && them.includes(b))) continue;
    const side = them[stateOf(m).winner] === a ? 0 : 1;
    won[side]++;
    if (side === winner) run = false; else if (run) lost++;
  }
  return won[0] + won[1] ? { met: won[0] + won[1], won, lost } : null;
}

/* The plot, or null for a match too short to have one (under two games):
     id, arc, title, secret, over
     sides    { A, B }: { name: as the narrator says it, or '' where none is typed, many: whether it takes a plural verb,
              call: 'you' or 'they' for a side with no name, players: { '{A1}': 'Priya', … } in doubles }
     facts    [{ id, text, numbers }]: all there is to say, each with the numbers it lets a line use
     calls    [{ id, kind, words, say, when, at, board, last }]: what the umpire can be heard to say, in the order it was called
     minutes, points, lost (how many of their last matches in a row {A} had lost to {B}), gap (points between them)
   matches: the others iPhone keeps, for how the same sides have met before. said: whether each side's name is recorded. */
export function plotOf(match, { matches = [], said = [false, false] } = {}) {
  const stats = statsOf(match);
  if (!stats || !isOver(match)) return null;
  const { states, events, games } = replay(match);
  if (games.length < 2) return null;
  const end = states[states.length - 1];
  const over = end.over;
  const a = over ? end.winner : 0;
  const b = other(a);
  const typed = sideNames(match.setup);
  const doubles = match.setup.kind === 'doubles';
  const sideOf = (side) => ({
    name: typed[side].replace(' & ', ' and '), many: !typed[side] || typed[side].includes(' & '), call: side === 0 ? 'you' : 'they',
    players: isPair(match.setup, side) ? match.setup.players[side].slice() : [],
  });
  const sides = { A: sideOf(a), B: sideOf(b) };
  const n = (side) => (typed[side] ? (side === a ? '{A}' : '{B}') : side === 0 ? 'you' : 'they');
  const A = n(a);
  const B = n(b);
  const Cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const pts = (k) => `${k} ${k === 1 ? 'point' : 'points'}`;
  const score = (pair, side) => `${pair[side]}–${pair[other(side)]}`;

  const facts = [];
  const fact = (id, text, numbers) => facts.push({ id, text: Cap(text), numbers: [...new Set(numbers.filter((x) => Number.isFinite(x)))] });
  const { minutes, played, points, serve, breaks } = stats;
  fact('length', `it lasted ${minutes} minutes${minutes > 60 ? ` (${long(minutes)})` : ''}`, [minutes, Math.floor(minutes / 60), minutes % 60]);
  fact('points', `${played} points were played`, [played]);
  const apart = Math.abs(points[0] - points[1]);
  fact('margin', apart ? `${A} won ${pts(points[a])} and ${B} won ${points[b]}: ${pts(apart)} between them` : `both sides won ${pts(points[a])}: not one between them`, [points[a], points[b], apart, ...(apart ? [] : [1])]);
  if (over && points[a] < points[b]) fact('fewer', `${A} won the match but fewer points than ${B}, by ${apart}`, [apart]);
  const won = end.sets.map((x) => { const g = x.match ? x.tiebreak : x.games; return { g, match: x.match, side: g[0] > g[1] ? 0 : 1, tiebreak: !x.match && !!x.tiebreak }; });
  won.forEach((x, i) => {
    const which = match.setup.format.sets === 1 ? 'the set' : `the ${SETS[i]}`;
    const what = x.match ? `the match tie-break, played instead of a final set, first to 10 points` : which;
    fact(`set${i + 1}`, `${n(x.side)} won ${what}, ${score(x.g, x.side)}${x.tiebreak ? ', on a tie-break' : ''}`, [...x.g, 1, i + 1, ...(x.match ? [10] : x.tiebreak ? [12] : [])]);
  });
  const lostFirst = over && won.length > 1 && won[0].side === b;
  const sets = end.sets.filter((x) => !x.match);
  const ties = sets.filter((x) => x.tiebreak).length;
  if (over) fact('shape', `it went to ${sets.length} ${sets.length === 1 ? 'set' : 'sets'}${end.sets.length > sets.length ? ' and a match tie-break' : ''}${ties ? `; ${ties} ${ties === 1 ? 'was' : 'were'} on a tie-break` : ''}`, [sets.length, ties].filter(Boolean));
  if (lostFirst) fact('setdown', `${A} lost the first set and still won the match`, [1]);

  // the points on which it would have been over
  const over1 = (i, side) => point(states[i], side).events.some((e) => e.type === 'match');
  const saved = [];
  const needed = [];
  for (let i = 0; i < played; i++) {
    if (over1(i, b) && over) saved.push(i);
    if (over1(i, a)) needed.push(i);
  }
  const where = (i) => {
    const s = states[i];
    const set = s.tiebreak && s.tiebreak.match ? 'the match tie-break' : `the ${match.setup.format.sets === 1 ? 'set' : SETS[s.sets.length]}`;
    return s.tiebreak ? `at ${s.points[a]}–${s.points[b]} in ${set}${s.tiebreak.match ? '' : '’s tie-break'}` : `at ${s.games[a]}–${s.games[b]} in ${set}`;
  };
  if (saved.length) {
    const s = states[saved[saved.length - 1]];
    fact('saved', `${A} faced ${saved.length} match ${saved.length === 1 ? 'point' : 'points'} and saved ${saved.length === 1 ? 'it' : 'every one'}${saved.length === 1 ? ',' : '; the last'} ${where(saved[saved.length - 1])} (their own score first)`, [saved.length, 1, ...(s.tiebreak ? s.points : s.games)]);
  }
  if (over && needed.length > 1) fact('needed', `${A} won it on match point number ${needed.length}, having had ${needed.length - 1} go by`, [needed.length, needed.length - 1, 1]);

  const run = streakOf(games, a);
  if (run && run.games >= 3) fact('streak', `${A} won ${run.games} games in a row in the ${SETS[run.set]}, from ${score(run.from, a)} to ${score(run.to, a)} (their own score first)`, [run.games, ...run.from, ...run.to]);
  const theirs = streakOf(games, b);
  if (theirs && theirs.games >= 3) fact('theirs', `${B} won ${theirs.games} games in a row in the ${SETS[theirs.set]}, from ${score(theirs.from, b)} to ${score(theirs.to, b)} (their own score first)`, [theirs.games, ...theirs.from, ...theirs.to]);
  const back = stats.back && stats.back.side === a ? stats.back : null;
  if (back) fact('back', `${A} trailed ${back.from[0]}–${back.from[1]} in the ${SETS[back.set]} and won it ${back.to[0]}–${back.to[1]}`, [...back.from, ...back.to]);
  if (stats.game && stats.game.points >= 10) {
    const g = stats.game;
    const mins = Math.round(g.seconds / 60);
    fact('longest', `the longest game took ${g.points} points${g.deuces ? ` and ${g.deuces} ${g.deuces === 1 ? 'deuce' : 'deuces'}` : ''}${mins > 1 ? ` over about ${mins} minutes` : ''}, at ${Math.max(...g.score)}–${Math.min(...g.score)} in the ${SETS[g.set]}; ${n(g.winner)} won it`, [g.points, g.deuces, ...(mins > 1 ? [mins] : []), ...g.score, 1]);
  }
  if (stats.run.points >= 6) fact('run', `${n(stats.run.side)} won ${stats.run.points} points in a row`, [stats.run.points]);
  if (breaks.of[a] + breaks.of[b]) {
    fact('breaks', `break points: ${A} won ${breaks.won[a]} of ${breaks.of[a]}, ${B} won ${breaks.won[b]} of ${breaks.of[b]}`, [breaks.won[a], breaks.of[a], breaks.won[b], breaks.of[b], ...(breaks.of[b] ? [] : [1])]);
  }
  const held = (side) => stats.held.of[side] > 2 && stats.held.won[side] === stats.held.of[side];
  if (held(a)) fact('held', `${A} held serve every time, all ${stats.held.of[a]} service games${breaks.of[b] ? `, saving ${breaks.of[b]} break ${breaks.of[b] === 1 ? 'point' : 'points'}` : ', without facing a break point'}`, [stats.held.of[a], breaks.of[b], ...(breaks.of[b] ? [] : [1])]);
  if (doubles && !held(a)) {
    stats.players.forEach((p) => {
      if (p.held.of > 2 && p.held.won === p.held.of) fact(`held${p.side === a ? 'A' : 'B'}${p.i + 1}`, `{${p.side === a ? 'A' : 'B'}${p.i + 1}} held serve every time, all ${p.held.of} of their own service games`, [p.held.of]);
    });
  }
  if (serve.of.every((x) => x >= 20)) {
    const share = [a, b].map((side) => Math.round((serve.won[side] / serve.of[side]) * 100));
    fact('serve', `on serve ${A} won ${share[0]}% of points and ${B} won ${share[1]}%`, share);
  }
  const past = over ? pastOf(match, matches, a) : null;
  if (past) {
    fact('past', `these sides have met ${past.met} ${past.met === 1 ? 'time' : 'times'} before on this iPhone: ${A} won ${past.won[a]} and ${B} won ${past.won[b]}${past.lost > 1 ? `; ${B} had won the last ${past.lost}` : ''}. With this one ${A} ${sides.A.many ? 'have' : 'has'} won ${past.won[a] + 1}`, [past.met, past.met + 1, past.won[a] + 1, past.won[a], past.won[b], past.lost, ...(past.won[a] && past.won[b] ? [] : [1])]);
    if (!past.won[a]) fact('firstwin', `it is the first time ${A} ${sides.A.many ? 'have' : 'has'} beaten ${B === '{B}' ? '{B}' : 'them'}`, [1]);
  }

  const lostGames = won.reduce((k, x) => k + (x.match ? 0 : x.g[b]), 0);
  const arc = !over ? 'unfinished'
    : saved.length ? 'escape'
    : past && past.lost >= 2 ? 'rematch'
    : lostFirst ? 'comeback'
    : won.length === 3 || won[won.length - 1].tiebreak && won.length === 1 ? 'decider'
    : back && back.from[1] - back.from[0] >= 3 ? 'turnaround'
    : apart * 14 <= played || (won.some((x) => x.tiebreak) && apart * 9 <= played) ? 'margins'
    : held(a) ? 'wall'
    : lostGames <= 2.5 * won.length ? 'runaway'
    : 'control';

  return {
    id: match.id, arc, title: ARCS[arc].title, secret: ARCS[arc].secret, over, sides, minutes, points: played, facts,
    calls: callsOf(match, { states, events, games, a, said, saved, back, run, theirs, over, stats }),
    gap: apart, doubles, lost: past ? past.lost : 0,
  };
}

/* What the umpire can be heard saying: a sentence of each call that mattered, as it was called, at most ten of them. A
   side whose name isn't recorded is called without it. */
function callsOf(match, { states, events, games, a, said, saved, back, run, theirs, over, stats }) {
  const b = other(a);
  const typed = sideNames(match.setup);
  const names = [0, 1].map((side) => (typed[side] && said[side] ? (side === a ? '{A}' : '{B}') : ''));
  const who = whoFor(names);
  // the recordings have only "leads", so a pair's lead is called without its name
  const lead = whoFor(names.map((t, side) => (typed[side].includes(' & ') ? '' : t)));
  const found = [];
  const add = (kind, at, worth, when, line, last = false) => {
    if (!line || !line.say.length) return;
    // of two calls in the same words, the later one matters more
    const same = found.findIndex((x) => x.words === line.words);
    if (same >= 0 && found[same].at < at) found.splice(same, 1); else if (same >= 0) return;
    const s = board(states[at]);
    // the scoreboard keeps the match's own order throughout: with whoever won on top it would give the ending away
    found.push({ kind, at, worth, when, words: line.words, say: line.say, last, board: { sets: s.sets, games: s.games, points: s.over ? null : s.points, server: s.over ? null : s.server } });
  };
  const after = (i, w = who) => announce(states[i], events[i - 1], w, { ends: false, way: wayOf(match, states[i]) });
  const now = (i) => say(states[i], states[i].tiebreak || states[i].points[0] + states[i].points[1] ? who : lead, wayOf(match, states[i]))[0];
  const side = (x) => (typed[x] ? (x === a ? '{A}' : '{B}') : x === 0 ? 'you' : 'they');

  if (over) add('end', states.length - 1, 100, 'the end of the match: who won it', after(states.length - 1)[0], true);
  saved.forEach((i, k) => {
    add('matchpoint', i, 90 - k, `just before a match point for ${side(b)}`, now(i));
    if (i + 1 < states.length - 1) add('saved', i + 1, 40 - k, 'just after it was saved', now(i + 1));
  });
  games.forEach((g) => {
    if (g.at === states.length - 1) return;
    const set = events[g.at - 1].find((e) => e.type === 'set');
    if (set) {
      const [first, , sets] = after(g.at);
      add(set.winner === a ? 'setA' : 'setB', g.at, 80, `${side(set.winner)} win a set`, first);
      if (states[g.at].won[0] === states[g.at].won[1]) add('level', g.at, 85, 'the match is level', sets);
      if (states[g.at].tiebreak) add('tiebreak', g.at, 60, 'the match tie-break is about to start', after(g.at).find((l) => l.say[0] === 'tiebreak_match'));
      return;
    }
    if (states[g.at].tiebreak) add('tiebreak', g.at, 65, 'a tie-break is about to start', after(g.at).find((l) => l.say[0] === 'tiebreak'));
    const tally = after(g.at, lead)[1]; // "Ana leads four games to two."
    if (back && g.set === back.set && g.after[a] === back.from[0] && g.after[b] === back.from[1]) add('ahead', g.at, 75, `${side(b)} are furthest ahead in that set`, tally);
    if (theirs && theirs.games >= 4 && g.at === theirs.at) add('theirs', g.at, 58, `${side(b)} have won ${theirs.games} games in a row`, tally);
    if (run && run.games >= 3 && g.at === run.at) add('streak', g.at, 55, `${side(a)} have won ${run.games} games in a row`, tally);
  });
  if (stats.game && stats.game.points >= 10) {
    const g = games.find((x) => x.set === stats.game.set && x.before[0] === stats.game.score[0] && x.before[1] === stats.game.score[1]);
    const from = g.at - stats.game.points;
    for (let i = from + 6; i < g.at; i++) if (states[i].points[0] === states[i].points[1]) { add('longest', i, 45, 'in the longest game', now(i)); break; }
  }
  if (over) add('lastpoint', states.length - 2, 50, `just before the last point, match point for ${side(a)}`, now(states.length - 2));
  else {
    const i = states.length - 1;
    add('stood', i, 70, 'where it stood when play stopped', now(i));
    const g = games.filter((x) => !events[x.at - 1].some((e) => e.type === 'set')).pop();
    if (g && g.at !== i) add('game', g.at, 60, 'the last game to finish', after(g.at, lead)[1]);
  }
  // in the order they were called; of those made at once, the set, then the sets, then the tie-break to come
  const turnOf = (x) => ['setA', 'setB', 'level', 'tiebreak'].indexOf(x.kind);
  return found.sort((x, y) => y.worth - x.worth).slice(0, 10).sort((x, y) => x.at - y.at || turnOf(x) - turnOf(y))
    .map(({ worth, ...c }, i) => ({ id: `call${i + 1}`, ...c }));
}

/* ---------- names ---------- */

/* A line with the names in it: {A} and {B} the sides, {A1} to {B2} the four in doubles. A side with no name is 'you' or
   'they', and what follows a pair takes its plural. */
export function named(line, plot) {
  const t = String(line).replace(/\{([AB])([12])?\}(’s|'s)?/g, (all, side, i, own, at, whole) => {
    const s = plot.sides[side];
    const word = i ? s.players[Number(i) - 1] || s.name : s.name || (own ? (s.call === 'you' ? 'your' : 'their') : s.call);
    const start = at === 0 || /[.!?…]\s*$/.test(whole.slice(0, at));
    return `${start ? word.charAt(0).toUpperCase() + word.slice(1) : word}${own && (i || s.name) ? '’s' : ''}`;
  });
  return t.replace(/\s+/g, ' ').trim();
}

/* ---------- the check ---------- */

export const LIMITS = { beats: [5, 13], words: [9, 62], line: 14, umpire: [1, 4], music: [25, 30, 40] };

const UNITS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const ALIKE = { love: 0, twice: 2, double: 2, both: 2, pair: 2, dozen: 12, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10 };
// said with no number meant
const IDIOMS = /\b(second best|counts? twice|think twice|no one|one court|one hand|(the |just the )?(last|next|same|hard) one|the one after|one more|one last|one by one|one thing|one side|the other one|this one|that one|which one|every one|one another|(two|both) (pairs|players|sides|teams)|(second|third) (set|serve|chance)|final set|first set|in love|love[ds]?|all four|four players|four friends)\b/g;

/* Every number a line says, in words or figures ("Seventy-one minutes. Four–two." is 71, 4 and 2). */
export function numbersIn(line) {
  const text = String(line).toLowerCase().replace(/\{[ab][12]?\}/g, ' ').replace(IDIOMS, ' ');
  const out = [];
  const tokens = text.match(/\d+|[a-z]+|[–—-]|[.,;:!?…]/g) || [];
  let at = null; // the number being read
  const close = () => { if (at != null) out.push(at); at = null; };
  tokens.forEach((t, i) => {
    if (/^\d+$/.test(t)) { close(); out.push(Number(t)); return; }
    if (t in TENS) { if (at != null && at >= 100 && at % 100 === 0) at += TENS[t]; else { close(); at = TENS[t]; } return; }
    if (t in UNITS) {
      const joined = tokens[i - 1] === '-' || tokens[i - 1] in TENS || tokens[i - 1] === 'and' || tokens[i - 1] === 'hundred';
      if (at != null && joined && ((at % 10 === 0 && at % 100 >= 20 && UNITS[t] < 10 && UNITS[t] > 0) || (at >= 100 && at % 100 === 0))) at += UNITS[t];
      else { close(); at = UNITS[t]; }
      return;
    }
    if (t === 'hundred') { at = (at || 1) * 100; return; }
    if (t === '-' || (t === 'and' && at != null && at >= 100 && at % 100 === 0)) return;
    close();
    if (t in ALIKE) out.push(ALIKE[t]);
  });
  close();
  return out;
}

const KEEPS = [
  [/\b(aces?|forehands?|backhands?|volleys?|smash(es)?|lobs?|drop shots?|rall(y|ies)|down the line|cross-?court|net cord|baseline|passing shots?|shots?|footwork)\b/i, 'says how a point was played, which the score doesn’t show'],
  [/\b(crowds?|spectators?|sun(shine)?|rain|wind|heat|cold|sweat|tired|exhausted|legs|lungs|injur\w+|nerves?|nervous|hearts?|tears|smil\w+|scream\w*|shout\w*|roar\w*)\b/i, 'says something nobody measured'],
  [/\b(he|she|him|her|his|hers|himself|herself)\b/i, 'says he or she: use the names, or “they”'],
  [/\b(night|tonight|evening|morning|afternoon|dawn|dusk)\b/i, 'gives a time of day'],
  [/\b(in a world|epic|legend\w*|unforgettable|warriors?|gladiators?|destiny|glory|thrill\w*|nail-?biter|rollercoaster|edge of (your|their) seat|buckle up|david and goliath|heroes|heroic|for the ages)\b/i, 'is a trailer cliché'],
  [/\b(crush\w*|destroy\w*|humiliat\w*|thrash\w*|demolish\w*|embarrass\w*|chok(e|ed|ing)|bottled|hopeless|pathetic|useless|no match for|outclass\w*|no answers?)\b/i, 'is unkind to whoever lost'],
  [/[[\]<>*_#]|https?:/, 'has marks that can’t be read out'],
];
const GIVES = /\b(beat|beats|beaten|victor(y|ious)|triumph\w*|champions?|won (it|the match|it all)|wins? (it|the match|it all)|winners? of the match)\b/i;
const words = (line) => String(line).split(/\s+/).filter((w) => /[\p{L}\p{N}{]/u.test(w)).length;

/* Whether a script is this match's trailer: { ok, beats (put right where that changes nothing said), problems: [in words
   for whoever wrote it] }. */
export function checked(script, plot) {
  const problems = [];
  const wrong = (i, why) => problems.push(i == null ? why : `Beat ${i + 1}: ${why}.`);
  const given = script && Array.isArray(script.beats) ? script.beats : [];
  const byId = new Map(plot.facts.map((f) => [f.id, f]));
  const calls = new Map(plot.calls.map((c) => [c.id, c]));
  const beats = given.map((x) => {
    const who = x && x.who;
    if (who === 'umpire') return { who, call: String(x.call || '') };
    if (who === 'silence') return { who };
    return { who: 'narrator', line: String((x && x.line) || '').replace(/\s+/g, ' ').replace(/'/g, '’').trim(), facts: Array.isArray(x && x.facts) ? x.facts.map(String) : [], tone: TONES.includes(x && x.tone) ? x.tone : 'low' };
  });
  const [least, most] = LIMITS.beats;
  if (beats.length < least || beats.length > most) wrong(null, `It has ${beats.length} beats: keep to between ${least} and ${most}.`);

  const end = plot.over ? beats.findIndex((x) => x.who === 'umpire' && calls.get(x.call) && calls.get(x.call).last) : beats.length;
  let spoken = 0;
  let at = -1;
  const heard = new Set();
  beats.forEach((x, i) => {
    if (x.who === 'umpire') {
      const c = calls.get(x.call);
      if (!c) return wrong(i, `there is no call “${x.call}”`);
      if (heard.has(x.call)) wrong(i, 'that call has been used already');
      if (c.at < at) wrong(i, `“${c.words}” was called before the one you put ahead of it: keep the calls in the order given`);
      heard.add(x.call);
      at = Math.max(at, c.at);
      if (i && beats[i - 1].who === 'umpire') wrong(i, 'two calls run together: put a line or a silence between them');
      return undefined;
    }
    if (x.who === 'silence') {
      if (i === 0 || i === beats.length - 1) wrong(i, 'a silence belongs in the middle, just before the turn');
      return undefined;
    }
    if (!x.line) return wrong(i, 'it has no words');
    const n = words(x.line);
    spoken += n;
    if (n > LIMITS.line) wrong(i, `${n} words are too many for one line: ${LIMITS.line} at most, and most lines far fewer`);
    for (const [test, why] of KEEPS) { const m = x.line.match(test); if (m) wrong(i, `“${m[0]}” ${why}`); }
    const unknown = (x.line.match(/\{[^}]*\}?/g) || []).filter((p) => !placeholders(plot).includes(p));
    if (unknown.length) wrong(i, `${unknown[0]} isn’t one of the names you were given`);
    const missing = x.facts.filter((f) => !byId.has(f));
    if (missing.length) wrong(i, `there is no fact “${missing[0]}”`);
    const allowed = new Set(x.facts.flatMap((f) => (byId.get(f) ? byId.get(f).numbers : [])));
    const bad = numbersIn(x.line).filter((v) => !allowed.has(v));
    if (bad.length) wrong(i, `the number ${bad[0]} isn’t in the facts it names (${x.facts.join(', ') || 'none'}): name the fact it comes from, or leave it out`);
    if (/\bhours?\b/i.test(x.line) && plot.minutes < 60) wrong(i, `the match lasted ${plot.minutes} minutes, not an hour`);
    if (plot.secret && i < end && GIVES.test(x.line)) wrong(i, 'it gives the ending away: keep that for the umpire’s last call');
    return undefined;
  });
  const [few, many] = LIMITS.words;
  if (spoken < few || spoken > many) wrong(null, `The narrator says ${spoken} words in all: keep to between ${few} and ${many}.`);
  if (beats.length && beats[0].who !== 'narrator') wrong(0, 'open on the narrator');
  if (beats.filter((x) => x.who === 'silence').length > 1) wrong(null, 'One silence is enough.');
  if (plot.over) {
    if (end < 0) wrong(null, `End on the umpire’s last call (${plot.calls.find((c) => c.last).id}).`);
    else if (beats.length - end > 2 || (beats[end + 1] && beats[end + 1].who !== 'narrator')) wrong(null, 'After the umpire’s last call there is room for one line at most.');
  }
  const cuts = beats.filter((x) => x.who === 'umpire').length;
  const [low, high] = LIMITS.umpire;
  if (plot.calls.length && (cuts < low || cuts > high)) wrong(null, `It cuts to the umpire ${cuts} times: between ${low} and ${high}.`);
  if (!problems.length) {
    const cut = cutOf(beats, plot);
    if (cut.over > 0) wrong(null, `It runs about ${Math.ceil(cut.over / 1000)} seconds too long: cut a beat or shorten the lines.`);
  }
  return { ok: !problems.length, beats, problems };
}

// The names a line may use.
export function placeholders(plot) {
  return ['A', 'B'].flatMap((x) => (plot.sides[x].name ? [`{${x}}`, ...plot.sides[x].players.map((_, i) => `{${x}${i + 1}}`)] : []));
}

/* ---------- the cut ---------- */

const START = 1100; // the ground and the music alone
const END = 3600; // the last page
const APART = { 'narrator>narrator': 340, 'narrator>umpire': 260, 'umpire>narrator': 420, silence: 120 };
const SILENCE = 1500;
const HOLD = 1300; // the result on screen before the last line, or before the last page

// How long a line takes to say, in ms, where nobody has recorded it yet: slowly, with a breath at each stop.
export const saidIn = (line) => Math.round(420 + words(line) * 390 + (String(line).match(/[.…!?](?=\s)/g) || []).length * 380);
const calledIn = (text) => Math.round(500 + words(text) * 330);

/* When everything happens: { ms, music (seconds of the track), over (ms too long, 0 when it fits), parts: [{ at, ms, room
   (until the next), beat… }], end (the last page's start) }. What time is spare goes between the parts, most of it round
   the turn. seconds(beat): how long its recording lasts, where there is one. */
export function cutOf(beats, plot, seconds = () => null) {
  const calls = new Map(plot.calls.map((c) => [c.id, c]));
  const parts = beats.map((x) => {
    const real = seconds(x);
    if (x.who === 'umpire') { const c = calls.get(x.call); return { ...x, words: named(c.words, plot), say: c.say, board: c.board, point: c.at, last: c.last, ms: real ? real * 1000 : calledIn(named(c.words, plot)) }; }
    if (x.who === 'silence') return { ...x, ms: SILENCE };
    return { ...x, words: named(x.line, plot), ms: real ? real * 1000 : saidIn(named(x.line, plot)) };
  });
  const gaps = parts.map((p, i) => {
    const next = parts[i + 1];
    if (p.last) return HOLD;
    if (!next) return 700;
    return p.who === 'silence' || next.who === 'silence' ? APART.silence : APART[`${p.who}>${next.who}`] || 300;
  });
  const needs = START + parts.reduce((n, p, i) => n + p.ms + gaps[i], 0) + END;
  const music = LIMITS.music.find((n) => n * 1000 >= needs) || LIMITS.music[LIMITS.music.length - 1];
  const spare = Math.max(0, music * 1000 - needs);
  // a breath after every part, twice as long after a call and round a silence; the last page takes what is over that
  const weight = parts.map((p, i) => (p.who === 'umpire' || p.who === 'silence' || (parts[i + 1] && parts[i + 1].who === 'silence') ? 2 : 1));
  const each = Math.min(420, spare / Math.max(1, weight.reduce((n, w) => n + w, 0)));
  let at = START;
  const out = parts.map((p, i) => {
    const room = p.ms + gaps[i] + each * weight[i];
    const part = { ...p, at: Math.round(at), ms: Math.round(p.ms), room: Math.round(room) };
    at += room;
    return part;
  });
  return { ms: Math.max(music * 1000, Math.round(at + END)), music, over: Math.max(0, needs - music * 1000), parts: out, end: Math.round(at) };
}

/* What the studio draws of a trailer (studio/trailer.js), and what is heard with it: the parts as cutOf has them, and round
   them the scoreboard's names, in the match's own order, and the line of who led, point by point (above level is side
   0). day: as this iPhone writes it. */
export function trailerOf(match, plot, beats, { day = '', seconds } = {}) {
  const cut = cutOf(beats, plot, seconds);
  const line = statsOf(match).flow;
  const hi = Math.max(1, ...line);
  const lo = Math.min(-1, ...line);
  const s = stateOf(match);
  return { kind: 'trailer', day, title: plot.title, names: sideLabels(match.setup), winner: s.winner, final: board(s).sets, ms: cut.ms, end: cut.end, music: cut.music, parts: cut.parts, flow: { line, zero: hi / (hi - lo), step: 1 / (hi - lo) } };
}

/* What is heard with it, for the studio to mix (studio/film.js): each part's recordings at its moment, and the silence.
   recording(part): what plays for it, one after another, or nothing where nobody has recorded it. */
export const cuesOf = (content, recording) => content.parts.map((p) => ({ at: p.at / 1000, ms: p.ms, hush: p.who === 'silence', data: p.who === 'silence' ? [] : recording(p) || [] }));

/* How each tone is asked of the voice: its delivery in brackets, which is heard and never said, as the umpire's calls have
   theirs; and the narrator is always The Tennis Broker, low and slow, the cinema's voice rather than the chair's. */
const HOW = { low: '[low, slow, cinematic]', building: '[building, intense]', hushed: '[hushed, close, slow]', struck: '[struck, deliberate]', warm: '[warm, proud, slow]', wry: '[dry, amused, slow]' };
export const deliveryOf = (beat, plot) => `${HOW[beat.tone] || HOW.low} ${named(beat.line, plot)}`;

// What tells one telling of a match from another, so that each can be asked for in its turn.
export const seedOf = (plot, turn = 0) => fnv(`${plot.id}:${turn}`);
