/* A match's reel: what is in it and when (studio/reel.js draws it, studio/film.js mixes its sound). It is built from
   sections, as The Tennis Broker's reels are (Francisco, 25 December 2026: "the reels should show more information. See like
   the tennis broker where you can pick sections to build your own reel"): whoever makes it ticks those they want, and each is
   a page of figures with a narrator's line over it. It always ends on the result.

     sectionsOf(match, plot, …)  every section: { id, title, there: whether this match has anything for it, ms: how long it is }
     slotsOf(ids)                the narrator's lines those need, in the order they are heard
     inPages(match, plot, ids)   the same pages in words, for whoever tells the story over them (brief.js)
     reelOf(match, plot, …)      the reel: plain values only, as it is handed to the page that draws
     cuesOf(reel, recording)     what is heard with it, and when

   The sides keep the match's own order all through, and each its own colour: with whoever won on top it would give the ending
   away. Where the story has one to keep (story.js, secret), the last set is shown as it stood before it was over. */
import { airOf } from './conditions.js';
import { board as boardIn, newScore, point } from './score.js';
import { formatWords, sideLabels, stateOf, winnerOf } from './match.js';
import { PLAIN } from './photographs.js';
import { named } from './story.js';
import { percent, pressureRows, statsOf } from './stats.js';

// The music there is, in seconds: a reel is exactly one of these long, so that it ends on the music's last chord. One with
// more ticked than the longest has room for is as long as it needs, and its track is joined to itself (studio/film.js playings).
export const MUSIC = [15, 20, 25, 30, 40, 50, 60];

// The sections in the order they are seen. ms: how long a page needs to be read with nothing said.
export const SECTIONS = [
  { id: 'meet', title: 'The Match-Up', ms: 3400 },
  { id: 'sets', title: 'Set by Set', ms: 4200 },
  { id: 'flow', title: 'How It Went', ms: 4600 },
  { id: 'numbers', title: 'The Numbers', ms: 4200 },
  { id: 'serve', title: 'On Serve', ms: 4200 },
  { id: 'players', title: 'Player by Player', ms: 4400 },
  { id: 'pressure', title: 'Under Pressure', ms: 3800 },
  { id: 'runs', title: 'In a Row', ms: 3800 },
  { id: 'body', title: 'Your Effort', ms: 3800 },
  { id: 'longest', title: 'The Longest Game', ms: 4200 },
  { id: 'turn', title: 'The Turning Point', ms: 4600 },
  { id: 'last', title: 'The Last Game', ms: 4600 },
];
export const USUAL = ['meet', 'sets', 'flow', 'numbers', 'turn'];
/* The sections ticked as a match's reel is opened: those of the last one (kept: { chosen, serve }), and On Serve wherever
   faults were tapped, unless it has been unticked on such a match before. */
export function ticked(kept, stats) {
  const chosen = Array.isArray(kept.chosen) ? kept.chosen : USUAL;
  return stats.tapped.some(Boolean) && kept.serve !== false && !chosen.includes('serve') ? [...chosen, 'serve'] : chosen;
}
const RESULT = { id: 'result', title: 'The Result', ms: 3600 };
const LONG = 8; // points in a game that make it one to show

/* ---------- what each page shows ---------- */

// The figures the Watch measured, for whoever wore it; [] when there are none.
// pulse: their heart rate point by point (stats.js); over: whether the match was won, its last point then a match point.
export function bodyRows(body, pulse = null, over = false) {
  const { kcal = 0, heart = 0, peak = 0, metres = 0 } = body || {};
  const last = over && pulse && pulse.end ? { value: String(pulse.end), unit: 'bpm', line: 'Heart rate at match point' } : null;
  return [
    kcal ? { value: String(kcal), unit: 'kcal', line: 'Active calories' } : null,
    heart ? { value: String(heart), unit: 'bpm', line: peak ? `Average heart rate, ${peak} at its highest` : 'Average heart rate' } : null,
    last,
    !last && metres >= 100 ? { value: (metres / 1000).toFixed(1), unit: 'km', line: 'On the move' } : null,
  ].filter(Boolean);
}

