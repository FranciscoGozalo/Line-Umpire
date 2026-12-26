/* A match as it is kept, on the Apple Watch and the iPhone alike. The score is never kept, only who won each point,
   and it is worked out again from them (score.js): taking a point back is dropping the last one, and a match reads
   back exactly wherever it is sent.

     { v: 2, id, rev, at, from, setup, won, when, faults, shots, pulse, second, order, toss, body, ended }
       id      when it began (an ISO time): what tells one match from another
       from    null, or after a warm-up when play began (ms): how long it was, and when each point came, is counted from there
       rev     how many times it has been changed: of two copies of one match, the higher is the newer
       at      when it was last changed (ms)
       won     who won each point, in order: '0110…'
       when    when each was given, in seconds from the start of play: [31, 58, …]
       faults  how many serves missed before each: '0102…', a 2 being a double fault; '' when it isn't known for all of them
       shots   how each was won, where whoever scores held the winner's half rather than tapping it: '0201…', 1 a winner and
               2 an ace, 0 with nothing said; '' when it isn't known for all of them
       pulse   the wearer's heart rate as each was given: [118, 0, 131, …], 0 where none had been measured; [] when it isn't
               known for all of them. Theirs alone, as body is
       second  whether the point now being played is on a second serve
       order   in doubles, which of each pair serves first, set by set: '01' is side 0's first player and side 1's second,
               '-' one nobody has said. A set nobody has said anything of goes as the one before it
       toss    null, or { won: the side that won the toss, serve: whether it chose to serve }
       body    null, or what the Watch measured of its wearer: { kcal, heart, peak, metres }
       ended   null, or when it was ended before it was won (ms)
       setup   { kind: 'singles' | 'doubles', players: [[a, b], [c, d]], server: 0 | 1, format }

   Matches are played on the Watch alone; iPhone shows them and makes their reels (stats.js). The Watch's twin is
   targets/watch/Match.swift, and what is played here is what it is held to (test/golden.json). */
import { FORMAT, board, newScore, point, turnNow } from './score.js';
import { announce, correction, faulted, opening, replayed, say, time, toServe, whoFor } from './calls.js';
import { fnv, recordingsOf } from './names.js';

const NAME_MOST = 20;
export const SETUP = { kind: 'singles', players: [['', ''], ['', '']], server: 0, format: { ...FORMAT } };

export const cleanName = (name) => String(name == null ? '' : name).replace(/\s+/g, ' ').trim().slice(0, NAME_MOST).trim();

export function formatOf(f) {
  const x = f && typeof f === 'object' ? f : {};
  const sets = x.sets === 1 ? 1 : 3;
  const games = x.games === 4 || (sets === 1 && (x.games === 8 || x.games === 0)) ? x.games : 6;
  // a match tie-break on its own has no deuce, and nobody sits down in it
  return { sets, games, final: x.final === 'tiebreak' && sets === 3 ? 'tiebreak' : 'set', deciding: x.deciding === true && games > 0, timed: x.timed === true && games > 0, warm: x.warm === true };
}

// A setup with everything in it, whatever was kept before.
export function setupOf(kept) {
  const s = kept && typeof kept === 'object' ? kept : {};
  const from = Array.isArray(s.players) ? s.players : [];
  return {
    kind: s.kind === 'doubles' ? 'doubles' : 'singles',
    players: [0, 1].map((side) => [0, 1].map((i) => cleanName(Array.isArray(from[side]) ? from[side][i] : ''))),
    server: s.server === 1 ? 1 : 0,
    format: formatOf(s.format),
  };
}

/* Each side's name: as it is written ("Ana & Ben") and as the umpire says it ("Ana and Ben"); '' where none is typed.
   In doubles a pair with one name typed goes by that one. */
const pair = (setup, side, join) => {
  const [a, b] = setup.players[side];
  return setup.kind === 'doubles' ? [a, b].filter(Boolean).join(join) : a;
};
export const sideNames = (setup) => [0, 1].map((side) => pair(setup, side, ' & '));
export const spokenNames = (setup) => [0, 1].map((side) => pair(setup, side, ' and '));
// Every name the umpire may say: the two sides', then the four players' own (side 0's two, side 1's two). A call has them
// by their place here, '@0' to '@5', and `said` below is whether each is recorded.
export const voices = (setup) => [...spokenNames(setup), ...setup.players.flat()];

// What a side is called on the screen when it has no name: the scorer's own is You, or Us in doubles.
export const ownSide = (setup) => (setup.kind === 'doubles' ? 'Us' : 'You');
export const sideLabels = (setup) => sideNames(setup).map((n, i) => n || (i === 0 ? ownSide(setup) : 'Them'));

