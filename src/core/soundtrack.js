/* What a reel's music is asked to do under its story (Francisco, 27 December 2026: "The music prompts should use the text output to
   support the story, right now the music quality is very poor"). A song was asked for by its style alone, as one groove from its first beat
   to its last whatever the reel told, in words written for an older model of ElevenLabs'. Now it is scored to the reel it is for, as a
   band is briefed: the kind of story it is (story.js ARCS), how its narrator tells it (styles.js), and, at each page's own moment, what
   the line over that page does (story.js TONES): where it builds, where it holds its breath, where it lands.

     scoreOf(reel, plot, style)  { seconds, about, told, cues: [{ at (seconds), does }], close: { at, does }, end }
     scoreWords(score)           the same as it is asked of ElevenLabs, after a style's own sound (songs.js songRequest)

   Nothing of the match goes with it but its shape: no name, no score and none of the story's sentences. ElevenLabs' guide for its music
   asks for this: "Narrate the arrangement in order, the way you'd brief a band", with moments given in seconds
   (elevenlabs.io/docs/overview/capabilities/music/best-practices, read 28 December 2026). */

// How each kind of story sounds, from its first bar to its last. In a producer's words, not a film composer's: asked for as "the score of a
// film", with a main theme, held notes and real players, every style came out as background music for a film (Francisco, 30 December 2026:
// "not good at all; they should be modern").
const ARC = {
  unfinished: 'The energy climbs all the way and never quite resolves.',
  retired: 'It is stripped back and warm over a soft beat, with no triumph in it.',
  escape: 'It is tense and stripped back for most of the way, then everything opens up near the end.',
  comeback: 'It starts dark and stripped back, and is bright and wide open by the end.',
  rematch: 'It is dark and determined at first, and light by the end.',
  decider: 'It is taut: drums and bass hold steady, and the hook is held back until late.',
  turnaround: 'It thins out early, gathers itself and comes back harder.',
  margins: 'It is precise and restrained, with the tension in the bass.',
  deceptive: 'It is easy on top and restless underneath.',
  wall: 'It is one solid groove that nothing shakes.',
  runaway: 'It is all energy and confidence from the first beat.',
  control: 'It is assured and unhurried, with one big lift.',
};
// How its narrator tells it (styles.js), as a way of producing it.
const TOLD = {
  trailer: 'Give it weight and space, with a big low end.',
  record: 'Keep it cool and restrained.',
  wild: 'Make it airy and curious, with light percussion.',
  dry: 'Keep it deadpan and minimal.',
  live: 'Make it eager, loud and quick.',
  tale: 'Give it soft edges and a little sparkle.',
};
// What the music does as a line of each tone begins (story.js TONES). null: it carries on as it is.
const MOVE = {
  plain: null,
  building: 'open the filter and add drums, building towards a drop',
  still: 'break it down to the bass pulse and a filtered hook, and keep it moving',
  struck: 'drop into the full beat, with the bass at once',
  warm: 'open the chords out, wider and brighter',
  wry: 'strip it to the drums and one odd little sound',
};
// How it starts, by the tone of the first line: at once, as a reel has no room for a slow start.
const START = {
  plain: 'tight and clean', building: 'already pushing forward', still: 'kept lean', struck: 'hard', warm: 'warm and wide', wry: 'with a light touch',
};
// The pages that are moments of their own, whatever is said over them.
const PAGE = {
  turn: { lead: 'the turning point', plain: 'switch to a harder groove' },
  last: { lead: 'the last stretch', plain: 'everything climbs' },
};
const MOST = 4; // cues after the first: a build, a breakdown and a drop or two are as much as a track this short can follow

const toneOf = (scene) => { const line = scene.parts.find((p) => p.who === 'narrator' && p.tone); return line ? line.tone : 'plain'; };
const seconds = (ms) => Math.round(ms / 1000);

export function scoreOf(reel, plot, style) {
  const arc = ARC[plot.arc] ? plot.arc : 'control';
  const open = arc === 'unfinished';
  const gentle = arc === 'retired';
  const scenes = reel.scenes.filter((s) => s.id !== 'result');
  const first = scenes[0] || reel.scenes[0];
  const cues = [{ at: 0, does: `Start at once on the full groove, ${START[toneOf(first)]}, with the drums and the bass in from the first beat` }];
  let was = cues[0].does;
  for (const scene of scenes.slice(1)) {
    const tone = toneOf(scene);
    const page = PAGE[scene.id];
    const hushed = /^(the [a-z ]+: )?(break it down|hold it there)/.test(was);
    // quiet that follows quiet stays where it is, and grows; and whatever follows quiet is heard again
    const move = tone === 'still' && hushed ? 'hold it there, the pulse growing stronger' : MOVE[tone] || (page ? page.plain : hushed ? 'bring the full groove back' : null);
    const does = move && page ? `${page.lead}: ${move}` : move;
    if (!does || does === was) continue;
    cues.push({ at: seconds(scene.at), does, weight: page ? 3 : tone === 'still' || tone === 'struck' ? 2 : 1 });
    was = does;
  }
  // a short piece follows a few moves, not many: the lightest go first, the latest of them before the earliest
  while (cues.length - 1 > MOST) {
    const least = Math.min(...cues.slice(1).map((c) => c.weight));
    cues.splice(cues.map((c) => c.weight).lastIndexOf(least), 1);
  }
  const result = reel.scenes.find((s) => s.id === 'result');
  const close = {
    at: seconds(result ? result.at : reel.end),
    does: open ? 'build as if towards a drop' : gentle ? 'settle: the hook once more, gently' : 'the final drop: the hook at its fullest',
  };
  return {
    seconds: seconds(reel.ms), about: ARC[arc], told: TOLD[style] || '',
    cues: cues.map(({ at, does }) => ({ at, does })), close,
    end: open ? 'End on an open chord that is left hanging' : gentle ? 'End softly on one warm chord' : 'End on one clean, resolved final hit',
  };
}

// A moment in it, as ElevenLabs' guide writes them: in seconds, or as minutes and seconds all through where the piece is over a minute.
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const moment = (s, long) => (long > 60 ? clock(s) : `${s} seconds`);

export function scoreWords({ seconds: long, about, told, cues, close, end }) {
  return [
    `A ${long}-second track for a short sports video, and someone speaks over it: keep the hook short and rhythmic, and the middle clear for the voice.`,
    `${about}${told ? ` ${told}` : ''}`,
    'One track, one hook, one tempo.',
    `${cues[0].does}.`,
    ...cues.slice(1).map((c) => `At ${moment(c.at, long)}, ${c.does}.`),
    `At ${moment(close.at, long)}, ${close.does}.`,
    `${end} at ${moment(long, long)} exactly, with no fade-out.`,
  ].join(' ');
}
