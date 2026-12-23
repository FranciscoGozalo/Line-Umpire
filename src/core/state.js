/* What iPhone and Apple Watch both hold, and how two copies become one: the match being played, how the next is set up,
   the settings of the calls, and the names used lately. Each tells the other all of it whenever it changes
   (modules/umpire, targets/watch/Umpire.swift); nothing has to arrive in order, or at all.

     { match, setup, settings, people, cleared }

   cleared is the id of the match last put away, so that the other's copy of it doesn't bring it back. */
import { newer, readMatch, resultOf, setupOf } from './match.js';

export const RESULTS_KEPT = 60;
export const PEOPLE_KEPT = 12;

/* calls: the score is called out loud. from: for a point given on Apple Watch, who calls it, iPhone when it is near
   ('iphone') or always the Watch ('watch'). ends: "Change ends." is said. workout: a match on Apple Watch is a tennis
   workout. at: when they were last changed; of two copies the later is kept. */
export function settingsOf(s) {
  const o = s && typeof s === 'object' ? s : {};
  return {
    calls: o.calls !== false, from: o.from === 'watch' ? 'watch' : 'iphone', ends: o.ends !== false, workout: o.workout !== false,
    at: Number.isFinite(Number(o.at)) ? Number(o.at) : 0,
  };
}

const names = (list) => (Array.isArray(list) ? list.filter((n) => typeof n === 'string' && n) : []);

// The names just used go first.
export function remember(people, used) {
  const now = [...new Set(names(used))];
  return [...now, ...names(people).filter((n) => !now.includes(n))].slice(0, PEOPLE_KEPT);
}

// Past matches, the latest first, one for each.
export function withResult(results, result) {
  const list = Array.isArray(results) ? results : [];
  if (!result) return list;
  return [result, ...list.filter((r) => r.id !== result.id)].sort((a, b) => (a.id < b.id ? 1 : -1)).slice(0, RESULTS_KEPT);
}

/* mine with what the other says taken in. A match put away on either stays away; a match of the other's that replaces
   mine, or is put away, has its result kept (results is this side's own list). */
export function takeIn(mine, theirs) {
  if (!theirs || typeof theirs !== 'object') return mine;
  const out = { ...mine };
  const other = readMatch(theirs.match);
  const keep = (m) => { out.results = withResult(out.results, resultOf(m)); };
  if (out.match && typeof theirs.cleared === 'string' && out.match.id === theirs.cleared) {
    keep(out.match);
    out.match = null;
  }
  if (other && other.id !== out.cleared) {
    const kept = newer(out.match, other);
    if (kept !== out.match) {
      if (out.match && out.match.id !== other.id) keep(out.match);
      out.match = other;
    }
  }
  if (theirs.settings && settingsOf(theirs.settings).at > settingsOf(out.settings).at) out.settings = settingsOf(theirs.settings);
  if (!out.match && theirs.setup) out.setup = setupOf(theirs.setup);
  out.people = remember(remember([], theirs.people), out.people).slice(0, PEOPLE_KEPT);
  return out;
}
