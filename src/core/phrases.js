/* Sentences made in The Tennis Broker voice with ElevenLabs, from the phone (src/broker.js): the parts that are
   plain arithmetic, so they are tested. Plain JavaScript: no React, no Expo.

   Each sentence is made once, with Francisco's own ElevenLabs key, and kept on the phone under a name worked out
   from its exact words, so asking again for the same words costs nothing. */

export const BROKER_VOICE = 'The Tennis Broker';
export const MODEL = 'eleven_v4';
export const OUTPUT = 'mp3_44100_128';
// mp3_44100_128 is a constant 128 kilobits a second
const BYTES_A_SECOND = 128000 / 8;

// Two 32-bit FNV-1a hashes of the words, side by side: 16 hex digits.
export function wordsHash(words) {
  const text = String(words);
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x01000193) >>> 0;
    b = (b ^ (b >>> 13)) >>> 0;
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}

// The words in a file name a person can read in the Files app, cut short.
function slug(words) {
  let text = String(words).toLowerCase();
  // accents taken off where the JavaScript engine can (María: maria); where it can't, they go with the punctuation
  try { text = text.normalize('NFKD'); } catch (e) { /* as it is */ }
  return text.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'phrase';
}

// The file a sentence is kept in: game-francisco-<hash>.mp3. Different words, even by a comma, a different file.
export function phraseFile(words) {
  return `${slug(words)}-${wordsHash(words)}.mp3`;
}

// The name the sentence is loaded under in the phone's player for recordings.
export function phraseClip(words) {
  return `phrase_${wordsHash(words)}`;
}

// How long a kept sentence plays, from its file's size.
export function mp3Seconds(bytes) {
  return bytes > 0 ? bytes / BYTES_A_SECOND : 0;
}

/* The Tennis Broker among the account's voices (GET /v1/voices: { voices: [{ voice_id, name }] }): its name exactly
   (any case), else one whose name starts with it that isn't one of its other versions ("The Tennis Broker
   (female)"). Returns the voice's id, or null. */
export function pickBrokerVoice(answer) {
  const voices = answer && Array.isArray(answer.voices) ? answer.voices : Array.isArray(answer) ? answer : [];
  const name = (v) => String((v && v.name) || '').trim().toLowerCase();
  const want = BROKER_VOICE.toLowerCase();
  const exact = voices.find((v) => name(v) === want && v.voice_id);
  if (exact) return exact.voice_id;
  const near = voices.find((v) => name(v).startsWith(want) && !/[(\[]/.test(name(v)) && v.voice_id);
  return near ? near.voice_id : null;
}

// A key as pasted: no spaces at its ends; null if it can't be one (empty, with spaces inside, far too short or long).
export function keyFrom(text) {
  const k = String(text || '').trim();
  if (k.length < 20 || k.length > 200 || /\s/.test(k)) return null;
  return k;
}

// A key shown without giving it away: its first three and last four characters.
export function keyShown(key) {
  const k = String(key || '');
  return k.length > 10 ? `${k.slice(0, 3)}…${k.slice(-4)}` : '…';
}

// What is asked of ElevenLabs for a sentence: the request's address and body. output: what is sent back, an MP3 where nothing is said.
export function speechRequest(voiceId, words, output = OUTPUT) {
  return {
    url: `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=${output}`,
    body: { text: words, model_id: MODEL },
  };
}
