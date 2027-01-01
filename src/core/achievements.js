/* Achievements (Francisco, 1 January 2027: "lets mock a trophy Room or something for stuff like a match without double faults, winning clean, not
   loaing a game, that type of thing. Each should have its own badge", then "The badges can be full colour, they must look like jacket patches,
   stitching etc.… They should be hard to attain and once attained should be shareable"): patches, sewn on a tennis bag as they are won. Twelve are
   won; eight more are just for fun, most of them for what went the other way ("Include patches for losing 6-0 as well usually referred to a
   doughnut, or 6-1 baguette, stuff like that; thats known slang amongst tennis players etc", and of four more, "Add the 4"), and are not among
   those counted as won. The last is given to everybody: Pride ("i want a LGBTQIA+ one"), sewn on by tapping it three times on its own page ("do a
   single full animation after the user clicks it 3 times"; screens/Gift.js).

   They are worked out from the matches kept, every time, and nothing else is kept of them: a match put right or deleted gives or takes away what it
   gave, and seasons have nothing to do with them (one given is kept by itself, with when it was sewn on: src/achievements.js). They are one's own, so side 0's (match.js), in doubles one's pair's except for aces, and only
   matches played to their end count, those in a row aside, which a side that couldn't go on decides too.

     PATCHES                 each: { id, name, what: how it is won, done: the same once it has been, means: what it is for, said to somebody
                             who has never seen it, where it is shared, with the match under it unless it took more than one (many), odds,
                             note: what it needs, story: a line or two on its name or how seldom it comes, true whether it has been won or not,
                             fun, low: of a set or a match lost, gift: given, with the words of its own page (more, last, small) and of a picture
                             of it (line), at: its own
                             place on the bag, in the photograph's points [across, down, how wide, degrees] (studio/bag.js) }
     achievementsOf(matches, given) { of: { id: { matches: [the ids it was won in, the latest first], so: [what, how near] or null, at: when the
                             last of them was, or when one given was sewn on, or null } }, won: the patches won, in their order, fun: those
                             just for fun, latest: every one of both, whichever was last won first }; given: { id: when }
     patchesOf(all, id)      the patches of a match, in their order
     timesOf(patch, n)       "Won twice", or "Twice" for one just for fun
     standsOf(patch, of)     how it stands, as it is heard: what it was for and how often, or what it takes
     freshIn(all, seen)      [key, …] of those not seen yet; keyOf(patch id, match id)
   matches: the latest first, as they are kept. */
import { stateOf, winnerOf } from './match.js';
import { statsFor } from './players.js';
import { long } from './stats.js';

/* odds: between two players as good as each other over the best of three, by the sums (150,000 matches). Places: worked out together, so that all of them are on the bag with none over a zip, a seam or
   another, nine millimetres apart at the least, like colours and those won first kept from each other. */
