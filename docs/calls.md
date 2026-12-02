# Calls like a real umpire

A plan for how Line Umpire should sound, written on 28 November 2026 after Francisco's "think about for later using
multiple variations of the calls like a real umpire would. We will then leverage ElevenLabs." The rules are built and
tested (`src/core/calls.js`, `src/core/score.js`). The recordings were made on 30 November 2026 in The Tennis Broker
voice (male) and are in the app: see **What plays, and when** below.

## How real umpires call

- **A line umpire has very few words.** In a rally, a ball that lands out is "Out". A serve that misses its box is
  "Fault". A ball that is in gets no call: silence means play on.
- **The delivery changes, not the words, and the voice stays calm.** A ball a metre long gets an unhurried "Out"; a
  ball a few centimetres out gets the same calm word said firmly, at once, because that is the call a player must
  hear to stop. Never shouted (Francisco, 30 November 2026, of the first recordings, made "sharp, loud, urgent":
  "Why does it seem like the voice is screaming out? … Umpires are usually very calm, cool, collected").
- **If in doubt, it's in.** Anyone calling a line gives a ball they can't be sure of to the hitter.
- **Two voices on a court.** The line umpires make the short calls. The chair umpire speaks calmly: the score after
  every point, "Let", "Correction, the ball was good", "Time". Here both are The Tennis Broker voice, at the same
  calm pitch and loudness.
- **The chair's phrases are fixed too.** The server's score first ("Fifteen–love", "Thirty–all"), "Deuce",
  "Advantage Smith", "Game Smith. Smith leads three games to two.", and in a tie-break zero instead of love with the
  leader named after the score ("Four–three, Jones").

So "variations" for an umpire are not different sentences, as The Tennis Broker's alarms have. They are **how firmly a
call is made** and **several recordings (takes) of each call**, so the same sound is never heard twice running.

## What Line Umpire says

### The line umpire's voice

| Call | When | Said how |
| --- | --- | --- |
| Out | A rally ball lands out | Three levels, by how far out |
| Fault | A serve misses its box (**Serves**, below) | Three levels |
| Long · Wide | The other style: where a rally ball missed, in place of "Out" | Three levels |
| (nothing) | The ball was in, or too close to call | |

The three levels (`lineCall`):

| Level | The ball was out by | Delivery | Takes |
| --- | --- | --- | --- |
| Tight | under 10 cm | Calm and firm, the word clear and complete, never raised | Out 5, Fault 5 |
| Firm | 10 to 35 cm | Calm and certain, at speaking volume: the ordinary call | Out 5, Fault 3 |
| Clear | over 35 cm | Matter-of-fact and unhurried | Out 4, Fault 4 |

**If in doubt, it's in** (`doubtFor`): a ball measured out by less than the camera can tell isn't called. What it can
tell is the spot's doubt (`doubtAt`: about 1.5 cm near the phone and about 5 cm at the far baseline on a well-found
court, and three times as much when only your marks were used, or on the far half of a court Mark refined on its
near half only, `farRough`), grown since 30 November 2026 by how fast the ball comes across the line (**The doubt
grows with the ball's speed**, below). The spot's doubt alone halved the wrong "Out" calls in the simulator (28 to 13
in 867 bounces) and let about two close outs go for each one it saved. The screen still lists every close ball with
what was measured. Where the far baseline can't be called from where the phone is (the net hides it, or a pixel there
covers more than 40 cm: `guide.js` `farBaseline`; README, "The far baseline and the net"), a ball measured within a
metre of it or beyond is never called (2 December 2026): `doubtFor` gives it `NOT_CALLED`, more than any ball is
measured out by, so a serve there is judged good, and Calling keeps it among what it didn't call ("far baseline: not
called from where the phone is"), never as a call.

**Takes** (`Takes`): each call and level has its own shuffled round of takes. Every take is heard once before any
comes back, and a new round never starts with the take just heard.

### The chair umpire's voice

Fixed lines (`CHAIR_LINES`), one recording each where recorded (the words are the recordings'):

| When | Words |
| --- | --- |
| Calling starts | Line umpire ready. Play. |
| Calling stops | Line umpire off. |
| The phone is knocked | Let. The phone has moved. Calls are paused. |
| Calls carry on | Play. |
| A call is overruled from the Watch | Correction. The ball was good. |
| A point is replayed | Let. Replay the point. |
| The ball bounced twice | Not up. |
| Heat, battery | The phone is getting hot. Shade it if you can. · Battery low. |
| The Speaker step's test call | You will hear the calls from here. |
| The court found by itself, or not (Aim, with Spoken Directions on) | Court found. Calling starts in three seconds. · I can't find the court. Hold the phone still, or mark it yourself. |
| A let is given (the Let button, in a match) | Let. First service. · Let. Second service. |

A fault is the line umpire's call alone. As the ITF's procedure for chair umpires has it, the chair says nothing after
a first fault and after a double fault announces the score, as after any point; "Double fault" is not a chair
umpire's phrase, and "Second service." alone, which this table once had, isn't either. "Second service" is said only
after a let on a second serve, as "Let. Second service.": the phone can't see a let, so it is said when the Let button
gives one (`docs/scoring.md`, "Lets"), "Let. First service." after a let on a first serve. The serve count stays as it
was before the let: a fault on the second serve played again is a double fault.

The score (`announce` in `src/core/score.js`), for when the score is kept (`docs/scoring.md`):

| After | Words |
| --- | --- |
| A point | Fifteen–love. · Thirty–all. · Deuce. · Advantage Morag. |
| A game | Game, Sam. Sam leads three games to two. · Game, Morag. Two games all. · Game, Sam. First game. |
| Six games all | Game, Morag. Six games all. Tie-break. |
| A tie-break point | One–zero, Sam. · Three–all. Change ends. |
| A set | Game and first set, Morag. Six games to four. Morag leads one set to love. Sam to serve. |
| The match | Game, set and match, Morag. Six–four, three–six, ten–seven. |
| The start | Morag to serve. Play. |
| A point taken back (Undo) | Correction. Thirty–fifteen. |

"Change ends." is ours: a chair umpire calls "Time" after the break instead, but players without one need telling.

## Why recordings, and where the time goes

A call has to be heard while the ball is still on its way to the other player.

| Step | Time |
| --- | --- |
| The bounce is decided (a few frames after it) | 0.05 to 0.1 s |
| The iPhone voice starts speaking | 0.1 to 0.3 s |
| A recording already loaded starts playing | about 0.02 s |
| A Bluetooth speaker plays what it is sent | 0.1 to 0.25 s, whatever we do |

ElevenLabs can't be asked at the moment of the bounce: it takes a second or more. So the line calls are **recorded
once and kept in the app**, as The Tennis Broker's alarms are. They name nobody, so they are the same for everyone.

**A speaker that has gone to sleep.** There is one more delay, and it can be the largest: a Bluetooth speaker left
in silence for a while goes to sleep, and takes a moment to wake when the next sound comes, swallowing its start.
"Out" is so short that most of the word can go. The next build keeps the speaker awake while calling, with a sound
too quiet and too low to hear (a 20 Hz hum at a five-hundredth of full level; `SPEAKER_AWAKE` in `src/tuning.js`,
changeable in an update). The build on TestFlight can't do this. **To listen for on court:** is the first "Out"
after a long rally, or after a pause, clipped at its start? If it is, that is this.

## Making the clips (needs Francisco's yes: it uses ElevenLabs credits)

- `node tools/call-texts.mjs` lists every clip, its words and its delivery, and what it would use. It makes nothing.
  Today: 32 line clips ("Out" and "Fault") and 24 chair clips, about 700 characters once, about 2,100 with each
  made three times to keep the best, plus the delivery direction sent with each (about 30 characters a clip).
- A one-word shout doesn't always come out right, so each take is made a few times, measured (its length, how loud,
  that it starts at once with no silence before the word) and then chosen by ear. Clips are trimmed to start on the
  word and levelled so "tight" really is the loudest.
