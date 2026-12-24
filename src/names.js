/* The players' names in The Tennis Broker voice, recorded by ElevenLabs from this iPhone with a key of its owner's own
   (the Names page; kept in the Keychain by src/secure.js, and sent to ElevenLabs alone).

   A name is recorded once, three times each of the two ways it is said (core/names.js), tidied and kept by the native side (modules/umpire keepName) and
   sent to Apple Watch; after that it costs nothing and needs no signal. A match never waits for one: until a name is
   recorded, the score is called without it. */
import { Directory, File, Paths } from 'expo-file-system';
import { fetch } from 'expo/fetch';
import { have, keepName } from '../modules/umpire';
import { nameTexts } from './core/names';
import { keyFrom, keyShown, pickBrokerVoice, speechRequest } from './core/phrases';
import { getSecret, setSecret } from './secure';
import { hasName, namesChanged } from './umpire';

const KEY = 'elevenlabs';
const VOICE = 'elevenlabsVoice';
const WAIT = 20000;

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

/* Records a name, every take of both ways. Answers 'ready', 'none' (no key), or what stopped it. */
export async function recordName(spoken) {
  const key = await getSecret(KEY);
  if (!key) return 'none';
  let voice = await getSecret(VOICE);
  if (!voice) {
    const found = await findVoice(key);
    if (!found.id) return found.state;
    voice = found.id;
    await setSecret(VOICE, voice);
  }
  try {
    const texts = nameTexts(spoken);
    // one stopped half way carries on with the rest
    const there = have(texts.map((t) => t.id));
    for (const { id, words } of texts.filter((t) => !there.has(t.id))) {
      const { url, body } = speechRequest(voice, words);
      const res = await request(url, { method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' }, body: JSON.stringify(body) });
      if (res.status === 401 || res.status === 403) return 'refused';
      if (!res.ok) return 'offline';
      const bytes = new Uint8Array(await res.arrayBuffer());
      const folder = new Directory(Paths.cache, 'names');
      if (!folder.exists) folder.create();
      const file = new File(folder, `${id}.mp3`);
      if (file.exists) file.delete();
      file.create();
      file.writeSync(bytes);
      const ok = await keepName(id, file.uri);
      file.delete();
      if (!ok) return 'silent';
    }
  } catch (e) {
    return 'offline';
  }
  namesChanged();
  return 'ready';
}
