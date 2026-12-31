/* All the matches kept, looked back over (Francisco, 27 December 2026: "Build everything except 15"): by month, the singles or
   the doubles alone, the best there has been of each thing, and a year of them (screens/Matches.js, Records.js, Year.js).
   Your side is the match's first, whoever wears the Watch being the first of it; a record says whose it is where it could be either's. */
import { resultOf, sideLabels, winnerOf } from './match.js';
import { statsFor, tallyOf } from './players.js';
import { long, percent, whoIs } from './stats.js';
import { plain } from './wording.js';

const SHOWN = [['all', 'All'], ['singles', 'Singles'], ['doubles', 'Doubles']];
/* The kinds there are to choose from, [[id, words]]: only where both have been played. */
export const kindsIn = (matches) => (new Set(matches.map((m) => m.setup.kind)).size > 1 ? SHOWN : []);
export const ofKind = (matches, kind) => (kind === 'all' || !kind ? matches : matches.filter((m) => m.setup.kind === kind));

// { year, month (0 to 11) } of when a match began, by this iPhone's clock.
export const monthIn = (id) => { const d = new Date(id); return { year: d.getFullYear(), month: d.getMonth() }; };
/* By month, the latest first: [{ key, year, month, matches, played, won, minutes }]. */
export function monthsOf(matches) {
  const out = [];
  for (const m of matches) {
    const { year, month } = monthIn(m.id);
    const key = `${year}-${month}`;
    let own = out.find((x) => x.key === key);
    if (!own) { own = { key, year, month, matches: [] }; out.push(own); }
    own.matches.push(m);
  }
  return out.map((x) => ({ ...x, ...tallyOf(x.matches) }));
}
/* By day, the latest first: [{ key, matches }], the latest of a day first in it. */
export function daysIn(matches) {
  const out = new Map();
  for (const m of matches) { const d = new Date(m.id); const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; if (!out.has(key)) out.set(key, { key, matches: [] }); out.get(key).matches.push(m); }
  return [...out.values()];
}
// The years there are, the latest first.
export const yearsOf = (matches) => [...new Set(matches.map((m) => monthIn(m.id).year))].sort((a, b) => b - a);

/* The best there has been of each thing: [{ id, title, value, by, match }], by being who it was, or who it was against; those
   nobody has come near left out. */
export function recordsOf(matches, say = plain) {
  const out = [];
  const best = (id, title, figure, words, by, least = 1) => {
    let top = null;
    // of two alike the first stands, as a record does
    for (const m of [...matches].reverse()) {
      const s = statsFor(m);
      const n = s && figure(s, m);
      if (n && (!top || n > top.n)) top = { n, m, s };
    }
    if (top && top.n >= least) out.push({ id, title: say(title), value: words(top.n, top.s), by: by(top.m, top.s), match: top.m.id });
  };
  const against = (m) => say('Against {who}', whoIs(m, 1, say));
  const both = (m) => sideLabels(m.setup, say).join(` ${say('v')} `);
  const whose = (side) => (m) => say('Won by {who}', whoIs(m, side(m), say));
  best('longest', 'Longest Match', (s) => s.minutes, (n) => long(n), both, 20);
  best('points', 'Most Points', (s) => s.played, String, both, 30);
  best('aces', 'Most Aces', (s) => (s.shots ? s.shots.aces[0] : 0), String, against, 2);
  best('winners', 'Most Winners', (s) => (s.shots ? s.shots.winners[0] : 0), String, against, 3);
  best('serve', 'Best on Serve', (s) => (s.serve.of[0] >= 20 ? percent(s.serve.won[0], s.serve.of[0]) : 0), (n) => `${n}%`, against, 50);
  best('first', 'Most First Serves In', (s) => (s.tapped[0] && s.first.of[0] + s.second.of[0] >= 20 ? percent(s.first.of[0], s.first.of[0] + s.second.of[0]) : 0), (n) => `${n}%`, against, 40);
  best('run', 'Most Points in a Row', (s) => s.runs.points[0], String, against, 5);
  best('games', 'Most Games in a Row', (s) => s.runs.games[0], String, against, 4);
  best('saved', 'Break Points Saved', (s) => s.breaks.of[1] - s.breaks.won[1], (n, s) => say('{n} of {of}', { n, of: s.breaks.of[1] }), against, 3);
  best('comeback', 'Biggest Comeback', (s) => (s.back && s.back.side === 0 ? s.back.from[1] - s.back.from[0] : 0), (n, s) => say('From {score}', { score: s.back.from.join('–') }), against, 2);
  best('match', 'Match Points Saved', (s, m) => (winnerOf(m) === 0 ? s.saved : 0), String, against);
  best('game', 'Longest Game', (s) => (s.game ? s.game.points : 0), (n) => say('{n} points', { n }), (m, s) => whose(() => s.game.winner)(m), 10);
  return out;
}

/* Your Year: what a year of them comes to, for its picture and its reel (core/year.js); null for a year without two matches. */
export function yearOf(matches, year) {
  const its = matches.filter((m) => monthIn(m.id).year === year);
  if (its.length < 2) return null;
  const all = its.map(statsFor).filter(Boolean);
  const sum = (f) => all.reduce((n, s) => n + (f(s) || 0), 0);
  const months = Array.from({ length: 12 }, (_, month) => its.filter((m) => monthIn(m.id).month === month).length);
  const people = new Map();
  for (const m of its) {
    const w = winnerOf(m);
    for (const name of m.setup.players[1].slice(0, m.setup.kind === 'doubles' ? 2 : 1)) {
      if (!name) continue;
      const p = people.get(name.toLowerCase()) || { name, met: 0, won: 0, played: 0 };
      p.met++;
      if (w != null) p.played++;
      if (w === 0) p.won++;
      people.set(name.toLowerCase(), p);
    }
  }
  const rival = [...people.values()].sort((a, b) => b.met - a.met || b.won - a.won)[0] || null;
  let run = 0;
  let best = 0;
  for (const m of [...its].reverse()) { const w = winnerOf(m); if (w === 0) best = Math.max(best, ++run); else if (w === 1) run = 0; }
  const { played, won, minutes } = tallyOf(its);
  const sets = its.reduce((n, m) => { const r = resultOf(m); const s = statsFor(m); r.sets.slice(0, s.sets.length).forEach((g) => { n[1]++; if (g[0] > g[1]) n[0]++; }); return n; }, [0, 0]);
  return {
    year, matches: its.length, played, won, minutes, months, rival, run: best, sets,
    points: sum((s) => s.played), aces: sum((s) => s.shots && s.shots.aces[0]), winners: sum((s) => s.shots && s.shots.winners[0]),
    serve: percent(sum((s) => s.serve.won[0]), sum((s) => s.serve.of[0])), breaks: sum((s) => s.breaks.won[0]),
    records: recordsOf(its), latest: its[0].setup.players[0].slice(0, its[0].setup.kind === 'doubles' ? 2 : 1),
  };
}
