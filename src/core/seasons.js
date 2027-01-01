/* Seasons (Francisco, 1 January 2027: "Allow the user to "archive" matches or close/start a season so previous figures don't impact current
   statistics"), as The Tennis Broker has them: a season is a name and the moment it begins, a match is of the season it was played in, and every figure
   is of one season. Starting one closes the one before it. Nothing is deleted or moved: the matches stay in History, an earlier season can be looked
   at whenever one likes, and deleting a season gives its matches to the one before it, or the first one's to the next.

     readSeasons(v)                     what was kept of them: [{ id, from (ms, 0 for the first, which has everything before the second), name }], by when they begin
     seasonsIn(starts, matches)         the seasons, the latest first: [{ ...start, to (ms or null), matches, played, won, now: whether it is this one }]; [] with none
     started(starts, matches, { from, name })   starts with another begun then, the first season of all named too where there was none
     renamedIn(starts, id, name), deleted(starts, id)   a season named otherwise, or none any more, with none of its matches lost
     takesOver(seasons, id)             the season that has them then, of seasonsIn's; null with two, as there are no seasons after
     daysToStart(matches, starts)       the days one could begin with, the latest first: [{ from, id: its latest match, n }]
     nameFor(ms, { taken, to, south })  what one is called until it is called something else
   matches: the latest first, as they are kept; a match's id is when it began. */
import { tallyOf } from './players.js';
import { daysIn } from './history.js';

export const ALL = 'all'; // every match, whatever its season
const LONG = 40; // letters of a name
const began = (m) => new Date(m.id).getTime();
const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, LONG);

export function readSeasons(v) {
  const seen = new Set();
  const list = (Array.isArray(v) ? v : []).map((s) => ({ id: String((s && s.id) || ''), from: Number(s && s.from), name: clean(s && s.name) })).filter((s) => s.id && s.name && Number.isFinite(s.from) && s.from >= 0 && !seen.has(s.id) && seen.add(s.id)).sort((a, b) => a.from - b.from);
  // one alone is no season: it has every match there is
  return list.length > 1 ? list.map((s, i) => (i ? s : { ...s, from: 0 })) : [];
}

export function seasonsIn(starts, matches) {
  return starts.map((s, i) => {
    const to = i + 1 < starts.length ? starts[i + 1].from : null;
    const its = matches.filter((m) => { const at = began(m); return at >= s.from && (to == null || at < to); });
    const { played, won } = tallyOf(its);
    return { ...s, to, matches: its, played, won, now: to == null };
  }).reverse();
}

/* The time of year, as The Tennis Broker names them: December's winter runs into the next year, and south of the equator they are the other way
   round. */
const TIMES = { north: ['Winter', 'Spring', 'Summer', 'Autumn'], south: ['Summer', 'Autumn', 'Winter', 'Spring'] };
const SOUTH = /^(Australia|Antarctica)\/|^Pacific\/(Auckland|Fiji|Tongatapu|Apia|Noumea|Port_Moresby)|^America\/(Sao_Paulo|Bahia|Recife|Fortaleza|Campo_Grande|Cuiaba|Porto_Velho|Argentina|Buenos_Aires|Santiago|Montevideo|Asuncion|La_Paz|Lima)|^Africa\/(Johannesburg|Harare|Maputo|Lusaka|Windhoek|Gaborone|Luanda)|^Indian\/(Mauritius|Reunion|Antananarivo)/;
export const inSouth = (zone) => SOUTH.test(String(zone || ''));
function timeOf(ms, south) {
  const d = new Date(ms);
  const m = (d.getMonth() + 1) % 12; // December first
  const year = d.getMonth() === 11 || m >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return { k: Math.floor(m / 3), year, south };
}
const called = ({ k, year, south }) => `${TIMES[south ? 'south' : 'north'][k]} ${k ? year : `${year}–${String((year + 1) % 100).padStart(2, '0')}`}`;
const DAY = 86400000;
export function nameFor(from, { taken = [], to = null, south = false } = {}) {
  const used = new Set(taken.map((n) => n.toLowerCase()));
  const free = (n) => !used.has(n.toLowerCase());
  // one that is over is called by the time of year most of it was in; one of most of a year or more, by its years
  if (to != null && to - from > 200 * DAY) {
    const [a, b] = [new Date(from).getFullYear(), new Date(to - 1).getFullYear()];
    const years = a === b ? String(a) : `${a}–${String(b % 100).padStart(2, '0')}`;
    if (free(years)) return years;
  }
  let t = timeOf(to == null ? from : (from + to) / 2, south);
  if (free(called(t))) return called(t);
  // begun in the same time of year as the one before it: by the year, where it is another, as one begun in January after one in December is
  const year = String(new Date(from).getFullYear());
  if (free(year) && !taken.some((n) => n.includes(year))) return year;
  for (let i = 0; i < 40 && !free(called(t)); i++) t = { ...t, k: (t.k + 1) % 4, year: t.k === 0 ? t.year + 1 : t.year };
  return called(t);
}

export function started(starts, matches, { from, name, south = false }) {
  const first = matches.length ? began(matches[matches.length - 1]) : from;
  const before = starts.length ? starts : [{ id: 's0', from: 0, name: nameFor(Math.min(first, from), { to: from, south }) }];
  if (!(from > before[before.length - 1].from)) return starts; // never before the one being played began
  const n = 1 + Math.max(...before.map((s) => Number(s.id.slice(1)) || 0));
  return [...before, { id: `s${n}`, from, name: clean(name) || nameFor(from, { taken: before.map((s) => s.name), south }) }];
}
export const renamedIn = (starts, id, name) => (clean(name) ? starts.map((s) => (s.id === id ? { ...s, name: clean(name) } : s)) : starts);
// its matches are the one before's, and the first one's the next's, which then has everything from the start; with one left there are no seasons
export const deleted = (starts, id) => (starts.some((s) => s.id === id) ? readSeasons(starts.filter((s) => s.id !== id)) : starts);
export const takesOver = (seasons, id) => { const i = seasons.findIndex((s) => s.id === id); return seasons.length > 2 && i >= 0 ? seasons[i + 1] || seasons[i - 1] : null; };

const MOST = 5;
export function daysToStart(matches, starts) {
  const last = starts.length ? starts[starts.length - 1].from : 0;
  return daysIn(matches).map(({ matches: of }) => { const d = new Date(of[0].id); return { from: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), id: of[0].id, n: of.length }; })
    // the day the season being played began with has begun it already, and with the first of all there would be nothing before it
    .filter((d) => d.from > last).filter((d, i, all) => starts.length || i < all.length - 1).slice(0, MOST);
}