- **Two voices to choose in ElevenLabs:** a line umpire (short, sharp, carries across a court) and a chair umpire
  (calm and clear). The chair could be The Tennis Broker voice, which the account already has, so the two apps sound
  like one family. The line umpire's would be a new voice made with Voice Design.
- The account had about 1,200 credits left on 28 November 2026 and renews on 30 November, so nothing is made before
  then.

## Getting them into the app (done: build 0.2.0's player, 30 November 2026)

The build on TestFlight can only speak with the iPhone voice. Playing recordings at once needs a small player in the
app's native side: clips loaded when calling starts, each started within a few hundredths of a second, mixed over
whatever else is playing. That is a new build. The clips themselves then travel with updates, so new takes or another
voice never need a build.

Until then: the iPhone voice says "Out", and from this version it stays silent on balls too close to call.

## The score's words with names

"Advantage Morag" needs Morag's name in the umpire's own voice. Two ways, to choose between when the score is built:

1. **Sentences made ahead, two at a time.** After any point only two things can be said next (the point goes one way
   or the other). The app asks ElevenLabs for both while the point is played, keeps every sentence it has ever made,
   and falls back to the iPhone voice when there's no signal. Natural, whole sentences; about 30 characters each the
   first time, nothing after.
2. **Short clips joined at a pause.** Each player's name is made once in a handful of phrases ("Game Morag.",
   "Advantage Morag.", "Morag leads", "Morag to serve."), and the rest ("five games to two.", "Fifteen–love.") is the
   same for everyone and kept in the app. Works with no signal; the joins can be heard if the voice isn't steady.

`node tools/call-texts.mjs --names Morag,Sam` lists every sentence a match between two players can produce (about
540: 344 the same for everyone, 196 with a name).

## What plays, and when (30 November 2026)

`src/voice.js` and `src/core/voice.js`, tested in `test/voice.test.mjs`.

- **The recordings** (`assets/voice`, listed with their lengths in `src/voice-files.js`, written by
  `node tools/voice-files.mjs`): "Out" and a serve's "Fault" at three strengths (below); eleven chair lines (the two
  let lines since 30 November 2026: below); the sixteen game scores that name nobody ("Fifteen–love." to "Deuce. Deciding point."). The update brings them to the phone;
  as the app opens each one's file is found with expo-asset and all are loaded into the build's player, "Out"
  first. A loaded recording starts at once.
- **"Out"** is played the moment the umpire calls it, cutting off whatever is being said: the next take at that
  strength from a shuffled round, so the same take never comes twice running.
- **The chair and the score** wait their turn: a score waits for the "Out" that gave the point, then its sentences
  play one after another with a short pause. "Let. The phone has moved." and "Line umpire off." are said at once.
