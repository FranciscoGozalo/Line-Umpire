/* One's own account of The Tennis Umpire (Francisco, 27 December 2026: "Matches should be kept in server like the tennis broker data is";
   "Accounts should be separate"): a first name and a passkey, made and used in iPhone's own sheet. Signed in, every finished match goes to it
   by itself and comes back from it, to a new iPhone and to the website; one deleted on either side goes on both (core/sync.js). What Apple
   Watch measured stays here. A match can be sent as a link, and one being played followed as it goes, from its own link too.

   useAccount() answers { signedIn, name, busy, trouble, at, links, live }: busy 'in', 'new', 'sync', 'link' or 'leave'; trouble what stopped it, in
   words, or null; welcomed whether the app's first screen has been answered (screens/Welcome.js); at when the matches were last the same on both sides; links the matches that have one, by id; live the id of the match
   being followed, or null. */
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { fetch } from 'expo/fetch';
import { newPasskey, passkey } from '../modules/umpire';
import { SITE } from './core/brand';
import { isOver } from './core/match';
import { AT_ONCE, bare, sentOf, takeFrom, toSend } from './core/sync';
import { previewAnswered, previewed } from './preview';
import { liveWords } from './followed';
import { getSecret, setSecret } from './secure';
import { fileStore } from './store';
import { listen, stateNow, takeMatches } from './umpire';

const TOKEN = 'umpire-account';
const WAIT = 20000;
const SOON = 60 * 1000; // coming back to the app within it, the matches aren't asked for again
const SETTLE = 1500; // after a change, so that several go together
const EACH = 1500; // between one point sent to whoever is following and the next

const OFFLINE = 'Umpire’s server couldn’t be reached. Try again in a moment.';
const UNUSED = 'The passkey couldn’t be used. Try again.';
const ENDED = 'Your sign-in has ended. Sign in again, and your matches are kept with your account from there on.';

const kept = fileStore('account.json'); // { signedIn, welcomed, name, rev, had, links, live, at }
const read = () => {
  const k = previewed ? previewed.account || {} : kept.read();
  return { signedIn: k.signedIn === true, welcomed: previewAnswered || k.welcomed === true || k.signedIn === true, name: typeof k.name === 'string' ? k.name : null, rev: Number(k.rev) || 0, had: k.had || {}, links: k.links || {}, live: k.live || null, at: Number(k.at) || 0, busy: null, trouble: (previewed && k.trouble) || null };
};
let state = read();
const listeners = new Set();
function set(patch) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}
function keep() {
  const { signedIn, welcomed, name, rev, had, links, live, at } = state;
  if (!previewed) kept.write({ signedIn, welcomed, name, rev, had, links, live, at });
}
export const useAccount = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => state, () => state);

export const addressOf = (token) => `${SITE}/m/${token}`;

