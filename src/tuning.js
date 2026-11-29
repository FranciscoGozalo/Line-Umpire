/* Tuning that can arrive in an update, for a build whose native side takes it (the first build doesn't; the next
   one does: see FEATURES in modules/line-umpire-camera/index.js).

   FINDER: the ball finder's settings where they should differ from the ones built into the app. null leaves the
   built-in ones: tennis-ball yellow as the camera reports colour (cbMax 104, crMin 104, crMax 156, yMin 90), a
   change in brightness of 14 since two frames ago (motionMin), spots of up to 900 colour pixels (maxArea), and
   the 6 biggest spots a frame (keep). Set only the ones to change, from what the test clips show. */
export const FINDER = null;

// How heavy a test clip is, in megabits a second: lighter for the short clips that get sent.
export const CLIP_MEGABITS = { 5: 24, 30: 45 };
