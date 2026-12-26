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
import { USUAL_STYLE } from './core/styles';
import { speech } from './elevenlabs';
import { previewChoices, previewKeys, previewScreen } from './preview';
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
// Lets lines' recordings go, so that they are recorded afresh: one may have come out wrong, and it would be kept for good.
export function forgetLines(texts) {
  for (const text of texts) { try { fileOf(text).delete(); } catch (e) { /* none */ } lengths.delete(text); }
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

// reels.json: tellings [{ id (the match's), style (core/styles.js; none on the first there were, which are Film Trailer's), turn,
// lines (Claude's, or null for the app's own) }], the latest first
const kept = fileStore('reels.json');
const KEPT = 90;
const told = (t, id, style) => t.id === id && (t.style || USUAL_STYLE) === style;
const tellings = () => (!previewScreen && Array.isArray(kept.read().tellings) ? kept.read().tellings : []);
const remember = (one) => { if (!previewScreen) kept.write({ tellings: [one, ...tellings().filter((t) => !told(t, one.id, one.style))].slice(0, KEPT) }); };
const asking = new Map(); // what is being written now, by match and style, whichever page is open

/* A match's lines in a style, for every page it could have (slots). choosing: a style is still being chosen, so Claude isn't asked
   for each of them, only for the one they come back with.
     { lines, writing (Claude is at it), state (what the last asking came back with, null when nothing is wrong),
       key (Claude's, as shown, or null: Settings keeps it), theirs (whether these are Claude's), another() (Write Another) } */
export function useNarrator(plot, slots, style, choosing) {
  const find = (id) => tellings().find((t) => told(t, plot.id, id)) || { id: plot.id, style: id, turn: 0, lines: null };
  const [had, setHad] = useState({}); // this match's tellings, by style, as they come
  const telling = had[style] || find(style);
  const [writing, setWriting] = useState(null); // the style being written
  const [trouble, setTrouble] = useState({});
  const [key, setKey] = useState(previewKeys ? 'sk-…9c1e' : null);
  const open = useRef(true);
  const say = (one) => { remember(one); if (open.current) setHad((all) => ({ ...all, [one.style]: one })); };

  async function write(was, turn) {
    const { id } = plot;
    const at = `${id} ${was.style}`;
    setWriting(was.style);
    setTrouble((all) => ({ ...all, [was.style]: null }));
    if (!asking.has(at)) {
      const before = tellings().filter((t) => t.lines).map((t) => t.lines.map((l) => l.line));
      asking.set(at, writeLines(plot, slots, { key: await getSecret(KEY), fetch: patient, turn, before, style: was.style }).finally(() => asking.delete(at)));
    }
    const got = await asking.get(at);
    if (got.state === 'ready') say({ id, style: was.style, turn, lines: got.lines });
    else if (!was.lines && turn !== was.turn) say({ ...was, turn }); // Claude's last stay, where there are some
    if (!open.current) return;
    if (got.state !== 'ready') setTrouble((all) => ({ ...all, [was.style]: got.state }));
    setWriting((now) => (now === was.style ? null : now));
  }
  useEffect(() => {
    if (previewScreen) return undefined;
    claudeKey().then(({ key: k }) => { if (open.current) setKey(k); });
    return () => { open.current = false; };
  }, []);
  useEffect(() => {
    if (key && !previewScreen && !choosing && !telling.lines && !trouble[style]) write(telling, telling.turn);
  }, [key, style, choosing]);

  // read again as they are used: a match before it may have been deleted since, and what was said of it with it
  const [lines, theirs] = useMemo(() => {
    const read = telling.lines && checked({ lines: telling.lines }, plot, slots);
    return read && read.ok ? [read.lines, true] : [ownLines(plot, slots, telling.turn, style), false];
  }, [telling.lines, telling.turn, plot, slots, style]);
  return {
    lines, theirs, writing: writing === style, state: trouble[style] || null, key,
    another: () => (key ? write(telling, telling.turn + 1) : say({ id: plot.id, style, turn: telling.turn + 1, lines: null })),
  };
}

/* ---------- what is chosen ---------- */

// What the last reel was made with, for the next: { chosen, colour, hue, style, music (core/songs.js), umpire, narrator }.
export const choices = () => (previewScreen ? previewChoices : kept.read().choices || {});
export const choose = (patch) => { if (!previewScreen) kept.write({ choices: { ...choices(), ...patch } }); };
