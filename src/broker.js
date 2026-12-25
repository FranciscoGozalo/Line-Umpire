/* Your groups in The Tennis Broker, so that who's playing can be picked from them (Francisco, 25 December 2026). Signed in
   with the passkey of the account made there, this iPhone asks its server for one thing: the names of the players in the
   groups that account runs or plays in. They are kept here, so they are there with no signal, and asked for again as Who's
   Playing? opens. Nothing is sent: no match, no score, nothing Apple Watch measured.

   useBroker() answers { signedIn, name, groups, source, busy, trouble }: name is the account's; source which group Who's
   Playing? shows, or null for the players kept here; busy 'in' or 'groups'; trouble what stopped it (TROUBLE). */
import { useSyncExternalStore } from 'react';
import { fetch } from 'expo/fetch';
import { passkey } from '../modules/umpire';
import { readGroups } from './core/groups';
import { previewed } from './preview';
import { getSecret, setSecret } from './secure';
import { fileStore } from './store';

const SERVER = 'https://the-tennis-broker.netlify.app/.netlify/functions/account';
const TOKEN = 'broker';
const WAIT = 20000;
const FRESH = 60 * 1000;

export const TROUBLE = {
  offline: 'The Tennis Broker couldn’t be reached. Try again in a moment.',
  unknown: 'That passkey isn’t for an account in The Tennis Broker. Choose another, or make an account there first.',
  failed: 'The passkey couldn’t be used. Try again.',
  ended: 'Your sign-in has ended. Sign in again to update your groups.',
};

const kept = fileStore('groups.json');
const read = () => {
  const k = previewed ? previewed.broker || {} : kept.read();
  const groups = readGroups(k.groups);
  return { signedIn: k.signedIn === true, name: typeof k.name === 'string' ? k.name : null, groups, source: groups.some((g) => g.ref === k.source) ? k.source : null, at: Number(k.at) || 0, busy: null, trouble: (previewed && k.trouble) || null };
};
let state = read();
const listeners = new Set();
function set(patch) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}
function keep() {
  const { signedIn, name, groups, source, at } = state;
  if (!previewed) kept.write({ signedIn, name, groups, source, at });
}
export const useBroker = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => state, () => state);

// { status, body }, status 0 where there is no answer
async function ask(action, body = {}, token = null) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), WAIT);
  try {
    const res = await fetch(SERVER, {
      method: 'POST', signal: ctl.signal, body: JSON.stringify({ action, ...body }),
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    return { status: res.status, body: await res.json() };
  } catch (e) {
    return { status: 0, body: {} };
  } finally { clearTimeout(timer); }
}

/* The passkey sheet, then the groups. Answers whether it is signed in; cancelled, it is as it was. */
export async function signIn() {
  if (state.busy) return false;
  set({ busy: 'in', trouble: null });
  const stop = (trouble) => { set({ busy: null, trouble }); return false; };
  const asked = await ask('login-options');
  if (asked.status !== 200) return stop('offline');
  const { challengeId, publicKey } = asked.body;
  const { state: how, credentialId, clientDataJSON, authenticatorData, signature } = await passkey(publicKey.rpId, publicKey.challenge);
  if (how !== 'ready') return stop(how === 'cancelled' ? null : 'failed');
  const { status, body } = await ask('login-verify', { challengeId, credentialId, response: { clientDataJSON, authenticatorData, signature } });
  if (status !== 200 || !body.sessionToken) return stop({ 0: 'offline', 404: 'unknown' }[status] || (status >= 500 ? 'offline' : 'failed'));
  if (!(await setSecret(TOKEN, body.sessionToken))) return stop('failed');
  set({ signedIn: true, busy: null, at: 0 });
  keep();
  await refresh();
  // the first of them is what Who's Playing? shows
  if (!state.source && state.groups.length) show(state.groups[0].ref);
  return true;
}

/* The groups as they are now. What is here stays when they can't be had; soon: not again within a minute. */
export async function refresh(soon = false) {
  if (previewed || !state.signedIn || state.busy || (soon && Date.now() - state.at < FRESH)) return;
  const token = await getSecret(TOKEN);
  if (!token) return ended();
  set({ busy: 'groups' });
  const { status, body } = await ask('group-names', {}, token);
  // signed out meanwhile
  if (!state.signedIn) return;
  if (status === 401) return ended();
  if (status !== 200 || !Array.isArray(body.groups)) { set({ busy: null, trouble: state.at ? null : 'offline' }); return; }
  const groups = readGroups(body.groups);
  set({ busy: null, trouble: null, at: Date.now(), name: typeof body.name === 'string' ? body.name : state.name, groups, source: groups.some((g) => g.ref === state.source) ? state.source : null });
  keep();
}
// The sign-in is over: the groups stay to be picked from, and Settings offers it again.
function ended() {
  setSecret(TOKEN, null);
  set({ signedIn: false, busy: null, trouble: 'ended' });
  keep();
}

// ref: a group's, or null for the players kept here
export function show(ref) {
  set({ source: ref });
  keep();
}

/* Its groups leave this iPhone; whoever was picked from them stays among the players. The server is told, so that this
   sign-in is good for nothing afterwards, and isn't waited for. */
export async function signOut() {
  const token = await getSecret(TOKEN);
  await setSecret(TOKEN, null);
  set({ signedIn: false, name: null, groups: [], source: null, at: 0, busy: null, trouble: null });
  keep();
  if (token) ask('sign-out', {}, token);
}
