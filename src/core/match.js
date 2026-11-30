/* A match as the app keeps it: who is playing, in what format, and who won each point. The score itself is never
   kept: it is worked out again from the points (score.js), so taking a point back is dropping the last one, and a
   match can be kept in a file, sent anywhere, and read back exactly. Plain JavaScript: no React, no Expo.

   The setup (chosen on the Match page, remembered for the next one):
     kind      'singles' or 'doubles'
     players   [[side 0's first names], [side 1's]]: one name a side in singles, two in doubles
     server    the side serving first (0 or 1)
     near      the side starting at the phone's end (with the score, it gives each serve's box: serveOf)
     format    score.js's format (DEFAULT_FORMAT and the choices of FORMAT below)
     fromOuts  points from calls: an "Out" on one half gives the point to the side at that end (the ball was hit out
               by the other), and a double fault to the receiver (afterCall)

   The match:
     { started, setup, points: [{ to, by, t }], ended }
   started and ended are times (ISO strings; ended null while it is being played), each point the side it went to
   (0 or 1), how it was given ('tap' on the phone, 'out' from a call, 'fault' from a double fault, 'watch' from the
   Apple Watch, 'live' from a second phone following over the live link: src/core/live.js), and when, in seconds from
   the start. */
import { DEFAULT_FORMAT, announce, callPlay, endOf, gameScoreWords, newMatch, numberWord, point, scoreboard, scoreLine, serverNow, sideNow } from './score.js';

export { scoreboard, scoreLine };

const NAME_MOST = 20;

export const SETUP = {
  kind: 'singles',
  players: [['', ''], ['', '']],
  server: 0,
  near: 0,
  format: { ...DEFAULT_FORMAT },
  fromOuts: true,
};

// A first name as it is kept: no spaces at its ends or doubled inside, and not too long to show.
export function cleanName(name) {
  return String(name || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MOST).trim();
}

// The setup with everything in it, whatever was kept before (a field missing, a name too long).
export function setupOf(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const players = [0, 1].map((side) => {
    const kept = Array.isArray(s.players) && Array.isArray(s.players[side]) ? s.players[side] : [];
    return [String(kept[0] || ''), String(kept[1] || '')];
  });
  return {
    kind: s.kind === 'doubles' ? 'doubles' : 'singles',
    players,
    server: s.server === 1 ? 1 : 0,
    near: s.near === 1 ? 1 : 0,
    format: formatOf(choiceOf(s.format || DEFAULT_FORMAT)),
    fromOuts: s.fromOuts !== false,
  };
}

// Each side's name as the chair says it and the screen shows it: "Ana", or "Ana & Ben" in doubles.
export function sideNames(setup) {
  return [0, 1].map((side) => {
    const [a, b] = setup.players[side].map(cleanName);
    if (setup.kind !== 'doubles') return a;
    return a && b ? `${a} & ${b}` : a || b;
  });
}

// Every name the format needs has been given.
export function setupReady(setup) {
  const need = setup.kind === 'doubles' ? 2 : 1;
  return setup.players.every((side) => side.slice(0, need).every((n) => cleanName(n)));
}

/* The format in a few plain choices, as the Match page asks for it:
     sets           3 (best of three) or 1
     tiebreak       a tie-break at 6–6 (else a set goes on until one side is two games ahead)
     matchTiebreak  a match tie-break to ten in place of the final set (best of three only)
     noAd           one deciding point at deuce */
export function choiceOf(format) {
  const f = { ...DEFAULT_FORMAT, ...(format || {}) };
  return {
    sets: f.bestOf === 1 ? 1 : 3,
    tiebreak: f.tiebreakAt != null,
    matchTiebreak: f.bestOf !== 1 && f.finalSet === 'matchTiebreak',
    noAd: !!f.noAd,
  };
}

export function formatOf(choice) {
  const c = choice || {};
  const sets = c.sets === 1 ? 1 : 3;
  return {
    ...DEFAULT_FORMAT,
    bestOf: sets,
    tiebreakAt: c.tiebreak === false ? null : DEFAULT_FORMAT.games,
    finalSet: sets === 3 && c.matchTiebreak ? 'matchTiebreak' : 'tiebreak',
    noAd: !!c.noAd,
  };
}

