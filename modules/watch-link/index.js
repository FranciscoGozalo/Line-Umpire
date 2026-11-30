/* The iPhone's side of the Apple Watch app (targets/watch), as the app's JavaScript sees it: WatchConnectivity, in
   ios/WatchLinkModule.swift. Builds from 0.3.0 have it. On 0.2.0, which JavaScript updates also reach, and in the
   browser preview there is no such module (requireOptionalNativeModule answers null), and everything here does
   nothing. The state and the commands are set out in src/core/watch.js. */
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

const Native = Platform.OS === 'ios' ? requireOptionalNativeModule('WatchLink') : null;

function supported() {
  try {
    return !!Native && typeof Native.isSupported === 'function' && !!Native.isSupported();
  } catch (e) {
    return false;
  }
}

// Whether this iPhone can talk to a Watch app at all.
export const watchLinked = supported();

// The state for the Watch: plain values (strings, numbers, true and false, lists and objects of them).
export function sendWatchState(state) {
  if (!watchLinked) return;
  try { Native.setState(state); } catch (e) { /* the Watch keeps what it had */ }
}

// What was tapped on the Watch before anyone was listening (the app woken by the Watch).
export function takeWatchCommands() {
  if (!watchLinked) return [];
  try { return Native.takeCommands() || []; } catch (e) { return []; }
}

// listener(command) for each command from the Watch: { action, at, id, ... } (src/core/watch.js).
export function onWatchCommand(listener) {
  if (!watchLinked) return { remove() {} };
  return Native.addListener('onCommand', listener);
}

// The answer to a command the Watch waits on (its id): { ok: true } or { ok: false, error }.
export function replyToWatch(id, payload) {
  if (!watchLinked || !id) return;
  try { Native.reply(String(id), payload || {}); } catch (e) { /* the module answers for us after 15 seconds */ }
}

// { supported, activated, paired, installed, reachable }.
export function watchStatus() {
  if (!watchLinked) return { supported: false };
  try { return Native.status() || { supported: false }; } catch (e) { return { supported: false }; }
}
