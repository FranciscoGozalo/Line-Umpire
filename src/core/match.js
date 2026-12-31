/* A match as it is kept, on the Apple Watch and the iPhone alike. The score is never kept, only who won each point,
   and it is worked out again from them (score.js): taking a point back is dropping the last one, and a match reads
   back exactly wherever it is sent.

     { v: 2, id, rev, at, from, waits, setup, earlier, won, when, faults, shots, pulse, filled, second, order, receives, beats, toss, body, ended, retired }
       id      when it began (an ISO time): what tells one match from another
       from    null, or when play began (ms), after its warm-up and its toss: how long it was, and when each point came, is counted from there
       waits   null, or what it waits for before its first point: 'server', for somebody to say who serves first, by the coin or by
               hand (Francisco, 27 December 2026: "Shouldn't toss a coin be part of the match itself?"; "Warm up is before toss"); then,
               after a toss, 'play', for the players to be in their places (tossIs, servesFirst, playBegins)
       rev     how many times it has been changed: of two copies of one match, the higher is the newer
       at      when it was last changed (ms)
       won     who won each point, in order: '0110…'
       when    when each was given, in seconds from the start of play: [31, 58, …]
       faults  how many serves missed before each: '0102…', a 2 being a double fault; '' when it isn't known for all of them
       shots   how each was won, where whoever scores held the winner's half rather than tapping it: '0201…', 1 a winner and
               2 an ace, 0 with nothing said; '' when it isn't known for all of them
       pulse   the wearer's heart rate as each was given: [118, 0, 131, …], 0 where none had been measured; [] when it isn't
               known for all of them. Theirs alone, as body is
       filled  which points nobody saw: '0001111…', a 1 for each put in by Set Score or Edit Match so that the score comes right
               (setScore, withSets); '' where there is none. They count in the score, and in no figure of how it was played
       second  whether the point now being played is on a second serve
       order   in doubles, which of each pair serves first, set by set: '01' is side 0's first player and side 1's second,
               '-' one nobody has said. A set nobody has said anything of goes as the one before it
       receives in doubles, the court whoever keeps the score receives in, set by set: 'DA' is the deuce court in the first set and the
               ad court in the second, '-' a set nobody has said it of (receivesIn, asksCourt, takes). Left out where none has been said
       beats   the wearer's heart rate all through, every reading the Watch took of it: two hex digits for each five seconds from the
               start of play, '00' where there was none (heartLine). Left out where it wasn't kept. Theirs alone, as pulse and body are
       toss    null, or { won: the side that won the toss, serve: whether it chose to serve }
       body    null, or what the Watch measured of its wearer: { kcal, heart, peak, metres }
       ended   null, or when it was ended before it was won (ms)
       retired null, or the side that couldn't go on in a match so ended: the other has won it
       setup   { kind: 'singles' | 'doubles', players: [[a, b], [c, d]], server: 0 | 1, format }
       earlier how it was played before its rules were changed as it went (playUnder), as far as so many points: [{ to, format }]. Left out
               where they never were

   Matches are played on the Watch alone; iPhone shows them and makes their reels (stats.js). The Watch's twin is
   targets/watch/Match.swift, and what is played here is what it is held to (test/golden.json). */
import { FORMAT, WARM, board, fromLove, isDecider, newScore, nowUnder, point, turnNow, warmFor } from './score.js';
import { announce, closing as closed, correction, faulted, opening, playedOn, replayed, say, settled, time, toServe, warmUp, warmedUp, whoFor } from './calls.js';
import { fnv, idsOf } from './lines.js';
import { namesInPlay } from './naming.js';
import { plain } from './wording.js';

// a whole name, as it is kept: "Maria da Conceição Albuquerque Figueiredo" and room to spare
const NAME_MOST = 60;
export const SETUP = { kind: 'singles', players: [['', ''], ['', '']], server: 0, format: { ...FORMAT } };

export const cleanName = (name) => String(name == null ? '' : name).replace(/\s+/g, ' ').trim().slice(0, NAME_MOST).trim();

export function formatOf(f) {
  const x = f && typeof f === 'object' ? f : {};
  const sets = x.sets === 1 ? 1 : 3;
  const games = x.games === 4 || (sets === 1 && (x.games === 8 || x.games === 0)) ? x.games : 6;
  // a match tie-break on its own has no deuce, and nobody sits down in it
  return { sets, games, final: x.final === 'tiebreak' && sets === 3 ? 'tiebreak' : 'set', deciding: x.deciding === true && games > 0, timed: x.timed === true && games > 0, warm: x.warm === true, ...(warmFor(x) === WARM.usual ? null : { warmFor: warmFor(x) }) };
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
    // a match as it is shared, its names already as they are to be shown (core/naming.js)
    ...(s.asIs === true ? { asIs: true } : null),
  };
}

/* Whoever plays as they are named in play: by the first name, with a letter of the surname where two of them share it (core/naming.js).
   setup.players keeps the whole names, which is who they are. */
export const playNames = (setup) => (setup.asIs ? setup.players : namesInPlay(setup.players));

/* Each side's name: as it is written ("Ana & Ben") and as the umpire says it ("Ana and Ben"); '' where none is typed.
   In doubles a pair with one name typed goes by that one. */
const pair = (setup, side, join) => {
  const [a, b] = playNames(setup)[side];
  return setup.kind === 'doubles' ? [a, b].filter(Boolean).join(join) : a;
};
export const sideNames = (setup) => [0, 1].map((side) => pair(setup, side, ' & '));
export const spokenNames = (setup) => [0, 1].map((side) => pair(setup, side, ' and '));
// Every name the umpire may say: the two sides', then the four players' own (side 0's two, side 1's two).
export const voices = (setup) => [...spokenNames(setup), ...playNames(setup).flat()];