// The format in a sentence or two: "Best of three sets with a tie-break at 6–6."
export function formatWords(format) {
  const c = choiceOf(format);
  const g = (format && format.games) || DEFAULT_FORMAT.games;
  let words = `${c.sets === 1 ? 'One set' : 'Best of three sets'}${c.tiebreak ? ` with a tie-break at ${g}–${g}` : `, played on at ${g}–${g} until one side is two games ahead`}`;
  if (c.matchTiebreak) words += `, and a match tie-break to ${numberWord((format && format.matchTiebreakTo) || DEFAULT_FORMAT.matchTiebreakTo)} in place of a final set`;
  words += '.';
  if (c.noAd) words += ' No-ad: one deciding point at deuce.';
  return words;
}

// ---------- the match ----------

const iso = (ms) => new Date(ms).toISOString();

export function startMatch(setup, now = Date.now()) {
  return { started: iso(now), setup: setupOf(setup), points: [], ended: null };
}

const memo = new WeakMap();

// The score, worked out from the points (score.js's state).
export function stateOf(match) {
  if (!match) return null;
  if (memo.has(match)) return memo.get(match);
  const st = match.setup;
  let s = newMatch({ names: sideNames(st), server: st.server, nearEnd: st.near, format: st.format });
  for (const p of match.points) s = point(s, p.to).state;
  // the chain of earlier states that point() keeps is not needed: the points are
  s = { ...s, prev: null };
  memo.set(match, s);
  return s;
}

/* A point to side 0 or 1. Returns { match, state, events, said }: the match with the point added, the score after
   it, what happened (score.js's events) and what the chair says (announce). A match that is over takes no more. */
export function give(match, to, by = 'tap', now = Date.now()) {
  const before = stateOf(match);
  if (!before || before.over || (to !== 0 && to !== 1)) return { match, state: before, events: [], said: [] };
  const r = point(before, to);
  const t = Math.max(0, Math.round((now - Date.parse(match.started)) / 100) / 10);
  const next = { ...match, points: match.points.concat([{ to, by, t }]) };
  const state = { ...r.state, prev: null };
  memo.set(next, state);
  return { match: next, state, events: r.events, said: announce(state, r.events) };
}

/* The last point taken back, however it was given. Returns { match, state, taken, said }: taken is the point
   dropped (null if there was none), said what the chair says: "Correction." and the score as it now stands. */
export function takeBack(match) {
  if (!match || !match.points.length) return { match, state: stateOf(match), taken: null, said: [] };
  const next = { ...match, points: match.points.slice(0, -1) };
  const state = stateOf(next);
  return { match: next, state, taken: match.points[match.points.length - 1], said: ['Correction.', `${standingWords(state)}.`] };
}

// The score in this game as it stands, said as the chair would: "Thirty–fifteen", "Love–all", "Zero–all".
export function standingWords(state) {
  return gameScoreWords(state) || (state.tiebreak ? 'Zero–all' : 'Love–all');
}

export function endMatch(match, now = Date.now()) {
  return match && !match.ended ? { ...match, ended: iso(now) } : match;
}

// The side that wins the point when a ball is called out on this half ('near': the phone's end): the side at that end.
export function pointFromOut(state, half) {
  return half === 'near' ? state.nearEnd : 1 - state.nearEnd;
}

// What the chair says before the first point: "Sam to serve. Play."
export const opening = (state) => callPlay(state);

/* The serve about to be made: the side serving and receiving, where it comes from (the server's end, 'near' being the
   phone's, and court, 'deuce' or 'ad': the umpire's serveFrom, which gives the box), and whether it is the second.
   `faults` is what Calling keeps of the faults called on the point being played ({ points, n }: how many points had
   been played when they were called, and how many): it counts only while no point has been given or taken back
   since. null once the match is over. */
export function serveOf(match, faults = null) {
  const s = stateOf(match);
  if (!s || s.over) return null;
  const server = serverNow(s);
  const second = !!faults && faults.points === match.points.length && faults.n >= 1;
  return { server, receiver: 1 - server, end: endOf(s, server), court: sideNow(s), second };
}

