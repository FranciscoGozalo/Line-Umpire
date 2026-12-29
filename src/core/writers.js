/* Who can write a reel's story here, and who does: Apple's model on its servers, where iPhone has it (free, with no key), or the app
   itself (telling.js). Apple's comes first until somebody chooses (Francisco, 27 December 2026: "instead of… having to copy the prompt,
   paste into their own AI… or using Claude API, which seems to be quite expensive"; and on the 29th, of a key of one's own for Claude: "no
   one would pay extra for the claude api. They will either use the copy/paste or the apps own AI"). What any other AI writes is pasted
   (brief.js readPasted). */
import { NAMES } from './stream.js';

const LIMIT = 'Daily limit reached';
/* apple: { state: 'ready' | 'limit' | 'wait' | 'none' } (modules/umpire/ios/Teller.swift). asked: the one last chosen, or null.
   → { writer: 'apple' | 'own', writers: [{ id, title, detail, set (whether it can be chosen as it stands) }] } */
export function writersOf({ apple = {}, asked }) {
  const writers = [
    ...(['ready', 'limit', 'wait'].includes(apple.state) ? [{ id: 'apple', title: NAMES.apple, detail: apple.state === 'limit' ? LIMIT : apple.state === 'wait' ? 'Getting ready on this iPhone' : 'Written for this match', set: apple.state === 'ready' }] : []),
    { id: 'own', title: 'Umpire’s Own', detail: 'Written on this iPhone', set: true },
  ];
  const can = (id) => writers.some((w) => w.id === id && w.set);
  return { writers, writer: can(asked) ? asked : ['apple', 'own'].find(can) };
}
// The one last chosen, from what is kept: until 1.4.0 it was only whether Claude wrote (claude: false for the app's own), and until its key went it could be Claude, which is nobody's choice now.
export const askedOf = ({ writer, claude } = {}) => (writer === 'claude' ? null : writer) || (claude === false ? 'own' : null);
