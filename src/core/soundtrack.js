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

// How each kind of story sounds, from its first bar to its last.
const ARC = {
  unfinished: 'It builds as if towards a finish and is left open: hopeful and unresolved.',
  retired: 'It is gentle and respectful, with no triumph in it.',
  escape: 'It is tense and close to the edge, holds its breath once near the end, then breaks into relief and joy.',
  comeback: 'It begins subdued and a little doubtful, turns halfway, and ends far brighter than it began.',
  rematch: 'It has an old score to settle: determined at first, and free by the end.',
  decider: 'It is taut and evenly balanced all the way, with nothing given until the last bars.',
  turnaround: 'It falls behind, gathers itself and surges back.',
  margins: 'It is poised and exact, with tension under a calm surface.',
  deceptive: 'It sounds easy on the surface, with a restless pulse underneath.',
  wall: 'It is steady and unshakeable: one strong pulse that nothing moves.',
  runaway: 'It is quick, light on its feet and sure of itself from the first bar.',
  control: 'It is assured and unhurried, and gathers towards one decisive passage.',
};
// How its narrator tells it (styles.js), as a way of scoring.
const TOLD = {
  trailer: 'Score it as a film trailer is scored: weight, space and slow-burning drama.',
  record: 'Score it as a documentary is scored: dignified and restrained.',
  wild: 'Score it as a nature film is scored: curious, airy and full of wonder.',
  dry: 'Keep a straight face: understated, and a little wry.',
  live: 'Score it as live sport is scored: bright, eager and quick on its feet.',
  tale: 'Score it as a storybook is scored: gentle, with a little magic.',
};
// What the music does as a line of each tone begins (story.js TONES). null: it carries on as it is.
const MOVE = {
  plain: null,
  building: 'build, bringing in more of the band and pushing forward',
  still: 'drop to just a soft pulse and one held note, as if holding a breath, and keep it playing',
  struck: 'one bold accent, then the full band',
  warm: 'open up, warmer and fuller',
  wry: 'a light, playful turn',
};
// How it starts, by the tone of the first line: at once, as a reel has no room for a slow start.
const START = {
  plain: 'stated simply', building: 'already leaning forward', still: 'kept spare', struck: 'boldly', warm: 'warmly', wry: 'with a light touch',
};
// The pages that are moments of their own, whatever is said over them.
const PAGE = {
  turn: { lead: 'the turning point', plain: 'a clear change of gear' },
  last: { lead: 'the last stretch', plain: 'everything climbs' },
};
const MOST = 6; // cues after the first: more than a short piece can follow

const toneOf = (scene) => { const line = scene.parts.find((p) => p.who === 'narrator' && p.tone); return line ? line.tone : 'plain'; };
const seconds = (ms) => Math.round(ms / 1000);

export function scoreOf(reel, plot, style) {
  const arc = ARC[plot.arc] ? plot.arc : 'control';
  const open = arc === 'unfinished';
  const gentle = arc === 'retired';
  const scenes = reel.scenes.filter((s) => s.id !== 'result');
  const first = scenes[0] || reel.scenes[0];
  const cues = [{ at: 0, does: `Start at once with the main theme, ${START[toneOf(first)]}, with the rhythm in from the first beat` }];
  let was = cues[0].does;
  for (const scene of scenes.slice(1)) {
    const tone = toneOf(scene);
    const page = PAGE[scene.id];
    const hushed = / held /.test(was);
    // quiet that follows quiet stays where it is, and grows; and whatever follows quiet is heard again
    const move = tone === 'still' && hushed ? 'hold it there, the pulse growing a little stronger' : MOVE[tone] || (page ? page.plain : hushed ? 'bring the theme and the rhythm back' : null);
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
    does: open ? 'gather as if towards a finish' : gentle ? 'settle: the theme once more, gently' : 'arrive: the main theme at its fullest',
  };
  return {
    seconds: seconds(reel.ms), about: ARC[arc], told: TOLD[style] || '',
    cues: cues.map(({ at, does }) => ({ at, does })), close,
    end: open ? 'End on an open chord that is left hanging' : gentle ? 'End softly on one warm chord' : 'End on one resolved final chord',
  };
}

// A moment in it, as ElevenLabs' guide writes them: in seconds, or as minutes and seconds all through where the piece is over a minute.
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const moment = (s, long) => (long > 60 ? clock(s) : `${s} seconds`);

export function scoreWords({ seconds: long, about, told, cues, close, end }) {
  return [
    `It is the score of a ${long}-second film that tells the story of a tennis match, and a narrator speaks over it: keep the melody simple and leave room for the voice.`,
    `${about}${told ? ` ${told}` : ''}`,
    'Play it as one piece, with one theme and one tempo, and follow the film.',
    `${cues[0].does}.`,
    ...cues.slice(1).map((c) => `At ${moment(c.at, long)}, ${c.does}.`),
    `At ${moment(close.at, long)}, ${close.does}.`,
    `${end} at ${moment(long, long)} exactly, with no fade-out.`,
    'Polished modern production, with real players and a wide, warm mix.',
  ].join(' ');
}
