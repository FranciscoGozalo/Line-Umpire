/* Which ball finder calls: the standard one (the hand-made finder alone: a yellow spot that has just moved), or the
   neural one (Neural Ball Finder, on the first screen: the same finder, with the ball network confirming each ball
   before it is called; docs/ball-net.md). Plain JavaScript, used by Calling (what it says while calling, and what it
   keeps of the session) and by Sessions (review.js lookBack: which finder called a session kept). */

/* Which finder is calling now, from whether Neural Ball Finder is on (wanted: the umpire was given the network), what
   the camera says of the network (its status's netState: 'idle', 'loading', 'ready', 'failed: why', or none yet) and
   whether the umpire has found it quiet (umpire.js netQuiet: no answer at all around a call it held):
     'neural'   it confirms each call;
     'loading'  not ready yet: the standard finder calls meanwhile;
     'failed'   it couldn't start: the standard finder calls in its place;
     'quiet'    it has stopped answering: the standard finder calls until it answers again;
     null       switched off, or a build without it: the standard finder, as always. */
export function finderNow(wanted, netState, quiet) {
  if (!wanted) return null;
  if (typeof netState === 'string' && netState.startsWith('failed')) return 'failed';
  if (netState === 'ready') return quiet ? 'quiet' : 'neural';
  return 'loading';
}

/* Calling's status line, after the frame rate and the finder's own cost: what each of the network's checks costs
   while it confirms the calls ("net 2.1 ms"), else how it is ("net loading", "net failed", "net not answering").
   Nothing where it is off. Short, as the line is cut where its room ends; which finder is calling is the badge's to
   say ("Calling · Neural"), and the calm line's when the standard one carries on. */
export function finderInfo(now, netMs) {
  if (now === 'neural') return ` · net ${(Number.isFinite(netMs) ? netMs : 0).toFixed(1)} ms`;
  if (now === 'loading') return ' · net loading';
  if (now === 'failed') return ' · net failed';
  if (now === 'quiet') return ' · net not answering';
  return '';
}

// The calm line Calling shows once, when the standard finder carries on in the neural one's place.
export const FELL_BACK = {
  failed: 'The neural ball finder couldn’t start, so the standard finder is calling.',
  quiet: 'The neural ball finder stopped answering, so the standard finder is calling.',
};

/* What a session's calls file keeps of it (Calling.js, as calling stops): finder, 'neural' where Neural Ball Finder
   was on and the network was ready to confirm the calls for at least part of the session (each call it confirmed
   has `net`; any other was the standard finder's), else 'standard'; and with it on, ballNet: the settings it called
   with (src/tuning.js), what the camera last said of it (state: 'ready', 'loading', 'failed: why', or null) and each
   time the standard finder took over or the network came back (changes, the umpire's netChanges: { t: camera
   seconds, as the events' t, to: 'standard' | 'neural', why }). settings: null where it was off. */
export function sessionFinder({ settings = null, used = false, state = null, changes = [] } = {}) {
  if (!settings) return { finder: 'standard' };
  return {
    finder: used ? 'neural' : 'standard',
    ballNet: { settings, state: typeof state === 'string' ? state : null, changes: (Array.isArray(changes) ? changes : []).slice(-100) },
  };
}

// Which finder called a session, from its calls file: 'neural', or 'standard' for anything else, every file kept before
// the switch among them.
export const finderOf = (file) => (file && file.finder === 'neural' ? 'neural' : 'standard');

// The words Sessions gives it, beside a session's lines: the neural finder's name, nothing for the standard one.
export const finderWords = (finder) => (finder === 'neural' ? 'Neural ball finder' : '');
