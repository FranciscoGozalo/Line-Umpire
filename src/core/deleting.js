/* Deleting a session: what goes, what stays, what the question before it says, and which session is shown after.
   Plain JavaScript: no React, no Expo. The deleting itself is src/sessions.js deleteSession, the one place both
   Sessions (src/screens/Review.js) and Test Clips (src/screens/Clips.js) delete a session from.

   What a session is on this iPhone: one calls file in the clips folder, calls-<when calling stopped>Z.json, written
   as calling stops (App.js saveNotes). It holds everything calling kept of that session: its calls, the bounces it
   didn't call (serves, second bounces), the turns it let go, the court it called on and, with a match on, the match's
   points. That file is what goes, and with it the Apple Watch's copy of the session's calls, where the Watch still
   shows them (src/watch.js keeps the latest session's after calling stops, until the next begins).

   Nothing else is the session's own, so nothing else goes:
   - test clips (clip-<when it began>.mov, each with its note) are made to be sent and tuned on, and each stands on its
     own: its note carries its own court and what the ball finder saw. Those recorded during the session stay, under
     Test Clips, and the question says so;
   - a match's result is kept with the results (src/store.js) by the match, which can run over several sessions;
   - the court remembered for the next opening (src/store.js) is the court as it is now, not the session's. */

import { stampOf } from './review.js';

export const isCallsFile = (name) => /^calls-.*\.json$/.test(name || '');
export const isClipFile = (name) => /^clip-.*\.mov$/.test(name || '');

/* The test clips (by name, from those given) recorded while the session was calling. A clip is named by when it began
   (to the second), and a session runs from when calling came up to when it stopped (src/core/review.js lookBack, in
   milliseconds), so a second is allowed either side. */
export function clipsDuring(session, names = []) {
  if (!session || !Number.isFinite(session.started) || !Number.isFinite(session.ended)) return [];
  return names.filter((name) => {
    if (!isClipFile(name)) return false;
    const at = stampOf(name);
    return at != null && at >= session.started - 1000 && at <= session.ended + 1000;
  });
}

const kept = (clips) => (clips === 1 ? 'the test clip recorded during it is kept' : clips > 1 ? `the ${clips} test clips recorded during it are kept` : 'test clips are kept');
const its = (calls) => (!Number.isFinite(calls) ? 'Its calls are' : calls === 0 ? 'It is' : calls === 1 ? 'Its one call is' : `Its ${calls} calls are`);

/* The question asked before a session is deleted, wherever it is deleted from: an action sheet (src/ui/ask.js) with a
   title, one sentence saying what happens, the red button that does it and Cancel. calls is how many calls the
   session has (null where its file couldn't be read: its calls go all the same); clips, how many test clips were
   recorded during it. */
export function deleteQuestion({ calls = null, clips = 0 } = {}) {
  return {
    title: 'Delete This Session?',
    message: `${its(calls)} deleted from this iPhone; ${kept(clips)}.`,
    confirm: 'Delete Session',
  };
}

/* The session to show once one has been deleted from a list of them (names, newest first): the one shown (none
   chosen yet is the newest), if it wasn't the one deleted; else the one that takes its place in the list (the next
   older), else the one before it (the last one left), else none (null), as Mail goes on to the next message. */
export function shownAfter(names, shown, gone) {
  const rest = names.filter((n) => n !== gone);
  const now = shown == null ? names[0] : shown;
  if (now !== gone && rest.includes(now)) return now;
  if (!rest.length) return null;
  const i = names.indexOf(gone);
  return rest[Math.max(0, Math.min(i, rest.length - 1))];
}

/* Whether the session the Apple Watch still shows is this one. The Watch knows a session by when its Calling screen
   came up (src/watch.js useWatchCalling: an ISO time), and the session's file by when calling came up too (`started`,
   milliseconds, from the same screen's first moment): the two are stamped as that screen comes up, a moment apart. */
export function sameSession(watchSession, started) {
  const at = typeof watchSession === 'string' && watchSession ? Date.parse(watchSession) : NaN;
  return Number.isFinite(at) && Number.isFinite(started) && Math.abs(at - started) <= 5000;
}
