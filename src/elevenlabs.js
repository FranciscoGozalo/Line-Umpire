/* ElevenLabs, asked from this iPhone with a key of its owner's own (Settings): it records the players' names (src/names.js) and
   a reel's narrator (src/narrator.js) in The Tennis Broker voice, and composes a reel's songs (src/songs.js). The key is kept in
   the Keychain (src/secure.js) and sent to ElevenLabs alone. No other voice is ever used: an account without The Tennis Broker
   records nothing. */
import { fetch } from 'expo/fetch';
import { keyFrom, keyShown, pickBrokerVoice, speechRequest } from './core/phrases';
import { songRequest, songTrouble } from './core/songs';
import { getSecret, setSecret } from './secure';

const KEY = 'elevenlabs';
const VOICE = 'elevenlabsVoice';
const WAIT = 20000;
const COMPOSING = 240000; // a song takes a minute or so, and nothing of it comes before it is whole

async function request(url, init) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), WAIT);
  try { return await fetch(url, { ...init, signal: ctl.signal }); } finally { clearTimeout(timer); }
}

/* The Tennis Broker among the voices of the key's account: { state: 'ready' | 'novoice' | 'refused' | 'offline', id }. */
async function findVoice(key) {
  try {
    const res = await request('https://api.elevenlabs.io/v1/voices', { headers: { 'xi-api-key': key, Accept: 'application/json' } });
    if (res.status === 401 || res.status === 403) return { state: 'refused', id: null };
    if (!res.ok) return { state: 'offline', id: null };
    const id = pickBrokerVoice(await res.json());
    return { state: id ? 'ready' : 'novoice', id };
  } catch (e) {
    return { state: 'offline', id: null };
  }
}

// { key (as shown: sk_…a1b2, or null), state: 'none' | 'unchecked' | 'ready' | findVoice's }
export async function keyNow() {
  const key = await getSecret(KEY);
  if (!key) return { key: null, state: 'none' };
  return { key: keyShown(key), state: (await getSecret(VOICE)) ? 'ready' : 'unchecked' };
}

export async function checkKey() {
  const key = await getSecret(KEY);
  if (!key) return { key: null, state: 'none' };
  const found = await findVoice(key);
  if (found.id) await setSecret(VOICE, found.id);
  return { key: keyShown(key), state: found.state };
}

export async function keepKey(text) {
  const key = keyFrom(text);
  if (!key) return { key: null, state: 'bad' };
  await setSecret(KEY, key);
  await setSecret(VOICE, null);
  return checkKey();
}

export async function forgetKey() {
  await setSecret(KEY, null);
  await setSecret(VOICE, null);
}

/* A sentence said: { state: 'ready', data (an MP3's bytes) }, or { state } saying what stopped it: 'none' (no key),
   'novoice', 'refused' (the key), 'spent' (the account's credits), 'busy_there', 'offline'. */
export async function speech(words) {
  const key = await getSecret(KEY);
  if (!key) return { state: 'none' };
  let voice = await getSecret(VOICE);
  if (!voice) {
    const found = await findVoice(key);
    if (!found.id) return { state: found.state };
    voice = found.id;
    await setSecret(VOICE, voice);
  }
  try {
    const { url, body } = speechRequest(voice, words);
    const res = await request(url, { method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' }, body: JSON.stringify(body) });
    if (res.status === 429) return { state: 'busy_there' };
    if (!res.ok) {
      // an account out of credits is refused as a wrong key is: only its words tell them apart
      const why = await res.text().catch(() => '');
      if (res.status === 402 || why.includes('quota_exceeded')) return { state: 'spent' };
      return { state: res.status === 401 || res.status === 403 ? 'refused' : 'offline' };
    }
    return { state: 'ready', data: new Uint8Array(await res.arrayBuffer()) };
  } catch (e) {
    return { state: 'offline' };
  }
}

/* A song of a style (core/songs.js), so many seconds long: { state: 'ready', data (an MP3's bytes) }, or { state }: 'none' (no key),
   songTrouble's, or 'offline'. By XMLHttpRequest, as iPhone lets a request go after a minute with nothing heard and only this one
   can be told to wait longer. */
export async function compose(style, seconds) {
  const key = await getSecret(KEY);
  if (!key) return { state: 'none' };
  const { url, body } = songRequest(style, seconds);
  return new Promise((ok) => {
    const req = new XMLHttpRequest();
    req.open('POST', url);
    req.responseType = 'arraybuffer';
    req.timeout = COMPOSING;
    for (const [name, value] of Object.entries({ 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' })) req.setRequestHeader(name, value);
    req.onload = () => {
      const data = new Uint8Array(req.response || new ArrayBuffer(0));
      ok(req.status === 200 ? { state: 'ready', data } : { state: songTrouble(req.status, String.fromCharCode(...data.slice(0, 2000))) });
    };
    req.onerror = () => ok({ state: 'offline' });
    req.ontimeout = req.onerror;
    req.send(JSON.stringify(body));
  });
}