const several = (n, word) => `${n} ${n === 1 ? word : `${word}s`}`;
const mins = (seconds) => Math.max(1, Math.round(seconds / 60));
const SETS = ['First set', 'Second set', 'Final set'];
const setIn = (match, i) => (match.setup.format.sets === 1 ? 'the set' : `the ${SETS[i].toLowerCase()}`);
const shareOf = ([a, b]) => (a + b > 0 ? [a / (a + b), b / (a + b)] : [0.5, 0.5]);
const rowOf = (title, values) => ({ title, values: values.map(String), share: shareOf(values) });
const outOf = (title, won, of) => ({ title, values: [0, 1].map((x) => (of[x] ? `${won[x]} of ${of[x]}` : '–')), share: shareOf(won) });
const inPercent = (title, won, of) => { const v = [0, 1].map((x) => percent(won[x], of[x])); return { title, values: v.map((x) => (x == null ? '–' : `${x}%`)), share: shareOf(v.map((x) => x || 0)) }; };
// a row as it is known: a dash for a side whose faults nobody tapped
const knownTo = (tapped, r) => ({ ...r, values: r.values.map((v, x) => (tapped[x] ? v : '–')), share: tapped[0] && tapped[1] ? r.share : [0.5, 0.5] });
// a side's own figure: whose it is, and what under that
const each = (names, values, what) => values.map((value, i) => ({ value: String(value), line: names[i], what, side: i }));

// The points of a game as they went by, [{ side: whoever won it, points: as the scoreboard had them }], but its last.
function stepsOf(match, from, most) {
  let s = newScore({ server: match.setup.server, format: match.setup.format });
  const all = [];
  [...match.won].forEach((ch, i) => {
    s = point(s, Number(ch)).state;
    if (i >= from && !s.over) all.push({ side: Number(ch), points: boardIn(s).points.map((x) => x || '40') });
  });
  return all.slice(-most);
}

// Who led, point by point: where level is in the room there is, how far a point goes in it, and where each set ended.
export function chartOf(stats) {
  const line = stats.flow;
  const hi = Math.max(1, ...line);
  const lo = Math.min(-1, ...line);
  return { line, zero: hi / (hi - lo), step: 1 / (hi - lo), marks: stats.marks.map((m) => m.at).filter((at) => at < line.length - 1) };
}

