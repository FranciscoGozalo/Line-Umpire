# Keeping the score

A plan, written on 28 November 2026 after Francisco's "would it be able to keep tabs on the score automatically and
announce it? Based on who's serving, etc?" The rules and the words are built and tested (`src/core/score.js`,
`test/score.test.mjs`), and since 30 November 2026 the phone keeps the score of a match (below: The Match page).

## What it will do

You say who is playing and who serves first. After every point the speaker calls the score as a chair umpire does
("Fifteen–love", "Deuce", "Advantage Morag", "Game Sam. Sam leads three games to two."), calls tie-breaks, sets and
the match, and says when to change ends. The words are in `docs/calls.md`.

## What is built

`src/core/score.js` is told who won each point and works out the rest:

- Games with deuce and advantage, or one deciding point (no-ad).
- Sets to six, two clear, with a tie-break at six games all.
- Best of three (or any number), the final set played out or replaced by a match tie-break to ten.
- Who serves each game, and each point of a tie-break (one, then two each).
- Which side the serve comes from (deuce or ad court) and which end each player is at, with the changes of ends.
- Every point can be taken back (`undo`).
- What the chair says after each point (`announce`), and the score for the screen (`scoreLine`).

## The Match page (30 November 2026)

Francisco: "Use ElevenLabs tennis broker male to record the calls and/or to be able to call points in a match if the
player provides the players' first names."

