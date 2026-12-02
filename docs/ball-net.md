# A neural network for the ball

Written on 30 November 2026, after Francisco asked to "use the best neural network available to reliably make the
calls". This is the survey, the choice, what the chosen network did on real tennis, and what is ready for the next
native build. **It is wired into 0.3.0 (the branch `native`), and off until Francisco turns it on:** the app finds
the ball with the hand-made finder, and the build that carries the network changes nothing until Neural Ball Finder,
a switch on the first screen, is turned on (below, "In the next build" and "The switch"). Since 1 December 2026, with
it on, the network finds the ball itself as well as confirming each call (below, "The network finds the ball too"):
on a real clip from behind the baseline it found 7 of 8 bounces, all called in, where the standard finder found none.

## In short

- **The network: WASB** (Tarashima et al., BMVC 2023), with the tennis weights its authors published under the MIT
  licence. Of the networks with tennis weights anyone can download and a tennis score published, it is the most
  accurate, and it is small: 1.48 million weights, **2.7 MB** as Core ML in float16, shipped as one model a size
  (`modules/line-umpire-camera/ios/BallNet/`: BallNet128, BallNet96 and BallNet288x512 `.mlpackage`, 8 MB together).
- **It does what it was made for:** on broadcast tennis it scores F1 94.1% here, the paper's 94.0%.
- **From the back fence of amateur courts** (public clips, about 430 frames with the ball in flight), the network on
  the whole picture, as it was trained, found 67% of them, but only 46% on the far half. Aimed where the ball should
  be and shown it at the size it learnt, it finds it **96%** of the time (far half 97%), and **following a ball on its
  own** it stayed on it in 93% of steps (far half 95%), a median 1.3 pixels out. The app's hand-made finder, on the
  same frames, found 29% (far half 1%).
- **It rarely sees a ball that isn't there.** Of 1,834 spots the hand-made finder took for the ball that weren't (a
  headband, shirts, rackets, specks), the network passed 67, and every one of the 48 looked at was a real ball in
  flight on the next court; on the 280 spots that were the ball it agreed 92.5% of the time. That matters most: a
  wrong "Out" is worse than a missed one.
- **It is not a line judge yet.** It learnt from television, has never seen an iPhone's picture at 120 frames a
  second, and the public clips are few; what it gives is the ball's place in a frame, not a call. So its first use is
  a **second opinion and a follower**: the hand-made finder proposes, the network confirms the ball (and drops the
  shirts, rackets and specks), follows it into the far half where the finder loses it, and the umpire holds back any
  call whose bounce the network did not confirm. Since 1 December 2026 the umpire follows the ball from the network's
  spots as well as the finder's ("The network finds the ball too"). Small crops cost an estimated 1 to 3 ms each on the Neural Engine, so
  a crop or two for every fourth frame is cheap; the whole picture every frame is not possible.
- **To make it reliable on his court it needs training on his court:** about 20 minutes of rallies from the fence in
  his own Test Clips, labelled mostly by machine, and a few hours on a rented GPU (below).

## What exists

| Network | Trained on | Accuracy reported | Size | Weights | Licence |
| --- | --- | --- | --- | --- | --- |
| TrackNet (Huang et al., 2019) | Broadcast tennis (10 matches, 19,835 frames, 1280 × 720, 30 fps) | F1 98.5% on one match; 84.3% in 10-fold cross-validation | about 11 M weights | Keras (authors); PyTorch re-implementation (yastrebksv/TrackNet) | Authors' code: none stated; re-implementation: none stated |
| TrackNetV2 (Sun et al., 2020) | Broadcast badminton; re-trained on the tennis set by WASB's authors | Tennis F1 89.4% (WASB's measure, 4 px) | 11.3 M, 112 billion multiply-adds a 512 × 288 frame | Tennis weights in WASB's model zoo | MIT (WASB's re-implementation) |
| TrackNetV3 (Chen & Wang, 2023) | Badminton only (shuttlecock) | 97.5% accuracy on shuttlecock | V2's size, plus a rectifying network | Badminton only | MIT |
| TrackNetV4 (Raj et al., ICASSP 2025) | TrackNet tennis set, badminton, and a new tennis set | Tennis F1 97.5% (its own protocol) | V2 or V3 plus a motion-attention layer | **Not published** (the links are empty) | Code MIT; its new dataset research-only |
| TrackNetV5 (preprint, 2025–26) | Badminton (TrackNetV2 set) | F1 98.6% | V4 + 3.7% | **No code or weights** | — |
| TOTNet (Xu et al., 2025) | Tennis (WASB's split), badminton, table tennis | Occlusion-aware; tennis numbers only in plots | 3-D convolutions, 5 frames | A weights folder in the repository (not tried) | MIT |
| MonoTrack (Liu & Wang, 2022) | Badminton; re-trained on tennis by WASB's authors | Tennis F1 92.1% | 2.9 M, 26 billion | WASB's model zoo | MIT |
| **WASB** (Tarashima et al., BMVC 2023) | TrackNet tennis set (7 matches to train, 3 to test) | **Tennis F1 94.0%** (95.6% looking at each frame three times) | **1.5 M, 28 billion** a 512 × 288 frame | **Published, for tennis and four other sports** | **MIT** |
| YOLO tennis-ball detectors (for example CourtSide CV v0.1, YOLO11n; abdullahtarek/tennis_analysis, YOLOv5) | A few hundred still pictures (Roboflow) | None for small balls; single-frame detectors do far worse on small fast balls (DeepBall 47%, YOLOv7 58% in the papers above) | 2–9 M | Yes | Ultralytics' YOLO code is AGPL-3.0, so its weights are usually treated as AGPL too |
| Apple Vision's trajectory detection (`VNDetectTrajectoriesRequest`) | Apple's own | Not published | Built into iOS 14 and later | Nothing to ship | Apple's |
| SwingVision, In/Out, PlaySight, Hawk-Eye | Their own | Not published | — | **Closed** | Commercial |

Public footage from where Francisco's phone sits is scarce. A study of October 2026 ("Can Event Detectors Leave the
Broadcast Camera? Evidence from Tennis", arXiv 2610.38042) found networks trained on broadcast tennis "nearly silent
on phone and court-level footage" for bounces (F1 0.13), which is the warning this document takes seriously.

### Why WASB

- **The best published tennis ball finder anyone can use.** TrackNetV4 and V5 claim more, but have no weights to
  download; TrackNetV3 is for shuttlecocks only.
- **Three frames, not one.** It sees the ball move, which is what finds a ball two or three pixels across; detectors
  that look at one picture (the YOLO family) don't.
- **Small, and made of what the Neural Engine does best:** 59 convolutions, ReLU, additions, nearest-neighbour
  upsampling, one sigmoid. Fully convolutional, so it can look at a small crop at the camera's own pixels as well as
  at the whole picture.
- **MIT licence** for the code and the weights: free to use and change in his app, sold or not, as long as the
  licence's notice goes with it (`BallNet/LICENSE-WASB.txt`). The weights were trained on broadcast footage (the
  TrackNet set), as every published tennis model's were.