const PAGES = {
  meet: ({ match, plot, names }) => ({
    format: formatWords(match.setup.format).split(' · ').join(', '),
    weather: airOf(plot.scene),
    figures: plot.past ? [{ value: String(plot.past.met), line: plot.past.met === 1 ? 'Match before' : 'Matches before' }, ...each(names, plot.past.won, 'won')] : [],
  }),
  // each set's score, how long it took, and how often serve was broken in it
  sets: ({ match, stats, plot }) => {
    const s = stateOf(match);
    const all = s.sets.map((x) => (x.match ? x.tiebreak : x.games));
    if (!s.over && s.tiebreak && s.tiebreak.match) all.push(s.points);
    else if (!s.over && s.games[0] + s.games[1]) all.push(s.games);
    return {
      rows: all.map((score, i) => {
        const games = stats.list.filter((g) => g.set === i);
        const end = games[games.length - 1];
        const tie = s.sets[i] ? s.sets[i].match : !!(s.tiebreak && s.tiebreak.match);
        const last = i === all.length - 1;
        const open = last && (plot.secret || !s.sets[i]);
        /* Where the ending is kept: a set as it stood before its last game. A match tie-break has no score at all there: a
           point from its end is the ending all but told (Francisco's reel of 27 December 2026 showed "9–8 · Still going" a
           minute and a half before it got to the tie-break). */
        const kept = open && plot.secret;
        const now = !kept ? score : tie ? null : end.before;
        const broken = games.filter((g) => g.server != null && g.server !== g.side).length;
        const whole = games.every((g) => !g.unseen); // of games put in afterwards only the score is known: not how long they took, nor on whose serve they went
        return {
          title: tie ? 'Match tie-break' : match.setup.format.sets === 1 ? 'The set' : SETS[i], score: now && now.slice(), open, share: now ? shareOf(now) : [0.5, 0.5],
          line: open ? (!plot.secret ? 'When play stopped' : !tie ? 'Still going' : all.length > 1 ? 'To decide it' : 'First to 10') : !whole ? '' : [`${mins(stats.sets[i].seconds)} min`, tie ? '' : broken ? `${several(broken, 'break')} of serve` : 'no breaks of serve'].filter(Boolean).join(' · '),
        };
      }),
    };
  },
  flow: ({ stats, names }) => {
    const { changes, most } = stats.lead;
    return {
      ...chartOf(stats),
      // with games nobody saw, who led and by how much isn't known: the line is of the points that were counted
      figures: stats.unseen ? [] : [{ value: String(changes), line: changes === 1 ? 'Change of lead' : 'Changes of lead' }, ...each(names, most.map((n) => (n ? `+${n}` : '–')), 'furthest ahead')],
    };
  },
  numbers: ({ stats }) => ({
    rows: [
      rowOf('Points Won', stats.points),
      stats.shots ? rowOf('Aces and Winners', stats.shots.winners.map((n, x) => n + stats.shots.aces[x])) : inPercent('Points Won on Serve', stats.serve.won, stats.serve.of),
      stats.breaks.of[0] + stats.breaks.of[1] ? outOf('Break Points Won', stats.breaks.won, stats.breaks.of) : null,
      stats.held.of[0] && stats.held.of[1] ? outOf('Service Games Held', stats.held.won, stats.held.of) : null,
    ].filter(Boolean),
  }),
  // only where faults were tapped; a side with none tapped has a dash, never every first serve in
  serve: ({ stats }) => {
    const { first, second, doubles, missed, shots, tapped } = stats;
    if (!tapped[0] && !tapped[1]) return null;
    const all = [0, 1].map((x) => first.of[x] + second.of[x]);
    // four of them are what a page has room for
    const aces = shots && shots.aces[0] + shots.aces[1] ? rowOf('Aces', shots.aces) : null;
    return { rows: [aces, ...[inPercent('First Serves In', first.of, all), aces ? null : inPercent('Won on First Serve', first.won, first.of), rowOf('Faults', missed), rowOf('Double Faults', doubles)].filter(Boolean).map((r) => knownTo(tapped, r))].filter(Boolean) };
  },
  // in doubles, how each of the four served; only where it was said who did
  players: ({ stats }) => {
    const four = stats.players.filter((p) => p.serve.of);
    if (four.length !== 4) return null;
    const won = four.map((p) => percent(p.serve.won, p.serve.of));
    return {
      players: four.map((p, i) => ({
        name: p.name, side: p.side, percent: won[i],
        line: [p.held.of ? `held ${p.held.won} of ${p.held.of}` : '', stats.tapped[p.side] ? several(p.doubles, 'double fault') : ''].filter(Boolean).join(' · '),
      })),
    };
  },
  pressure: ({ stats }) => {
    const { breaks, deuce, deciders } = stats;
    const [serve] = pressureRows(stats);
    const faced = [breaks.of[1], breaks.of[0]];
    const rows = [
      faced[0] + faced[1] ? outOf('Break Points Saved', [faced[0] - breaks.won[1], faced[1] - breaks.won[0]], faced) : null,
      deuce[0] + deuce[1] ? rowOf('Deuce Games Won', deuce) : null,
      deciders[0] + deciders[1] ? rowOf('Sudden-Death Deuces Won', deciders) : null,
      serve ? { ...serve, title: 'First Serves In, When It Mattered' } : null,
    ].filter(Boolean);
    return rows.length > 1 ? { rows } : null;
  },
  runs: ({ stats }) => ({ rows: [rowOf('Most Points in a Row', stats.runs.points), !stats.unseen && stats.runs.games[0] + stats.runs.games[1] ? rowOf('Most Games in a Row', stats.runs.games) : null].filter(Boolean) }),
  body: ({ stats, match }) => { const rows = bodyRows(stats.body, stats.pulse, stateOf(match).over); return rows.length ? { rows } : null; },
  longest: ({ stats, names, match }) => {
    const g = stats.list.filter((x) => !x.tiebreak && !x.unseen).sort((x, y) => y.to - y.from - (x.to - x.from))[0];
    if (!g || g.to - g.from < LONG) return null;
    // who was ahead in it, point by point
    const line = [0];
    for (const ch of match.won.slice(g.from, g.to)) line.push(line[line.length - 1] + (ch === '1' ? -1 : 1));
    return {
      big: String(g.to - g.from), unit: 'points', line, where: `At ${g.before.join('–')} in ${setIn(match, g.set)}`, from: g.from, side: g.side, server: g.server,
      figures: [
        g.deuces ? { value: String(g.deuces), line: g.deuces === 1 ? 'Deuce' : 'Deuces' } : null,
        g.seconds >= 60 ? { value: String(mins(g.seconds)), line: mins(g.seconds) === 1 ? 'Minute' : 'Minutes' } : null,
        ...each(names, g.points, 'points'),
      ].filter(Boolean),
    };
  },
  // the one moment it turned on (story.js): what it was, and once the point is won what it became. pair: the two figures of what it was,
  // mine: which of them is whoever won it's; point: it was one point
  turn: ({ plot, names, match }) => {
    const { turn } = plot;
    if (!turn) return null;
    const { kind, side, from, mine, count, set, decider, games, next, won } = turn;
    const who = names[side];
    const [We, are, lead] = { You: ['You', 'are', 'lead'], Us: ['We', 'are', 'lead'], Them: ['They', 'are', 'lead'] }[who] || (plot.sides[side === plot.a ? 'A' : 'B'].many ? [who, 'are', 'lead'] : [who, 'is', 'leads']);
    const whose = { You: 'your', Us: 'our', Them: 'their' };
    const of = (name) => whose[name] || `${name}’s`;
    const place = set === 'match' ? 'in the match tie-break' : `in ${setIn(match, set)}${turn.tie ? '’s tie-break' : ''}`;
    const upper = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    // what it made of the games, and what it would have been
    const after = () => {
      const [x, y] = next;
      const now = won ? `${upper(setIn(match, set))}, ${won.join('–')}.` : x > y ? `${We} ${lead} ${x}–${y}.` : x === y ? `Level at ${x}–${y}.` : `${We} ${are} back to ${x}–${y}.`;
      return `${now} It could have been ${turn.else.join('–')}.`;
    };
    if (kind === 'saved') return { label: count > 1 ? `Match point. The last of ${count}` : 'Match point', from: from.join('–'), pair: from, mine, line: `Against ${who === 'Us' ? 'us' : who === 'You' ? 'you' : who === 'Them' ? 'them' : who}, ${games ? `at ${games.join('–')} ${place}` : place}`, to: 'Saved.', then: who, side, point: true };
    if (kind === 'held' || kind === 'broke') return { label: decider ? 'Sudden-death deuce' : 'Break point', from: from.join('–'), pair: from, mine, line: `On ${of(names[kind === 'held' ? side : 1 - side])} serve, at ${games.join('–')} ${place}`, to: kind === 'held' ? 'Saved.' : 'Broken.', then: after(), side, point: true };
    if (kind === 'games') return { label: 'The score', from: from.join('–'), pair: from, mine, line: `${who}, ${place}`, to: `${count} games in a row`, then: who, side };
    // a set or a tie-break from where it looked worst
    const [x, y] = from;
    return { label: 'The score', from: from.join('–'), pair: from, mine, line: `${who}, ${x < y ? 'behind ' : ''}${place}`, to: turn.to.join('–'), then: who, side };
  },
  last: ({ match, stats }) => {
    const s = stateOf(match);
    const g = stats.list[stats.list.length - 1];
    const tie = s.over ? g.tiebreak : s.tiebreak ? (s.tiebreak.match ? 'match' : 'set') : false;
    if (s.over && g.unseen) return null;
    const steps = stepsOf(match, s.over ? g.from : g ? g.to : 0, tie ? 8 : 10);
    if (!steps.length) return null;
    const games = s.over ? g.before : s.games;
    return { steps, line: tie === 'match' ? 'The match tie-break' : `${tie ? 'The tie-break, at' : 'At'} ${games.join('–')} in ${setIn(match, s.over ? g.set : s.sets.length)}` };
  },
};
export const resultPage = (match, names = sideLabels(match.setup)) => {
  const s = stateOf(match);
  const stats = statsOf(match);
  const sets = boardIn(s).sets.slice();
  if (!s.over) { if (s.tiebreak && s.tiebreak.match) sets.push(s.points.slice()); else if (s.games[0] + s.games[1] || !sets.length) sets.push(s.games.slice()); }
  const games = stats.list.filter((g) => g.tiebreak !== 'match').length;
  return { title: s.over ? 'Game, set and match' : winnerOf(match) != null ? `${names[match.retired]} retired` : 'Not finished', sets, figures: [{ value: String(stats.minutes), line: stats.minutes === 1 ? 'Minute' : 'Minutes' }, { value: String(stats.played), line: 'Points' }, ...(match.setup.format.games ? [{ value: String(games), line: games === 1 ? 'Game' : 'Games' }] : [])] };
};

