/* A match still being played, in a sentence or two: what is said over its figures to whoever follows it from its link (web/site/live.js),
   written as each game ends and so until the next has ended (Francisco, 30 December 2026: "every time that the page is refreshed, you
   receive a new message … something that quickly summarizes the match").

     soFar(match, tongue)   { game, lines: [what the game meant, the match until now, what comes next] }, or null before the first game is
                            over and once the match is. game: how many points had been played as it ended
     linesAs(lines, match)  the same three as Apple's model wrote them (livewords.js), with whoever is playing in them as the match names
                            them; null for one there is none of
     ENGLISH                how it is all put. The website's other languages have the same (web/words/ live)

   Umpire writes these itself, from the score and who served, and says only what it knows: of games nobody counted point by point (match.js
   filled) only how the score stands, as neither the order they came in nor what happened in them is known. */
import { isOver, sideLabels } from './match.js';
import { inWords } from './saying.js';
import { newScore, point, serverNow } from './score.js';
import { oneStop, plain } from './wording.js';

const other = (side) => 1 - side;
const whole = (x) => x.charAt(0).toUpperCase() + x.slice(1);
const has = (events, type) => events.some((e) => e.type === type);
const nth = (match, k) => (match.setup.format.sets === 1 ? null : k); // which set it is, where there is more than one
const from = (side, [a, b]) => (side ? [b, a] : [a, b]).join('–'); // a score, as one side has it

/* Every game that has ended, in order, each with what is known of it. */
export function gamesOf(match) {
  let s = newScore({ server: match.setup.server, format: match.setup.format });
  const games = [];
  let now = null;
  [...match.won].forEach((c, i) => {
    const side = Number(c);
    const { state, events } = point(s, side);
    now = now || { server: s.server, set: s.sets.length, tie: s.tiebreak ? (s.tiebreak.match ? 'match' : 'set') : null, points: [0, 0], deuces: 0, saved: 0, seen: true };
    if (match.filled && match.filled[i] === '1') now.seen = false;
    // a point the receiver would have won the game with, and didn't
    if (!s.tiebreak && side === s.server && has(point(s, other(side)).events, 'game')) now.saved++;
    now.points[side]++;
    if (!has(events, 'game') && !s.tiebreak && now.points[0] === now.points[1] && now.points[0] >= 3) now.deuces++;
    s = state;
    if (!has(events, 'game')) return;
    const last = s.sets[s.sets.length - 1];
    games.push({ ...now, won: side, ended: i + 1, over: has(events, 'set'), score: has(events, 'set') ? last.games : s.games, sets: s.won, after: s });
    now = null;
  });
  return games;
}

export const run = (games) => { let n = 0; while (n < games.length && games[games.length - 1 - n].won === games[games.length - 1].won) n++; return n; };
// whether a side would win the set, or the match, by winning the game about to begin
export function wins(s, side, type) {
  for (let at = s; ;) {
    const { state, events } = point(at, side);
    if (has(events, 'game')) return has(events, type);
    at = state;
  }
}

/* What the last game meant. */
function meant(say, W, game, set, k) {
  const { won, score, over, seen } = game;
  const known = set.every((g) => g.seen);
  if (over) {
    const n = known ? run(set) : 0;
    const how = game.tie ? { k: 'tie' } : n > 2 ? { k: 'run', n } : { k: 'score', score: from(won, score) };
    return say.set(W[won], game.set, how, game.sets[0] === game.sets[1]);
  }
  const [mine, theirs] = won ? [score[1], score[0]] : score;
  const now = { k: mine === theirs ? 'level' : mine > theirs ? 'leads' : 'trails', n: mine, score: `${mine}–${theirs}` };
  if (!seen) return say.stands(W, score, k);
  const before = set.slice(0, -1);
  const broken = (side) => before.filter((g) => g.server !== g.won && g.won === side).length;
  const act = won !== game.server ? { k: known && broken(other(won)) > broken(won) ? 'back' : 'break', love: game.points[other(won)] === 0 }
    : { k: 'hold', saved: game.saved, deuces: game.deuces, love: game.points[other(won)] === 0 };
  return say.game(W[won], act, now);
}

