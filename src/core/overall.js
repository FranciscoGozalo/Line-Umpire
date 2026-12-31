/* Several matches put together, as one of those who played them has them: a day on court, or any picked in History (Francisco, 31 December
   2026: "generate a report based on my own selection of matches… the report would compile that as in overall how it went… like today with
   the same partners, I played 2 hours of tennis… three small shorter sets of first to four, and a full set… And also be able to generate
   reports for the players"). What it is printed as is overallreport.js; which matches and for whom is chosen on the app's pages
   (src/several.js).

     overallOf(matches, name)   matches as they are to be shared (naming.js allNamedFor), in any order; name: whose it is, as they are named in
                                those, or null for whoever kept the score. Null where they were in none of them. Else, everything from their side:
       who, many      their side as it is called: the pair where it was the same all through, else their own name; whether that is two people
       foes           who they played, where it was the same all through, else null
       each           their matches, the first played first: { match: turned to their side, stats, sets: [[own, theirs]], won: true, false or
                      null, with: their partner, against: the other side as it is called, minutes }
       tally          { matches, played: those won or lost, won, sets, games: { won, of }, points: { won, of }, minutes }
       stats          every match's numbers added up, as stats.js has one's: what figures.js partsOf makes rows of
       flow, ends     how far ahead they were after each point of all of them, and the point each match ended on
       people         everyone named in them: { name, won, played, games, points, serve: as players.js together, or null }, whose it is first
       withs, vs      each partner and each opponent: { name, won, played }, where there was more than one
       moments        up to four of the best things in them: { label, big, line }

   In doubles what is won is the pair's, and the serving each player's own, where it was said who served. */
import { resultOf, sideLabels, sideNames, turned, winnerOf } from './match.js';
import { placeOf, playerOf, servedIn, statsFor, together } from './players.js';
import { cap, inWords } from './saying.js';
import { long } from './stats.js';

const small = (name) => name.toLowerCase();
const ENOUGH = 12; // points, or serves, in a match before a share of them is compared with another's
const ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const same = (list) => new Set(list).size === 1;

export function overallOf(matches, name = null) {
  const key = name ? small(name) : null;
  const theirs = matches.filter((m) => m.won).map((m) => ({ m, at: key ? placeOf(m, key) : { side: 0, i: 0 } })).filter((x) => x.at)
    .sort((a, b) => (a.m.id < b.m.id ? -1 : 1));
  if (!theirs.length) return null;
  const each = theirs.map(({ m, at }) => {
    const match = at.side ? turned(m) : m;
    const { sets, retired } = resultOf(match);
    const w = winnerOf(match);
    const doubles = match.setup.kind === 'doubles';
    return {
      match, stats: statsFor(match), sets, retired, won: w == null ? null : w === 0, minutes: statsFor(match).minutes,
      own: sideNames(match.setup)[0], label: sideLabels(match.setup)[0], with: doubles ? match.setup.players[0][1 - at.i] || null : null, against: sideLabels(match.setup)[1],
    };
  });
  const pairs = each.map((x) => x.match.setup.kind + x.match.setup.players[0].slice().sort().join('|').toLowerCase());
  const rivals = each.map((x) => x.match.setup.kind + x.match.setup.players[1].slice().sort().join('|').toLowerCase());
  const own = key ? theirs.map(({ m, at }) => m.setup.players[at.side][at.i])[0] : null;
  const who = same(pairs) ? each[0].label : own || (each.some((x) => x.match.setup.kind === 'doubles') ? 'Us' : 'You');
  const tally = { matches: each.length, played: 0, won: 0, sets: { won: 0, of: 0 }, games: { won: 0, of: 0 }, points: { won: 0, of: 0 }, minutes: 0 };
  for (const x of each) {
    if (x.won != null) { tally.played++; if (x.won) tally.won++; }
    tally.minutes += x.minutes;
    const done = x.sets.slice(0, x.stats.sets.length);
    tally.sets.of += done.length;
    tally.sets.won += done.filter((g) => g[0] > g[1]).length;
    const games = gamesIn(x.stats);
    tally.games.won += games[0];
    tally.games.of += games[0] + games[1];
    tally.points.won += x.stats.points[0];
    tally.points.of += x.stats.played;
  }
  const flow = [0];
  const ends = [];
  for (const x of each) {
    const from = flow[flow.length - 1];
    flow.push(...x.stats.flow.slice(1).map((v) => from + v));
    ends.push(flow.length - 1);
  }
  const kept = theirs.map((x) => x.m);
  const p = key ? playerOf([...kept].reverse(), own) : null;
  return {
    name: own, who, many: who.includes(' & ') || who === 'Us' || who === 'You', foes: same(rivals) ? each[0].against : null, each, tally, stats: addUp(each.map((x) => x.stats)), flow, ends,
    people: peopleIn(kept, key), withs: p && p.partners.length > 1 ? p.partners : [], vs: p && !same(rivals) ? p.opponents : [], moments: momentsIn(each),
  };
}