const titleOf = (x, plot) => (plot.over ? x.title : { last: 'Where It Stood', result: 'As It Stood' }[x.id] || x.title);
const inOrder = (ids) => SECTIONS.filter((s) => ids.includes(s.id));
// The pages of a reel of these sections: those this match has something for, and the result. names: what the sides are called.
function pagesOf(match, plot, ids, names = sideLabels(match.setup)) {
  const ctx = { match, plot, stats: statsOf(match), names };
  const pages = inOrder(ids).map((x) => ({ ...x, data: PAGES[x.id](ctx) })).filter((x) => x.data);
  /* The moments come in the order they happened, so that the story never goes back: a longest game played after the turning
     point is shown after it. (Francisco, 28 December 2026, of a reel that went from one set all to the whole match's figures
     and back into the second set: "I'm not sure the story is being told correctly".) */
  const long = pages.findIndex((x) => x.id === 'longest');
  const turn = pages.findIndex((x) => x.id === 'turn');
  if (long >= 0 && turn > long && plot.turn && Number.isFinite(plot.turn.at) && pages[long].data.from > plot.turn.at) pages.splice(turn, 0, ...pages.splice(long, 1));
  return [...pages, { ...RESULT, data: resultPage(match, names) }].map((x) => ({ ...x, title: titleOf(x, plot) }));
}