// What a side is called on the screen when it has no name: the scorer's own is You, or Us in doubles.
export const ownSide = (setup) => (setup.kind === 'doubles' ? 'Us' : 'You');
// put: how a side with no name is called (wording.js)
export const sideLabels = (setup, put = plain) => sideNames(setup).map((n, i) => n || put(i === 0 ? ownSide(setup) : 'Them', { doubles: setup.kind === 'doubles' }));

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
const filledOf = (m) => (typeof m.filled === 'string' && m.filled.length === m.won.length && /^[01]*$/.test(m.filled) && m.filled.includes('1') ? m.filled : '');
const orderOf = (o) => (typeof o === 'string' && /^([01-]{2}){0,3}$/.test(o) ? o : '');
// one for each set there can be; and four hours of readings at the most
const receivesOf = (r) => (typeof r === 'string' && /^[DA-]{1,3}$/.test(r) && /[DA]/.test(r) ? r : '');
export const BEAT_EVERY = 5; // seconds from one reading kept to the next
const beatsOf = (b) => (typeof b === 'string' && b.length % 2 === 0 && b.length <= 2 * 4 * 3600 / BEAT_EVERY && /^[0-9a-f]+$/.test(b) && /[1-9a-f]/.test(b) ? b : '');
const tossOf = (t) => (t && typeof t === 'object' && (t.won === 0 || t.won === 1) ? { won: t.won, serve: t.serve !== false } : null);
export function bodyOf(b) {
  if (!b || typeof b !== 'object') return null;
  const out = { kcal: count(b.kcal), heart: count(b.heart), peak: count(b.peak), metres: count(b.metres) };
  return out.kcal || out.heart || out.metres ? out : null;
}

export function startMatch(setup, now = Date.now(), toss = null) {
  return { v: 2, id: new Date(now).toISOString(), rev: 1, at: now, from: null, waits: null, setup: setupOf(setup), won: '', when: [], faults: '', shots: '', pulse: [], filled: '', second: false, order: '', toss: tossOf(toss), body: null, ended: null, retired: null, until: null };
}

// When its play began (ms).
export const startOfPlay = (match) => match.from || Date.parse(match.id);
/* What comes before the first point, once the match has been begun and its warm-up is over: who serves first, and play. */
export const waiting = (match) => ({ ...match, waits: 'server' });
export const playBegins = (match, now = Date.now()) => (match.won ? match : { ...match, rev: match.rev + 1, at: now, from: now, waits: null });
// The toss: whoever won it chose to serve, or not. Play begins once they are in their places.
export function tossIs(match, toss, now = Date.now()) {
  if (match.waits !== 'server') return match;
  return changed(match, { toss: tossOf(toss), waits: 'play', setup: { ...match.setup, server: toss.serve ? toss.won : 1 - toss.won } }, now);
}
/* Whoever serves first, said by hand, or after a toss which of the pair: play begins, unless it is still to be said which of them. */
export function servesFirst(match, side, player = null, now = Date.now()) {
  if (!match.waits) return match;
  const next = { ...serves(match, side, player, now).match, waits: 'play' };
  return asks(next) == null ? playBegins(next, now) : next;
}

// A match as it was kept or sent, or null if it isn't one.
export function readMatch(m) {
  if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !m.id || typeof m.won !== 'string' || !/^[01]*$/.test(m.won) || !m.setup) return null;
  const when = Array.isArray(m.when) && m.when.length === m.won.length ? m.when.map((t) => Math.max(0, Math.round(Number(t) || 0))) : [];
  const pulse = Array.isArray(m.pulse) && m.pulse.length === m.won.length ? m.pulse.map(beatOf) : [];
  return {
    v: 2, id: m.id, rev: Number(m.rev) > 0 ? Math.floor(m.rev) : 1, at: Number(m.at) || 0, from: Number(m.from) > 0 ? Number(m.from) : null,
    waits: !m.won && !(Number(m.ended) > 0) && ['server', 'play'].includes(m.waits) ? m.waits : null,
    setup: setupOf(m.setup), won: m.won, when, faults: faultsOf(m), shots: shotsOf(m), pulse, filled: filledOf(m), second: m.second === true, order: orderOf(m.order), toss: tossOf(m.toss), body: bodyOf(m.body), ended: Number(m.ended) > 0 ? Number(m.ended) : null,
    retired: Number(m.ended) > 0 && (m.retired === 0 || m.retired === 1) ? m.retired : null,
    until: Number(m.until) > 0 ? Number(m.until) : null,
    // only where there is something of them: a match from before they were kept reads back exactly as it did
    ...(receivesOf(m.receives) ? { receives: receivesOf(m.receives) } : null),
    ...(beatsOf(m.beats) ? { beats: beatsOf(m.beats) } : null),
    ...ruled(m.earlier, setupOf(m.setup).format, m.won.length),
  };
}

/* The wearer's heart rate all through a match: [{ at: seconds from the start of play, beat }], a reading or two that is missing
   taken as the one before it; [] where it wasn't kept. */
export function heartLine(match) {
  const kept = beatsOf(match && match.beats);
  const out = [];
  let last = 0;
  let since = 9;
  for (let i = 0; i < kept.length / 2; i++) {
    const beat = beatOf(parseInt(kept.slice(2 * i, 2 * i + 2), 16));
    if (beat) { last = beat; since = 0; } else since++;
    if (last && since <= 2) out.push({ at: i * BEAT_EVERY, beat: last });
  }
  return out;
}

