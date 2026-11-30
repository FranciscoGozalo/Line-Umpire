/* Sharing the calls with a second phone, from the phone on the fence: the live link (src/core/live.js sets out the
   formats and the server's addresses; netlify/lib/live.mjs is the server). Share opens a link on the server; from
   then on this phone pushes its state whenever it changes, each call once, and takes what the second phone asked
   for (a point, Undo, a let) with each push, answering it through the same handlers as the Apple Watch's (src/watch.js
   answerCommand). Stop Sharing ends the link on the server.

   Calling never waits for any of it. The screens hand their parts to src/watch.js as they always have, which only
   tells this module that something changed; the state is made and sent here, a second after the last at most
   (src/core/live.js Pacer), with its fetch off the camera's path. Without internet nothing is lost: what wasn't sent
   is sent when the connection comes back (the latest state, and every call the server doesn't have yet), and the
   share says so meanwhile (phase 'offline').

   The share lasts while the app is open, whichever screen is up, and is remembered (in the Keychain where the build
   has it, src/secure.js) for half a day, so an app closed and opened again carries on with the same link. Nothing of
   it runs until Share is tapped.

     startSharing(), stopSharing(), resumeSharing() (App.js, as the app opens)
     useShare() → { phase, link, error }: phase 'off', 'starting', 'on', 'offline' (pushes are failing; it keeps
                  trying), 'failed' (the link couldn't be opened: error says why) or 'ended' (the server no longer
                  has it) */
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { LIMITS, LIVE_COMMANDS, LIVE_FORMAT, LIVE_ORIGIN, Pacer, callsToSend, idOk, keyOk, linkFor, liveState } from './core/live';
import { getSecret, setSecret } from './secure';
import { answerCommand, liveParts, onPartChange } from './watch';

const API = `${LIVE_ORIGIN}/api/live`;
const SECRET = 'live-link';
// the share is remembered on the iPhone; a browser (only ever the browser preview sharing) keeps nothing
const REMEMBERS = Platform.OS !== 'web';
const remember = (s) => { if (REMEMBERS) setSecret(SECRET, s ? JSON.stringify(s) : null).catch(() => {}); };
// a request that hasn't answered by then is given up on (and counts as a failure)
const TIMEOUT = 10000;
const NO_INTERNET = 'This phone can’t reach the internet. Calling carries on: try again once it’s connected.';

let share = null; // { id, key, link, at }
let status = { phase: 'off', link: null, error: null };
const listeners = new Set();
let pacer = new Pacer();
let timer = null;
let stopWatching = null;
let appSub = null;
// what the server has: the state (as JSON, without sentAt), and of which session up to which call
let sentState = null;
let server = { session: null, have: 0 };
// answers to the second phone's commands, waiting for the next push
let answers = [];

function setStatus(next) {
  status = { ...status, ...next };
  for (const fn of listeners) fn(status);
}

export function useShare() {
  const [now, setNow] = useState(status);
  useEffect(() => {
    listeners.add(setNow);
    setNow(status);
    return () => { listeners.delete(setNow); };
  }, []);
  return now;
}

// fetch, given up on after TIMEOUT
async function timed(url, options) {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const id = ctl ? setTimeout(() => ctl.abort(), TIMEOUT) : null;
  try {
    return await fetch(url, ctl ? { ...options, signal: ctl.signal } : options);
  } finally {
    if (id) clearTimeout(id);
  }
}

// An answer from the phone's handlers, in words for the second phone: "your iPhone" there is the phone on the fence.
const forFollower = (words) => String(words).replace(/\byour iPhone\b/g, 'the phone on the fence');

function schedule() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!share) return;
  // with a match on, a point may be waiting on the server: a heartbeat every second
  const wait = pacer.wait(Date.now(), !!liveParts().game);
  if (wait == null) return;
  timer = setTimeout(push, wait);
}

function begin(s, { quiet = false } = {}) {
  share = s;
  pacer = new Pacer();
  sentState = null;
  server = { session: null, have: 0 };
  answers = [];
  if (stopWatching) stopWatching();
  stopWatching = onPartChange(() => {
    pacer.changed(Date.now());
    schedule();
  });
  if (appSub) appSub.remove();
  // back in front: whatever was missed goes now (the iPhone pauses the app's timers while it is away)
  appSub = AppState.addEventListener('change', (now) => {
    if (now === 'active' && share) { pacer.changed(Date.now()); schedule(); }
  });
  setStatus({ phase: 'on', link: s.link, error: null, quiet });
  pacer.changed(Date.now());
  schedule();
}

function end(phase, error = null) {
  share = null;
  if (timer) clearTimeout(timer);
  timer = null;
  if (stopWatching) stopWatching();
  stopWatching = null;
  if (appSub) appSub.remove();
  appSub = null;
  answers = [];
  setStatus({ phase, link: null, error });
}

