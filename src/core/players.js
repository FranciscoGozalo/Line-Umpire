/* Each player over time, from the matches iPhone keeps: how many they have won, how they served, and who with
   (Francisco, 25 December 2026: "Add your other improvements"). A player is their first name as it was typed on the
   Watch, whatever its capitals; a side with no name is nobody's.

   A match counts among those played once somebody has won it, by the score or because the other side couldn't go on: one not
   finished is kept and shown, and is in nobody's record.

   In singles a side's figures are its player's own; in doubles they are only where it was said who served
   (match.js serverOf), and a match without that still counts among those played and won. */
import { resultOf, winnerOf } from './match.js';
import { percent, servedRows, statsOf } from './stats.js';

const same = (name) => name.toLowerCase();

// a match's numbers are worked out once, however many pages show them
const known = new WeakMap();
export const statsFor = (match) => {
  if (!known.has(match)) known.set(match, statsOf(match));
  return known.get(match);
};

// Where a player was in a match: { side, i }, or null. name: in small letters.
export function placeOf(match, name) {
  const each = match.setup.kind === 'doubles' ? [0, 1] : [0];
  for (const side of [0, 1]) for (const i of each) if (match.setup.players[side][i] && same(match.setup.players[side][i]) === name) return { side, i };
  return null;
}

// How a player served in a match, as stats.js servedRows takes it, or null where it isn't known.
export function servedIn(match, { side, i }) {
  const s = statsFor(match);
  if (!s) return null;
  const faults = !!match.faults && s.tapped[side];
  if (match.setup.kind === 'doubles') {
    const own = s.players.find((p) => p.side === side && p.i === i);
    return own && own.serve.of ? { ...own, faults, aces: s.shots && own.aces } : null;
  }
  const at = ({ won, of }) => ({ won: won[side], of: of[side] });
  return s.serve.of[side] ? { serve: at(s.serve), first: at(s.first), second: at(s.second), missed: s.missed[side], doubles: s.doubles[side], aces: s.shots && s.shots.aces[side], held: at(s.held), faults } : null;
}

const none = () => ({ serve: { won: 0, of: 0 }, first: { won: 0, of: 0 }, second: { won: 0, of: 0 }, held: { won: 0, of: 0 }, missed: 0, doubles: 0, aces: null, faults: false });
/* Several matches' serving put together. Those whose faults nobody tapped say nothing of first and second serves, so they
   are left out of those and kept in the rest. */
export function together(all) {
  const out = none();
  const add = (to, x) => { to.won += x.won; to.of += x.of; };
  for (const s of all) {
    add(out.serve, s.serve);
    add(out.held, s.held);
    if (s.aces != null) out.aces = (out.aces || 0) + s.aces;
    if (!s.faults) continue;
    out.faults = true;
    add(out.first, s.first);
    add(out.second, s.second);
    out.missed += s.missed;
    out.doubles += s.doubles;
  }
  return out;
}

/* Everyone who has played, whoever played last first: { name, played, won }. matches: the latest first, as they are kept. */
export function playersOf(matches) {
  const all = new Map();
  for (const m of matches) {
    const w = winnerOf(m);
    m.setup.players.forEach((pair, side) => pair.forEach((name, i) => {
      if (!name || (i && m.setup.kind !== 'doubles')) return;
      const key = same(name);
      const p = all.get(key) || { name, played: 0, won: 0, seen: null };
      if (p.seen === m.id) return;
      if (w != null) p.played++;
      if (w === side) p.won++;
      p.seen = m.id;
      all.set(key, p);
    }));
  }
  return [...all.values()].map(({ name, played, won }) => ({ name, played, won }));
}

/* The players kept here, A to Z, each with how they have done: { name, played, won }. people: their names (state.js), in the
   order they were last used. */
export function rosterOf(people, matches) {
  const done = new Map(playersOf(matches).map((p) => [same(p.name), p]));
  return people.map((name) => ({ played: 0, won: 0, ...done.get(same(name)), name })).sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}

/* Who "You" is: whoever has been in that seat most often in the latest ten matches it was named in, the later of two alike, by the name they go by now;
   null where nobody has, or where they have been taken off the list since. One match played by somebody else with one's Watch changes nothing. */
const LATEST = 10;
export function youOf(people, matches) {
  const sat = new Map();
  let n = 0;
  for (const m of matches) {
    const name = m.setup.players[0][0];
    if (!name) continue;
    if (++n > LATEST) break;
    sat.set(same(name), (sat.get(same(name)) || 0) + 1); // in the order they were last there
  }
  const [most] = [...sat].sort((a, b) => b[1] - a[1]); // the later stays first of two alike
  return (most && people.find((p) => same(p) === most[0])) || null;
}

/* One of them: { name, played, won, matches: theirs, the latest first,
     form      whether each of those was won, the latest first; run: how many of the latest went the same way
     more      what else their matches say (moreOf)
     line      points won on serve in each match it is known for, the first played first: [{ id, percent }]
     rows      servedRows over all of them, each with last: the same figure in their latest match, or null with only one
     partners  [{ name, played, won }], whoever they have played with most first
     opponents the same against each, with last: their latest match together, { id, words: its sets, theirs first } };
   null for nobody. */
