/* A reel's music (Francisco, 26 December 2026: "the same for songs, they can be generated on the fly (allow the user the option
   to save them) for future use"). One track is in the app, at every length a reel can be (reel.js MUSIC). The others are styles,
   each named for a court and how it plays: a song of that kind is composed by ElevenLabs for one reel, at that reel's length,
   with the key and credits of whoever's iPhone it is, and kept for others where they say so.

   What a reel is set to is one of: 'own' (the app's track), a style's id, 'song:<id>' (one that was kept), or 'none'. */
export const OWN = { id: 'own', title: 'Home Court', line: 'Warm and quietly proud.' };
export const SONGS = [
  { id: 'grass', title: 'Grass Court', line: 'Strings and a light piano.', sound: 'Elegant and playful chamber pop: plucked and bowed strings, bright upright piano, light brushed drums and a dancing bass line, 116 BPM, major key, poised and full of quiet joy' },
  { id: 'clay', title: 'Clay Court', line: 'Spanish guitar and hand claps.', sound: 'Warm Mediterranean groove: rhythmic nylon-string guitar, crisp hand claps, cajón, shakers and an upright bass, 104 BPM, sun-warmed, earthy and patient, with a proud melody' },
  { id: 'hard', title: 'Hard Court', line: 'Fast and electronic.', sound: 'Modern driving electronic: a tight four-on-the-floor kick, pulsing analogue bass, bright plucked synths and crisp hats, 126 BPM, confident and clean, urgent without being harsh' },
  { id: 'carpet', title: 'Indoor Carpet', line: 'Seventies funk, with a strut.', sound: 'Seventies funk: a strutting slap bass, wah-wah rhythm guitar, clavinet, tight dry drums and short brass stabs, 110 BPM, cheeky, warm and a little showy' },
  { id: 'park', title: 'Park Court', line: 'Guitars, easy and sunny.', sound: 'Sunny indie pop with a live band: jangling electric guitars, strummed acoustic guitar, tambourine, bouncing bass and open drums, 122 BPM, friendly, bright and easy-going' },
  { id: 'show', title: 'Show Court', line: 'Big drums and low strings.', sound: 'Cinematic and tense, then triumphant: deep ensemble drums, driving low strings in short notes, a rising horn melody and a big resolved finish, 100 BPM, grand but never gloomy' },
];
export const songStyle = (id) => (id === OWN.id ? OWN : SONGS.find((s) => s.id === id) || null);

const MODEL = 'music_v2_5';
/* What is asked of ElevenLabs for a song so many seconds long. A reel has no room for a slow start, and its last page comes on the
   last chord: The Tennis Broker's tracks are asked for in the same way. */
export function songRequest(id, seconds) {
  const { sound } = songStyle(id);
  return {
    url: 'https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128',
    body: {
      prompt: `${sound}. Instrumental, no vocals. The full groove plays from the very first beat at full level: no intro, no build-up. It is continuous all the way through, with no breaks, stops, pauses or drops to silence. It ends on one resolved final chord exactly at the end, with no pause before it and no fade-out.`,
      music_length_ms: Math.round(seconds * 1000), force_instrumental: true, model_id: MODEL,
    },
  };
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
