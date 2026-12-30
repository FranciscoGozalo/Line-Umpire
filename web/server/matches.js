/* What is kept of a match. It is read as the app reads one (src/core/match.js), so nothing it doesn't know gets in, and what
   Apple Watch measured of its wearer is left out whoever sends it: heart rate (at each point, and all through), calories and distance are
   never kept here. The app takes them out before it sends anything (src/core/sync.js bare); this is the second lock on the same door. */
import { isOver, readMatch } from '../../src/core/match.js';

export const MOST = 5000; // matches to an account
export const AT_ONCE = 100; // to a request
const POINTS = 1500; // the longest match ever played had 980
const BEGAN = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;

// The match to keep, or null where it isn't one that is over; or, live, one still being played.
export function kept(sent, { live = false } = {}) {
  if (!sent || typeof sent !== 'object' || typeof sent.id !== 'string' || !BEGAN.test(sent.id) || Number.isNaN(Date.parse(sent.id))) return null;
  if (typeof sent.won !== 'string' || (!live && !sent.won) || sent.won.length > POINTS) return null;
  const match = readMatch(sent);
  if (!match || !(live || isOver(match))) return null;
  const { beats, ...rest } = match;
  return { ...rest, body: null, pulse: [] };
}