## The model in the app

`tools/ball-net/convert.py` builds WASB's network from its own code (`hrnet_wasb.py`, `wasb.yaml`, unchanged), loads
the published weights (checked by their SHA-256), puts the input's normalisation and the final sigmoid inside the
model, and converts it with coremltools 9.0 to an ML Program in float16, for iOS 16 and later:

- **In** `frames`: 1 × 9 × H × W, three frames oldest first, each red, green and blue from 0 to 1.
- **Out** `heatmaps`: 1 × 3 × H × W, for each frame the chance that the ball's centre is at each pixel.
- **Sizes**: one model each, its size fixed: `BallNet128` and `BallNet96` (crops), `BallNet288x512` (the whole
  picture shrunk, as WASB was trained). The first version was one model offering the three sizes (Core ML's
  "enumerated shapes"); on GitHub's Macs (macOS 26.7.2) its first prediction trapped inside Core ML's CPU engine
  (BNNS), with every choice of processor. Converting it five other ways showed why (`tools/ball-net/variants.py`, the
  workflow's variants job): every model offering several sizes trapped, at every size, in float16 or float32, for
  iOS 16 or iOS 18, with float16 or float32 in and out, while a model of one fixed size ran. The iPhone runs the same
  engine for whatever the Neural Engine doesn't take, so the app ships one model a size.

It learnt from frames 1/30 of a second apart, so at 120 frames a second it is shown every fourth frame.

## What it did here

### The same answers as the original

- The traced model gives exactly the original's answers; an ONNX copy (used for the measurements below) differs by
  under 1 in 10 million.
- Run in float16, as Core ML runs it, the heatmaps move by at most 0.004 and every spot stays within 0.01 pixel.
- The Mac check's own script was run here with onnxruntime standing in for Core ML, to prove the script itself: every
  spot matched.
- **Core ML itself can only run on a Mac.** `.github/workflows/ball-net.yml` (Actions > Ball net > Run workflow, by
  hand) compiles the model with Apple's compiler, runs it with every choice of processor on three test frames,
  compares it with the original's answers (`tools/ball-net/testdata`), runs the app's own `BallNet.swift` on the same
  frames, and type-checks it against the iPhone's SDK. It is ready and has not been run.

### Broadcast tennis (the test it was made for)

The TrackNet set's three test matches (5,675 frames, 1280 × 720), scored as the paper scores it (a ball found if
within 4 pixels): **F1 94.1%** (precision 95.5%, recall 92.7%), the paper's 94.0% reproduced; median error 1.4 pixels.
So the network, the weights and the way frames are given to it are right.

### Amateur courts, filmed from the back fence

The nearest public footage to Francisco's: **yonggest/tennis-track-26** on Hugging Face (published April 2026), phones
on the back fence behind the baseline of amateur courts (indoor, covered and floodlit), filming doubles in 4K or 1080p
at 60 frames a second, with the ball boxed in each frame by hand. Its licence isn't stated, so it was only measured on
here. Used: a rally (761 frames) and three runs of serves from the far end (940 frames), brought to 1920 × 1080 as the
app's camera gives it, frames 1/30 of a second apart as the network learnt. Of those, **about 430 frames have the ball
in flight** (moving at least 3 pixels a frame); the rest are a ball held, bounced before a serve, or lying still,
which the network ignores by design (it looks for movement). "Far" is a ball under 5 pixels across in the frame (the
far half of the court), "near" 8 or more. Found means within 4 pixels.

