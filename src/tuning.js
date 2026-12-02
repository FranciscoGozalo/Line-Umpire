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

/* The ball network (docs/ball-net.md; a build that has it: 'ballNet'), the settings it calls with. Whether it calls
   at all is the person's choice: Neural Ball Finder on the first screen (settings.ballNet, remembered with the
   camera and the lines; off until turned on), shown only where the build has the network (0.3.0 on; 0.2.0 never
   hears of it, nor the browser preview unless its address asks: &net=). Off, nothing of it runs: the app calls
   exactly as it does without it. On, the camera and the umpire are given these, with any of the following where they
   should differ from the defaults:
   - for the camera (LineUmpireCameraView.swift): every 1 (judge one in this many of the frames it keeps, which are
     1/30 of a second apart: 4 frames at 120 a second, 8 at 240; spacing sets that gap in frames instead), perFrame 2
     (places looked at in each frame judged: the hand-made finder's spots, and where the network followed the ball
     to), follow true, history 8 (frames kept, about 3 MB each, so the umpire's asks still find them), crop 128 (or
     96: the network's square, in its pixels), ballPixels 4 (a crop is shrunk until the ball is about this many of
     them across), threshold 0.5 (its heatmap's cut-off), units 'all' ('cpu', 'cpuAndGPU', 'cpuAndNeuralEngine');
   - for the umpire (src/core/umpire.js BALL_NET_DEFAULTS): minConfidence 0.5, near 6 (pixels), within 0.04 and
     hold 0.25 (seconds), ask true, quiet 0.5 (seconds before a held bounce's frames from which no answer at all
     means the network has stopped answering; and, while it finds the ball, seconds of the finder's spots with no
     answer about any frame), finds true (the network's own spots are the ball, seen: the umpire follows the ball
     from both finders together; false: it only confirms the standard finder's bounces, as before 1 December 2026),
     wait 0.15 (seconds, at most, the track is followed behind the camera for the network's answers to arrive), drop
     0 (seconds either side of a frame the network judged within which a finder's spot where it looked and saw no
     ball is dropped: 0, that frame alone) and trust 0.12 (seconds since the network last saw the ball on a track
     within which the finder's spots may carry it on).
   With it on, the ball is followed from the network's spots and the standard finder's together (where the finder sees
   nothing, the far half mostly, the network's alone), the finder's spots the network looked at and found no ball in
   dropped (a yellow top), and a bounce is called only if the network saw the ball in the frames either side of it;
   any other is kept in the session's letGo with what the network did, and the status line on Calling says what each
   check costs (netMs). Until the network is ready, and should it fail or stop answering, the standard finder calls
   on its own (Calling.js says so once), and each session's calls file says which finder called (finder, ballNet).

   These are the ones docs/ball-net.md recommends for the first calls with it: every remembered frame judged (30 a
   second, the rate it learnt at, so every 4th frame at 120 a second), at two places (the finder's spot nearest the
   ball's path and where the network followed the ball to: about 60 predictions a second, 0.1 to 0.2 s of the Neural
   Engine's time each second, little heat), and a spot counted at confidence 0.5, the cut-off it was measured at (92.5%
   of the finder's spots that were the ball confirmed, 3.7% of those that weren't). null switches it off everywhere,
   whatever the switch says; on: false too. */
export const BALL_NET = { every: 1, perFrame: 2, minConfidence: 0.5 };

// The ball network's settings to call with: BALL_NET where the switch is on (settings.ballNet === true) and the build
// has the network (has: can('ballNet')); null otherwise, and then nothing of it runs.
export function ballNetFor(settings, has) {
  if (!has || !settings || settings.ballNet !== true) return null;
  return BALL_NET && typeof BALL_NET === 'object' && BALL_NET.on !== false ? BALL_NET : null;
}