/* The court is booked until then (ms): what can be chosen as it is set up, every quarter of an hour from a quarter away to three hours. The Watch,
   which has the same (Match.swift), taps the wrist and has it called with ten minutes to go, with five, and as it is up. */
const QUARTER = 15 * 60 * 1000;
export function courtTimes(now = Date.now()) {
  const first = Math.ceil((now + QUARTER) / QUARTER) * QUARTER;
  return Array.from({ length: 12 }, (_, i) => first + i * QUARTER);
}

const memo = new WeakMap();
export function stateOf(match) {
  if (!match) return null;
  let s = memo.get(match);
  if (!s) {
    s = fromLove(match);
    for (const ch of match.won) s = point(s, Number(ch)).state;
    memo.set(match, s);
  }
  return s;
}
export const boardOf = (match) => board(stateOf(match));
export const isOver = (match) => !!match && (stateOf(match).over || !!match.ended);
/* Who won: 0 or 1, by the score or because the other side retired; null while it is played, and for one not finished. */
export const winnerOf = (match) => { const s = stateOf(match); return s.over ? s.winner : match.ended && match.retired != null ? 1 - match.retired : null; };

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
  if (isOver(match) || match.waits === 'server') return null;
  const { side } = turnNow(stateOf(match));
  return isPair(match.setup, side) && serverOf(match) == null ? side : null;
}
/* "Priya to serve.": the player's own name, or the side's where that is all there is; null while it has to be asked, and
   for a side with no name. */
