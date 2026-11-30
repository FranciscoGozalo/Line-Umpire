# The first test on a court

What to do with the first build and its update, and what to send back, so the ball finder can be tuned on your court.
Written on 29 November 2026. Nothing here has been tried on a real court yet: the logic is tested on simulated play,
and the ball finder has never seen a real ball.

## At home, before you go

1. Open Line Umpire, close it, and open it again. The first opening fetches the update; the second shows it. The
   first screen should now be upright, with Camera, Lines, Spoken Directions and Test Clips.
2. Set Up, Continue, then turn the phone on its side. **Aim should now show the camera's picture, moving smoothly.**
   The first version showed none (its camera view was given no size on iOS, which is put right). If the picture
   only changes about once a second, the live picture still isn't drawing and the app is showing stills instead: it
   works, but tell me, because then there is something else to find.
3. Pair the Bluetooth speaker in Settings › Bluetooth, then Play a Test Call on the Speaker step.
   Then, on the first screen, **Try It Here**: a made-up rally played through the real umpire. You'll hear "Out"
   through the speaker as it would come on court. Is it loud enough, and does it come quickly enough after the
   ball lands?
4. Under Test Clips, choose 5 Seconds: those clips are small enough to send.

## At the court

1. Mount the phone on the back fence behind the middle of the baseline, on its side, as high as you can reach
   (2.5 m or more is best), the front camera facing the court.
2. **Aim.** Level it, put the far baseline in the blue band, and check you can see all four corners of the court.
3. **Mark the court.** Drag the four circles onto the corners of the singles court and choose Find the Court. The
   green lines should sit on the painted lines. Screenshot this.
4. **Checks.** Test the Mount (give the fence a gentle shake). Screenshot this too: it says how high the phone is and
   how close its calls should be.
5. **Start Calling**, and play.

## What to try

- A few minutes of ordinary rallies, both of you hitting from the baseline. Calls are only made for a ball that has
  crossed the net.
- **Serves** (from the update that calls them, `docs/calls.md`, "Serves"), with a match set up, so the phone knows
  each serve's box: serve from both ends and both courts, some long, some wide and some over the centre line on
  purpose. Each should be "Fault", a good one nothing. Then a double fault: two faults on one point, and the point
  should go to the receiver, the chair calling the score. Then the same without a match: it tells the box from the
  ball's way in, and where it can't, it leaves the centre line alone. Also, between points: bounce the ball before
  serving, catch a toss and bounce it again, and send a ball over to the server: none of them should ever be called.
  Say what you saw; the session's calls keep, for each serve, the box it was judged against.
- Some balls sent long and wide on purpose, on both halves. Say out loud what you saw; compare with what it called.
- Tap **View** for a minute. Yellow rings are what it takes for a ball; the blue dots are the path it is following.
  Is the ring on the ball? Is it also on anything else (a yellow shirt, a line, the net tape)?
- Tap **Clip** three or four times during rallies, so each clip has a bounce or two in it.
- Give the fence a knock: it should pause and ask whether the court still lines up.
- Listen to the start of each "Out", most of all the first after a quiet spell. A Bluetooth speaker left in silence
  can go to sleep and swallow the start of the next sound. If "Out" comes clipped, say so: the next build keeps the
  speaker awake.

## What to send back

When you tap Stop, the calls of that session are kept under Test Clips.

1. **The calls** of each session (Share Calls): a small file with every bounce it judged, where it landed, by how
   much, and what it said. This is the most useful thing, and it is easy to send.
2. **A note or two** (Share Note) from clips recorded while calling: each holds the court it found and every spot
   the ball finder reported in each frame.
3. **The 5-second clips** themselves (Share Clip), if they will send: they show what the camera really saw.
4. **The two screenshots** (the court found, and Checks).
5. **What you saw:** which calls were right and wrong, whether far-side balls were followed at all, whether "Out" came
   quickly enough, and whether the screen could be read in daylight.

To send a file: Share, Save to Files, then attach it here in the chat.

## What I expect, honestly

- The court will be found well if the lines are painted and in the light: that part works on a single still.
- The ball finder is the weak part. It looks for a small yellow spot that has just moved. In good light on the near
  half it should follow the ball; on the far half the ball is a few pixels and it will often lose it. It will also be
  fooled by other moving yellow things. That is what the clips are for.
- So the first session is for finding out, not for umpiring a match.