// The games each side won, a match tie-break being none.
const gamesIn = (stats) => { const n = [0, 0]; for (const g of stats.list) if (g.tiebreak !== 'match') n[g.side]++; return n; };

const COUNTS = ['points', 'games', 'deciders', 'deuce', 'love', 'level', 'fromLove', 'front'];
const RATES = ['serve', 'held', 'breaks', 'opened', 'setPoints', 'matchPoints', 'backed', 'replied'];
const SERVED = ['doubles', 'missed']; // known only of a side whose faults were tapped, as its first and second serves are
/* Several matches' numbers as one's (stats.js statsOf), for the rows made of them. */
export function addUp(all) {
  const two = () => [0, 0];
  const rate = () => ({ won: two(), of: two() });
  const add = (to, from, but = () => true) => { for (const x of [0, 1]) if (but(x)) to[x] += from[x]; };
  const out = {
    played: 0, unseen: 0, minutes: 0, tapped: [false, false], shots: null, first: rate(), second: rate(), big: { first: two(), second: two(), doubles: two() },
    runs: { points: two(), games: two() }, taken: two(), gap: 0, players: [], bySet: [], ...Object.fromEntries([...COUNTS, ...SERVED].map((k) => [k, two()])), ...Object.fromEntries(RATES.map((k) => [k, rate()])),
  };
  const paced = [];
  for (const s of all) {
    out.played += s.played;
    out.unseen += s.unseen;
    out.minutes += s.minutes;
    for (const k of COUNTS) add(out[k], s[k]);
    for (const k of RATES) { add(out[k].won, s[k].won); add(out[k].of, s[k].of); }
    const known = (x) => s.tapped[x];
    for (const x of [0, 1]) if (known(x)) out.tapped[x] = true;
    for (const k of SERVED) add(out[k], s[k], known);
    for (const k of ['first', 'second']) { add(out[k].won, s[k].won, known); add(out[k].of, s[k].of, known); }
    for (const k of ['first', 'second', 'doubles']) add(out.big[k], s.big[k], known);
    if (s.shots) { out.shots = out.shots || { aces: two(), winners: two() }; add(out.shots.aces, s.shots.aces); add(out.shots.winners, s.shots.winners); }
    for (const k of ['points', 'games']) for (const x of [0, 1]) out.runs[k][x] = Math.max(out.runs[k][x], s.runs[k][x]);
    for (const x of [0, 1]) out.taken[x] += s.taken[x] * s.held.of[x];
    if (s.gap) paced.push([s.gap, s.played]);
  }
  out.taken = out.taken.map((n, x) => (out.held.of[x] ? Math.round(n / out.held.of[x]) : 0));
  const points = paced.reduce((n, [, of]) => n + of, 0);
  out.gap = points ? Math.round(paced.reduce((n, [gap, of]) => n + gap * of, 0) / points) : 0;
  return out;
}

/* Everyone named in them, side by side: whose it is first, then whoever won the most. */
function peopleIn(matches, key) {
  const all = new Map();
  for (const m of matches) {
    const stats = statsFor(m);
    const games = gamesIn(stats);
    const w = winnerOf(m);
    m.setup.players.forEach((pair, side) => pair.forEach((name, i) => {
      if (!name || (i && m.setup.kind !== 'doubles')) return;
      const p = all.get(small(name)) || { name, played: 0, won: 0, games: { won: 0, of: 0 }, points: { won: 0, of: 0 }, served: [] };
      if (w != null) { p.played++; if (w === side) p.won++; }
      p.games.won += games[side];
      p.games.of += games[0] + games[1];
      p.points.won += stats.points[side];
      p.points.of += stats.played;
      const s = servedIn(m, { side, i });
      if (s) p.served.push(s);
      all.set(small(name), p);
    }));
  }
  const rate = ({ won, of }) => (of ? won / of : 0);
  return [...all.values()].map(({ served, ...p }) => ({ ...p, serve: served.length ? together(served) : null }))
    .sort((a, b) => (small(b.name) === key) - (small(a.name) === key) || rate(b) - rate(a) || rate(b.games) - rate(a.games) || a.name.localeCompare(b.name));
}