/* The narrator's lines a section needs: the turning point has one before the point is played and one after, and the result's comes
   after the umpire's last call. */
const SLOTS = { turn: ['turn', 'turned'], result: ['after'] };
const slotsIn = (pages) => pages.flatMap((s) => SLOTS[s.id] || [s.id]);
export const slotsOf = (ids) => slotsIn([...inOrder(ids), RESULT]);
// The same for a match: those of the sections ticked that it has something for, in the order its pages come.
export const slotsFor = (match, plot, chosen = SECTIONS.map((x) => x.id)) => slotsIn(pagesOf(match, plot, chosen));

/* The pages as whoever tells the story is shown them (brief.js, telling.js): [{ id, title, slots, shows: its figures in words,
   calls: what the umpire is heard to say on it }]. The sides are {A} and {B}, the four in doubles {A1} to {B2}, and what the Watch
   measured isn't there. */
export function inPages(match, plot, chosen, { umpire = true } = {}) {
  const key = (side) => (side === plot.a ? 'A' : 'B');
  const labels = sideLabels(match.setup).map((label, side) => (plot.sides[key(side)].name ? `{${key(side)}}` : label));
  const pages = pagesOf(match, plot, chosen, labels);
  const calls = umpire ? cast(plot, pages.map((x) => x.id)) : [];
  const figure = (f) => `${f.value} ${[f.line, f.what].filter(Boolean).join(' ')}`;
  const shows = ({ id, data }) => {
    if (id === 'body') return 'what the match took out of whoever wore the watch: their calories and heart rate, which you aren’t told. Point at them, with no number and no guess (“This is what it took.”), in a line that belongs to your story';
    if (id === 'sets') return data.rows.map((r) => (r.score ? `${r.title} ${labels[0]} ${r.score[0]}, ${labels[1]} ${r.score[1]} (${r.line || 'put in afterwards'})` : `${r.title}, with no score shown (${r.line})`)).join('; ');
    if (id === 'players') return data.players.map((p, i) => `${plot.sides[key(p.side)].players[i % 2] ? `{${key(p.side)}${(i % 2) + 1}}` : labels[p.side]} won ${p.percent}% of points on serve${p.line ? ` (${p.line})` : ''}`).join('; ');
    if (id === 'longest') return `${data.big} points, ${data.where.replace(/^At/, 'at')}${data.server != null ? `, ${labels[data.server]} serving: ${labels[data.side]} won it` : ''}. ${data.figures.map(figure).join(', ')}`;
    if (id === 'turn') return `“${data.label}: ${data.from}. ${data.line}.” Then the umpire’s call, and once the point is played “${data.to} ${data.then}”`;
    if (id === 'last') return `${data.line.replace(/^At/, 'at')}, the score point by point: ${data.steps.map((x) => x.points.join('–')).join(', ')}, and then the last point is played on the next page`;
    if (id === 'result') return `${data.title}. ${data.sets.map((x) => `${labels[0]} ${x[0]}, ${labels[1]} ${x[1]}`).join('; ')}. ${data.figures.map(figure).join(', ')}`;
    if (id === 'flow') return data.figures.length ? `a line of who was ahead, point by point. ${data.figures.map(figure).join(', ')}. It is the page for how the match went: who led, by how much and when, and how near it came to going the other way` : 'a line of the points that were counted. Not all of them were, so who led and by how much isn’t known';
    if (data.rows) return data.rows.map((r) => `${r.title}: ${labels[0]} ${r.values[0]}, ${labels[1]} ${r.values[1]}`).join('; ');
    return [data.format, data.weather && data.weather.text, ...(data.figures || []).map(figure)].filter(Boolean).join('. ');
  };
  return pages.map((page) => ({ id: page.id, title: page.title, slots: SLOTS[page.id] || [page.id], shows: shows(page), calls: calls.filter((c) => c.page === page.id).map((c) => c.told) }));
}

