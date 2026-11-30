/* Sentences with the players' names in The Tennis Broker voice, made by ElevenLabs from the phone with Francisco's
   own key (pasted once on the ElevenLabs Key page, kept with src/secure.js).

   Each sentence is made once and kept in the app's Documents folder, under phrases/, by its exact words
   (core/phrases.js), so a name costs credits only the first time it is needed. A kept sentence is loaded into the
   build's player for recordings, and then plays as the game scores' recordings do (src/voice.js).

   Nothing waits for any of this. A score is spoken when it is due: in The Tennis Broker voice if every sentence of
   it is ready, else at once in the iPhone voice, and what wasn't ready is made for the next time. Without a key,
   offline, or if anything fails, nothing here holds anything up: the iPhone voice speaks.

   Who asks:
     ahead(list)   the likely sentences of a match, as it starts (match.js aheadPhrases): a short list, made
                   whatever screen is showing;
     open()        a screen's own asking, { want(list), close() }: Calling asks for what the next point could
                   bring. Closed when the screen is left, what it asked for and hasn't started is dropped; a
                   request already on its way finishes (or gives up after 20 seconds), and its sentence is kept. */
import { Directory, File, Paths } from 'expo-file-system';
import { fetch } from 'expo/fetch';
import { can, loadClips } from '../modules/line-umpire-camera';
import { getSecret, setSecret } from './secure';
import { keyFrom, keyShown, mp3Seconds, phraseClip, phraseFile, pickBrokerVoice, speechRequest } from './core/phrases';

const KEY = 'elevenlabs';
const VOICE = 'elevenlabsVoice';
const VOICES = 'https://api.elevenlabs.io/v1/voices';
// at most this many requests at once, each given up after WAIT; a sentence that failed isn't asked for again for AGAIN
const AT_ONCE = 2;
const WAIT = 20000;
const AGAIN = 60000;

// words → { clip, len }: kept on the phone and loaded, so it plays at once
const ready = new Map();
// words → a promise: being made, or loaded from its file
const busy = new Map();
const failedAt = new Map();
let waiting = [];
let running = 0;
// undefined until read; null: no key
let key;
let voiceId = null;
// a key ElevenLabs refused: nothing more is asked with it
let refused = null;

export function lookup(words) {
  return ready.get(words) || null;
}

function folder() {
  const d = new Directory(Paths.document, 'phrases');
  if (!d.exists) d.create();
  return d;
}

async function currentKey() {
  if (key === undefined) {
    try { key = await getSecret(KEY); } catch (e) { key = null; }
  }
  return key && key !== refused ? key : null;
}

// fetch, given up after `wait`, or when `signal` (a screen being left) says so
async function request(url, init, { wait = WAIT, signal } = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), wait);
  const stop = () => ctl.abort();
  if (signal) signal.addEventListener('abort', stop);
  try {
    return await fetch(url, { ...init, signal: ctl.signal });
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', stop);
  }
}

/* The Tennis Broker among the voices of the account this key belongs to. Answers { state, voiceId }: state is
   'ready', 'novoice' (the account has no voice of that name), 'refused' (the key was not accepted) or 'offline'
   (no answer). */
async function findVoice(k, signal) {
  try {
    const res = await request(VOICES, { method: 'GET', headers: { 'xi-api-key': k, Accept: 'application/json' } }, { wait: 15000, signal });
    if (res.status === 401 || res.status === 403) return { state: 'refused', voiceId: null };
    if (!res.ok) return { state: 'offline', voiceId: null };
    const id = pickBrokerVoice(await res.json());
    return id ? { state: 'ready', voiceId: id } : { state: 'novoice', voiceId: null };
  } catch (e) {
    return { state: 'offline', voiceId: null };
  }
}

async function currentVoice(k) {
  if (voiceId) return voiceId;
  try { voiceId = await getSecret(VOICE); } catch (e) { voiceId = null; }
  if (voiceId) return voiceId;
  const found = await findVoice(k);
  if (found.state === 'refused') refused = k;
  if (found.voiceId) {
    voiceId = found.voiceId;
    setSecret(VOICE, voiceId).catch(() => {});
  }
  return voiceId;
}

async function load(words, file) {
  const clip = phraseClip(words);
  const names = await loadClips({ [clip]: file.uri });
  if (Array.isArray(names) && names.includes(clip)) ready.set(words, { clip, len: mp3Seconds(file.size) + 0.05 });
}