/* The match until now: the sets, and what there is to say of the one being played. */
function until(say, W, game, set, games, k) {
  const { score, over } = game;
  const ends = games.filter((g) => g.over);
  const first = ends[0];
  const lead = !ends.length ? '' : ends.length === 1 ? say.first(W[first.won], from(first.won, first.score), first.tie === 'set')
    : over ? say.each(W[first.won], from(first.won, first.score), W[ends[1].won], from(ends[1].won, ends[1].score)) : say.each();
  if (over) return ends.length === 1 ? say.up(W[first.won], from(first.won, first.score)) : lead;
  let of = '';
  if (set.every((g) => g.seen)) {
    const n = run(set);
    const W0 = game.won;
    const was = set.length > n ? set[set.length - 1 - n].score : [0, 0];
    const breaks = [0, 1].map((side) => set.filter((g) => g.won === side && g.server !== side).length);
    if (n > 2) of = was[other(W0)] - was[W0] > 1 ? say.comeback(W[W0], from(W0, was), n) : say.run(W[W0], n);
    else if (set.length > 3 && !breaks[0] && !breaks[1]) of = say.held(k);
    else if (breaks[0] + breaks[1] === 1) of = say.only(W[breaks[0] ? 0 : 1], k);
    else if (breaks[0] === breaks[1] && breaks[0]) of = say.traded(breaks[0], k);
  }
  return [lead, whole(of || say.stands(W, score, k))].filter(Boolean).join(' ');
}

/* What comes next: who serves, and what for. */
function next(say, W, { after: s, over }, k) {
  const S = serverNow(s);
  if (s.tiebreak) return s.tiebreak.match ? say.matchTie() : say.tie(k);
  if (over) return say.begins(W[S], k);
  if (wins(s, S, 'match')) return say.forMatch(W[S]);
  if (wins(s, S, 'set')) return say.forSet(W[S], k);
  if (wins(s, other(S), 'match')) return say.toStay(W[S]);
  if (wins(s, other(S), 'set')) return say.toSave(W[S], k);
  const [mine, theirs] = S ? [s.games[1], s.games[0]] : s.games;
  if (theirs - mine === 1) return say.toLevel(W[S], k);
  return say.serves(W[S], { k: mine === theirs ? 'level' : mine > theirs ? 'leads' : 'trails', n: mine, score: `${mine}–${theirs}` });
}

export const soFar = (match, say = ENGLISH, put = plain) => soFarOf(match, sideLabels(match.setup, put).map((name) => ({ is: say.name(name), many: name.includes(' & ') })), say);
// the same, of two called something else: whoever stands in for them where a model is asked (livewords.js)
export function soFarOf(match, W, say = ENGLISH) {
  if (isOver(match)) return null;
  const games = gamesOf(match);
  const game = games[games.length - 1];
  if (!game) return null;
  const set = games.filter((g) => g.set === game.set);
  const k = nth(match, game.set);
  const lines = [meant(say, W, game, set, k), until(say, W, game, set, games, k), next(say, W, game, nth(match, game.after.sets.length))];
  return { game: game.ended, lines: lines.map(whole) };
}

export function linesAs(lines, match) {
  const who = sideLabels(match.setup).map(ENGLISH.name);
  return lines.map((line) => line && whole(oneStop(line.replace(/\{([01])\}/g, (_, side) => who[side]))));
}

