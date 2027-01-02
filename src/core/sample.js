/* Made-up matches with invented names, for photographing the app in a browser (preview.web.js) and on a simulator
   (preview.js). Asked for as an address's query: screen=board&match=deuce. */
import { achievementsOf, freshIn } from './achievements.js';
import { hoursOf, placeFrom, readHours } from './conditions.js';
import { boardOf, courtTimes, endMatch, fault, formatOf, give, isOver, setupOf, startMatch, tossIs, waiting } from './match.js';
import { REST } from './score.js';
import { longer } from './rules.js';
import { ruled } from './setup.js';
import { playOnOf } from './state.js';

const AT = Date.UTC(2026, 11, 23, 14, 5);

function played(kind) {
  const doubles = ['doubles', 'long', 'rest', 'sudden', 'first2', 'pair'].includes(kind);
  const players = kind === 'third' ? [['Alexandrina', ''], ['Maximiliana', '']] : kind === 'long' ? [['Alexandrina', 'Bartholomew'], ['Maximiliana', 'Christopher']]
    : kind === 'unnamed' ? [['', ''], ['', '']] : doubles ? [['Morag', 'Ewan'], ['Priya', 'Callum']] : [['Morag', ''], ['Sam', '']];
  let m = { ...startMatch(setupOf({ kind: doubles ? 'doubles' : 'singles', players, server: 0, format: { sets: 3, final: kind === 'third' ? 'set' : 'tiebreak', deciding: kind === 'sudden', timed: kind === 'rest', ...(kind === 'short' ? { sets: 1, games: 4, final: 'set' } : null), ...(kind === 'pro' ? { sets: 1, games: 8 } : kind === 'alone' ? { sets: 1, games: 0 } : null) } }), AT), order: doubles ? '00' : '' };
  const points = (who) => { for (const p of who) m = give(m, Number(p), {}, m.at + 28000).match; };
  const games = (who) => { for (const g of who) points(g.repeat(4)); };
  if (kind === 'begun') return m;
  // opening: its warm-up, who serves first, and ready to play, in doubles once it is said which of them
  if (['first', 'first2', 'warm', 'warmed', 'ready', 'pair'].includes(kind)) {
    m = { ...waiting(m), order: '' };
    return kind === 'ready' || kind === 'pair' ? tossIs(m, { won: 1, serve: true }, AT) : m;
  }
  if (kind === 'alone') { points('0010101'); return m; }
  if (kind === 'pro') { games('0101010101010'); points('001'); return m; }
  // one short set, won
  if (kind === 'short') { games('010010'); return m; }
  games('0101010100');
  if (kind === 'over') { games('0101010100'); return m; }
  if (kind === 'tiebreak') { games('010101010101'); points('0010101'); return m; }
  if (kind === 'third') { games('101010101101'); points('0001110'); return m; }
  games('010');
  if (kind === 'rest') return m;
  if (kind === 'stopped') { points('001'); return endMatch(m, m.at).match; }
  points(kind === 'sudden' ? '000111' : kind === 'deuce' ? '0001110' : kind === 'called' ? '0011' : '001');
  return m;
}

/* A match over, as the Watch would have kept it, played out from a seed: whoever serves wins about three points in five,
   side 0 a little more often (edge), a point every half minute or so and longer at the change of ends. format: where it isn't the best of
   three sets. faults: whether
   Fault was tapped for the serves that missed. shots and pulse: whether aces and winners were held for, and the wearer's
   heart rate kept. order: who of each pair served first, once it had been asked. */
