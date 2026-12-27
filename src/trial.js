/* A match to look at before one has been played (Francisco, 27 December 2026, a sample match among what was missing): Morag and Sam's, from
   core/sample.js. It is never among one's own matches: its pages are opened with its id, and only they know of it. */
import { trialMatch } from './core/sample';
import { useUmpire } from './umpire';

let made = null;
const trial = () => { if (!made) made = trialMatch(); return made; };
export const TRIAL = '2026-01-01T10:32:00.007Z';
// The match a page is for: { match, matches (one's own), trial: whether it is the sample }.
export function useMatch(id) {
  const { matches } = useUmpire();
  const mine = matches.find((m) => m.id === id);
  return mine || id !== TRIAL ? { match: mine, matches, trial: false } : { match: trial(), matches, trial: true };
}