| On the balls in flight | Found | Far | Middle | Near | False |
| --- | --- | --- | --- | --- | --- |
| The app's hand-made finder (its biggest spot) | 28.6% | 1.4% | 33.5% | 54.2% | 1.4 spots a frame that aren't the ball |
| The network on the whole picture, 512 × 288 (as trained) | 67.4% | 46.1% | 75.4% | 81.4% | 0.16 spots a frame away from the ball (some on the next court) |
| The network on one crop aimed near the ball (up to 40 of its pixels off), shown at about 4 pixels | 96.2% | 97.0% | 96.3% | 95.2% | 8 in 762 crops elsewhere (not looked at by eye) |
| The network following the ball, aimed from its own last two finds | 93.3% | 94.6% | 96.2% | 87.9% | 2.1% of steps somewhere else, all near |

What these say:

- **The hand-made finder, as it is, sees few of these balls**, and almost never a far one; its colours were set for
  the iPhone's camera, not these phones', so this is only a rough comparison, but its weakness on the far half is the
  one the README warns of.
- **The network on the whole picture, as it was trained, finds the far ball less than half the time**: shrunk to
  512 × 288, a ball 3 pixels across becomes less than one.
- **Aimed at the right place and shown the ball at about 4 of its pixels, it finds it almost every time, far ones
  included**: a crop at the camera's own pixels for a far ball, a wider patch shrunk for a near one. A sweep of crop
  sizes (`scale_sweep.py`) put the ball's best size at 2.5 to 5 network pixels (97% found), falling to 70% under 1.5
  and 27% over 10; hence `ballPixels` 4 in `BallNet.swift`.
