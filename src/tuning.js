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

/* The ball network (docs/ball-net.md; a build that has it: 'ballNet'). null: off, and nothing of it runs: the app
   calls exactly as it does without it. An object switches it on (on: false keeps it off), with any of these where
   they should differ from the defaults shown:
   - for the camera (LineUmpireCameraView.swift): every 1 (judge one in this many of the frames it keeps, which are
     1/30 of a second apart: 4 frames at 120 a second, 8 at 240; spacing sets that gap in frames instead), perFrame 2
     (places looked at in each frame judged: the hand-made finder's spots, and where the network followed the ball
     to), follow true, history 8 (frames kept, about 3 MB each, so the umpire's asks still find them), crop 128 (or
     96: the network's square, in its pixels), ballPixels 4 (a crop is shrunk until the ball is about this many of
     them across), threshold 0.5 (its heatmap's cut-off), units 'all' ('cpu', 'cpuAndGPU', 'cpuAndNeuralEngine');
   - for the umpire (src/core/umpire.js BALL_NET_DEFAULTS): minConfidence 0.5, near 6 (pixels), within 0.04 and
     hold 0.25 (seconds), ask true.
   With it on, a bounce is called only if the network saw the ball in the frames either side of it; any other is
   kept in the session's letGo with what the network did, and the status line on Calling says what each check costs
   (netMs). For example: { every: 1, perFrame: 2, minConfidence: 0.5 }. */
export const BALL_NET = null;
