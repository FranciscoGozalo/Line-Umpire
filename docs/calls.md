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
| Fault | A serve misses its box (once serves are called) | Three levels |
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
| After a first fault | Second service. |
| After a second | Double fault. |
| Heat, battery | The phone is getting hot. Shade it if you can. · Battery low. |
| The Speaker step's test call | You will hear the calls from here. |
| The court found by itself, or not (Aim, with Spoken Directions on) | Court found. Calling starts in three seconds. · I can't find the court. Hold the phone still, or mark it yourself. |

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
