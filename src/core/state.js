/* What iPhone holds, and how it takes in what the Watch tells it. The Watch alone keeps the score (Francisco, 24
   December 2026: "The score tracking during the match needs to exist only on the watch, not the phone"): iPhone shows
   the match as a scoreboard, keeps the finished ones and makes their reels. So a match goes one way, from the Watch:

     { match, cleared, people, finished, rest }

   match is the one being played or just won, cleared the id of the one last put away, finished a match over, sent by
   itself so that it arrives even if iPhone was at home, and rest a change of ends being timed. iPhone tells the Watch the names it knows and whether its
   scoreboard is on, which is when the calls come from it (modules/umpire). */
import { isOver, newer, readMatch } from './match.js';

export const MATCHES_KEPT = 300; // a player's page goes back over them (players.js)
export const PEOPLE_KEPT = 24;

const names = (list) => (Array.isArray(list) ? list.filter((n) => typeof n === 'string' && n) : []);

// The names just used go first.
export function remember(people, used) {
  const now = [...new Set(names(used))];
  return [...now, ...names(people).filter((n) => !now.includes(n))].slice(0, PEOPLE_KEPT);
}

// Finished matches, the latest first, one copy of each; a match without a point isn't kept.
export function withMatch(matches, match) {
  const list = Array.isArray(matches) ? matches : [];
  if (!match || !match.won || !isOver(match)) return list;
  const before = list.find((m) => m.id === match.id);
  if (before && newer(before, match) === before) return list;
  return [match, ...list.filter((m) => m.id !== match.id)].sort((a, b) => (a.id < b.id ? 1 : -1)).slice(0, MATCHES_KEPT);
}

// A change of ends being timed, or the longer rest between sets: { until (ms), set }; null for none.
export const restOf = (r) => (r && typeof r === 'object' && Number(r.until) > 0 ? { until: Number(r.until), set: r.set === true } : null);

export const readMatches = (list) => (Array.isArray(list) ? list.map(readMatch).filter(Boolean) : []);

/* mine with what the Watch says taken in. An older copy of the match changes nothing; one no longer over, its last point
   taken back, leaves the finished ones until it is over again. gone: the ids of those deleted here, and
   dropped the names taken off here, which don't return. */
export function takeIn(mine, theirs) {
  if (!theirs || typeof theirs !== 'object') return mine;
  const out = { ...mine };
  const gone = names(out.gone);
  const keep = (m) => { if (m && !gone.includes(m.id)) out.matches = withMatch(out.matches, m); };
  const told = readMatch(theirs.match);
  if (typeof theirs.cleared === 'string' && theirs.cleared) out.cleared = theirs.cleared;
  if (told && told.id !== out.cleared) out.match = newer(out.match, told);
  if (out.match && out.match.id === out.cleared) out.match = null;
  // the Watch says so for as long as it lasts, and no longer
  if (told) out.rest = out.match && out.match.id === told.id && !isOver(told) ? restOf(theirs.rest) : null;
  if (!out.match) out.rest = null;
  if (told) {
    if (isOver(told)) keep(told);
    else out.matches = (out.matches || []).filter((m) => m.id !== told.id || newer(m, told) === m);
  }
  // sent as it was won, and perhaps passed on the way by news that its last point was taken back
  const over = readMatch(theirs.finished);
  if (over && !(out.match && out.match.id === over.id && !isOver(out.match) && newer(out.match, over) === out.match)) keep(over);
  if (theirs.people) out.people = remember(out.people, names(theirs.people).filter((n) => !names(out.dropped).includes(n)));
  return out;
}