function serving(match, s) {
  const { side } = turnNow(s);
  const i = serverOf(match, s);
  if (i == null && isPair(match.setup, side)) return null;
  // as the match begins it is only ever "Priya to serve."
  return toServe(i == null ? sideNames(match.setup)[side] : playNames(match.setup)[side][i], match.won ? wayOf(match, s) : 0);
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

/* A match nobody has touched for this long isn't being played: rain, the light, another day (the workout pauses itself by then too,
   targets/watch/Workout.swift). Taken up again it goes on from where it was left, and the wait is no part of how long it took: the start of
   play moves on by as much, and with it everything that is counted from there (found on 30 December 2026: a match finished a week later had
   lasted "168 h 50 min"). A score put right after a wait is games nobody tapped, more likely than not, and those were played: only a wait
   of more than an hour (PUT) is left out then. */
export const AWAY = 15 * 60 * 1000;
const PUT = 4 * AWAY;
const takenUp = (match, now, most = AWAY) => (match.waits || !(now - match.at > most) ? match : { ...match, from: startOfPlay(match) + now - match.at, at: now });
const changed = (match, patch, now, most) => ({ ...takenUp(match, now, most), ...patch, rev: match.rev + 1, at: now });

/* ---------- which court is received in ---------- */

/* In doubles each of a pair receives in one court for a whole set, and may change to the other as the next begins (Rules of Tennis
   15). Whoever keeps the score says which is theirs: asked once a set, as their pair's first receiving game of it begins, the one
   they had before marked (Francisco, 29 December 2026: "add a button on the watch that asks the user which side he'll be taking.
   Take into account that at the end of a set technically a user can switch"). 'D' is the deuce court, on the receiver's right, where
   a game's first point is served to; 'A' the ad court. */
export const COURTS = ['D', 'A'];
// Which court whoever keeps the score receives in, in a set (0, 1 or 2): 'D', 'A', or null where it hasn't been said.
export const receivesIn = (match, set) => { const c = (match.receives || '')[set]; return c === 'D' || c === 'A' ? c : null; };
// The court they had last, in the set being played or the latest before it that it was said of: what is marked when it is asked again.
export function receivedLast(match) {
  for (let k = stateOf(match).sets.length; k >= 0; k--) { const c = receivesIn(match, k); if (c) return c; }
  return null;
}
// Whether it has to be asked before the next point: after who serves has been said, and only while their pair receives.
export function asksCourt(match) {
  if (!match || match.setup.kind !== 'doubles' || isOver(match) || match.waits || asks(match) != null) return false;
  const s = stateOf(match);
  return turnNow(s).side === 1 && receivesIn(match, s.sets.length) == null;
}
// The answer, and what the row under the court changes: the court they receive in for the set being played.
export function takes(match, court, now = Date.now()) {
  if (!match || match.setup.kind !== 'doubles' || isOver(match) || !COURTS.includes(court)) return match;
  const set = stateOf(match).sets.length;
  const all = [...(match.receives || '').padEnd(set + 1, '-')];
  if (all[set] === court) return match;
  all[set] = court;
  return changed(match, { receives: all.join('') }, now);
}
/* The court a point is served to: 'D' or 'A' by how many points of its game, or its tie-break, have been played; null for the point
   that decides a sudden-death deuce, which whoever receives chooses the court of. s: the score before the point. */
export function courtOf(s) {
  if (s.over || isDecider(s)) return null;
  return COURTS[(s.points[0] + s.points[1]) % 2];
}

// Which wording a call has: a match starts on any of them (as many as bring every list in calls.js round), and it turns with every game.
export const WAYS = 12;
const start = (match) => fnv(match.id) % WAYS;
// a moment whose match starts on a wording, for what is said of no match in particular
export const startingOn = (way) => { let n = 0; while (start({ id: new Date(n).toISOString() }) !== way) n++; return n; };
export function wayOf(match, state = stateOf(match)) {
  return start(match) + state.games[0] + state.games[1] + state.sets.reduce((n, x) => n + (x.match ? 1 : x.games[0] + x.games[1]), 0);
}

/* Each of these returns { match, call }: the match as it now is, and what the umpire says of it ([] for nothing). */
export const begin = (match) => ({ match, call: opening(stateOf(match), serving(match, stateOf(match)), start(match)) });
// Its warm-up as it starts, and once it is over.
export const warming = (match) => warmUp(start(match));
export const warmed = (match) => warmedUp(start(match));
// The answer to asks, said: before the first point as the match begins, later as that pair's first game does.
export const answered = (match, options = {}) => (match.won ? { match, call: [options.server ? serving(match, stateOf(match)) : null].filter(Boolean) } : begin(match));

/* The point goes to a side. missed: how many serves missed first; left out, it is as Fault was tapped (fault, below).
   options.server: whether the umpire says who serves as a game begins; shot: 1 for a winner, 2 for an ace, which only
   whoever serves can hit; pulse: the wearer's heart rate. */
export function give(left, side, options = {}, now = Date.now(), missed = left.second ? 1 : 0) {
  const match = takenUp(left, now);
  const before = stateOf(match);
  if (isOver(match) || (side !== 0 && side !== 1)) return { match: left, call: [] };
  const { state, events } = point(before, side);
  const when = match.when.length === match.won.length ? match.when.concat(Math.max(0, Math.round((now - startOfPlay(match)) / 1000))) : [];
  const faults = match.faults.length === match.won.length ? match.faults + missed : '';
  const shot = options.shot === 2 && board(before).server !== side ? 1 : options.shot === 1 || options.shot === 2 ? options.shot : 0;
  const shots = match.shots.length === match.won.length ? match.shots + shot : '';
  const pulse = match.pulse.length === match.won.length ? match.pulse.concat(beatOf(options.pulse)) : [];
  const next = changed(match, { won: match.won + side, when, faults, shots, pulse, filled: match.filled && `${match.filled}0`, second: false }, now);
  memo.set(next, state);
  const call = announce(state, events, whoFor(sideNames(match.setup)), { ends: options.ends, way: wayOf(next, state), server: options.server && !state.over ? serving(next, state) : null, brief: state.over ? null : serving(next, state) });
  return { match: next, call };
}

/* A serve missed: Fault tapped. The first makes it a second serve, the second gives the point to whoever is receiving,
   and is called as the score it makes. options.faults: whether the umpire says the first. */
export function fault(match, options = {}, now = Date.now()) {
  if (isOver(match)) return { match, call: [] };
  if (match.second) return give(match, 1 - boardOf(match).server, { ...options, shot: 0 }, now, 2);
  return { match: changed(match, { second: true }, now), call: options.faults ? faulted() : [] };
}

// Everything kept of the last point, gone with it; and with one put in by Set Score, all that were put in then.
function without(match) {
  const { won, when, faults, shots, pulse, filled } = match;
  // they have one moment between them, so of two Set Scores in a row only the last goes
  let back = 0;
  for (let i = won.length - 1; filled[i] === '1' && when[i] === when[won.length - 1]; i--) back++;
  const less = (list) => list.slice(0, Math.max(0, list.length - Math.max(1, back)));
  return { won: less(won), when: less(when), faults: less(faults), shots: less(shots), pulse: less(pulse), filled: filledOf({ won: less(won), filled: less(filled) }) };
}

/* A let: the serve is played again, the first or the second, and nothing of the score changes. */
export const letServe = (match, options = {}) => ({ match, call: options.faults && !isOver(match) ? replayed(match.second) : [] });

/* What Hear the Umpire says: the end of a game, as it is called with what is switched on in Settings (state.js saysOf). name: a
   player who can be said to serve, as is next; '' for none. → { call, recordings (each sentence's) } */
export function sampleOf(says, name = '') {
  const now = Date.now();
  const setup = setupOf({ players: [['', ''], [name, '']] });
  const options = { ends: says.ends, server: says.server, faults: says.faults };
  let last = { match: { ...startMatch(setup, startingOn(2)), at: now } };
  for (let n = 0; n < 3; n++) last = give(last.match, 0, options, now);
  const missed = fault(last.match, options, now);
  const call = [...last.call, ...missed.call, ...give(missed.match, 0, options, now).call];
  return { call, recordings: idsOf(call) };
}

/* The last tap taken back: a serve missed, with nothing said, or a point, and with it the serve it was played on. */
export const canTakeBack = (match) => !!match && !match.ended && (match.second || match.won.length > 0);
export function takeBack(match, now = Date.now()) {
  if (!canTakeBack(match)) return { match, call: [] };
  if (match.second) return { match: changed(match, { second: false }, now), call: [] };
  const { earlier, ...rest } = match;
  const left = without(match);
  // rules changed since that point was played are still the rules
  const next = changed({ ...rest, ...ruled(earlier, match.setup.format, left.won.length) }, { ...left, second: Number(match.faults.slice(-1)) > 0 }, now);
  return { match: next, call: correction(stateOf(next), whoFor(sideNames(match.setup))) };
}

export const sayAgain = (match) => ({ match, call: say(stateOf(match), whoFor(sideNames(match.setup)), wayOf(match), serving(match, stateOf(match))) });
// With 30 seconds of a change of ends to go: "Time. Priya to serve."
export const timeUp = (match, options = {}) => ({ match, call: time(options.server ? serving(match, stateOf(match)) : null, wayOf(match)) });

/* At one set all, before the set that decides it has begun, the two may agree on a match tie-break instead, or on the set after all
   (Francisco, 30 December 2026, offered it: "Yes"): the rule is first looked at there (score.js startFinal), so nothing already played
   changes. Not once a point of it has been played, which would count for something else. */
export function canSettle(match) {
  if (!match || isOver(match) || match.waits) return false;
  const { format, won, games, points } = stateOf(match);
  return format.sets === 3 && won[0] === 1 && won[1] === 1 && games[0] + games[1] + points[0] + points[1] === 0;
}
// final: 'tiebreak' or 'set'
export function settle(match, final, options = {}, now = Date.now()) {
  if (!canSettle(match) || match.setup.format.final === final) return { match, call: [] };
  // a fault before they agreed is no part of it
  const next = changed(match, { setup: { ...match.setup, format: formatOf({ ...match.setup.format, final }) }, second: false }, now);
  return { match: next, call: settled(stateOf(next), options.server ? serving(next, stateOf(next)) : null) };
}

/* ---------- other rules, as it is played ---------- */

/* The rules a match is played by can be changed while it is, and one that is over taken up again under others (Francisco, 31 December 2026:
   "i need to be able to change a match settings during the match itself and also if needed reopen a closed one to continue if changes from 1
   set to 3, that type of thing, ir short set to normal set, etc"). What has been played stays as it was: setup.format is how it is played
   now, and earlier how it was before, as far as so many points: [{ to, format }], the first of them first (score.js newScore). */
const ruleOf = ({ sets, games, final, deciding }) => ({ sets, games, final, deciding });
const alike = (a, b) => ['sets', 'games', 'final', 'deciding'].every((k) => a[k] === b[k]);
// { earlier } as it is kept of a match of n points, or nothing, where it has only been played as it is now
function ruled(spans, format, n) {
  const out = [];
  for (const x of Array.isArray(spans) ? spans : []) {
    const to = Math.min(n, Math.floor(Number(x && x.to) || 0));
    const rule = ruleOf(formatOf(x && x.format));
    const before = out[out.length - 1];
    if (to <= (before ? before.to : 0)) continue;
    if (before && alike(before.format, rule)) before.to = to; else out.push({ to, format: rule });
  }
  while (out.length && alike(out[out.length - 1].format, format)) out.pop();
  return out.length ? { earlier: out } : null;
}
// How point i, counted from none, was played.
export const ruleAt = (match, i) => { const x = (match.earlier || []).find((e) => e.to > i); return x ? x.format : ruleOf(match.setup.format); };
// So much of a match's earlier rules as are of its points from one to another, for that much as a match of its own (tv.js).
export const rulesIn = (match, from, to, format = match.setup.format) => ruled((match.earlier || []).map((x) => ({ ...x, to: x.to - from })), format, to - from);

function under(match, format) {
  const { earlier, ...rest } = match;
  const n = match.won.length;
  const was = ruleOf(match.setup.format);
  const next = formatOf({ ...match.setup.format, ...format });
  /* One that was won is played from its last point again: as the new rules have it, that finishes a set they go on from, or a game of a set
     that now goes on. That point is won as it was, though, sudden death or not. */
  const spans = !n ? [] : stateOf(match).over ? [{ to: n - 1, format: was }, { to: n, format: { ...ruleOf(next), deciding: was.deciding } }] : [{ to: n, format: was }];
  return { ...rest, ...ruled([...(earlier || []), ...spans], next, n), setup: { ...match.setup, format: next }, ended: null, retired: null };
}

/* Why it can't be played on by these rules from where it stands, or null where it can:
     'over'      it is still won
     'sets'      a set has been finished, so it isn't one set any more
     'past'      the set being played is already past what it would be to
     'tiebreak'  a tie-break is being played, whose points would count for something else
     'final'     the set that decides it has begun
     'game'      somebody has the advantage, which there is none of then */
export function whyNot(match, format) {
  const to = ruleOf(formatOf({ ...match.setup.format, ...format }));
  const was = ruleOf(match.setup.format);
  const s = stateOf(match);
  if (s.over) {
    if (!to.games || !was.games) return 'over';
    const next = stateOf(under(match, to));
    return next.over ? 'over' : to.sets === 1 && next.sets.length ? 'sets' : next.won[0] && next.won[1] && to.final !== was.final ? 'final' : null;
  }
  if (!match.won || alike(to, was)) return null;
  if (!to.games || !was.games) return 'tiebreak';
  const [a, b] = s.games;
  const points = s.points[0] + s.points[1] > 0;
  if (to.sets === 1 && s.sets.length) return 'sets';
  if (s.won[0] && s.won[1] && (points || a + b) && to.final !== was.final) return 'final';
  if (to.games !== was.games && !(s.tiebreak && s.tiebreak.match)) {
    if (s.tiebreak && points) return 'tiebreak';
    const most = Math.max(a, b);
    if (most > to.games || (most === to.games && (Math.abs(a - b) > 1 || (a === b && points)))) return 'past';
  }
  return to.deciding && !was.deciding && !s.tiebreak && Math.max(...s.points) > 3 && s.points[0] !== s.points[1] ? 'game' : null;
}

/* Played on by other rules from here, and one that was over taken up again. Called where how long it is has changed, and always where it is
   taken up again: how long it is now, and how it stands. One taken up again stands over whatever was put right of it meanwhile (EDITED). */
export function playUnder(match, format, options = {}, now = Date.now()) {
  if (whyNot(match, format)) return { match, call: [] };
  const again = isOver(match);
  const next = changed(under(match, format), null, now);
  const [was, is] = [match, next].map((m) => m.setup.format);
  const long = was.sets !== is.sets || was.games !== is.games;
  // at one set all, how it is settled, as Match Tie-Break and Final Set have it there (settle)
  const how = !again && !long && was.final !== is.final && canSettle(match);
  if (again || how) next.second = false;
  if (again) next.rev += AGAIN;
  const s = stateOf(next);
  const server = options.server && !(s.points[0] + s.points[1]) ? serving(next, s) : null;
  return { match: next, call: !match.won ? [] : how ? settled(s, server) : again || long ? playedOn(s, whoFor(sideNames(next.setup)), long, server, wayOf(next)) : [] };
}
export const AGAIN = 100000;

/* What the umpire says as a match is ended by hand, there and then (calls.js closing). Nothing of one without a point, nor of one left
   open and only now let go of. */
export const closing = (match, retired = null, now = Date.now()) => (!match || !match.won || isOver(match) || now - match.at > AWAY ? [] : closed(stateOf(match), whoFor(sideNames(match.setup)), retired, wayOf(match)));
// Ended as it stands. retired: the side that couldn't go on, or null where it is only stopped.
export const endMatch = (match, now = Date.now(), retired = null) => ({ match: isOver(match) ? match : changed(match, { ended: now, waits: null, retired: retired === 0 || retired === 1 ? retired : null }, now), call: [] });

/* ---------- a score put right ---------- */

/* The points of a match taken in or put in one after another, with everything kept of each: take(i) one of the match's own,
   fill(side) one nobody saw. The Watch's twin is Match.swift Rebuilt. stamp: when those put in were, in seconds from the start of
   play; left out, as the point before them. */
function rebuilt(match, stamp = null) {
  const out = { won: '', when: [], faults: '', shots: '', pulse: [], filled: '' };
  let state = newScore({ server: match.setup.server, format: ruleAt(match, 0) });
  /* Each of the match's own points is played by the rules it was played by, and those put in by the last ones; within `now`, all of them to
     the length it then says, sudden death or not as each was. */
  const spans = [];
  let length = null;
  const by = (rule) => {
    const to = length ? { ...length, deciding: rule.deciding } : rule;
    if (alike(to, state.format)) return;
    if (out.won) spans.push({ to: out.won.length, format: ruleOf(state.format) });
    state = out.won ? nowUnder(state, to) : newScore({ server: match.setup.server, format: to });
  };
  const has = { when: match.when.length === match.won.length, faults: match.faults.length === match.won.length, shots: match.shots.length === match.won.length, pulse: match.pulse.length === match.won.length };
  const add = (side, i) => {
    const before = out.when.length ? out.when[out.when.length - 1] : 0;
    out.won += side;
    if (has.when) out.when.push(i == null ? Math.max(before, stamp == null ? before : stamp) : Math.max(before, match.when[i]));
    if (has.faults) out.faults += i == null ? '0' : match.faults[i];
    if (has.shots) out.shots += i == null ? '0' : match.shots[i];
    if (has.pulse) out.pulse.push(i == null ? 0 : match.pulse[i]);
    out.filled += i == null ? '1' : match.filled[i] || '0';
    state = point(state, side).state;
  };
  return {
    get state() { return state; },
    after: (side) => point(state, side).state,
    now: (rule) => { length = rule; if (rule) by(state.format); },
    take: (i) => { by(ruleAt(match, i)); add(Number(match.won[i]), i); },
    fill: (side) => add(side, null),
    // whether a game that was seen is still that side's game, and no more, as it would be played here
    fits: (g) => {
      let s = state;
      for (let i = g.from; i < g.to; i++) {
        if (s.sets !== state.sets || s.games !== state.games) return false;
        const rule = ruleAt(match, i);
        if (s.format.deciding !== rule.deciding) s = nowUnder(s, { deciding: rule.deciding });
        s = point(s, Number(match.won[i])).state;
      }
      return (s.sets !== state.sets || s.games !== state.games) && Number(match.won[g.to - 1]) === g.side;
    },
    kept: () => { length = null; by(ruleOf(match.setup.format)); return { ...out, filled: filledOf(out), ...ruled(spans, match.setup.format, out.won.length) }; },
  };
}
// The games of a match by set: [[{ side, from, to }]], points from to `to`, and where the game not finished began.
function gamesOf(match) {
  const sets = [[]];
  let s = fromLove(match);
  let from = 0;
  [...match.won].forEach((ch, i) => {
    const next = point(s, Number(ch));
    if (next.events.some((e) => e.type === 'game')) { sets[sets.length - 1].push({ side: Number(ch), from, to: i + 1 }); from = i + 1; }
    if (next.events.some((e) => e.type === 'set')) sets.push([]);
    s = next.state;
  });
  return { sets, from };
}
const ordered = (n) => Array.from({ length: n }, (_, i) => i);
/* Towards a score, [side 0's, side 1's] of games or of points: those played are kept in their order as long as they fit in it,
   then the rest are put in, whoever is behind first. Nothing on the way may finish what the score itself doesn't.
   played: [{ side, add }]; put(side) adds one nobody saw; at() is how it stands; ends(side): whether one more to a side ends it. */
function towards(target, played, put, at, ends) {
  const need = (side) => target[side] - at()[side];
  const last = (side) => need(side) === 1 && need(1 - side) === 0;
  for (const { side, add } of played) {
    // the one that finished it goes on finishing it: what is missing comes before it
    while (need(side) > 0 && ends(side) && need(1 - side) > 0 && !ends(1 - side)) put(1 - side);
    if (need(side) > 0 && (!ends(side) || last(side))) add();
  }
  for (let n = 0; n < 200 && !last(0) && !last(1) && need(0) + need(1) > 0; n++) {
    const first = need(0) <= 0 ? 1 : need(1) <= 0 ? 0 : at()[0] <= at()[1] ? 0 : 1;
    put(ends(first) ? 1 - first : first);
  }
  if (last(0)) put(0); else if (last(1)) put(1);
}
const winsGame = (b, side) => { let s = b.state; const { sets, games } = s; for (let n = 0; n < 60 && s.sets === sets && s.games === games; n++) s = point(s, side).state; return s; };
function gamesTo(b, target, played) {
  const { sets } = b.state;
  const at = () => (b.state.sets === sets ? b.state.games : target);
  const put = (side) => { const { games } = b.state; while (b.state.sets === sets && b.state.games === games) b.fill(side); };
  towards(target, played.map((g) => ({ side: g.side, add: () => { if (!b.fits(g)) { put(g.side); return; } for (let i = g.from; i < g.to; i++) b.take(i); } })), put, at, (side) => winsGame(b, side).sets !== sets);
}
function pointsTo(b, target, match, from) {
  const { sets, games } = b.state;
  const at = () => (b.state.sets === sets && b.state.games === games ? b.state.points : target);
  towards(target, ordered(match.won.length - from).map((n) => ({ side: Number(match.won[from + n]), add: () => b.take(from + n) })), b.fill, at, (side) => { const s = b.after(side); return s.sets !== sets || s.games !== games; });
}

/* What the set being played can stand at, for whoever puts it right: whether these games are a score of it that is still being
   played, or that finishes it (6–4, 7–5; a tie-break's own is played out). */
export function canStand(format, [a, b]) {
  const { games } = format;
  if (!games || a < 0 || b < 0) return false;
  const [most, least] = [Math.max(a, b), Math.min(a, b)];
  if (most <= games) return true;
  return most === games + 1 && least === games - 1;
}
/* The score put right on the Watch, where a game went by unseen: the set being played is taken to these games, and the game to these
   points, as they are counted (3 is 40, and 4 to 3 the advantage; in a tie-break, points). points: null to begin a game. */
export function setScore(left, games, points = null, now = Date.now()) {
  if (isOver(left)) return left;
  const match = takenUp(left, now, PUT);
  const was = stateOf(match);
  const { sets, from } = gamesOf(match);
  const same = was.tiebreak?.match || (games[0] === was.games[0] && games[1] === was.games[1]);
  if (!same && !canStand(was.format, games)) return left;
  const b = rebuilt(match, Math.max(0, Math.round((now - startOfPlay(match)) / 1000)));
  const own = sets[was.sets.length] || [];
  const first = own.length ? own[0].from : from;
  for (let i = 0; i < first; i++) b.take(i);
  if (same) {
    for (let i = first; i < from; i++) b.take(i);
    const [x, y] = was.points;
    if (!points || (points[0] === x && points[1] === y)) for (let i = from; i < match.won.length; i++) b.take(i);
    else if (!was.tiebreak && Math.min(x, y, ...points) >= 3) {
      // from deuce or an advantage to another of them: only what is between
      for (let i = from; i < match.won.length; i++) b.take(i);
      for (let d = points[0] - points[1] - (x - y); d; d -= Math.sign(d)) b.fill(d > 0 ? 0 : 1);
    } else pointsTo(b, points, match, from);
  } else {
    b.now(ruleOf(match.setup.format));
    gamesTo(b, games, own);
    if (points && !b.state.over && b.state.sets.length === was.sets.length) pointsTo(b, points, match, match.won.length);
  }
  const { earlier, ...rest } = match;
  return changed(rest, { ...b.kept(), second: false }, now, PUT);
}

/* A finished match put right on iPhone (Edit Match): its sets as they were, [[6, 4], [3, 6], [2, 1]], a match tie-break's points
   among them. The games that were seen stay where they fit, and with a set as it was, all of it. final: what the third of them was, where
   that isn't what the match was set up with. null where no match can go so. */
export const withSets = (match, sets, final) => setsPut(match, sets, final).kept || null;
/* What it is that no match can have, for whoever is putting it in: 'set' or 'tiebreak', a score one can't have, or 'over', a set after
   the match was won; null where they make a match. */
export const wrongWith = (match, sets, final) => setsPut(match, sets, final).wrong || null;
function setsPut(match, sets, final = match.setup.format.final) {
  const { sets: seen, from } = gamesOf(match);
  const was = stateOf(match);
  const settledBy = (format) => (format.sets === 3 ? { ...format, final } : format);
  const now = { ...match, setup: { ...match.setup, format: settledBy(match.setup.format) }, ...(match.earlier ? { earlier: match.earlier.map((x) => ({ ...x, format: settledBy(x.format) })) } : null) };
  const b = rebuilt(now);
  for (let n = 0; n < sets.length; n++) {
    if (b.state.over) return { wrong: 'over' };
    const target = sets[n].map((x) => Math.max(0, Math.round(Number(x) || 0)));
    let s = b.state;
    const old = was.sets[n];
    // of a set that was a match tie-break, or of one that is now to be, nothing that was seen fits
    const alike = !!s.tiebreak?.match === !!(old ? old.match : was.sets.length === n && was.tiebreak?.match);
    const own = (alike && seen[n]) || [];
    const begins = own.length ? own[0].from : n === was.sets.length ? from : match.won.length;
    const ends = old && own.length ? own[own.length - 1].to : n === was.sets.length ? match.won.length : begins;
    // what it already stands at: a set that was played, or the one they were in, where there still was one
    const stood = old ? (old.match ? old.tiebreak : old.games) : n === was.sets.length && !was.over ? (was.tiebreak?.match ? was.points : was.games) : null;
    const kept = stood && stood[0] === target[0] && stood[1] === target[1] && alike;
    // put right, a set is to what it was to as it ended
    b.now(kept ? null : ends > begins ? ruleAt(now, ends - 1) : ruleOf(now.setup.format));
    s = b.state;
    if (kept) {
      for (let i = begins; i < ends; i++) b.take(i);
    } else if (s.tiebreak?.match) {
      const [most, least] = [Math.max(...target), Math.min(...target)];
      if (most > s.tiebreak.to && most - least > 2) return { wrong: 'tiebreak' };
      pointsTo(b, target, match, alike ? begins : match.won.length);
    } else {
      const { games } = s.format;
      if (Math.max(...target) === games + 1 && Math.min(...target) === games) {
        // to a tie-break, and whoever won that
        const side = target[0] > target[1] ? 0 : 1;
        const tie = own.find((g, k) => k === 2 * games);
        gamesTo(b, [games, games], own.slice(0, 2 * games));
        if (tie && tie.side === side) for (let i = tie.from; i < tie.to; i++) b.take(i);
        else for (let k = 0; k < 7; k++) b.fill(side);
      } else {
        if (!canStand(s.format, target)) return { wrong: 'set' };
        // the points of a tie-break there turns out not to have been are nobody's game
        gamesTo(b, target, own.slice(0, 2 * games));
      }
    }
    // only the last may be left where it stands
    if (n < sets.length - 1 && b.state.sets.length !== n + 1) return { wrong: s.tiebreak?.match ? 'tiebreak' : 'set' };
  }
  return { kept: b.kept() };
}
/* The same with who played: { players, sets, final, retired }, retired 0 or 1 where that side couldn't go on. It stays as long as it was
   played, and is newer than anything the Watch may still have to say of it. null where the sets make no match. */
export const EDITED = 1000;
export function editMatch(match, { players = match.setup.players, sets = null, final = match.setup.format.final, retired = match.retired } = {}) {
  const points = sets ? withSets(match, sets, final) : {};
  if (!points || (sets && !points.won)) return null;
  // games put in last took what was left of it, as nobody saw how long each was
  if (sets && points.filled.endsWith('1') && points.when.length && match.when.length === match.won.length) points.when = [...points.when.slice(0, -1), Math.max(points.when[points.when.length - 1], match.when[match.when.length - 1])];
  const setup = setupOf({ ...match.setup, players, ...(sets ? { format: { ...match.setup.format, final } } : null) });
  const { earlier, ...rest } = match;
  const next = { ...(sets ? rest : match), ...points, setup, second: false, ended: null, retired: null, rev: match.rev + EDITED };
  if (!stateOf(next).over) return { ...next, ended: match.ended || match.at, retired: retired === 0 || retired === 1 ? retired : null };
  return next;
}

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
function resultWords(names, labels, winner, from, retired) {
  const [us, them] = names;
  if (winner == null) return `${labels[0]} v ${labels[1]} ${from(0)}, not finished`;
  if (retired) return `${resultWords(names, labels, winner, from)}, retired`;
  if (us && them) return `${names[winner]} beat ${names[1 - winner]} ${from(winner)}`;
  if (us) return `${us} ${winner === 0 ? 'won' : 'lost'} ${from(0)}`;
  if (them) return `${winner === 0 ? 'Beat' : 'Lost to'} ${them} ${from(0)}`;
  return `${winner === 0 ? 'Won' : 'Lost'} ${from(0)}`;
}

/* The match as the other side has it: theirs first, every point the other way about (Francisco, 31 December 2026: "be able to generate
   reports for the players… I can generate it for me, but should be able to do that for the players as well"). What the Watch measured is
   its wearer's alone, and isn't in it. */
export function turned(match) {
  const { receives, beats, ...rest } = match;
  const { setup } = match;
  return {
    ...rest, setup: { ...setup, players: [setup.players[1], setup.players[0]], server: 1 - setup.server },
    won: match.won.replace(/[01]/g, (side) => (side === '0' ? '1' : '0')), order: match.order.replace(/(.)(.)/g, '$2$1'),
    toss: match.toss && { ...match.toss, won: 1 - match.toss.won }, retired: match.retired == null ? null : 1 - match.retired, body: null, pulse: [],
  };
}

/* What is kept of a match among the past ones: { id, at, names, winner, sets, minutes, words }; null for a match
   without a point. retired: whether the other side couldn't go on. */
export function resultOf(match) {
  if (!match || !match.won) return null;
  const s = stateOf(match);
  const b = board(s);
  const sets = b.sets.slice();
  if (!s.over) sets.push(b.games || s.points.slice());
  const winner = winnerOf(match);
  const retired = !s.over && winner != null;
  const from = (side) => sets.map((g) => `${g[side]}–${g[1 - side]}`).join(' ');
  return {
    id: match.id, at: match.at, names: sideLabels(match.setup), winner, retired, sets,
    minutes: Math.max(1, Math.round((match.at - startOfPlay(match)) / 60000)),
    words: resultWords(sideNames(match.setup), sideLabels(match.setup), winner, from, retired),
  };
}