export function playedOut({ at, players, seed, edge = 0, final = 'set', format = {}, body = null, faults = true, shots = false, pulse = false, order = '', sharp = 0, receives = '', beats = false }) {
  let r = seed;
  const chance = () => { r = (Math.imul(r, 1103515245) + 12345) >>> 0; return ((r >>> 8) % 100000) / 100000; };
  // the serves have a chance of their own, so a match is the same with them as without
  let n = seed * 7 + 1;
  const net = () => { n = (Math.imul(n, 1103515245) + 12345) >>> 0; return ((n >>> 8) % 100000) / 100000; };
  let m = startMatch(setupOf({ kind: players[0][1] ? 'doubles' : 'singles', players, server: 0, format: { sets: 3, final, ...format } }), Date.parse(at));
  m.order = order;
  // chances of their own again
  let k = seed * 13 + 5;
  const hit = () => { k = (Math.imul(k, 1103515245) + 12345) >>> 0; return ((k >>> 8) % 100000) / 100000; };
  let beat = 104;
  while (!isOver(m)) {
    const server = boardOf(m).server;
    const hold = 0.6 + (server ? -edge : edge);
    const side = chance() < hold ? server : 1 - server;
    const then = m.at + Math.round(18000 + chance() * 16000 + (m.won.length % 13 === 12 ? 70000 : 0));
    const lost = side !== server;
    // sharp: how much more often side 0's first serve goes in
    const missed = !faults || net() > (lost ? 0.5 : server ? 0.38 : 0.3) - (server ? 0 : sharp) ? 0 : lost && net() < (server ? 0.3 : 0.17) ? 2 : 1;
    const how = {};
    if (shots) { const x = hit(); how.shot = side === server && !missed && x < 0.09 ? 2 : x < 0.3 ? 1 : 0; }
    // it climbs with the match, falls at the change of ends, and is never still
    if (pulse) { beat += (130 + Math.min(24, m.won.length / 5) - beat) * 0.18 + (hit() - 0.5) * 14 - (m.won.length % 13 === 12 ? 13 : 0); how.pulse = Math.round(beat); }
    for (let i = 0; i < missed; i++) m = fault(m, how, then).match;
    if (missed < 2) m = give(m, side, how, then).match;
  }
  // receives: the court whoever keeps the score received in, set by set, as the Watch asks it; beats: every reading of the heart kept
  const sets = boardOf(m).sets.length;
  return { ...m, body, ...(receives ? { receives: receives.slice(0, sets) } : null), ...(beats && pulse ? { beats: beatsFor(m) } : null) };
}
/* The heart all through a match, as the Watch would have kept it: what it was as each point was given, falling until the next one is, and
   by less as the match goes on. */
function beatsFor(m) {
  const out = [];
  let k = 0;
  for (let t = 0; t <= m.when[m.when.length - 1]; t += 5) {
    while (k < m.when.length - 1 && m.when[k + 1] <= t) k++;
    const since = Math.max(0, t - m.when[k]);
    const tired = Math.min(1, k / 110);
    const beat = Math.round((m.pulse[k] || 120) - Math.min(since < 45 ? 12 - 6 * tired : 26 - 12 * tired, since * (0.45 - 0.2 * tired)));
    out.push(Math.max(48, Math.min(210, beat)).toString(16).padStart(2, '0'));
  }
  return out.join('');
}
const PAST = [
  { at: '2026-12-20T10:32:00.000Z', players: [['Morag', ''], ['Sam', '']], seed: 43, edge: 0.02, final: 'tiebreak', shots: true, pulse: true, body: { kcal: 486, heart: 139, peak: 172, metres: 3420 } },
  { at: '2026-12-16T18:05:00.000Z', players: [['Morag', 'Ewan'], ['Priya', 'Callum']], seed: 6, edge: 0.02, shots: true, order: '00' },
  { at: '2026-12-13T11:10:00.000Z', players: [['Morag', ''], ['Fiona', '']], seed: 40, edge: 0.02 },
  { at: '2026-12-09T18:00:00.000Z', players: [['', ''], ['', '']], seed: 9, edge: 0.02, faults: false },
];
export const pastMatches = () => PAST.map(playedOut);
/* Fourteen matches over ten weeks by somebody getting better at it: the serve going in more often and more of the points won, the heart
   a little lower each month, three of them doubles (past=trend); and the first three of them alone (past=few). */
