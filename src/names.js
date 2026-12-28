/* The umpire's sentences with the players' names in them, recorded by ElevenLabs in The Tennis Broker voice with the key kept in Settings
   (src/elevenlabs.js): each whole, never put together from pieces (core/lines.js), several of them read at a time (core/passage.js).

   They are recorded by themselves, before they are wanted (core/ahead.js): for whoever is chosen on New Match, the first game's; as a match is
   played here, whatever its next games can bring; and for a toss, the wording it will have (Francisco, 26 December 2026: "The toss should
   announce the players; right now it says goes to you or goes to your opponent"). Each is tidied and kept by the native side (keep.js), after
   which it costs nothing and needs no signal. A match never waits for one: until it is there, the umpire says the nearest that is built in,
   without the name. A toss waits a moment.

   useRecording() answers with the name being recorded for Settings, or null; useStopped() with what stopped the last that were to be recorded
   by themselves (elevenlabs.js speech, or 'silent', 'full'), or null. */
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { forgetLines, have } from '../modules/umpire';
import { linesAhead, linesFor, linesWith } from './core/ahead';
import { linesOf } from './core/calls';
import { saidAs } from './core/groups';
import { lineId, nextOf } from './core/lines';
import { isOver } from './core/match';
import { MOST, RATE, partsOf, passageOf, wavOf } from './core/passage';
import { keyNow, speech } from './elevenlabs';
import { keepBytes } from './keep';
import { previewScreen } from './preview';
import { calling, linesChanged, listen as onUmpire, nextToss, setSaying, stateNow } from './umpire';

const AT_ONCE = 2; // as many as ElevenLabs takes from any account
const TRIES = 2; // of one recording by itself, for as long as the app is open: a fault here never spends anyone's credits
const pause = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

let now = null; // the name being recorded for Settings
let stopped = null;
let wanted = []; // core/ahead.js's, the first of them first
let toss = []; // and those of a toss being made here
let running = 0;
let looking = false; // whether there is a key, before the first of them
const tried = new Map();
const busy = new Set();
const listeners = new Set();
const changed = () => { for (const fn of listeners) fn(); };
const listen = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const useRecording = () => useSyncExternalStore(listen, () => now, () => now);
export const useStopped = () => useSyncExternalStore(listen, () => stopped, () => stopped);
const stop = (why) => { if (stopped === why) return; stopped = why; changed(); };

export const STOPPED = {
  none: 'Add your ElevenLabs key in Settings to hear names.',
  novoice: 'Your ElevenLabs account has no voice called The Tennis Broker.',
  refused: 'ElevenLabs didn’t accept your key. Paste it again in Settings.',
  offline: 'ElevenLabs couldn’t be reached. Try again in a moment.',
  busy_there: 'ElevenLabs is busy. Try again in a moment.',
  spent: 'Your ElevenLabs account has no credits left.',
  full: 'The recording couldn’t be saved. Free some space on this iPhone, then try again.',
  silent: 'That recording came back silent. Try again.',
};

/* Some sentences, asked for in one go and kept. Answers 'ready' or what stopped it: 'silent' once none of them can be made out. Where it can't
   be told which is which, they are asked for again in halves. */
async function read(lines) {
  for (const l of lines) busy.add(l.id);
  try {
    const words = passageOf(lines, (name) => saidAs(name, stateNow().links, stateNow().sayings));
    let got = await speech(words, `pcm_${RATE}`);
    for (const ms of [1500, 4000]) {
      if (got.state !== 'busy_there') break;
      await pause(ms);
      got = await speech(words, `pcm_${RATE}`);
    }
    if (got.state !== 'ready') return got.state;
    for (const l of lines) tried.set(l.id, (tried.get(l.id) || 0) + 1);
    const parts = partsOf(got.data, lines);
    if (!parts) {
      if (lines.length === 1) return 'silent';
      const half = Math.ceil(lines.length / 2);
      const first = await read(lines.slice(0, half));
      return first === 'ready' ? read(lines.slice(half)) : first;
    }
    let kept = 0;
    try { for (let i = 0; i < lines.length; i++) if (await keepBytes(lines[i].id, wavOf(parts[i]))) kept++; } catch (e) { return 'full'; }
    if (kept) linesChanged();
    return kept === lines.length ? 'ready' : 'silent';
  } finally { for (const l of lines) busy.delete(l.id); }
}

