/* The players' names in The Tennis Broker voice, recorded by ElevenLabs with the key kept in Settings (src/elevenlabs.js).

   Whoever is chosen to play is recorded by itself, a pair's two names together as well, so that the toss and the score are
   called by name (Francisco, 26 December 2026: "The toss should announce the players; right now it says goes to you or goes to
   your opponent"): until then a name was recorded only where Settings asked for it, and a pair only once its match had begun.
   Everyone is recorded once first, each of the two ways a name is said (core/names.js), and then the other takes; tidied and
   kept by the native side (keep.js) and sent to Apple Watch. After that it costs nothing and needs no signal. A match never
   waits for one, and the toss only a moment.
   useRecording() answers with the name being recorded, whichever page asked, or null; useStopped() with what stopped the last
   that were to be recorded by themselves (elevenlabs.js speech, or 'silent', 'full'), or null. */
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { have } from '../modules/umpire';
import { saidAs } from './core/groups';
import { isOver, voices } from './core/match';
import { nameTexts, nextOf } from './core/names';
import { keyNow, speech } from './elevenlabs';
import { keepBytes } from './keep';
import { previewScreen } from './preview';
import { hasName, namesChanged, useUmpire } from './umpire';

const AT_ONCE = 2; // as many as ElevenLabs takes from any account
const TRIES = 2; // of one recording by itself, for as long as the app is open: a fault here never spends anyone's credits
const pause = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

let now = null; // the name being recorded
let stopped = null;
let wanted = []; // who is playing: { spoken, said (core/groups.js saidAs) }
let looking = false; // whether there is a key, before the first of them
const tried = new Map();
const listeners = new Set();
const changed = () => { for (const fn of listeners) fn(); };
const listen = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const set = (name) => { now = name; changed(); };
export const useRecording = () => useSyncExternalStore(listen, () => now, () => now);
export const useStopped = () => useSyncExternalStore(listen, () => stopped, () => stopped);

export const STOPPED = {
  none: 'Add your ElevenLabs key in Settings to record names.',
  novoice: 'Your ElevenLabs account has no voice called The Tennis Broker.',
  refused: 'ElevenLabs didn’t accept your key. Paste it again in Settings.',
  offline: 'ElevenLabs couldn’t be reached. Try again in a moment.',
  busy_there: 'ElevenLabs is busy. Try again in a moment.',
  spent: 'Your ElevenLabs account has no credits left.',
  full: 'The recording couldn’t be saved. Free some space on this iPhone, then try again.',
  silent: 'That recording came back silent. Try again.',
};

// One recording, asked for and kept. Answers 'ready' or what stopped it.
async function one({ id, words }) {
  let got = await speech(words);
  for (const ms of [1500, 4000]) {
    if (got.state !== 'busy_there') break;
    await pause(ms);
    got = await speech(words);
  }
  if (got.state !== 'ready') return got.state;
  tried.set(id, (tried.get(id) || 0) + 1);
  try { return (await keepBytes(id, got.data)) ? 'ready' : 'silent'; } catch (e) { return 'full'; }
}
async function all(texts) {
  const left = [...texts];
  let state = 'ready';
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (left.length && state === 'ready') { const s = await one(left.shift()); if (s !== 'ready') state = s; }
  }));
  return state;
}

/* Records a name, every take of both ways; said: how it is said (core/groups.js saidAs); again: in the place of those there are.
   Answers 'ready', or what stopped it; null while another is being recorded. */
export async function recordName(spoken, said, again) {
  if (now) return null;
  set(spoken);
  const texts = nameTexts(spoken, said);
  // one stopped half way carries on with the rest
  const there = again ? new Set() : have(texts.map((t) => t.id));
  try {
    const state = await all(texts.filter((t) => !there.has(t.id)));
    namesChanged();
    return state;
  } finally { set(null); recordAll(); }
}

/* ---------- by themselves ---------- */

const next = () => nextOf(wanted, (ids) => have(ids), (id) => (tried.get(id) || 0) >= TRIES);
async function recordAll() {
  if (now || looking || !next()) return;
  looking = true;
  const { key } = await keyNow().catch(() => ({ key: null }));
  looking = false;
  if (now) return; // asked for in Settings meanwhile, which comes back here once it is done
  if (!key) { stopped = 'none'; wanted = []; changed(); return; }
  for (let it = next(); it; it = next()) {
    set(it.spoken);
    const state = await all(it.texts);
    stopped = state === 'ready' ? null : state;
    namesChanged();
    if (stopped) { wanted = []; break; }
  }
  set(null);
}
function recordFor(list) {
  wanted = list;
  if (stopped && !next()) { stopped = null; changed(); }
  recordAll();
}
/* Whoever is playing is recorded, from the app's first page on. at: the page that is shown; not while they are still being chosen
   (Who.js), as each change of mind would be a pair more, and again each time New Match is, as a key may have been added since. */
export function useNamesRecorded(page) {
  const { match, start, setup, links } = useUmpire();
  const at = start ? start.setup : match && !isOver(match) ? match.setup : setup;
  const list = [...new Set(voices(at).filter(Boolean))].map((spoken) => ({ spoken, said: saidAs(spoken, links) }));
  const key = page === 'who' || previewScreen ? '' : JSON.stringify(list);
  useEffect(() => {
    if (!key) return undefined;
    recordFor(JSON.parse(key));
    // what stopped them may be over by the time the app comes back
    const sub = AppState.addEventListener('change', (to) => { if (to === 'active') recordFor(JSON.parse(key)); });
    return () => sub.remove();
  }, [key, page === 'new']);
}
// Whether a name can be said: at once, or after as long as this while it is being recorded.
export async function nameReady(spoken, ms) {
  const until = Date.now() + ms;
  while (!hasName(spoken)) {
    if (Date.now() >= until || !(now || looking) || !wanted.some((w) => w.spoken === spoken)) return false;
    await pause(120);
  }
  return true;
}
