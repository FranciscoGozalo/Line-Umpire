/* The score on the Lock Screen and in the Dynamic Island while a match is played (Francisco, 27 December 2026: "Build everything"), for an
   iPhone put down beside the court: drawn by iOS (targets/live/UmpireLive.swift) and told of each point from here, locked or not. iOS lets it
   begin only with the app in front, so a match begun on Apple Watch is there from the moment Umpire is next opened. Over, it stays with the
   result a while, and one nobody is playing any more goes. Settings, Umpire, Live Activities has iOS's own switch for it. */
import { AppState } from 'react-native';
import { live } from '../modules/umpire';
import { liveOf } from './core/live';
import { previewed } from './preview';
import { listen, stateNow } from './umpire';

let shown = null; // the match last told of, and how it stood
// again: the app has just come to the front, which is when it can begin, and when what is left of another goes
function look(again) {
  const { match, matches } = stateNow();
  if (match) {
    const mark = `${match.id} ${match.rev}`;
    if (mark !== shown || again) live(liveOf(match));
    shown = mark;
    return;
  }
  // ended here, and kept: its result; put away with nothing played, nothing
  const ended = shown && matches.find((m) => shown.startsWith(m.id));
  if (shown || again) live(ended ? liveOf(ended) : null);
  shown = null;
}
if (!previewed) {
  listen(() => look(false));
  AppState.addEventListener('change', (now) => { if (now === 'active') look(true); });
  look(true);
}