const v = (W, one, many) => (W.many ? many : one);
const NTH = ['first', 'second', 'final'];
const the = (k, before = ' the ') => (k == null ? '' : `${before}${NTH[k]} set`); // nothing, in a match of one set
const now = (W, { k, n, score }) => (k === 'level' ? `it’s ${n}–${n}` : k === 'leads' ? `${v(W, 'leads', 'lead')} ${score}` : `${v(W, 'is', 'are')} ${score} down`);
export const ENGLISH = {
  name: (words) => words.replace(' & ', ' and '),
  set: (W, k, h, level) => `${W.is} ${v(W, 'takes', 'take')} the ${NTH[k]} set${{ tie: () => ' in a tie-break', run: () => ` with ${inWords(h.n)} games in a row`, score: () => ` ${h.score}` }[h.k]()}${level ? ', and the match is level' : ''}.`,
  game: (W, act, at) => {
    const s = W.many ? '' : 's';
    const did = act.k === 'back' ? `break${s} back` : act.k === 'break' ? `break${s}${act.love ? ' to love' : ''}`
      : act.saved ? `save${s} ${act.saved === 1 ? 'a break point' : `${inWords(act.saved)} break points`} to hold` : act.love ? `hold${s} to love` : `hold${s}${act.deuces > 1 ? ` after ${inWords(act.deuces)} deuces` : act.deuces ? ' after a deuce' : ''}`;
    return `${W.is} ${did}, and ${now(W, at)}.`;
  },
  // how a set stands
  stands: (W, [a, b], k) => (a === b ? `It’s ${a}–${b}${the(k, ' in the ')}.` : `${W[a > b ? 0 : 1].is} ${v(W[a > b ? 0 : 1], 'leads', 'lead')}${the(k)} ${Math.max(a, b)}–${Math.min(a, b)}.`),
  first: (W, score, tie) => `${W.is} won the first set ${score}${tie ? ' in a tie-break' : ''}.`,
  each: (W, score, X, other) => (W ? `A set each: ${W.is} won the first ${score}, ${X.is} the second ${other}.` : 'A set each.'),
  up: (W, score) => `${W.is} ${v(W, 'is', 'are')} a set up, ${score}.`,
  comeback: (W, score, n) => `From ${score} down, ${W.is} ${v(W, 'has', 'have')} won ${inWords(n)} games in a row.`,
  run: (W, n) => `${W.is} ${v(W, 'has', 'have')} won ${inWords(n)} games in a row.`,
  held: (k) => (k ? `Nobody has lost serve in the ${NTH[k]} set.` : 'Nobody has lost serve yet.'),
  only: (W, k) => `${W.is} ${v(W, 'has', 'have')} the only break${k == null ? ' so far' : ' of the set'}.`,
  traded: (n, k) => `${n === 1 ? 'One break' : `${inWords(n)} breaks`} each${the(k, ' in the ')}.`,
  tie: (k) => `A tie-break settles the ${k == null ? 'match' : `${NTH[k]} set`}.`,
  matchTie: () => 'A match tie-break settles it, first to ten.',
  begins: (W, k) => (k === 2 ? `It comes down to a final set, with ${W.is} to serve.` : `${W.is} ${v(W, 'serves', 'serve')} first in the ${NTH[k]} set.`),
  forMatch: (W) => `${W.is} ${v(W, 'serves', 'serve')} for the match.`,
  forSet: (W, k) => `${W.is} ${v(W, 'serves', 'serve')} for the ${NTH[k]} set.`,
  toStay: (W) => `${W.is} ${v(W, 'serves', 'serve')} to stay in the match.`,
  toSave: (W, k) => `${W.is} ${v(W, 'serves', 'serve')} to save the ${NTH[k]} set.`,
  toLevel: (W, k) => `${W.is} ${v(W, 'serves', 'serve')} to level ${k == null ? 'the match' : `the ${NTH[k]} set`}.`,
  serves: (W, { k, n, score }) => `${W.is} ${v(W, 'serves', 'serve')} next, ${k === 'level' ? `at ${n}–${n}` : k === 'leads' ? `leading ${score}` : `${score} down`}.`,
};