// Which of them it was: "the third match", or its score where there are more than ten.
const whichOf = (each, x) => { const n = each.indexOf(x); return each.length <= ORDER.length ? `the ${ORDER[n]} match` : `a match that ended ${scoreOf(x)}`; };
export const scoreOf = (x) => x.sets.map((g) => g.join('–')).join(' ');

// two of them or four, as they stand two beside each other
function momentsIn(each) {
  const out = [];
  const best = (of) => each.reduce((top, x) => { const n = of(x); return n > (top ? top.n : 0) ? { n, x } : top; }, null);
  const saved = best((x) => (x.won ? x.stats.saved : 0));
  if (saved) out.push({ label: 'Match Points Saved', big: String(saved.n), line: `To win ${whichOf(each, saved.x)}` });
  const back = best((x) => (x.stats.back && x.stats.back.side === 0 && x.stats.back.from[1] - x.stats.back.from[0] >= 2 ? x.stats.back.from[1] - x.stats.back.from[0] : 0));
  if (back) { const { from, to } = back.x.stats.back; out.push({ label: 'Comeback', big: `${to[0]}–${to[1]}`, line: `From ${from.join('–')} down in ${whichOf(each, back.x)}` }); }
  const run = best((x) => x.stats.runs.points[0]);
  if (run && run.n >= 5) out.push({ label: 'Longest Run', big: `${run.n} in a row`, line: `Points won in ${whichOf(each, run.x)}` });
  const game = best((x) => (x.stats.game ? x.stats.game.points : 0));
  if (game && game.n >= 10) out.push({ label: 'Longest Game', big: `${game.n} points`, line: `In ${whichOf(each, game.x)}` });
  const served = best((x) => (x.stats.serve.of[0] >= ENOUGH ? Math.round((x.stats.serve.won[0] / x.stats.serve.of[0]) * 100) : 0));
  if (each.length > 1 && served && served.n >= 50) out.push({ label: 'Best on Serve', big: `${served.n}%`, line: `Of the points in ${whichOf(each, served.x)}` });
  const lasted = best((x) => x.minutes);
  if (each.length > 1 && lasted && lasted.n >= 20) out.push({ label: 'Longest Match', big: long(lasted.n), line: `${cap(whichOf(each, lasted.x))}, ${scoreOf(lasted.x)}` });
  return out.length > 3 ? out.slice(0, 4) : out.length > 1 ? out.slice(0, 2) : out;
}

/* ---------- in words ---------- */

const and = (names) => names.split(' & ').join(' and ');
const said = (n) => (n < 11 ? inWords(n) : String(n));
const SHIFT = 10; // and how far apart the two have to be