// One push: the state if it has changed, the calls the server doesn't have, the answers waiting; and what came back.
async function push() {
  timer = null;
  const s = share;
  if (!s) return;
  let ok = false;
  // everything in here, the state's making too, counts as this push: should any of it fail, it is tried again later
  try {
    const parts = liveParts();
    const state = liveState(parts);
    const stateKey = JSON.stringify(state);
    const session = state.session;
    const calls = callsToSend(parts.all && parts.all.session === session ? parts.all.calls : [], server.session === session ? server.have : 0);
    const sending = answers.slice(0, LIMITS.answers);
    const body = { v: LIVE_FORMAT, session };
    if (stateKey !== sentState) body.state = { ...state, sentAt: Date.now() };
    if (calls.length) body.calls = calls;
    if (sending.length) body.answers = sending;
    pacer.started(Date.now());
    const res = await timed(`${API}/${s.id}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${s.key}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (share !== s) return;
    // the server no longer has this link (stopped elsewhere, or idle for half a day): it can't be pushed to again
    if (res.status === 403 || res.status === 404 || res.status === 410) {
      remember(null);
      end(status.quiet ? 'off' : 'ended', 'This link has ended. Share again for a new one.');
      return;
    }
    const reply = await res.json().catch(() => null);
    if (res.ok && reply && reply.ok) {
      ok = true;
      if (body.state) sentState = stateKey;
      server = { session: reply.session, have: Number(reply.have) || 0 };
      answers = answers.slice(sending.length);
      // more calls than one push carries: the rest go next
      if (calls.length >= LIMITS.callsPerPush) pacer.changed(Date.now());
      if (status.phase !== 'on' || status.quiet) setStatus({ phase: 'on', error: null, quiet: false });
      for (const c of Array.isArray(reply.commands) ? reply.commands : []) take(c, s);
    }
  } catch (e) {
    // no connection, or no answer in time: tried again shortly
  } finally {
    if (share === s) {
      pacer.finished(Date.now(), ok);
      if (!ok && pacer.fails >= 2 && status.phase !== 'offline') setStatus({ phase: 'offline' });
      schedule();
    }
  }
}

/* A command from the second phone: a point, Undo or a let, done exactly as the Watch's is (src/watch.js answerCommand), and
   its answer sent with the next push, a moment later, once the screen has the point it gave. */
async function take(c, s) {
  if (!c || typeof c.id !== 'string' || !LIVE_COMMANDS.includes(c.action)) return;
  const command = { action: c.action, id: c.id, at: Date.now() - (Number(c.age) || 0), from: 'live', ...(c.action === 'point' ? { player: c.player } : null) };
  let payload = null;
  try {
    payload = await answerCommand(command);
  } catch (e) {
    payload = { ok: false, error: 'That didn’t work on the phone on the fence. Try again there.' };
  }
  if (share !== s) return;
  answers.push(payload
    ? { id: c.id, ok: !!payload.ok, ...(payload.ok || !payload.error ? null : { error: forFollower(payload.error) }) }
    : { id: c.id, ok: false, error: 'That reached the phone on the fence too late to count.' });
  pacer.changed(Date.now());
  schedule();
}

// Share: a link opened on the server, and pushing from then on. Does nothing while one is open or opening.
export async function startSharing() {
  if (share || status.phase === 'starting') return;
  setStatus({ phase: 'starting', error: null });
  try {
    const res = await timed(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ v: LIVE_FORMAT }) });
    const reply = await res.json().catch(() => ({}));
    if (!res.ok || !reply || !idOk(reply.id) || !keyOk(reply.key)) {
      setStatus({ phase: 'failed', error: (reply && reply.error) || 'The link couldn’t be opened. Try again in a moment.' });
      return;
    }
    const s = { id: reply.id, key: reply.key, link: typeof reply.link === 'string' && reply.link ? reply.link : linkFor(reply.id), at: Date.now() };
    begin(s);
    remember(s);
  } catch (e) {
    setStatus({ phase: 'failed', error: NO_INTERNET });
  }
}

// The link ended on the server, asked a few times should this phone be offline (else the server lets it go after
// 12 hours unheard).
function stopOnServer(s, tries = 0) {
  timed(`${API}/${s.id}`, { method: 'DELETE', headers: { authorization: `Bearer ${s.key}` } })
    .then((res) => { if (res.status >= 500 && tries < 3) throw new Error('again'); })
    .catch(() => { if (tries < 3) setTimeout(() => stopOnServer(s, tries + 1), [2000, 6000, 20000][tries]); });
}

export function stopSharing() {
  const s = share;
  end('off');
  remember(null);
  if (s) stopOnServer(s);
}

// A failed or ended share's words put away (the sheet opened again starts afresh).
export function forgetShareProblem() {
  if (!share && (status.phase === 'failed' || status.phase === 'ended')) setStatus({ phase: 'off', error: null });
}

// As the app opens: a link shared in the last half day carries on (the first push says whether the server still has
// it; if not, it ends without a word).
export async function resumeSharing() {
  if (share || !REMEMBERS) return;
  let s = null;
  try {
    s = JSON.parse((await getSecret(SECRET)) || 'null');
  } catch (e) {
    s = null;
  }
  if (!s || !idOk(s.id) || !keyOk(s.key) || !(Date.now() - Number(s.at) < LIMITS.idle)) return;
  if (share) return;
  begin({ id: s.id, key: s.key, link: typeof s.link === 'string' ? s.link : linkFor(s.id), at: s.at }, { quiet: true });
}