const TREND = ['12-20', '12-16', '12-13', '12-09', '12-05', '11-28', '11-24', '11-21', '11-14', '11-07', '10-31', '10-24', '10-17', '10-10'];
// at(day, hour, minute): when each was, the day as TREND has it.
const trend = (at) => TREND.map((d, i) => {
  const pair = [1, 6, 11].includes(i);
  const fresh = Math.max(0, 6 - i) / 6; // how far along they are: 1 in the latest, 0 from the seventh back
  return playedOut({
    at: pair ? at(d, 18, 5) : at(d, 10, 32), players: pair ? [['Morag', 'Ewan'], ['Priya', 'Callum']] : [['Morag', ''], [['Sam', 'Fiona', 'Priya', 'Callum'][i % 4], '']],
    seed: 43 + i * 29, edge: 0.005 + 0.045 * fresh, sharp: -0.05 + 0.13 * fresh, final: i % 3 === 2 ? 'set' : 'tiebreak', shots: true, pulse: true, beats: true,
    order: pair ? '00' : '', receives: pair ? ['DDA', 'ADD', 'DAD'][i % 3] : '',
    body: { kcal: 470 + ((i * 37) % 90), heart: Math.round(139 + 6 * (1 - fresh) + ((i * 7) % 5) - 2), peak: 170 + ((i * 5) % 9), metres: 3100 + ((i * 113) % 600) },
  });
});
const two = (n) => String(n).padStart(2, '0');
export const trendMatches = (few = false) => trend((d, h, min) => `2026-${d}T${two(h)}:${two(min)}:00.000Z`).slice(few ? TREND.length - 3 : 0);
/* The same fourteen for anyone to look around the app with (core/sampled.js): the last of them yesterday, and each as far before it as
   it was, at the hour it was played by the clock of this iPhone, wherever that is. Their ids, to the thousandth, are no match of
   anybody's own, which Apple Watch begins at whatever moment it is. */
const DAY = 24 * 3600 * 1000;
const back = (d) => Math.round((Date.parse(`2026-${TREND[0]}T00:00:00Z`) - Date.parse(`2026-${d}T00:00:00Z`)) / DAY);
export const matchesToLookAt = (now = Date.now()) => {
  const today = new Date(now);
  return trend((d, h, min) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1 - back(d), h, min, 0, 7).toISOString());
};
// A year of them, and the end of the one before: against the same few, more in the summer.
const WHEN = ['12-20', '12-13', '11-28', '10-17', '09-26', '09-12', '08-30', '08-22', '08-08', '07-25', '07-18', '07-11', '07-04', '06-27', '06-13', '06-06', '05-23', '05-09', '04-18', '03-21'];
export const yearOfMatches = () => [...WHEN.map((d) => `2026-${d}`), '2025-11-15', '2025-10-04'].map((d, i) => playedOut({ at: `${d}T10:32:00.000Z`, players: [['Morag', ''], [['Sam', 'Fiona', 'Sam', 'Priya'][i % 4], '']], seed: 43 + i * 17, edge: 0.03, final: 'tiebreak', shots: true, body: PAST[0].body }));
// Where a match was, and in what: in (indoors), or a kind of weather, its degrees and wind, and dark after it ("rain,9,22,dark").
export function sampleConditions(match, minutes, how) {
  if (!how) return { place: null };
  if (how === 'in') return { place: { indoors: true } };
  const [kind, c = 12, kmh = 14, dark] = how.split(',');
  const { from, to } = hoursOf(match, minutes);
  return { place: placeFrom({ name: 'Riverside Courts', line: 'Glasgow, Scotland', lat: 55.87, lon: -4.29 }), hours: readHours(Array.from({ length: (to - from) / 3600000 }, (_, i) => ({ at: from + i * 3600000, c: Number(c), kind, kmh: Number(kmh), day: !dark }))) };
}

/* screen: home, new, board, matches, match, numbers, reel, player, settings or names; step: which of New Match's it is at (0 or 1); keys=1: the ElevenLabs key is there;
   menu: what is opened on it (court: its times; coin: the toss, as a match opens; speaker: iPhone's list of speakers; players, on Matches, its other list); start: a match on its way to the Watch (1), or one it has
   to be opened for (away); kind and names=0: how New Match stands; match: play, called, deuce, sudden, doubles, long,
   unnamed, tiebreak, third, rest, pro, alone, over or none, or as it opens: warm, warmed (its time up), first (who serves first; first2 in doubles), ready (after a toss), pair (which of them); length: what New Match is set to (setup.js); make=1: the reel is made at once; made=1: as it is once made;
   pane: story, narrator, music or place, open; place: in, or its weather (rain,9,22,dark); speaker: the one connected; story=1: as whoever writes had written it; apple: how Apple's model stands (ready, limit, wait; real: as it does; ask: ready, and asked at once); by: who is chosen to write; colour, style, music and photo: what it is set to; body=0: nothing measured; past=0: no past matches, year: a year of them; until: the court is booked, to one of the times offered; about: which
   past match (0 the latest), whose page, or the seat being filled (10); broker: signed in to The Tennis Broker, its first
   group chosen (1), its second (2), or its groups there but none chosen (0), long for long names, or a trouble's name;
   who=full: everyone under a whole name of four words, as long as people's are;
   null when nothing is asked. */
