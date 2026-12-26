/* The players' names in The Tennis Broker voice, recorded by ElevenLabs with the key kept in Settings (src/elevenlabs.js).

   A name is recorded once, three times each of the two ways it is said (core/names.js), tidied and kept by the native side
   (modules/umpire keepName) and sent to Apple Watch; after that it costs nothing and needs no signal. A match never waits
   for one: until a name is recorded, the score is called without it.
   useRecording() answers with the name being recorded, whichever page asked, or null: one at a time. */
import { useSyncExternalStore } from 'react';
import { Directory, File, Paths } from 'expo-file-system';
import { have, keepName } from '../modules/umpire';
import { nameTexts } from './core/names';
import { speech } from './elevenlabs';
import { namesChanged } from './umpire';

let now = null;
const listeners = new Set();
const set = (name) => { now = name; for (const fn of listeners) fn(); };
export const useRecording = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => now, () => now);

/* Records a name, every take of both ways; said: how it is said (core/groups.js saidAs); again: in the place of those there are.
   Answers 'ready', or what stopped it (elevenlabs.js speech), or 'silent'; null while another is being recorded. */
export async function recordName(spoken, said, again) {
  if (now) return null;
  set(spoken);
  try { return await record(spoken, said, again); } finally { set(null); }
}
async function record(spoken, said, again) {
  const texts = nameTexts(spoken, said);
  // one stopped half way carries on with the rest
  const there = again ? new Set() : have(texts.map((t) => t.id));
  for (const { id, words } of texts.filter((t) => !there.has(t.id))) {
    const { state, data } = await speech(words);
    if (state !== 'ready') return state;
    try {
      const folder = new Directory(Paths.cache, 'names');
      if (!folder.exists) folder.create();
      const file = new File(folder, `${id}.mp3`);
      if (file.exists) file.delete();
      file.create();
      file.writeSync(data);
      const ok = await keepName(id, file.uri);
      file.delete();
      if (!ok) return 'silent';
    } catch (e) {
      return 'full';
    }
  }
  namesChanged();
  return 'ready';
}