export const PATCHES = [
  { id: 'golden', name: 'Golden Set', what: 'Win a set without losing a point.', done: 'You won a set without losing a point.', means: 'A set won without losing a point', odds: 'Between even players, not once in 150,000 matches.', at: [241.4, 865.7, 73.9, 0.6],
    story: 'Twenty-four points in a row, and not one of them lost. Nobody had done it in singles at a Grand Slam until Wimbledon in 2012.' },
  { id: 'love', name: 'Love Match', what: 'Win a match 6–0 6–0.', done: 'You won a match 6–0 6–0.', means: 'A match won without losing a game', odds: 'Between even players, about 1 match in 9,400.', at: [571.6, 883.9, 79.9, 7.1],
    story: 'Love is tennis’s word for nothing. Here it’s all the other side has, from the first game to the last.' },
  { id: 'climb', name: 'The Climb', what: 'Win a set from 0–5 down.', done: 'You won a set from 0–5 down.', means: 'A set won from 0–5 down', odds: 'Between even players, about 1 match in 1,800.', at: [307.4, 920, 78.9, 2],
    story: 'At 0–5, most players are already thinking about the next set. This one is for staying in it.' },
  { id: 'ten', name: 'Ten Straight', what: 'Win ten matches in a row.', done: 'You won ten matches in a row.', means: 'Ten matches won in a row', many: true, at: [372.4, 797.5, 73.2, 1],
    story: 'One win is a good day. Ten in a row is a habit.' },
  { id: 'sweep', name: 'Clean Sweep', what: 'Win five matches in a row in straight sets.', done: 'You won five matches in a row in straight sets.', means: 'Five matches won in a row in straight sets', many: true, note: 'Counts your matches of the best of three.', at: [455.3, 925.1, 73.6, 3.5],
    story: 'Five matches, ten sets, and not one of them dropped.' },
  { id: 'giant', name: 'Giant Killer', what: 'Beat someone who has beaten you five times running.', done: 'You beat someone who had beaten you five times running.', means: 'A win after five losses in a row to the same player', note: 'In singles.', at: [422.1, 852.1, 78.8, 1.7],
    story: 'Everyone has a player they can’t beat. Until the day they do.' },
  { id: 'aces', name: 'Ten Aces', what: 'Serve ten aces in one match.', done: 'You served ten aces in one match.', means: 'Ten aces in one match', note: 'Needs your aces marked on Apple Watch.', at: [194.4, 701.8, 74, 0.4],
    story: 'Ten serves that nobody touched. That’s two and a half games won without a rally.' },
  { id: 'year', name: 'All Year Round', what: 'Win a match in every month of one year.', done: 'You won a match in every month of the year.', means: 'A win in every month of the year', many: true, at: [100.9, 868.8, 75.2, -0.6],
    story: 'Twelve months, every season, and a win in each. Tennis isn’t only a summer sport.' },
  { id: 'untouched', name: 'Untouchable', what: 'Win a match of two sets or more without facing a break point.', done: 'You won without facing a break point.', means: 'A match won without facing a break point', odds: 'Between even players, about 1 match in 160.', at: [377.5, 923.9, 76.2, -0.1],
    story: 'A break point is the first crack in a serve. This one is for never showing it.' },
  { id: 'escape', name: 'Great Escape', what: 'Save three match points, then win.', done: 'You saved three match points, then won.', means: 'Three match points saved, then the match won', odds: 'Between even players, about 1 match in 80.', at: [176.2, 919.2, 77.4, -0.2],
    story: 'Three times the match is one point from over. Three times the answer is no.' },
  { id: 'marathon', name: 'Marathon', what: 'Win a match of three hours or more.', done: 'You won a match of three hours or more.', means: 'A win after three hours or more on court', at: [82.9, 779.9, 70.4, -0.9],
    story: 'The longest match ever played, at Wimbledon in 2010, took 11 hours and 5 minutes. Three is a good start.' },
  { id: 'clean', name: 'Clean Serve', what: 'Win a match of two sets or more without a double fault.', done: 'You won without a double fault.', means: 'A match won without a double fault', odds: 'Between even players, about 1 match in 23.', note: 'Needs your missed serves recorded on Apple Watch.', at: [263, 736, 73.2, -4],
    story: 'There are two chances at every serve. This one is for always taking one of them.' },
  { id: 'bagel', fun: true, name: 'Double Bagel', what: 'Lose a match 6–0 6–0.', done: 'You lost a match 6–0 6–0.', means: 'A match lost without winning a game', odds: 'Between even players, about 1 match in 9,400.', low: true, at: [618.6, 937.8, 84, 0.3],
    story: 'A 6–0 set has been a bagel since the 1970s, for the shape of the zero. Two in one match make it a double.' },
  { id: 'doughnut', fun: true, name: 'Doughnut', what: 'Lose a set 6–0.', done: 'You lost a set 6–0.', means: 'A set lost 6–0', odds: 'Between even players, about 1 match in 50.', low: true, at: [311.2, 843.3, 62, 0.8],
    story: 'Round, with a hole in the middle, like the zero on the scoreboard. It has happened to the best of them.' },
  { id: 'baguette', fun: true, name: 'Baguette', what: 'Lose a set 6–1.', done: 'You lost a set 6–1.', means: 'A set lost 6–1', odds: 'Between even players, about 1 match in 13.', low: true, at: [115.3, 715.2, 90, 21.7],
    story: 'Long and thin, like the one on the scoreboard. And one game better than a doughnut.' },
  { id: 'bakery', fun: true, name: 'Full Bakery', what: 'Lose a match 6–0 and 6–1.', done: 'You lost one set 6–0 and another 6–1.', means: 'One set lost 6–0, and another 6–1', odds: 'Between even players, about 1 match in 1,150.', low: true, at: [497.5, 855.7, 62, 5.4],
    story: 'A doughnut and a baguette in the same match. At least there’s something for the journey home.' },
  { id: 'choke', fun: true, name: 'The Choke', what: 'Have three match points, then lose.', done: 'You had three match points, then lost.', means: 'Three match points, and the match still lost', odds: 'Between even players, about 1 match in 85.', low: true, at: [158.1, 777.2, 64, -0.1],
    story: 'Match point, three times. Every player has this story, and it gets better with telling.' },
  { id: 'nauseam', fun: true, name: 'Ad Nauseam', what: 'Play a game with ten deuces.', done: 'You played a game with ten deuces.', means: 'A game with ten deuces', odds: 'Between even players, about 1 match in 110.', at: [527.7, 936.4, 64, 6.8],
    story: 'Ten deuces means at least 26 points in one game. The longest game on record had 37 deuces.' },
  { id: 'smash', fun: true, name: 'Smash and Grab', what: 'Win a match with fewer points than the other side.', done: 'You won with fewer points than the other side.', means: 'A match won with fewer points than the other side', odds: 'Between even players, about 1 match in 17.', at: [170.2, 849.5, 64, 1.5],
    story: 'It isn’t how many points are won, but which ones. The Wimbledon men’s final of 2019 was won this way.' },
  {
    id: 'pride', fun: true, gift: true, name: 'Pride', what: 'Be your true self on court.', done: 'Be your true self on court.', means: 'Be your true self on court', line: 'Play as yourself. Play with pride.',
    more: ['Whoever you are and whoever you love, you belong here. This patch is for every LGBTQIA+ player, and for everyone who stands beside them.', 'Hold your head high, swing freely and enjoy every point.'],
    last: 'Play as yourself. Play with pride.',
    small: 'The colours stand for life, healing, sunlight, nature, serenity and spirit, with trans people, people of colour and intersex people at the heart of the flag.', at: [239, 796, 68, 8],
  },
];
export const patchOf = (id) => PATCHES.find((p) => p.id === id) || null;
export const TO_WIN = PATCHES.filter((p) => !p.fun).length;
export const TAPS = 3; // what it takes to sew on the one that is given
export const keyOf = (patch, match) => `${patch}@${match}`;