async function make(words) {
  const k = await currentKey();
  if (!k) return;
  const id = await currentVoice(k);
  if (!id) return;
  const { url, body } = speechRequest(id, words);
  const res = await request(url, {
    method: 'POST',
    headers: { 'xi-api-key': k, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify(body),
  });
  if (res.status === 401 || res.status === 403) {
    refused = k;
    waiting = [];
    throw new Error('the key was refused');
  }
  if (!res.ok) throw new Error(`ElevenLabs answered ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length < 800) throw new Error('too short to be speech');
  const file = new File(folder(), phraseFile(words));
  if (file.exists) file.delete();
  file.create();
  file.writeSync(bytes);
  await load(words, file);
}

function pump() {
  while (running < AT_ONCE && waiting.length) {
    const { words } = waiting.shift();
    if (ready.has(words) || busy.has(words) || Date.now() - (failedAt.get(words) || 0) < AGAIN) continue;
    running++;
    const job = make(words)
      .catch(() => { failedAt.set(words, Date.now()); })
      .finally(() => { running--; busy.delete(words); pump(); });
    busy.set(words, job);
  }
}

// Each sentence: ready already, loaded from its file if it was made before, or else (make) asked of ElevenLabs.
function want(list, owner, make) {
  if (!can('clips')) return;
  for (const words of list || []) {
    if (typeof words !== 'string' || !words || ready.has(words) || busy.has(words)) continue;
    let file = null;
    try {
      file = new File(folder(), phraseFile(words));
      if (!(file.exists && file.size > 0)) file = null;
    } catch (e) {
      file = null;
    }
    if (file) {
      const f = file;
      busy.set(words, load(words, f).catch(() => {}).finally(() => busy.delete(words)));
    } else if (make && key !== null && !waiting.some((w) => w.words === words)) {
      waiting.push({ words, owner });
    }
  }
  pump();
}

// A match's likely sentences, as it starts.
export function ahead(list) {
  if (!can('clips') || !list || !list.length) return;
  currentKey().then(() => want(list, null, true)).catch(() => {});
}

// A screen's own asking; closed when it is left.
export function open() {
  const owner = {};
  let shut = false;
  return {
    want(list) {
      if (shut || !can('clips') || !list || !list.length) return;
      currentKey().then(() => { if (!shut) want(list, owner, true); }).catch(() => {});
    },
    close() {
      shut = true;
      waiting = waiting.filter((w) => w.owner !== owner);
    },
  };
}

// ---------- the key, for the ElevenLabs Key page ----------

/* What the page shows: { key, state }. key is the key as shown (sk_…a1b2), or null; state 'none', 'ready' (the
   voice was found with it), 'unchecked' (kept, not yet checked), or one of findVoice's. */
export async function keyNow() {
  const k = await currentKey();
  if (!k) return { key: key && key === refused ? keyShown(key) : null, state: key && key === refused ? 'refused' : 'none' };
  let v = voiceId;
  if (!v) { try { v = await getSecret(VOICE); } catch (e) { v = null; } }
  return { key: keyShown(k), state: v ? 'ready' : 'unchecked' };
}

/* A key pasted on the page: kept at once, then checked with ElevenLabs (unless signal says the page has gone).
   Answers { key, state }, state 'bad' when the words can't be a key (nothing is kept then). */
export async function keepKey(text, signal) {
  const k = keyFrom(text);
  if (!k) return { key: null, state: 'bad' };
  await setSecret(KEY, k);
  await setSecret(VOICE, null);
  key = k;
  voiceId = null;
  refused = null;
  failedAt.clear();
  return checkKey(signal);
}

// The kept key checked again with ElevenLabs.
export async function checkKey(signal) {
  const k = key || (await currentKey());
  if (!k) return { key: null, state: 'none' };
  const found = await findVoice(k, signal);
  if (found.state === 'refused') refused = k;
  if (found.voiceId) {
    voiceId = found.voiceId;
    await setSecret(VOICE, voiceId);
  }
  return { key: keyShown(k), state: found.state };
}

export async function forgetKey() {
  await setSecret(KEY, null);
  await setSecret(VOICE, null);
  key = null;
  voiceId = null;
  refused = null;
  waiting = [];
}
