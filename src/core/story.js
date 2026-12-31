/* What a match's story is, for the narrator of its reel (Francisco, 25 December 2026: an assessment of the match "narrated
   on the reel"; "More like trailer highlights, that example is too robotic"; "It just needs a framework built so that it can
   use that every time").

     plotOf      what happened, from the points alone: the kind of story it was, the facts there are to say, and the calls
                 the umpire made that tell it. No name in it and nothing the Watch measured: a side is {A} (whoever won)
                 or {B}
     checked     whether the narrator's lines tell the truth: every number is one of the match's, nothing is said that a
                 scoreboard can't know, the ending is kept back, and none is a line any match could have

   A narrator's line belongs to a page of the reel (reel.js), goes over what that page shows, and is
   { slot: the page's, line, tone: how it is said }. All of a reel's are one telling, each following the last (Francisco, 26
   December 2026, of lines that each stood by itself: "there's no continuity whatsoever… The reel is supposed to tell a
   story"). They are an AI's (brief.js), or the app's own (telling.js), under the same check. */
import { announce, opening, say, whoFor } from './calls.js';
import { formatWords, isOver, isPair, playNames, sideNames, stateOf, wayOf, winnerOf } from './match.js';
import { fnv, lineId } from './lines.js';
import { chanceOf } from './odds.js';
import { factsIn, untrue } from './conditions.js';
import { board, fromLove, isDecider, point } from './score.js';
import { long, statsOf } from './stats.js';
import { styleOf } from './styles.js';

const other = (side) => 1 - side;
const SETS = ['first set', 'second set', 'final set'];

/* ---------- what happened ---------- */

/* The kinds of story, the first that fits being the match's own. title: what it is called, where whoever writes gives it no name of its
   own. secret: whether the ending is kept for the umpire's last call. how: where a telling of it could start. */
export const ARCS = {
  unfinished: { title: 'To Be Continued', secret: false, how: 'It was stopped before anyone won. Build it as if it were heading for a finish, then leave it open. The story is that it isn’t over.' },
  retired: { title: 'Cut Short', secret: false, how: 'It was cut short: {B} couldn’t go on, so {A} won it. Nobody is beaten by that, and nobody knows how it would have gone. Tell what was played, be kind about the rest, and never guess why.' },
  escape: { title: 'The Escape', secret: true, how: 'Whoever won was a point from losing it. Everything leads to that one point. Go quiet there, then turn.' },
  comeback: { title: 'The Comeback', secret: true, how: 'Whoever won lost the first set. Make the first half sound finished, then turn it.' },
  rematch: { title: 'The Rematch', secret: true, how: 'These sides have met before and {B} kept winning. Set up the past first, then let this one break it.' },
  decider: { title: 'The Decider', secret: true, how: 'It went to the very end, neither side able to shake the other off. It is about how little there was between them.' },
  turnaround: { title: 'The Turnaround', secret: true, how: 'In one set {B} were well ahead and {A} came back to win it. That set is the story.' },
  margins: { title: 'Fine Margins', secret: true, how: 'Straight sets that were far closer than they sound. The score says one thing, the points another.' },
  deceptive: { title: 'Closer Than It Looks', secret: false, how: 'The score says it was one-sided, and game by game it wasn’t: {B} was in most of them. The story is the distance between the two: what it looks like, and what it was.' },
  wall: { title: 'The Wall', secret: false, how: '{A} never lost a service game. It is about something that would not break.' },
  runaway: { title: 'The Runaway', secret: false, how: 'It was one-sided and quick. Keep it short, sure of itself and generous to {B}. It is about form, never about how badly anyone lost.' },
  control: { title: 'In Control', secret: false, how: '{A} won it without a crisis. Find the one passage of play that decided it and build to that.' },
};
// How a line is said, within its style (styles.js how): plainly, building, stiller than the rest, struck like a bell, warmly, wryly.
export const TONES = ['plain', 'building', 'still', 'struck', 'warm', 'wry'];

/* The match again from its first point: the score before each (states[i] after i points), what each point did, and each
   game { side, set, before, after, at }. */
function replay(match) {
  let s = fromLove(match);
  const states = [s];
  const events = [];
  const games = [];
  let from = 0;
  [...match.won].forEach((ch, i) => {
    const before = s;
    const next = point(s, Number(ch));
    s = next.state;
    states.push(s);
    events.push(next.events);
    if (next.events.some((e) => e.type === 'game')) {
      const after = before.games.slice();
      after[Number(ch)]++;
      games.push({ side: Number(ch), set: before.sets.length, before: before.games.slice(), after, at: i + 1, tiebreak: before.tiebreak, unseen: (match.filled || '').slice(from, i + 1).includes('1') });
      from = i + 1;
    }
  });
  return { states, events, games };
}

