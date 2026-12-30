/* What is kept of a match. It is read as the app reads one (src/core/match.js), so nothing it doesn't know gets in, and what
   Apple Watch measured of its wearer is left out whoever sends it: heart rate (at each point, and all through), calories and distance are
   never kept here. The app takes them out before it sends anything (src/core/sync.js bare); this is the second lock on the same door. */
import { isOver, readMatch } from '../../src/core/match.js';

export const MOST = 5000; // matches to an account
export const AT_ONCE = 100; // to a request
const POINTS = 1500; // the longest match ever played had 980
const BEGAN = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;

/* What Apple's model on the iPhone wrote of a match as it is played (src/core/livewords.js): three sentences, or null for one it has none
   for, each with {0} and {1} where the two are named; game, how many points had been played as they were written of. writing: it is at it
   now. The words are the app's own to check against the match. Here they are only held to be what they should be: short, and plain text. */
const LINE = 240;
export function wordsWith(sent, match) {
  const { game, lines, writing } = sent && typeof sent === 'object' ? sent : {};
  if (!Number.isInteger(game) || game < 1 || game > match.won.length) return null;
  if (writing === true) return { game, writing: true };
  if (!Array.isArray(lines) || lines.length !== 3) return null;
  const good = lines.map((x) => (typeof x === 'string' && x.trim() && x.length <= LINE && !/[<>\p{Cc}]/u.test(x) ? x.trim() : null));
  return good.some(Boolean) ? { game, lines: good } : null;
}

// The match to keep, or null where it isn't one that is over; or, live, one still being played.
export function kept(sent, { live = false } = {}) {
  if (!sent || typeof sent !== 'object' || typeof sent.id !== 'string' || !BEGAN.test(sent.id) || Number.isNaN(Date.parse(sent.id))) return null;
  if (typeof sent.won !== 'string' || (!live && !sent.won) || sent.won.length > POINTS) return null;
  const match = readMatch(sent);
  if (!match || !(live || isOver(match))) return null;
  const { beats, ...rest } = match;
  return { ...rest, body: null, pulse: [] };
}
