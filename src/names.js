/* The players' names in The Tennis Broker voice, recorded by ElevenLabs with the key kept in Settings (src/elevenlabs.js).

   A name is recorded once, three times each of the two ways it is said (core/names.js), tidied and kept by the native side
   (modules/umpire keepName) and sent to Apple Watch; after that it costs nothing and needs no signal. A match never waits
   for one: until a name is recorded, the score is called without it. */
import { Directory, File, Paths } from 'expo-file-system';
import { have, keepName } from '../modules/umpire';
import { nameTexts } from './core/names';
import { speech } from './elevenlabs';
import { namesChanged } from './umpire';

/* Records a name, every take of both ways; said: how it is said (core/groups.js saidAs). Answers 'ready', or what stopped it (elevenlabs.js speech), or 'silent'. */
export async function recordName(spoken, said) {
  const texts = nameTexts(spoken, said);
  // one stopped half way carries on with the rest
  const there = have(texts.map((t) => t.id));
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
