# Umpire

An app for Apple Watch that keeps the score of a tennis match and calls it out loud, in The Tennis Broker voice, with the
players' names. Tap the side that won the point: "Fifteen–love." "Advantage Ana." "Game, Ben. Ben leads three games to
two. Change ends." iPhone is its scoreboard, keeps the finished matches and makes a reel of each.

It was Line Umpire, which called the lines from a camera on the back fence. On 23 December 2026 Francisco asked for a
match score with an umpire that calls it, then for that to be an app of its own, for tennis alone, made from this one,
with its technology and its look reworked where needed, and in The Tennis Broker voice and no other. The camera, the
ball tracking, the live link and its site are gone from here and are in this repository's history (3d905f8); the scoring,
the look, the voice's recordings of the game scores and the Watch are what it grew from. On the App Store and in Expo it
is the same app (`com.franciscogozalo.lineumpire`).

## How it is made

- **The score is kept on the Watch, and nowhere else** (Francisco, 24 December 2026: "The score tracking during the match
  needs to exist only on the watch, not the phone. The phone can be used as a tiny scoreboard instead"). `targets/watch`
  (SwiftUI) has the toss, the match, the calls and the recordings, with no iPhone needed. A match can run as a tennis
  workout, which keeps the app on the screen and lets it speak with the wrist down.
- **iPhone** (`src`, Expo and React Native) shows the match as a scoreboard to read from the court, with nothing on it that
  changes the score; keeps the finished matches with their numbers (`src/core/stats.js`); makes their reels; and records
  names. `modules/umpire` is its native side: the voice, and the link with the Watch.
- **A match goes one way**, from the Watch to iPhone (`src/core/state.js`): as it stands now, of which only the latest
  matters, and once it is over by itself, queued by watchOS until iPhone has it, so a match played with iPhone at home is
  there afterwards. iPhone sends the names it knows, their recordings, and whether its scoreboard is on.
- **The net is a button, for a serve that misses** (Francisco, 24 December 2026: faults recorded with "little to no
  intrusive… an additional tap before the point moves", "just record the data", the umpire's "Fault" optional). One tap on
  the net before the point makes it a second serve, with nothing said and the ball turned to "2nd"; two are a double
  fault, which gives the point away by itself. Tap only when a serve misses: forgotten, the score is right all the same.
  A match keeps how many missed before each point (`faults`, beside `won`), and Undo takes back one tap at a time.
  Options › Record Faults takes the button away; Call Faults, off to begin with, has the umpire say "Fault."
- **Who speaks.** iPhone while its scoreboard is on, being louder and nearer a Bluetooth speaker; else the Watch. If iPhone
  hasn't answered in 0.9 seconds the Watch makes the call, and goes on making them until the scoreboard says it is back.
- **A match as a workout** (`targets/watch/Workout.swift`): a tennis workout in Fitness, with the heart rate, calories
  and distance kept with the match. It pauses after 15 minutes without a tap and ends after an hour, so a match nobody
  ended isn't hours of tennis; it is taken up again by the next tap, or after the app has stopped. There is only ever
  one workout on a Watch, so it gives way to another app's. It is also what lets the umpire speak with the wrist down,
  which needs `audio` in `UIBackgroundModes` beside `workout-processing` in `WKBackgroundModes`.
- **The rules are written twice**, in Swift (`targets/watch/Score.swift`, `Calls.swift`, `Match.swift`) and in JavaScript
  (`src/core/score.js`, `calls.js`, `match.js`), and held together by `test/golden.json`: 24 whole matches with every
  scoreboard, sentence and recording. Change one and the other fails (`npm run golden` writes it again).

## The reel

Made on iPhone from a finished match (`src/core/reel.js` says what it says, `studio/` draws and films it in a web view:
`npm run studio` after a change there): the result, how the match went point by point, the numbers, how each side served
(where faults were tapped; a side with none tapped has a dash, never every first serve in), what stood out, and, only when
asked for, what the Watch measured of whoever wore it. It is about the match and both who played it. It moves as The Tennis
Broker's reels do: one page, its scoreboard on screen throughout, nothing that cuts or bounces. It lasts 25, 30 or 40
seconds, the shortest that gives each page time to be read, as long as its music, which is The Tennis Broker's own and is
fetched before a build (`npm run music`; EAS runs it) rather than kept here. `node tools/film.mjs` films one here, from an
invented match.

## The voice

Every sentence is made of recordings (`recordings()` in `src/core/calls.js`), so a call starts at once and needs no
signal. The score's words name nobody and are recorded once, for everyone: `assets/voice/<id>.wav`, copied into both apps
by `npm run voice` (which needs ffmpeg). A name is recorded for whoever has it, in two ways, for the end of a sentence and
the middle of one.

**So that it isn't the same every time** (Francisco, 24 December 2026: "I need variations in how the lines are said, as a
real umpire would"), as real umpires do it: the score itself is only ever worded one way.

- Each recording is made several times (`takesOf`): five of a game's points, "Advantage," and "Game,", three of a name each
  way, one of what is hardly heard, like a tie-break's points. The Watch says every take once, in an order shuffled each
  time round, before any comes back, and never one twice running (`takes`).
- What surrounds the score has a second wording that turns with every game and every match (`wayOf`): "Ana leads three
  games to two." and "Ana leads three games to two, first set."; "Change ends." and "Change ends, please."

- **Nothing is ever said in another voice.** A sentence without all its recordings is left unsaid; a side whose name
  isn't recorded is called without it ("Advantage, server.").
- **Every one is recorded:** 420 recordings of 227 lines, on 24 December 2026 (Francisco's yes that day), in The Tennis
  Broker's male voice alone; "Fault." is five of Line Umpire's own, in the same voice, levelled as the rest are. `node tools/voice-files.mjs --missing` lists any that a change of words leaves to record. Two
  things learnt making them: asked for the same way, takes come out alike, so each has a delivery of its own (calm, firm,
  measured, brisk…); and a dash between rising numbers is read as a range ("fifteen to forty"), so those were asked for
  with a comma. Each was listened back to by a speech recogniser before it was kept.
- **Names** are recorded from iPhone with an ElevenLabs key of one's own (Names, kept in the Keychain). For the
  App Store that has to become a service of ours, with its line in the Privacy Policy.

## Trying it

- `npm test` runs the rules, the calls, the link, the numbers, every kind of reel and, where there is a Swift compiler, the Watch's own rules
  (`SWIFTC=<path>` names one).
- `node tools/preview.mjs` photographs every iPhone page at six shapes in a browser, and says what doesn't fit.
- Actions › iPhone simulator builds both apps on a Mac, photographs every page of each, and has the Watch play and call a
  match by itself. The simulators don't join the two apps, so the link between Watch and iPhone shows only on real ones.

## Before a build for TestFlight

- **Signing** (done on 25 December 2026): HealthKit is on for the Watch app's App ID
  (`com.franciscogozalo.lineumpire.watchkitapp`), and EAS holds an App Store profile for each app, the Watch's with
  HealthKit in it. Turning a capability on or off makes the App ID's profiles invalid: they are made again on their own,
  with no build queued, by `EXPO_NO_CAPABILITY_SYNC=1 npx eas-cli credentials:configure-build -p ios -e production` in a
  terminal that can answer (yes to each question). A build is then
  `EXPO_NO_CAPABILITY_SYNC=1 npx eas-cli build --platform ios --profile production --non-interactive --auto-submit`.
- **1.0.0 (4)**, the first build of Umpire, was made from 6674555 and sent to TestFlight on 25 December 2026 (Francisco:
  "Yes. Do it all including changes to capture activity"). The App Store's record is still called Line Umpire.
- It is version 1.0.0, so no update reaches the 0.x builds on TestFlight, and none of theirs reaches it.
- What only a real iPhone and Apple Watch can show: that the score on the Watch appears on the scoreboard, and a finished
  match among iPhone's; how loud the Watch is on a court; that it speaks with the wrist down; how soon after the tap a
  call starts from iPhone, and through a Bluetooth speaker; that a reel is filmed with its sound; Health's question at the
  first match, the workout in Fitness and what the Watch measured on the match's page; and whether the net is easy to hit
  between points.
