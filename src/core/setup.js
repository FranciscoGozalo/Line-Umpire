/* A match being set up on iPhone: what New Match says, who is playing, and what is in each menu that pours out of what is tapped.
   A menu is a list of items, { id, name, section, on, stays, symbol, danger }: a line between one section and the next, a
   tick by those that are on, and stays where the menu is left open for another. Plain rules, tested (test/look.test.mjs). */
import { cleanName, setupOf } from './match.js';

const other = (side) => 1 - side;
export const seats = (setup) => (setup.kind === 'doubles' ? [0, 1] : [0]);

// where nobody is named yet
export const seatWords = (setup, side, i) => (side ? 'Opponent' : i ? 'Partner' : 'You');
const seated = (setup, side) => seats(setup).map((i) => setup.players[side][i]);

/* Who serves first, in words: the player where one is known, else their side. first: which of the pair, or null. */
export function serveWords(setup, first = null) {
  const names = seated(setup, setup.server);
  const both = names.length === 2 && names[0] && names[1];
  const name = both && first != null ? names[first] : both ? names.join(' & ') : names.find(Boolean);
  const two = setup.kind === 'doubles';
  if (!name) return setup.server ? (two ? 'Opponents Serve' : 'Opponent Serves') : two ? 'We Serve' : 'You Serve';
  return `${name} ${both && first == null ? 'Serve' : 'Serves'}`;
}
// The same where it has only so much room, in points: the name alone, which the ball beside it explains.
export const serveIn = (setup, first, room) => { const words = serveWords(setup, first); return words.length * 8.2 > room ? words.replace(/ Serves?$/, '') : words; };
export function serveItems(setup, first = null) {
  const out = [];
  for (const side of [0, 1]) {
    const names = seated(setup, side);
    const on = (i) => setup.server === side && (i == null || first === i || (first == null && i === 0));
    if (names.length === 2 && names[0] && names[1]) names.forEach((name, i) => out.push({ id: `${side}${i}`, name, section: 0, on: on(i) }));
    else out.push({ id: `${side}`, name: names.find(Boolean) || (side ? (setup.kind === 'doubles' ? 'Opponents' : 'Opponent') : setup.kind === 'doubles' ? 'Us' : 'You'), section: 0, on: on(null) });
  }
  return [...out, { id: 'toss', name: 'Toss a Coin', section: 1, symbol: 'circle.lefthalf.filled' }];
}
// what was picked there: { server, first }, or null for the coin
export function servePicked(id) {
  if (id === 'toss') return null;
  return { server: Number(id[0]), first: id.length > 1 ? Number(id[1]) : null };
}

/* Who is playing, picked from the players kept here (screens/Who.js), as The Tennis Broker's New Session has them: a seat is
   { side, i }, yours first, then beside you, then theirs. */
const same = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
export const seatsOf = (setup) => [0, 1].flatMap((side) => seats(setup).map((i) => ({ side, i })));
export const seatOf = (setup, name) => seatsOf(setup).find(({ side, i }) => same(setup.players[side][i], name)) || null;
export const emptySeat = (setup) => seatsOf(setup).find(({ side, i }) => !setup.players[side][i]) || null;
export const nobody = (setup) => !seatsOf(setup).some(({ side, i }) => setup.players[side][i]);
// a player taken out of wherever they are, a partner's place that singles hides among them
export const without = (setup, name) => ({ ...setup, players: setup.players.map((pair) => pair.map((n) => (same(n, name) ? '' : n))) });
/* A player tapped: out of their seat if they have one, else into the seat being filled, `at`. { setup, at }: at is the seat the
   next one tapped takes, the same one again once there is none empty. */
export function seat(setup, name, at) {
  const had = seatOf(setup, name);
  if (had) return { setup: without(setup, name), at: had };
  const next = named(without(setup, name), at.side, at.i, name);
  return { setup: next, at: emptySeat(next) || at };
}
export const named = (setup, side, i, name) => setupOf({ ...setup, players: setup.players.map((pair, x) => (x === side ? pair.map((n, k) => (k === i ? cleanName(name) : n)) : pair)) });

/* How long it is, one of four (Francisco, 26 December 2026, of a court booked for an hour): with sets, they can be short ones too. */
const LENGTHS = [['three', 'Best of Three'], ['one', 'One Set'], ['pro', 'Pro Set to 8'], ['tiebreak', 'Match Tie-Break to 10']];
const lengthOf = ({ sets, games }) => (sets === 3 ? 'three' : games === 0 ? 'tiebreak' : games === 8 ? 'pro' : 'one');
const short = (f) => f.games === 4;
export const lengthWords = ({ format: f }) => ({ three: short(f) ? 'Short Sets' : 'Best of Three', one: short(f) ? 'One Short Set' : 'One Set', pro: 'Pro Set', tiebreak: 'Match Tie-Break' }[lengthOf(f)]);
export function formatItems(setup) {
  const f = setup.format;
  const length = lengthOf(f);
  const sets = length === 'three' || length === 'one';
  return [
    { id: 'singles', name: 'Singles', section: 0, on: setup.kind !== 'doubles' },
    { id: 'doubles', name: 'Doubles', section: 0, on: setup.kind === 'doubles' },
    ...LENGTHS.map(([id, name]) => ({ id, name, section: 1, on: length === id, stays: true })),
    ...(sets ? [{ id: 'short', name: 'Short Sets to 4', section: 2, on: short(f), stays: true }] : []),
    ...(length === 'three' ? [{ id: 'final', name: 'Tie-Break at One Set All', section: 2, on: f.final === 'tiebreak', stays: true }] : []),
    ...(length === 'tiebreak' ? [] : [{ id: 'deciding', name: 'Sudden-Death Deuce', section: 2, on: f.deciding, stays: true }, { id: 'timed', name: 'Timed Change of Ends', section: 2, on: f.timed, stays: true }]),
    { id: 'warm', name: 'Five-Minute Warm-Up', section: 3, on: f.warm, stays: true },
  ];
}
export function formatPicked(setup, id) {
  const f = setup.format;
  if (id === 'singles' || id === 'doubles') return setupOf({ ...setup, kind: id });
  const games = short(f) ? 4 : 6;
  const patch = {
    one: { sets: 1, games }, three: { sets: 3, games }, pro: { sets: 1, games: 8 }, tiebreak: { sets: 1, games: 0 }, short: { games: short(f) ? 6 : 4 },
    final: { final: f.final === 'tiebreak' ? 'set' : 'tiebreak' }, deciding: { deciding: !f.deciding }, timed: { timed: !f.timed }, warm: { warm: !f.warm },
  }[id];
  return patch ? { ...setup, format: { ...f, ...patch } } : setup;
}

/* The match New Match starts from: the one set up last, else the last one played, with the other side serving. */
export function nextSetup(kept, matches) {
  if (kept) return setupOf(kept);
  const last = matches[0];
  return last ? setupOf({ ...last.setup, server: other(last.setup.server) }) : setupOf(null);
}
