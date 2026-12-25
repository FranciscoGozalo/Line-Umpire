/* What iPhone knows of the umpire. The score is kept on the Watch alone (targets/watch/Umpire.swift): here the match is
   shown as it stands, the finished ones are kept, and names are recorded for the Watch to say.

   useUmpire() answers { match, matches, people, caption, rest, sound, recorded }, and redraws with it. */
import { useSyncExternalStore } from 'react';
import { board, have, onHeard, say, sendNames, tell } from '../modules/umpire';
import { NAME_TAKES, takeId, words } from './core/calls';
import { isOver, readMatch, sayAgain, voices } from './core/match';
import { nameIds } from './core/names';
import { readMatches, remember, takeIn } from './core/state';
import { fileStore } from './store';
import { previewed } from './preview';

const kept = fileStore('umpire.json');
const CAPTION_MS = 3200;

function first() {
  const k = previewed || kept.read();
  return {
    match: readMatch(k.match), matches: readMatches(k.matches), people: remember([], k.people), gone: Array.isArray(k.gone) ? k.gone : [],
    dropped: Array.isArray(k.dropped) ? k.dropped : [],
    cleared: typeof k.cleared === 'string' ? k.cleared : '', sound: k.sound !== false, caption: (previewed && previewed.caption) || '', rest: (previewed && previewed.rest) || null, recorded: 0,
  };
}

let state = first();
let shown = false; // the scoreboard is on
const listeners = new Set();

function set(patch) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}
function keep() {
  const { match, matches, people, gone, dropped, cleared, sound } = state;
  if (!previewed) kept.write({ match, matches, people, gone, dropped, cleared, sound });
}
const share = () => { if (!previewed) tell({ people: state.people, dropped: state.dropped, board: shown && state.sound, sentAt: Date.now() }); };

export function useUmpire() {
  return useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => state, () => state);
}

/* ---------- names ---------- */

export const hasName = (spoken) => !!spoken && have(nameIds(spoken)).size === 2;
// every take there is of a name's two recordings
const recordingsFor = (spoken) => nameIds(spoken).flatMap((id) => Array.from({ length: NAME_TAKES }, (_, n) => takeId(id, n + 1)));
const sendAll = (names) => { const ids = names.filter(hasName).flatMap(recordingsFor); if (ids.length) sendNames([...have(ids)]); };

// a name just recorded is sent to the Watch, and said from the next call
export function namesChanged() {
  set({ recorded: state.recorded + 1 });
  sendAll([...state.people, ...(state.match ? voices(state.match.setup) : [])]);
}
export function addName(name) {
  if (!name) return;
  set({ people: remember(state.people, [name]), dropped: state.dropped.filter((n) => n !== name) });
  keep();
  share();
}
export function removeName(name) {
  set({ people: state.people.filter((n) => n !== name), dropped: [name, ...state.dropped.filter((n) => n !== name)].slice(0, 40) });
  keep();
  share();
}

/* ---------- the scoreboard ---------- */

// On while its page is open. With its sound on, the Watch's calls are made here.
export function scoreboard(on) {
  shown = on;
  board(shown && state.sound);
  share();
}
export function setSound(sound) {
  set({ sound });
  keep();
  board(shown && sound);
  share();
}

let captionTimer = null;
// What has just been called, under the score for a moment: the point, or the games once a game is over.
function show(match) {
  const said = words(sayAgain(match, [true, true]).call).split('. ')[0].replace(/\.$/, '');
  clearTimeout(captionTimer);
  set({ caption: said });
  captionTimer = setTimeout(() => set({ caption: '' }), CAPTION_MS);
}

/* ---------- finished matches ---------- */

export function forget(id) {
  set({ matches: state.matches.filter((m) => m.id !== id), gone: [...state.gone, id].slice(-60) });
  keep();
}

// "Fifteen–love." for Hear the Voice
export const sample = () => say([['score_fifteen_love']]);

onHeard((theirs) => {
  const before = state.match;
  const next = takeIn(state, theirs);
  set(next);
  keep();
  const { match } = state;
  if (match && (!before || before.id !== match.id)) sendAll(voices(match.setup));
  if (match && !isOver(match) && match.won && (!before || before.won !== match.won)) show(match);
});
// the names this iPhone knows, for a Watch app opened since
share();
