/* The arm thrown up for a fault on Apple Watch (targets/watch/Raise.swift): whether it is on, which both keep, and how it has to move.

   Raised Arm is the Watch's own option, and part of a match's rules here too (Francisco, 28 December 2026: "The raised arm option
   should be part of the match setup on the phone"): { on, at, known }, at being when it was last turned on or off (ms), on either.
   The later stands on both, and at the same moment the Watch's does, as it is the Watch that acts on it. known: the Watch has said
   it has it; one up to 1.5.0 (16) says nothing of it, and takes nothing of it, so it isn't offered here until then. can: the Watch
   can watch for an arm at all, which it does only while the match is a workout there.
   Double Twist, a wrist twisted twice for an ace, is kept on both the same way, by the same rules. */
export const armOf = (a) => ({ on: !!a && a.on === true, at: a && Number(a.at) > 0 ? Number(a.at) : 0, known: !!a && a.known === true, can: !a || a.can !== false });
// turned on or off here
export const armTurned = (arm, on, now) => ({ ...armOf(arm), on: !!on, at: Math.max(Number(now) || 0, armOf(arm).at + 1) });
// what the Watch says of it taken in: theirs is { on, at }, or nothing from a Watch that doesn't have it
export function armHeard(mine, theirs) {
  const a = armOf(mine);
  if (!theirs || typeof theirs !== 'object' || typeof theirs.on !== 'boolean') return a;
  const at = Number(theirs.at) > 0 ? Number(theirs.at) : 0;
  const can = theirs.can !== false;
  return at >= a.at ? { on: theirs.on, at, known: true, can } : { ...a, known: true, can };
}
// what the Watch is told of it
export const armTold = (arm) => ({ on: armOf(arm).on, at: armOf(arm).at });

/* How it has to move, as the Watch has it built in, and what iPhone tells the Watch of that. The numbers were reasoned from how
   arms move, not measured on one, so they can be changed here and reach the Watch with an update of iPhone's app, without a new
   build: whatever FEEL names stands over the Watch's own. And over both stands what a Watch has learnt of its own wearer's arm
   (Calibrate Raised Arm, targets/watch/Calibration.swift, from 1.5.0 (22)), which iPhone is never told.

   high, low: how far up the hand points (1 straight up, 0 level) to count as raised, and as lowered. within, quick: from rest to
   raised within this many seconds, its fastest turn at least this many radians a second. calm: at rest, turning no faster than this.
   straight: how much of its swing has to be lift. held, still: stopped there this long, turning no faster than this. gives: given up
   if it hasn't stopped after this long. */
export const ARM_FEEL = { high: 0.85, low: 0.5, down: 0.5, within: 1.2, quick: 3, calm: 3, straight: 0.4, held: 1.2, still: 1, gives: 4 };
/* And a half held down for an ace or a winner (Umpire.swift Holds): hold, how many seconds before it says the first thing it can, and
   next, how many more before the second. */
export const HOLD_FEEL = { hold: 0.5, next: 0.8 };
/* And a wrist twisted over and back twice for an ace (Twist.swift): turn, how quick each turn is at its fastest (radians a second); over, how
   far round it goes (radians); sway, how far the arm may swing for how far it twists; apart, how long it is still at the end, and so the
   longest there may be between one twist and the next. */
export const TWIST_FEEL = { turn: 6, over: 0.6, sway: 1, apart: 0.3 };
const OWN = { ...ARM_FEEL, ...HOLD_FEEL, ...TWIST_FEEL };

/* What the Watch is told of those: the arm's, all of them, as the Watch has them from 1.5.0 (22), for one from before it. { quick: 9.5 } would
   ask more of the arm, { hold: 0.6 } a longer hold of the finger.
   31 December 2026, after a match of Francisco's with 1.5.0 (21): "The raised arm pretty much was useless today. Can we enhance it, allow
   slower movement", and "It flagged more during serves than whilst trying to flag a fault". Told by how fast it goes up, the arm that
   tosses the ball is the better raised arm of the two: flicked from the elbow it goes up as fast as any, from the side, straight, and
   stops there for the ball; while one raised at the pace people raise one, or from the ready position, was never taken at all. So it is
   told by the one thing a toss can't do, as it was up to 1.5.0 (16): it stays. Up from anywhere low in a second or so, and then kept
   straight up and still for 1.2 seconds, by when a tossing arm has come down for the hit. */
export const FEEL = ARM_FEEL;

// Only numbers the Watch knows.
export const armFeel = (feel = FEEL) => Object.fromEntries(Object.entries(feel).filter(([k, v]) => k in OWN && Number.isFinite(v)));