const ROW = { ten: 10, sweep: 5, giant: 5 };
const HOURS = 180; // minutes of a marathon
const first = (name) => String(name || '').split(' ')[0];
const small = (name) => String(name || '').toLowerCase();

/* What one match gives by itself: { ids, and how near it came: lost (games, in two sets won), faced, doubles, saved, down, aces, run, minutes }.
   Worked out once for each match, as its numbers are. */
const known = new WeakMap();
function factsOf(match) {
  if (!known.has(match)) known.set(match, workOut(match));
  return known.get(match);
}
function workOut(match) {
  const state = stateOf(match);
  const out = { ids: [], played: state.over, won: winnerOf(match) };
  if (!state.over) return out;
  const stats = statsFor(match);
  const won = out.won === 0;
  // a match tie-break in a set's place is no set here
  const sets = state.sets.map((x, i) => ({ i, g: x.match ? null : x.games })).filter((x) => x.g);
  const six = match.setup.format.games === 6;
  const all = (a, b) => six && sets.length === 2 && state.sets.length === 2 && sets.every(({ g }) => g[0] === a && g[1] === b);
  const give = (id, when) => { if (when && !out.ids.includes(id)) out.ids.push(id); }; // once a match, however often it happened in it
  const full = sets.length > 1;
  out.straight = won && full && state.sets.length === 2;
  out.two = full;
  give('love', all(6, 0));
  give('bagel', all(0, 6));
  give('doughnut', six && sets.some(({ g }) => g[0] === 0 && g[1] === 6));
  give('baguette', six && sets.some(({ g }) => g[0] === 1 && g[1] === 6));
  give('bakery', six && [[0, 6], [1, 6]].every(([a, b]) => sets.some(({ g }) => g[0] === a && g[1] === b)) && !won);
  if (out.straight && six) out.lost = sets.reduce((n, { g }) => n + g[1], 0);
  if (won) {
    out.minutes = stats.minutes;
    give('marathon', out.minutes >= HOURS);
    out.saved = stats.saved;
    give('escape', out.saved >= 3);
  }
  // what nobody saw played says nothing of how
  const seen = !stats.unseen;
  out.deuces = stats.list.reduce((n, x) => Math.max(n, x.deuces || 0), 0);
  give('nauseam', out.deuces >= 10);
  if (!won) { out.had = stats.matchPoints.of[0]; give('choke', out.had >= 3); }
  if (won && seen) give('smash', stats.points[0] < stats.points[1]);
  if (won && full && seen) {
    out.faced = stats.breaks.of[1];
    give('untouched', out.faced === 0);
    if (stats.tapped[0]) { out.doubles = stats.doubles[0]; give('clean', out.doubles === 0); }
  }
  // one's own aces: in doubles where it was known who served
  const own = match.setup.kind === 'doubles' ? stats.players.find((p) => p.side === 0 && p.i === 0) : stats.shots && { aces: stats.shots.aces[0] };
  if (stats.shots && own && own.aces != null) { out.aces = own.aces; give('aces', out.aces >= 10); }
  // the furthest behind in games in a set that was won, and the points in a row of one won to love
  const ofSet = (i) => stats.list.filter((x) => x.set === i && !x.tiebreak);
  for (const { i, g } of sets) {
    if (!six || g[0] <= g[1]) continue;
    for (const { before: [a, b] } of ofSet(i)) if (b - a >= 2 && (!out.down || b - a > out.down[1] - out.down[0])) out.down = [a, b];
    if (g[1] === 0 && ofSet(i).length === 6 && ofSet(i).every((x) => x.points[0] >= 4 && !x.points[1])) give('golden', true);
  }
  give('climb', !!out.down && out.down[0] === 0 && out.down[1] === 5);
  out.run = stats.runs ? stats.runs.points[0] : 0;
  return out;
}

