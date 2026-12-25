/* A match being set up on iPhone: what New Match says, and what is in each menu that pours out of what is tapped there.
   A menu is a list of items, { id, name, section, on, stays, symbol, danger }: a line between one section and the next, a
   tick by those that are on, and stays where the menu is left open for another. Plain rules, tested (test/look.test.mjs). */
import { cleanName, setupOf } from './match.js';

const NAMES_MOST = 12; // in a menu; the rest are on the Voice page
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

// Those who could stand at this place: the names known, without whoever is in the match already.
export function nameItems(setup, side, i, people) {
  const now = setup.players[side][i];
  const taken = [0, 1].flatMap((x) => seated(setup, x)).filter((n) => n && n !== now);
  const known = [...new Set([...(now ? [now] : []), ...people])].filter((n) => !taken.includes(n)).slice(0, NAMES_MOST);
  return [
    ...known.map((name) => ({ id: `=${name}`, name, section: 0, on: name === now })),
    { id: 'new', name: 'New Name…', section: 1, symbol: 'plus' },
    ...(now ? [{ id: 'none', name: 'No Name', section: 1, symbol: 'xmark' }] : []),
  ];
}
export const named = (setup, side, i, name) => setupOf({ ...setup, players: setup.players.map((pair, x) => (x === side ? pair.map((n, k) => (k === i ? cleanName(name) : n)) : pair)) });

export const lengthWords = (setup) => (setup.format.sets === 1 ? 'One Set' : 'Best of Three');
export function formatItems(setup) {
  const f = setup.format;
  return [
    { id: 'singles', name: 'Singles', section: 0, on: setup.kind !== 'doubles' },
    { id: 'doubles', name: 'Doubles', section: 0, on: setup.kind === 'doubles' },
    { id: 'one', name: 'One Set', section: 1, on: f.sets === 1, stays: true },
    { id: 'three', name: 'Best of Three', section: 1, on: f.sets === 3, stays: true },
    ...(f.sets === 3 ? [{ id: 'final', name: 'Match Tie-Break', section: 2, on: f.final === 'tiebreak', stays: true }] : []),
    { id: 'deciding', name: 'Sudden-Death Deuce', section: 2, on: f.deciding, stays: true },
    { id: 'timed', name: 'Timed Change of Ends', section: 2, on: f.timed, stays: true },
  ];
}
export function formatPicked(setup, id) {
  const f = setup.format;
  if (id === 'singles' || id === 'doubles') return setupOf({ ...setup, kind: id });
  const patch = { one: { sets: 1 }, three: { sets: 3 }, final: { final: f.final === 'tiebreak' ? 'set' : 'tiebreak' }, deciding: { deciding: !f.deciding }, timed: { timed: !f.timed } }[id];
  // the last set is kept as it was chosen while One Set is looked at
  return patch ? { ...setup, format: { ...f, ...patch } } : setup;
}

/* The match New Match starts from: the one set up last, else the last one played, with the other side serving. */
export function nextSetup(kept, matches) {
  if (kept) return setupOf(kept);
  const last = matches[0];
  return last ? setupOf({ ...last.setup, server: other(last.setup.server) }) : setupOf(null);
}