export function formatWords(format) {
  const f = formatOf(format);
  const out = [f.sets === 3 ? (f.games === 4 ? 'Best of three short sets' : 'Best of three') : { 0: 'Match tie-break', 4: 'One short set', 6: 'One set', 8: 'Pro set' }[f.games]];
  if (f.final === 'tiebreak') out.push('match tie-break');
  if (f.deciding) out.push('sudden-death deuce');
  return out.join(' · ');
}

// What a match without sets to tell apart is made of: "the set", or "the match tie-break".
export const wholeOf = (format) => (format.games === 0 ? 'match tie-break' : 'set');

const count = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : 0);
const faultsOf = (m) => (typeof m.faults === 'string' && m.faults.length === m.won.length && /^[012]*$/.test(m.faults) ? m.faults : '');
const shotsOf = (m) => (typeof m.shots === 'string' && m.shots.length === m.won.length && /^[012]*$/.test(m.shots) ? m.shots : '');
const beatOf = (n) => { const b = count(n); return b >= 30 && b <= 240 ? b : 0; };
const orderOf = (o) => (typeof o === 'string' && /^([01-]{2}){0,3}$/.test(o) ? o : '');
const tossOf = (t) => (t && typeof t === 'object' && (t.won === 0 || t.won === 1) ? { won: t.won, serve: t.serve !== false } : null);
export function bodyOf(b) {
  if (!b || typeof b !== 'object') return null;
  const out = { kcal: count(b.kcal), heart: count(b.heart), peak: count(b.peak), metres: count(b.metres) };
  return out.kcal || out.heart || out.metres ? out : null;
}

export function startMatch(setup, now = Date.now(), toss = null) {
  return { v: 2, id: new Date(now).toISOString(), rev: 1, at: now, from: null, setup: setupOf(setup), won: '', when: [], faults: '', shots: '', pulse: [], second: false, order: '', toss: tossOf(toss), body: null, ended: null };
}

// When its play began (ms).
export const startOfPlay = (match) => match.from || Date.parse(match.id);
// The warm-up is over: play begins now.
export const playBegins = (match, now = Date.now()) => (match.won ? match : { ...match, rev: match.rev + 1, at: now, from: now });

// A match as it was kept or sent, or null if it isn't one.
export function readMatch(m) {
  if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !m.id || typeof m.won !== 'string' || !/^[01]*$/.test(m.won) || !m.setup) return null;
  const when = Array.isArray(m.when) && m.when.length === m.won.length ? m.when.map((t) => Math.max(0, Math.round(Number(t) || 0))) : [];
  const pulse = Array.isArray(m.pulse) && m.pulse.length === m.won.length ? m.pulse.map(beatOf) : [];
  return {
    v: 2, id: m.id, rev: Number(m.rev) > 0 ? Math.floor(m.rev) : 1, at: Number(m.at) || 0, from: Number(m.from) > 0 ? Number(m.from) : null,
    setup: setupOf(m.setup), won: m.won, when, faults: faultsOf(m), shots: shotsOf(m), pulse, second: m.second === true, order: orderOf(m.order), toss: tossOf(m.toss), body: bodyOf(m.body), ended: Number(m.ended) > 0 ? Number(m.ended) : null,
  };
}

const memo = new WeakMap();
export function stateOf(match) {
  if (!match) return null;
  let s = memo.get(match);
  if (!s) {
    s = newScore({ server: match.setup.server, format: match.setup.format });
    for (const ch of match.won) s = point(s, Number(ch)).state;
    memo.set(match, s);
  }
  return s;
}
export const boardOf = (match) => board(stateOf(match));
export const isOver = (match) => !!match && (stateOf(match).over || !!match.ended);

/* ---------- who serves ---------- */

/* A pair whose two can be told apart, so that the server can be asked for and kept by name: in doubles, with both names
   typed, and not the same. */
export const isPair = (setup, side) => setup.kind === 'doubles' && !!setup.players[side][0] && !!setup.players[side][1] && setup.players[side][0] !== setup.players[side][1];

// Which of a side serves first in the set being played, or null where nobody has said.
function firstOf(match, side, set) {
  for (let k = set; k >= 0; k--) {
    const c = match.order[2 * k + side];
    if (c === '0' || c === '1') return Number(c);
  }
  return null;
}
/* Which of the pair serving serves now: 0 or 1, or null in singles, for a pair without its names, and until it has been
   said (asks). A pair serves its games in turn, all set, tie-break and all (Rules of Tennis 14). */
