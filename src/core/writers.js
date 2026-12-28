/* Who can write a reel's story here, and who does: Apple's model on its servers, where iPhone has it (free, with no key), Claude with
   one's own key, or the app itself (telling.js). Apple's comes first until somebody chooses (Francisco, 27 December 2026: "instead of…
   having to copy the prompt, paste into their own AI… or using Claude API, which seems to be quite expensive"). */
import { NAMES } from './stream.js';

const LIMIT = 'Daily limit reached';
/* apple: { state: 'ready' | 'limit' | 'wait' | 'none' } (modules/umpire/ios/Teller.swift). key: Claude's, or null. asked: the one last chosen, or
   null. → { writer: 'apple' | 'claude' | 'own', writers: [{ id, title, detail, set (whether it can be chosen as it stands) }] } */
export function writersOf({ apple = {}, key, asked }) {
  const writers = [
    ...(['ready', 'limit', 'wait'].includes(apple.state) ? [{ id: 'apple', title: NAMES.apple, detail: apple.state === 'limit' ? LIMIT : apple.state === 'wait' ? 'Getting ready on this iPhone' : 'Free, and needs no key', set: apple.state === 'ready' }] : []),
    { id: 'claude', title: NAMES.claude, detail: key ? 'With your own key' : 'Set Up in Settings', set: !!key },
    { id: 'own', title: 'Umpire’s Own', detail: 'Written on this iPhone', set: true },
  ];
  const can = (id) => writers.some((w) => w.id === id && w.set);
  return { writers, writer: can(asked) ? asked : ['apple', 'claude', 'own'].find(can) };
}
// The one last chosen, from what is kept: until 1.4.0 it was only whether Claude wrote (claude: false for the app's own).
export const askedOf = ({ writer, claude } = {}) => writer || (claude === false ? 'own' : null);
