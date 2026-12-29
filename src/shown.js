/* What the pages of one's matches show and change: one's own (umpire.js), or the sample's while it is open (sample.js). What starts, calls,
   keeps or sends a match has nothing to do with this: it is umpire.js's, and always one's own.

     useShown()     what useUmpire answers, with the sample's matches and people in place of one's own while it is open; sample: whether it is
     useMatch(id)   the match a page is for: { match, matches, sample }
     addPlayer, removePlayer, wouldRename, renamePlayer, correct, forget: umpire.js's, made among whichever are shown */
import { useMemo } from 'react';
import { changeSample, sampleNow, useSample } from './sample';
import * as own from './umpire';

export function useShown() {
  const mine = own.useUmpire();
  const sample = useSample();
  return useMemo(() => (sample ? { ...mine, matches: sample.matches, people: sample.people, sample: true } : { ...mine, sample: false }), [mine, sample]);
}
export function useMatch(id) {
  const { matches, sample } = useShown();
  return { match: matches.find((m) => m.id === id), matches, sample };
}

const either = (what) => (...of) => (sampleNow() ? changeSample(what, ...of) : own[what](...of));
export const addPlayer = either('addPlayer');
export const removePlayer = either('removePlayer');
export const wouldRename = either('wouldRename');
export const renamePlayer = either('renamePlayer');
export const correct = either('correct');
export const forget = either('forget');
