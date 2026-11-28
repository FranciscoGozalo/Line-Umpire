# Keeping the score

A plan, written on 28 November 2026 after Francisco's "would it be able to keep tabs on the score automatically and
announce it? Based on who's serving, etc?" The rules and the words are built and tested (`src/core/score.js`,
`test/score.test.mjs`); nothing on screen uses them yet.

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
| The ball hits a player, a let, a hindrance | No. The Watch. |

It also has to know a point from a ball being knocked back between points. The serve is the anchor: a point starts
with a serve from the right end and the right side for the score, which the camera can see.

### 3. Serves

Serves aren't called yet, and the score needs them:

- **The serve's bounce** judged against its service box (the box is known from the score: deuce or ad court, and the
  end). Out is "Fault"; a second one is "Double fault" and the point.
- **Lets** (the ball clips the net and lands in) can't be seen reliably from behind the baseline. The phone's
  microphone might hear the net cord; until then, the Watch ("Let. First service.").
- **Foot faults** only for the server at the phone's end, and not in the first version.

## The order of work

1. On-court clips first: the ball finder has to be right before anything is built on it.
2. Serve calls ("Fault"), from the same clips.
3. The Apple Watch app: setup, start and stop, a tap for each point, undo. The score announced.
4. The phone proposing the point from what it saw.
5. Recorded voices (`docs/calls.md`).

## For Francisco to decide

1. The format you play most: best of three with a match tie-break? No-ad?
2. Doubles: the score is the same, but four players serve in turn. Name the pairs ("Morag and Sam"), or each player?
3. Should it say "Change ends."?
