/* A match as it is kept, on the Apple Watch and the iPhone alike. The score is never kept, only who won each point,
   and it is worked out again from them (score.js): taking a point back is dropping the last one, and a match reads
   back exactly wherever it is sent.

     { v: 2, id, rev, at, setup, won, when, faults, second, toss, body, ended }
       id      when it began (an ISO time): what tells one match from another
       rev     how many times it has been changed: of two copies of one match, the higher is the newer
       at      when it was last changed (ms)
       won     who won each point, in order: '0110…'
       when    when each was given, in seconds from the start: [31, 58, …]
       faults  how many serves missed before each: '0102…', a 2 being a double fault; '' when it isn't known for all of them
       second  whether the point now being played is on a second serve
       toss    null, or { won: the side that won the toss, serve: whether it chose to serve }
       body    null, or what the Watch measured of its wearer: { kcal, heart, peak, metres }
       ended   null, or when it was ended before it was won (ms)
       setup   { kind: 'singles' | 'doubles', players: [[a, b], [c, d]], server: 0 | 1, format }

   Matches are played on the Watch alone; iPhone shows them and makes their reels (stats.js). The Watch's twin is
   targets/watch/Match.swift, and what is played here is what it is held to (test/golden.json). */
import { FORMAT, board, newScore, point } from './score.js';
import { announce, correction, faulted, opening, say, whoFor } from './calls.js';
import { fnv } from './names.js';

const NAME_MOST = 20;
export const SETUP = { kind: 'singles', players: [['', ''], ['', '']], server: 0, format: { ...FORMAT } };

export const cleanName = (name) => String(name == null ? '' : name).replace(/\s+/g, ' ').trim().slice(0, NAME_MOST).trim();

export function formatOf(f) {
  const x = f && typeof f === 'object' ? f : {};
  return { sets: x.sets === 1 ? 1 : 3, final: x.final === 'tiebreak' && x.sets !== 1 ? 'tiebreak' : 'set', deciding: x.deciding === true };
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

// What a side is called on the screen when it has no name: the scorer's own is You, or Us in doubles.
export const ownSide = (setup) => (setup.kind === 'doubles' ? 'Us' : 'You');
export const sideLabels = (setup) => sideNames(setup).map((n, i) => n || (i === 0 ? ownSide(setup) : 'Them'));

export function formatWords(format) {
  const f = formatOf(format);
  const out = [f.sets === 1 ? 'One set' : 'Best of three'];
  if (f.final === 'tiebreak') out.push('match tie-break');
  if (f.deciding) out.push('deciding point');
  return out.join(' · ');
}

const count = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : 0);
const faultsOf = (m) => (typeof m.faults === 'string' && m.faults.length === m.won.length && /^[012]*$/.test(m.faults) ? m.faults : '');
const tossOf = (t) => (t && typeof t === 'object' && (t.won === 0 || t.won === 1) ? { won: t.won, serve: t.serve !== false } : null);
export function bodyOf(b) {
  if (!b || typeof b !== 'object') return null;
  const out = { kcal: count(b.kcal), heart: count(b.heart), peak: count(b.peak), metres: count(b.metres) };
  return out.kcal || out.heart || out.metres ? out : null;
}

export function startMatch(setup, now = Date.now(), toss = null) {
  return { v: 2, id: new Date(now).toISOString(), rev: 1, at: now, setup: setupOf(setup), won: '', when: [], faults: '', second: false, toss: tossOf(toss), body: null, ended: null };
}

// A match as it was kept or sent, or null if it isn't one.
export function readMatch(m) {
  if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !m.id || typeof m.won !== 'string' || !/^[01]*$/.test(m.won) || !m.setup) return null;
  const when = Array.isArray(m.when) && m.when.length === m.won.length ? m.when.map((t) => Math.max(0, Math.round(Number(t) || 0))) : [];
  return {
    v: 2, id: m.id, rev: Number(m.rev) > 0 ? Math.floor(m.rev) : 1, at: Number(m.at) || 0,
    setup: setupOf(m.setup), won: m.won, when, faults: faultsOf(m), second: m.second === true, toss: tossOf(m.toss), body: bodyOf(m.body), ended: Number(m.ended) > 0 ? Number(m.ended) : null,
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

const changed = (match, patch, now) => ({ ...match, ...patch, rev: match.rev + 1, at: now });

// Which wording a call has: a match starts on either, and it turns with every game.
const start = (match) => fnv(match.id) % 2;
export function wayOf(match, state = stateOf(match)) {
  return start(match) + state.games[0] + state.games[1] + state.sets.reduce((n, x) => n + (x.match ? 1 : x.games[0] + x.games[1]), 0);
}

/* Each of these returns { match, call }: the match as it now is, and what the umpire says of it ([] for nothing).
   said: whether each side's name is recorded, so can be said. */
export const begin = (match, said) => ({ match, call: opening(stateOf(match), whoFor(sideNames(match.setup), said), start(match)) });

// The point goes to a side. missed: how many serves missed first; left out, it is as the net was tapped (fault, below).
export function give(match, side, said, options = {}, now = Date.now(), missed = match.second ? 1 : 0) {
  const before = stateOf(match);
  if (isOver(match) || (side !== 0 && side !== 1)) return { match, call: [] };
  const { state, events } = point(before, side);
  const when = match.when.length === match.won.length ? match.when.concat(Math.max(0, Math.round((now - Date.parse(match.id)) / 1000))) : [];
  const faults = match.faults.length === match.won.length ? match.faults + missed : '';
  const next = changed(match, { won: match.won + side, when, faults, second: false }, now);
  memo.set(next, state);
  const call = announce(state, events, whoFor(sideNames(match.setup), said), { ...options, way: wayOf(next, state) });
  return { match: next, call: missed === 2 && options.faults ? [...faulted(), ...call] : call };
}

/* A serve missed: the net tapped. The first makes it a second serve, the second gives the point to whoever is receiving.
   options.faults: whether the umpire says so. */
export function fault(match, said, options = {}, now = Date.now()) {
  if (isOver(match)) return { match, call: [] };
  if (match.second) return give(match, 1 - boardOf(match).server, said, options, now, 2);
  return { match: changed(match, { second: true }, now), call: options.faults ? faulted() : [] };
}

/* The last tap taken back: a serve missed, with nothing said, or a point, and with it the serve it was played on. */
export const canTakeBack = (match) => !!match && !match.ended && (match.second || match.won.length > 0);
export function takeBack(match, said, now = Date.now()) {
  if (!canTakeBack(match)) return { match, call: [] };
  if (match.second) return { match: changed(match, { second: false }, now), call: [] };
  const next = changed(match, { won: match.won.slice(0, -1), when: match.when.slice(0, -1), faults: match.faults.slice(0, -1), second: Number(match.faults.slice(-1)) > 0 }, now);
  // it turns with every correction: they come one after another
  return { match: next, call: correction(stateOf(next), whoFor(sideNames(match.setup), said), start(match) + next.rev) };
}

export const sayAgain = (match, said) => ({ match, call: say(stateOf(match), whoFor(sideNames(match.setup), said), wayOf(match)) });

// The other side serves: for a match set up the wrong way round. The points stay as they are.
export function changeServer(match, now = Date.now()) {
  if (isOver(match)) return { match, call: [] };
  return { match: changed(match, { setup: { ...match.setup, server: 1 - match.setup.server } }, now), call: [] };
}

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
    minutes: Math.max(1, Math.round((match.at - Date.parse(match.id)) / 60000)),
    words: resultWords(sideNames(match.setup), sideLabels(match.setup), s.winner, from),
  };
}