/* ---------- when it all happens ---------- */

const START = 400; // before the first page
const END = 3600; // the last page
const LEAD = 320; // from a page coming to its first words
const TAIL = 460; // from its last to the next
const APART = 300; // between two voices
const SCORE = 420; // from the turning point's page to the score it turned on
const WON = 440; // from that point being won to what it made of it
const HOLD = 900; // the result by itself, before the last line
const LANDS = 620; // between one row and the next, with no call to land it on
const GIVE = 150; // what each page can do without, to fit a shorter track
const STEP = 250; // each point of the last game

const wordsIn = (t) => String(t).split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
// How long a line takes to say, in ms, where nobody has recorded it yet: slowly, with a breath at each stop.
export const saidIn = (line) => Math.round(420 + wordsIn(line) * 370 + (String(line).match(/[.…!?](?=\s)/g) || []).length * 340);
const calledIn = (text) => Math.round(500 + wordsIn(text) * 330);

/* A page's own time: { parts: [{ who: 'narrator' | 'umpire', at (from the page's start), ms, … }], lands: when each
   of the things on it that wait for their moment comes, ms: how long it needs }. spoken: whether its line is said, or only
   shown. */
function timed(page, { said, calls, seconds, spoken }) {
  const parts = [];
  let at = LEAD;
  const put = (part, gap = APART) => { parts.push({ ...part, at }); at += part.ms + gap; };
  const length = (part, guess) => { const real = seconds(part); return real ? Math.round(real * 1000) : guess; };
  const tell = (slot, gap = APART) => {
    const l = said.get(slot);
    if (!l) return;
    const part = { who: 'narrator', slot, line: l.line, words: l.words, tone: l.tone, spoken };
    put({ ...part, ms: spoken ? length(part, saidIn(l.words)) : 900 }, spoken ? gap : 100);
  };
  const call = (c, gap) => { const part = { who: 'umpire', call: c.id, words: c.words, say: c.say, set: c.set }; put({ ...part, ms: length(part, calledIn(c.words)) }, gap); };
  const heard = calls.filter((c) => c.page === page.id);
  let lands = [];
  if (page.id === 'turn') {
    // the score is there from the start, the umpire calls it, and the point is won: no waiting anywhere (Francisco, 26 December 2026,
    // of the lights going down for a silence: "a weird pause and animation")
    lands.push(LEAD + SCORE);
    tell('turn', 100);
    heard.forEach((c) => call(c, 100));
    at = Math.max(at, lands[0] + 1100);
    lands.push(at);
    at += WON;
    tell('turned');
    at = Math.max(at, lands[1] + 1900);
  } else if (page.id === 'result') {
    heard.forEach((c) => call(c, HOLD));
    if (!heard.length) at += HOLD;
    tell('after');
  } else if (page.id === 'last') {
    // the points go by under the narrator, and the last of them as the umpire calls it
    lands = page.data.steps.map((_, i) => LEAD + 200 + i * STEP);
    tell('last');
    at = Math.max(at, lands[lands.length - 1] + 300);
    heard.forEach((c) => { lands[lands.length - 1] = at - 60; call(c); });
  } else {
    tell(page.id);
    heard.forEach((c) => call(c));
    // a set comes as the umpire calls it, those nobody calls in their turn
    if (page.id === 'sets') {
      let from = LEAD;
      page.data.rows.forEach((_, i) => {
        const its = parts.find((p) => p.who === 'umpire' && p.set === i);
        from = Math.max(from, its ? its.at - 60 : i ? from + LANDS : LEAD);
        lands.push(from);
      });
      at = Math.max(at, from + 1500);
    }
  }
  return { parts, lands, ms: Math.max(page.ms, at + TAIL) };
}