- **It can follow a ball it has been shown** (`follow.py`): started from the ball's true place at the start of each
  flight, and then looking only at one crop every 1/30 of a second, aimed straight on from its own last two finds, it
  stayed on the ball in **94.6% of steps on the far half and 96.2% in the middle (never somewhere else), 87.9% near**
  (193 steps; a near ball, 10 to 20 pixels across, counted as found within its own radius, since its hand-drawn box
  and the network's centre can differ by 5 pixels on a blurred ball). Where it found the ball, it was a median 1.3
  pixels from the hand-made box, 90% within 2.8 pixels: at the far baseline a pixel is about 2.5 cm.
- **As a second opinion** (`second_opinion.py`), each of the finder's spots looked at as `BallNet.check` would: of the
  280 spots that were the ball, it confirmed **92.5%** (94.2% of those in flight); of the **1,834 that weren't** (a
  yellow headband, shirts, rackets, specks, lights), it said "ball" at 67 (3.7%), all in the floodlit venue's two
  clips, and **every one of the 48 looked at by eye was a real ball in flight on the next court**, which nobody had
  boxed. In crops at random places away from the ball it said "ball" 8 times in 762 (those weren't looked at). In what
  was looked at, it took nothing for a ball that wasn't one; keeping to its own court is the umpire's job, which it
  already does (it looks only around the court found, and wants a ball that crossed the net).

Two things to keep in mind. The clips are few (one rally and three runs of serves, at three venues) and none is an
iPhone at 120 frames a second, whose picture is sharper in motion; and "found" is a ball's position in a frame, not a
call: how many lines this would call right is for Francisco's own clips to show.

A public clip from behind the baseline, run through the tool meant for his Test Clips (`on_clip.py`, clip OST01 of the
CC BY set below, a serve on clay): the hand-made finder reported 236 spots in the 41 frames judged (the yellow strings
of the server's racket, specks on the clay, and the ball); the network confirmed 40, one a frame, all on the ball's
path, and looking at the racket's spot it pointed at the ball in the air above it instead.

### Cost and speed

| What it looks at | Multiply-adds | Here (4 CPU cores, onnxruntime) | Estimated on an iPhone 15 or 16's Neural Engine |
| --- | --- | --- | --- |
| A 96 × 96 crop | 1.8 billion | about 17 ms | 1 to 2 ms |
| A 128 × 128 crop | 3.1 billion | 29 ms | 1.5 to 3 ms |
| The whole picture at 512 × 288 | 28 billion | 300 ms | 15 to 30 ms |
| The whole picture at 960 × 544 | 100 billion | 0.9 s | 50 to 100 ms |
| The whole picture at 1920 × 1088 | 400 billion | about 4 s | a fifth of a second or more |

The reasoning: the Neural Engine of an A17 Pro or A18 is rated at 35 trillion operations a second, counting 8-bit
ones; in float16, as this model runs, about half that. Small networks reach a fraction of it: published nano-size
detectors (YOLO's smallest, 4 to 9 billion operations) take about 1.5 to 3 ms on it, so 2 to 4 trillion multiply-adds
a second is what to expect. WASB does most of its work at the full size of what it is given, in layers 16 to 128
channels wide, which the Neural Engine runs less well than wide ones, and at 512 × 288 its largest layer (128
channels, 38 MB in float16) can't stay on the chip; hence the wide ranges. Older iPhones (A14, A15) would take about
twice as long. GitHub's Macs are virtual machines that can't reach the Neural Engine, so the workflow's times are most
likely a Mac's CPU; the phone's own `lastMs` will say.

At 120 frames a second a frame lasts 8.3 ms. So:

- **The whole picture every frame is out of reach** (two to four frames' time each), and pointless for the far half,
  where the ball shrinks to under a pixel.
- **Crops are cheap.** Judging every fourth frame (30 a second, the rate it learnt at) with two 128 × 128 crops is
  about 60 predictions a second: 0.1 to 0.2 s of the Neural Engine's time each second. Every frame, with two crops,
  would be 0.4 to 0.7 s: possible, but the phone on a fence in the sun has heat to think about, so the first build
  should judge every fourth frame and the frames around each bounce.
- Getting the pixels ready is the CPU's: three frames' worth of colour conversion in plain Swift, well under a
  millisecond for a crop at the camera's own pixels, an estimated 1 to 3 ms for a shrunk one (sampled between pixels);
  Accelerate's vImage could make that faster if the phone's own timings ask for it.

## How it would be used

`modules/line-umpire-camera/ios/BallNet.swift`, a class on its own, called by the camera view only while Neural Ball
Finder is on (below):

- `BallNet()` finds each model (`BallNet128.mlmodelc` if Xcode compiled it, else `BallNet128.mlpackage`, and so on) in
  the app's bundles (`BallNet(modelFolder:)` points it at a folder instead); `load()` compiles each package at first
  use (`MLModel.compileModel(at:)`, seconds, once), keeps the compiled copies in Application Support under the
  models' version, and loads them, all in the background. A size whose model isn't there is not offered.
- `remember(pixelBuffer, time:)` for every camera frame while calling: a copy of the frame (no camera buffer is held),
  the last `history` kept (at least 2 × spacing + 1).
- `check(around: [(u, v, across)])` for the frame `spacing` frames back: a 128 × 128 crop around each point, shrunk so
  a ball there would be about four network pixels across (`across` comes from the court's geometry, which the umpire
  already uses to judge a ball's size), all crops in one batch; for each, the spots found and where.
- `lookAtWholePicture()`: the frame shrunk to 512 × 288.
- `configure([...])` takes the settings from JavaScript (spacing, history, crop, ballPixels, threshold, processors).
- `check(around:at:)` judges the frame remembered at a given camera time, wherever it now is among those kept, and
  `forget()` lets go of every frame kept (calling paused, or the camera changed).

All of it runs on a queue of its own: the camera's queue only copies frames.

**Before anything depends on it:** Actions > Ball net passes (it has not been run), and his first Test Clips from the
court are run through `tools/ball-net/eval/on_clip.py` here (the hand-made finder's spots from
`node tools/find-ball.mjs clip.mov --out seen.json`, each judged by the network as the phone would), to see on his own
court how many of the finder's spots it confirms and whether they are the ball.

### In the next build (0.3.0, wired on `native`, off until switched on)

1. **The models ship with the camera's pod.** `LineUmpireCamera.podspec` links Core ML and has
   `s.resource_bundles = { 'LineUmpireBallNet' => ['BallNet/*.mlpackage', 'BallNet/LICENSE-WASB.txt'] }`.
   CocoaPods makes a bundle target of it (`LineUmpireCamera-LineUmpireBallNet`, each package in its Copy Bundle
   Resources as a folder), the camera's pod depends on it, and the app's "[CP] Copy Pods Resources" step copies
   `LineUmpireBallNet.bundle` into the app (seen with CocoaPods 1.17 installing the pod on its own, 30 November 2026).
   `BallNet.swift` looks in that bundle for each model, `BallNet128.mlmodelc` (if Xcode compiled the package on the
   way), else `BallNet128.mlpackage`, which the phone compiles once at first use. Without them, `load()` ends in
   `failed`.
2. **The switch:** Neural Ball Finder on the first screen (below, "The switch"), shown only on a build whose
   `FEATURES` include `ballNet` (0.3.0 on; 0.2.0 never hears of it). `src/tuning.js` `BALL_NET` keeps the settings it
   calls with, `{ every: 1, perFrame: 2, minConfidence: 0.5 }`; its settings, and their defaults, are set out there.
3. **The camera** (`LineUmpireCameraView.swift`, the `ballNet` prop) keeps a `BallNet` while it is on. While calling,
   one frame in `spacing` (4 at 120 a second, 8 at 240: 1/30 of a second apart) is remembered, 8 kept (about 24 MB),
   and the one before the newest is judged, on a queue of its own (a check still running when the next is due is
   skipped, never waited for): around the hand-made finder's spots in that frame, nearest the ball's path first, and,
   once the network has the ball, where it should be by then (straight on from its last two finds), so it follows
   the ball where the finder loses it; `perFrame` places in all. The umpire's asks (`ballNetLook`) have the frames
   around a bounce judged too. The answers go to JavaScript with the next frames, as `net` beside `frames` (unchanged):
   for each frame judged, `{ t, looked: [[x0, y0, side]], spots: [[u, v, confidence]], ball, asked }`. The status
   adds `netState`, `netMs` (each check, its pixels and Core ML, averaged over the last second), `netCoreMs`,
   `netChecks` and `netSkipped`; Calling's line shows "net 2.1 ms", and its badge "Calling · Neural".
4. **The umpire** (`src/core/umpire.js`, `opts.ballNet`) holds each call until the network has judged the frames
   either side of the bounce (within the stretch its two curves were fitted on, at least 0.04 s), and asks the camera
   to judge them where its curves put the ball. The call goes out once a spot of the network's (confidence 0.5 or more)
   lies within 6 pixels, or the ball's own size, of where the curves put it, before the bounce and after it; one not
   confirmed within 0.25 s is not called and is kept in the session's `letGo` with what the network did ("the ball
   network did not see the ball after the bounce", with `before` and `after`: seen, not seen or not looked). Bounces
   that are not calls (serves, second bounces) go on as before. It holds calls only while the network is working:
   from when the camera's status says `ready` (Calling tells it, `netReady`), and not once it has failed, nor while it
   has stopped answering (not a word from it about any frame from 0.5 s before a held bounce's to the end of its
   hold: `quiet`); otherwise the standard finder calls at once, and calls held as it stops are made then, not lost
   (each change kept in `netChanges`). Switched off, it is exactly as it was (`test/ball-net.test.mjs` plays
   simulated points through it every way, with made-up answers from the network). Since 1 December 2026 it also
   follows the ball from the network's spots (below, "The network finds the ball too").
5. **Test Clips' notes** keep the network's answers beside the finder's (`ballNet`), so the two can be compared on
   his court before anything depends on them.

Not checked here (no Mac, no iPhone): that the Swift compiles (its syntax was parsed and the new code type-checked
against stand-ins for Apple's types; the simulator workflow builds it), what Xcode does with the packages in the
bundle (compiled or copied: either is found), and anything at 120 frames a second on a phone. Actions > Ball net
(Core ML on a Mac) has still not been run: a model that fails to load, or predictions Core ML refuses, leave the
standard finder calling (below), but a crash inside Core ML itself would close the app, and nothing in JavaScript
can catch that. Turned off again, nothing of the network runs.

### The switch

Francisco, 30 November 2026: "focus on the functionalities". The hand-made finder found 29% of the balls on public
clips from a back fence (1% on the far half); the network, aimed where the ball should be, 96% (far half 97%). It has
never seen an iPhone's picture, so the way to know is to call with it at the court and compare. So it is a choice
the person makes, as the camera and the lines are, and nothing more is shipped to make it: a JavaScript update to
0.3.0, nothing native.

- **Where:** the first screen, its own card under Lines, beside the other choices that shape calling (the camera, the
  lines) and before Spoken Directions: "Neural Ball Finder", a switch, with one sentence under it, "A new neural
  network checks each ball before it's called: compare its sessions with the standard finder's." Not on Checks,
  which holds how close the calls should be: when Aim finds the court by itself, calling starts without Checks, so a
  switch there could be missed. It is in the page, never the strip of a closed, upright iPhone Duo (`src/ui/strip.js`:
  the strip's room is fixed). VoiceOver reads it by its name, on or off.
- **Only where the build has it:** shown, and given to the camera and the umpire, only where `can('ballNet')` (0.3.0
  yes; 0.2.0 no, and its first screen is exactly as it was). The browser preview shows it with `&net=off|on|loading|
  failed` in its address (the stand-in camera then says it has `ballNet`, and reports the network as asked).
- **Remembered** with the first screen's other choices (`settings.ballNet` in `line-umpire.json`, `src/store.js`),
  **off by default**: only `true` turns it on, and settings kept before the switch read as off.
- **What it gives:** `src/tuning.js` `ballNetFor(settings, can('ballNet'))` is `BALL_NET` or null. App.js gives the
  camera `{ ...BALL_NET, on: true }` only while it is on (no prop at all while off, as before); Calling gives the
  umpire `ballNet` (never for Try It Here). The settings, `{ every: 1, perFrame: 2, minConfidence: 0.5 }`, are this
  document's: every remembered frame judged (30 a second, the rate it learnt at: every 4th frame at 120 a second), at
  two places (the finder's spot nearest the ball's path, and where the network followed the ball to): about 60
  predictions a second, 0.1 to 0.2 s of the Neural Engine's time each second; and a spot counted at confidence 0.5,
  the cut-off it was measured at (92.5% of the finder's spots that were the ball confirmed, 3.7% of those that
  weren't). The rest are the defaults (`crop` 128, `ballPixels` 4, `hold` 0.25 s, the umpire asking about each bounce).
- **While calling:** the badge over the picture reads "Calling · Neural" while the network confirms the calls (VoiceOver:
  "Calling with the neural ball finder"), and "Calling" while the standard finder calls; the status line after it
  shows "net 2.1 ms" (or "net loading", "net failed", "net not answering"), where it has room (not beside a match's
  score: the badge says it there).
- **If it doesn't work:** what happened before this switch, with `BALL_NET` set: the umpire held every call for the
  network, and a network that failed to load, or never answered (Core ML refusing), had every call let go after
  0.25 s, kept only in the session's `letGo`: calling went silent. Now the camera's `netState` decides: while it is
  `loading` (the models are compiled once, at first use, taking seconds: usually during Aim) the standard finder
  calls; `ready`, the network confirms each call; `failed: …`, the standard finder carries on and a calm line says so
  once, over the picture, "The neural ball finder couldn't start, so the standard finder is calling." And should a
  network that says it is ready give no answer at all around a held call, the umpire takes it as having stopped
  answering: that call and any held with it are made at once, the standard finder calls until the network answers
  again, and the line says "The neural ball finder stopped answering, so the standard finder is calling." No call is
  held back for longer than the 0.25 s hold. A network that answers, and doesn't see the ball, still lets the call go
  (kept in `letGo` with why), as designed: that is a judgement, not a failure.
- **Each session says which finder called it:** its calls file has `finder`, `'neural'` where it was on and the
  network was ready for at least part of the session (each call it confirmed has `net`; any other was the standard
  finder's), else `'standard'`; with it on, also `ballNet: { settings, state, changes }` (the camera's last
  `netState`, and each time the standard finder took over or the network came back, with the camera's time and why:
  `src/core/finder.js` `sessionFinder`). Files from before have neither, and read as the standard finder. Sessions
  shows "Neural ball finder" under the session's row, beside its totals; the standard finder's sessions look as they
  always have. So two sessions on the same court, one each way, can be put side by side: how many calls, how
  many let go (`letGo`), and from his Test Clips which were right.
- **The Apple Watch and the second phone** are given nothing new: they show the calls as they come, whichever finder
  made them.
- **Proof:** `test/net-switch.test.mjs` (the switch: off by default, remembered, ignored without `ballNet`, the
  settings given only when on; which finder is calling; the session's record, older files as standard) and
  `test/ball-net.test.mjs` (the umpire never ready, ready part way, failing with calls held, going quiet and coming
  back); `node tools/preview.mjs --only neural` photographs each state.

### The network finds the ball too (1 December 2026)

Francisco's first clip from behind the baseline was run through the app's own code: 16.5 s of a rally filmed by
another app on an iPhone at 60 frames a second, with the 0.5× lens, 1.8 m up and 6.2 m behind the baseline; 8
bounces, all in, checked by hand. The standard finder found none of the 8, and called one "Out" on the yellow top of
the player at the phone's end (nearly all its false spots, 4.3 a frame, were on it). With the switch on as it was
built, the network only confirmed the standard finder's bounces: no wrong "Out", but still none of the 8, as the
umpire followed only the finder's spots. Run as the app runs it (crops 1/30 of a second apart, where the finder's
spots were and where it followed the ball to), the network found the ball in 78% of the frames with it in flight near
the phone and 79% far, with 0.05 false spots a frame; the finder 72% near (49% as its biggest spot) and 23% far.
Francisco: "Yes", to letting the network find the ball itself while the switch is on.

**How** (`src/core/umpire.js`, `ballNet.finds`, on with the switch; JavaScript only):

- **The track is timed observations, from either finder.** A spot of the network's (confidence 0.5 or more) is the
  ball, seen, at its frame's time, with the size of the standard finder's spot under it where there is one. Its
  answers arrive a few frames after the frames they are about, so the umpire follows the track that much behind the
  camera: as far as the longest an answer has lately taken (`wait`, 0.15 s, at most; about 0.05 s on the phone),
  every frame in order. Where the standard finder sees nothing (the far half, mostly) the network's spots, 30 a
  second, carry the track alone.
- **The standard finder's spots** are kept where the network confirms them or hasn't looked, and dropped where it
  looked, in that frame, and saw no ball there (`drop`: a few frames either side as well dropped the ball too, as the
  network misses some balls and the ball moves into a square it looked at a moment before). They carry a track on
  only while the network has seen the ball on it within the last `trust` (0.12 s); a track is begun only from a spot
  of the network's, and one it hasn't lately seen the ball on is begun again from a ball it sees out of the track's
  reach. So a yellow top, which the network looks at (the camera looks where the finder's spots are) and never takes
  for a ball, can't make a track of its own.
- **Both rates together.** The finder's spots come every frame (120 a second on the phone), the network's 30. The
  stretch of flight fitted around a moment is made long enough to hold as many of the track's spots as it would at
  the camera's own rate (on the far half, 10 before and 6 after a bounce: a third and a fifth of a second where the
  network alone carries it), every moment is looked at once and in order, the bounce is looked for within its
  track's own spacing, and nothing else is looked for until the stretch after it has passed. Where the finder carries
  the track at the camera's rate, all of this is as it was.
- **As before:** a call goes out only once the network has seen the ball either side of its bounce, and the umpire
  asks the camera to look at the frames around each bounce it holds, to fill in those frames. Until the network is
  ready, once it has failed, and while it says nothing (now also: the finder has had spots for half a second and the
  network not a word about any frame), the standard finder calls alone, exactly as with the switch off; a network
  that hasn't answered yet only confirms. `finds: false` gives the second opinion alone, as it was.

**On the clip** (`docs/calls.md` has the racket hit; "as the app runs it": the network's crops 1/30 of a second apart
where the finder's spots were and where it followed the ball to, and the umpire's asks answered, asked again until it
asked nothing new):

| | Before | Now |
| --- | --- | --- |
| Switch off: the standard finder alone | 0 of 8 found; 1 wrong "Out" (on the yellow top) | the same |
| Switch on, the network as the app runs it | 0 of 8 found; no wrong "Out" | **7 of 8 found, all called in; no wrong "Out"** |
| Switch on, the network on every frame (the whole picture and the court's band at the camera's pixels: not how the app runs it) | 0 of 8 found; no wrong "Out" | 7 of 8, all called in; no wrong "Out" |
| The network's spots as the only finder, switch off (a test) | 8 of 8 called in; 1 wrong "Out" (a forehand at the phone's end, 89 cm) | 8 of 8 called in; no wrong "Out" |

As the app runs it, the near half's four were placed 1, 6, 11 and 20 cm from where they were checked by hand, the far
half's three 4, 53 and 94 cm (a pixel up the picture there is 30 to 50 cm). The one not found, on the far half, was in
no crop the camera looked at: its follower, which follows straight on, had lost the ball a third of a second before as
it curved away, and the finder had nothing there for it to look at. On every frame, the one lost was to a ball on the
next court that the network followed for a while.

**On the simulator** (`test/helpers/net-play.mjs`: a made-up network looking as the camera does, where the finder's
spots are and where it followed the ball to, 30 times a second, seeing the ball in 85% of the squares it is in, 0.8
pixels out, now and then a false spot of low confidence, and with no ball to follow looking at the finder's biggest
spots first; 300 points a run, rally bounces in the picture, found means called; switch on, before (confirming only)
and now):

| | Near half, found | Far half, found | Good balls called "Out" | Calls on no bounce |
| --- | --- | --- | --- | --- |
| Front camera (2.5 m up, 5.5 m back, 120 a second), the finder as simulated | 510 → 516 of 528 | 512 → 512 of 516 | 0 → 4 | 2 → 1 |
| The same, the finder seeing the far ball in one frame in five | 228 → 461 | 22 → 446 | 1 → 3 | 0 → 0 |
| The same, a yellow top at the phone's end | 105 → 516 | 14 → 512 | 0 → 3 | 0 → 0 |
| Back camera (2 m up, 6 m back, 240 a second), as simulated | 537 → 552 of 569 | 559 → 560 of 562 | 0 → 0 | 8 → 0 |
| The same, far ball in one frame in five | 451 → 525 | 262 → 489 | 9 → 5 | 11 → 0 |
| The same, a yellow top | 183 → 555 | 96 → 559 | 0 → 1 | 2 → 0 |
| 0.5× lens (1.8 m up, 6.2 m back, 120 a second), as simulated | 490 → 490 of 517 | 346 → 348 of 510 | 2 → 5 | 34 → 2 |
| The same, far ball in one frame in five | 213 → 417 | 5 → 397 | 1 → 4 | 26 → 1 |
| The same, a yellow top | 46 → 500 | 16 → 339 | 0 → 2 | 3 → 2 |

Switched off, the finder as simulated finds near the phone 524 of 528, 569 of 569 and 510 of 517: the network on,
before as now, misses a few of those, as a call it didn't see either side of is let go. What is worse now, on the
simulator: a few more good balls called "Out" (0 to 4 of 1,028 found with the front camera, 0 to 3 with the yellow top,
2 to 5 with the 0.5× lens), and with a finder that sees the whole far half, the far half's clear calls (out or in by 10
cm or more) a little less often right (0.5× lens: 286 of 293 where it was 292 of 295; back camera: 468 of 472 where it
was 469 of 471), as the network's spots, 0.8 pixels out here, are mixed with the finder's, which the simulator puts
closer there. Calls on no bounce are fewer (most were racket hits, `docs/calls.md`). How close the network's spots are on the phone, against the
finder's, only his own clips can say. The tests (`test/ball-net.test.mjs`, "finding: …") play the far half the finder
hardly sees, the yellow top, a frame the network judged, the track carried by the network alone a few frames behind
the camera, and racket hits; the tests of the network confirming alone ask for it (`finds: false`).

**Only a court can say:** how long the network's answers take on the phone (the track waits for them; 0.05 s
expected, 0.15 s at most, added to when a call is made); how close its spots are against the finder's at 120 frames a
second; whether, with no ball to follow, the camera is shown the ball often enough (it looks at the finder's two
biggest spots, and a yellow top can make bigger ones: on the clip it found the ball all the same); and whether the far
half's calls, placed from the network's spots 1/30 of a second apart, come close enough to the line to be worth
making. Sessions with it on keep which finder called (`finder`), and his Test Clips' notes keep the network's answers
beside the finder's, so the two can be put side by side.

### Blurred spots, the turn and the serve (2 December 2026)

On Francisco's three SwingVision clips (112 real bounces, 60 frames a second), with the network finding the ball, 31
real bounces were let go as "too big to be on the ground there": the standard finder's spot under the network's, which
gives the ball its size, measured 1.4 to 3.7 times a ground ball's, softened by the video and smeared by the ball's
speed (the network's own spots have no size). The size check now allows for both, and a racket hit is told by how the
ball leaves the turn (`docs/calls.md`, "A racket hit is told by the turn"). With the switch on, 41 of the 112 were found
before and 71 now, with no wrong "Out" either way (the network answering the umpire's own asks, as the camera would);
30 of the 31 are found. A second bounce and a ball off the net are no longer called, and in a match a point given on the
scoreboard starts the next point, so its serve is judged as one even with no pause before it (`docs/calls.md`, "A serve
with no pause before it").

## What it would take to make it reliable

The honest position: **no published network has learnt from a phone on the back fence at 120 frames a second.** WASB
transfers further than expected when it is aimed (the far half's ball found 95% of the time in the public clips), but
on the whole picture it misses much of the far half, it has never seen the iPhone's own picture, and a handful of
public clips is not a court. To trust it with calls it needs training on that view:

- **Footage:** about 20 minutes of rallies from the fence with Line Umpire's own Test Clips (30-second clips at 120
  frames a second, the court found), over three or four sessions: sun, shade and floodlights, both ends, balls near
  every line, and the yellow things that fool the finder (shirts, shoes, balls lying by the fence). Every fourth frame
  is used, so 20 minutes gives about 36,000 frames, two and a half times what WASB's tennis model learnt from.
- **Labels:** made mostly by the machine: this network and the hand-made finder run over the clips, the umpire's own
  curves join the dots and fill the gaps, and a person checks them on a page that steps through the clips (a few
  hours, not days). The bounces Francisco saw marked (a chalk line, or a second phone at the line) give the truth for
  the calls themselves.
- **Training:** WASB fine-tuned from its tennis weights on his clips plus the TrackNet set (so it keeps what it
  knows), with crops at the size the phone will use and the yellow distractors as hard negatives; about 30 passes, a
  few hours on one rented GPU. Then `convert.py`, the Mac check, and a build. The model is a file: a later one can
  replace it with no change to the Swift.
- **Proving it:** a session it never saw, scored the way this one was (found, false, position error), and then the
  calls themselves: how many "Out"s were wrong.

## Licences and where things came from

- WASB's code and tennis weights: MIT, Copyright (c) 2023 NTT Communications Corporation
  (https://github.com/nttcom/WASB-SBDT); built on HRNet, MIT, Copyright (c) Microsoft. The notice ships with the model
  (`BallNet/LICENSE-WASB.txt`) and heads `tools/ball-net/hrnet_wasb.py`.
- The test frames (`tools/ball-net/testdata`): clip OST01 of "Tennis Shot Side-View and Top-View Data Set for Player
  Analysis in Tennis" (Lai, Huang, Lin, Lin and Lin, National Kaohsiung University of Science and Technology; Mendeley
  Data, doi 10.17632/75m8vz7jr2.4), CC BY 4.0; three frames taken out and cut down (`make_testdata.py`).
- The TrackNet tennis set (broadcast footage) and yonggest/tennis-track-26 (Hugging Face; no licence stated) were
  downloaded to measure on and are not in the repository.
- Not used: the Kaggle "tenis_backview" set (phones behind the baseline, 60 fps, a ball per frame) needs a Kaggle
  account; TrackNetV4's new tennis set needs a research-only agreement.

## Files

| File | What it is |
| --- | --- |
| `modules/line-umpire-camera/ios/BallNet.swift` | The class the next build compiles, called by `LineUmpireCameraView.swift` while Neural Ball Finder is on |
| `src/tuning.js` `BALL_NET`, `ballNetFor` | The settings it calls with, and the switch's choice between them and none |
| `src/core/finder.js` | Which finder is calling (Calling's badge, status line and calm line), and which called a session (its file, Sessions) |
| `modules/line-umpire-camera/ios/BallNet/` | The models (`BallNet128`, `BallNet96`, `BallNet288x512` `.mlpackage`) and their licence |
| `tools/ball-net/convert.py`, `ballnet_model.py`, `hrnet_wasb.py`, `wasb.yaml` | Making the model from the published weights (`requirements.txt`) |
| `tools/ball-net/make_testdata.py`, `testdata/` | The test frames and the original's answers on them |
| `tools/ball-net/check_coreml.py`, `swift-check/main.swift`, `crash_report.py`, `variants.py` | What the Mac runs (`.github/workflows/ball-net.yml`) |
| `tools/ball-net/eval/` | The measurements above: `eval_tracknet.py` (broadcast); `fetch_track26.py`, `prep_track26.py`, `eval_track26.py`, `scale_sweep.py`, `follow.py`, `second_opinion.py`, `analyse.py`, `combine.py` (amateur courts); `cost.py`; `hand_finder.mjs` (the app's own finder, `tools/ball-finder.mjs`, on the same frames); and `on_clip.py`, for his own Test Clips |
