/* The matches in one's own iCloud, by themselves, for a new iPhone or this one started afresh (Francisco, 27 December 2026: "Build everything";
   as The Tennis Broker's groups are). iCloud's own small store for an app's settings holds them (modules/umpire/ios/Cloud.swift): the latest,
   if there are ever too many for it. What Apple Watch measured isn't among them: Apple asks that health stays out of iCloud. Nothing of it
   comes to us.

   useBackup() answers { on, can (this build and this iPhone have it), sure (iPhone says it is signed in to iCloud), at (when it was last kept, in ms), waiting (how many matches are there and not here),
   full, restore, set(on) }. */
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { cloudKeep, cloudRead, cloudStands, onCloud } from '../modules/umpire';
import { lacking, takeFrom, together } from './core/sync';
import { previewed } from './preview';
import { fileStore } from './store';
import { listen, stateNow, takeMatches } from './umpire';

const SETTLE = 4000;
const kept = fileStore('backup.json'); // { off, at }
const parse = (text) => { try { const x = JSON.parse(text); return x && Array.isArray(x.matches) ? x : null; } catch (e) { return null; } };

const there = () => parse(cloudRead()) || { matches: [], people: [] };
const missing = (matches) => { const { matches: mine, gone } = stateNow(); return takeFrom({ matches: mine, gone, had: {} }, { matches }).came; };
function first() {
  if (previewed) return { on: true, can: true, sure: true, at: 0, waiting: 0, full: false, ...previewed.backup };
  const { off, at } = kept.read();
  const stands = cloudStands();
  const can = stands !== 'none';
  return { on: off !== true, can, sure: stands === 'ready', at: Number(at) || 0, waiting: can ? missing(there().matches) : 0, full: false };
}
let state = first();
const listeners = new Set();
function set(patch) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}

// Kept there with whatever another iPhone of the same person's has put there; what was deleted here isn't.
function keep() {
  if (!state.on || !state.can) return;
  const { matches, gone, people } = stateNow();
  const all = together({ matches, gone }, there().matches);
  if (!all.length) return;
  let full = false;
  for (let n = all.length; n > 0; n = Math.floor(n * 0.8)) {
    if (cloudKeep(JSON.stringify({ v: 1, at: Date.now(), matches: all.slice(0, n), people }))) {
      const at = Date.now();
      kept.write({ at });
      set({ at, full, waiting: missing(all) });
      return;
    }
    full = true;
  }
}
function restore() {
  const { matches, people } = there();
  const { matches: mine, gone } = stateNow();
  takeMatches({ ...takeFrom({ matches: mine, gone, had: {} }, { matches }), people: Array.isArray(people) ? people.filter((n) => typeof n === 'string') : [] });
  set({ waiting: 0 });
}
function turn(on) {
  kept.write({ off: !on });
  set({ on });
  if (on) keep();
}
export function useBackup() {
  const now = useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => state, () => state);
  return { ...now, restore, set: turn };
}

if (!previewed) {
  let seen = stateNow().matches;
  let settle = null;
  listen(() => {
    const { matches } = stateNow();
    if (matches === seen) return;
    seen = matches;
    clearTimeout(settle);
    settle = setTimeout(keep, SETTLE);
  });
  // the first time there is anything to keep
  if (state.on && state.can && !state.at && seen.length) settle = setTimeout(keep, SETTLE);
  const look = () => { const stands = cloudStands(); const can = stands !== 'none'; set({ can, sure: stands === 'ready', waiting: can ? missing(there().matches) : 0 }); };
  // changed from elsewhere, or come down for the first time, in place of anything written here before it had: what is missing goes there again
  onCloud(() => {
    look();
    const { matches, gone } = stateNow();
    if (state.on && !state.full && lacking({ matches, gone }, there().matches)) { clearTimeout(settle); settle = setTimeout(keep, SETTLE); }
  });
  AppState.addEventListener('change', (now) => { if (now === 'active') look(); });
}