export function serverOf(match, s = stateOf(match)) {
  const { side, n } = turnNow(s);
  if (s.over || !isPair(match.setup, side)) return null;
  const first = firstOf(match, side, s.sets.length);
  return first == null ? null : (first + n) % 2;
}
// The side whose server has to be asked for before the next point, or null: once for each pair, as its first game begins.
export function asks(match) {
  if (isOver(match)) return null;
  const { side } = turnNow(stateOf(match));
  return isPair(match.setup, side) && serverOf(match) == null ? side : null;
}
/* "Priya to serve.": the player's own name, or the side's where that is all there is; null while it has to be asked, and
   for a side with no name. */
function serving(match, s, said) {
  const { side } = turnNow(s);
  const i = serverOf(match, s);
  if (i == null && isPair(match.setup, side)) return null;
  const at = i == null ? side : 2 + 2 * side + i;
  return toServe(i == null ? sideNames(match.setup)[side] : match.setup.players[side][i], said[at] !== false, at);
}
/* Says who serves now, a side and which of its two (null in singles): the answer to asks, and Change Server, which may
   turn the match round to the other side too. The points stay as they are. */
export function serves(match, side, player, now = Date.now()) {
  if (isOver(match)) return { match, call: [] };
  const next = changed(match, side === turnNow(stateOf(match)).side ? {} : { setup: { ...match.setup, server: 1 - match.setup.server } }, now);
  if (player == null || !isPair(match.setup, side)) return { match: next, call: [] };
  const s = stateOf(next);
  const order = [...next.order.padEnd(2 * (s.sets.length + 1), '-')];
  order[2 * s.sets.length + side] = String((((player - turnNow(s).n) % 2) + 2) % 2);
  next.order = order.join('');
  return { match: next, call: [] };
}

const changed = (match, patch, now) => ({ ...match, ...patch, rev: match.rev + 1, at: now });

// Which wording a call has: a match starts on either, and it turns with every game.
const start = (match) => fnv(match.id) % 2;
export function wayOf(match, state = stateOf(match)) {
  return start(match) + state.games[0] + state.games[1] + state.sets.reduce((n, x) => n + (x.match ? 1 : x.games[0] + x.games[1]), 0);
}

/* Each of these returns { match, call }: the match as it now is, and what the umpire says of it ([] for nothing).
   said: whether each of the match's names (voices) is recorded, so can be said. */
export const begin = (match, said) => ({ match, call: opening(stateOf(match), serving(match, stateOf(match), said), start(match)) });
// The answer to asks, said: before the first point as the match begins, later as that pair's first game does.
export const answered = (match, said, options = {}) => (match.won ? { match, call: [options.server ? serving(match, stateOf(match), said) : null].filter(Boolean) } : begin(match, said));

/* The point goes to a side. missed: how many serves missed first; left out, it is as Fault was tapped (fault, below).
   options.server: whether the umpire says who serves as a game begins; shot: 1 for a winner, 2 for an ace, which only
   whoever serves can hit; pulse: the wearer's heart rate. */
export function give(match, side, said, options = {}, now = Date.now(), missed = match.second ? 1 : 0) {
  const before = stateOf(match);
  if (isOver(match) || (side !== 0 && side !== 1)) return { match, call: [] };
  const { state, events } = point(before, side);
  const when = match.when.length === match.won.length ? match.when.concat(Math.max(0, Math.round((now - startOfPlay(match)) / 1000))) : [];
  const faults = match.faults.length === match.won.length ? match.faults + missed : '';
  const shot = options.shot === 2 && board(before).server !== side ? 1 : options.shot === 1 || options.shot === 2 ? options.shot : 0;
  const shots = match.shots.length === match.won.length ? match.shots + shot : '';
  const pulse = match.pulse.length === match.won.length ? match.pulse.concat(beatOf(options.pulse)) : [];
  const next = changed(match, { won: match.won + side, when, faults, shots, pulse, second: false }, now);
  memo.set(next, state);
  const call = announce(state, events, whoFor(sideNames(match.setup), said), { ends: options.ends, way: wayOf(next, state), server: options.server && !state.over ? serving(next, state, said) : null });
  return { match: next, call: missed === 2 && options.faults ? [...faulted(), ...call] : call };
}

/* A serve missed: Fault tapped. The first makes it a second serve, the second gives the point to whoever is receiving.
   options.faults: whether the umpire says so. */
export function fault(match, said, options = {}, now = Date.now()) {
  if (isOver(match)) return { match, call: [] };
  if (match.second) return give(match, 1 - boardOf(match).server, said, { ...options, shot: 0 }, now, 2);
  return { match: changed(match, { second: true }, now), call: options.faults ? faulted() : [] };
}

