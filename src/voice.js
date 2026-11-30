/* The app's voice: recorded calls first (The Tennis Broker voice, assets/voice), the iPhone voice for anything not
   recorded or whenever a recording can't play. What decides is core/voice.js; this joins it to the phone.

   At opening, startVoice() finds each recording's file with expo-asset (the update brings them down with it, so they
   are already on the phone) and loads them all into the build's player (loadClips), line calls first, where the
   build has one (can('clips')). From then on a call starts at once. Until then, or on a build without the player
   (0.1.0), or in the browser preview, the iPhone voice says everything: nothing goes silent.

     sayLine(level, opts)   "Out" at that strength (calls.js LEVELS), at once ({ inTurn: true }: after what is said)
     sayChair(id, opts)     a chair line (calls.js CHAIR_LINES); { interrupt: true } at once, else in its turn
     sayScore(sentences)    the score (score.js announce, or a sentence of its own), in its turn
     sayWords(text, opts)   words, in their turn ({ interrupt: true }: at once): a Spoken Direction plays one of its
                            recorded takes (core/directions.js), anything else is the iPhone voice
     hush()                 what is waiting to be said is dropped (a screen is left)
     unrecorded(list)       of these sentences, those no recording says (what src/broker.js would have to make) */
import { Asset } from 'expo-asset';
import { can, loadClips, playClip, say } from '../modules/line-umpire-camera';
import { Voice, wordsKey } from './core/voice';
import { lookup } from './broker';
import { FILES, LENGTHS } from './voice-files';

export const voice = new Voice({
  say: (text, options) => say(text, options),
  playClip: (name, volume) => playClip(name, volume),
  lengths: LENGTHS,
  phrases: { lookup },
  seed: Date.now() % 2147483647,
});

let started = null;

async function fileOf(name) {
  const asset = Asset.fromModule(FILES[name]);
  if (!asset.downloaded) await asset.downloadAsync();
  return asset.localUri ? plainPath(asset.localUri) : null;
}

// The player takes a plain path as well as a file URL. A URL's escapes ("Application%20Support") are taken out and
// the path given as it is on disk, so the player never has to read the URL itself.
export function plainPath(uri) {
  if (!uri.startsWith('file://')) return uri;
  try { return decodeURIComponent(uri.slice('file://'.length)); } catch (e) { return uri; }
}

async function loadGroup(names) {
  const files = {};
  await Promise.all(names.map(async (n) => {
    try {
      const uri = await fileOf(n);
      if (uri) files[n] = uri;
    } catch (e) {
      // this one stays with the iPhone voice
    }
  }));
  if (!Object.keys(files).length) return;
  try {
    voice.loaded(await loadClips(files));
  } catch (e) {
    // the iPhone voice says them all
  }
}

// Once, at opening: "Out" first, as it is the one that can't wait, then the chair's lines and the scores.
export function startVoice() {
  if (started) return started;
  if (!can('clips')) {
    started = Promise.resolve();
    return started;
  }
  const names = Object.keys(FILES);
  const lines = names.filter((n) => n.startsWith('line_'));
  started = loadGroup(lines).then(() => loadGroup(names.filter((n) => !n.startsWith('line_')))).catch(() => {});
  return started;
}

export const sayLine = (level, options) => voice.line(level, options);
export const sayChair = (id, options) => voice.chair(id, options);
export const sayScore = (sentences) => voice.score(sentences);
export const sayWords = (text, options) => voice.words(text, options);
export const hush = () => voice.hush();

// Of these sentences, those no recording says: what The Tennis Broker voice would have to make.
export const unrecorded = (list) => (list || []).filter((t) => !voice.byWords.has(wordsKey(t)));