// Whole names, as long as some people's are, in place of first names (who=full): nothing may be drawn for a short name alone.
const FULL = {
  Morag: 'Maximiliano Augusto Ferreira Carvalho', Sam: 'Alexandrina Margarida Oliveira Castelo', Ewan: 'Bartholomew Fitzgerald Abercrombie', Priya: 'Wilhelmina Constance Ravensworth',
  Callum: 'Sebastiano Leopoldo Castellanos', Fiona: 'Christabel Henrietta Montgomery', Lewis: 'Ferdinando Aurelio Santacroce', Rhona: 'Evangelina Rosalind Featherstone',
};
const inFull = (x) => (typeof x === 'string' ? FULL[x] || x.replace(/^(Advantage) (\w+)$/, (all, said, name) => (FULL[name] ? `${said} ${FULL[name].split(' ')[0]}` : all))
  : Array.isArray(x) ? x.map(inFull) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, inFull(v)])) : x);
const PLAYERS = ['Ailsa Murray', 'Callum Reid', 'Eilidh Ross', 'Ewan Hay', 'Fiona Laird', 'Lewis Kerr', 'Morag Dunn', 'Priya Shah', 'Rhona Bell', 'Sam Lewis', 'Sam Lowe', 'Tom Park'];
const LONG = ['Alexandrina Featherstonehaugh', 'Bartholomew Cholmondeley-Warner', 'Christopher Abercrombie', 'Maximiliana Wolfeschlegelstein'];
function brokerFor(how) {
  if (!how) return null;
  if (!['0', '1', '2', 'long', 'ended'].includes(how)) return { trouble: how };
  const group = (ref, name, list, me) => ({ ref, name, me, players: list.map((n, i) => ({ id: i + 1, name: n })) });
  const groups = how === 'long' ? [group('a', 'Saturday Social Tennis', LONG, 1)] : [group('a', 'Thursday Tennis', PLAYERS, 7), group('b', 'Friday Doubles', PLAYERS.slice(3, 8), 4), group('c', 'Sunday Singles', PLAYERS.slice(0, 5), null)];
  if (how === 'ended') return { signedIn: false, trouble: how, groups };
  return { signedIn: true, name: 'Morag Dunn', groups, source: { 1: 'a', 2: 'b', long: 'a' }[how] || null };
}
const seasonsFor = (how, past) => {
  if (!how || past.length < 3) return {};
  const at = (i) => new Date(past[i].id).getTime() - 60000;
  const last = how === 'fresh' ? new Date(past[0].id).getTime() + 3 * 3600000 : at(how === '3' ? 2 : Math.min(5, past.length - 2));
  return { seasons: [{ id: 's0', from: 0, name: 'Autumn 2026' }, ...(how === '3' ? [{ id: 's1', from: at(past.length - 3), name: 'Winter 2026–27' }] : []), { id: how === '3' ? 's2' : 's1', from: last, name: how === '3' ? 'Club Championship 2027' : '2027' }] };
};
const accountFor = (how, past) => (!how ? {} : how === 'trouble' ? { trouble: 'Umpire’s server couldn’t be reached. Try again in a moment.' } : { signedIn: true, name: 'Morag', at: AT, links: how === 'linked' && past.length ? { [past[0].id]: 'q0Zt5xSg4yPq3hT8mVb2Lw' } : {} });
/* A match over whose games are said: sets: who won each game of each set, in order ('000000'), or 'T0' for a match tie-break and who won it; each
   game goes to thirty all but those of a set in `clean`; points: a game's own, { 'set.game': who won each point }. missed: a first serve of one's own
   tapped as missed, so that faults are known; aces: so many of one's own; gap: seconds from one point to the next. */