// Everything kept of the last point, gone with it.
const without = ({ won, when, faults, shots, pulse }) => ({ won: won.slice(0, -1), when: when.slice(0, -1), faults: faults.slice(0, -1), shots: shots.slice(0, -1), pulse: pulse.slice(0, -1) });

/* The fault just called was a let: the serve is played again. A double fault gives its point back, and it is a second
   serve again; a first fault leaves a first serve. Asked for only straight after the fault. */
export function letServe(match, options = {}, now = Date.now()) {
  if (match.ended || !(match.second || match.won)) return { match, call: [] };
  const again = !match.second;
  const patch = again ? { ...without(match), second: true } : { second: false };
  return { match: changed(match, patch, now), call: options.faults ? replayed(again) : [] };
}

/* What Hear the Umpire says: the end of a game, as it is called with what is switched on in Settings (state.js saysOf). name: a
   player whose name is recorded, who serves next; '' for none. → { call, recordings (each sentence's) } */
export function sampleOf(says, name = '') {
  const now = Date.now();
  const setup = setupOf({ players: [['', ''], [name, '']] });
  const said = voices(setup).map((v) => !!v && v === name);
  const options = { ends: says.ends, server: says.server, faults: says.faults };
  let last = { match: startMatch(setup, now) };
  for (let n = 0; n < 3; n++) last = give(last.match, 0, said, options, now);
  const missed = fault(last.match, said, options, now);
  const call = [...last.call, ...missed.call, ...give(missed.match, 0, said, options, now).call].filter((l) => l.say.length);
  return { call, recordings: recordingsOf(call, voices(setup)) };
}

/* The last tap taken back: a serve missed, with nothing said, or a point, and with it the serve it was played on. */
export const canTakeBack = (match) => !!match && !match.ended && (match.second || match.won.length > 0);
export function takeBack(match, said, now = Date.now()) {
  if (!canTakeBack(match)) return { match, call: [] };
  if (match.second) return { match: changed(match, { second: false }, now), call: [] };
  const next = changed(match, { ...without(match), second: Number(match.faults.slice(-1)) > 0 }, now);
  // it turns with every correction: they come one after another
  return { match: next, call: correction(stateOf(next), whoFor(sideNames(match.setup), said), start(match) + next.rev) };
}

export const sayAgain = (match, said) => ({ match, call: say(stateOf(match), whoFor(sideNames(match.setup), said), wayOf(match), serving(match, stateOf(match), said)) });
// With 30 seconds of a change of ends to go: "Time. Priya to serve."
export const timeUp = (match, said, options = {}) => ({ match, call: time(options.server ? serving(match, stateOf(match), said) : null) });

export const endMatch = (match, now = Date.now()) => ({ match: isOver(match) ? match : changed(match, { ended: now }, now), call: [] });

/* Of two copies, the one to keep: the match begun later, and of one match the one changed more (then later). null for
   none. */
export function newer(a, b) {
  if (!a || !b) return a || b || null;
  if (a.id !== b.id) return a.id > b.id ? a : b;
  if (a.rev !== b.rev) return a.rev > b.rev ? a : b;
  return b.at > a.at ? b : a;
}

/* A finished match in a line: "Ana beat Ben 6–4 3–6 10–7", from the winner's side. A side with no name is whoever was
   scoring or the others: "Won 6–4 6–2", "Lost to Ben 4–6 3–6", "Ana won 6–4". */
function resultWords(names, labels, winner, from) {
  const [us, them] = names;
  if (winner == null) return `${labels[0]} v ${labels[1]} ${from(0)}, not finished`;
  if (us && them) return `${names[winner]} beat ${names[1 - winner]} ${from(winner)}`;
  if (us) return `${us} ${winner === 0 ? 'won' : 'lost'} ${from(0)}`;
  if (them) return `${winner === 0 ? 'Beat' : 'Lost to'} ${them} ${from(0)}`;
  return `${winner === 0 ? 'Won' : 'Lost'} ${from(0)}`;
}

/* What is kept of a match among the past ones: { id, at, names, winner, sets, minutes, words }; null for a match
   without a point. */
export function resultOf(match) {
  if (!match || !match.won) return null;
  const s = stateOf(match);
  const b = board(s);
  const sets = b.sets.slice();
  if (!s.over) sets.push(b.games || s.points.slice());
  const from = (side) => sets.map((g) => `${g[side]}–${g[1 - side]}`).join(' ');
  return {
    id: match.id, at: match.at, names: sideLabels(match.setup), winner: s.winner, sets,
    minutes: Math.max(1, Math.round((match.at - startOfPlay(match)) / 60000)),
    words: resultWords(sideNames(match.setup), sideLabels(match.setup), s.winner, from),
  };
}