// { status, body }, status 0 where there is no answer
async function ask(method, path, body, token) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), WAIT);
  try {
    const res = await fetch(`${SITE}/api/${path}`, {
      method, signal: ctl.signal, ...(body ? { body: JSON.stringify(body) } : null),
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    return { status: res.status, body: await res.json() };
  } catch (e) {
    return { status: 0, body: {} };
  } finally { clearTimeout(timer); }
}
const why = ({ status, body }) => (status === 0 || status >= 500 || typeof body.error !== 'string' ? OFFLINE : body.error);

/* ---------- in and out ---------- */

// Not Now, on the app's first screen: on without an account, and not asked again.
export function skip() { set({ welcomed: true, trouble: null }); keep(); }

async function opened(got) {
  if (got.status !== 200 || !got.body.token) { set({ busy: null, trouble: why(got) }); return false; }
  if (!(await setSecret(TOKEN, got.body.token))) { set({ busy: null, trouble: UNUSED }); return false; }
  set({ signedIn: true, welcomed: true, name: got.body.name, busy: null, trouble: null, rev: 0, had: {}, links: {}, live: null, at: 0 });
  keep();
  sync();
  return true;
}
// Answers whether it is signed in. Cancelled in iPhone's sheet, everything is as it was.
export async function signIn() {
  if (state.busy) return false;
  set({ busy: 'in', trouble: null });
  const asked = await ask('POST', 'passkey', {});
  if (asked.status !== 200) { set({ busy: null, trouble: why(asked) }); return false; }
  const { state: how, credentialId, ...response } = await passkey(asked.body.rpId, asked.body.challenge);
  if (how !== 'ready') { set({ busy: null, trouble: how === 'cancelled' ? null : UNUSED }); return false; }
  return opened(await ask('POST', 'sign-in', { app: true, passkey: { id: credentialId, rawId: credentialId, type: 'public-key', clientExtensionResults: {}, response } }));
}
export async function join(name) {
  if (state.busy) return false;
  set({ busy: 'new', trouble: null });
  const asked = await ask('POST', 'passkey', { new: true, name });
  if (asked.status !== 200) { set({ busy: null, trouble: why(asked) }); return false; }
  const { rp, challenge, user } = asked.body;
  const { state: how, credentialId, ...response } = await newPasskey(rp.id, challenge, user.name, user.id);
  if (how !== 'ready') { set({ busy: null, trouble: how === 'cancelled' ? null : UNUSED }); return false; }
  return opened(await ask('POST', 'join', { app: true, name, passkey: { id: credentialId, rawId: credentialId, type: 'public-key', clientExtensionResults: {}, response } }));
}
// by choice, it is back to the app's first screen (App.js); ended by the server, nobody is taken from what they were doing
const out = (trouble = null) => { setSecret(TOKEN, null); set({ signedIn: false, welcomed: !!trouble, name: null, rev: 0, had: {}, links: {}, live: null, at: 0, busy: null, trouble }); keep(); };
export async function signOut() {
  const token = await getSecret(TOKEN);
  out();
  if (token) ask('POST', 'sign-out', {}, token);
}
// The account, its matches there and every link to them, for good. Those on this iPhone stay. Answers whether it is done.
export async function leave() {
  if (state.busy) return false;
  set({ busy: 'leave', trouble: null });
  const got = await ask('DELETE', 'me', {}, await getSecret(TOKEN));
  if (got.status !== 200 && got.status !== 401) { set({ busy: null, trouble: why(got) }); return false; }
  out();
  return true;
}

/* ---------- the matches ---------- */

const here = () => { const { matches, gone } = stateNow(); return { matches, gone, had: state.had }; };
let running = false;
let again = false;
export async function sync() {
  if (previewed || !state.signedIn) return;
  if (running) { again = true; return; }
  running = true;
  const token = await getSecret(TOKEN);
  const stop = (got) => { if (!state.signedIn) return true; if (got.status === 401) { out(ENDED); return true; } if (got.status !== 200) { set({ trouble: got.status === 413 ? why(got) : null }); return true; } return false; };
  try {
    if (!token) { out(ENDED); return; }
    const got = await ask('GET', `matches?since=${state.rev}`, null, token);
    if (stop(got) || !Array.isArray(got.body.matches)) return;
    const next = takeFrom(here(), got.body);
    const links = { ...state.links };
    for (const m of got.body.matches) { if (m.link) links[m.id] = m.link; else if (m.id !== state.live) delete links[m.id]; }
    for (const id of got.body.gone || []) delete links[id];
    state = { ...state, had: next.had, rev: got.body.rev, name: got.body.name || state.name, links };
    takeMatches(next);
    const all = toSend(here());
    for (let i = 0; i < Math.max(all.matches.length, all.gone.length ? 1 : 0); i += AT_ONCE) {
      const some = { matches: all.matches.slice(i, i + AT_ONCE), gone: i ? [] : all.gone.slice(0, 1000) };
      const sent = await ask('PUT', 'matches', some, token);
      if (stop(sent)) return;
      state = { ...state, had: sentOf(state.had, some) };
    }
    set({ at: Date.now(), trouble: null });
  } finally {
    running = false;
    if (state.signedIn) keep();
    for (const fn of listeners) fn();
    if (again) { again = false; sync(); }
  }
}

/* ---------- a link ---------- */

/* A match's link: made the first time it is asked for, the same from then on. initials: whether the page names whoever played by theirs
   alone. Answers its address, or null, with trouble saying why. A match being played has one too (follow). */
export async function linkTo(id, names = 'initial') {
  if (state.busy) return null;
  set({ busy: 'link', trouble: null });
  await sync();
  const got = await ask('POST', 'links', { match: id, names, initials: names === 'initials' }, await getSecret(TOKEN));
  if (got.status === 401) { out(ENDED); return null; }
  if (got.status !== 200 || !got.body.link) { set({ busy: null, trouble: why(got) }); return null; }
  set({ busy: null, links: { ...state.links, [id]: got.body.link } });
  keep();
  return addressOf(got.body.link);
}
export async function unlink(id) {
  if (state.busy) return false;
  set({ busy: 'link', trouble: null });
  const got = await ask('DELETE', 'links', { match: id }, await getSecret(TOKEN));
  if (got.status !== 200) { set({ busy: null, trouble: why(got) }); return false; }
  const { [id]: gone, ...links } = state.links;
  set({ busy: null, links, live: state.live === id ? null : state.live });
  keep();
  return true;
}

/* The match being played, sent on as it goes to whoever has its link: each point as it is scored, the last of those scored together, for as
   long as it lasts, and with it what Apple's model has written of the last game. Over, it is one of the finished ones, and its link shows it from then on. */
export async function follow(names = 'initial') {
  const playing = () => { const { match } = stateNow(); return match && !isOver(match) ? match : null; };
  if (!playing() || state.busy) return null;
  set({ busy: 'link', trouble: null });
  // one with a link that ended with no signal goes first: following another, the server lets go of a match still being played, and of its link
  if (toSend(here()).matches.some((m) => state.links[m.id])) await sync();
  const match = playing();
  if (!match) { set({ busy: null }); return null; }
  const words = liveWords(match, tellFollowing);
  const sent = await ask('PUT', 'live', { match: bare(match), words }, await getSecret(TOKEN));
  if (sent.status === 401) { out(ENDED); return null; }
  if (sent.status !== 200) { set({ busy: null, trouble: why(sent) }); return null; }
  told = [match, words];
  set({ busy: null, live: match.id });
  keep();
  return linkTo(match.id, names);
}
let told = []; // the match as those following have it, and what Apple's model has written of it (followed.js)
let telling = false;
let wait = null;
async function tellFollowing() {
  clearTimeout(wait);
  const { match } = stateNow();
  if (telling || !state.live || !match || match.id !== state.live) return;
  const words = liveWords(match, tellFollowing);
  if (match === told[0] && words === told[1]) return;
  telling = true;
  const got = await ask('PUT', 'live', { match: bare(match), words }, await getSecret(TOKEN));
  telling = false;
  if (got.status === 200) told = [match, words];
  if (got.status === 401) { out(ENDED); return; }
  // with no signal it is tried again, for as long as there is anything new to say
  wait = setTimeout(tellFollowing, got.status === 200 ? EACH : 5000);
}

let seen = stateNow().matches;
let settle = null;
if (!previewed) {
  listen(() => {
    const { match, matches, gone } = stateNow();
    if (state.live) {
      if (match && match.id === state.live) tellFollowing();
      else {
        // over: kept with the others, whose link it now is; or let go of without a point, and then there is nothing to follow
        const id = state.live;
        set({ live: null });
        keep();
        if (!matches.some((m) => m.id === id) && state.signedIn) getSecret(TOKEN).then((token) => ask('PUT', 'matches', { matches: [], gone: [id] }, token));
      }
    }
    if (matches === seen || !state.signedIn) { seen = matches; return; }
    seen = matches;
    clearTimeout(settle);
    if (toSend({ matches, gone, had: state.had }).matches.length || gone.some((id) => id in state.had)) settle = setTimeout(sync, SETTLE);
  });
  sync();
  AppState.addEventListener('change', (now) => { if (now === 'active' && Date.now() - state.at > SOON) sync(); });
}