export function scripted({ at, players = [['Morag', ''], ['Sam', '']], sets, clean = [], points = {}, missed = false, aces = 0, gap = 28, format = {} }) {
  let m = startMatch(setupOf({ kind: players[0][1] ? 'doubles' : 'singles', players, server: 0, format: { sets: 3, final: 'tiebreak', ...format } }), Date.parse(at));
  let left = aces;
  let tap = missed;
  const play = (who) => {
    for (const p of who) {
      const then = m.at + gap * 1000;
      const own = boardOf(m).server === 0;
      if (own && tap) { m = fault(m, {}, then).match; tap = false; }
      m = give(m, Number(p), own && p === '0' && left > 0 ? { shot: 2 } : {}, then).match;
      if (own && p === '0' && left > 0) left--;
    }
  };
  sets.forEach((games, i) => {
    if (games[0] === 'T') { play(games[1].repeat(10)); return; }
    [...games].forEach((w, k) => { const l = w === '0' ? '1' : '0'; play(points[`${i}.${k}`] || (k === 12 ? w.repeat(7) : clean.includes(i) ? w.repeat(4) : `${w}${l}${w}${l}${w}${w}`)); });
  });
  return m;
}
/* Matches with patches in them (core/achievements.js), the latest first: a few of them, a doughnut too; or every patch there is (all), the last of them Love Match.
   last: the patch the latest match has. */
const ALT = '0101010100'; // 6–4, each side holding
const BACK = '1111100000'; // from 0–5 to 5–5
const TEN = `000111${'01'.repeat(9)}00`; // a game with ten deuces
export function patchMatches(how = 'few') {
  const [sam, priya, callum, ewan] = ['Sam', 'Priya', 'Callum', 'Ewan'].map((n) => [['Morag', ''], [n, '']]);
  const held = { '1.9': '11100000' }; // three match points saved on the way to a break
  const few = [
    scripted({ at: '2026-07-19T10:10:00.000Z', players: callum, sets: ['010101010111', '0101010101010', 'T0'], gap: 70 }),
    scripted({ at: '2026-10-04T09:30:00.000Z', players: ewan, sets: ['010101000', '01001000'], missed: true }),
    scripted({ at: '2026-11-08T14:00:00.000Z', players: priya, sets: ['1010101011', '010101011000', 'T0'], points: held }),
    scripted({ at: '2026-12-06T11:00:00.000Z', players: callum, sets: ['111111', '0111111'] }),
    scripted({ at: '2026-12-12T11:00:00.000Z', players: ewan, sets: ['1010101011', ALT, 'T1'] }),
    scripted({ at: '2026-12-31T10:32:00.000Z', players: sam, sets: ['000000', '000000'], aces: 3 }),
  ];
  if (how !== 'all') return few.reverse();
  const year = Array.from({ length: 12 }, (_, i) => scripted({ at: `2025-${two(i + 1)}-08T10:00:00.000Z`, players: priya, sets: [ALT, ALT] }));
  const five = Array.from({ length: 5 }, (_, i) => scripted({ at: `2026-01-${two(i + 5)}T10:00:00.000Z`, players: callum, sets: ['1010101011', '1010101011'] }));
  const rest = [
    scripted({ at: '2026-01-20T10:00:00.000Z', players: callum, sets: [`${BACK}00`, ALT], aces: 11 }),
    scripted({ at: '2026-02-02T10:00:00.000Z', players: callum, sets: ['111111', '111111'] }),
    scripted({ at: '2026-02-09T10:00:00.000Z', players: ewan, sets: ['000000', ALT], clean: [0] }),
    scripted({ at: '2026-03-09T10:00:00.000Z', players: sam, sets: [ALT, '010101010111', 'T0'], gap: 95 }),
    scripted({ at: '2026-03-16T10:00:00.000Z', players: ewan, sets: [ALT, '101010100111', 'T1'], points: { '1.9': '00011111' } }), // three match points, and lost
    scripted({ at: '2026-03-23T10:00:00.000Z', players: sam, sets: [ALT, '1010101011', 'T1'], points: { '0.4': TEN } }),
    scripted({ at: '2026-03-30T10:00:00.000Z', players: priya, sets: ['111111', ALT, 'T0'], clean: [0] }),
  ];
  return [...year, ...five, ...rest, ...few].reverse();
}

/* A day on court: four matches between the same four, three first to four games and then a full set, the latest first. */
export function dayOfMatches() {
  const players = [['Morag', 'Ewan'], ['Priya', 'Callum']];
  return [['09:58', { sets: 1, games: 4 }, 2, '00'], ['10:24', { sets: 1, games: 4 }, 9, '10'], ['10:51', { sets: 1, games: 4 }, 14, '01'], ['11:25', { sets: 1 }, 21, '11']]
    .map(([at, format, seed, order]) => playedOut({ at: `2026-12-22T${at}:00.000Z`, players, seed, edge: 0.03, format, shots: true, order })).reverse();
}