/* A fault called on the serve: the faults on this point with it, and whether it was the second, a double fault, whose
   point goes to the receiver (`to`, given as give(match, to, 'fault')). After a double fault the next serve is a
   first serve again. */
export function faultOn(match, faults = null) {
  const at = serveOf(match, faults);
  if (!at) return { faults: null, double: false, to: null };
  if (at.second) return { faults: null, double: true, to: at.receiver };
  return { faults: { points: match.points.length, n: 1 }, double: false, to: null };
}

/* What a call said on court does to the match being played, as Calling applies it: an "Out" in a rally gives the point
   to the side at that end of the court (the other side hit it out); a "Fault" counts against the serve, and a second
   on the same point (a double fault) gives the point to the receiver. Only a call that was said counts (a muted one,
   or one too close to call, gives nothing and counts as no fault), and a point only with points from calls on
   (setup.fromOuts). `call` is { serve, said, half } (half: where the ball landed). Returns { faults, to, by, second }:
   the faults to keep for the point, the side to give the point to (null for none) and how ('out' or 'fault'), and
   whether the serve was the second. */
export function afterCall(match, faults, { serve = false, said = false, half = null } = {}) {
  const s = match ? stateOf(match) : null;
  if (!s || s.over) return { faults, to: null, by: null, second: false };
  if (serve) {
    const second = serveOf(match, faults).second;
    if (!said) return { faults, to: null, by: null, second };
    const f = faultOn(match, faults);
    return { faults: f.faults, to: f.double && match.setup.fromOuts ? f.to : null, by: 'fault', second };
  }
  return { faults, to: said && match.setup.fromOuts && (half === 'near' || half === 'far') ? pointFromOut(s, half) : null, by: 'out', second: false };
}

// ---------- the sentences to have ready ----------

/* Sentences with the players' names that a match is likely to need, made as soon as the names are known: each
   side's game, advantage, serve, set and match lines, and the few the same for everyone that are not recorded. */
export function aheadPhrases(setup) {
  const names = sideNames(setup).filter(Boolean);
  const f = setup.format || DEFAULT_FORMAT;
  const out = [];
  for (const n of names) {
    out.push(`Game, ${n}.`, `${n} to serve.`);
    if (!f.noAd) out.push(`Advantage ${n}.`);
    if (f.bestOf > 1) out.push(`Game and first set, ${n}.`, `Game and second set, ${n}.`);
    out.push(`Game, set and match, ${n}.`);
  }
  out.push('First game.', 'Change ends.', 'Correction.');
  if (f.tiebreakAt != null) out.push('Tie-break.');
  return [...new Set(out)];
}

// Everything the chair could say after the next point, whichever way it goes: what to have ready while it is played.
export function nextSentences(state) {
  if (!state || state.over) return [];
  const out = [];
  for (const to of [0, 1]) {
    const r = point(state, to);
    out.push(...announce(r.state, r.events));
  }
  return [...new Set(out)];
}

// ---------- the result ----------

/* What is kept of a match once it is over or ended: when, who, the score, and who won (null if it was ended before
   anyone had). words: "Ana beat Ben 6–4 3–6 10–7", or "Ana v Ben 6–4 2–1, not finished". */
export function resultOf(match) {
  const s = stateOf(match);
  const board = scoreboard(s);
  const names = board.names;
  const sets = board.sets.map((g) => g.slice());
  if (!s.over && (s.games[0] || s.games[1] || !sets.length)) sets.push(s.games.slice());
  const from = (side) => sets.map((g) => `${g[side]}–${g[1 - side]}`).join(' ');
  const words = s.over
    ? `${names[s.winner]} beat ${names[1 - s.winner]} ${from(s.winner)}`
    : `${names[0]} v ${names[1]} ${from(0)}, not finished`;
  return {
    started: match.started,
    ended: match.ended || null,
    names,
    kind: match.setup.kind,
    winner: s.over ? s.winner : null,
    sets,
    points: match.points.length,
    words,
  };
}
