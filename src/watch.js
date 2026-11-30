/* The Apple Watch, from the iPhone's side: what the app is doing goes to the Watch app (targets/watch) whenever it
   changes, and what's tapped there is done here. The formats are src/core/watch.js's; the link is
   modules/watch-link. On a build without the link (0.2.0, which JavaScript updates also reach) and in the browser
   preview, every hook here is still called the same way and does nothing.

   Who gives what:
     App.js       useWatchPhone: whether a court is set, and Start Calling from the wrist
     Calling.js   useWatchCalling: the session's calls, paused or muted, and Mute and Stop from the wrist
     scoring      useWatchMatch(state, { point, undo }): the match (src/core/score.js's state) for the Watch's score
                  page, and its Point and Undo buttons; point(0 or 1) and undo() are the iPhone's own, which keep the
                  score and announce it. A screen that scores a match calls it, nothing else is needed */
import { useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';
import { onWatchCommand, replyToWatch, sendWatchState, takeWatchCommands, watchLinked, watchStatus } from '../modules/watch-link';
import { CALLS_KEPT, callForWatch, matchForWatch, watchState } from './core/watch';

// ---------- the state ----------

const parts = { app: null, calling: null, session: null, match: null };
let timer = null;
let sent = '';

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
};

async function act(command) {
  if (!command || typeof command.action !== 'string') return;
  // one the Watch has already given up on (its answer comes within 15 seconds) mustn't happen late
  if (command.id && Number(command.at) && Date.now() - Number(command.at) > 14000) return;
  const answer = (payload) => replyToWatch(command.id, payload);
  const list = handlers.get(command.action);
  const handle = list && list[list.length - 1];
  if (!handle) {
    answer({ ok: false, error: NOT_NOW[command.action] || 'Update Line Umpire on your iPhone.' });
    return;
  }
  try {
    const result = await handle.current(command);
    answer(result && typeof result === 'object' ? { ok: true, ...result } : { ok: true });
  } catch (e) {
    answer({ ok: false, error: 'That didn’t work on your iPhone. Try again there.' });
  }
}

function listen() {
  if (listening || !watchLinked) return;
  listening = onWatchCommand(act);
  takeWatchCommands().forEach(act);
}

/* Handlers for commands from the Watch while the screen is up: { action: (command) => answer }. An answer is
   nothing (done), or { ok: false, error } to say on the Watch why not. The latest handlers are always the ones used. */
function useWatchCommands(map) {
  const latest = useRef(map);
  latest.current = map;
  const actions = Object.keys(map).filter((k) => typeof map[k] === 'function').sort().join(',');
  useEffect(() => {
    if (!watchLinked || !actions) return undefined;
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

/* The Calling screen (Calling.js): its calls (newest first, as it lists them), paused, muted, Try It Here, the court
   (for each call's doubt), and its own Stop and Mute for the Watch's. */
export function useWatchCalling({ calls, paused, muted, demo, cal, lines, stop, mute }) {
  const ready = !!(cal && cal.ok);
  const remembered = !!(cal && cal.remembered);
  // this session's calls: those Calling lists are its latest 30, newest first; the Watch is sent the latest
  // CALLS_KEPT, oldest first, counted from the start
  const session = useRef(null);
  if (!session.current) session.current = { id: new Date().toISOString(), seen: new WeakSet(), list: [], total: 0, outs: 0 };
  const list = useMemo(() => {
    const s = session.current;
    const fresh = [];
    for (const c of calls || []) {
      if (!c || typeof c !== 'object' || s.seen.has(c)) break;
      fresh.push(c);
    }
    for (let i = fresh.length - 1; i >= 0; i--) {
      s.seen.add(fresh[i]);
      const call = callForWatch(fresh[i], cal);
      if (!call) continue;
      s.list.push(call);
      s.total += 1;
      if (call.verdict === 'out') s.outs += 1;
    }
    if (s.list.length > CALLS_KEPT) s.list.splice(0, s.list.length - CALLS_KEPT);
    return s.list.slice();
  }, [calls]); // eslint-disable-line react-hooks/exhaustive-deps
  const hint = !ready
    ? 'Turn your iPhone on its side, as it was when the court was marked.'
    : paused
      ? remembered ? 'Check the court’s lines on your iPhone.' : 'The iPhone moved. Check the court’s lines on it.'
      : '';
  useWatchPart('calling', { paused: !!paused || !ready, muted: !!muted, demo: !!demo, hint, lines: lines === 'doubles' ? 'doubles' : 'singles' });
  // the session stays when calling stops, so its calls can still be looked over on the wrist
  const s = session.current;
  const key = `${s.id}:${s.total}:${demo ? 1 : 0}`;
  useEffect(() => {
    setPart('session', { session: s.id, demo: !!demo, calls: list, total: s.total, outs: s.outs });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useWatchCommands({
    stop: () => { stop(); },
    mute: (command) => { mute(!!command.on); },
  });
}

/* A match being scored (src/core/score.js's state, or null), for the Watch's score page, with the iPhone's own
   point(player) and undo(), which keep the score and announce it. */
export function useWatchMatch(state, { point, undo } = {}) {
  const match = useMemo(() => matchForWatch(state), [state]);
  useWatchPart('match', match);
  const map = {};
  if (match && typeof point === 'function') {
    map.point = (command) => {
      const player = Number(command.player);
      if (player !== 0 && player !== 1) return { ok: false, error: 'Update Line Umpire on your iPhone.' };
      if (match.over) return { ok: false, error: 'The match is over.' };
      return point(player);
    };
  }
  if (match && typeof undo === 'function') {
    map.undo = () => (match.canUndo ? undo() : { ok: false, error: 'There’s no point to take back.' });
  }
  useWatchCommands(map);
}
