# Umpire

An app for Apple Watch and iPhone that keeps the score of a tennis match and calls it out loud, in The Tennis Broker
voice, with the players' names. Tap the side that won the point: "Fifteen–love." "Advantage Ana." "Game, Ben. Ben leads
three games to two. Change ends."

It was Line Umpire, which called the lines from a camera on the back fence. On 23 December 2026 Francisco asked for a
match score with an umpire that calls it, then for that to be an app of its own, for tennis alone, made from this one,
with its technology and its look reworked where needed, and in The Tennis Broker voice and no other. The camera, the
ball tracking, the live link and its site are gone from here and are in this repository's history (3d905f8); the scoring,
the look, the voice's recordings of the game scores and the Watch are what it grew from. On the App Store and in Expo it
is the same app (`com.franciscogozalo.lineumpire`).

## How it is made

- **The Watch is an umpire by itself.** `targets/watch` (SwiftUI) keeps the score, the match and the recordings, and
  speaks, with no iPhone needed. A match can run as a tennis workout, which keeps the app on the screen and lets it speak
  with the wrist down.
- **iPhone** (`src`, Expo and React Native) sets a match up, is a scoreboard to stand by the net or give points on, keeps
  past matches and records names. `modules/umpire` is its native side: the voice, and the link with the Watch.
- **Who speaks.** For a point given on the Watch, iPhone when it is near (Calls › Speak From), so the call can go to a
  Bluetooth speaker; if it hasn't answered in 0.9 seconds, or is out of reach, the Watch. iPhone can be locked, or in a
  bag: the call is played by the native side, before the JavaScript is even awake.
- **One match on both.** A match is only who won each point (`src/core/match.js`). Each tells the other all it knows when
  it changes, and both keep the newer copy, so nothing has to arrive in order, or at all.
- **The rules are written twice**, in JavaScript (`src/core/score.js`, `calls.js`, `match.js`) and in Swift
  (`targets/watch/Score.swift`, `Calls.swift`, `Match.swift`), and held together by `test/golden.json`: 24 whole matches
  with every scoreboard, sentence and recording. Change one and the other fails (`npm run golden` writes it again).

## The voice

Every sentence is made of recordings (`recordings()` in `src/core/calls.js`), so a call starts at once and needs no
signal. The score's words name nobody and are recorded once, for everyone: `assets/voice/<id>.wav`, copied into both apps
by `npm run voice` (which needs ffmpeg). A name is recorded once for whoever has it, in two ways, for the end of a
sentence and the middle of one.

- **Nothing is ever said in another voice.** A sentence without all its recordings is left unsaid; a side whose name
  isn't recorded is called without it ("Advantage, server.").
- **Still to record:** `node tools/voice-files.mjs --missing` lists them. On 23 December 2026 the 16 game scores and
  "Play." were there (made for Line Umpire) and 160 were not, 2,177 characters, waiting on Francisco's yes to the
  ElevenLabs credits. Until then games, sets, advantage and names are silent.
- **Names** are recorded from iPhone with an ElevenLabs key of one's own (Calls › Names, kept in the Keychain). For the
  App Store that has to become a service of ours, with its line in the Privacy Policy.

## Trying it

- `npm test` runs the rules, the calls, the link and, where there is a Swift compiler, the Watch's own rules
  (`SWIFTC=<path>` names one).
- `node tools/preview.mjs` photographs every iPhone page at six shapes in a browser, and says what doesn't fit.
- Actions › iPhone simulator builds both apps on a Mac, photographs every page of each, and has the Watch play and call a
  match by itself. The simulators don't join the two apps, so the link between Watch and iPhone shows only on real ones.

## Before a build for TestFlight

- The Watch app's App ID (`com.franciscogozalo.lineumpire.watchkitapp`) needs HealthKit, for the workout.
- It is version 1.0.0, so no update reaches the 0.x builds on TestFlight, and none of theirs reaches it.
- What only a real iPhone and Apple Watch can show: that a match on one appears on the other; how loud the Watch is on a
  court; whether iPhone, locked, says a
  call the Watch asks for; whether the Watch speaks with the wrist down; how soon after the tap a call starts through a
  Bluetooth speaker.
