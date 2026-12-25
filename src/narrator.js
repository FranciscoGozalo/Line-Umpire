/* A reel's narrator on this iPhone: the words, and their recordings.

   The words are Claude's where there is a key for it, asked for as the reel's page opens and kept with the match; until they
   are there, and wherever they can't be had, they are the app's own (core/lines.js). The recordings are The Tennis Broker's,
   made by ElevenLabs as the reel is made (Francisco, 25 December 2026: "The narrator should be sent to elevenlabs to generate
   on the fly like the reels in the tennis broker app"), each once: they are kept here by their words. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Directory, File, Paths } from 'expo-file-system';
import { fetch } from 'expo/fetch';
import { MODELS, writeLines } from './core/brief';
import { ownLines } from './core/lines';
import { keyFrom, keyShown, mp3Seconds, wordsHash } from './core/phrases';
import { checked } from './core/story';
import { speech } from './elevenlabs';
import { previewKeys, previewScreen } from './preview';
import { getSecret, setSecret } from './secure';
import { fileStore } from './store';

/* ---------- recordings ---------- */

const MOST = 240; // recordings kept, the oldest let go: about ten megabytes
const folder = () => new Directory(Paths.document, '.narrator');
const fileOf = (text) => new File(folder(), `${wordsHash(text)}.mp3`);
const lengths = new Map(); // by text, once looked at

// How long a line's recording lasts, in seconds; null where there is none.
export function recordedFor(text) {
  if (previewScreen) return null;
  if (!lengths.has(text)) {
    try {
      const f = fileOf(text);
      const seconds = f.exists ? mp3Seconds(f.size) : 0;
      if (!seconds) return null;
      lengths.set(text, seconds);
    } catch (e) { return null; }
  }
  return lengths.get(text);
}
export function recordingOf(text) {
  try { return fileOf(text).base64Sync(); } catch (e) { return null; }
}
export async function recordLine(text) {
  const { state, data } = await speech(text);
  if (state !== 'ready') return state;
  // too short to be anyone saying anything
  if (mp3Seconds(data.length) < 0.3) return 'offline';
  try {
    const dir = folder();
    if (!dir.exists) dir.create({ intermediates: true });
    const f = fileOf(text);
    if (f.exists) f.delete();
    f.create();
    f.writeSync(data);
    lengths.delete(text);
    return 'ready';
  } catch (e) {
    return 'full';
  }
}
// After a reel is made: those of the reels before it that there is no more room for.
export function tidy() {
  try {
    const all = folder().list().sort((a, b) => (b.modificationTime || 0) - (a.modificationTime || 0));
    for (const f of all.slice(MOST)) f.delete();
    lengths.clear();
  } catch (e) { /* none kept yet */ }
}

/* ---------- Claude's key ---------- */

const KEY = 'claude';
const WAIT = 90000;
const WORKS = 'claudeWorks'; // whether it has been accepted since it was pasted
// { key (as shown: sk-…9c1e, or null), state: 'none' | 'unchecked' | 'ready' | 'refused' | 'offline' | 'bad' }, as elevenlabs.js
export async function claudeKey() {
  const key = await getSecret(KEY);
  return key ? { key: keyShown(key), state: (await getSecret(WORKS)) ? 'ready' : 'unchecked' } : { key: null, state: 'none' };
}
// Asks which models it may use, which costs nothing.
export async function checkClaudeKey() {
  const key = await getSecret(KEY);
  if (!key) return { key: null, state: 'none' };
  let state = 'offline';
  try {
    const res = await patient(MODELS.url, { headers: MODELS.headers(key) }, 20000);
    state = res.ok ? 'ready' : res.status === 401 || res.status === 403 ? 'refused' : 'offline';
  } catch (e) { /* no signal */ }
  await setSecret(WORKS, state === 'ready' ? 'yes' : null);
  return { key: keyShown(key), state };
}
export async function keepClaudeKey(text) {
  const key = keyFrom(text);
  if (!key || !key.startsWith('sk-ant-')) return { key: null, state: 'bad' };
  await setSecret(KEY, key);
  return checkClaudeKey();
}
export async function forgetClaudeKey() { await setSecret(KEY, null); await setSecret(WORKS, null); }

async function patient(url, init, wait = WAIT) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), wait);
  try { return await fetch(url, { ...init, signal: ctl.signal }); } finally { clearTimeout(timer); }
}

/* ---------- words ---------- */

// reels.json: tellings [{ id (the match's), turn, lines (Claude's, or null for the app's own) }], the latest first
const kept = fileStore('reels.json');
const KEPT = 60;
const tellings = () => (!previewScreen && Array.isArray(kept.read().tellings) ? kept.read().tellings : []);
const remember = (one) => { if (!previewScreen) kept.write({ tellings: [one, ...tellings()].slice(0, KEPT) }); };
const asking = new Map(); // what is being written now, by match, whichever page is open

/* A match's lines, for every page it could have (slots):
     { lines, writing (Claude is at it), state (what the last asking came back with, null when nothing is wrong),
       key (Claude's, as shown, or null: Settings keeps it), another() (Write Another) } */
export function useNarrator(plot, slots) {
  const [telling, setTelling] = useState(() => tellings().find((t) => t.id === plot.id) || { id: plot.id, turn: 0, lines: null });
  const [writing, setWriting] = useState(false);
  const [state, setState] = useState(null);
  const [key, setKey] = useState(previewKeys ? 'sk-…9c1e' : null);
  const open = useRef(true);
  const say = (one) => { remember(one); if (open.current) setTelling(one); };

  async function write(turn) {
    setWriting(true);
    setState(null);
    const id = plot.id;
    if (!asking.has(id)) {
      const before = tellings().filter((t) => t.lines).map((t) => t.lines.map((l) => l.line));
      asking.set(id, writeLines(plot, slots, { key: await getSecret(KEY), fetch: patient, turn, before }).finally(() => asking.delete(id)));
    }
    const got = await asking.get(id);
    if (got.state === 'ready') say({ id, turn, lines: got.lines });
    else if (!telling.lines && turn !== telling.turn) say({ id, turn, lines: null }); // Claude's last stay, where there are some
    if (!open.current) return;
    if (got.state !== 'ready') setState(got.state);
    setWriting(false);
  }
  useEffect(() => {
    if (previewScreen) return undefined;
    claudeKey().then(({ key: k }) => {
      if (!open.current) return;
      setKey(k);
      if (k && !telling.lines) write(telling.turn);
    });
    return () => { open.current = false; };
  }, []);

  // read again as they are used: a match before it may have been deleted since, and what was said of it with it
  const lines = useMemo(() => {
    const theirs = telling.lines && checked({ lines: telling.lines }, plot, slots);
    return theirs && theirs.ok ? theirs.lines : ownLines(plot, slots, telling.turn);
  }, [telling, plot, slots]);
  return {
    lines, writing, state, key,
    another: () => (key ? write(telling.turn + 1) : say({ id: plot.id, turn: telling.turn + 1, lines: null })),
  };
}

/* ---------- what is chosen ---------- */

// What the last reel was made with, for the next: { chosen, music, umpire, narrator }.
export const choices = () => (previewScreen ? {} : kept.read().choices || {});
export const choose = (patch) => { if (!previewScreen) kept.write({ choices: { ...choices(), ...patch } }); };
