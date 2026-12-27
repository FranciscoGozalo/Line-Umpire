/* Whether now is a good moment for Apple's rating prompt (src/review.js): the match opened is the last one kept, it was finished in the
   last half hour, there have been three, and this version hasn't asked. */
import { isOver } from './match.js';

const LATELY = 30 * 60 * 1000;
export const LEAST = 3;
export function timely({ match, matches, asked, version, now }) {
  if (!match || !isOver(match) || match !== matches[0] || matches.length < LEAST || asked === version) return false;
  const ended = match.ended || match.at;
  return ended <= now && now - ended < LATELY;
}