export function sampleFor(query) {
  const q = {};
  for (const part of String(query || '').replace(/^\?/, '').split('&')) {
    const [k, v] = part.split('=');
    if (k) q[k] = decodeURIComponent(v || '');
  }
  if (!q.screen) return null;
  if (q.who === 'full') { const { state, ...rest } = sampleFor(String(query).replace(/(^|[?&])who=full/, '$1who=')); return { ...rest, state: inFull(state) }; }
  // warm=20: with a warm-up of so many minutes, the match or New Match
  const long = q.warm ? { warm: true, warmFor: Number(q.warm) } : null;
  const warms = (m) => (long ? { ...m, setup: setupOf({ ...m.setup, format: { ...m.setup.format, ...long } }) } : m);
  const now = q.match && q.match !== 'none' ? warms(played(q.match)) : null;
  const past = [...(now && isOver(now) ? [now] : []), ...(q.past === 'short' ? [played('short')] : []), ...(q.sample === '1' ? matchesToLookAt() : q.past === '0' ? [] : (q.past === 'day' ? [...dayOfMatches(), ...pastMatches()] : q.past === 'year' ? yearOfMatches() : q.past === 'patches' ? patchMatches() : q.past === 'patchall' ? patchMatches('all') : q.past === 'trend' ? trendMatches() : q.past === 'few' ? trendMatches(true) : pastMatches()).map((m) => (q.body === '0' ? { ...m, body: null, pulse: [] } : m)))];
  return {
    screen: q.screen,
    sample: q.sample === '1', // the sample matches are open (src/sample.js), which are then what there is to be about
    make: q.make === '1',
    made: q.made === '1',
    making: q.making || null,
    pane: q.pane || null,
    told: q.story === '1',
    text: Number(q.text) || 0,
    contrast: q.contrast === '1',
    apple: q.apple,
    summary: q.summary || null,
    choices: { writer: q.by, colour: q.colour, style: q.style, music: q.music, photo: q.photo, initials: !!q.initials, names: q.names, shape: q.shape, bagAs: q.as, bagMusic: q.track === '1', kind: q.kind, cover: q.cover, code: q.code !== '0' },
    menu: q.menu || null,
    // who wins a toss that is shown, 0 or 1, for a picture or a film of it that can be made again
    won: q.won === '0' || q.won === '1' ? Number(q.won) : null,
    keys: q.keys === '1',
    update: q.update || null,
    hearing: q.hearing || null,
    // where it was played and in what: place=in, or a kind of weather with its degrees (rain,9,14 and wind; ,dark after it)
    place: q.place || null,
    named: q.named ? q.named.split(',') : [],
    speaker: q.speaker || null,
    inset: q.inset,
    // a page opened from the one shown, as the app itself opens it (then=new, then=insight@firstIn:all:trends); fade: how it comes in, where that is asked for (App.js)
    then: q.then || null,
    fade: q.fade || null,
    // the light on the ground moving as it does in use (ground=calm or lively): a photograph is of it at rest (ui/ground.js)
    ground: q.ground || null,
    // a chart as it draws itself in, so many hundredths of the way (draw=40): a photograph is of it done (ui/drawn.js)
    draw: q.draw ? Math.max(0, Math.min(100, Number(q.draw) || 0)) / 100 : null,
    // a page's top edge as it is once the page has been scrolled, where no finger can scroll it (edge=1; ui/page.js)
    edge: !!q.edge,
    insight: q.insight || null, // apple: what a figure in Trends means as Apple's model wrote it; writing: while it does
    notes: q.notes || null, // apple: Coach's Notes marked as Apple's model's; writing: while it writes them
    end: Number(q.end) || 0, // a page scrolled to its foot (end=1), or so many points down it (end=400; ui/page.js)
    state: {
      // patches seen already (seen=1), and the bag's colour (bag=rose)
      seen: q.seen ? freshIn(achievementsOf(past), new Set()) : [],
      bag: q.bag || null,
      given: q.given ? { pride: past.length ? past[0].id : '2026-12-01T10:00:00.000Z' } : {}, // the patch that is given, sewn on (screens/Gift.js)
      sew: q.sew === '1', // a new one sewn on as it is in use: a photograph is of it done (ui/newpatch.js)
      match: now,
      matches: past,
      setup: { ...setupOf({ kind: q.kind || (q.names === 'again' ? 'singles' : 'doubles'), players: q.names === '0' ? [] : q.names === 'again' ? [['Morag', ''], ['Sam', '']] : q.names === 'long' ? [['Alexandrina', 'Bartholomew'], ['Maximiliana', 'Christopher']] : [['Priya', 'Lewis'], ['Callum', 'Rhona']], server: 0, format: { sets: 3, final: 'tiebreak' } }), step: Number(q.step) || 0, until: q.until ? courtTimes()[Number(q.until)] : null, ...(q.length || long ? { format: formatOf({ ...(q.length ? ruled({ format: { sets: 3 } }, q.length).format : { sets: 3, final: 'tiebreak' }), ...long }) } : null) },
      // seasons=1: one begun with the third latest match; fresh: one with nothing in it yet; 3: three of them
      ...seasonsFor(q.seasons, past),
      // archived=2: the second and third latest put away; all: every one
      archived: Object.fromEntries((q.archived === 'all' ? past : past.slice(1, 1 + (Number(q.archived) || 0))).map((m) => [m.id, AT])),
      // on: one that is over, to be played on
      start: q.start === 'on' ? { ...playOnOf(past[0], longer(past[0]) || past[0].setup.format, AT), open: true } : q.start ? { id: new Date(AT).toISOString(), at: AT, setup: setupOf({ kind: 'doubles', players: [['Priya', 'Lewis'], ['Callum', 'Rhona']], server: 0 }), open: q.start !== 'away' } : null,
      about: ['patch', 'sharepatch'].includes(q.screen) ? q.about || 'love' : q.about === 'archived' ? past[1].id : q.about === 'live' && now ? now.id : q.screen === 'connect' ? q.about : q.screen === 'new' ? q.about || null : q.screen === 'year' ? q.about || '2026' : q.screen === 'season' ? q.about || 's1' : q.screen === 'trends' ? q.about || 'all' : q.screen === 'trend' ? q.about || 'serve:all' : q.screen === 'insight' ? q.about || 'firstIn:all' : ['player', 'records'].includes(q.screen) ? q.about || 'Morag' : ['choose', 'overall'].includes(q.screen) ? q.about || null : past.length ? past[Number(q.about) || 0].id : null,
      broker: brokerFor(q.broker),
      account: accountFor(q.account, past),
      backup: q.cloud ? { at: q.cloud === 'kept' ? AT : 0, waiting: Number(q.cloud) || 0 } : null,
      // added=2: made two minutes longer since it began
      warm: q.match === 'warm' ? { until: Date.now() + (long ? long.warmFor * 60000 - 7000 : 272000) + (Number(q.added) || 0) * 60000, ...(Number(q.added) ? { added: Number(q.added) } : null) } : q.match === 'warmed' ? { until: Date.now() - 4000 } : null,
      rest: q.match === 'rest' ? { until: Date.now() + REST.ends * 1000 - 6000, set: false } : null,
      people: q.past === '0' ? [] : ['Morag', 'Sam', 'Ewan', 'Priya', 'Fiona', 'Callum', 'Lewis', 'Rhona'],
      // said=Priya:Pree-ya: a name typed the way it sounds (Say It As)
      sayings: q.said ? Object.fromEntries(q.said.split(',').map((p) => p.split(':')).filter((p) => p.length === 2).map(([k, v]) => [k.toLowerCase(), v])) : {},
      caption: q.match === 'called' ? 'Thirty–all' : q.match === 'deuce' ? 'Advantage Morag' : '',
      // Raised Arm as the Watch has it: arm=1 on, arm=cant where its match is no workout, arm=none a Watch from before it
      arm: { on: q.arm === '1', at: 0, known: q.arm !== 'none', can: q.arm !== 'cant' },
      // and Double Twist, which a Watch from before it (twist=none) hasn't
      twist: { on: q.twist === '1', at: 0, known: q.arm !== 'none' && q.twist !== 'none', can: q.arm !== 'cant' },
      // and a warm-up of any length
      minutes: q.arm !== 'none',
    },
  };
}
