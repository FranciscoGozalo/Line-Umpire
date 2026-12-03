# Line Umpire

An iPhone on the back fence watches the court and calls the lines out loud through a Bluetooth speaker. Not for the
App Store: it goes to your iPhone through TestFlight.

## Version 1

- **Setting up by aiming** (Francisco's SwingVision example, and the mock he approved, 29 November 2026). On Aim the
  picture fills the screen with the far baseline's corner marks and one sentence ("Put the far baseline inside the
  marks. The phone finds the court by itself."); the level shows only when the phone is more than 2 degrees off. Once
  the phone has been still for a second it looks for the court itself (`src/core/findCourt.js`), and again every
  second and a half while it stays still. Found: the court in green with a tick, Adjust (Mark, from the court found)
  and Start Now, and calling starts by itself after three more seconds of stillness; moving the phone stops the count.
  Not found after ten seconds of trying, it says so and Mark It Myself becomes the main button; it keeps trying. With
  Spoken Directions on it says it all in The Tennis Broker voice: the sentence and the level (recorded directions,
  below), and "Court found. Calling starts in three seconds." and "I can't find the court. Hold the phone still, or
  mark it yourself." (the chair's recordings `chair_found` and `chair_notfound`), through `src/voice.js`; the iPhone
  voice wherever a recording can't play.
  Marking by hand, then Checks, is as it was. A court found counts as set exactly as a marked one: it is kept for the
  next opening, and the Apple Watch's Start Calling goes. The looking keeps out of the camera's way: one still at a
  time and no other still taken while it is looked at (the line finder reads the latest), only while the phone is
  still, on its side and on Aim, never while a test clip records, and it stops when Aim is left.
  - *How it finds the court.* Only JavaScript could change (build 0.2.0's line finder is fixed), so it works with what
    the phone has: the still, the lens's field of view, gravity (how far the camera looks down and is off level), and
    the line finder, which refines a crossing it is told about to within ten pixels or so. It looks for the crossings
    that are easiest to find over every place the phone may be (2 to 8 m back, 1.5 to 3.5 m up, turned up to 14
    degrees), guesses the phone's place from pairs of them, asks about every crossing of the court where that place
    puts it, fitting the place to the answers, and keeps the court only on strong evidence: at least six crossings
    found exactly where it puts them, on both halves, spread over the court, fitting as Mark's refined court must
    (Mark's own fit, to 2.5 px), held to gravity and the lens, the net's centre (its white band over the white strap,
    the only crossing off the ground) where it says, and every crossing of the near half with something on its lines.
  - *What the rendered courts showed* (`tools/court-picture.mjs`, `tools/find-court.mjs`). The line finder is weak
    where a line ends on another at a shallow angle, which from a fence is most of the court's T's: the crossing comes
    back several pixels along the other line. Asked several ways (the ending line turned a little, the spot moved a
    few pixels), some come back exact, and the fit uses the rest only along the line they agree with. Far lines are a
    fraction of a pixel wide behind the net, and from below about 2.8 m the far baseline sits on the net's band: there
    the far half can't be measured, and no court is kept; nor where a pixel at the far baseline spans more than 40 cm
    of court (a wide lens from low down). On these pictures Mark's own refinement, given perfect marks, never reached
    "refined" either: the same weakness (until 2 December 2026: "Mark on real courts", below). Over 300 rendered pictures (241 with a court, 59 with none or with other
    lines), with gravity off by 0.6 degrees or so: the court found in 23 (10%; 15% in the 100 nothing was tuned on),
    no wrong court and no court where there was none; a court found was off by 1.3 cm on the near half (median) and
    10 cm on the far half (median; 48 cm at worst). An attempt asks the line finder about some 10,000 spots in about
    25 calls. On a real court expect less: real lines are worn, shadows move, players stand on them.
- **The far baseline and the net** (2 December 2026; Francisco's own clips, filmed by another app 2.2 to 2.4 m up and
  6.2 to 6.5 m behind the baseline, showed it: "Publish and follow up"). From the back fence the phone looks over the
  net at the far half, and the far baseline shows above the net's white tape only if the sight line to it passes over
  the tape. With the phone h metres up and d behind the near baseline, the sight line to the far baseline's middle
  crosses the net (11.885 m from either baseline) at h × 11.885 / (23.77 + d) metres up, and the tape is 0.914 m up
  there; so the phone must be more than 0.914 × (23.77 + d) / 11.885 metres up: 2.31 m at 6.2 m back, 2.21 m at 5 m.
  The far corners are seen over a higher part of the net (it rises to 1.07 m at the posts), so they need about 20 cm
  more. On the five real courts the far baseline's corners were 2 to 8 pixels behind the tape (14 on the fifth, from
  1.75 m up), its middle at most 2 pixels above it; on the simulator's usual mount (2.5 m up, 5.5 m back) the corners
  are 3 pixels clear and the middle 8. Behind the tape the far baseline can't be seen or measured, nor a ball landing
  on it; and where one pixel covers more than 40 cm of it (a wide lens from low down), it can't be placed well enough
  to call either (`src/core/guide.js` `farBaseline`: clear of the tape by at least a pixel at its middle and at the
  singles corners, and at most 40 cm a pixel). Then:
  - *Checks* has a row, Far Baseline: "Called", or "Hidden by the net" (or "Too far to call") in the warning colour,
    and under the rows: "The net hides the far baseline from here, so it won’t be called. Raise the phone about 30 cm
    to call it." The height is worked out from the court found, to the next 10 cm; where a lens wide enough would keep
    the whole court in the picture nearer the baseline, "or move it about 1.6 m nearer the baseline" too (with the
    front camera it never would: its near corners leave the picture first). Its advice replaces "It’s 1.7 m up. Higher
    would help the far side."
  - *Aim*, a court found: the far baseline drawn in the warning colour, the same words, "Or start now: the rest of the
    court is called.", and calling doesn't start by itself (Start Now, or raise the phone: moving it looks again).
    With Spoken Directions on: "Court found, but the far baseline won’t be called from here: raise the phone, or tap
    Start Now." (a recorded direction, `dir_found_far`, two takes; `docs/calls.md`, "The directions").
  - *Mark*'s result: the far baseline drawn in the warning colour, and the words.
  - *Calling*: a ball measured within a metre of the far baseline or beyond it is never called, whatever was measured
    (`src/core/calls.js` `doubtFor` gives it a doubt of `NOT_CALLED`, so the umpire judges a serve there good, and
    Calling keeps the bounce among what it didn't call: "far baseline: not called from where the phone is"). The rest
    of the court is called as before; on the simulator from 2.0 m up, every ball at the far baseline was let go and
    the outs elsewhere called (`test/far-baseline.test.mjs`).
- **Mark on real courts** (2 December 2026). On the five real courts Mark, as it was, never once came out "refined",
  so every court was the marks alone (three times the doubt): the line finder put the near service line's T's with
  the sidelines 10 to 20 pixels off (a T at a shallow angle: the line that ends is pulled towards the one it meets)
  and the far baseline's crossings, behind the net's tape, 2 to 25 pixels off, and one answer that far off bends a
  court fitted freely to the answers. Mark now refines as the court finder does (`src/core/markFit.js`): the phone's
  place worked out from the marks and held to gravity; every crossing asked about several ways, never those by the
  net's band; each answer counted only along the line it can be trusted on (the one that runs on through the
  crossing; one that ends there only where the two meet nearly square, as at the centre T); the near half's lines
  weighted above the far half's (seen through the net, a fraction of a pixel wide) and the marks counted too, gently,
  a mark far from what the lines say letting go. It keeps the court only where it explains the lines better than the
  marks' court does (or the lines confirm the marks' court, which is then kept), with at least three crossings of the
  near half agreeing and no corner more than 30 pixels from its mark; otherwise the marks alone, as before. The far
  half counts as refined only where a far baseline crossing agrees (it is measured to its end); otherwise it rests on
  the near half and the marks (`farRough`: calls there get the marks' doubt, and Checks says "The phone could not
  measure the far baseline’s lines, so far-side calls will be rough."). Three calls to the line finder, 450 to 750
  spots in all. Error against each court's own painted lines, in cm (near corner / near T / far service T / far
  baseline corner), marks by eye before → after:

  | Court | Before (marks only) | After |
  | --- | --- | --- |
  | 1 (2.26 m up) | 2 / 3 / 25 / 40 | refined, 8 of 9 crossings: 2 / 3 / 13 / 21 |
  | 2 (2.39 m up) | 1 / 3 / 11 / 17 | refined, 8 of 9: 4 / 5 / 13 / 19 |
  | 3 (2.39 m up) | 4 / 5 / 23 / 34 | refined, 7 of 9: 4 / 6 / 21 / 32 |
  | 4 (2.20 m up) | 3 / 4 / 14 / 19 | refined, 8 of 9: 3 / 6 / 15 / 16 |
  | 5 (0.5× lens, 1.75 m up) | 10 / 18 / 47 / 58 | refined, 7 of 15: 8 / 12 / 54 / 82 |

  The near half stays within a pixel of the marks by eye (they were good: the far ones within 2.4 pixels, with the
  magnifier), the far half is better on the first and as good on the next three; on the fifth (56 cm a pixel at the
  far baseline) it is no better, and the far baseline isn't called there anyway. Where it pays is marks placed
  carelessly ("Close is enough"): on rendered courts from the same places, marks 4 to 7 pixels off were 31 cm out on
  the near half (median) and 2.8 cm once refined; from marks by eye, 6.2 cm and 1.5 cm; over 54 rendered courts of every
  kind, 10.7 cm and 1.5 cm, never worse than the marks (`test/mark-fit.test.mjs`). Not tried on a real phone yet: the
  line finder there is the Swift one this copies.
- **Setup in four steps** (by hand), each showing where you are in the four. Speaker (it shows where the sound goes, Apple's
  own button picks the speaker, and a test call proves it), Aim (a level, and a band the far baseline should sit in),
  Mark the court (drag four circles onto the singles court's corners, with a magnifier; the phone then finds the line
  crossings near them to a fraction of a pixel and shows the court it found), Checks (the mount, with a shake test,
  the speaker, battery and heat; then the phone's height and position and how close its calls should be).
- **Calling.** Rally balls against the baselines and sidelines, singles or doubles, and serves against their service
  box (Serve calls, below). It says "Out" when a rally ball is out, "Fault" when a serve misses its box, and nothing
  when the ball is in. Each call shows large enough to read from across the court,
  with the count and the last call beside Mute, View (what the phone sees), Clip and Stop. The picture dims
  to keep the phone cool. If the phone gets knocked, or turned, calls pause until you confirm the court still lines up.
- **If in doubt, it's in.** A ball measured out by less than the camera can tell is not called. It is listed as too
  close to call, with what was measured. What the camera can tell depends on the spot (about 1.5 cm near the phone,
  about 5 cm at the far baseline) and, since 30 November 2026, on how fast the ball comes across the line (Francisco,
  asked whether the doubt should grow with the ball's speed: "yes"): a bounce is placed least well along the ball's
  way, the more so the further it is from the phone, so a ball coming straight at a baseline or a service line is
  given more doubt than one running along a sideline. At 120 frames a second a fast ball at the far baseline is given
  about 12 cm more, one at the phone's baseline under 1 cm more, a ball along a sideline next to nothing. On the
  simulator good serves called "Fault" fall from 29 in 4,527 to 4, and good balls called out on the far half from 114
  in 5,971 to 29; the cost is that more outs at the far end go uncalled (outs of 10 cm or more there, 13 in 654 to 44)
  (`docs/calls.md`, "The doubt grows with the ball's speed").
- **Test clips.** 5 or 30 seconds straight from the camera (chosen under Test Clips), at full frame rate, with a note
  of the court the phone found and, while calling, every spot the ball finder reported in each frame. When calling
  stops, the calls of that session are kept there too (where each bounce landed, by how much, and what was said):
  a small file that is easy to send. Share them (Test Clips on the first screen): they are what the ball finder gets
  tuned on.
- **Try It Here.** A made-up rally played through the real umpire (first screen), to hear the calls on your speaker
  and see the Calling screen without a court: a drawn court, the ball's path as the umpire follows it, "Out", and
  balls too close to call. Nothing of the phone's camera is used and nothing is kept.
- **It remembers.** The choices on the first screen, and the court it found (for half a day, with the same camera),
  so closing the app at the court doesn't mean marking it again: calling then starts by asking you to check that
  the court's lines still sit on the picture.
- **The screen stays on** from Aim to Calling, and dims only while it is really calling.
- **The front camera by default**, on a MagSafe mount with the screen facing the court, at 120 frames a second. The back
  camera (main or wide) can be chosen on the first screen.

- **Either way up, on an iPhone or an iPhone Duo.** The app opens the way the phone is held and turns with it. The
  first screen, Speaker and Test Clips work upright or on its side. Aim, Mark the court, Checks and Calling need the
  phone on its side, as it sits on the fence (the court's width only fits a picture wider than it is tall): upright,
  they show how to turn it. A court marked sideways is never drawn over a picture that is the other way round. On
  those steps the screen follows the phone itself, so it reads level on the fence even with the iPhone's Portrait
  Orientation Lock on.
- **Looking back, on an iPhone Duo that is open.** Calling is set up and run with iPhone Duo closed, on the fence;
  opened, its first screen is the sessions called so far (the calls kept when calling stops), newest first. For the
  one chosen: its totals, the court from above with every judged ball where it landed (green in, red out, yellow too
  close to call), All, Out or Too Close, a way to step through the calls ("Out by 4.2 cm · baseline · call 12 of
  38"), the list of them, and Share Calls. On its side the sessions are a column on the left; upright, the court
  comes first and the sessions and the calls sit side by side under it. Set Up and Settings opens the first screen
  as it is everywhere else. The calls are in their order and carry no time of day: the file times each bounce on
  the camera's own clock, which nothing in it ties to the time of day.
- **Looking back everywhere else.** On an iPhone, and on iPhone Duo closed, the first screen has Sessions (a row; a
  disc in the strip of a closed, upright Duo), which opens the same looking back as two pages: the sessions, then
  the one chosen with its court, its calls and Share Calls (on its side, the court on the left and the calls on the
  right).
- **A call from above** (Francisco: "On the calls, I want to be able to click and/or select them to review, birds eye
  view like professional"). Touching a call opens it, wherever it is: in Calling's list beside the picture, its last
  call in the bar under it, a session's list of calls, or a ball on its court. Laid over the screen it was opened
  from, which carries on underneath (calling doesn't stop, and the screen is brighter while a call is open):
  - the close-up from above, edge to edge: the line the call was about at its true width (5 cm), the ball's mark (an
    oval about 4.4 cm wide, longer along its way in), the gap measured between them, and a faint ring of how far
    this camera can be off there, for a ball crossing the line that fast. The ring reaches the line exactly when the
    ball was too close to call (`src/core/closeup.js`);
  - the verdict large ("OUT", "IN", "TOO CLOSE TO CALL") with the call in Calling's own words ("Out by 4.2 cm ·
    baseline");
  - the court from above: this ball ringed with its way in (solid) and on (dashed), the session's other balls faint;
  - Previous and Next (a glass capsule; discs in the strip of a closed, upright Duo), a swipe across, and for
    VoiceOver the call itself is adjustable.
  To draw it, calling now keeps two more things with each judged call: the doubt it was judged with (and, from 30
  November 2026, the part of it that came from the ball's speed), and the ball's way in over the court
  (`src/core/path.js`). The way in is fitted, not read off the frames: a ball even 5 cm up is put on
  the court half a metre beyond where it was at the far baseline, so the frames before a far bounce land beyond it.
  Fitted as one flight under gravity into the bounce, its direction comes out within about 1.5 degrees on the
  simulator. Nothing of the flight after the bounce can be placed by one camera, so the way on is drawn along the way
  in. Older files lack both: the doubt is worked out again from the session's court, and the mark is drawn round.
  The format is written out in `src/screens/Calling.js`, where it is kept, for the Apple Watch.
- **Deleting a session** (Francisco, 30 November 2026: "There's currently no way to delete a session."). In Sessions
  a session's row swiped left shows a red Delete behind it, and a long swipe deletes it, as Mail does (the iPhone
  ticks where letting go would); VoiceOver has Delete among the row's actions. Inside a session, on its own page and
  on the open Duo's right-hand side, the trash beside Share (a red disc in the strip of a closed, upright Duo; on its
  side, at the end of the bar). Every delete asks first, in iOS's own action sheet: "Delete This Session?", "Its 38
  calls are deleted from this iPhone; the 2 test clips recorded during it are kept.", a red Delete Session and Cancel.
  - *What goes* (`src/core/deleting.js`): the session's calls file, which is everything calling kept of it (its calls,
    what it didn't call or let go, the court it called on, a match's points), and the Apple Watch's copy of its calls
    where the Watch still shows that session. What stays: its test clips (each with its own note), a match's result
    (kept with the results, by the match) and the court remembered for the next opening.
  - *After:* the row closes up (with Reduce Motion it fades, and then the gap closes); the open Duo goes on to the next
    older session, else the one before, else the empty state; a session's own page goes back to the list. If it can't
    be deleted it stays, and a note says so.
  - Test Clips deletes "The calls of a session" the same way, with the same question (`src/sessions.js`), so each
    screen, which reads the folder as it opens, never shows what the other has deleted; its question for a clip is an
    action sheet too.
- **The whole screen for the picture.** On the camera steps the camera's whole frame is shown, every corner of the
  court in view, never cropped and never covered, and it runs to the screen's own edges, under the Dynamic Island or
  the Duo's pill, as Apple's Camera does (Francisco, 29 November 2026, of the picture kept inside the safe areas on
  his Duo: it "looks weird because the camera can use the whole thing"). Two arrangements, and the one that leaves
  the picture larger is taken (`src/ui/stage.js`):
  - *iPhone Duo closed, on its side:* the picture takes the full width from the top edge (678 by 381 points, where
    it was 477 by 268), and the step's words and buttons share one slim bar under it, 16 points in from the screen's
    sides and clear of the bottom safe area: where you are and the heading, a sentence of guidance, the buttons.
    Calling's bar has the count, the last call, Mute, View, Clip and Stop; the earlier calls are in the open Duo's
    looking back. With a match on, the bar has the score with the last call under it (still touched to open it from
    above), a point button for each side by its name, Undo and Stop, and Mute, View and Clip float over the
    picture's top right; once the match is won, who won, then the count and the last call. Let isn't in the bar: it
    would make the score and the buttons give way (the Apple Watch and the second phone give it there).
  - *iPhone on its side:* a bar would leave a smaller picture, so the picture runs from one screen edge (579 by 326
    points, where it was 487 by 274) to a panel of words about 200 points wide, inside the safe area on the other
    side, with Calling's earlier calls listed in it. With a match being played its controls are Undo, Let, Mute and
    View, and Test Clip floats over the picture's top right beside Share.
  What floats over the picture (the way back, Test Clip, the time left on a recording, Calling's badge) keeps inside
  the safe areas, clear of the system's pill. The bar runs the screen's width under the picture, pill side included:
  the pill is beside the picture, far above it.
- **The strip of an iPhone Duo that is closed and upright.** There the system keeps 84 points down the screen's right
  side and draws only the clock and a status ring near its top. A page's buttons live in the rest of it (Francisco,
  29 November 2026, of the first screen: "[Why] are you not using the vertical space the iphone duo has for
  buttons/menus?"): the main one (Set Up, Continue) a green disc at the strip's foot, clear of the bottom safe area;
  the other ways on glass discs of 48 in a column from 238 points down, below where the clock and status sit even
  when the Dynamic Island has moved them; each with its name under it, all on the system's own line, 48 points in
  from the screen's edge. What is in the strip is not in the page as well, so the first screen is shorter there and
  nothing is pinned at its foot. The column holds three discs above the main one at their usual size and spacing
  (`stripHolds`); the first screen has five other ways on with a court kept (Sessions, Match, Test Clips, Try It
  Here, Back to Checks), which would need 460 points even as discs of 44 packed 8 apart, where the column has 396.
  So Sessions, Match and Back to Checks are the discs, and Test Clips and Try It Here stay rows of the page under
  Spoken Directions (`spare` in `Page`'s `actions`), with a court kept or not, so the strip never changes between
  one visit and the next and its discs are the size of every other strip's (a session's Share, a call's Previous
  and Next). Only the screen's shape
  decides (`src/ui/strip.js`: upright, with a safe area of 60 points or more on one side): an iPhone, a screen on
  its side and the open Duo keep the button at the page's foot and the rows in its list, and the camera steps are
  as they were. A screen describes its ways on once (`Page`'s `actions`, `src/ui/layout.js`) and the page puts them
  where the shape has room.
- **No line above a page's button.** The hairline across the screen over the button pinned at a page's foot is gone
  at every shape (Francisco: "Whats with the divider line before the button?").

- **Why the first version showed no camera picture.** Francisco's Aim screenshot from his Duo (28 November 2026) had
  no picture behind the guides. The camera's view was asked only to fill the screen (edges, no size), and on iOS
  that leaves an Expo view with no size at all, so nothing of it was drawn. It now gets a box with a width and a
  height (seen on the simulator with the view coloured in: `&camtint=box` shows it, `&camtint=fill` doesn't).
- **A picture under the picture**, as a second line of defence: on Aim, and whenever calling is paused, a still is
  taken every second and a half and shown exactly where the live picture goes. Where the live one works it covers
  the still; where it doesn't, the still is what you aim by. The next build also gives the live picture a view of
  its own and reports whether it is showing (`status.previewing`); the still is then left out.

- **Recorded calls in The Tennis Broker voice** (30 November 2026): "Out" and a serve's "Fault" at three strengths,
  several takes each, all calm (made again the same morning: the first takes were shouted), the chair's lines and the
  game scores, played the moment they are due; the iPhone voice says anything not recorded,
  and anything a recording can't play (`src/voice.js`, `docs/calls.md`).
- **Spoken Directions in The Tennis Broker voice** (30 November 2026; Francisco: "have the instructions set up in the
  tennis broker voice too"): everything the phone says as it talks you through setting up, recorded, 18 sentences
  with two takes each (`assets/voice/dir_*.wav`): Aim's sentence and the level (on its side, level, and "raise the
  left/right end a touch, a little, a fair bit, a lot", each of the eight recorded whole), Checks' shake test ("Give
  the fence a gentle shake, then let go." and its three verdicts), and Calling's "A made-up rally. This is how the
  calls will sound.", "Check the court still lines up." and "That's the demonstration.". A direction plays by its
  words (`src/core/directions.js`: the words, exactly as the screens say them, and their recordings): `sayWords` plays
  the next of its takes, never the same twice running, and the iPhone voice says any other words, or a direction
  whose recording can't play, as before. When each is said is unchanged: Aim's level still waits its turn behind what
  is being said and drops what was waiting, so two never play over each other. Comes by update (the recordings
  travel with it); a sentence changed on a screen is the iPhone voice's until it is recorded again
  (`test/directions.test.mjs` fails until it is; `docs/calls.md`, "The directions").
- **Match** (first screen: a row; a disc in the strip of a closed, upright Duo): singles or doubles, first names,
  who serves, the format. While calling, the score beside the picture, a point button for each side, Undo, Let, and
  the chair calling the score after every point and every change of ends; an "Out" gives the point to the side at that
  end, and a double fault to the receiver. **Let** (30 November 2026; Francisco: "build a Let button now"): the phone
  can't see a let and takes that serve as good, so Let says the last serve was one and it is played again, the same
  serve: still the first, or still the second after a fault, so a fault on the replay is a double fault. No point is
  given; a fault the phone called on that very serve is taken back with it (a double fault's point too); the umpire
  looks for that serve again; the chair says "Let. First service." or "Let. Second service." in The Tennis Broker
  voice. Offered while a serve is due or a rally has just started (not in the middle of one); Undo takes it back; kept
  in the match's `lets`, never among its points (`docs/scoring.md`, "Lets"). With Francisco's ElevenLabs key (ElevenLabs Key, first screen; it stays on
  the iPhone) sentences with names are made once in The Tennis Broker voice and kept; without it, the iPhone voice
  says them (`docs/scoring.md`).
- **Serve calls** (Francisco, 30 November 2026: "You need to add the serve check into the app"). A serve's first
  bounce is judged against the service box diagonally opposite the server: the service line, the centre service line,
  the singles sideline (in doubles too) and the net. Out of it, "Fault", at the strength its margin gives, from the
  calm recordings; in, nothing; too close to call (the doubt grown by the serve's speed across the line, as a rally
  ball's is), nothing, and listed as too close, as a rally ball is. Which box: in a match, from the score (who serves,
  from which court, and which end each side is at: the Match page now always asks who starts at the phone's end);
  without one, from the ball's way in followed back to the server's baseline, and where that passes within a metre of
  the centre mark, the two boxes as one, so only the lines they share are judged and the centre line never is (a wrong
  box is never called). After a fault the next serve is the second; in a match a second "Fault" on a point is a double
  fault, the point to the receiver (kept as `fault`), and the chair announces the score, saying nothing after a first
  fault, as the ITF's procedure has it. The server bouncing the ball, a toss caught and bounced again, and a ball sent
  over to the server between points are never taken for the serve. A let can't be seen: Let (Match, above) says
  so, and the serve is played again as the one it was. A serve shows as "FAULT" on Calling, in Sessions
  and from above (with the box it was judged against lit on the court); the Watch app on 0.3.0 shows it as "OUT" by
  the service line, and from the next build as "FAULT", drawn against its box's line. How it decides, what it can't
  do, and how it did on the simulator: `docs/calls.md`, "Serves".

What version 1 does not have yet: the Apple Watch (start and stop are on the phone) and a ball finder
trained on your court. The ball finder is simple for now: a yellow spot that has just moved. Expect it to miss far
balls and to be fooled by yellow things until it is tuned on your clips.

## Version 0.3.0: built on 30 November 2026

Everything above (the call from above, Sessions on every shape, the recorded calls and Match), and:

- **Line Umpire on the Apple Watch** (`targets/watch`, SwiftUI, watchOS 10 and later). Three pages, one above the
  other: *Calling* (Start Calling once the court is set on the iPhone, else what to do there; then the latest call
  large, "OUT" with "4.2 cm · baseline", Mute and Stop), *the score* while calling with a match on (a Point button
  for each side by its name, and Undo: they do what the iPhone's own buttons do, the iPhone keeping the score and
  the chair announcing it; a point from the wrist is kept as `watch` among the match's points) and *the calls* of
  the session. A call opens seen from above, as a line-call replay shows it: the line at its true width, the ball's
  mark where it landed along its way in, the distance, and the measurement's doubt as a faint band, both as calling
  kept them with the call; the Digital Crown goes to the call before or after. A tap on the wrist for each "Out",
  while the Watch app is in front.
- **How they talk:** the iPhone sends a small state whenever it changes and the Watch sends commands, in the formats
  of `src/core/watch.js` (set out there, in one place), through WatchConnectivity (`modules/watch-link`). The
  screens give their part through `src/watch.js`: `useWatchPhone` (App.js), and `useWatchCalling` and
  `useWatchMatch` (Calling.js: the session's calls as they are looked at from above, and the match's scoreboard,
  `docs/scoring.md`).
- **Liquid Glass** on iOS 26 (`src/ui/glass.js`, expo-glass-effect) for what floats over content: the controls over
  the camera's picture (Calling's Mute, View and Clip with a match on among them), the way back, the strip's discs,
  and a call's view from above (its Close and its Previous and Next). Content stays opaque. Calling's bar never lies
  over the picture at any shape (`stage.js` keeps them apart), so it stays as it is.
- **Apple's own symbols** (SF Symbols, expo-symbols) for the app's pictures that have one, at the same size.
  Sessions' and Match's pictures stay the app's own: Apple has none that means either.
- **The Keychain** for the ElevenLabs key (`src/secure.js`, expo-secure-store): `getSecret`, `setSecret`. A key kept
  in the app's own file before (0.2.0) moves into the Keychain the first time it is read, and leaves the file.
- **A neural network for the ball, off until you turn it on** (`docs/ball-net.md`): WASB in Core ML, shipped with the
  camera's module. **Neural Ball Finder**, a switch on the first screen under Lines (only where the build has the
  network: 0.3.0, not 0.2.0; remembered with the camera and the lines; off by default), has it give a second opinion
  on the ball finder's spots and follow the ball where the finder loses it, and a bounce it didn't see either side of
  is not called (kept with why among what calling let go). Since 1 December 2026 (an update, JavaScript only) the
  umpire also follows the ball from the network's own spots, the finder's spots where the network looked and saw no
  ball dropped: on a real clip from behind the baseline (8 bounces, all in) the standard finder found none and called
  one "Out" on a yellow top; with the switch on, as the app runs the network, 7 of 8 were found and called in, and
  nothing called "Out" (`docs/ball-net.md`, "The network finds the ball too"). And with the switch on or off, a racket
  hit is no longer taken for a bounce (`docs/calls.md`, "A racket hit is never a bounce"). Under it: "A new neural network checks each ball before
  it's called: compare its sessions with the standard finder's." It calls with `BALL_NET` in `src/tuning.js`
  (`{ every: 1, perFrame: 2, minConfidence: 0.5 }`). While it confirms the calls, Calling's badge reads "Calling ·
  Neural" and its status line "net 2.1 ms"; until the network is ready, or if it fails to start or stops answering,
  the standard finder calls on its own and a calm line says so once, so no call is held back for more than a quarter
  of a second. Each session's calls file keeps which finder called it (`finder`, and with it on `ballNet`), and
  Sessions shows "Neural ball finder" under the ones that were; older files read as the standard finder (`docs/ball-net.md`,
  "The switch"). Off, nothing of it runs.
- **The same JavaScript runs on 0.2.0**, which has none of this: each native piece is asked for with
  `requireOptionalNativeModule` and loaded only where the build has it; otherwise the app looks and works exactly
  as it does today (checked picture for picture in the browser preview, which has none of them either). As it loads,
  the app takes only packages every build has (`test/native.test.mjs`).

## Second phone (the live link)

Francisco: "This is all taking place on a phone in the fence. How about we build a qr connection to another phone,
web browser is fine, where they can review the recent calls etc. It can also work on the app if the other phone has
the app too … their internet connection must still work." Of the choices put to him: **a link over the internet**
(Safari can't use Bluetooth, and the second phone needn't be near the fence), and **view and score**.

- **On the phone on the fence.** Share With Another Phone (a row of the first screen) and Share (a glass button over
  Calling's picture, beside the others) open a sheet laid over the screen: the link's QR code, the link, Share Link
  (iOS's own share sheet) and Stop Sharing, with "Scan with another phone to see the calls and keep the score."
  Opening it shares: the link is opened on the server at once and the code shows as soon as it is there. Closing it
  keeps sharing, and the button over the picture then says Live (a green dot), or Offline (yellow) while the phone
  can't reach the internet; Stop Sharing ends the link. While the sheet is open over Calling the screen is brighter,
  as for a call opened from above, and calling carries on underneath. The share lasts while the app is open,
  whichever screen is up (leaving Calling and coming back keeps it), and is remembered in the Keychain (0.3.0; 0.2.0's
  hidden file) for half a day, so the app closed and opened again carries on with the same link.
- **Calling never waits for it.** The screens give the Apple Watch's parts as they always have (`src/watch.js`), which
  only tells the share that something changed; the state is made and sent off the camera's path, a second after the
  last at most, every call once. Without internet nothing on the fence changes: the sheet and the button say so, and
  the second phone catches up when the connection is back (the latest state, and every call it hasn't had).
- **On the second phone.** The Camera opens the link, `https://line-umpire.netlify.app/l/<id>`, in Safari, or in the
  app on an iPhone with 0.4.0 or later (Version 0.4.0, below). Made for a
  phone held in the hand, upright first (`src/screens/Viewer.js`): whether the phone is live ("Live", "Last heard
  from the phone 2 min ago", "Calling has stopped", "Sharing has stopped"), the latest call large ("OUT", "FAULT",
  "IN") in Calling's own words, the score as a scoreboard shows it with a Point button for each side by its name and
  Undo, the court from above with the session's calls, and the calls newest first. Any call opens from above, as on
  the phone (CallView, with Previous and Next). Where it is wide (on its side, an iPhone Duo open) the calls are a
  column of their own. In the app, Follow Another Phone (a row of the first screen) takes the link pasted or typed and
  opens the same view. The site's root says what this is and never shows the camera's screens.
- **What the second phone can do:** give a point, give a let and take the last one back, with the Watch's rules (a
  match being called; no point once it is won; Undo while there is something to take back; Let while the fence phone
  says one can be given, beside Undo), and nothing else: it can't pause, mute, stop or overrule a call. A let changes
  no score there; once the fence phone has taken it, the card says what its chair said ("Let. Second service."). A point given there shows at once, worked out by the same scoring, and is confirmed by the fence
  phone's next state; the fence phone does it through the very handler that does the Watch's, and its chair calls the
  score. Such a point is kept as `live` among the match's points (`docs/scoring.md`). Points can be given only while
  the fence phone is calling and was heard from in the last 15 seconds (a point it hasn't taken within 20 seconds is
  let go, and the second phone says the score on the fence is the one that counts).
- **How they talk** (set out in one place, `src/core/live.js`, beside the Watch's `src/core/watch.js`): the fence phone
  pushes the Watch's STATE, without the court's lines and with the match's setup and who won each point, and the
  session's calls by number, each as calling keeps it, so the second phone reads it with `review.js` readCall exactly
  as the phone's own screens do. A heartbeat every second with a match on (a point may be waiting), every five
  without. The second phone asks about once a second while it is in front (none in the background), and the state
  comes only when it has changed, so most asks are a few hundred bytes. The server between them is
  `netlify/lib/live.mjs` (Netlify Functions in `netlify/functions`, Netlify Blobs): `POST /api/live` opens a link,
  `POST /api/live/<id>` (with the write key) pushes and takes the second phone's commands, `DELETE` stops it,
  `GET /api/live/<id>` is the second phone's ask and `POST /api/live/<id>/command` its point, Undo or let (`let`
  since 30 November 2026: the site must be deployed again for it, as the server checks each command's name and the
  second phone's page is the site's).
- **What is kept, and for how long.** The link's id is 144 random bits; the write key, which only the fence phone
  holds, is kept on the server only as its SHA-256. The latest state, the session's latest thousand calls and the
  commands waiting: no names but the first names a match already has, no addresses. Stop Sharing deletes all of it at
  once but the fact that it stopped (so the second phone can say so); anything not heard from for 12 hours is gone
  (checked on every read, and by an hourly clean-up). The second phone keeps the calls it was sent, in its own memory,
  until it is closed.
- **Limits**, so a stray link can't fill the store: ten links a minute from one address (Netlify's own rate limit),
  200 links open at once, a push of 64 KB at most (a state 16 KB, a call 1 KB, a hundred calls), a thousand calls a
  session, ten commands waiting a link and a command a second from one address; everything else is refused with a
  plain sentence in JSON, never a stack.
- **Trying it here.** `node tools/preview.mjs --only viewer` (and `share`, `follow`) photographs the second phone's
  view, the share's sheet and Follow Another Phone at every shape with made-up answers. `node tools/live-local.mjs
  --export --dist <folder> --shots <folder>` runs the site and its server on this computer with a store in memory and
  a made-up phone on the fence, opens the link in a browser at an iPhone's size, gives a point there, and photographs
  it all; with `--app` (and the preview's own build in `dist/`) the app itself is then the phone on the fence: its
  Calling shares through its own `src/live.js`, the second phone gives a point and takes it back, and the two scores
  are checked to agree.

### Deploying the site

The Netlify project `line-umpire` (team FAOG, `https://line-umpire.netlify.app`) is built from this repository by
`netlify.toml`: the app's web export (`EXPO_PUBLIC_LIVE_SITE=1 npx expo export --platform web`, published from `dist`),
then the server's own packages (`npm ci --prefix netlify`: only `@netlify/blobs`, kept out of the app's own
`package.json`), then the functions in `netlify/functions` bundled with esbuild. `/l/*` is rewritten to the app's
page. Nothing has to be set on Netlify: no environment variables (Blobs are the project's own), Node 22 is named in
`netlify.toml`, the two rate limits are in the functions' code (the free plan allows two), and the hourly clean-up is
scheduled in its own (it runs on the published site only). A deploy preview keeps its links in a store of its own,
never production's. After a deploy: the root shows the short page; `curl -X POST https://line-umpire.netlify.app/api/live`
answers `{ id, key, link }` (a link opened that way is gone within 12 hours); `/.well-known/apple-app-site-association`
answers JSON. The app's side reaches 0.2.0 and 0.3.0 by an update, as any change in `src` (its one new package,
`qrcode-generator`, is plain JavaScript); until the site is deployed, Share says the link couldn't be opened.

**Deployed on 30 November 2026** (deploy `6b0d68e95e19ffda8b153220`, from `release` at `0d9cd8d`): the project was
made that morning in the FAOG team, its production public and its deploy previews behind the team's sign-in. It is
deployed by uploading a clean copy of the repository (`git archive release`, so no `node_modules` or `dist` go up),
which Netlify builds as above, with the command Netlify's own tools give for the project (`deploy-site`; its upload
address carries a short-lived credential and is never kept). Checked after deploying: the root, the Apple file, a link
opened with `curl`, and the app's own Calling (its browser build) sharing to the real site while a browser at an
iPhone's size followed the link: a point given there reached the fence phone in 0.6 seconds, the two scores agreed,
and Stop Sharing showed on the second phone.

### Version 0.4.0 (1 December 2026)

Francisco: "Build now". What the build adds to 0.3.0, beside everything that reached 0.3.0 by update:

- **A second phone's link opens in the app.** The app is tied to the site's address (`"associatedDomains":
  ["applinks:line-umpire.netlify.app"]` under `ios` in `app.json`, the Associated Domains capability turned on for
  the App ID `com.franciscogozalo.lineumpire` with the team's App Store Connect key, and a new App Store profile made
  with it, "Line Umpire App Store 0.4.0"). The site already serves `apple-app-site-association` for `/l/*` with the
  team's App ID, so on an iPhone with 0.4.0, scanning the fence phone's code with the Camera, or tapping its link in
  a message, opens the calls in the app (`src/App.js` `useLinkFollowed`), in the view Follow Another Phone opens;
  never while that iPhone's own camera step is on. Follow Another Phone says so (`tiedToSite` in `src/core/live.js`).
  Earlier builds open the link in Safari, as before. Turning the capability on made the team project's own App Store
  profile (EAS's, `[expo] … AppStore 2026-11-28`) invalid: a build with EAS's managed credentials would make a new
  one; builds here are signed with local credentials.
- **The Apple Watch's Let and "FAULT".** The score page has Let beside Undo (`{ action: 'let' }`, disabled while the
  iPhone says a let can't be given, then the chair's words, "Let. Second service.", for a moment), and a serve's fault
  shows as "FAULT", drawn against its box's line (`targets/watch`: `CallInfo.name`, `ReplayView` `boxEdge`).
- **Light and dark.** The app follows the iPhone's own setting (`"userInterfaceStyle": "automatic"`); 0.2.0 and 0.3.0
  were made dark only, so they show the dark version of the look.

## The look

The same family as The Tennis Broker's, so the two read as siblings (Francisco, 30 November 2026: "Can we ensure both
the site and the app have a premium UI like the tennis broker? Right now it looks unpolished and amateurish."). Deep
green `#2F6B4F` and lime `#D7F24A` on TTB's calm ground, light or dark as the iPhone is: `#F7F7F3` with white cards, or
`#0F1512` with TTB's dark cards. Restraint throughout: the same thing looks the same everywhere.

- **Where it lives.** `src/ui/theme.js`: every colour by what it is for (light and dark), the type, the corners of
  each kind of surface, `themed` for a screen's own styles, and Reduce Motion, Reduce Transparency and Increase
  Contrast. `src/ui/ground.js`: TTB's ground behind every page (a lime light in the top corner, a green one opposite,
  fine court lines), its echo at the foot, and the scroll edges, so a page fades away under the way back and under its
  main button. `src/ui/feature.js`: the deep green card lit from within, and the words on it. `src/ui/kit.js`: one look
  for each control (the page's main button 56 tall in the green, a second way on in glass or the green's tint, Stop in
  red, the segmented control green when chosen, grouped lists with each way on's picture in the green, the four steps
  as TTB's circles), and `src/ui/glass.js`.
- **Light and dark.** The pages follow the iPhone. The camera's steps (Aim, Mark, Checks, Calling, the picture asking
  to turn the phone, and what is laid over them) are always dark around the picture, as Apple's Camera is
  (`<Scheme dark>` in `App.js`). Builds 0.2.0 and 0.3.0 were made with `"userInterfaceStyle": "dark"`, which iOS
  applies to the whole app, so there the app shows its dark look whatever the iPhone is set to; `app.json` now asks
  for `"automatic"`, so 0.4.0 on follows the iPhone. In Safari (the second phone, the site) it follows the phone
  already.
- **One hero a page**, a feature card: Home's Ready to Call (the court kept, and a match in play with its score in
  lime), Match's score, a session's court with its calls (Sessions), the second phone's latest call, and the site's
  To follow its calls. With Increase Contrast, the plain green.
- **The court from above and close up** is a picture of a court in the app's greens, the same in light and dark:
  lime in, red out, amber too close to call.
- **The calls**: OUT and FAULT in red, IN in lime, too close in amber, in the heaviest weight, with no shadows.
- **Glass only for what floats** over content: the way back, the camera's controls, the strip's discs, Close, Previous
  and Next, a page's second button. Liquid Glass where the build has it, frosted elsewhere, solid with Reduce
  Transparency.
- **Seeing it**: `node tools/preview.mjs --scheme dark` (light by default, as an iPhone comes); `?screen=site` is the
  site's root.

## How it decides

The same logic as the line-calling mock, tested here on simulated play (`npm test`).

1. **The court.** Your four marks give a first guess. The phone then looks for the crossings of the painted lines
   near where that guess puts them, several ways each, and fits the court to the lines it can trust there and to your
   marks (`src/core/markFit.js`; "Mark on real courts", above). With the crossings it was about 1.4 cm off on the
   near half and about 5 cm on the far half in the simulator; with marks alone, 10 cm and 90 cm. Where the far
   baseline can't be called from where the phone is (the net hides it, or it is too far), nothing is called at it
   ("The far baseline and the net", above).
2. **The ball.** Each frame, the spots that look like a ball are followed from frame to frame. With Neural Ball Finder
   on, the ball network's spots too: where the finder sees nothing (the far half, mostly) the network's carry the
   track, and the finder's spots where the network looked and saw no ball (a yellow top) are dropped
   (`docs/ball-net.md`, "The network finds the ball too").
3. **The bounce.** One smooth curve is fitted to the flight just before a moment and one just after; where two fit much
   better than one, and the ball turns upward, it bounced. Then it checks the turn is one a bounce can make: a bounce
   sends the ball up no faster than it came down, keeps it going the way it was going across the court, and on the
   far half takes it up the picture; a racket hit sends the ball back up and away, faster. That tells a racket hit
   from a bounce without the ball's size, which a fast ball's smear or a video's soft edge makes bigger than it is;
   the size is still checked, with the smear and the soft edge allowed for (`docs/calls.md`, "A racket hit is told by
   the turn"). A ball that comes down again from its last bounce (a second bounce) and one that drops at the net's
   foot are never called.
4. **The call.** The bounce is placed on the court. The ball is in if its mark touches the line, and called out only
   if it is out by more than the doubt there: the spot's, grown by the ball's speed across the line
   (`src/core/calls.js` `doubtFor`). A bounce is only called if the ball crossed the net between the last one and it
   (so a second bounce, a player bouncing the ball before serving, or a racket hit, is never called). The first bounce
   across the net after a pause, after the server bounced the ball, after a fault, or in a match after a point is
   given on the scoreboard, is the serve's, judged against its service box when its way in shows it came across the
   net at a serve's speed; the rest are judged against the half they landed in (`src/core/umpire.js`,
   `docs/calls.md`, "Serves" and "A serve with no pause before it").

## Folders

| Folder | What is in it |
| --- | --- |
| `src/core` | The logic, plain JavaScript: the court and the camera (`geometry.js`), the umpire (`umpire.js`), the setup guidance (`guide.js`, and whether the far baseline can be called from where the phone is), finding the court without marks (`findCourt.js`), the court from your marks, sharpened by the line finder (`markFit.js`), what is said about a ball and how (`calls.js`), which recording says it and when (`voice.js`), the setup's spoken directions and their recordings (`directions.js`), a session's calls read back for looking over them (`review.js`), which ball finder is calling and which called a session (`finder.js`), a ball's way into its bounce (`path.js`), a call close up from above (`closeup.js`), deleting a session: what goes, what stays and which is shown after (`deleting.js`), the score and the chair umpire's words (`score.js`), a match as it is kept (`match.js`), sentences made in The Tennis Broker voice (`phrases.js`), what the iPhone and the Apple Watch say to each other (`watch.js`), and what the phone on the fence, the server and a second phone say to each other (`live.js`) |
| `src` | The app's shell (`App.js`: the screens, the one camera, which way up, the match being played), what it remembers (`store.js`), secrets kept in the Keychain (`secure.js`), keeping the screen on (`awake.js`), the voice (`voice.js`, with the recordings listed in `voice-files.js`), names made by ElevenLabs (`broker.js`), the clipboard (`paste.js`), the Apple Watch from the iPhone's side (`watch.js`), the sessions kept and deleting one (`sessions.js`), sharing the calls with a second phone (`live.js`) and following another phone (`follow.js`) |
| `src/demo` | Try It Here: the made-up rally (`play.js`), its drawn court (`DrawnCourt.js`), and the simulator behind it and behind the tests (`sim.js`: play, what a ball finder would report of it, and where each ball really landed) |
| `docs` | Plans: calls like a real umpire, with recorded voices (`calls.md`), keeping the score (`scoring.md`), the ball network (`ball-net.md`), and the live link (`live-link.md`) |
| `src/screens` | The screens: Home, Speaker, Aim, Mark, Checks, Calling, Clips, Match, Key (the ElevenLabs key), Review (looking back: the first screen of an iPhone Duo that is open, and Sessions everywhere else), CallView (a call from above, over the screen it was opened from), Turn (shown over a camera step while the phone is upright, or the Duo open), Share (the live link's sheet, and its button over the camera), Follow (Follow Another Phone), Viewer (the second phone's view, in Safari and in the app) and Site (the site's root) |
| `src/ui` | The look ("The look", above): its colours, type and light or dark (`theme.js`), TTB's ground and scroll edges (`ground.js`), the deep green feature card (`feature.js`), the controls every screen is made of (`kit.js`), how a screen is laid out at any shape (`layout.js`: a page, or a camera step's words; `stage.js`: where a camera step's picture and its words go, and `strip.js`: where a page's buttons go in the strip down the side of a closed, upright iPhone Duo, both plain arithmetic with tests), what floats over the camera (`camera.js`), glass (`glass.js`), a match's score and point buttons while calling (`match.js`), the court from above with its balls (`plan.js`), the pictures (`icons.js`, Apple's symbols where the build has them: `symbol.ios.js`), picture pixels to screen points (`mapping.js`), asking first in an action sheet (`ask.js`; iOS's own on iPhone: `ask.ios.js`), a row swiped left to delete (`swipeRow.js`, and where a swipe ends, `swipe.js`, plain arithmetic with tests), a QR code (`qr.js`) |
| `tools` | `preview.mjs`: every screen at every shape, photographed in a browser. `voice-files.mjs`: writes `src/voice-files.js` from `assets/voice`. `find-ball.mjs`: the phone's ball finder run over a test clip here, to try its settings before they are sent to the phone (`ball-finder.mjs` is the Swift's twin). `replay.mjs`: a session's calls, or a clip's note played through the umpire again, read out plainly. `call-texts.mjs`: every clip recorded voices would need (it makes nothing). `find-court.mjs`: the search that finds the court by itself tried on rendered courts (`court-picture.mjs`) through the line finder's twin (`line-finder.mjs`): how often it finds the court, how often a wrong one, and what an attempt costs. `ball-net/`: the ball network, converted to Core ML and checked. `live-local.mjs`: the live link's site and server on this computer, with a made-up phone on the fence (or the app itself), photographed |
| `modules/line-umpire-camera` | The native side, in Swift: the camera at full frame rate, the ball finder, the line finder, test clips, the voice, the motion sensor, and from 0.3.0 the ball network (`BallNet.swift` and its models in `BallNet/`, run only while Neural Ball Finder is on). `index.web.js` stands in for it in the browser preview |
| `modules/watch-link` | The iPhone's side of the Apple Watch app, in Swift: WatchConnectivity (from 0.3.0) |
| `targets/watch` | The Apple Watch app, in SwiftUI, added to the Xcode project at each prebuild by `@bacons/apple-targets` (from 0.3.0) |
| `netlify` | The live link's server: its functions (`functions/`), what they do (`lib/live.mjs`, and `lib/memory-store.mjs`, a store in memory for the tests and `tools/live-local.mjs`), and its own `package.json` |
| `public` | Files the site serves as they are: `.well-known/apple-app-site-association`, for a build that opens the link in the app |
| `test` | The tests (the simulator they play is `src/demo/sim.js`) |

## Seeing every screen without a phone

`node tools/preview.mjs --out <folder>` exports the app for the web, opens it in Playwright's Chromium and photographs
every screen in every state at seven shapes, with each shape's real safe areas: iPhone upright (393 × 852) and on its
side, iPhone Duo closed (466 × 678) upright and on either side, iPhone Duo open (669 × 951) upright and on its side.
The closed Duo's on its side are measured from Francisco's screenshot of the device: 109 points on the side with the
system's pill, 25 on the other, 34 at the foot (`--duo-bottom 21` tries another foot).
It writes one picture a state, a contact sheet a shape (`sheet-<shape>.html`) and `index.html`. Where the system
draws (the Dynamic Island's band, the Duo's column, the Home indicator) is striped pink, so anything of ours under it
shows; `--plain` leaves that out, `--only aim` (a screen or a shape) takes fewer, `--no-export` reuses `dist/`,
`--scheme dark` is the iPhone set to dark (light by default) and `--dist <folder>` photographs another export (an
earlier build kept to compare with). It fails if the page logged a warning or an error.

In the browser the camera is a stand-in (`modules/line-umpire-camera/index.web.js`): a drawn court as a phone 2.6 m up
the back fence would see it, whose line finder answers with where the crossings really are. The page's address opens
any screen in any state (`src/preview.web.js` lists what it takes), for example
`?screen=checks&speaker=JBL+Flip+6&mount=solid` or `?screen=calling&calls=8&last=out`. At the open Duo's shapes the
first screen is looking back: `?screen=home&sessions=4` gives it made-up sessions. None of it is in the iPhone's
bundle: there Metro takes `index.js` and `src/preview.js`.

The pictures prove layout, not the phone: which way up the app opens, Apple's speaker button and the camera's own
picture turning with the phone can only be seen on an iPhone.

## Building

As for The Tennis Broker: no Mac and no PC. Builds are made by Expo in the cloud, on the faogozalos-team account
(`@faogozalos-team/line-umpire`), from a Claude session signed in as the team's build robot (`EXPO_TOKEN`), with the
team's App Store Connect key in the session's environment (`EXPO_ASC_KEY_ID`, `EXPO_ASC_ISSUER_ID`,
`EXPO_ASC_KEY_P8`, `EXPO_APPLE_TEAM_ID`), so nobody types an Apple password.

- **Done once (28 November 2026):** the app's ID `com.franciscogozalo.lineumpire` registered with Apple, its
  provisioning profile made (reusing the team's distribution certificate, which expires on 26 October 2027), the
  app's page in App Store Connect made by Francisco (Apple ID `6840455085`: Apple's API can't create an app), the team
  key assigned to the project for EAS Submit, and Francisco added to the internal TestFlight group, Team (Expo).
  Build 0.1.0 (1) went to TestFlight.
- **29 November 2026:** the first update to 0.1.0 (1), from `main` (the rebuilt screens, and everything under
  Version 1 above that isn't native): update group `fbfc9bbc-b1ad-4afb-beb0-2d41b39b716d` on the `production`
  channel. It was tried first on the simulator, on the app built as 0.1.0 (1) was (orientation `landscape`).
  A second the same night added Try It Here and what the umpire lets go (`2c11e6e4-eab7-47bd-aafb-3e318f3eb49c`),
  after the simulator had photographed the made-up rally being called on iOS. A third
  (`2e2d9d5e-b1ab-4408-bc51-5f02f5eb31c6`) put right what a second review of the JavaScript found: a screen the app
  put on its side stayed sideways after Stop with the iPhone's Portrait Orientation Lock on; Try It Here's opening
  words were cut off by its first "Out"; a session's notes lost the court when calling was stopped with the phone
  upright, and kept nothing of a session where nothing was judged; a clip's note could miss the camera and the lines.
- **The key, for each command that signs:** written from `EXPO_ASC_KEY_P8` to a file in the session's scratch folder,
  never the repository, never printed, and named by `EXPO_ASC_API_KEY_PATH` with `EXPO_APPLE_TEAM_TYPE=INDIVIDUAL`.
- **A change in `src`:** `npm test`, `npx expo export --platform ios`, then
  `npx eas-cli update --channel production --environment production --platform ios --message "what changed" --non-interactive`.
  The app picks it up when it next opens.
- **A native change** (anything in `modules`, `app.json`, a package): raise `version` in `app.json`, then
  `npx eas-cli build --platform ios --profile production --non-interactive --no-wait` and, once it has finished,
  `npx eas-cli submit --platform ios --profile production --id <build id> --non-interactive`.
- **Before a native build, and before an update:** Actions > iPhone simulator > Run workflow builds the app on one
  of GitHub's Macs without spending one of Expo's builds, opens it on a simulator and photographs each screen on real
  iOS, upright and on either side, and closed and opened again (the pictures are the run's `sim-shots`). Run it with
  orientation `landscape` to build the app as 0.1.0 (1) was built: that shows what an update does on that build. It
  has no camera or motion sensor, so the camera steps show without a picture. A screen is asked for by words given
  at launch (`-lineUmpireShow "screen=clips&lock=right"`, read in `src/App.js`).
- **Build 0.2.0 (1)** was made from the branch `next-build` (main, plus the native changes), which is where the
  next native changes go too. What it adds to 0.1.0 (1):
  - the live picture in a view of its own, and reported in each status (`previewing`), so the still under it is
    left out;
  - the ball finder sees the whole ball: a spot starts from yellow that moved and grows through all the yellow
    joined to it (the first build saw a large or slow ball, and a moving yellow shirt's edges, as slivers), in a file
    of its own (`BallFinderCore.swift`) that is run beside its JavaScript twin on the same frames
    (Actions > Ball finder);
  - the finder's settings and a clip's weight set from JavaScript (`src/tuning.js`), so tuning arrives in updates;
  - a player for recorded calls, and the iPhone voice's rate, pitch and volume (`docs/calls.md`);
  - the Bluetooth speaker kept awake while calling, by a sound too quiet and too low to hear (20 Hz, a five-hundredth
    of full level; `SPEAKER_AWAKE` in `src/tuning.js`): a speaker left in silence goes to sleep and then swallows
    the start of the next sound, which for "Out" is most of the word. Whether his speaker needs it, and whether this
    level is enough for it, only the court can say; the level and the pitch can be changed in an update;
  - a test clip that can't be written ends at once, and numbers arriving from JavaScript are checked before use;
  - the app opening upright by its own settings (no sideways flash), and the icon: the umpire's chair, in The
    Tennis Broker's and Court Booker's style (`assets/icon.svg`).
  JavaScript asks what a build can do before using it (`FEATURES` in `modules/line-umpire-camera/index.js`), so
  the same code serves both builds.
- **Its Swift was reviewed** before the build was spent (29 November 2026), and what the review found was put
  right first. Two things it could not settle here, for the first session with the build:
  - *The ball finder's worst case.* Growing a spot through all the yellow joined to it costs time where a moved
    pixel touches a large still area that passes for yellow (sand, dry grass, a pale wall, or everything under
    flickering floodlights): past about 150,000 pixels a frame it would take over 4 ms and frames would be dropped
    at 240 a second. Nothing breaks; the status's `procMs` and `measuredFps` show it, and `grow: 0` or a tighter
    search area, sent in an update (`FINDER` in `src/tuning.js`), is the way out.
  - *Sound after speech.* Whether the iPhone voice lets go of the sound when it finishes, which would clip a
    recorded call that starts just after it. To listen for once recorded calls are in.
- **Made on 29 November 2026: 0.2.0 (1)** (Francisco: "Build now", then "Use my other Expo account"). Expo refused
  the build on the team account ("This account has used its iOS builds from the Free plan this month, which will
  reset … on Tue Dec 01 2026"), so this one build was made on his other account, `faogozalo86s-team` (project
  `@faogozalo86s-team/line-umpire`, build `e2b591d9-2b41-40fa-93bd-88dfda19e7e9`), and sent to TestFlight from there.
  - It is the same app to Apple and to the phone: the same bundle ID, signed with the same distribution certificate
    and profile (handed to that one build from the team account, kept nowhere else).
  - **Its updates still come from the team project**, exactly as before: inside the build, the updates address is
    the team project's, the channel `production` and the runtime version `0.2.0` (checked in the .ipa's `Expo.plist`
    before it was sent). So updates are published from `main` with the team's robot as always, and this
    repository's `app.json` still names the team project. Nothing here points at the other account.
  - The refused attempt on the team account used up its build number 2, so the team's next build is number 3.
  - How, for the next time the allowance runs out: a private copy of the checkout with `owner` set to the other
    account and `eas init` for a project there (leaving `updates.url` alone); `"credentialsSource": "local"` in the
    build profile with a `credentials.json` naming the certificate and profile (never committed, never uploaded);
    the App Store Connect key named in the submit profile. The other account's sign-in came through the session's
    secure form as a network secret for `api.expo.dev`. **While that secret is saved, every Claude session signs in
    to Expo as the other account, and the team's projects (this one's updates, The Tennis Broker) can't be reached:
    it is deleted from the environment's settings as soon as the build has been sent.**
- **The first update to 0.2.0 (1), 29 November 2026** (`aca078a1-f17c-47e3-8c2a-4850bccb4834`, from `main`, on the
  team project's `production` channel, which is where that build looks). Francisco, of the build: "it still looks
  very slightly amateurish. The lines to set up these seem really thick and cartoonish. They should be more
  streamlined and modern", and it took no account of an iPhone Duo being opened; of the mock shown to him: "Do it,
  publish". It carries:
  - the guides over the camera as one fine line (1.25 points, white, a faint dark edge), colour kept for what has
    changed, nothing filled in and nothing in a box (`LINE`, `GUIDE`, `HALO` in `src/ui/camera.js`);
  - **Close iPhone Duo**: on a screen whose shorter side is 600 points or more (the Duo unfolded) the camera steps
    ask for it to be closed, and calling pauses if it is opened;
  - **looking back** (`src/screens/Review.js`, `src/core/review.js`): the open Duo's first screen, with the sessions
    called so far, the court from above with every judged ball, stepping through the calls, and Set Up and Settings
    a tap away. Its layout was checked at the Duo's shapes in the browser preview only (no simulator is an open
    Duo); on the simulator it was opened by name on an iPhone, to see that it runs on iOS.
- **The second update to 0.2.0 (1), 29 November 2026** (`f390acf7-b95e-404a-9b96-a331be0a0aca`): the opening.
  Francisco's recording of an open iPhone Duo showed the app open right and, about 0.7 seconds later, the screen
  swing round and back. That is when the opening code freed the screen after holding it one way, a step written for
  the first build, which could only start on its side. Build 0.2.0 opens the way the phone is held by itself, so
  nothing is asked of iOS at opening any more, and the camera steps' screen-following isn't run on an open Duo. Not
  reproduced here (no simulator is a Duo): the timing and the library's own code (`enforceDesiredDeviceOrientation`
  sets the device's orientation by hand after each lock) are what point to it.
- **The third update to 0.2.0 (1), 29 November 2026** (`2d908eef-d8c9-4c3f-8a98-78ccf04d352f`): the camera's
  picture across the whole screen. Francisco, with a screenshot of Apple's Camera filling his iPhone Duo: it "looks
  weird because the camera can use the whole thing"; of the two ways shown to him (the whole frame with a bar under
  it, or the screen filled and the frame's sides cut, which loses the court's near corners): "I prefer A"; then
  "Publish". The camera's whole frame now runs to the screen's own edges, under the Dynamic Island or the Duo's pill,
  with the step's words and buttons in a slim bar under it (iPhone Duo closed, on its side: 678 by 381 points, was
  477 by 268) or a panel beside it (iPhone on its side: 579 by 326, was 487 by 274); the rule is `src/ui/stage.js`.
  The closed Duo's real safe areas on its side, measured from his screenshot: 109 on the pill's side, 25 on the
  other, 34 at the foot. Checked in the browser preview at those numbers and on the iPhone simulator; for his Duo to
  show: the bar's sentences in Apple's own typeface, anything of the system's low in the pill's strip, and the
  screen's rounded corners over the picture's.
- **The fourth update to 0.2.0 (1), 29 November 2026** (`0f8e9585-0d11-49c8-892f-30c52d153b9e`): the Duo's strip.
  Francisco, of the first screen on his iPhone Duo, closed and upright: "Whats with the divider line before the
  button? [Why] are you not using the vertical space the iphone duo has for buttons/menus?"; of the mock: "Do it";
  then "I don't see the latest version yet". The line above a page's pinned button is gone at every shape, and where
  an upright screen has a system strip down one side, a page's buttons live in it (`src/ui/strip.js`): the main one
  a green disc at its foot, the others from 238 points down, below the clock and status. Checked in the browser
  preview against the published version picture for picture, and on the iPhone simulator (which has no strip).
- **The fifth update to 0.2.0 (1), 29 November 2026** (`b69e6bf3-96ea-4888-a896-1570cad57124`): a shake is not a
  move. Francisco: "The phone moved bit, how sensitive is it? As the balls hitting the fence will cause some
  vibrations". Calling paused on a single reading 0.6 of a degree from where it started. Now (`src/core/steady.js`)
  past 0.35 of a degree it is shaking, the badge says Steadying and nothing is judged; once still for a second, it
  pauses only if it has come to rest more than half a degree away, or was lifted off, or never settles. The tilt
  sensor can't see a very small slip: re-checking the court's lines against the picture after a shake is the cure,
  built on the court finding to come.
- **The sixth update to 0.2.0 (1), 30 November 2026** (`e706d3cd-fe4d-4daa-a975-4d3cbc972b33`, from `main` at
  `ae984fc`). Francisco, going to sleep: "On the calls, I want to be able to click and or select them to review,
  birds eye view like professional … Use elevenlabs tennis broker male to record the calls and or to be able to call
  points in a match if the player provides the players first". It carries every call seen from above (a tap on a
  call in a session opens it: the line at its true width, the ball's way in and its mark, the distance and its
  doubt), Sessions on every shape, the calls recorded in The Tennis Broker voice (male) and Match, where the chair
  calls the score after every point (Version 1, above). Tried first on the simulator, on the app built as 0.2.0 was.
- **Made on 30 November 2026: 0.3.0 (2)** (Francisco, going to sleep: "You have full autonomy … deliver the full
  app, end to end"), from `release` at `089fda3`: everything under Version 0.3.0 above. Made, as 0.2.0 was, on the
  other account (`faogozalo86s-team`, build `adf63d1b-923c-4673-aef7-3b5a754b4e48`, submission
  `1ae263d4-24ea-4eba-9a48-8e05d39e2ee3`), the team's iOS builds for November being used up, with a `credentials.json`
  naming both targets (Signing the Apple Watch app, below). Checked in the .ipa before it was sent: `Expo.plist`'s
  updates address is the team project's, runtime `0.3.0`, channel `production`; `Watch/LineUmpireWatch.app` inside,
  `com.franciscogozalo.lineumpire.watchkitapp` 0.3.0 (2) for watchOS 10 with its own App Store profile; the ball
  network's three models in `LineUmpireBallNet.bundle`; the 37 recordings. Actions > iPhone simulator had passed on
  `native` at `238a7a7`, whose native code differs from `089fda3` only in two comments.
- **Made on 1 December 2026: 0.4.0 (3)** (Francisco: "Build now"), from `build-040` at `b84988f` (`release` at
  `ef78e24` and the 0.4.0 changes): Version 0.4.0, above. Made on the team account, its allowance new for December
  (build `4172d731-0ba6-443e-8f52-df8713cd5a7f`, build number 3, as the refused attempt of 29 November had left it),
  signed with local credentials as 0.3.0 was: `credentials.json` in a private copy of the checkout naming both
  targets, the iPhone app's new profile "Line Umpire App Store 0.4.0" (with Associated Domains) and the Watch app's
  profile as before, the same distribution certificate. Checked in the .ipa before it was sent: 0.4.0 (3),
  `UIUserInterfaceStyle` Automatic, `Expo.plist`'s updates address the team project's with runtime `0.4.0` and
  channel `production`, the embedded profile carrying `com.apple.developer.associated-domains` and the app signed with
  `applinks:line-umpire.netlify.app`, `Watch/LineUmpireWatch.app` 0.4.0 (3), and `LineUmpireBallNet.bundle`. Actions
  > iPhone simulator (run 46657684891) and Actions > Ball finder (run 46657690324) passed on `65d9369` first, whose
  code is `b84988f`'s. Sent to TestFlight by EAS Submit (it waited 46 minutes in Expo's queue).
- **The first update to 0.3.0 (2), and the seventh to 0.2.0 (1), 30 November 2026** (`a4b98d10-c942-4bd9-a677-b0697cbe2d24`
  and `0a677bd3-04a0-4e2f-88ac-70f684d0bb5b`, the same JavaScript from `release` at `4f7b886`; for 0.2.0, `version` in
  `app.json` and `VERSION` in `src/App.js` were set to 0.2.0 for that one command and put back): Aim finding the
  court by itself, and the word Phone drawn under the balls on the court from above. 0.2.0 has no glass, symbols,
  Watch link or Keychain, so there it looks and works as the sixth update did, with Aim's search added.
- **The second update to 0.3.0 (2), and the eighth to 0.2.0 (1), 30 November 2026** (`e0bd6228-0a7e-4b38-9d45-dfb6e6c52112`
  and `694aab7e-3f18-4ee2-8ae5-f281df7ecae5`, from `release` at `99a1b0a`): on the court from above, the word Phone
  goes to whichever side of the phone's mark has less in its way, so a ball just behind the near baseline, its ring
  and its arrow are never run into it.
- **The third update to 0.3.0 (2), and the ninth to 0.2.0 (1), 30 November 2026** (`a34db816-2883-4d59-99b9-d8adca9efba4`
  and `07822fe1-de04-4f39-bd20-eb70f07c0a83`, from `release` at `b93882e`): the calls in a calm voice. Francisco: "Why
  does it seem like the voice is screaming out? … Umpires are usually very calm, cool, collected." The first "Out"
  takes had been made "sharp, loud, urgent" (about 330 Hz); made again calm, at the chair's pitch and loudness, with
  a serve's "Fault" ready for serve calls (`docs/calls.md`, "The calm recordings").
- **The fourth update to 0.3.0 (2), and the tenth to 0.2.0 (1), 30 November 2026** (`48454c91-ea81-449f-968d-e488dd29426e`
  and `5dd48f90-a7de-479c-8375-6496c50c15f5`, from `release` at `ad21ae1`): deleting a session. Francisco: "There's
  currently no way to delete a session." Swiped left in Sessions (a long swipe deletes, as Mail does), or the trash
  inside a session, always asked first (Deleting a session, above); and the word Phone left out of a plan too small
  for it.
- **The fifth update to 0.3.0 (2), and the eleventh to 0.2.0 (1), 30 November 2026** (`ad64267f-d3f7-4333-9d68-d2d419323987`
  and `6c468e58-a386-440c-a262-f9822d88c6e6`, from `release` at `6f216df`): serve calls. Francisco: "You need to add
  the serve check into the app." A serve's first bounce judged against its service box, "Fault" in the calm voice
  when it misses, a double fault giving the point in a Match (`docs/calls.md`, "Serves"). Actions > iPhone simulator
  passed on `6f216df` first (run 46399639499), the Watch app's "FAULT" for the next build compiling with it.
- **The sixth update to 0.3.0 (2), and the twelfth to 0.2.0 (1), 30 November 2026** (`cc94d3d9-5f43-42a3-923b-544befdecbb4`
  and `96e243a6-3891-46fd-9d15-e93ef8caf62d`, from `release` at `80398ff`): the live link (Second phone, above).
  Francisco: "How about we build a qr connection to another phone … their internet connection must still work"; of
  the ways offered, a link over the internet, and view and score. The site was deployed and checked end to end
  first, and Actions > iPhone simulator passed on `0d9cd8d` (run 46417469035).
- **The seventh update to 0.3.0 (2), and the thirteenth to 0.2.0 (1), 30 November 2026** (`a75f51f7-ae19-4465-821a-cd5c092f4f46`
  and `7e9a1cb0-a626-4f06-a947-a8f969e80460`, from `release` at `bb35eff`): the new look (The look, above). Francisco:
  "Can we ensure both the site and the app have a premium UI like The Tennis Broker?"; of the before-and-after
  pictures, "Publish". Both builds were made dark only (`userInterfaceStyle`), so on them the app shows the dark
  version; `app.json` now asks for `automatic`, which the next build carries. The site was deployed first (deploy
  `6b0d87643facad3e7dd8f460`, from a clean copy of `release` at `bb35eff`; its root checked in light and dark, the Apple
  file and a link opened with `curl`), and Actions > iPhone simulator passed on `bb35eff` (run 46438705662, no
  JavaScript errors). He added: "The Tennis Broker was given as an inspiration/suggestion, I did not expect you to
  copy verbatim"; three looks of Line Umpire's own were mocked on `own-look` (Hard Court, Instrument, Centre Court),
  and he chose to keep this one: "Leave as is, focus on the functionalities". `own-look` stays unmerged.
- **The eighth update to 0.3.0 (2), and the fourteenth to 0.2.0 (1), 30 November 2026** (`dda46cf3-fb6b-42ac-a320-52e8e313f8e7`
  and `dc3a1f70-0bd2-466f-9343-cee095954eae`, from `release` at `8f0dabf`): the Neural Ball Finder switch
  (`docs/ball-net.md`, "The switch"), off until turned on, shown only on 0.3.0. Francisco: "Publish". Actions > iPhone
  simulator passed on `8f0dabf` (run 46482351195, the switch on the first screen on real iOS, no JavaScript errors),
  and Actions > Ball net (run 46482356736): the models as shipped, and `BallNet.swift` as in 0.3.0, give the original
  network's answers on Apple's Core ML with every choice of processor. The site needs nothing new for it.
- **The ninth update to 0.3.0 (2), and the fifteenth to 0.2.0 (1), 30 November 2026** (`20b80835-cc37-47b3-ac8b-aef53501412a`
  and `5f9a945d-29d5-424c-9abf-66ba4e408c73`, from `release` at `8b9cca4`): the doubt grows with the ball's speed across
  the line (`docs/calls.md`, "The doubt grows with the ball's speed"). Francisco, of a doubt that grows with speed: "yes";
  of its measured cost, strength 0.25: "As it is". The site was deployed first (deploy `6b0de9a5127954ab16c3856b`, from a
  clean copy of `release` at `8b9cca4`), so the second phone's close-up words match, and Actions > iPhone simulator
  passed on `8b9cca4` (run 46509738717, no JavaScript errors).
- **The tenth update to 0.3.0 (2), and the sixteenth to 0.2.0 (1), 30 November 2026** (`019b6d79-2275-4442-99de-10c31a4dbdaa`
  and `dc9d2f2e-c75f-4839-b282-fe400e025798`, from `release` at `cd75f85`): Let (`docs/scoring.md`, "Lets"), and the
  Spoken Directions in The Tennis Broker voice (`docs/calls.md`, "The directions"). Francisco, asked whether it can tell
  faults on the first and second serve and lets: of a Let button, "Build now too"; of the directions: "have the
  instructions set up in the tennis broker voice too. Credits have just reset"; of both, before publishing: "Yes". The
  site was deployed first (deploy `6b0def34b88760a6e6913418`, from a clean copy of `release` at `cd75f85`; a `let` from
  a second phone checked answered there, an unknown command refused), and Actions > iPhone simulator passed on
  `cd75f85` (run 46516969707, the Watch app's Let row compiling with it, no JavaScript errors). The Watch's Let reaches
  the wrist with the next build.
- **The first update to 0.4.0 (3), the eleventh to 0.3.0 (2) and the seventeenth to 0.2.0 (1), 2 December 2026**
  (`28184a2a-21cc-4934-8a9b-43ef58d8d7ec`, `8e740aa8-0728-4ffd-8273-6743e7ccd801` and
  `dd48becd-35b5-405b-b41b-eabc68a2ecd9`, from `release` at `6539f08`): with Neural Ball Finder on, the network finds
  the ball too, and a racket hit is never a bounce (`docs/ball-net.md`, "The network finds the ball too";
  `docs/calls.md`). Francisco sent his own clips filmed by another app ("can the app use this to test itself"): on the
  first (8 bounces, all in) it took Neural Ball Finder on from 0 bounces found to 7, all called in; on three more (112
  real bounces, each that mattered checked by eye) from 26 found to 41, with no wrong "Out", where the standard finder
  alone said "Out" 4 times wrongly. Of the clips' setup: the phone 2.2–2.4 m up and 6.2–6.4 m behind the baseline puts
  the far baseline at the net's top tape, where nothing can call it. Francisco: "Publish and follow up". Actions >
  iPhone simulator passed on `6539f08` (run 46872677851, no JavaScript errors).
- **The second update to 0.4.0 (3), the twelfth to 0.3.0 (2) and the eighteenth to 0.2.0 (1), 3 December 2026**
  (`d3a4047a-e4c0-4c96-bb48-b38c2e29819a`, `3373fc41-ba6a-4915-960c-48a271735f6e` and
  `a77dedd6-9736-4bac-8a3b-8caa8545a7b4`, from `release` at `6b61e8a`): the follow-ups his clips showed. A racket hit
  told by the turn, not the spot's size, which allows for a smeared or soft-edged spot; a second bounce and a ball off
  the net never called; in a match a point given starts the next point at once, so the next ball across is the serve
  (`docs/calls.md`, "A racket hit is told by the turn", "A serve with no pause before it"); the far baseline warned of
  where the net hides it or it's too far to call, on Aim, Mark and Checks and spoken, and never called there
  (`guide.js` `farBaseline`); and Mark refining on real courts (`src/core/markFit.js`). On his three clips (112 real
  bounces): with Neural Ball Finder on, 41 found to 71, no wrong "Out"; off, 18 to 39, wrong "Out"s 2 to 0. Francisco:
  "Publish and follow up … Publish that once done too", and, told what got slightly worse on the simulator, "Publish".
  Actions > iPhone simulator passed on `6b61e8a` (run 46999456641, no JavaScript errors).
- **To make the next one** (each build is one of the team account's fifteen a month on Expo's free plan, shared
  with The Tennis Broker):
  1. Actions > iPhone simulator on `next-build` passes, and Actions > Ball finder.
  2. Raise `version` in `app.json`, `VERSION` in `src/App.js` and, from 0.3.0, `CFBundleShortVersionString` in
     `targets/watch/Info.plist` (`npm test` checks the three agree). Build from the branch, and merge it into `main`
     once Expo has accepted the build: until then `main` stays at the version on TestFlight, so updates can still
     be published to it.
  3. The key file, then `npx eas-cli build --platform ios --profile production --non-interactive --no-wait`, and
     when it has finished `npx eas-cli submit --platform ios --profile production --id <build id> --non-interactive`.
  4. An update reaches only the build with its version. Until Francisco's iPhone has 0.4.0 from TestFlight, each
     update is published three times: once as it is (0.4.0), and once each with `version` in `app.json` and
     `VERSION` in `src/App.js` at 0.3.0 and at 0.2.0 for that one command, put back after. 0.1.0 (1) keeps the last
     update it was sent.

## Signing the Apple Watch app (from 0.3.0)

Build 0.3.0 carries a second app inside the iPhone app, so Apple has to know it and EAS has to sign it. Nothing else
changes: the same team, distribution certificate, project, channel and App Store Connect record. The Watch app has
no capabilities and no entitlements (WatchConnectivity needs none), so nothing has to be turned on for it.

- **Its bundle identifier:** `com.franciscogozalo.lineumpire.watchkitapp` (`targets/watch/expo-target.config.js`;
  its Xcode target is `LineUmpireWatch`, the iPhone app's `LineUmpire`).
- **Its App ID:** an explicit App ID for that identifier in the team's Apple Developer account, with no capabilities.
  EAS registers it with the team's App Store Connect key as it makes the profile; if it can't, add it by hand:
  developer.apple.com > Certificates, Identifiers & Profiles > Identifiers > + > App IDs > App, "Line Umpire Watch",
  explicit, `com.franciscogozalo.lineumpire.watchkitapp`, nothing ticked.
- **Its provisioning profile:** an App Store profile for that App ID, made with the same distribution certificate
  as the iPhone app's (it expires on 26 October 2027).
- **In order** (as The Tennis Broker's Watch app was done):
  1. Actions > iPhone simulator on this branch passes: it builds the Watch app for the watchOS simulator, on its own
     and inside the iPhone app, and fails if either fails.
  2. With the key file written as for any build, once, in a terminal that can answer (a pseudo-terminal: EAS makes
     a new target's first profile only when it may ask), with no build queued, so a problem here costs nothing:
     `npx eas-cli credentials:configure-build -p ios -e production`. To "Generate a new Apple Provisioning
     Profile?" for `LineUmpireWatch`: yes; to "Set up Push Notifications?": no. Its output should name both
     `com.franciscogozalo.lineumpire` and `com.franciscogozalo.lineumpire.watchkitapp`.
  3. The build as before (`--non-interactive` works again from then on), then the submit. TestFlight takes the
     Watch app with the iPhone app: on the iPhone, the Watch app's Available Apps lists Line Umpire to install
     (or it installs itself with Automatic App Install on).
- **If the build is made on the other Expo account again** with local credentials, `credentials.json` needs an
  entry for each target, keyed by the target's name: `"ios": { "LineUmpire": { … }, "LineUmpireWatch": {
  "provisioningProfilePath": "…", "distributionCertificate": { … } } }`, the Watch app's profile made first as
  above.
- **What prebuild says:** `@bacons/apple-targets` warns that `ios.appleTeamId` is missing. EAS sets the team as it
  signs, as for The Tennis Broker, which has none either; the simulator build doesn't sign.
