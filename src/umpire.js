/* The umpire on iPhone: the match being played, what is tapped, and what is said. The Watch does the same by itself
   (targets/watch/Umpire.swift); each tells the other whatever changes (src/core/state.js).

   useUmpire() answers { match, setup, settings, people, results, caption, lit, recorded }, and redraws with it. */
import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';
import * as Haptics from 'expo-haptics';
import { have, hush, keepSpeakerAwake, onHeard, say, sendNames, tell } from '../modules/umpire';
import { recordings, sayable, words } from './core/calls';
import { begin, changeServer, endMatch, give, isOver, readMatch, resultOf, sayAgain, setupOf, spokenNames, startMatch, takeBack } from './core/match';
import { nameIds, recordingsOf } from './core/names';
import { remember, settingsOf, takeIn, withResult } from './core/state';
import { fileStore } from './store';
import { previewed } from './preview';

const kept = fileStore('umpire.json');
const CAPTION_MS = 2600;
const FLASH_MS = 350;
// a second tap this soon is the same finger
const TWICE_MS = 500;

function first() {
  const k = previewed || kept.read();
  return {
    match: readMatch(k.match), setup: setupOf(k.setup), settings: settingsOf(k.settings),
    people: Array.isArray(k.people) ? k.people : [], results: Array.isArray(k.results) ? k.results : [],
    cleared: typeof k.cleared === 'string' ? k.cleared : '', caption: (previewed && previewed.caption) || '', lit: null, recorded: 0,
  };
}

let state = first();
const listeners = new Set();
// which of the recordings built into the app are there
const built = have([...recordings().keys()]);

function set(patch) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}

function keep() {
  const { match, setup, settings, people, results, cleared } = state;
  if (!previewed) kept.write({ match, setup, settings, people, results, cleared });
  tell({ match, setup, settings, people, cleared, sentAt: Date.now() });
}

export function useUmpire() {
  return useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => state, () => state);
}

/* ---------- names ---------- */

export const hasName = (spoken) => !!spoken && have(nameIds(spoken)).size === 2;
const recordedSides = (setup) => spokenNames(setup).map(hasName);
// a name recorded while a match is on is said from the next call; the Watch is sent it
export function namesChanged() {
  set({ recorded: state.recorded + 1 });
  if (state.match) sendNames(spokenNames(state.match.setup).filter(hasName).flatMap(nameIds));
}

/* ---------- what is said ---------- */

let captionTimer = null;
let litTimer = null;

// The call on the screen: the first thing said, and a change of ends, which players need to see.
export function captionOf(call) {
  const said = call.map((l) => l.words);
  if (!said.length) return '';
  let at = 0;
  if (said.length > 1 && (said[0] === 'Correction.' || said[0] === 'One set.' || said[0].startsWith('Best of'))) at = 1;
  const text = said[at] + (said.length > at + 1 && said[said.length - 1] === 'Change ends.' ? ' Change ends.' : '');
  return text.replace(/\.$/, '');
}

function call(sentences, { even = false } = {}) {
  clearTimeout(captionTimer);
  set({ caption: captionOf(sentences) });
  captionTimer = setTimeout(() => set({ caption: '' }), CAPTION_MS);
  if (!state.settings.calls && !even) {
    // nothing is said out loud: VoiceOver says it, for whoever listens to that
    AccessibilityInfo.announceForAccessibility(words(sentences));
    return;
  }
  const parts = recordingsOf(sayable(sentences, (id) => built.has(id)), spokenNames(state.match.setup));
  if (parts.length) say(parts); else hush();
}

/* ---------- what is tapped ---------- */

const feel = (kind) => {
  try {
    if (kind === 'won') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle[kind === 'game' ? 'Medium' : 'Light']).catch(() => {});
  } catch (e) { /* no tick, all the same */ }
};

export function changeSetup(patch) {
  set({ setup: setupOf({ ...state.setup, ...patch }) });
  keep();
}

export function start() {
  const setup = setupOf(state.setup);
  const match = startMatch(setup);
  const used = setup.players.flat().filter(Boolean);
  set({ match, setup, people: remember(state.people, used) });
  keep();
  keepSpeakerAwake(true);
  sendNames(spokenNames(setup).filter(hasName).flatMap(nameIds));
  feel('game');
  call(begin(match, recordedSides(setup)).call);
}

let tapped = 0;
export function point(side) {
  const now = Date.now();
  if (!state.match || isOver(state.match) || now - tapped < TWICE_MS) return;
  tapped = now;
  const r = give(state.match, side, recordedSides(state.match.setup), { ends: state.settings.ends });
  const over = isOver(r.match);
  clearTimeout(litTimer);
  set({ match: r.match, lit: side });
  litTimer = setTimeout(() => set({ lit: null }), FLASH_MS);
  keep();
  feel(over ? 'won' : r.call.length > 1 ? 'game' : 'point');
  call(r.call);
}

export function undo() {
  if (!state.match) return;
  const r = takeBack(state.match, recordedSides(state.match.setup));
  if (r.match === state.match) return;
  set({ match: r.match, lit: null });
  keep();
  feel('point');
  call(r.call);
}

export function again() {
  if (state.match) call(sayAgain(state.match, recordedSides(state.match.setup)).call, { even: true });
}

export function swapServer() {
  if (!state.match) return;
  const { match } = changeServer(state.match);
  set({ match, setup: { ...state.setup, server: match.setup.server } });
  keep();
  feel('point');
}

export function end() {
  if (!state.match) return;
  set({ match: endMatch(state.match).match });
  keep();
  hush();
}

// Done with a match that is over: it goes to Matches, and the next is set up as it was.
export function done() {
  const { match } = state;
  if (!match) return;
  set({ match: null, cleared: match.id, results: withResult(state.results, resultOf(match)), caption: '' });
  keep();
  keepSpeakerAwake(false);
}

export function changeSettings(patch) {
  set({ settings: settingsOf({ ...state.settings, ...patch, at: Date.now() }) });
  keep();
  if (patch.calls === false) hush();
}

export function forget(id) {
  set({ results: state.results.filter((r) => r.id !== id) });
  keep();
}

// "Fifteen–love." for Hear a Call, whether calls are on or not
export const sample = () => say([['score_fifteen_love']]);

onHeard((theirs) => {
  const before = state.match;
  const next = takeIn(state, theirs);
  set(next);
  const { match, setup, settings, people, results, cleared } = state;
  if (!previewed) kept.write({ match, setup, settings, people, results, cleared });
  if (match && (!before || before.id !== match.id)) sendNames(spokenNames(match.setup).filter(hasName).flatMap(nameIds));
  if (!match || isOver(match)) keepSpeakerAwake(false);
});
// what this iPhone knows, for a Watch app opened since
if (!previewed) tell({ match: state.match, setup: state.setup, settings: state.settings, people: state.people, cleared: state.cleared, sentAt: Date.now() });