- **One voice for each thing said.** If every sentence of a score can play as a recording (the game scores, the
  chair's "Play.", and sentences with names made in The Tennis Broker voice, below), it is played; if any can't, the
  iPhone voice says all of it at once. Without a key, a point's score ("Thirty–fifteen.") is The Tennis Broker's
  and a game's ("Game, Sam. Sam leads three games to two.") is the iPhone voice's.
- **Nothing goes silent.** No recording, a build without the player (0.1.0), loading not finished, or a recording
  that doesn't start: the iPhone voice says the same words, at the strength's rate and pitch for "Out".
- The Speaker step's test call is the chair's "You will hear the calls from here." and then an "Out".

**Names in The Tennis Broker voice** (`src/broker.js`, `src/core/phrases.js`): with Francisco's ElevenLabs key
(ElevenLabs Key, on the first screen; kept only on the iPhone, `src/secure.js`), each sentence with a name is made
once by ElevenLabs (the voice found by its name, model `eleven_v4`, MP3 at 128 kilobits) and kept in Documents ›
phrases by its exact words, so it costs credits only the first time. As a match starts its likely sentences are
made ("Game, Sam.", "Advantage Sam.", "Sam to serve.", the set and match lines, "Change ends.", "Correction."); while
calling, what either way the next point could go would bring is made while it is played (way 1 above, as it was
planned). A first match between two players asks for about 900 to 2,000 characters; the same two players, match
after match, about 5,500 in all, after which nothing more is made. Two requests at a time, each given up after 20
seconds; leaving Calling drops what it asked for and hasn't started. A sentence that isn't ready when it is due is
said by the iPhone voice, at once.

## The directions (30 November 2026)

Francisco: "have the instructions set up in the tennis broker voice too". With Spoken Directions on (first screen)
everything the phone says to talk you through setting up is now The Tennis Broker voice. Until then only the court
found and not found were (the chair's `found` and `notFound`); every other direction was the iPhone voice.

| Where | Words (two takes each) |
| --- | --- |
| Aim | Put the far baseline inside the marks. The phone finds the court by itself. |
| Aim, the level (`guide.js` `levelAdvice`) | Turn the phone on its side. · Level. · Turn it on the mount: raise the left end a touch. (and a little, a fair bit, a lot; the right end the same: eight sentences, each recorded whole) |
| Checks, the mount | Give the fence a gentle shake, then let go. · It moved. Aim it and mark the court again. · It wobbles. Tighten the mount, then test again. · Mount is solid. |
| Calling | A made-up rally. This is how the calls will sound. · Check the court still lines up. · That's the demonstration. |
| Aim, a court found whose far baseline can't be called (2 December 2026) | Court found, but the far baseline won’t be called from here: raise the phone, or tap Start Now. |

- **Which are said.** "Waiting for the motion sensor…" is shown but never said (Aim says the level only while the
  phone is off level, which needs a reading), so it isn't recorded. "Level." and the four "a touch" sentences
  aren't said today either: the level is said only past 2 degrees off, and "a touch" is under 1.25. They are
  recorded all the same, so the ten the level can give are all there if that changes.
- **Made** in The Tennis Broker voice (male), Eleven v4, each sentence with "[calm]" before it and its words exactly
  as the screen has them, as MP3 (44.1 kHz). A trial of two sentences, plain and with "[calm]", came out alike
  (plain 136 and 152 Hz, calm 124 and 150, the chair's own lines 137 to 156); "[calm]" was kept, as for the calls.
- **Checked before keeping:** each take heard by a speech model, after trimming, saying exactly its words (case,
  stops and the hyphen in "made-up" aside); no pause inside a line longer than half a second (the longest, 0.49 s,
  is between the demonstration's two sentences); pitched 107 to 150 Hz (median 130). One take failed ("Check the cord
  still lines up.") and was made a third time; the other 35 passed first time.
- **Trimmed and levelled** to the chair's (24 kHz mono 16-bit WAV, as the others): each starts 15 ms before its first
  sound (a breath or click before it left out), ends 80 ms after its last, and is brought to the loudness of
  `chair_found` and `chair_notfound` (voiced part -16.7 dB; peak at most -1.5 dB, as every chair line; one take
  needed the gentle compressor to get there, and one stays 0.3 dB under, held by its peak). 0.8 to 5 seconds each.
- **Kept:** 18 directions, two takes each, 36 recordings (`assets/voice/dir_*.wav`, 4.9 MB; the update now carries 87
  recordings, 88 assets). 1,909 characters sent, the trial and the third take included ("[calm]" and all); the
  account's count rose by 844 credits over the session.
- **How they play** (`src/core/directions.js`, `src/core/voice.js`, tested in `test/directions.test.mjs`): a
  direction is played by its words. The screens say them with `sayWords` exactly as they show them (Checks used to call
  the iPhone voice itself; it now goes through `src/voice.js` too, at once, as before), and the voice plays the next
  take of the recording that says exactly those words, from a shuffled round so the same take never comes twice
  running; any other words, a direction not loaded yet, a build without the player, or a take that doesn't start: the
  iPhone voice, as before. When each is said is unchanged, and a direction is timed by its recording's length: Aim
  drops what was waiting before a new direction, which then waits for the one playing, so the level said every few
  seconds never plays over itself, and the court found still cuts in at once.
- **A sentence changed on a screen** is said by the iPhone voice until it is recorded: the test fails for any words
  a screen says with `sayWords` that `DIRECTIONS` hasn't, and for any direction missing a take.
- **The court found with its far baseline not called** (2 December 2026, `dir_found_far`; README, "The far baseline
  and the net"): made the same way, "[calm]" and its words, Eleven v4. Two wordings were tried first and let go: "Court
  found, but the far baseline can't be called from here. Raise the phone, or tap Start Now." (one take heard as "file
  baseline") and "Court found. The far baseline won't be called from here: raise the phone, or tap Start Now." (a
  pause over half a second after "found"); the third, one sentence, kept two of its three takes: each heard saying
  exactly its words, longest pause 0.49 and 0.35 s, pitched 132 and 130 Hz, levelled as the others (voiced part
  -16.7 dB). 6.7 seconds each, the longest direction (the test allows up to 7). 807 characters sent in all, the
  takes let go included.

## For Francisco to decide

1. "Out" only, as an umpire calls, or "Long" and "Wide" as a choice in the app?
2. The chair's voice: The Tennis Broker's, or a new one? And a new line umpire's voice: a description to try in Voice
   Design.
3. The words in the two tables above.
4. If in doubt, it's in: keep it as built, or a switch to call every ball?
5. A soft sound for a close ball that was in (the umpire's "safe" signal, which nobody can see here)?
6. Yes to the credits, once the plan renews.

## The calm recordings (30 November 2026)

The first "Out" recordings were made with the direction "sharp, loud, urgent" and levelled so the close call was
the loudest: measured, they were pitched at about 330 Hz, where a man's speaking voice is 100 to 160 Hz, and
Francisco heard them as screaming. They were made again the same morning, with "Fault" for serves:

- **Directions** (Eleven v4, The Tennis Broker voice, male): clear "[matter-of-fact] Out.", firm "Out.", tight
  "[calm, firm] Out."; for "Fault" clear and firm "[calm] Fault.", tight "[calm, firm] Fault.". Six trial takes
  first; a plain "Fault." came out higher (170 to 250 Hz) and was heard unreliably once trimmed, so the firm Faults
  are "[calm] Fault." too.
- **Checked before keeping:** each take heard by a speech model (it says "Out" or "Fault" and nothing else), and
  measured: all 26 kept are pitched between about 105 and 160 Hz, the chair's own range (its lines 130 to 180).
- **Trimmed and levelled** (24 kHz mono WAV): each starts on its first sound (the soft F of "Fault" kept), ends
  just after its word, and is brought to the chair's loudness (voiced part about -14.5 dB, clear -15.5, tight -14,
  peak at most -0.5 dB, with a gentle compressor so one sharp peak doesn't hold a call below the chair). Calm is
  not quiet: across a court through a speaker, each call is as easy to hear as the score.
- **Kept:** "Out" clear 4, firm 5, tight 5; "Fault" clear 4, firm 3, tight 5. 487 characters of ElevenLabs credit
  in all, trials included.

## Serves (30 November 2026)

Francisco: "You need to add the serve check into the app." Built in `src/core/umpire.js` (the umpire's `serve`),
`src/core/geometry.js` (`serveRect`, the box), `src/core/match.js` (`serveOf`, `afterCall`: first and second serves,
double faults) and `src/screens/Calling.js`; tested in `test/serve.test.mjs` on the simulator, which now plays what
goes on around a serve (`src/demo/sim.js` Match: where the server stands, the ball bounced before serving, a toss
caught, a ball sent over to the server, a short pause after a fault).

**The box.** A serve's first bounce is judged against the service box diagonally opposite the server: the service
line, the centre service line (in both boxes, so a ball on it is good either side), the singles sideline, in doubles
too (called the "singles sideline" there), and the net. Out of it: "Fault", at the strength its margin gives
(`lineCall(ev, { serve: true })`, the calm "Fault" takes, `sayLine(level, { call: 'fault' })`). In: nothing. Measured
out by less than the camera can tell there: nothing, listed as too close to call, with the doubt a rally ball gets
(`doubtFor`: the spot's, grown by the serve's speed across the line), and the serve is good: play is on.

**Which box.**

- *In a match*, from the score: who serves, from the deuce or the ad court, and which end each side is at (Calling
  tells the umpire before every point, `serveFrom`). Exact, as long as the match's setup is: the Match page now always
  asks who starts at the phone's end, not only for points from calls.
- *Without a match*, from the ball's way in (`path.js` `flightInto`, fitted over the last 0.4 seconds of the serve's
  flight), followed back to the server's baseline: a serve from right of the centre mark, as the server sees it, came
  from the deuce court. On the simulator that point was never more than 0.15 m to the wrong side of the centre mark,
  over about 2,000 serves from servers 0.2 to 1.5 m off it. A real
  serve curves sideways in flight, which the simulator's doesn't (its spin only dips the ball), so the box is told only
  where the way in passes more than 1 m from the centre mark (`sure`). Otherwise, or where no way in could be fitted,
  **the two boxes are judged as one**: the service line, the sideline on the side it landed, and the net, never the
  centre line. A ball out of both is out of either, and a ball in the wrong box is never called: a serve over the
  centre line goes uncalled rather than a good one being called. On the simulator the box was told for about 45% of
  serves in singles (servers near the centre mark) and about 90% in doubles (servers out wide), and never wrongly.

**Which end serves, and what is not the serve.** The point starts when the ball has been away for 1.5 seconds (as
before). The server's end is the match's; else the end the server was seen bouncing the ball at (a bounce near a
baseline, or behind it, that came straight down, `byHand`), or served from before a fault; else the end across the
net from the bounce. Then, before the serve:

- a ball landing on the server's own half is not the serve, and is never called: a ball sent back to the server
  between points, or a toss caught and bounced again (a near server's toss rises past the net's top in the picture,
  so the old crossing count alone took the next bounce for a serve);
- with no server known, a ball landing more than 2.5 m past a service line was sent to the server (no serve misses its
  box by that much): the server is at that end, and the serve is still to come;
- a ball landing more than 1.2 m from the service boxes, or with nothing to show it was the serve (no way in at 12 m/s
  or more from across the net; since 2 December 2026 in a match too, below), is taken as the serve and not judged, as
  every serve was before: the rally after it is called as ever.

In a match a point given on the scoreboard also starts the next point, whether or not the ball was away (**A serve
with no pause before it**, below).

**The second serve, and a double fault.** After a fault the next bounce across the net is a serve again, from the same
end, even if the ball never left the picture between them, or did for up to 25 seconds. In a match, Calling counts the
faults said on the point (`match.js` `afterCall`): the first gives nothing; the second is a double fault, its point to
the receiver, kept as `by: 'fault'` among the match's points, and the chair announces the score. A point given or taken
back in between starts the count afresh; a muted "Fault", or a serve too close to call, counts for nothing; with Points
from Calls off, a double fault gives no point either. A call of the match points to the side it belongs to: an "Out"
to the side at that end, a double fault to the receiver. A let (the Let button: `docs/scoring.md`, "Lets") leaves the
count as it was before the serve it is about, takes back a fault called on that very serve (a double fault's point
too), and has the umpire look for that serve again: the second serve's let, played again, is still the second.

**Kept and shown.** A serve's call is kept with `serve` (the box: `deuce`, `ad`, or `either` where it couldn't be
told), `from` (`match` or `way in`), `second` in a match, and `called: 'fault'` or `'fault, muted'` (Calling.js sets
the format out). Calling shows "FAULT" (sized to stay inside the safe area, as everything over the picture does) and
counts faults apart ("12 calls · 2 out · 1 fault"); Sessions lists "Fault"; a call from above says "FAULT", which serve
and which box ("Serve · deuce court"), measures the gap to the box's own line, draws the singles lines, and lights the
box on the court. The Apple Watch is sent `verdict: 'out'` with the box's `line` ("service line", "centre line"), so
the 0.3.0 Watch app shows "OUT" with "4.2 cm · service line" and draws the mark among the court's painted lines; the
call also carries `serve` and `box` (`src/core/watch.js`), from which **the next Watch build** shows "FAULT" and draws
the call against its box's line (`targets/watch`: `CallInfo.name`, `ReplayView` `boxEdge`). A tap on the wrist for a
fault, as for an "Out", on both.

**On the simulator** (400 points a run, front camera at 120 frames a second, 2.6 m up, 5 m back), as built that
morning, with the spot's doubt alone:

| | Serves judged | Box wrong | Faults out by 10 cm or more missed | Good serves called Fault |
| --- | --- | --- | --- | --- |
| In a match | all seen | 0 | 0 of 92 faults | 2 of 386 |
| No match, singles | 98% (45% with the box told) | 0 | 4 of 92 (3 over the centre line, box not told) | 2 of 386 |
| No match, doubles | 99% (88% with the box told) | 0 | 1 of 101 | 2 of 390 |
| No match, balls sent to the server | 95% | 0 | 5 of 69 (all over the centre line, box not told) | 3 of 398 |

Rally calls are as they were (within 0.6%). A good serve called "Fault" is one placed beyond the service line by a few
centimetres more than the doubt: a serve comes in at 25 to 45 m/s, and the bounce is placed least well along the
ball's way (near the phone, half the serves within 2 cm, nine in ten within 6; at the far service line, 3 and 9 cm),
as a rally ball's is at the far baseline. A doubt that grows with the ball's speed along its way would take most of
these out, for rally balls too, at the cost of some close calls. Francisco said yes, and it is built: **The doubt
grows with the ball's speed**, below.

**What it can't do.**

- A serve into the net that doesn't cross it isn't seen as a serve at all, so the next is taken as a first serve: a
  double fault that started in the net isn't one (a tap gives the point).
- Lets (the net cord, then in) can't be seen: the serve is good, as far as the phone knows, until the Let button
  says otherwise (30 November 2026: `docs/scoring.md`, "Lets").
- Foot faults: not looked for.
- The server bouncing the ball is told by its coming straight down, which the phone measures well only by its own
  baseline. At the far baseline it looks along the court, and most bounces by hand there aren't told: without a match,
  a far server's serve after a ball sent to them may then be judged as a rally ball, as before; and if the ball never
  leaves the picture after a serve the umpire took for good, a far bounce by hand can still be called as a rally
  ball, as before.
- Should the serve's bounce be missed (the ball lost against the background), the return may be taken for it: in a
  match it lands on the server's half and is passed over, and the server's next shot is judged as a serve. Landing
  within 1.2 m past the box, that is a "Fault" that wasn't one. On the simulator 2 serves' bounces in 478 were missed.
- Without a match and the box not told, a serve over the centre line is not called.


## The doubt grows with the ball's speed (30 November 2026)

**Serves**, above, found good serves called "Fault" now and then, and proposed a doubt that grows with the ball's speed
along its way, for rally balls too, at the cost of some close calls. Asked "yes or no", Francisco said "yes" (30
November 2026). Built in `src/core/calls.js` (`doubtFor`) and `src/core/umpire.js` (`doubtOf`), for rally balls and
serves alike.

**How a bounce is placed.** Measured on the simulator, front camera at 120 frames a second, 2.6 m up and 5 m back (a
thousand points in singles and doubles), how far each bounce was placed from where the ball really landed. Half were
within the first figure, nine in ten within the second:

| Where | The ball's speed (median) | Across its way | Along its way | Across the line it was judged against (nine in ten, 99 in 100) |
| --- | --- | --- | --- | --- |
| Near baseline | 23 m/s | 0.3, 0.6 cm | 0.7, 1.8 cm | 1.8, 7.7 cm |
| Far baseline | 23 m/s | 0.8, 2.2 cm | 5.4, 14 cm | 14, 23 cm |
| Near sideline | 21 m/s | 0.5, 1.5 cm | 1.0, 2.9 cm | 1.0, 2.1 cm |
| Far sideline | 21 m/s | 0.7, 1.7 cm | 4.3, 11 cm | 2.5, 5.4 cm |
| Near service line (serves) | 39 m/s | 0.4, 1.4 cm | 1.5, 5.6 cm | 5.7, 8.8 cm |
| Far service line (serves) | 38 m/s | 0.3, 0.9 cm | 3.9, 16 cm | 16, 20 cm |

Across the ball's way a bounce is placed within a centimetre or two anywhere on the court; along it, up to ten times
worse. So what matters for a line is how much of the ball's way crosses it: a ball coming straight at a baseline or a
service line is placed least well across that line, one running along a sideline hardly worse than across its way.
How far along its way: near the phone it goes with how far the ball travels in a frame (the error follows the error
in when the bounce happened, times the ball's speed); further away it grows with how much court a pixel covers there
(about 1 cm by the phone's baseline and 23 cm by the far one), which is what the spot's doubt was made from.

**The rule** (`doubtFor`, beside `doubtAt`):

    doubt = the spot's doubt + SPEED_DOUBT × (v·n ÷ frames a second) × (pixel ÷ 10 cm), at most 30 cm

- the spot's doubt is the one used until now (`doubtAt`: about 1.5 cm near the phone, 5 cm at the far baseline);
- v·n is the ball's speed across the line: its velocity coming into the bounce (`path.js` `flightInto`, the way in
  over the last quarter second, as Calling keeps it) onto the way out across the line it was judged against (the line,
  or the corner, nearest the ball: `closeup.js` `edgeNearest`). Divided by the frames a second, it is how far the ball
  goes across the line in one frame;
- pixel is how much court a pixel covers there, along the court (`guide.js` `pixelAt`);
- SPEED_DOUBT is the share of that frame's travel allowed where a pixel covers 10 cm: **0.25**, chosen below;
- at most 30 cm (`MOST_DOUBT`), so a way in fitted badly can't grow it without end.

Where the speed isn't known (no way in could be fitted, or a file from before), the doubt is the spot's alone, as it
was. A serve's speed is taken from the same quarter second as a rally ball's: the longer stretch fitted to tell its
box (0.4 seconds) takes in the hit for about one serve in twelve landing near the service line, and then can't be
fitted.

What it comes to on the simulator's court, front camera at 120 frames a second (half the balls had a doubt up to the
first figure, nine in ten up to the second):

| Where | Before: the spot's doubt | Now |
| --- | --- | --- |
| Near baseline | 1.5 cm | 1.8, 1.9 cm |
| Far baseline | 4.1 cm | 14, 20 cm |
| Near sideline | 1.5 cm | 1.6, 1.8 cm |
| Far sideline | 2.4 cm | 3.3, 4.4 cm |
| Near service line (serves) | 1.6 cm | 3.6, 4.3 cm |
| Far service line (serves) | 2.8 cm | 13, 19 cm |
| The boxes' sidelines and centre line (serves) | 1.7 to 2.9 cm | 1.9 to 3.4 cm |

At 240 frames a second (the back camera) the speed's part is half as much; the placing there is better too, though by
less than half.

**Choosing the strength** (`node tools/doubt-sim.mjs`: 1,200 points a run, all through the real umpire. Serves in a
match, without one in singles and doubles, and with balls sent to the server, front camera at 120 frames a second;
rallies in singles and doubles, front camera at 120 and back camera at 240 frames a second, 2 m up and 6 m back. The
same points at every strength.) Every judged bounce, serves and rallies together:

| Strength | Good balls called out (serves: "Fault") | Outs by 10 cm or more missed | Outs by 3 to 10 cm missed | Too close to call |
| --- | --- | --- | --- | --- |
| 0 (the spot's doubt alone, as before) | 146 of 16,314 | 51 of 1,677 | 127 of 1,326 | 554 |
| 0.2 | 45 of 16,333 | 78 of 1,680 | 228 of 1,329 | 888 |
| **0.25** | **35 of 16,340** | **88 of 1,680** | **255 of 1,329** | **947** |
| 0.3 | 30 of 16,337 | 102 of 1,679 | 276 of 1,329 | 999 |
| 0.35 | 26 of 16,339 | 114 of 1,680 | 305 of 1,329 | 1,052 |
| 0.4 | 25 of 16,340 | 125 of 1,679 | 326 of 1,329 | 1,097 |
| 0.5 | 16 of 16,341 | 146 of 1,679 | 354 of 1,329 | 1,166 |

Good serves called "Fault" are 29 at 0 and 4 at every strength from 0.2 (3 at 0.5); good balls called "Out" on the
phone's half 3 at 0, 2 at 0.25 and none from 0.35. What keeps falling is the far half.

Francisco's priority is that a wrong call is worse than a missed one, and none of these strengths reaches no wrong
call at all without also missing outs of 10 cm or more. Up to 0.2 each good ball saved costs a quarter of an out of 10
cm or more; from 0.2 to 0.25, one; from 0.25 on, between two and eleven (0.25 to 0.3: 5 saved, 14 let go, and 21 more
of 3 to 10 cm; 0.3 to 0.35: 4 and 12; 0.35 to 0.4: 1 and 11), the good balls still called out being those placed
furthest wrong, out in the tail where neither the spot nor the speed says how far. So **0.25**: the strongest at which
every step still saves at least as many good balls as it lets go outs of 10 cm or more. It takes three quarters of the
good balls called out away, and nearly every good serve called "Fault".

**Before and after** (strength 0 and 0.25; 1,200 points a run). Serves, front camera at 120 frames a second:

| | Good serves called "Fault" | Faults by 10 cm or more missed | Faults by 3 to 10 cm missed | Too close to call |
| --- | --- | --- | --- | --- |
| In a match | 9 of 1,176 → 2 | 0 of 133 → 2 | 1 of 86 → 11 | 36 → 69 |
| No match, singles | 7 of 1,135 → 1 | 18 of 127 → 20 | 18 of 76 → 26 | 23 → 51 |
| No match, doubles | 10 of 1,091 → 1 | 1 of 103 → 2 | 2 of 91 → 18 | 45 → 84 |
| No match, balls sent to the server | 3 of 1,125 → 0 | 19 of 125 → 20 | 29 of 96 → 46 | 27 → 51 |

(Without a match most faults of 10 cm or more missed are over the centre line with the box not told, as before.)

Rallies:

| | Good balls called "Out" | Outs by 10 cm or more missed | Outs by 3 to 10 cm missed | Too close to call |
| --- | --- | --- | --- | --- |
| Front camera, singles, near half | 1 of 1,474 → 1 | 0 of 151 → 0 | 0 of 134 → 1 | 31 → 35 |
| Front camera, singles, far half | 31 of 1,483 → 7 | 2 of 152 → 10 | 12 of 123 → 32 | 73 → 146 |
| Front camera, doubles, near half | 0 of 1,408 → 0 | 0 of 94 → 0 | 0 of 79 → 0 | 26 → 27 |
| Front camera, doubles, far half | 30 of 1,470 → 5 | 3 of 173 → 17 | 25 of 137 → 48 | 68 → 152 |
| Back camera, singles, near half | 0 of 1,463 → 0 | 0 of 163 → 0 | 0 of 138 → 0 | 41 → 43 |
| Back camera, singles, far half | 26 of 1,478 → 6 | 5 of 171 → 9 | 22 of 139 → 46 | 75 → 136 |
| Back camera, doubles, near half | 2 of 1,482 → 1 | 0 of 129 → 0 | 2 of 107 → 3 | 28 → 33 |
| Back camera, doubles, far half | 27 of 1,529 → 11 | 3 of 156 → 8 | 16 of 120 → 24 | 81 → 120 |

**What it costs, plainly.** On the phone's half, almost nothing: a couple more balls out by under 10 cm go uncalled.
Good serves called "Fault" fall from one in 156 to one in 1,100 (29 to 4 in 4,527), and good balls called "Out" on
the far half from one in 52 to one in 206 (114 to 29 in 5,971). In exchange, on the far half outs of 10 cm or more
missed go from one in 50 to one in 15 (13 to 44 in 654), and outs of 3 to 10 cm missed from one in seven to two in
seven (75 to 150 in 522); in a match, two faults in 133 of 10 cm or more long of the far service line go uncalled,
where none did, and ten more of 3 to 10 cm. Balls listed as too close to call go from 554 to 947. Every one is
listed with what was measured, and a tap gives the point. The far end is where one camera on the back fence sees
least: it can't tell a fast ball at the far baseline closer than about 10 to 15 cm without calling good balls out.

**Kept and shown.** Each judged call keeps the doubt it was judged with (`doubt`), and now its part from the ball's
speed (`doubtSpeed`, metres; absent where the speed wasn't known), in the session's file, the live link and Sessions.
The close-up's ring is the doubt kept, so it still reaches the line exactly when the ball was too close to call; its
words say so where the speed counted: "Out by less than this camera can tell here at that speed (15 cm), so it was
played as in." and "At that speed, this camera can be off by 1.9 cm here: the faint ring." Older files read as
before, with the spot's doubt and the words they had ("This camera is typically within 3.8 cm here: the faint
ring."). The levels of "Out" (clear, firm, tight) are by how far out the ball was, as before: only a ball the doubt
lets through is called, so a "tight" call is rarer at the far end. The Apple Watch is sent the doubt as before.

**What it doesn't do.** The few good balls still called out were placed 4 to 32 cm wrong, further than this camera
usually is there (and one or two by metres, where the track took something else for the ball): a doubt for how well a
bounce is usually placed doesn't cover them. A ball whose way in can't be fitted gets the spot's doubt alone. The
speed's part was measured at 120 and 240 frames a second; at 60 it would be twice 120's, about 25 cm at the far
baseline.

## The let lines (30 November 2026)

Francisco asked for a Let button (`docs/scoring.md`, "Lets"), and with it the chair's two let lines, in the same voice
as its others: "Let. First service." and "Let. Second service." (`CHAIR_LINES` `letFirst` and `letSecond`,
`assets/voice/chair_letfirst.wav` and `chair_letsecond.wav`).

- **Made** in The Tennis Broker voice (male), Eleven v4, three takes of each, with the direction "[calm]" before the
  words (the other chair lines were made with no direction and came out calm; a short "Let." on its own was the risk).
  159 characters were sent, so at most 159 credits (the account's count is shared with other recordings made the
  same evening, so it can't be read off it alone).
- **Checked:** each take heard by the speech model (faster-whisper, small.en), and measured. Five of the six said
  exactly their words; one "Let. Second service." was heard as "L. E. T. Second service." and dropped. Of the five, the
  one kept of each line is the one heard as exactly its words once trimmed (with a moment's silence before it, as the
  speaker plays it: the model hears a word that starts at once less well), with the steadier pitch and the cleaner
  pause after "Let.": take 1 of "First" (pitched about 130 Hz) and take 2 of "Second" (about 120 Hz), the chair's own
  range (its lines 128 to 156).
- **Trimmed and levelled** as the chair's others are: from just before the first sound to 80 ms after the last, a
  2 ms fade in and 30 ms out, peak at -1.5 dB, 24 kHz mono WAV. Their voiced part then measures -15.5 and -16.5 dB,
  inside the chair's -14.2 to -16.9. 2.19 and 2.25 seconds, about 0.85 s of pause after "Let.", as "Let. The phone has
  moved." has.
- The iPhone voice says the same words wherever a recording can't play, as for every line.

## A racket hit is never a bounce (1 December 2026)

(Since 2 December 2026 the size check allows for a spot smeared by the ball's speed or softened by a video, and a racket
hit is told by the turn itself: **A racket hit is told by the turn**, below.)

Francisco's first clip from behind the baseline, run through the app's own code (16.5 s of a rally, filmed by another
app at 60 frames a second, 0.5× lens, 1.8 m up and 6.2 m behind the baseline; 8 bounces, all in, checked by hand),
showed the umpire taking a racket hit for a bounce. With the ball network as the finder (`docs/ball-net.md`), the
player at the phone's end hit a forehand from behind his baseline and the umpire called it "Out" by 89 cm; a
perfect, hand-checked track did the same. Near the phone a hit looks like a bounce: the ball comes towards the phone,
turns, and goes up and away. Two things should have stopped it, and neither did:

- **Its size.** The ball at the racket, a metre up, is much nearer the phone than the ground its picture lands on, so
  it looks bigger than a ball on the ground there would. The check ran only where a ground ball would be 5 pixels or
  more; with a wide lens set far back a ground ball there is 3.5 pixels, and the ball at the hit measured 8.
- **The net crossing.** A bounce is called only if the ball crossed the net since the last one. The umpire decides a
  bounce a few frames after it (here 11), and by then the ball, hit up and away, had risen past the net's top in the
  picture: that crossing, after the hit, was counted for it.

Now (`src/core/umpire.js`, with the switch on or off):

- **Too big, wherever the ball is**: bigger than a ball on the ground there by more than the tolerance (35%), by
  more than the finder's own step and more than two steps across (it measures on a picture half the camera's size,
  so a ball measures 2, 4, 6 pixels...: `sizeStep`, 2). Where a ground ball would be 5.7 pixels or more this is the
  check as it was. Too small is checked only where it was (5 pixels or more): a small ball can measure a step small.
- **Only a crossing before the bounce counts for it.** One after it, seen before the bounce was decided, doesn't. A
  hit not called leaves the crossings as they were, so the ball it sent over is judged where it lands; a bounce taken
  as one (called, a serve, or bounced by hand) uses them all up, as before (just after a far bounce the ball rises
  back past the net's top in the picture: the far court is seen through the net).

On the clip the forehand is let go ("the ball looked too big to be on the ground there"), and a second hit that had
been taken for a bounce (called in) isn't either; the 8 bounces are still called in. On the simulator, 600 points a
setup, calls at racket hits (all at the phone's end) and calls on real bounces:

| Setup | Hits taken for bounces, before → now | Of them "Out" | Calls on real bounces, before → now |
| --- | --- | --- | --- |
| Front camera, 2.6 m up, 5 m back, 120 frames a second | 5 → 0 | 3 → 0 | 2,613 → 2,617 |
| Back camera, 2 m up, 6 m back, 240 | 18 → 0 | 9 → 0 | 2,516 → 2,516 |
| 0.5× lens, 1.8 m up, 6.2 m back, 120 (the clip's setup at the phone's rate) | 75 → 3 | 36 → 1 | 2,338 → 2,335 |
| The same at 60 (the clip's) | 185 → 1 | 87 → 0 | 2,635 → 2,635 |

The few left are low hits (half a metre up, about 1.5 times a ground ball's size, within the finder's step) after a
bounce that wasn't called, whose crossing was still there. The tables above (serves and rallies, 1,200 points a run,
`tools/doubt-sim.mjs` at the doubt's strength now) were made again with it. Serves: as they were, but one more good
serve judged (balls sent to the server), not called. Rallies: as they were on the near half and with the back camera;
on the front camera's far half a few more bounces were judged (a hit no longer used up their crossing): in singles
1,493 good balls where there were 1,488 (none more called "Out"), one more out by 3 to 10 cm (called) and two more too
close to call; in doubles one more out by 10 cm or more (called), one more by 3 to 10 cm (missed) and one more too
close. `test/ball-net.test.mjs` plays the clip's setup on the simulator at 120 and 60 frames a second, with the network
and without.

## A racket hit is told by the turn (2 December 2026)

Francisco's three SwingVision clips (about 6 minutes, 112 real bounces checked by eye where it mattered, 60 frames a
second, the phone 2.2 to 2.4 m up and 6.3 m behind the baseline) showed the size check above letting real bounces go:
with the network finding the ball, 31 were "too big to be on the ground there", the ball's spot measuring 1.36 to 3.68
times a ground ball's size (half of them 1.68 or more). Looked at frame by frame, the spots were that big when the ball
was slow too: the video's yellow bleeds a few pixels past the ball (it is squeezed, as videos are), and a fast ball
smears along its way while the shutter is open. Allowing for that alone would have let the racket hits back in (the
first clip's forehand measured 2.3 times a ground ball). So the size check now allows for both, and a racket hit is told
by the turn itself (Francisco: "Publish and follow up").

**What a bounce can do to the ball** (`src/core/umpire.js` `decide`, in the picture, the speeds measured as a ball on the
ground there would move: `rise`, how far up the picture it moves for each metre a second it rises). A bounce turns a ball
coming down into one going up at most about three quarters as fast, and keeps it going the way it was going across the
court, slower. A racket sends it back up and away, faster. Not a bounce, so never called:

- **up faster than a bounce sends a ball** (`turn.rise`, 16 m/s; on the far half also `turn.away`, 30 m/s along the court,
  as going away from the phone also takes the ball up the picture there; more where the network alone carries the
  track, its spots further apart): a hit a metre up near the phone is placed on the ground far beyond it, where the
  picture's metre is smaller, and looks like a ball shot up at 20 to 50 m/s;
- **on the phone's half, back up the picture faster than it came down** (`turn.back`): a bounce there keeps the ball
  coming towards the phone, down the picture, while it rises; a hit sends it away and up;
- **faster across the picture after the turn than before, or turned back across it faster than it came** (by more than
  `turn.across`, 6 m/s, and 3 pixels a frame);
- **on the phone's half, not coming down the picture into the turn** (at least as fast as a ball falling at
  `turn.fall`, 1 m/s), or, where its way in is known, **a fall that only slowed** (a turn of less than `turn.turned`,
  0.6, of the fall it came in with: a bounce turns it by one and three quarters);
- **on the far half, still coming down the picture after the turn** (`turn.fall`), or **hardly moving after it**
  (`turn.still`, 1.2 m/s: a ball come to rest by the net, the track jumping onto it).

**The size** (with the smear and the soft edge): too big when bigger than twice (`sizeTolerance`, 1.0) a ground ball's
size with the ball's smear added (`blur`: up to a frame's travel the shorter way across the picture, as the finder
measures the smaller side of what it draws round a spot) and 4 pixels more (`soft`: two of the finder's steps). Too small
as before.

**Also never called:**

- **A second bounce** (`second`): on the same half as the last bounce taken, within 1.5 s of it, where the ball's flight
  into it, fitted as one throw under gravity over all the time since (`path.js` `flightInto`), followed back to that
  moment, comes down where that bounce was (within 0.5 m of the ground, and 10 pixels or four of the ball's sizes of it
  in the picture). A far ball rising from its bounce goes up past the net's top in the picture and comes back down past
  it, which counted as crossings, so the umpire took the second bounce of a ball the far player missed for one hit over
  the net (clip 3: "Out" by 24 cm). Between a bounce and the next shot's there is a racket hit, and the frames don't fit
  one throw.
- **A ball at the net's foot** (`netFoot`, within 0.4 m of the net): no shot over the net comes down so close to it; a
  ball that hit the net and dropped (clip 1: "Out" by 69 cm).

**On the clips** (the umpire as the app runs it, on the standard finder's spots and the network's answers as the
camera sends them, the network answering the umpire's own asks until they settled; a bounce found when the umpire had
one within 0.13 s and 1.5 m of it near the phone, 3 m far; release `ed27a83` → now):

| Clip | Mode | Found | Wrong "Out"/"Fault" | Outs missed | Serves judged |
| --- | --- | --- | --- | --- | --- |
| Clip 1 (48 bounces) | Switch off | 0 → 14 | 1 → 0 | 1 → 1 | 0 → 2 |
| | Switch on (the network finds the ball too) | 16 → 33 | 0 → 0 | 1 → 1 | 2 → 4 |
| Clip 2 (33 bounces, doubles) | Switch off | 17 → 18 | 0 → 0 | 0 → 0 | 2 → 2 |
| | Switch on | 19 → 20 | 0 → 0 | 0 → 0 | 4 → 4 |
| Clip 3 (31 bounces) | Switch off | 1 → 7 | 1 → 0 | 0 → 0 | 0 → 0 |
| | Switch on | 6 → 18 | 0 → 0 | 0 → 0 | 0 → 1 |
| **All three (112)** | **Switch off** | **18 → 39** | **2 → 0** | 1 → 1 | 2 → 4 |
| | **Switch on** | **41 → 71** | **0 → 0** | 1 → 1 | 6 → 9 |

Switched on but only confirming (`finds: false`) it is as switched off, without the wrong "Out"s (18 → 39 found, none
wrong). Of the 31 real bounces let go as too big, 30 are found now; the one still let go is a ball half-volleyed just
after its bounce (its turn is the racket's). Every judged ball is called right but one, the serve below. With the size
check off altogether (the try before this), 73 were found with 4 wrong "Out"s (a racket hit in front of the phone, a far
ball still in the air, the ball off the net, the second bounce): all four are let go now, for those reasons. The outs
missed is the serve a metre long (below). Francisco's first clip (8 bounces): as before, 7 of 8 with the network as the
app runs it, 8 of 8 on the network's spots alone and on the hand-checked track; with the standard finder alone, its
wrong "Out" on the yellow top is gone.

**On the simulator** (`test/helpers/net-play.mjs`, 300 points a run; rally bounces in the picture; spots "as simulated"
are the ball's true size with noise, "smeared" as the app's camera would measure them, the shutter at most 1/500 s,
"a 60 fps video" open all frame with a soft edge of 3 pixels, as on the clips; before → now):

| Setup | Spots | Network | Found, near half | Far half | Good balls called "Out" | Outs by 10 cm+ missed | Calls at racket hits ("Out") |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Front camera, 2.5 m up, 5.5 m back, 120 a second | as simulated | off | 524 → 525 of 528 | 514 → 515 of 516 | 0 → 0 | 0 → 0 of 80 | 2 (1) → 0 |
| | | on | 516 → 514 | 512 → 512 | 4 → 3 | 3 → 3 | 1 (0) → 0 |
| | smeared | off | 502 → 525 | 499 → 515 | 0 → 0 | 5 → 0 | 2 (0) → 0 |
| | | on | 503 → 522 | 495 → 511 | 2 → 3 | 7 → 2 | 1 (0) → 0 |
| Back camera, 2 m up, 6 m back, 240 | as simulated | off | 543 → 543 of 548 | 546 → 545 of 548 | 1 → 1 | 2 → 2 of 80 | 0 → 0 |
| | | on | 538 → 538 | 548 → 548 | 2 → 2 | 3 → 3 | 0 → 0 |
| | smeared | off | 517 → 543 | 529 → 545 | 1 → 1 | 7 → 2 | 1 (1) → 0 |
| | | on | 507 → 534 | 525 → 545 | 0 → 1 | 8 → 3 | 1 (1) → 0 |
| 0.5× lens, 1.8 m up, 6.2 m back, 120 | as simulated | off | 453 → 451 of 467 | 349 → 348 of 485 | 9 → 9 | 27 → 27 of 89 | 1 (1) → 0 |
| | | on | 448 → 448 | 329 → 329 | 4 → 4 | 26 → 26 | 1 (1) → 0 |
| | smeared | off | 436 → 451 | 341 → 348 | 9 → 9 | 27 → 27 | 2 (2) → 0 |
| | | on | 441 → 446 | 339 → 355 | 2 → 5 | 27 → 25 | 0 → 0 |
| The same at 60 | as simulated | off | 458 → 458 | 449 → 449 | 14 → 14 | 18 → 18 | 0 → 0 |
| | | on | 462 → 462 | 473 → 472 | 12 → 12 | 12 → 13 | 0 → 0 |
| | a 60 fps video | off | 0 → 458 | 2 → 449 | 0 → 14 | 88 → 18 | 1 (1) → 0 |
| | | on | 0 → 461 | 1 → 470 | 0 → 7 | 89 → 20 | 0 → 0 |
| As the clips: 2.3 m up, 6.3 m back, 60 | as simulated | off | 551 → 551 of 555 | 548 → 548 of 548 | 4 → 4 | 12 → 12 of 85 | 2 (0) → 0 |
| | | on | 552 → 551 | 546 → 546 | 7 → 7 | 10 → 10 | 0 → 0 |
| | a 60 fps video | off | 0 → 551 | 0 → 548 | 0 → 4 | 85 → 12 | 1 (0) → 0 |
| | | on | 0 → 550 | 0 → 546 | 0 → 4 | 85 → 13 | 0 → 0 |

With spots as a 60 fps video measures them the size check as it was let every bounce go; now as many are found as with
true sizes. Smeared as the app's own camera measures a fast ball (front camera: 26 to 30 bounces of a thousand let go
before), the same. No racket hit is called anywhere now (before: up to 2 a run, some "Out"). Second bounces, the ball
left to bounce on after each point's last bounce (`sim.js` Match `after`, 300 points a run):

| Setup | Network | Second bounces in the picture | Called, before → now ("Out") | Told as second bounces now | Rally bounces called, before → now |
| --- | --- | --- | --- | --- | --- |
| Front camera, 120 | off | 249 | 10 (10) → 1 (1) | 11 | 1,086 → 1,084 of 1,087 |
| | on | 249 | 9 (9) → 1 (1) | 10 | 1,071 → 1,067 |
| Back camera, 240 | off | 288 | 6 (6) → 0 | 7 | 1,014 → 1,014 of 1,015 |
| | on | 288 | 6 (6) → 0 | 7 | 1,004 → 1,004 |
| 0.5× lens, 120 | off | 320 | 2 (2) → 0 | 9 | 908 → 908 of 1,070 |
| | on | 320 | 6 (6) → 1 (1) | 10 | 903 → 894 |
| As the clips, 60 (video spots) | off | 302 | 0 → 0 | 17 | 0 → 1,091 of 1,095 |
| | on | 302 | 0 → 0 | 18 | 0 → 1,090 |

(Most second bounces have no net crossing since the first, and were never called; those called were far balls rising
past the net's top in the picture.)

**What is worse, plainly.** A few more good balls called "Out" where more far bounces are found: with the 0.5× lens and
the network, smeared, 2 → 5 (16 more far bounces found, where the far ball is two or three pixels across); with spots as
a 60 fps video, 4 to 14 a run where before nothing at all was found. With the network on, the front camera's rally
bounces called with second bounces in play 1,071 → 1,067. With the network, the 0.5× lens's rally bounces
called with second bounces in play 903 → 894 (the network's made-up answers follow the umpire's asks, so runs with it
on differ a little each way; 42 bounces gained and 56 lost there, most "not seen"). On the clips, one real bounce (a
half-volley) is let go as a racket hit.

**Only a court can say:** how big the phone's own spots are (the app's frames aren't squeezed as a video's are, and its
shutter is at most 1/500 s, so its spots should be smaller than the clips'), and how many racket hits near the phone
the turn misses there. `test/turn.test.mjs` plays these on the simulator: blurred bounces kept at 60, 120 and 240
frames a second, racket hits told by the turn, real bounces passing every check, second bounces and a ball off the net.

## A serve with no pause before it (2 December 2026)

On clip 1 the one fault checked (a serve about a metre long, frame 5085) was judged as a rally ball, in, in every
mode that found it. The umpire knew a serve was next only after the ball had been out of sight for 1.5 s (`gap`), the
server was seen bouncing it, or a fault. Between that point and the last, the ball was in sight all the time (sent high
from the far end to the server, caught, tossed): no pause, so the umpire took the serve for the next ball of the rally.
On a court the pause may be short too.

**Now** (`src/core/umpire.js`):

- **In a match, the scoreboard says when a point is over.** Calling tells the umpire how many points the scoreboard has
  with each serve (`serveFrom`'s `point`; `src/screens/Calling.js` `tellServe`): a point given (by a call, a tap or the
  Watch) or taken back starts the next point, from the next frame on (the frames already seen, some still to be
  followed a little behind the camera, are the point that was played): the next bounce across the net is the serve,
  from the server's end, into the box the score says, as after a let.
- **A serve is judged only where its way in shows it** (from across the net at 12 m/s or more), in a match too, where
  before the server's end being known was enough. What the camera took for the serve's bounce may be something else,
  and judged against a box, smaller than the court, it would more often be a "Fault". The way in is fitted over 0.4 s,
  else 0.32 s (where the longer takes in the hit), else, on the phone's half, over the last quarter second (on the far
  half that can't tell the ball's speed along the court). A serve taken as good without being judged now carries no
  fault on to the next point.
- **The box from where the server stood**: without a match, where the way in passes too near the centre mark to tell
  the box (`sure`, 1 m: most singles serves), and the server was seen bouncing the ball more than 0.15 m (`serve.side`)
  to one side of the centre mark, that is the court served from (`from: 'server'`).
- **Without a match, nothing else says a point is over.** A serve with no pause and no bounce by hand before it is
  still judged as a rally ball. Telling a serve by its flight alone was looked at: followed back to the server's
  baseline, a serve was 2.0 to 3.4 m up there and coming down on the simulator, but on the clips the far half's way in
  can't be followed back that far well enough (rally balls came out 2.2 to 2.5 m up and coming down too), and a rally
  ball judged against a service box would be a "Fault" when good. So it isn't done.

**On the simulator** (`test/helpers/live.mjs` runLive, front camera at 120 frames a second, 400 points a run; "no pause":
the next point's ball in sight 0.6 s after the last one went, `rest`; before → now):

| Run | Serves | Judged | Box told | Box wrong | Faults by 10 cm+ not called | Good serves called "Fault" | Rally balls judged as serves ("Fault") | Serves judged as rally balls ("Out") |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| In a match | 471 | 471 → 467 | 471 → 467 | 0 | 0 → 0 of 39 | 0 | 0 | 0 |
| No match, singles | 471 | 450 → 467 | 200 → 212 | 0 | 5 → 5 of 39 | 0 | 0 | 0 |
| No match, doubles | 478 | 450 → 471 | 410 → 437 | 0 | 2 → 2 of 31 | 0 | 2 (1) → 1 (1) | 0 |
| No match, balls sent to the server | 490 | 475 → 474 | 192 → 443 | 0 | 6 → 1 of 41 | 0 | 0 | 15 (1) |
| No match, the server bouncing the ball | 482 | 479 → 482 | 210 → 440 | 0 | 3 → 1 of 43 | 0 | 0 | 0 |
| No pause, in a match, the ball bounced and sent | 481 | 390 → 477 | 390 → 477 | 0 | 10 → 4 of 49 | 0 | 0 | 91 (6) → 0 |
| No pause, in a match | 483 | 89 → 480 | 89 → 480 | 0 | 30 → 0 of 33 | 0 | 0 | 394 (37) → 0 |
| No pause, no match, the ball bounced and sent | 481 | 388 → 382 | 148 → 366 | 0 | 13 → 11 of 49 | 0 | 0 | 93 (7) → 95 (7) |
| No pause, no match | 483 | 76 → 83 | 50 → 52 | 0 | 30 → 30 of 32 | 0 | 2 (2) → 0 | 393 (37) → 395 (37) |

(With no pause and no match, a ball sent to the server is judged as a rally ball, as before: 392 → 393 times, in.)

**On the clips** there is no match. Played as if one were kept (the umpire told a new point 3 seconds before each
serve the truth marks, with its end and box), the serve at frame 5085 is now taken as the serve, but placed 1.55 m past
the service line where it really landed 1.12 m past it (a pixel there is 30 cm along the court), so more than 1.2 m from
the boxes (`far`), and not judged: still not called. That play also showed the far half's limits: before, two good rally
balls were called "Fault" (each the first ball after a highlight's cut, judged against the box of the serve before it);
now none with the switch on, and with the switch off one bounce of something that wasn't the ball (before: one other).
Without the way in asked of a serve in a match (the first try), that play called 4 good balls "Fault" with the switch on
and 3 with it off, among them a far serve placed 1.3 m long and spots on players taken for the serve.

**What is worse:** in a match, 4 of 471 serves on the simulator aren't judged where they were (their way in couldn't be
fitted), none of them a fault; without a match and no pause, 6 more serves taken as rally balls (388 → 382 judged).
`test/serve.test.mjs` plays a serve with no pause in a match, a point given taking effect from the next frame, and the box
from where the server bounced the ball.