- **Match**, on the first screen (a row; in the strip of a closed, upright iPhone Duo, a disc): singles or doubles;
  first names (doubles: each team by both, "Ana & Ben"); who serves first; the format (best of three or one set, a
  tie-break at 6–6, a match tie-break to ten in place of a final set, no-ad); which side starts at the phone's end
  (asked always: with the score, it gives each serve's box); and **Points from Calls**, on by default.
- **While calling** the score is in Calling's bar (iPhone Duo closed, on its side) or panel (iPhone on its side),
  with a button for each side's point by its name (a small ball beside the side serving), and Undo, which takes the
  last point back however it was given (or a let given since it). In the panel, Let beside Undo (Lets, below), with
  Test Clip floating over the picture's top right beside Share to make room; not in the bar, where it would make the
  rest give way. In the bar the score has the last call under it (touched, it opens from
  above, as it does without a match), the names are on the point buttons, and Mute, View and Clip float over the
  picture's top right; once the match is won, who won with the count and the last call beside it.
- **Points from calls:** an "Out" that is said on one half gives the point to the side at that end (the other side
  hit it out), and a second "Fault" on a point, a double fault, gives it to the receiver (`match.js` `afterCall`;
  the serves themselves: `docs/calls.md`, "Serves"). A muted call gives nothing and counts as no fault, and a ball
  too close to call is in. Calls of a match point to the side they belong to.
- **The chair** announces the score after every point, and every change of ends ("Change ends."), after the "Out"
  or the "Fault" that gave it, and says nothing after a first fault, as the ITF's procedure has it; a match not yet
  begun starts with "Sam to serve. Play."; Undo says "Correction." and the score as it now stands. The score is
  announced even with the calls muted.
- **Kept:** the match is remembered (closing the app, or calling stopping and starting, doesn't lose it); each
  session's notes have the match, and every call in them the score as it stood (`score`) and the point it gave
  (`point`). A match won is kept among the results at once; one ended before it is won (End Match, asked first)
  is kept as it stood. The Match page shows the last result.

### The match as it is kept (`src/core/match.js`)

The score is never kept, only the points, and the score is worked out again from them, so Undo is dropping the
last point and a match reads back exactly from a file:

    {
      started: '2026-11-30T14:05:09.000Z',   // when it began
      setup: {
        kind: 'singles' | 'doubles',
        players: [['Ana', 'Ben'], ['Cat', 'Dan']],   // first names a side (the second only in doubles)
        server: 0 | 1,        // the side serving first
        near: 0 | 1,          // the side starting at the phone's end
        format: { bestOf, games, tiebreakAt, tiebreakTo, finalSet, matchTiebreakTo, noAd },   // score.js
        fromOuts: true,       // points from calls: an Out, a double fault
      },
      points: [{ to: 0 | 1, by: 'tap' | 'out' | 'fault' | 'watch' | 'live', t: 12.3 }],   // each point: the side,
                                                         // how ('fault': a double fault; 'live': from a second phone
                                                         // following over the live link), seconds in
      lets: [{ at: 14, t: 30.5, by: 'tap' | 'watch' | 'live', second: true,   // only once there has been one: how many
               took: 'fault' | 'double', point: { … } }],  // points had been played, the serve played again the
                                                         // second?, and what it took back (a fault called on that
                                                         // serve; a double fault, with the point it gave)
      ended: null | '2026-11-30T15:12:40.000Z',
    }

A let is not a point: the score is worked out from the points alone, and a match kept before lets (no `lets`) reads
exactly as it did. Undo takes back the latest thing done: a let given since the last point first (putting back a
double fault's point it took), else the last point.

### The scoreboard, for the Apple Watch (`scoreboard` in `src/core/score.js`)

What the Watch is to show: plain values only (strings, numbers, booleans, null), side 0 and side 1 always in that
order. Worked out from the match with `scoreboard(stateOf(match))`.

    {
      names: ['Francisco', 'Sam'],   // side 0's, side 1's: a first name, or 'Ana & Ben'
      server: 0,                     // the side serving the next point
      court: 'deuce' | 'ad',         // where that serve comes from
      near: 0,                       // the side at the phone's end
      points: ['30', '15'],          // this game: '0' '15' '30' '40'; 'Ad' and '40' at advantage, '40' '40' at deuce;
                                     // in a tie-break its points ('5', '3'); ['', ''] once the match is over
      games: [3, 2],                 // this set
      sets: [[6, 4]],                // each finished set's games (a match tie-break: its points)
      tiebreak: null | 'set' | 'match',
      over: false,
      winner: null | 0 | 1,
      line: '6–4 · 3–2 · 30–15',     // as the phone shows it: the points with the server's first, as called
    }

A point from the Watch is `give(match, side, 'watch')`, and its undo `takeBack(match)`: the phone then announces
the score as it does for a tap. The Watch is sent this scoreboard as `match` in its state (`src/core/watch.js`
matchForWatch, from 0.3.0), with what WatchConnectivity can't carry put plainly (`winner` −1 for null, no
`tiebreak`, `court` or `near`) and `canUndo` (something can be taken back, as the phone's Undo); its Point and Undo
are Calling's own (`useWatchMatch` in `src/watch.js`). Since lets (30 November 2026) it also carries `second` (the
serve to come is the second) and `canLet` (a let can be given now), which the 0.3.0 Watch ignores; the next Watch
build's Let sends `{ action: 'let' }`, answered with what the chair says, through Calling's own Let.

A point from a second phone following over the live link (README, "Second phone") is `give(match, side, 'live')`,
through the same handler as the Watch's, and its Let is the same `let` command. The second phone is sent the Watch's scoreboard with the match's `setup`
and `won` (who won each point, "0110…"), so it shows the point it gave at once, worked out by the same scoring,
until the phone on the fence confirms it (`src/core/live.js` predicted).

## How it learns who won a point

In three steps, each useful on its own.

### 1. From the Apple Watch (reliable from day one)

One tap for the side that won the point, one to take it back. The phone keeps the score and announces it. This also
gives the Watch its job during play, beside start and stop.

### 2. From what the camera saw, confirmed by silence

Once a point ends the phone proposes who won it and announces the score after a moment. A tap on the Watch within a
few seconds corrects it ("Correction. Fifteen–all.").

| How the point ended | Can one camera tell? |
| --- | --- |
| A rally ball lands out | Yes: it is already called. Whoever hit it loses the point. |
| The ball bounces twice | Mostly: the umpire already sees second bounces (and ignores them today). |
| The ball goes into the net | Often: its track ends at the net without crossing, then nothing. |
| A clean winner | As a double bounce, or the ball leaving the picture after one bounce. |
| The ball hits a player, a let, a hindrance | No. A tap (a let: the Let button, below). |

It also has to know a point from a ball being knocked back between points. The serve is the anchor: a point starts
with a serve from the right end and the right side for the score, which the camera can see.

### 3. Serves (built, 30 November 2026: `docs/calls.md`, "Serves")

- **The serve's bounce** judged against its service box (the box is known from the score: deuce or ad court, and the
  end). Out is "Fault"; a second one is a double fault and the point to the receiver, the chair announcing the score
  (never "Double fault": not the chair's to say).
- **Lets** (the ball clips the net and lands in) can't be seen reliably from behind the baseline: the phone takes
  such a serve as good. Harmless, except after a first fault: the second serve's let, played again, was taken for a
  new first serve, so a double fault was missed. The phone's microphone might one day hear the net cord.

### Lets (built, 30 November 2026)

Francisco asked whether the phone can tell first-serve faults, second serves and lets, and of the answer (it can't
see a let): "build a Let button now, on the second phone and (from the next native build) the Watch."

- **Let** says the last serve was a let: it is played again, the same serve. A let on a first serve leaves the first
  serve to come; a let on a second serve (after a fault) the second, so a fault on the serve played again is a double
  fault, the point to the receiver. No point is given; the point isn't over (`match.js` `giveLet`).
- **What the phone did on that serve is taken back with it.** It shouldn't call a fault on a ball that landed in, but
  it may misjudge one: a fault called on that very serve (the last serve it saw) is taken back, and the first serve is
  played again; a double fault, with the point it gave, and the second serve is played again. A fault on an earlier
  serve stays. A point an "Out" gave in a rally played on after the let isn't taken back by Let: Undo takes that point
  back first (the count of faults on the point comes back with it), then Let.
- **The umpire looks for that serve again** (`umpire.js` `letServe`): the next bounce across the net, from the same
  end into the same box (the score hasn't changed, or has gone back to before the double fault), is judged as that
  serve, never as a rally ball, even with the ball never out of sight in between.
- **The chair** says "Let. First service." or "Let. Second service." (the ITF's words; two recordings in The Tennis
  Broker voice, `docs/calls.md`), the iPhone voice wherever they can't play. A double fault's score still waiting to
  be said, when Let takes it back, isn't said.
- **When it is offered:** with a match being played (not won), while the last serve is what it would be about
  (`umpire.js` `letOpen`): a serve is due (none made yet on the point, or the second after a fault), the ball has
  been away long enough for the next to start a point, or the serve bounced no more than 8 seconds ago. Not in the
  middle of a rally, where a let would have the next rally ball judged as a serve. Disabled otherwise.
- **Where:** in Calling's panel beside Undo (iPhone on its side); on the second phone beside Undo, under the two
  Point buttons; and on the Apple Watch's score page beside Undo from the next native build (`targets/watch`). The
  iPhone takes `let` from any of them, by the one handler (`useWatchMatch`), kept as `tap`, `watch` or `live`.
- **Undo** takes a let back like any other action, and the serve to come is the one it was before it.
- **Kept** in the match's `lets` (above), so Sessions' copy of the match and its points stay true: a let is never
  among the points, and a result says how many there were (`resultOf` `lets`).
- **Foot faults** only for the server at the phone's end, and not in the first version.

## The order of work

1. On-court clips first: the ball finder has to be right before anything is built on it.
2. Serve calls ("Fault"): built on the simulator, to be tuned on the same clips.
3. The Apple Watch app: setup, start and stop, a tap for each point, undo. The score announced.
4. The phone proposing the point from what it saw.
5. Recorded voices (`docs/calls.md`).

## For Francisco to decide

1. The format you play most: best of three with a match tie-break? No-ad?
2. Doubles: the score is the same, but four players serve in turn. Name the pairs ("Morag and Sam"), or each player?
3. Should it say "Change ends."?