export function achievementsOf(matches, given = {}) {
  const of = Object.fromEntries(PATCHES.map((p) => [p.id, { matches: [], so: null, at: null }]));
  const give = (id, m) => of[id].matches.unshift(m.id);
  const best = {};
  const least = (k, v) => { if (v != null && (best[k] == null || v < best[k])) best[k] = v; };
  const most = (k, v) => { if (v != null && (best[k] == null || v > best[k])) best[k] = v; };
  let [run, straight] = [0, 0];
  const against = new Map(); // whom singles have been lost to, each since they were last beaten
  const months = new Map(); // a year → the months of it with a match won
  let down = null;
  for (let i = matches.length - 1; i >= 0; i--) {
    const m = matches[i];
    const f = factsOf(m);
    for (const id of f.ids) give(id, m);
    if (f.won == null) continue;
    least('lost', f.lost); least('faced', f.faced); least('doubles', f.doubles);
    most('saved', f.saved); most('aces', f.aces); most('run', f.run); most('had', f.had); most('deuces', f.deuces); most('minutes', f.minutes);
    if (f.down && (!down || f.down[1] - f.down[0] > down[1] - down[0])) down = f.down;
    const won = f.won === 0;
    run = won ? run + 1 : 0;
    if (run === ROW.ten) { give('ten', m); run = 0; }
    if (f.played && m.setup.format.sets === 3) {
      straight = f.straight ? straight + 1 : 0;
      if (straight === ROW.sweep) { give('sweep', m); straight = 0; }
    }
    const other = m.setup.kind === 'singles' ? m.setup.players[1][0] : '';
    if (other) {
      const key = small(other);
      if (!won) against.set(key, { name: other, n: ((against.get(key) || {}).n || 0) + 1 });
      else { if ((against.get(key) || {}).n >= ROW.giant) give('giant', m); against.delete(key); }
    }
    if (won) {
      const d = new Date(m.id);
      const year = d.getFullYear();
      if (!months.has(year)) months.set(year, new Set());
      const had = months.get(year).size;
      months.get(year).add(d.getMonth());
      if (had === 11 && months.get(year).size === 12) give('year', m);
    }
  }
  const so = (id, label, value) => { if (!of[id].matches.length) of[id].so = [label, value]; };
  const some = (v) => v != null && v > 0;
  if (best.lost != null) so('love', 'Fewest games lost in a win', String(best.lost));
  if (best.faced != null) so('untouched', 'Fewest faced in a win', String(best.faced));
  if (best.doubles != null) so('clean', 'Fewest in a win', String(best.doubles));
  if (some(best.had)) so('choke', 'Most had before losing', String(best.had));
  if (some(best.deuces)) so('nauseam', 'Most in a game', String(best.deuces));
  if (some(best.saved)) so('escape', 'Most saved', String(best.saved));
  if (some(best.aces)) so('aces', 'Most in a match', String(best.aces));
  if (some(best.run)) so('golden', 'Most points in a row', String(best.run));
  if (some(best.minutes)) so('marathon', 'Longest win', long(best.minutes));
  if (down) so('climb', 'Furthest back', `From ${down[0]}–${down[1]}`);
  if (run) so('ten', 'Won so far', `${run} of ${ROW.ten}`);
  if (straight) so('sweep', 'Won so far', `${straight} of ${ROW.sweep}`);
  const worst = [...against.values()].sort((a, b) => b.n - a.n)[0];
  if (worst) so('giant', `${first(worst.name)} has beaten you`, worst.n >= ROW.giant ? 'Beat them next' : worst.n === 1 ? 'Once' : worst.n === 2 ? 'Twice' : `${worst.n} times running`);
  const year = [...months.keys()].sort((a, b) => b - a)[0];
  if (year) so('year', `Months in ${year}`, `${months.get(year).size} of 12`);
  for (const p of PATCHES) of[p.id].at = (p.gift ? given[p.id] : of[p.id].matches[0]) || null;
  const got = PATCHES.filter((p) => of[p.id].at);
  return {
    of, won: got.filter((p) => !p.fun), fun: got.filter((p) => p.fun),
    latest: got.map((p, i) => [p, i]).sort(([a, i], [b, k]) => (of[a.id].at === of[b.id].at ? i - k : of[a.id].at < of[b.id].at ? 1 : -1)).map(([p]) => p),
  };
}

export const patchesOf = (all, match) => PATCHES.filter((p) => all.of[p.id].matches.includes(match));
export const freshIn = (all, seen) => PATCHES.flatMap((p) => all.of[p.id].matches.map((m) => keyOf(p.id, m))).filter((k) => !seen.has(k));
export const timesOf = (patch, n) => { const times = n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`; return patch.fun ? times[0].toUpperCase() + times.slice(1) : `Won ${times}`; };
export function standsOf(patch, { matches, at }) {
  if (patch.gift) return `${patch.what} ${at ? 'Sewn on your bag.' : 'Not sewn on yet.'}`;
  return matches.length ? `${patch.done} ${timesOf(patch, matches.length)}.` : `${patch.what} ${patch.fun ? 'Not yet.' : 'Not won yet.'}`;
}
