/* A reel's music (Francisco, 26 December 2026: "the same for songs, they can be generated on the fly (allow the user the option
   to save them) for future use"). One track is in the app, at every length a reel can be (reel.js MUSIC). The others are styles,
   each named for a court and how it plays: a song of that kind is composed by ElevenLabs for one reel, at that reel's length,
   with the key and credits of whoever's iPhone it is, and kept for others where they say so.

   What a reel is set to is one of: 'own' (the app's track), a style's id, 'song:<id>' (one that was kept), or 'none'. */
import { scoreWords } from './soundtrack.js';
export const OWN = { id: 'own', title: 'Home Court', line: 'Warm and quietly proud.' };
/* Six genres of six (Francisco, 2 January 2027: "right now it's all very modern electronic. That's ok; add other genres, like Pop, Lounge (other
   genres suitable) with a few variants each"). Every one is of now ("they should be modern", 30 December 2026: they had been strings, Spanish guitar
   and seventies funk), and each is asked for as ElevenLabs' guide says to: the genre, its tempo and key, what plays, the mood and how it is produced,
   since "any question you leave open, the model answers with the most statistically likely choice".

     GENRES   { id, title, line, made: how all of its styles are produced, and what none of them is,
                plays: how it follows a story (soundtrack.js PLAYS: 'machine', 'band' or 'soft'), songs: [{ id, title, line, sound }] }
     SONGS    all of them, each with its genre's id */
