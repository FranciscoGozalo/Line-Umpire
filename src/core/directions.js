/* Spoken Directions in The Tennis Broker voice: the sentences the phone says as it talks you through setting up
   (Spoken Directions, on the first screen), each recorded twice (assets/voice/dir_*.wav, docs/calls.md, "The
   directions"). The court found and not found are the chair's own lines (calls.js CHAIR_LINES) and are not here; the
   court found with its far baseline not called (Aim, from 2 December 2026) is a direction.

   A direction is played by its words: the screens say them with sayWords (src/voice.js) exactly as they show them,
   and core/voice.js plays one of its takes where a recording says exactly those words, never the same take twice
   running, and the iPhone voice for anything else. So a sentence changed or added on a screen is said by the iPhone
   voice until it is recorded (test/directions.test.mjs fails until it is).

   Every sentence is recorded whole, never stitched from parts: the level's eight ("raise the left end a little")
   are eight recordings, one for each end and amount guide.js levelAdvice can give. */

// The words, exactly as the screens say them, and the name each one's recordings take (dir_aim_1.wav, dir_aim_2.wav).
export const DIRECTIONS = {
  // Aim (src/screens/Aim.js): the sentence, and the level while the phone is off level (guide.js levelAdvice)
  'Put the far baseline inside the marks. The phone finds the court by itself.': 'dir_aim',
  'Turn the phone on its side.': 'dir_side',
  'Level.': 'dir_level',
  'Turn it on the mount: raise the left end a touch.': 'dir_raise_left_touch',
  'Turn it on the mount: raise the left end a little.': 'dir_raise_left_little',
  'Turn it on the mount: raise the left end a fair bit.': 'dir_raise_left_fair',
  'Turn it on the mount: raise the left end a lot.': 'dir_raise_left_lot',
  'Turn it on the mount: raise the right end a touch.': 'dir_raise_right_touch',
  'Turn it on the mount: raise the right end a little.': 'dir_raise_right_little',
  'Turn it on the mount: raise the right end a fair bit.': 'dir_raise_right_fair',
  'Turn it on the mount: raise the right end a lot.': 'dir_raise_right_lot',
  // and a court found whose far baseline can't be called from where the phone is (guide.js farBaseline)
  'Court found, but the far baseline won’t be called from here: raise the phone, or tap Start Now.': 'dir_found_far',
  // Checks (src/screens/Checks.js): the mount's shake test
  'Give the fence a gentle shake, then let go.': 'dir_shake',
  'It moved. Aim it and mark the court again.': 'dir_mount_moved',
  'It wobbles. Tighten the mount, then test again.': 'dir_mount_wobbles',
  'Mount is solid.': 'dir_mount_solid',
  // Calling (src/screens/Calling.js): the demonstration, and a court kept from before
  'A made-up rally. This is how the calls will sound.': 'dir_demo',
  'Check the court still lines up.': 'dir_lines_up',
  'That’s the demonstration.': 'dir_demo_end',
};

// How many takes each direction has recorded.
export const DIRECTION_TAKES = 2;

// A take's recording: dir_aim_1 (takes are numbered from 1 in names, from 0 here).
export const directionClip = (id, take) => `${id}_${take + 1}`;

// The takes of a direction among these recordings, in order: ['dir_aim_1', 'dir_aim_2'].
export function directionTakes(id, names) {
  const have = new Set(names);
  const out = [];
  while (have.has(directionClip(id, out.length))) out.push(directionClip(id, out.length));
  return out;
}
