/* What the pages of one's matches show and change: one's own (umpire.js), or the sample's while it is open (sample.js). What starts, calls,
   keeps or sends a match has nothing to do with this: it is umpire.js's, and always one's own.

     useShown()     what useUmpire answers, with the sample's matches and people in place of one's own while it is open; sample: whether it is
                    matches: those that count; away: those archived, which are in no figure (core/archive.js); all: both, for whoever looks one up
     useMatch(id)   the match a page is for, archived or not: { match, matches, archived, sample }
     addPlayer, removePlayer, wouldRename, renamePlayer, correct, archiveMatch, forget: umpire.js's, made among whichever are shown */
import { useMemo } from 'react';
import { isArchived, parted } from './core/archive';
import { changeSample, sampleNow, useSample } from './sample';
import * as own from './umpire';

export function useShown() {
  const mine = own.useUmpire();
  const sample = useSample();
  return useMemo(() => {
    const { matches: all, people, archived } = sample || mine;
    const { counted, away } = parted(all, archived);
    return { ...mine, all, matches: counted, away, archived, people, sample: !!sample };
  }, [mine, sample]);
}
export function useMatch(id) {
  const { all, matches, archived, sample } = useShown();
  return { match: all.find((m) => m.id === id), matches, archived: isArchived(archived, id), sample };
}

const either = (what) => (...of) => (sampleNow() ? changeSample(what, ...of) : own[what](...of));
export const addPlayer = either('addPlayer');
export const removePlayer = either('removePlayer');
export const wouldRename = either('wouldRename');
export const renamePlayer = either('renamePlayer');
export const correct = either('correct');
export const archiveMatch = either('archiveMatch');
export const forget = either('forget');
