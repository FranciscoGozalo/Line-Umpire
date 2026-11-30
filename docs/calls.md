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

**If in doubt, it's in** (`doubtAt`): a ball measured out by less than the camera can tell at that spot isn't called.
That is about 1.5 cm near the phone and about 5 cm at the far baseline on a well-found court, and three times as much
when only your marks were used. In the simulator this halves the wrong "Out" calls (28 to 13 in 867 bounces) and lets
about two close outs go for each one it saves. The screen still lists every close ball with what was measured.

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

A fault is the line umpire's call alone. As the ITF's procedure for chair umpires has it, the chair says nothing after
a first fault ("Second service" is said only after a let on a second serve, which the phone can't see) and after a
double fault announces the score, as after any point; "Double fault" is not a chair umpire's phrase. So "Second
service." and "Double fault.", which this table had, are gone from `CHAIR_LINES`.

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
  `node tools/voice-files.mjs`): "Out" and a serve's "Fault" at three strengths (below); nine chair lines; the sixteen
  game scores that name nobody ("Fifteen–love." to "Deuce. Deciding point."). The update brings them to the phone;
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
out by less than the camera can tell there: nothing, listed as too close to call, with the same doubt as a rally ball
(`doubtAt`), and the serve is good: play is on.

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
- a ball landing more than 1.2 m from the service boxes, or with no server known and nothing to show it was the serve
  (no way in at 12 m/s or more from across the net), is taken as the serve and not judged, as every serve was before:
  the rally after it is called as ever.

**The second serve, and a double fault.** After a fault the next bounce across the net is a serve again, from the same
end, even if the ball never left the picture between them, or did for up to 25 seconds. In a match, Calling counts the
faults said on the point (`match.js` `afterCall`): the first gives nothing; the second is a double fault, its point to
the receiver, kept as `by: 'fault'` among the match's points, and the chair announces the score. A point given or taken
back in between starts the count afresh; a muted "Fault", or a serve too close to call, counts for nothing; with Points
from Calls off, a double fault gives no point either. A call of the match points to the side it belongs to: an "Out"
to the side at that end, a double fault to the receiver.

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

**On the simulator** (400 points a run, front camera at 120 frames a second, 2.6 m up, 5 m back):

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
these out, for rally balls too, at the cost of some close calls: for Francisco to decide.

**What it can't do.**

- A serve into the net that doesn't cross it isn't seen as a serve at all, so the next is taken as a first serve: a
  double fault that started in the net isn't one (a tap gives the point).
- Lets (the net cord, then in) can't be seen: the serve is good, as far as the phone knows.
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

