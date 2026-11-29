/* Tuning that can arrive in an update, for a build whose native side takes it (the first build doesn't; the next
   one does: see FEATURES in modules/line-umpire-camera/index.js).

   FINDER: the ball finder's settings where they should differ from the ones built into the app. null leaves the
   built-in ones: tennis-ball yellow as the camera reports colour (cbMax 104, crMin 104, crMax 156, yMin 90), a
   change in brightness of 14 (motionMin) since 2 frames ago (lag), spots grown through all the yellow joined to
   what moved (grow 1; 0 is the first build's way), of up to 900 colour pixels (maxArea), and the 6 biggest spots
   a frame (keep). Set only the ones to change, from what the test clips show: tools/find-ball.mjs tries settings
   on a clip here first. */
export const FINDER = null;

// How heavy a test clip is, in megabits a second: lighter for the short clips that get sent.
export const CLIP_MEGABITS = { 5: 24, 30: 45 };

/* Keeping the Bluetooth speaker awake while calling (a build that can: 'speakerAwake'). A speaker left in silence
   goes to sleep and then swallows the start of the next sound, which for "Out" is most of the word. So a sound too
   quiet and too low to hear plays the whole time: level is how loud (0 to 0.05 of full; 0 is pure silence, which
   keeps the link open but may not keep every speaker awake), hz how low. null: don't. */
export const SPEAKER_AWAKE = { level: 0.002, hz: 20 };