export function playerOf(matches, name) {
  const key = same(name || '');
  const theirs = matches.map((m) => ({ m, at: placeOf(m, key) })).filter((x) => x.at);
  if (!key || !theirs.length) return null;
  const partners = new Map();
  const opponents = new Map();
  const most = (map) => [...map.values()].sort((a, b) => b.played - a.played || b.won - a.won);
  const count = (map, who, won) => { const p = map.get(same(who)) || { name: who, played: 0, won: 0 }; p.played++; if (won) p.won++; map.set(same(who), p); };
  let won = 0;
  let played = 0;
  const form = [];
  for (const { m, at } of theirs) {
    const w = winnerOf(m);
    if (w == null) continue;
    played++;
    const mine = w === at.side;
    if (mine) won++;
    form.push(mine);
    const other = m.setup.kind === 'doubles' && m.setup.players[at.side][1 - at.i];
    if (other) count(partners, other, mine);
    for (const who of m.setup.players[1 - at.side].slice(0, m.setup.kind === 'doubles' ? 2 : 1)) {
      if (!who) continue;
      count(opponents, who, mine);
      const p = opponents.get(same(who));
      if (!p.last) p.last = { id: m.id, words: resultOf(m).sets.map((g) => `${g[at.side]}–${g[1 - at.side]}`).join(' ') };
    }
  }
  const served = theirs.map(({ m, at }) => ({ id: m.id, s: servedIn(m, at) })).filter((x) => x.s);
  const last = served.length > 1 ? servedRows(served[0].s) : null;
  return {
    name: theirs[0].m.setup.players[theirs[0].at.side][theirs[0].at.i], played, won, form, run: form.findIndex((x) => x !== form[0]) < 0 ? form.length : form.findIndex((x) => x !== form[0]), matches: theirs.map((x) => x.m), more: moreOf(theirs),
    line: served.map(({ id, s }) => ({ id, percent: percent(s.serve.won, s.serve.of) })).reverse(),
    rows: served.length ? servedRows(together(served.map((x) => x.s))).map((r, k) => ({ ...r, last: last ? last[k].value : null })).filter((r) => r.value !== '–') : [],
    partners: most(partners), opponents: most(opponents),
  };
}

/* What a player's matches say besides their serve, over all of them: rows { title, value }, those there is nothing for left out.
   theirs: [{ m, at: { side } }]. In doubles they are the pair's. */
function moreOf(theirs) {
  const n = { sets: [0, 0], ties: [0, 0], final: [0, 0], down: [0, 0], receive: [0, 0], breaks: [0, 0], saved: [0, 0], level: [0, 0], points: [0, 0] };
  const add = (to, won, of) => { to[0] += won; to[1] += of; };
  for (const { m, at: { side } } of theirs) {
    const s = statsFor(m);
    if (!s) continue;
    const w = winnerOf(m);
    const sets = resultOf(m).sets.slice(0, s.sets.length);
    const mine = sets.map((g) => (g[side] > g[1 - side] ? 1 : 0));
    add(n.sets, mine.reduce((a, b) => a + b, 0), sets.length);
    s.list.filter((g) => g.tiebreak).forEach((g) => add(n.ties, g.side === side ? 1 : 0, 1));
    if (w != null && sets.length === 3) add(n.final, w === side ? 1 : 0, 1);
    if (w != null && m.setup.format.sets === 3 && mine[0] === 0) add(n.down, w === side ? 1 : 0, 1);
    add(n.receive, s.serve.of[1 - side] - s.serve.won[1 - side], s.serve.of[1 - side]);
    add(n.breaks, s.breaks.won[side], s.breaks.of[side]);
    add(n.saved, s.breaks.of[1 - side] - s.breaks.won[1 - side], s.breaks.of[1 - side]);
    add(n.level, s.level[side], s.level[0] + s.level[1]);
    add(n.points, s.points[side], s.played);
  }
  const share = (title, [won, of]) => (of >= 8 ? { title, value: `${percent(won, of)}%` } : null);
  const outOf = (title, [won, of]) => (of ? { title, value: `${won} of ${of}` } : null);
  return [
    share('Points Won', n.points), share('Return Points Won', n.receive), outOf('Break Points Won', n.breaks), outOf('Break Points Saved', n.saved),
    share('Won at Deuce or 30–All', n.level), outOf('Sets Won', n.sets), outOf('Tie-Breaks Won', n.ties), outOf('Final Sets Won', n.final), outOf('Won from a Set Down', n.down),
  ].filter(Boolean);
}

/* How the two sides of a match have done against each other before it: { played, won: [yours, theirs] }, whichever side each
   was on then; null where a side has nobody named. In doubles it is these two pairs, whoever is written first. */
export function rivalryOf(matches, setup, but = null) {
  const side = (s, i) => (s.kind === 'doubles' ? s.players[i] : [s.players[i][0]]).map(same).sort().join('|');
  const each = setup.kind === 'doubles' ? [0, 1] : [0];
  if ([0, 1].some((i) => each.some((k) => !setup.players[i][k]))) return null;
  const [a, b] = [side(setup, 0), side(setup, 1)];
  const won = [0, 0];
  let played = 0;
  for (const m of matches) {
    if (m.id === but || m.setup.kind !== setup.kind) continue;
    const [x, y] = [side(m.setup, 0), side(m.setup, 1)];
    const turned = x === b && y === a;
    if (!turned && !(x === a && y === b)) continue;
    const w = winnerOf(m);
    if (w == null) continue;
    played++;
    won[turned ? 1 - w : w]++;
  }
  return { played, won };
}

/* All the matches together: how many have been won or lost, how many of them your side won, and the minutes on court in all of them,
   those not finished too. */
export const tallyOf = (matches) => matches.reduce((t, m) => { const w = winnerOf(m); return { played: t.played + (w == null ? 0 : 1), won: t.won + (w === 0 ? 1 : 0), minutes: t.minutes + ((statsFor(m) || {}).minutes || 0) }; }, { played: 0, won: 0, minutes: 0 });
