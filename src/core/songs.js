/* A reel's music (Francisco, 26 December 2026: "the same for songs, they can be generated on the fly (allow the user the option
   to save them) for future use"). One track is in the app, at every length a reel can be (reel.js MUSIC). The others are styles,
   each named for a court and how it plays: a song of that kind is composed by ElevenLabs for one reel, at that reel's length,
   with the key and credits of whoever's iPhone it is, and kept for others where they say so.

   What a reel is set to is one of: 'own' (the app's track), a style's id, 'song:<id>' (one that was kept), or 'none'. */
import { scoreWords } from './soundtrack.js';
export const OWN = { id: 'own', title: 'Home Court', line: 'Warm and quietly proud.' };
/* Modern, every one (Francisco, 30 December 2026: "The song styles so far for the umpire are not good at all; they should be modern").
   They had been strings, Spanish guitar and seventies funk. Each is a genre of now, asked for as ElevenLabs' guide says to: the genre, its
   tempo and key, what plays, the mood and how it is produced, since "any question you leave open, the model answers with the most
   statistically likely choice". */
export const SONGS = [
  { id: 'techhouse', title: 'Hard Court', line: 'Tech house, tight and driving.', sound: 'Modern tech house, 127 BPM, G minor: a punchy four-on-the-floor kick, a rolling sidechained bass with a one-bar hook, crisp off-beat hats, dry claps, short metallic percussion and one chopped synth stab, confident and physical' },
  { id: 'afrohouse', title: 'Clay Court', line: 'Afro house, warm and rolling.', sound: 'Contemporary afro house, 121 BPM, A minor: a deep round kick, layered hand percussion and shakers, a warm log-drum bass line, airy synth pads and a simple hypnotic plucked hook, sunlit and patient' },
  { id: 'electropop', title: 'Grass Court', line: 'Bright, punchy electronic pop.', sound: 'Modern electronic pop, 124 BPM, D major: wide sidechained synth chords, a punchy kick with layered claps, a bouncing synth bass and a short catchy plucked hook, fresh and bright' },
  { id: 'garage', title: 'Indoor Court', line: 'UK garage, quick on its feet.', sound: 'Modern UK garage, 132 BPM, F minor: shuffled two-step drums, skipping hats, a warm bending sub bass, chopped chord stabs and a tiny pitched synth hook, playful and cool' },
  { id: 'drumandbass', title: 'Park Court', line: 'Drum and bass, light and fast.', sound: 'Modern liquid drum and bass, 174 BPM, E minor: a crisp rolling breakbeat, a deep smooth sub bass, soft electric-piano chords, airy pads and a simple soaring synth hook, open-air and uplifting' },
  { id: 'trap', title: 'Show Court', line: 'Trap, made for a big entrance.', sound: 'Modern trap instrumental, 142 BPM with a half-time feel, C minor: deep gliding 808 bass, a hard snapping snare, quick hi-hat rolls, a dark plucked bell hook and short synth-brass hits, all swagger, made for an arena' },
];
// How all of them are produced, and what none of them is.
export const MODERN = 'Sleek production of the mid-2020s: tight deep low end, sidechained, punchy, wide and clean. Entirely electronic: no orchestra, no strings, no acoustic guitar, and nothing that sounds like stock or corporate music.';
// The six there were before, by their names: a song kept in one of them is still played, and none is composed any more.
const BEFORE = [['grass', 'Grass Court'], ['clay', 'Clay Court'], ['hard', 'Hard Court'], ['carpet', 'Indoor Carpet'], ['park', 'Park Court'], ['show', 'Show Court']].map(([id, title]) => ({ id, title }));
export const songStyle = (id) => (id === OWN.id ? OWN : [...SONGS, ...BEFORE].find((s) => s.id === id) || null);

const MODEL = 'music_v2_5';
const MUSIC = 'https://api.elevenlabs.io/v1/music';
const AS_BEFORE = '?output_format=mp3_44100_128';
/* What is asked of ElevenLabs for a song so many seconds long, in the ways there are to ask, the best first (way: 0, 1, 2):

     0  scored to the reel it is for (soundtrack.js: score), in the model's own format, which is 48 kHz at 192 kbit/s for this one
     1  the same, in the format songs were asked for before (44.1 kHz at 128 kbit/s)
     2  as songs were asked for until 28 December 2026: the style alone, one groove from the first beat to the last

   A later way is only for an earlier one that ElevenLabs wouldn't take as it was written (songRetry): nothing is charged for a request
   it refuses. With no score there is only the style to ask for, so 0 and 1 ask for that. A reel has no room for a slow start, and its
   last page comes on the last chord. */
