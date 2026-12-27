/* Your Year: a year of matches as a picture and as a reel to share (Francisco, 27 December 2026: "Build everything except 15"), the way
   The Tennis Broker shares a season. What is on each is said here, out of core/history.js's yearOf; studio/year.js draws both. Never
   what Apple Watch measured.

     yearPicture(year, { look })               { picture: true, of: 'year', who, year, tops, months, figures, look }
     yearReel(year, { look, photo })           { of: 'year', who, day, ms, music, end, scenes: [{ id, title, say, at, ms, data }], … }
     whoseYear(year)                           "Morag’s Year", or "My Year" where nobody was named
     yearInWords(picture)                      the picture for VoiceOver

     yearNamed(matches, year, initials)        what yearOf makes of it, its names as they are to be shown */
import { yearOf } from './history.js';
import { initialsOf } from './initials.js';
import { MUSIC } from './reel.js';
import { inWords } from './saying.js';
import { hours } from './stats.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const small = (n) => (n < 11 ? inWords(n) : count(n));
export const count = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
const several = (n, word, many = `${word}s`) => `${small(n)} ${n === 1 ? word : many}`;
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/* The year with everyone by their initials, where that is asked for: one name one set of initials, whichever match it is in. */
export function yearNamed(matches, year, initials) {
  if (!initials) return yearOf(matches, year);
  const its = matches.filter((m) => new Date(m.id).getFullYear() === year);
  const to = initialsOf(its.flatMap((m) => m.setup.players.flat()));
  return yearOf(its.map((m) => ({ ...m, setup: { ...m.setup, players: m.setup.players.map((pair) => pair.map((n) => (n ? to.get(n.toLowerCase()) : n))) } })), year);
}
export const whoseYear = ({ latest }) => (latest[0] ? `${latest[0]}’s Year` : 'My Year');

const tops = (y) => [{ value: count(y.matches), line: y.matches === 1 ? 'Match' : 'Matches' }, { value: count(y.won), line: 'Won' }, { value: hours(y.minutes), line: 'On court' }];
// the figures there are, in the order they matter
const figuresOf = (y) => [
  y.serve != null ? { value: `${y.serve}%`, line: 'Won on serve' } : null,
  y.sets[1] ? { value: `${y.sets[0]} of ${y.sets[1]}`, line: 'Sets won' } : null,
  y.aces ? { value: count(y.aces), line: y.aces === 1 ? 'Ace' : 'Aces' } : null,
  y.winners ? { value: count(y.winners), line: y.winners === 1 ? 'Winner' : 'Winners' } : null,
  y.breaks ? { value: count(y.breaks), line: y.breaks === 1 ? 'Break of serve' : 'Breaks of serve' } : null,
  y.run > 1 ? { value: count(y.run), line: 'Wins in a row' } : null,
].filter(Boolean);

export function yearPicture(year, { look } = {}) {
  const all = figuresOf(year);
  const best = ['Wins in a row', 'Aces', 'Ace', 'Breaks of serve', 'Break of serve'].map((line) => all.find((f) => f.line === line)).filter(Boolean)[0];
  return { picture: true, of: 'year', who: whoseYear(year), year: String(year.year), tops: tops(year), months: year.months, figures: [...all.slice(0, 2), ...(best ? [best] : [])], ...(look ? { look } : null) };
}
export const yearInWords = (p) => `${p.who}, ${p.year}. ${[...p.tops, ...p.figures].map((f) => `${f.line} ${f.value}`).join(', ')}.`;

/* ---------- its reel ---------- */

const START = 400;
const END = 3600; // the last page, as a match's reel has it
// the records there is room for, the ones most worth telling first
const TELL = ['aces', 'comeback', 'run', 'match', 'serve', 'winners', 'games', 'saved', 'first', 'game', 'points'];

function pagesOf(y) {
  const top = Math.max(...y.months);
  const busiest = y.months.filter((n) => n === top).length === 1 && y.months.filter(Boolean).length > 1 ? y.months.indexOf(top) : -1;
  const longest = y.records.find((r) => r.id === 'longest');
  const best = TELL.map((id) => y.records.find((r) => r.id === id)).filter(Boolean).slice(0, 4);
  const figures = figuresOf(y);
  const r = y.rival;
  return [
    { id: 'open', title: '', ms: 3400, data: { year: String(y.year), tops: tops(y) } },
    { id: 'months', title: 'Month by Month', ms: 4000, say: busiest >= 0 ? `${MONTHS[busiest]} was the busiest, with ${several(top, 'match', 'matches')}.` : `${cap(several(y.matches, 'match', 'matches'))} in ${several(y.months.filter(Boolean).length, 'month')}.`, data: { months: y.months } },
    figures.length > 1 ? { id: 'numbers', title: 'The Numbers', ms: 4200, say: `${count(y.points)} points played.`, data: { figures } } : null,
    best.length > 1 ? { id: 'records', title: 'Records', ms: 4400, say: longest ? `The longest match took ${longest.value}.` : null, data: { rows: best.map(({ title, value, by }) => ({ title, value, by })) } } : null,
    r && r.met > 1 && r.played ? { id: 'rival', title: 'Most Played', ms: 3800, say: `${r.name}, ${r.met === 2 ? 'twice' : `${small(r.met)} times`}.`, data: { pair: [r.won, r.played - r.won], names: [y.latest[0] || 'Me', r.name] } } : null,
  ].filter(Boolean);
}

export function yearReel(year, { look, photo, tracks = MUSIC } = {}) {
  const pages = pagesOf(year);
  const total = START + pages.reduce((n, p) => n + p.ms, 0) + END;
  const music = tracks.find((n) => n * 1000 >= total - 150 * pages.length) || Math.max(...tracks);
  const spare = (music * 1000 - total) / pages.length;
  let at = START;
  const scenes = pages.map((p) => { const ms = Math.round(p.ms + spare); const scene = { ...p, at: Math.round(at), ms }; at += p.ms + spare; return scene; });
  return { of: 'year', who: whoseYear(year), day: String(year.year), ms: music * 1000, music, end: music * 1000 - END, scenes, ...(look ? { look } : null), ...(photo && photo !== 'plain' ? { photo } : null) };
}