/* Records a name for Settings, in the sentences it is heard in most. again: what there is of it is let go of first, and the rest of it is
   recorded anew as it is next wanted. Answers 'ready', or what stopped it; null while another is being recorded. */
export async function recordName(spoken, again) {
  if (now) return null;
  now = spoken;
  changed();
  try {
    if (again) forgetLines(linesOf(spoken).map((l) => lineId(l.words)));
    const all = linesWith(spoken);
    const there = have(all.map((l) => l.id));
    const left = all.filter((l) => !there.has(l.id));
    const state = left.length ? await read(left) : 'ready';
    linesChanged();
    return state;
  } finally {
    now = null;
    changed();
    recordAll();
  }
}

/* Say It As: a name typed the way it sounds, for one the voice got wrong. Everything recorded with that name in it is let go of, the pairs it
   is in too (listed: every name and pair on the page), and the name is recorded again as recordName does; the rest is recorded anew as it
   is next wanted. Answers as recordName does. */
export async function sayAs(spoken, typed, listed = []) {
  if (now) return null;
  setSaying(spoken, typed);
  forgetLines(listed.filter((s) => s !== spoken && s.split(' and ').includes(spoken)).flatMap((s) => linesOf(s).map((l) => lineId(l.words))));
  return recordName(spoken, true);
}

/* ---------- by themselves ---------- */

const next = () => nextOf([...toss, ...wanted], (ids) => have(ids), (id) => busy.has(id) || (tried.get(id) || 0) >= TRIES, MOST);
const more = () => next().length > 0;
async function recordAll() {
  if (now || looking || running >= AT_ONCE || !more()) return;
  if (!running) {
    looking = true;
    const { key } = await keyNow().catch(() => ({ key: null }));
    looking = false;
    if (now) return; // asked for in Settings meanwhile, which comes back here once it is done
    if (!key) { wanted = []; toss = []; stop('none'); return; }
  }
  while (running < AT_ONCE && more()) work();
}
async function work() {
  running++;
  try {
    for (let lines = next(); lines.length && !now; lines = next()) {
      const state = await read(lines);
      if (state === 'ready') { stop(null); continue; }
      wanted = [];
      toss = [];
      stop(state);
    }
  } finally { running--; }
}
function recordFor(list) {
  wanted = list;
  if (stopped && !more()) stop(null);
  recordAll();
}

/* What is wanted as things stand, looked at again as each point is played, on whichever page the app is and with iPhone locked. Not for
   whoever is still being chosen (New Match's first step), as each change of mind would be another name, nor for a match that isn't called here. */
let last = '';
function look(again) {
  if (previewScreen) return;
  const { match, start, setup, says, tossing } = stateNow();
  const playing = match && !isOver(match);
  const list = [
    ...(tossing && calling() ? tossing : []),
    ...(start ? linesFor(start.setup, says) : playing ? (calling() ? linesAhead(match, says) : []) : setup.step ? linesFor(setup, says) : []),
  ];
  const key = list.map((l) => l.id).join();
  if (key === last && again !== true) return;
  last = key;
  recordFor(list);
}
onUmpire(look);
// what stopped them may be over by the time the app comes back
AppState.addEventListener('change', (to) => { if (to === 'active') look(true); });
/* The page the app is on: New Match is looked at again each time it is, as a key may have been added since. */
export function useNamesRecorded(at) {
  useEffect(() => { look(at === 'new'); }, [at]);
}

/* A toss made here (Toss.js). ready(which of them): whether that much of it can be said, at once or after as long as `ms` while it is being
   recorded. */
export function recordToss(setup, won) {
  if (previewScreen) return;
  toss = nextToss(setup, won);
  recordAll();
}
export async function ready(fits, ms) {
  const until = Date.now() + ms;
  while (!fits()) {
    if (Date.now() >= until || !(running || looking)) return false;
    await pause(120);
  }
  return true;
}