export const SONG_WAYS = 3;
export function songRequest(id, seconds, score = null, way = 0) {
  const { sound } = songStyle(id);
  const plain = `${sound}. Instrumental, no vocals. The full groove plays from the very first beat at full level: no intro, no build-up. It is continuous all the way through, with no breaks, stops, pauses or drops to silence. It ends on one resolved final chord exactly at the end, with no pause before it and no fade-out. ${MODERN}`;
  const scored = score && way < 2 ? `${sound}. Instrumental only. ${scoreWords({ ...score, seconds: Math.round(seconds) })} ${MODERN}` : plain;
  return {
    url: `${MUSIC}${way === 0 ? '' : AS_BEFORE}`,
    body: { prompt: scored, music_length_ms: Math.round(seconds * 1000), force_instrumental: true, model_id: MODEL },
  };
}
// Whether a request that came back so is worth asking another way: one ElevenLabs couldn't read, never one it refused for the key, the
// credits or the plan (songTrouble), which would be refused again.
export const songRetry = (status, text = '') => (status === 400 || status === 422) && songTrouble(status, text) === 'failed';

/* How long an MP3 plays, from its first frame's own bit rate (ElevenLabs' are at one rate all through): seconds, or 0 where it can't be
   read. A song's length was taken from its size at 128 kbit/s, which is wrong for any other. */
const RATES = { 3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
export function mp3Length(data) {
  if (!data || data.length < 16) return 0;
  // past a tag at its start
  let i = data[0] === 0x49 && data[1] === 0x44 && data[2] === 0x33 ? 10 + ((data[6] & 127) << 21 | (data[7] & 127) << 14 | (data[8] & 127) << 7 | (data[9] & 127)) : 0;
  for (const end = Math.min(data.length - 4, i + 8192); i < end; i++) {
    if (data[i] !== 0xff || (data[i + 1] & 0xe0) !== 0xe0) continue;
    const version = (data[i + 1] >> 3) & 3; // 3: MPEG 1, 2: MPEG 2, 0: MPEG 2.5
    const layer = (data[i + 1] >> 1) & 3; // 1: layer III
    const rate = (RATES[version === 3 ? 3 : 2] || [])[data[i + 2] >> 4];
    if (version === 1 || layer !== 1 || !rate || ((data[i + 2] >> 2) & 3) === 3) continue;
    return ((data.length - i) * 8) / (rate * 1000);
  }
  return 0;
}

/* What stopped a song: 'refused' (the key), 'closed' (the key isn't allowed music), 'spent' (the credits), 'plan' (the account's plan
   has none), 'busy_there', or 'failed'. text: the answer's own words, as ElevenLabs says more in them than in the number. */
export function songTrouble(status, text = '') {
  const says = String(text).toLowerCase();
  if (/missing_permission/.test(says)) return 'closed';
  if (/quota_exceeded|insufficient|not enough credits/.test(says)) return 'spent';
  if (/paid|upgrade|subscription|limited_access/.test(says)) return 'plan';
  if (status === 402) return 'spent';
  if (status === 429) return 'busy_there';
  if (status === 401 || status === 403) return 'refused';
  return 'failed';
}

/* The silence in a song, where it has one long enough to be heard as a fault: when it begins, in seconds, or null. ElevenLabs
   sometimes answers with one. levels: how loud each half second is, 0 to 1. The last two seconds may die away. */
export function silenceIn(levels) {
  const still = 10 ** (-45 / 20);
  let run = 0;
  for (let i = 0; i < levels.length - 4; i++) {
    run = levels[i] < still ? run + 1 : 0;
    if (run === 3) return (i - 2) / 2;
  }
  return null;
}

/* What a reel's music starts as, from what the last reel had (last): something that is here. A style is composed only where it is
   asked for, as it is paid for each time. here: the song composed for this match in that style, if there is one; kept: the
   songs kept. */
export function songToStart(last, here, kept = []) {
  if (last === false || last === 'none') return 'none';
  if (typeof last !== 'string') return OWN.id;
  if (last.startsWith('song:')) return kept.some((s) => `song:${s.id}` === last) ? last : OWN.id;
  if (!SONGS.some((s) => s.id === last)) return OWN.id;
  if (here) return last;
  const one = kept.find((s) => s.style === last);
  return one ? `song:${one.id}` : OWN.id;
}
