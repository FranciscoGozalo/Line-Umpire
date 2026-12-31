/* What goes with something as it is sent, so that whoever gets it knows what it is before opening it (Francisco, 31 December 2026, of a link
   in WhatsApp: "the mini image is the logo, of the app, and then the text is relatable to whatever is being shared").

     sentWith(match, live, address)   a match's link with its sentence, as one message
     matchFile(match, day)            a match's report's name: "Morag v Sam, 20 Dec 2026"
     overallFile(o, day)              a report of several's: "Morag & Ewan, 4 Matches, 22 Dec 2026" (o: overall.js)

   match, o: with their names as they are to be shared (naming.js). A link to a match being played never gives its score: a chat keeps what it
   was sent, and the score would be wrong by the next game. */
import { resultOf, sideNames } from './match.js';

export function sentWith(match, live, address) {
  const [us, them] = sideNames(match.setup);
  if (live) return `Follow ${us && them ? `${us} v ${them}` : 'our match'} live, point by point: ${address}`;
  const { winner: w, sets, retired, words } = resultOf(match);
  if (w == null) return `${words}. Here’s the match: ${address}`;
  const how = us && them ? `${[us, them][w]} won ${sets.map((g) => `${g[w]}–${g[1 - w]}`).join(' ')} against ${[us, them][1 - w]}${retired ? ', who retired' : ''}` : words;
  return `${how}. Here’s the whole match: ${address}`;
}

// what no file's name may have in it, and what it is as well without at its end
const named = (words) => words.replace(/[/:\\]/g, '-').replace(/\s+/g, ' ').replace(/[. ]+$/, '');
export function matchFile(match, day) {
  const [us, them] = sideNames(match.setup);
  return named(`${us && them ? `${us} v ${them}` : us || them ? `Match with ${us || them}` : 'Match'}, ${day}`);
}
export const overallFile = (o, day) => named(`${o.name ? `${o.who}, ` : ''}${o.each.length} ${o.each.length === 1 ? 'Match' : 'Matches'}, ${day}`);
