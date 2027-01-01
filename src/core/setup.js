/* A match being set up on iPhone, a step at a time (screens/New.js): who is playing and how it is played; and who can serve first, which is
   said once it has begun (screens/Opening.js). Plain rules,
   tested (test/look.test.mjs). */
import { cleanName, setupOf } from './match.js';
import { WARM, warmFor } from './score.js';

export const seats = (setup) => (setup.kind === 'doubles' ? [0, 1] : [0]);

// where nobody is named yet
export const seatWords = (setup, side, i) => (side ? 'Opponent' : i ? 'Partner' : 'You');
const seated = (setup, side) => seats(setup).map((i) => setup.players[side][i]);

/* Whoever can serve first, yours before theirs: each player where both of a pair are known, else their side. */
export function servers(setup) {
  const two = setup.kind === 'doubles';
  return [0, 1].flatMap((side) => {
    const names = seated(setup, side);
    if (names.length === 2 && names[0] && names[1]) return names.map((name, i) => ({ id: `${side}${i}`, side, name }));
    return [{ id: `${side}`, side, name: names.find(Boolean) || (side ? (two ? 'Opponents' : 'Opponent') : two ? 'Us' : 'You') }];
  });
}
// what was picked there: the side, and which of its two, or null
export const serverPicked = (id) => ({ server: Number(id[0]), player: id.length > 1 ? Number(id[1]) : null });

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
export const lengths = ({ format }) => LENGTHS.map(([id, name]) => ({ id, name, on: lengthOf(format) === id }));
/* The rules that go with it, only those it has a use for: how it is scored, then its clocks. any: whether the Watch has a warm-up of any
   length (state.js), which is then called as it starts and as it is over; one from before 1.5.0 (20) has five minutes and "Time." behind:
   whether opening the Watch's app of the same day as iPhone's would change that. */
export function rules({ format: f }, any = true, behind = false) {
  const length = lengthOf(f);
  return {
    score: [
      length === 'three' || length === 'one' ? { id: 'short', name: 'Short Sets', detail: 'First to four games, not six.', on: short(f) } : null,
      length === 'three' ? { id: 'final', name: 'Match Tie-Break', detail: 'First to ten at one set all.', on: f.final === 'tiebreak' } : null,
      length === 'tiebreak' ? null : { id: 'deciding', name: 'Sudden-Death Deuce', detail: 'The next point wins the game.', on: f.deciding },
    ].filter(Boolean),
    clock: [
      { id: 'warm', name: 'Warm-Up', detail: any ? 'Called as it starts and ends.' : behind ? 'Five minutes. To set how long, open the latest version of Umpire on Apple Watch.' : 'Five minutes before the first point.', on: f.warm, minutes: any ? warmFor(f) : null },
      length === 'tiebreak' ? null : { id: 'timed', name: 'Timed Change of Ends', detail: '90 seconds, then time is called.', on: f.timed },
    ].filter(Boolean),
  };
}
// a length chosen, or a rule turned on or off
export function ruled(setup, id) {
  const f = setup.format;
  const games = short(f) ? 4 : 6;
  const patch = {
    one: { sets: 1, games }, three: { sets: 3, games }, pro: { sets: 1, games: 8 }, tiebreak: { sets: 1, games: 0 }, short: { games: short(f) ? 6 : 4 },
    final: { final: f.final === 'tiebreak' ? 'set' : 'tiebreak' }, deciding: { deciding: !f.deciding }, timed: { timed: !f.timed }, warm: { warm: !f.warm },
  }[id];
  return patch ? { ...setup, format: { ...f, ...patch } } : setup;
}

// the warm-up made so many minutes long, as far as it goes either way
export const warmUpFor = (setup, minutes) => setupOf({ ...setup, format: { ...setup.format, warmFor: Math.min(WARM.most, Math.max(WARM.least, minutes)) } });

/* A new match has nobody in it (Francisco, 27 December 2026: "a new match should always have empty players, right now it seems to be
   starting from the last match's value") but oneself, where it is known who that is (1 January 2027: "on the "you" section; shouldn't that be pre
   populated with you already?"; players.js youOf): only how it is played is as it was. */
export const afresh = (setup, you = '') => setupOf({ ...setup, players: [[you || '', ''], ['', '']], server: 0 });
