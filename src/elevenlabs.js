/* ElevenLabs, asked from this iPhone with a key of its owner's own (Settings): it records the players' names (src/names.js) and
   a reel's narrator (src/narrator.js) in The Tennis Broker voice, and composes a reel's songs (src/songs.js). The key is kept in
   the Keychain (src/secure.js) and sent to ElevenLabs alone. No other voice is ever used: an account without The Tennis Broker
   records nothing. */
import { fetch } from 'expo/fetch';
import { keyFrom, keyShown, pickBrokerVoice, speechRequest } from './core/phrases';
import { SONG_WAYS, songRequest, songRetry, songTrouble } from './core/songs';
import { patiently } from './patient';
import { getSecret, setSecret } from './secure';

const KEY = 'elevenlabs';
const VOICE = 'elevenlabsVoice';
const WAIT = 20000;
const READING = 45000; // a passage of several sentences (core/passage.js) takes longer to be read than one

// read: takes what came back in, which is waited for no longer than the answer itself is.
async function request(url, init, read, wait = WAIT) {
  const ctl = new AbortController();
  let timer = null;
  const late = new Promise((_, no) => { timer = setTimeout(() => { ctl.abort(); no(new Error('it took too long')); }, wait); });
  try { return await Promise.race([fetch(url, { ...init, signal: ctl.signal }).then(read), late]); } finally { clearTimeout(timer); }
}

/* The Tennis Broker among the voices of the key's account: { state: 'ready' | 'novoice' | 'refused' | 'offline', id }. */
async function findVoice(key) {
  try {
    return await request('https://api.elevenlabs.io/v1/voices', { headers: { 'xi-api-key': key, Accept: 'application/json' } }, async (res) => {
      if (res.status === 401 || res.status === 403) return { state: 'refused', id: null };
      if (!res.ok) return { state: 'offline', id: null };
      const id = pickBrokerVoice(await res.json());
      return { state: id ? 'ready' : 'novoice', id };
    });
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

/* A sentence said: { state: 'ready', data (an MP3's bytes, or as output has it) }, or { state } saying what stopped it: 'none' (no key),
   'novoice', 'refused' (the key), 'spent' (the account's credits), 'busy_there', 'offline'. */
export async function speech(words, output) {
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
    const { url, body } = speechRequest(voice, words, output);
    return await request(url, { method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: '*/*' }, body: JSON.stringify(body) }, async (res) => {
      if (res.status === 429) return { state: 'busy_there' };
      if (!res.ok) {
        // an account out of credits is refused as a wrong key is: only its words tell them apart
        const why = await res.text().catch(() => '');
        if (res.status === 402 || why.includes('quota_exceeded')) return { state: 'spent' };
        return { state: res.status === 401 || res.status === 403 ? 'refused' : 'offline' };
      }
      return { state: 'ready', data: new Uint8Array(await res.arrayBuffer()) };
    }, output ? READING : WAIT);
  } catch (e) {
    return { state: 'offline' };
  }
}

/* A song of a style (core/songs.js), so many seconds long, scored to the reel it is for where there is a score (core/soundtrack.js):
   { state: 'ready', data (an MP3's bytes) }, or { state }: 'none' (no key), songTrouble's, or 'offline'. */
export async function compose(style, seconds, score = null) {
  const key = await getSecret(KEY);
  if (!key) return { state: 'none' };
  try {
    // asked the best way first, and another way only where ElevenLabs couldn't take that one as it was written
    for (let way = 0; ; way++) {
      const { url, body } = songRequest(style, seconds, score, way);
      const { status, data } = await patiently(url, { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' }, JSON.stringify(body), { bytes: true });
      if (status === 200) return { state: 'ready', data };
      const said = String.fromCharCode(...data.slice(0, 2000));
      if (way + 1 < SONG_WAYS && songRetry(status, said)) continue;
      return { state: songTrouble(status, said) };
    }
  } catch (e) {
    return { state: 'offline' };
  }
}
