/* Which matches the app's pages count (core/seasons.js): those of the season being played, until another is chosen at the top of Trends, Players or
   History, for all three at once. Home is always of the one being played, and coming back to it puts the others back to it.

     useSeason()       { matches: those counted, every: all there are, seasons: the latest first ([] with none), at: the one they are of, or null for every match }
     lookAt(id)        another, ALL for every match, null for the one being played
   The sample matches (sample.js) have no seasons. */
import { useMemo, useSyncExternalStore } from 'react';
import { ALL, seasonsIn } from './core/seasons';
import { useShown } from './shown';

let view = null;
const listeners = new Set();
const listen = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export function lookAt(id) {
  if (id === view) return;
  view = id;
  for (const fn of listeners) fn();
}

const NONE = [];
export function useSeasons() {
  const { matches, seasons, sample } = useShown();
  return useMemo(() => (sample || !seasons.length ? NONE : seasonsIn(seasons, matches)), [matches, seasons, sample]);
}
export function useSeason() {
  const { matches: every } = useShown();
  const seasons = useSeasons();
  const looked = useSyncExternalStore(listen, () => view, () => view);
  const at = !seasons.length || looked === ALL ? null : seasons.find((s) => s.id === looked) || seasons[0];
  return { matches: at ? at.matches : every, every, seasons, at };
}