/* Which page each of the umpire's calls is heard on, none of them twice: the sets as they land, the one before the turn, the
   last point, and the end. */
function cast(plot, ids) {
  const out = [];
  const used = new Set();
  const take = (page, kinds, calls = plot.calls) => {
    if (!ids.includes(page)) return;
    let n = 0;
    for (const c of calls) {
      if (n || !kinds.includes(c.kind) || used.has(c.words)) continue;
      used.add(c.words);
      out.push({ ...c, page, told: c.words, words: named(c.words, plot), set: c.board.sets.length - 1 });
      n++;
    }
  };
  take('result', plot.over ? ['end'] : ['stood']);
  // the last match point saved, as the page says: the score it shows is the one called
  if (plot.turn) take('turn', { saved: ['matchpoint'], back: ['ahead'], games: [] }[plot.turn.kind] || ['turn'], [...plot.calls].sort((x, y) => y.at - x.at));
  if (plot.over) take('last', ['lastpoint']);
  take('longest', ['longest']);
  // one call for the sets: level, where they were, else the first of them
  if (plot.calls.some((c) => c.kind === 'level' && !used.has(c.words))) take('sets', ['level']); else take('sets', ['setA', 'setB']);
  take('meet', ['play']);
  return out;
}

const planOf = (match, plot, chosen, { lines = [], umpire = true, narrator = true, seconds = () => null }) => {
  const pages = pagesOf(match, plot, chosen);
  const said = new Map(lines.map((l) => [l.slot, { ...l, words: named(l.line, plot) }]));
  const calls = umpire ? cast(plot, pages.map((x) => x.id)) : [];
  return { pages, time: (page) => timed(page, { said, calls, seconds, spoken: narrator }) };
};

// Every section, whether this match has anything for it, and how long its page is as things stand (reelOf's options).
export function sectionsOf(match, plot, options = {}) {
  const { pages, time } = planOf(match, plot, SECTIONS.map((x) => x.id), options);
  return SECTIONS.map((x) => { const page = pages.find((p) => p.id === x.id); return { id: x.id, title: titleOf(x, plot), there: !!page, ms: page ? time(page).ms : 0 }; });
}

/* The reel:
     names, day, title, winner, ms, music (seconds of the track), end (the last page's start)
     scenes   [{ id, title, at, ms, data (what its page shows), lands (from the page's start), parts: [{ who, at (from the
              reel's start), ms, words, … }] }]
   chosen: the sections ticked. lines: the narrator's (story.js). title: the story's own name. umpire: whether the calls are heard. narrator: whether its
   lines are; they are shown either way. seconds(part): how long its recording lasts, where there is one. tracks: the music
   there is. look: its colours (looks.js). photo: the photograph it stands on (photographs.js), 'plain' for none. */
export function reelOf(match, plot, { chosen = USUAL, day = '', tracks = MUSIC, look, photo, title = plot.title, ...options } = {}) {
  const { pages, time } = planOf(match, plot, chosen, options);
  const all = pages.map((page) => ({ page, ...time(page) }));
  const total = START + all.reduce((n, x) => n + x.ms, 0) + END;
  const track = tracks.find((n) => n * 1000 >= total - GIVE * all.length);
  const music = track || Math.max(...tracks);
  const ms = track ? track * 1000 : Math.ceil(total / 1000) * 1000;
  // the time over, or a little short, is shared out between the pages
  const spare = (ms - total) / all.length;
  let at = START;
  const scenes = all.map(({ page, parts, lands, ms: own }) => {
    const scene = { id: page.id, title: page.title, at: Math.round(at), ms: Math.round(own + spare), data: page.data, lands, parts: parts.map((p) => ({ ...p, at: Math.round(at + p.at) })) };
    at += own + spare;
    return scene;
  });
  return { names: sideLabels(match.setup), day, title, winner: winnerOf(match), ms, music, end: ms - END, scenes, ...(look ? { look } : null), ...(photo && photo !== PLAIN.id ? { photo } : null) };
}

/* What is heard with it, for the studio to mix (studio/film.js): each part's recordings at its moment.
   recording(part): what plays for it, one after another, or nothing where nobody has recorded it. */
export const cuesOf = (reel, recording) => reel.scenes.flatMap((s) => s.parts).filter((p) => p.spoken !== false)
  .map((p) => ({ at: p.at / 1000, ms: p.ms, data: recording(p) || [] }));
