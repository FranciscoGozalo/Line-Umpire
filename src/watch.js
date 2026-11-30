/* The Apple Watch, from the iPhone's side: what the app is doing goes to the Watch app (targets/watch) whenever it
   changes, and what's tapped there is done here. The formats are src/core/watch.js's; the link is
   modules/watch-link. On a build without the link (0.2.0, which JavaScript updates also reach) and in the browser
   preview, every hook here is still called the same way and does nothing.

   Who gives what:
     App.js       useWatchPhone: whether a court is set, and Start Calling from the wrist
     Calling.js   useWatchCalling: the session's calls (with their doubt and way in), paused or muted, and Mute and
                  Stop from the wrist; and useWatchMatch(match, { point, undo, let }, serve): the match being played
                  (src/core/match.js) for the Watch's score page, with what Calling knows of the serve to come, and
                  its Point, Undo and Let buttons, which do what the iPhone's own do: point(0 or 1) and undo() keep
                  the score and announce it, let() has the last serve played again
     sessions.js  forgetWatchSession: a session deleted, whose calls the Watch may still show

   The live link (src/live.js) is another Watch, over the internet: it reads the same parts (liveParts, onPartChange;
   with two the Watch hasn't: `all`, every call of the session, and `game`, the match itself) and has its point and
   Undo answered by the same handlers (answerCommand). So the screens give their part once, for both. */
import { useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';
import { onWatchCommand, replyToWatch, sendWatchState, takeWatchCommands, watchLinked, watchStatus } from '../modules/watch-link';
import { CALLS_KEPT, callForWatch, matchForWatch, watchState } from './core/watch';
import { sameSession } from './core/deleting';

// ---------- the state ----------

// app, calling, session and match are the Watch's (src/core/watch.js watchState); all and game are the live link's
const parts = { app: null, calling: null, session: null, match: null, all: null, game: null };
let timer = null;
let sent = '';
const watchers = new Set();

function flush() {
  timer = null;
  const state = watchState(parts);
  const key = JSON.stringify(state);
  if (key === sent) return;
  sent = key;
  sendWatchState({ ...state, sentAt: Date.now() });
}

// A part of the state changed: sent a moment later, once, with whatever else changed with it.
function setPart(name, value) {
  parts[name] = value;
  if (watchLinked && !timer) timer = setTimeout(flush, 60);
  for (const fn of watchers) fn(name);
}

// The parts as they are now, for the live link to make its state from (src/core/live.js liveState).
export function liveParts() {
  return parts;
}

// fn(name) whenever a part changes (only told, never handed a part, so it costs the screen nothing). Returns a
// function that stops it.
export function onPartChange(fn) {
  watchers.add(fn);
  return () => watchers.delete(fn);
}

// The state again, as it is (the iPhone app back in front, or the Watch in reach).
function sendAgain() {
  sent = '';
  flush();
}

// A part given by a screen while it is up: sent when it changes (compared by value), cleared when the screen goes.
function useWatchPart(name, value) {
  const key = value == null ? '' : JSON.stringify(value);
  useEffect(() => {
    setPart(name, key ? JSON.parse(key) : null);
  }, [name, key]);
  useEffect(() => () => setPart(name, null), [name]);
}

// ---------- the commands ----------

const handlers = new Map();
let listening = null;
// what the iPhone answers to a command nothing here can do now
const NOT_NOW = {
  start: 'Open Line Umpire on your iPhone first.',
  stop: 'Line Umpire isn’t calling.',
  mute: 'Line Umpire isn’t calling.',
  point: 'No match is being scored on your iPhone.',
  undo: 'No match is being scored on your iPhone.',
  let: 'No match is being scored on your iPhone.',
};

// What the iPhone answers to a command: { ok: true }, or { ok: false, error }. null for one too old to do now.
export async function answerCommand(command) {
  if (!command || typeof command.action !== 'string') return null;
  // one the Watch has already given up on (its answer comes within 15 seconds) mustn't happen late
  if (command.id && Number(command.at) && Date.now() - Number(command.at) > 14000) return null;
  const list = handlers.get(command.action);
  const handle = list && list[list.length - 1];
  if (!handle) return { ok: false, error: NOT_NOW[command.action] || 'Update Line Umpire on your iPhone.' };
  try {
    const result = await handle.current(command);
    return result && typeof result === 'object' ? { ok: true, ...result } : { ok: true };
  } catch (e) {
    return { ok: false, error: 'That didn’t work on your iPhone. Try again there.' };
  }
}

async function act(command) {
  const payload = await answerCommand(command);
  if (payload) replyToWatch(command.id, payload);
}

function listen() {
  if (listening || !watchLinked) return;
  listening = onWatchCommand(act);
  takeWatchCommands().forEach(act);
}

/* Handlers for commands from the Watch (and the live link's second phone) while the screen is up: { action:
   (command) => answer }. An answer is nothing (done), or { ok: false, error } to say on the Watch why not. The latest
   handlers are always the ones used. They are kept on a build without the Watch link too, for the live link. */
function useWatchCommands(map) {
  const latest = useRef(map);
  latest.current = map;
  const actions = Object.keys(map).filter((k) => typeof map[k] === 'function').sort().join(',');
  useEffect(() => {
    if (!actions) return undefined;
    const added = actions.split(',').map((action) => {
      const ref = { current: (command) => latest.current[action](command) };
      handlers.set(action, (handlers.get(action) || []).concat([ref]));
      return [action, ref];
    });
    listen();
    return () => {
      for (const [action, ref] of added) handlers.set(action, (handlers.get(action) || []).filter((r) => r !== ref));
    };
  }, [actions]);
}

// ---------- the screens ----------

/* The app's shell (App.js): whether a court is set (Start Calling can go), the lines being called, and Start Calling
   from the wrist. startCalling() goes to Calling, or answers { ok: false, error } to say why not. */
export function useWatchPhone({ ready, lines, startCalling }) {
  useWatchPart('app', { ready: !!ready, lines: lines === 'doubles' ? 'doubles' : 'singles', hint: ready ? '' : 'Set up the court on your iPhone first.' });
  useWatchCommands({
    start: () => {
      // the camera only runs with the app in front
      if (AppState.currentState !== 'active') return { ok: false, error: 'Open Line Umpire on your iPhone first.' };
      return startCalling();
    },
  });
  // sent again as the app comes back to the front, and every 20 seconds while the Watch app is open, so a Watch app
  // opened after the last change has it within moments, whatever it missed
  useEffect(() => {
    if (!watchLinked) return undefined;
    const sub = AppState.addEventListener('change', (now) => { if (now === 'active') sendAgain(); });
    const id = setInterval(() => { if (watchStatus().reachable) sendAgain(); }, 20000);
    return () => { sub.remove(); clearInterval(id); };
  }, []);
}

/* The Calling screen (Calling.js): its calls (this session's, oldest first, as review.js readCall makes them, each
   with its number n; a new list with each call), how many it has had and how many were out, paused, muted, Try It
   Here, the court (for a call's doubt where it has none of its own), and its own Stop and Mute for the Watch's. */
export function useWatchCalling({ calls, total, outs, faults, paused, muted, demo, cal, lines, stop, mute }) {
  const ready = !!(cal && cal.ok);
  const remembered = !!(cal && cal.remembered);
  // the session: when this Calling screen came up
  const session = useRef(null);
  if (!session.current) session.current = new Date().toISOString();
  const all = Array.isArray(calls) ? calls : [];
  const count = Math.max(Number.isFinite(total) ? total : 0, all.length);
  // the Watch is sent the latest CALLS_KEPT, oldest first, numbered from the end: call n is the one before the next
  const list = useMemo(() => all.slice(-CALLS_KEPT).map((c) => callForWatch(c, cal)).filter(Boolean), [calls]); // eslint-disable-line react-hooks/exhaustive-deps
  const hint = !ready
    ? 'Turn your iPhone on its side, as it was when the court was set up.'
    : paused
      ? remembered ? 'Check the court’s lines on your iPhone.' : 'The iPhone moved. Check the court’s lines on it.'
      : '';
  useWatchPart('calling', { paused: !!paused || !ready, muted: !!muted, demo: !!demo, hint, lines: lines === 'doubles' ? 'doubles' : 'singles' });
  // the session stays when calling stops, so its calls can still be looked over on the wrist
  const key = `${session.current}:${count}:${list.length}:${demo ? 1 : 0}`;
  useEffect(() => {
    setPart('session', { session: session.current, demo: !!demo, calls: list, total: count, outs: Number.isFinite(outs) ? outs : list.filter((c) => c.verdict === 'out').length, faults: Number.isFinite(faults) ? faults : 0 });
    // every call of the session, as they are looked at from above, for the live link (which sends each once)
    setPart('all', { session: session.current, calls: all });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useWatchCommands({
    stop: () => { stop(); },
    mute: (command) => { mute(!!command.on); },
  });
}

/* A session deleted on the iPhone (src/sessions.js deleteSession), by when it began (milliseconds): where it is the one
   the Watch still shows after calling stopped, the Watch lets its calls go too, as it is before any session. */
export function forgetWatchSession(started) {
  const s = parts.session;
  if (s && !s.demo && sameSession(s.session, started)) {
    setPart('session', null);
    setPart('all', null);
  }
}

/* The match being played (src/core/match.js), or null: for the Watch's score page, with the iPhone's own point(side,
   by), undo() and let(by), which keep the score and announce it, as its Point, Undo and Let buttons do. Each answers
   nothing when done (let: { said }, what the chair says), or { ok: false, error } to say on the Watch why not. A
   command from the live link's second phone comes the same way, with `from: 'live'` (by 'live'; the Watch's are by
   'watch'). serve: { second, canLet }, what Calling knows of the serve to come (src/core/watch.js matchForWatch). The
   iPhone takes a let from any Watch and any second phone, whatever its build: one that has no Let never sends it. */
export function useWatchMatch(match, { point, undo, let: letServe } = {}, serve = null) {
  const second = !!(serve && serve.second);
  const canLet = !(serve && serve.canLet === false);
  const board = useMemo(() => matchForWatch(match, { second, canLet }), [match, second, canLet]);
  useWatchPart('match', board);
  // the match itself, for the live link: a new one with each point, so it is handed on as it is
  useEffect(() => { setPart('game', match || null); }, [match]);
  useEffect(() => () => setPart('game', null), []);
  const map = {};
  if (board && typeof point === 'function') {
    map.point = (command) => {
      const side = Number(command.player);
      if (side !== 0 && side !== 1) return { ok: false, error: 'Update Line Umpire on your iPhone.' };
      if (board.over) return { ok: false, error: 'The match is over.' };
      return point(side, command.from === 'live' ? 'live' : 'watch');
    };
  }
  if (board && typeof undo === 'function') {
    map.undo = () => (board.canUndo ? undo() : { ok: false, error: 'There’s no point to take back.' });
  }
  if (board && typeof letServe === 'function') {
    map.let = (command) => {
      if (board.over) return { ok: false, error: 'The match is over.' };
      return letServe(command.from === 'live' ? 'live' : 'watch');
    };
  }
  useWatchCommands(map);
}