export const GENRES = [
  { id: 'electronic', title: 'Electronic', line: 'House, garage, drum and bass.', plays: 'machine',
    made: 'Sleek production of the mid-2020s: tight deep low end, sidechained, punchy, wide and clean. Entirely electronic: no orchestra, no strings, no acoustic guitar, and nothing that sounds like stock or corporate music.',
    songs: [
      { id: 'techhouse', title: 'Hard Court', line: 'Tech house, tight and driving.', sound: 'Modern tech house, 127 BPM, G minor: a punchy four-on-the-floor kick, a rolling sidechained bass with a one-bar hook, crisp off-beat hats, dry claps, short metallic percussion and one chopped synth stab, confident and physical' },
      { id: 'afrohouse', title: 'Clay Court', line: 'Afro house, warm and rolling.', sound: 'Contemporary afro house, 121 BPM, A minor: a deep round kick, layered hand percussion and shakers, a warm log-drum bass line, airy synth pads and a simple hypnotic plucked hook, sunlit and patient' },
      { id: 'electropop', title: 'Grass Court', line: 'Bright, punchy electronic pop.', sound: 'Modern electronic pop, 124 BPM, D major: wide sidechained synth chords, a punchy kick with layered claps, a bouncing synth bass and a short catchy plucked hook, fresh and bright' },
      { id: 'garage', title: 'Indoor Court', line: 'UK garage, quick on its feet.', sound: 'Modern UK garage, 132 BPM, F minor: shuffled two-step drums, skipping hats, a warm bending sub bass, chopped chord stabs and a tiny pitched synth hook, playful and cool' },
      { id: 'drumandbass', title: 'Park Court', line: 'Drum and bass, light and fast.', sound: 'Modern liquid drum and bass, 174 BPM, E minor: a crisp rolling breakbeat, a deep smooth sub bass, soft electric-piano chords, airy pads and a simple soaring synth hook, open-air and uplifting' },
      { id: 'techno', title: 'Floodlights', line: 'Melodic techno, dark and wide.', sound: 'Modern melodic techno, 125 BPM, C sharp minor: a deep steady kick, a pulsing arpeggiated bass, a long rising analogue synth hook, metallic hats and wide dark pads, hypnotic and lifting' },
    ] },
  { id: 'pop', title: 'Pop', line: 'Big hooks, bright and catchy.', plays: 'band',
    made: 'Polished pop production of the mid-2020s: a tight low end, bright, wide and uncluttered, every part a hook, with the tune carried by instruments alone. Nothing that sounds like stock or corporate music.',
    songs: [
      { id: 'dancepop', title: 'Opening Day', line: 'Dance pop, big and bright.', sound: 'Modern dance pop, 122 BPM, F major: a bouncing bass, four-on-the-floor drums with stacked claps, bright piano chords and a whistled-sounding synth hook anyone could hum, joyful and wide open' },
      { id: 'synthpop', title: 'Evening Session', line: 'Synth pop, glowing and fast.', sound: 'Modern synth pop, 168 BPM with a driving straight beat, F minor: a pulsing analogue bass, gated drums, shimmering synth chords and a soaring lead-synth hook, neon and romantic, produced now with an eighties glow' },
      { id: 'funkpop', title: 'Sweet Spot', line: 'Funk pop, all bass and claps.', sound: 'Modern funk pop, 114 BPM, E minor: a slinky live bass line in front, tight dry drums, finger snaps and claps, clipped clean rhythm guitar and a short synth-brass answer, cheeky and impossible to sit still to' },
      { id: 'indiepop', title: 'Sunday Doubles', line: 'Indie pop, sunny and easy.', sound: 'Modern indie pop, 104 BPM, A major: jangling clean guitars, a round warm bass, crisp live drums, hand claps and a glockenspiel-bright synth hook, sunny, friendly and light on its feet' },
      { id: 'kpop', title: 'Match Day', line: 'K-pop energy, fast and glossy.', sound: 'Modern K-pop style dance track, 140 BPM, B minor: hard glossy drums, a growling synth bass, sudden switches between a sparse verse beat and a huge bright chorus, and a sharp chanted-sounding synth hook, fierce and playful' },
      { id: 'popanthem', title: 'Last Light', line: 'Slow pop, wide and moving.', sound: 'Modern pop anthem, 88 BPM, D flat major: warm felt piano chords, a deep slow beat with big toms, swelling synth pads and a simple rising piano hook that opens out wide, heartfelt and proud' },
    ] },
  { id: 'lounge', title: 'Lounge', line: 'Smooth, warm and unhurried.', plays: 'soft',
    made: 'Smooth production of the mid-2020s: a warm round low end, close, soft-edged and full of space, with a real groove under it. Stylish and grown-up, and nothing that sounds like elevator, stock or corporate music.',
    songs: [
      { id: 'loungehouse', title: 'Clubhouse', line: 'Deep house, soft and smooth.', sound: 'Modern lounge deep house, 116 BPM, A minor: a soft round kick, a smooth warm bass line, brushed hats, mellow electric-piano chords and a lazy muted-trumpet hook, elegant and relaxed' },
      { id: 'lofi', title: 'Rain Delay', line: 'Lo-fi beats, warm and lazy.', sound: 'Modern lo-fi hip-hop, 78 BPM, E flat major: dusty swung drums, a soft upright-style bass, warm electric-piano chords with tape wobble, a little vinyl crackle and a sleepy guitar hook, cosy and unbothered' },
      { id: 'bossa', title: 'Sun Terrace', line: 'Bossa nova with a soft beat.', sound: 'Modern electronic bossa nova, 126 BPM, D minor: nylon guitar chords in a bossa rhythm, a soft shaker and rim-click beat, a round bass and a breezy flute hook, sunlit, light and stylish' },
      { id: 'nujazz', title: 'Players’ Lounge', line: 'Nu jazz, cool and nimble.', sound: 'Modern nu jazz, 108 BPM, C minor: brushed broken-beat drums, a walking electric bass, rich electric-piano chords and a cool saxophone hook in short phrases, sly and sophisticated' },
      { id: 'chillout', title: 'Cool Down', line: 'Chill-out, sunlit and slow.', sound: 'Modern Balearic chill-out, 98 BPM, G major: a slow soft beat with hand percussion, a deep warm bass, glistening clean guitar, wide airy pads and a gentle plucked hook, like the sun going down after a long day outside' },
      { id: 'triphop', title: 'Members Only', line: 'Trip hop, dark and elegant.', sound: 'Modern trip hop, 84 BPM, B flat minor: heavy slow drums with a little grit, a deep velvet bass, smoky electric piano, a reverbed tremolo guitar and a sparse vibraphone hook, mysterious and elegant' },
    ] },
  { id: 'hiphop', title: 'Hip-Hop', line: 'Heavy drums and deep bass.', plays: 'machine',
    made: 'Hard, clean production of the mid-2020s: a deep controlled sub bass, drums right up front, and plenty of space round one strong hook. Nothing that sounds like stock or corporate music.',
    songs: [
      { id: 'trap', title: 'Show Court', line: 'Trap, made for a big entrance.', sound: 'Modern trap instrumental, 142 BPM with a half-time feel, C minor: deep gliding 808 bass, a hard snapping snare, quick hi-hat rolls, a dark plucked bell hook and short synth-brass hits, all swagger, made for an arena' },
      { id: 'boombap', title: 'Back Court', line: 'Boom bap, dusty and swung.', sound: 'Modern boom bap instrumental, 92 BPM, D minor: dusty swung drums with a fat snare, a warm round bass, a chopped jazz-piano loop and a short muted-horn answer, head-nodding and self-assured' },
      { id: 'drill', title: 'Second Serve', line: 'Drill, cold with sliding bass.', sound: 'Modern UK drill instrumental, 141 BPM with a half-time feel, F sharp minor: sliding 808 bass, syncopated skipping hats, hard rim shots and a cold sparse piano hook, tense and menacing' },
      { id: 'westcoast', title: 'Easy Hold', line: 'West Coast, low and easy.', sound: 'Modern West Coast hip-hop instrumental, 96 BPM, G minor: a fat rolling synth bass, crisp claps, a smooth funk guitar and a high whining synth lead as the hook, sunny, laid-back and cocky' },
      { id: 'phonk', title: 'Heavy Roller', line: 'Phonk, loud and distorted.', sound: 'Modern drift phonk instrumental, 130 BPM, E minor: a pitched cowbell hook, distorted 808 bass, a hard driving kick and aggressive hats, fast, dark and relentless' },
      { id: 'brasshop', title: 'Walk-On', line: 'Marching drums and big brass.', sound: 'Modern stadium hip-hop instrumental, 100 BPM, B flat minor: marching snares, huge stomping kicks and claps, a deep sub bass and a bold brass-section hook, triumphant, made to walk out to' },
    ] },
  { id: 'rock', title: 'Rock', line: 'Guitars, loud and live.', plays: 'band',
    made: 'Modern rock production of the mid-2020s: real drums, close and punchy, thick guitars out wide, a clean powerful low end and a loud, live feel. Nothing that sounds like stock or corporate music.',
    songs: [
      { id: 'stadium', title: 'Full House', line: 'Stadium rock, made for crowds.', sound: 'Modern stadium rock, 112 BPM, D major: huge stomping drums and claps, ringing wide electric guitars, a driving bass and a simple soaring guitar hook, heroic and wide open' },
      { id: 'indierock', title: 'Tie-Break', line: 'Indie rock, tense and quick.', sound: 'Modern indie rock, 148 BPM, A minor: tight dry drums, a busy driving bass, two wiry interlocking guitars and a nagging single-note guitar hook, restless and sharp' },
      { id: 'garagerock', title: 'Net Cord', line: 'Garage rock, raw and loud.', sound: 'Modern garage rock, 136 BPM, E minor: one filthy fuzz-guitar riff, pounding raw drums, a distorted bass locked to the riff and a shaken tambourine, swaggering and rough-edged' },
      { id: 'poppunk', title: 'Serve and Volley', line: 'Pop punk, fast and grinning.', sound: 'Modern pop punk, 176 BPM, G major: fast tight drums, chugging palm-muted guitars that burst into wide power chords, a punchy picked bass and a bright octave-guitar hook, cheerful and breathless' },
      { id: 'bluesrock', title: 'Heavy Topspin', line: 'Blues rock with a big riff.', sound: 'Modern blues rock, 94 BPM, E major: a thick gritty slide-guitar riff, heavy swinging drums, a growling bass and stomps on the off-beat, sweaty, slow-burning and confident' },
      { id: 'dancerock', title: 'Quick Hands', line: 'Dance rock, sharp and driving.', sound: 'Modern dance rock, 128 BPM, C minor: a disco beat on live drums, a rubbery bass line, choppy angular guitars and a buzzing synth hook, stylish, urgent and built to move to' },
    ] },
  { id: 'latin', title: 'Latin', line: 'Brass, drums and sunshine.', plays: 'band',
    made: 'Modern Latin production of the mid-2020s: live percussion over a deep tight low end, bright, punchy, warm and clean, with the feel of a street party. Nothing that sounds like stock or corporate music.',
    songs: [
      { id: 'reggaeton', title: 'Red Clay', line: 'Reggaeton, warm and bouncing.', sound: 'Modern reggaeton instrumental, 94 BPM, A minor: a bouncing dembow beat, a deep round sub bass, warm plucked guitar chords and a catchy marimba-like synth hook, sun-warmed and confident' },
      { id: 'salsa', title: 'Fast Feet', line: 'Salsa, brass and piano.', sound: 'Modern salsa instrumental, 180 BPM, D minor: congas, timbales and cowbell, a syncopated piano montuno, a springing bass and punchy trumpet and trombone hooks, fiery and quick on its feet' },
      { id: 'samba', title: 'Full Swing', line: 'Samba drums, all joy.', sound: 'Modern samba with electronic weight, 132 BPM, G major: a full samba percussion section over a deep kick, cavaquinho strums, a bouncing bass and a whistled-sounding flute hook, a carnival in full flow' },
      { id: 'latinpop', title: 'Summer Tour', line: 'Latin pop, guitar and claps.', sound: 'Modern Latin pop instrumental, 106 BPM, B minor: rhythmic nylon guitar, hand claps, a smooth deep beat, a warm bass and a singing guitar hook that opens into a bright brass chorus, romantic and sunny' },
      { id: 'cumbia', title: 'Side to Side', line: 'Modern cumbia, swaying.', sound: 'Modern electronic cumbia, 100 BPM, E minor: a shuffling cumbia rhythm on guiro and hand drums, a fat bouncing bass, an accordion hook and a twanging guitar answer, swaying and mischievous' },
      { id: 'bailefunk', title: 'On Your Toes', line: 'Baile funk, lean and wild.', sound: 'Modern Brazilian baile funk instrumental, 131 BPM, F minor: the tamborzao drum pattern, sharp hand percussion, a booming sub bass and a short cheeky synth-horn hook, raw, lean and wild' },
    ] },
];
export const SONGS = /* @__PURE__ */ GENRES.flatMap((g) => g.songs.map((s) => ({ ...s, genre: g.id })));
export const genreOf = (id) => { const song = SONGS.find((s) => s.id === id); return song ? GENRES.find((g) => g.id === song.genre) : null; };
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
  const { made } = genreOf(id);
  const plain = `${sound}. Instrumental, no vocals. The full groove plays from the very first beat at full level: no intro, no build-up. It is continuous all the way through, with no breaks, stops, pauses or drops to silence. It ends on one resolved final chord exactly at the end, with no pause before it and no fade-out. ${made}`;
  const scored = score && way < 2 ? `${sound}. Instrumental only. ${scoreWords({ ...score, seconds: Math.round(seconds) })} ${made}` : plain;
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