// The most games in a row won by a side within one set, all of them seen: { games, set, from, to, at }, or null.
function streakOf(games, side) {
  let best = null;
  let from = null;
  let n = 0;
  let last = null;
  for (const g of games) {
    if (g.unseen) last = null;
    if (g.unseen || (g.tiebreak && g.tiebreak.match)) continue;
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
  const before = matches.filter((m) => m.id < match.id && m.setup.kind === match.setup.kind && winnerOf(m) != null).sort((x, y) => (x.id < y.id ? 1 : -1));
  for (const m of before) {
    const them = [0, 1].map((side) => names(m.setup, side));
    if (!all(m.setup, 0) || !all(m.setup, 1) || !(them.includes(a) && them.includes(b))) continue;
    const side = them[winnerOf(m)] === a ? 0 : 1;
    won[side]++;
    if (side === winner) run = false; else if (run) lost++;
  }
  return won[0] + won[1] ? { met: won[0] + won[1], won, lost } : null;
}

/* The plot, or null for a match too short to have one (under two games):
     id, arc, title, secret, over, a: the side {A} is, sets: [{ side: whoever won it, own: its score, theirs first, tiebreak }]
     sides    { A, B }: { name: as the narrator says it, or '' where none is typed, many: whether it takes a plural verb,
              call: 'you' or 'they' for a side with no name, players: { '{A1}': 'Priya', … } in doubles }
     retired  whether it was cut short, {B} not able to go on: over is false then, and {A} is still whoever won
     facts    [{ id, text, numbers }]: all there is to say, each with the numbers it lets a line use
     calls    [{ id, kind, words, say, when, at, board, last }]: what the umpire can be heard to say, in the order it was called
       past     how these sides had met before: { met, won: [side 0's, side 1's] }, or null
     turn     what it turned on (below), or null
     changes, slowest, dropped   how often the lead changed, how many minutes the longest game took, and whether anyone lost
              a service game
   minutes, points, lost (how many of their last matches in a row {A} had lost to {B}), gap (points between them)
   matches: the others iPhone keeps, for how the same sides have met before. heard(words): whether a sentence with a name in it is recorded (lines.js). scene:
   when it was played and in what weather (conditions.js), or null, and is `scene` in the plot too. */
export function plotOf(match, { matches = [], heard = () => false, scene = null } = {}) {
  const stats = statsOf(match);
  if (!stats || !isOver(match)) return null;
  const { states, events, games } = replay(match);
  const end = states[states.length - 1];
  // a match tie-break on its own is one game, and a match
  if (games.length < 2 && !end.over) return null;
  const over = end.over;
  const retired = !over && winnerOf(match) != null;
  const a = over ? end.winner : retired ? winnerOf(match) : 0;
  const b = other(a);
  const typed = sideNames(match.setup);
  const doubles = match.setup.kind === 'doubles';
  const sideOf = (side) => ({
    name: typed[side].replace(' & ', ' and '), many: !typed[side] || typed[side].includes(' & '), call: side === 0 ? 'you' : 'they',
    players: isPair(match.setup, side) ? playNames(match.setup)[side].slice() : [],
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
  if (retired) fact('retired', `${B} couldn’t go on, so ${A} won it as it stood. Nobody said why`, []);
  if (stats.unseen) fact('unseen', `${stats.unseen} ${stats.unseen === 1 ? 'game was' : 'games were'} put in afterwards, with no points counted for ${stats.unseen === 1 ? 'it' : 'them'}`, [stats.unseen]);
  factsIn(scene).forEach((f) => fact(f.id, f.text, f.numbers));
  fact('points', `${played} points were played`, [played]);
  const apart = Math.abs(points[0] - points[1]);
  fact('margin', stats.unseen ? `of the points that were counted, ${A} won ${points[a]} and ${B} won ${points[b]}` : apart ? `${A} won ${pts(points[a])} and ${B} won ${points[b]}: ${pts(apart)} between them` : `both sides won ${pts(points[a])}: not one between them`, [points[a], points[b], ...(stats.unseen ? [] : apart ? [apart] : [0, 1])]);
  if (over && !stats.unseen && points[a] < points[b]) fact('fewer', `${A} won the match but fewer points than ${B}, by ${apart}`, [apart]);
  const won = end.sets.map((x) => { const g = x.match ? x.tiebreak : x.games; return { g, match: x.match, side: g[0] > g[1] ? 0 : 1, tiebreak: !x.match && !!x.tiebreak }; });
  won.forEach((x, i) => {
    const which = match.setup.format.sets === 1 ? 'the set' : `the ${SETS[i]}`;
    const what = x.match ? `the match tie-break, ${won.length > 1 ? 'played instead of a final set' : 'which was all of the match'}, first to 10 points` : which;
    fact(`set${i + 1}`, `${n(x.side)} won ${what}, ${score(x.g, x.side)}${x.tiebreak ? ', on a tie-break' : ''}`, [...x.g, 1, i + 1, ...(x.match ? [10] : x.tiebreak ? [2 * Math.min(...x.g)] : [])]);
  });
  const lostFirst = over && won.length > 1 && won[0].side === b;
  const sets = end.sets.filter((x) => !x.match);
  const ties = sets.filter((x) => x.tiebreak).length;
  const { games: to } = match.setup.format;
  // played on by other rules than it began with
  const [first, then] = [match.earlier ? match.earlier[0].format : match.setup.format, match.setup.format].map((f) => formatWords(f).split(' · ')[0].toLowerCase());
  if (first !== then) fact('format', `it began as ${first === 'best of three' ? 'the best of three' : first}, and they agreed to play on as ${then === 'best of three' ? 'the best of three' : then}`, [1, 3]);
  else if (to === 8) fact('format', 'it was a pro set: one set, to 8 games', [1, 8]);
  else if (to === 4) fact('format', `${match.setup.format.sets === 1 ? 'it was a short set' : 'the sets were short ones'}, to 4 games`, [4]);
  if (over && sets.length) fact('shape', `it went to ${sets.length} ${sets.length === 1 ? 'set' : 'sets'}${end.sets.length > sets.length ? ' and a match tie-break' : ''}${ties ? `; ${ties} ${ties === 1 ? 'was' : 'were'} on a tie-break` : ''}`, [sets.length, ties].filter(Boolean));
  if (lostFirst) fact('setdown', `${A} lost the first set and still won the match`, [1]);

  // the points on which it would have been over
  const over1 = (i, side) => point(states[i], side).events.some((e) => e.type === 'match');
  const saved = [];
  const needed = [];
  for (let i = 0; i < match.won.length; i++) {
    if (stats.adrift[i]) continue;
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
  // how near {B} came without ever having a match point: the fewest points they were from winning it, and where
  if (over && !saved.length) {
    const from = (i) => { let s = states[i]; let k = 0; while (!s.over && k < 4) { s = point(s, b).state; k++; } return s.over && s.winner === b ? k : 9; };
    let near = { k: 9, i: 0 };
    for (let i = 0; i < match.won.length; i++) { if (stats.adrift[i]) continue; const k = from(i); if (k < near.k) near = { k, i }; }
    if (near.k <= 4) {
      const s = states[near.i];
      const serving = s.tiebreak ? '' : `, ${n(s.server)} serving`;
      fact('near', `${B} never had a match point, and came nearest to winning ${where(near.i)}${serving}: ${near.k === 4 && !s.tiebreak ? 'one game' : pts(near.k)} from the match (${A === '{A}' ? '{A}’s' : 'the winners’'} score first)`, [near.k, 1, ...(s.tiebreak ? [s.points[a], s.points[b]] : [s.games[a], s.games[b]])]);
    }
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
  if (stats.run.points >= 6) {
    const { side, points: many, from } = stats.run;
    const [first, last] = [from, from + many - 1].map((i) => stats.list.findIndex((g) => i >= g.from && i < g.to) + 1);
    // a match stopped in the middle of a game has points in none
    const during = !first ? '' : last > first ? `, from game ${first} into game ${last}` : last ? `, all in game ${first}` : `, from game ${first} on`;
    fact('run', `${n(side)} won ${many} points in a row${during}`, [many]);
  }
  if (breaks.of[a] + breaks.of[b]) {
    fact('breaks', `${stats.unseen ? 'of the ' : ''}break points${stats.unseen ? ' that were counted' : ''}: ${A} won ${breaks.won[a]} of ${breaks.of[a]}, ${B} won ${breaks.won[b]} of ${breaks.of[b]}`, [breaks.won[a], breaks.of[a], breaks.won[b], breaks.of[b], ...(breaks.of[b] ? [] : [1])]);
  }
  const held = (side) => !stats.unseen && stats.held.of[side] > 2 && stats.held.won[side] === stats.held.of[side];
  if (held(a)) fact('held', `${A} held serve every time, all ${stats.held.of[a]} service games${breaks.of[b] ? `, saving ${breaks.of[b]} break ${breaks.of[b] === 1 ? 'point' : 'points'}` : ', without facing a break point'}`, [stats.held.of[a], breaks.of[b], ...(breaks.of[b] ? [] : [1])]);
  if (doubles && !held(a) && !stats.unseen) {
    stats.players.forEach((p) => {
      if (p.held.of > 2 && p.held.won === p.held.of) fact(`held${p.side === a ? 'A' : 'B'}${p.i + 1}`, `{${p.side === a ? 'A' : 'B'}${p.i + 1}} held serve every time, all ${p.held.of} of their own service games`, [p.held.of]);
    });
  }
  if (serve.of.every((x) => x >= 20)) {
    const share = [a, b].map((side) => Math.round((serve.won[side] / serve.of[side]) * 100));
    fact('serve', `on serve ${A} won ${share[0]}% of points and ${B} won ${share[1]}%`, share);
  }
  if (stats.tapped[0] && stats.tapped[1]) {
    const { missed, doubles: twice } = stats;
    fact('faults', `faults: ${A} missed ${missed[a]} serves, with ${twice[a]} double ${twice[a] === 1 ? 'fault' : 'faults'}; ${B} missed ${missed[b]}, with ${twice[b]}`, [...missed, ...twice]);
  }
  if (stats.shots) {
    const { aces, winners } = stats.shots;
    fact('shots', `won outright: ${A} hit ${aces[a]} ${aces[a] === 1 ? 'ace' : 'aces'} and ${winners[a]} other ${winners[a] === 1 ? 'winner' : 'winners'}, ${B} ${aces[b]} and ${winners[b]}`, [...aces, ...winners]);
  }
  const past = pastOf(match, matches, a);
  if (past && over) {
    fact('past', `these sides have met ${past.met} ${past.met === 1 ? 'time' : 'times'} before on this iPhone: ${A} won ${past.won[a]} and ${B} won ${past.won[b]}${past.lost > 1 ? `; ${B} had won the last ${past.lost}` : ''}. With this one ${A} ${sides.A.many ? 'have' : 'has'} won ${past.won[a] + 1}`, [past.met, past.met + 1, past.won[a] + 1, past.won[a], past.won[b], past.lost, ...(past.won[a] && past.won[b] ? [] : [1])]);
    if (!past.won[a]) fact('firstwin', `it is the first time ${A} ${sides.A.many ? 'have' : 'has'} beaten ${B === '{B}' ? '{B}' : 'them'}`, [1]);
  }

  const lostGames = won.reduce((k, x) => k + (x.match ? 0 : x.g[b]), 0);
  const turn = turnIn({ match, stats, states, a, over, saved, back, run });
  const { deuce } = stats;
  const counted = stats.list.filter((g) => !g.unseen).length;
  if (deuce[0] + deuce[1]) fact('deuces', `${deuce[0] + deuce[1]} of ${stats.unseen ? `the ${counted} games that were counted` : `${counted} games`} went to deuce: ${A} won ${deuce[a]} of them, ${B} won ${deuce[b]}`, [deuce[0] + deuce[1], counted, ...deuce]);
  // where each side's lead in points was greatest: the last time it stood there, which is where it began to go
  const most = (side) => {
    const k = stats.lead.most[side];
    const i = k ? stats.flow.findLastIndex((by) => (side === 0 ? by : -by) === k) : -1;
    if (i <= 0 || i >= states.length || states[i].over) return '';
    const s = states[i];
    return !s.sets.length && !s.tiebreak && s.games[0] + s.games[1] === 0 ? ' (in the first game)' : ` (last ${where(i)})`;
  };
  // when the lead changed hands: told only "3 times", an AI put all three before a moment two of them came after
  const changed = () => {
    const at = (stats.lead.at || []).filter((i) => i > 0 && i < states.length);
    if (at.length < 2 || at.length !== stats.lead.changes) return '';
    const part = (i) => { const s = states[i]; return s.tiebreak && s.tiebreak.match ? 'the match tie-break' : match.setup.format.sets === 1 ? '' : `the ${SETS[s.sets.length]}`; };
    const parts = at.map(part);
    if (parts.some((x) => !x)) return '';
    const said = [...new Set(parts)].map((x) => { const n = parts.filter((y) => y === x).length; return `${n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`} in ${x}`; });
    return ` (${said.join(', ')})`;
  };
  const firstIs = A === '{A}' ? ' Scores are {A}’s first' : '';
  if (!stats.unseen) fact('lead', stats.ahead === 1 ? `${A} led from the first point to the last` : `the lead in points changed hands ${stats.lead.changes} ${stats.lead.changes === 1 ? 'time' : 'times'}${changed()}; ${A} was at most ${pts(stats.lead.most[a])} ahead${most(a)}, ${B} at most ${stats.lead.most[b]}${most(b)}.${most(a) || most(b) ? firstIs : ''}`, [1, stats.lead.changes, ...stats.lead.most, ...[a, b].flatMap((side) => numbersIn(most(side))), ...numbersIn(changed())]);

  const arc = retired ? 'retired' : !over ? 'unfinished'
    : saved.length ? 'escape'
    : past && past.lost >= 2 ? 'rematch'
    : lostFirst ? 'comeback'
    : won.length === 3 || won[won.length - 1].tiebreak && won.length === 1 ? 'decider'
    : back && back.from[1] - back.from[0] >= 3 ? 'turnaround'
    : !stats.unseen && (apart * 14 <= played || (won.some((x) => x.tiebreak) && apart * 9 <= played)) ? 'margins'
    : lostGames <= 2.5 * won.length && ((deuce[0] + deuce[1]) * 2 >= stats.list.length || breaks.of[b] >= 5) ? 'deceptive'
    : held(a) ? 'wall'
    : lostGames <= 2.5 * won.length ? 'runaway'
    : 'control';

  return {
    id: match.id, a, sets: won.map((x) => ({ side: x.side, own: [x.g[x.side], x.g[other(x.side)]], tiebreak: x.match || x.tiebreak })), arc, scene, title: ARCS[arc].title, secret: ARCS[arc].secret, over, retired, sides, minutes, points: played, facts,
    calls: callsOf(match, { states, events, games, a, heard, saved, back, run, theirs, over, stats, turn }),
    gap: apart, doubles, lost: past ? past.lost : 0, past: past && { met: past.met, won: past.won }, turn,
    changes: stats.lead.changes, slowest: stats.game ? Math.round(stats.game.seconds / 60) : 0, dropped: stats.held.won.some((x, i) => x < stats.held.of[i]),
  };
}

/* What a match turned on: the game that moved it most towards whoever won, by how likely each side was to win before and after
   (odds.js), and the point in it that did.
     { kind, side: whose moment it was, set: 0 to 2 or 'match', at: how many points had been played, games: the games then, from:
       the score then, to: what it became, next: the games it made it, else: those it would have, won: the set as it ended there }
   Every score is that side's own first, but a game's points, which are the server's first as the umpire calls them: `mine` is which
   of the two in `from` is theirs, 0 or 1.
     'saved'  a match point saved, the last of `count`     'held'  a break point saved     'broke'  the other side's serve broken
     'tie'    a tie-break, from where it looked worst       'back'  a set won from well behind   'games'  `count` in a row, from level or behind
   The start of a match is none of these: Francisco, 26 December 2026, of "3 games in a row" from 0–0: "The turning point section
   also doesn't seem to be working properly". */
function turnIn({ match, stats, states, a, over, saved, back, run }) {
  const own = (pair, side) => [pair[side], pair[other(side)]];
  const setAt = (s) => (s.tiebreak && s.tiebreak.match ? 'match' : s.sets.length);
  const shown = (s, side) => own(board(s).points.map((x) => x || '40'), side);
  if (saved.length) {
    const at = saved[saved.length - 1];
    const s = states[at];
    return { kind: 'saved', side: a, set: setAt(s), tie: !!s.tiebreak && !s.tiebreak.match, at, games: s.tiebreak ? null : own(s.games, a), from: s.tiebreak ? own(s.points, a) : shown(s, s.server), mine: s.tiebreak || s.server === a ? 0 : 1, count: saved.length };
  }
  if (back && (back.from[1] - back.from[0] >= 3 || back.from[1] >= 4)) return { kind: 'back', side: a, set: back.set, from: back.from, mine: 0, to: back.to };
  if (over && run && run.games >= 4) {
    const from = own(run.from, a);
    if (from[0] <= from[1] && from[0] + from[1] >= 3) return { kind: 'games', side: a, set: run.set, from, mine: 0, count: run.games };
  }
  const chance = (i, side) => { const c = chanceOf(states[i]); return side ? 1 - c : c; };
  let best = null;
  stats.list.forEach((g, n) => {
    if (g.unseen || (over && g.side !== a)) return;
    // a tie-break at four all of a set that then went on to six decided nothing but a game
    if (g.tiebreak && states[g.to].sets.length === states[g.from].sets.length) return;
    const points = Array.from({ length: g.to - g.from }, (_, i) => g.from + i);
    const worst = (list) => list.reduce((x, i) => (chance(i, g.side) <= chance(x, g.side) ? i : x));
    // where a tie-break begins isn't where it turned
    const low = worst(g.tiebreak ? points.slice(1) : points);
    /* The last game is a page of its own (reel.js, last), unless it nearly went the other way: whoever won it less likely to
       than not, and less likely than at any time before it. A deciding tie-break always moves a match most, being all of a
       set, and looks worst after its first point lost; Francisco, 28 December 2026, of a reel whose turning point was 0–1 in
       a match tie-break won 10–8, after a set lost and a second won from 4–5: "I'm not sure the story is being told correctly". */
    if (over && n === stats.list.length - 1) {
      const before = Math.min(...Array.from({ length: g.from + 1 }, (_, i) => chance(i, g.side)));
      if (chance(low, g.side) >= 0.5 || (g.from > 0 && chance(low, g.side) >= before)) return;
    }
    let at = low;
    let kind = 'tie';
    if (!g.tiebreak) {
      const faced = points.filter((i) => point(states[i], other(g.side)).events.some((e) => e.type === 'game'));
      if (g.server === g.side && !faced.length) return;
      kind = g.server === g.side ? 'held' : 'broke';
      at = kind === 'held' ? worst(faced) : g.to - 1;
    }
    const swing = chance(g.to, g.side) - chance(kind === 'held' ? at : low, g.side);
    if (!best || swing > best.swing) best = { g, kind, at, swing };
  });
  if (!best) return null;
  const { g, kind, at } = best;
  const s = states[at];
  const won = states[g.to].sets.length > s.sets.length ? states[g.to].sets[s.sets.length] : null;
  const before = own(g.before, g.side);
  return {
    kind, side: g.side, set: setAt(s), tie: g.tiebreak === 'set', at, games: g.tiebreak ? null : before,
    from: g.tiebreak ? own(s.points, g.side) : shown(s, s.server), mine: kind === 'broke' ? 1 : 0, decider: isDecider(s),
    ...(g.tiebreak ? { to: own(won.tiebreak, g.side) } : { next: [before[0] + 1, before[1]], else: [before[0], before[1] + 1] }),
    won: won && own(won.match ? won.tiebreak : won.games, g.side),
  };
}

/* What the umpire can be heard saying: a sentence of each call that mattered, as it was called, at most ten of them, and how it began. One
   with a name in it is that way only where it was recorded for the match; else it is said without. */
function callsOf(match, { states, events, games, a, heard, saved, back, run, theirs, over, stats, turn }) {
  const b = other(a);
  const typed = sideNames(match.setup);
  const who = whoFor([0, 1].map((side) => (typed[side] ? (side === a ? '{A}' : '{B}') : '')), typed.map((n) => n.includes(' & ')));
  const real = (words) => words.replace('{A}', typed[a]).replace('{B}', typed[b]);
  const made = (call, i) => {
    const plain = call(whoFor(['', '']), 0);
    return call(who, wayOf(match, states[i])).map((l, n) => (!l.own ? l : heard(real(l.words)) ? { words: l.words, say: [lineId(real(l.words))] } : plain[n]));
  };
  const found = [];
  const add = (kind, at, worth, when, line, last = false) => {
    if (!line || !line.say.length) return;
    // of two calls in the same words, the later one matters more
    const same = kind === 'turn' ? -1 : found.findIndex((x) => x.words === line.words && x.kind !== 'turn');
    if (same >= 0 && found[same].at < at) found.splice(same, 1); else if (same >= 0) return;
    const s = board(states[at]);
    // the scoreboard keeps the match's own order throughout: with whoever won on top it would give the ending away
    found.push({ kind, at, worth, when, words: line.words, say: line.say, last, board: { sets: s.sets, games: s.games, points: s.over ? null : s.points, server: s.over ? null : s.server } });
  };
  const after = (i) => made((w, way) => announce(states[i], events[i - 1], w, { ends: false, way }), i);
  const now = (i) => made((w, way) => say(states[i], w, way), i)[0];
  const side = (x) => (typed[x] ? (x === a ? '{A}' : '{B}') : x === 0 ? 'you' : 'they');

  // how it began: "Play.", or "Ready? Play."
  add('play', 0, 95, 'the start', opening(states[0], null, wayOf(match, states[0])).filter((l) => /^play/.test(l.say[0])).pop());
  if (over) add('end', states.length - 1, 100, 'the end of the match: who won it', after(states.length - 1)[0], true);
  // the last of them is the one it turned on, so it is the one that has to be heard; one that came straight after another was
  // saved is a match point still
  const nth = (n) => saved.length - 1 - n;
  saved.forEach((i, n) => add('matchpoint', i, 90 - nth(n), `just before a match point for ${side(b)}`, now(i)));
  saved.forEach((i, n) => { if (i + 1 < states.length - 1) add('saved', i + 1, 40 - nth(n), 'just after it was saved', now(i + 1)); });
  if (turn && turn.kind !== 'saved' && turn.at) add('turn', turn.at, 92, 'at the turning point', now(turn.at));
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
    const tally = after(g.at)[1]; // "Ana leads four games to two."
    if (back && g.set === back.set && g.after[a] === back.from[0] && g.after[b] === back.from[1]) add('ahead', g.at, 75, `${side(b)} are furthest ahead in that set`, tally);
    if (theirs && theirs.games >= 4 && g.at === theirs.at) add('theirs', g.at, 58, `${side(b)} have won ${theirs.games} games in a row`, tally);
    if (run && run.games >= 3 && g.at === run.at) add('streak', g.at, 55, `${side(a)} have won ${run.games} games in a row`, tally);
  });
  if (stats.game && stats.game.points >= 10) {
    const g = games.find((x) => x.set === stats.game.set && x.before[0] === stats.game.score[0] && x.before[1] === stats.game.score[1]);
    const from = g.at - stats.game.points;
    for (let i = from + 6; i < g.at; i++) if (states[i].points[0] === states[i].points[1]) { add('longest', i, 45, 'in the longest game', now(i)); break; }
  }
  if (over && stats.list[stats.list.length - 1].unseen) return pickedOf();
  if (over) add('lastpoint', states.length - 2, 50, `just before the last point, match point for ${side(a)}`, now(states.length - 2));
  else {
    const i = states.length - 1;
    add('stood', i, 70, 'where it stood when play stopped', now(i));
    const g = games.filter((x) => !events[x.at - 1].some((e) => e.type === 'set')).pop();
    if (g && g.at !== i) add('game', g.at, 60, 'the last game to finish', after(g.at)[1]);
  }
  return pickedOf();
  // in the order they were called; of those made at once, the set, then the sets, then the tie-break to come
  function pickedOf() {
    const turnOf = (x) => ['setA', 'setB', 'level', 'tiebreak'].indexOf(x.kind);
    return found.sort((x, y) => y.worth - x.worth).slice(0, 11).sort((x, y) => x.at - y.at || turnOf(x) - turnOf(y))
      .map(({ worth, ...c }, i) => ({ id: `call${i + 1}`, ...c }));
  }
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

export const LIMITS = { line: 16, most: 22 }; // words: in a line at most, and what a page has no room for
// How many are said in all, at most, over so many lines: about ten each, so that some are very short.
/* Twelve a line (ten until 28 December 2026): at ten, every line of six tellings by an AI was two facts squeezed into one
   with a semicolon, and none had room to say when a thing happened. */
export const wordsFor = (lines) => 8 + lines * 12;

const UNITS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const ALIKE = { love: 0, twice: 2, double: 2, both: 2, pair: 2, dozen: 12, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10 };
// said with no number meant
const IDIOMS = /\b(second best|second thoughts|second look|one way|one direction|one umpire|one half|both halves|love[–-]all|first ball|counts? twice|think twice|no one|one court|one hand|(the |just the )?(last|next|same|hard) one|the one after|one more|one last|one by one|one thing|one side|the other one|this one|that one|which one|every one|one another|(two|both) (pairs|players|sides|teams)|(second|third) (set|serve|chance)|final set|first set|in love|love[ds]?|all four|four players|four friends)\b/g;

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

// What a line can't have in it. The first of them, whatever else is right about it; the rest are asked to be put right.
export const NEVER = [
  [/\b(aces?|forehands?|backhands?|volleys?|smash(es)?|lobs?|drop shots?|rall(y|ies)|down the line|cross-?court|net cord|baseline|passing shots?|shots?|footwork)\b/i, 'says how a point was played, which the score doesn’t show'],
  [/\b(crowds?|spectators?|sweat|tired|exhausted|legs|lungs|injur\w+|nerves?|nervous|hearts?|tears|smil\w+|scream\w*|shout\w*|roar\w*)\b/i, 'says something nobody measured'],
  [/\b(he|she|him|her|his|hers|himself|herself)\b/i, 'says he or she: use the names, or “they”'],
  [/\b(night|nights|tonight|midnight|dawn|dusk)\b/i, 'gives a time of day'],
  [/\b(crush\w*|destroy\w*|humiliat\w*|thrash\w*|demolish\w*|embarrass\w*|chok(e|ed|ing)|bottled|hopeless|pathetic|useless|no match for|outclass\w*|no answers?)\b/i, 'is unkind to whoever lost'],
  [/[[\]<>*_#]|https?:/, 'has marks that can’t be read out'],
];
// What can't be heard: asked to be put right, as a stock phrase is.
const UNHEARD = [/[;:]/, 'has a mark nobody can hear: make it two sentences, or join them with a word'];
export const STOCK = [
  [/\b(in a world|epic|legend\w*|unforgettable|warriors?|gladiators?|destiny|glory|thrill\w*|nail-?biter|rollercoaster|edge of (your|their) seat|buckle up|david and goliath|heroes|heroic|for the ages)\b/i, 'is a trailer cliché'],
  [/\b(what a match|what a (game|finish|set)|this is it|here we go|there it is|let’s have it|this is why we play|game on|the rest is history|momentum|when it matter(s|ed) most|numbers don’t lie|(tell|tells|told) (the|a|its own) story|moment of truth)\b/i, 'could be said of any match'],
];
const GIVES = /\b(beat|beats|beaten|victor(y|ious)|triumph\w*|champions?|won (it|the match|it all)|wins? (it|the match|it all)|winners? of the match)\b/i;
const words = (line) => String(line).split(/\s+/).filter((w) => /[\p{L}\p{N}{]/u.test(w)).length;
const tidied = (t) => String(t || '').replace(/\s+/g, ' ').replace(/'/g, '’').trim();

/* Whether lines are this match's: { ok, lines (put right where that changes nothing said), problems: [in words for whoever wrote
   them], wrong: the slots of those that can't be used at all, being untrue, unkind or too long to be shown }. slots: the pages'
   that need one, in the order they are heard (reel.js slotsOf); whatever is before 'after' is before the umpire's last call.
   known: every number there is to say (brief.js, telling.js). */
export function checked(script, plot, slots, known) {
  const problems = [];
  const wrong = new Set();
  const given = script && Array.isArray(script.lines) ? script.lines : [];
  const all = given.filter((x) => x && slots.includes(x.slot)).map((x) => ({ slot: x.slot, line: tidied(x.line), tone: TONES.includes(x.tone) ? x.tone : 'plain' }))
    .sort((x, y) => slots.indexOf(x.slot) - slots.indexOf(y.slot));
  let spoken = 0;
  const heard = new Set();
  const said = new Set();
  all.forEach((x) => {
    const amiss = (why, never) => { problems.push(`${x.slot}: ${why}.`); if (never) wrong.add(x.slot); };
    if (heard.has(x.slot)) amiss('it has two lines: keep one', true);
    heard.add(x.slot);
    if (!x.line) { amiss('it has no words', true); return; }
    const own = x.line.toLowerCase();
    if (said.has(own)) amiss('another page says the same', true);
    said.add(own);
    const n = words(x.line);
    spoken += n;
    if (n > LIMITS.line) amiss(`${n} words are too many for one line: ${LIMITS.line} at most`, n > LIMITS.most);
    for (const [test, why] of NEVER) { const m = x.line.match(test); if (m) amiss(`“${m[0]}” ${why}`, true); }
    const wrongly = untrue(x.line, plot.scene);
    if (wrongly) amiss(`“${wrongly.said}” ${wrongly.why}`, true);
    for (const [test, why] of STOCK) { const m = x.line.match(test); if (m) amiss(`“${m[0]}” ${why}`); }
    if (UNHEARD[0].test(x.line)) amiss(`it ${UNHEARD[1]}`);
    const unknown = (x.line.match(/\{[^}]*\}?/g) || []).filter((p) => !placeholders(plot).includes(p));
    if (unknown.length) amiss(`${unknown[0]} isn’t one of the names you were given`, true);
    const bad = numbersIn(x.line).filter((v) => !known.has(v));
    if (bad.length) amiss(`${bad[0]} isn’t a number from this match: use one you were given, or leave it out`, true);
    if (/\bhours?\b/i.test(x.line) && plot.minutes < 60) amiss(`the match lasted ${plot.minutes} minutes, not an hour`, true);
    // how near a side came ("three points from victory") is the story, and says nothing of who won
    if (plot.secret && x.slot !== 'after' && GIVES.test(x.line.replace(/\b((from|short of|away from) victory|(points?|games?) of victory)\b/gi, ''))) amiss('it gives the ending away: keep that for the umpire’s last call', true);
  });
  const without = slots.filter((id) => !heard.has(id));
  if (without.length) problems.push(`There is no line for ${without.join(', ')}.`);
  const most = wordsFor(slots.length);
  if (spoken > most) problems.push(`The narrator says ${spoken} words in all: keep to ${most} at most.`);
  return { ok: !problems.length, lines: all, problems, wrong: [...wrong] };
}
// A story's own name, as it is shown at the result: the kind of story's, where it was given none that fits.
export const titleOf = (title, plot) => { const t = tidied(title).replace(/[.!]+$/, ''); return t && words(t) <= 5 && t.length <= 32 && !untrue(t, plot.scene) && ![...NEVER, ...STOCK].some(([test]) => test.test(t)) && !/[{}]/.test(t) ? t : plot.title; };

// The names a line may use.
export function placeholders(plot) {
  return ['A', 'B'].flatMap((x) => (plot.sides[x].name ? [`{${x}}`, ...plot.sides[x].players.map((_, i) => `{${x}${i + 1}}`)] : []));
}

// What is asked of the voice for a line: how it is said, in brackets, which is heard and never read out, then its words.
export const deliveryOf = (line, plot, style) => { const { how } = styleOf(style); return `${how[line.tone] || how.plain} ${named(line.line, plot)}`; };

// What tells one match from another, and one page of it (of), so that each begins its words somewhere of its own.
export const seedOf = (plot, of = '') => fnv(`${plot.id}:${of}`);
