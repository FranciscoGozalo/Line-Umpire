/* Which matches a report of several is made of, and for whom (screens/Choose.js, screens/Overall.js): kept while the app is open, so that going
   back from the report to its matches finds them as they were. It says nothing of the matches themselves, which are looked up as they are
   (shown.js): one deleted since is in it no more.

     chooseFrom(go, matches, about, match)   choosing starts, from History, from a player's page (about: their whole name) or from a match:
                         the latest day's matches ticked already, or the match's own day's
     begin(ids, about)   the same with these ticked; about: whose report it is to be, or null for whoever keeps the score
     useChosen()         { ids, about }, and redraws with it
     tickIds, setAbout   a match or several of them ticked or not; whose it is */
import { useSyncExternalStore } from 'react';
import { daysIn } from './core/history';

let state = { ids: [], about: null };
const listeners = new Set();
function set(patch) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}
export const begin = (ids, about = null) => set({ ids, about });
// the matches of a day: one match's, or the latest there is
export const dayFrom = (matches, match = null) => { const days = daysIn(matches); const day = (match && days.find((d) => d.matches.includes(match))) || days[0]; return day ? day.matches.map((m) => m.id) : []; };
export function chooseFrom(go, matches, about = null, match = null) {
  begin(dayFrom(matches, match), about);
  go('choose', about);
}
export const tickIds = (ids, on) => set({ ids: on ? [...new Set([...state.ids, ...ids])] : state.ids.filter((id) => !ids.includes(id)) });
export const setAbout = (about) => set({ about });
export const useChosen = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => state, () => state);
