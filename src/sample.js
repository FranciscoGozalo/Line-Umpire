/* Sample Matches (core/sampled.js): opened from the first page, History and Trends while there is little there, and from Settings whenever
   nothing is being played; closed from the row at the top of the app's places (ui/sampled.js), by New Match, and by itself as a match of
   one's own begins or ends on Apple Watch (umpire.js). While they are open the pages of one's matches show them in place of one's own
   (shown.js), and what is changed there is changed among them alone.

   They are kept in memory and nowhere else: never in a file, one's iCloud, one's account, a link or on Apple Watch, all of which are told
   by umpire.js, which knows nothing of them. The app opens on one's own. */
import { useSyncExternalStore } from 'react';
import { CHANGES, sampled } from './core/sampled';
import { previewSample } from './preview';

let state = null; // while they are open, what umpire.js has of one's own: { matches, people, … }
const ids = new Set(); // of every one there has been, for what is written of one after they are closed
const listeners = new Set();
function set(next) {
  state = next;
  for (const fn of listeners) fn();
}
const listen = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export const sampleNow = () => state;
export const useSample = () => useSyncExternalStore(listen, () => state, () => state);
export const isSample = (id) => ids.has(id);

export function openSample() {
  const next = sampled(Date.now());
  for (const m of next.matches) ids.add(m.id);
  set(next);
}
export const closeSample = () => { if (state) set(null); };

// one of core/sampled.js CHANGES made among them, answering what it says
export function changeSample(what, ...of) {
  const { to, said } = CHANGES[what](state, ...of);
  if (to !== state) set(to);
  return said;
}

if (previewSample) openSample();