/* It in a paragraph or two, from what is so and nothing else. day: when it was, for one day alone ("Thu 31 Dec 2026"). */
export function toldOf(o, { day = null } = {}) {
  const { tally, each, foes, name } = o;
  const unnamed = o.who === 'Us' || o.who === 'You';
  const who = unnamed ? 'You' : and(o.who);
  // whoever a sentence before this one was about: a pair and "you" in a word, one player by name again
  const again = unnamed ? 'You' : o.many ? 'They' : who;
  const n = tally.matches;
  const against = foes && foes !== 'Them' ? ` against ${and(foes)}` : '';
  const when = day ? ` on ${day}` : '';
  const lost = tally.played - tally.won;
  const first = [];
  if (!tally.played) first.push(`${who} played ${said(n)} ${n === 1 ? 'match' : 'matches'}${against}${when}, ${n === 1 ? 'which wasn’t finished' : 'and none of them was finished'}.`);
  else {
    const how = tally.played === 1 ? (tally.won ? 'won their only finished match' : 'lost their only finished match')
      : !lost ? (tally.played === 2 ? 'won both matches' : `won all ${said(tally.played)} matches`) : !tally.won ? (tally.played === 2 ? 'lost both matches' : `lost all ${said(tally.played)} matches`)
        : `won ${said(tally.won)} of ${said(tally.played)} matches`;
    first.push(`${who} ${how.replace('their', unnamed ? 'your' : 'the')}${against}${when}, with ${long(tally.minutes)} on court.`);
    if (n > tally.played && tally.played > 1) first.push(`${cap(said(n - tally.played))} more ${n - tally.played === 1 ? 'wasn’t' : 'weren’t'} finished.`);
  }
  const share = Math.round((tally.points.won / Math.max(1, tally.points.of)) * 100);
  if (tally.games.of) first.push(`${again} won ${tally.games.won} of the ${tally.games.of} games${tally.points.of >= ENOUGH && !o.stats.unseen ? ` and ${share}% of the points` : ''}.`);

  const second = [];
  const done = each.filter((x) => x.won != null);
  const width = (x) => { const [a, b] = gamesIn(x.stats); return Math.abs(a - b) / Math.max(1, a + b); };
  if (done.length > 2 && each.length <= ORDER.length) {
    const by = [...done].sort((a, b) => width(a) - width(b));
    const [close, clear] = [by[0], by[by.length - 1]];
    const nth = (x) => ORDER[each.indexOf(x)];
    const put = (x) => `${x.won ? 'won' : 'lost'} ${scoreOf(x)}`;
    if (width(clear) - width(close) > 0.15) second.push(`The closest was the ${nth(close)}, ${put(close)}, and the clearest the ${nth(clear)}, ${put(clear)}.`);
  }
  // what changed most in a day, from its first match to its last, where there was enough of it in both: over longer than that it is Trends' to say
  const [a, z] = [each[0].stats, each[each.length - 1].stats];
  if (day && each.length > 2) {
    const of = (won, all) => (all >= ENOUGH ? Math.round((won / all) * 100) : null);
    const serves = (s) => (s.tapped[0] ? of(s.first.of[0], s.first.of[0] + s.second.of[0]) : null);
    const moved = [
      ['First serves in', serves(a), serves(z)],
      ['Points won on serve', of(a.serve.won[0], a.serve.of[0]), of(z.serve.won[0], z.serve.of[0])],
      ['Points won returning', of(a.serve.of[1] - a.serve.won[1], a.serve.of[1]), of(z.serve.of[1] - z.serve.won[1], z.serve.of[1])],
    ].filter(([, x, y]) => x != null && y != null && Math.abs(y - x) >= SHIFT).sort((x, y) => Math.abs(y[2] - y[1]) - Math.abs(x[2] - x[1]))[0];
    if (moved) second.push(`${moved[0]} ${moved[2] > moved[1] ? 'rose' : 'fell'} from ${moved[1]}% in the first match to ${moved[2]}% in the last.`);
  }
  const { breaks } = o.stats;
  if (breaks.of[0] + breaks.of[1] >= 4) {
    const rate = (won, of) => (won === of ? (of > 2 ? `all ${said(of)}` : of === 2 ? 'both' : 'the only one') : `${won ? said(won) : 'none'} of ${said(of)}`);
    const [took, saved] = [breaks.of[0] ? `took ${rate(breaks.won[0], breaks.of[0])}` : 'had none', breaks.of[1] ? `saved ${rate(breaks.of[1] - breaks.won[1], breaks.of[1])}` : 'faced none'];
    second.push(`Of the break points, ${unnamed ? 'you' : o.many ? 'they' : who} ${took} and ${saved}.`);
  }
  const served = o.people.filter((p) => p.serve && p.serve.serve.of >= 2 * ENOUGH).map((p) => ({ name: p.name, at: Math.round((p.serve.serve.won / p.serve.serve.of) * 100) })).sort((x, y) => y.at - x.at);
  if (served.length > 2 && served[0].at > served[1].at) second.push(`${served[0].name === name && unnamed ? 'You' : served[0].name} won the most points on serve, ${served[0].at}%.`);
  return [first, second].filter((x) => x.length).map((x) => x.join(' ').replace(/(\p{Lu}\.)\.(?!\.)/gu, '$1'));
}
