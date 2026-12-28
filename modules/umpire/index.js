/* The umpire's voice on iPhone and its link with the Apple Watch, as the app calls them (ios/). A recording goes by its
   id (src/core/calls.js), a call is a list of sentences, each a list of recordings. index.web.js answers the same in a
   browser, for looking at the app and hearing it there. */
import { requireNativeModule } from 'expo';

const Native = requireNativeModule('Umpire');

export const have = (ids) => new Set(Native.have(ids));
export const say = (call) => Native.say(call).catch(() => false);
export const hush = () => { Native.hush().catch(() => {}); };
// Whether the Watch's calls are made here, locked or not; awake: there is a match to call.
export const calls = (on, awake) => { Native.calls(!!on, !!awake).catch(() => {}); };
// a recording's bytes, or a reel's music's ("music_25"), in base64; null when it isn't here
export const bytes = (id) => Native.bytes(id).catch(() => null);
// a sentence recorded whole for the players (src/core/lines.js), tidied and kept; and those no longer wanted let go of
export const keepLine = (id, uri) => Native.keepLine(id, uri).catch(() => false);
export const forgetLines = (ids) => { try { Native.forgetLines(ids); } catch (e) { /* they are only recorded over */ } };
// Umpire opened on Apple Watch, for a match set up here; false when it has to be opened by hand.
export const openWatch = () => Native.openWatch().catch(() => false);
// iPhone's own sheet for a passkey of the site: { state: 'ready' | 'cancelled' | 'failed', … } (ios/Passkey.swift)
export const passkey = (site, challenge) => Native.passkey(site, challenge).catch(() => ({ state: 'failed' }));
// A new passkey for the site, for somebody with no account yet: { state, credentialId, clientDataJSON, attestationObject }, from 1.4.0
export const newPasskey = (site, challenge, name, user) => (typeof Native.newPasskey === 'function' ? Native.newPasskey(site, challenge, name, user).catch(() => ({ state: 'failed' })) : Promise.resolve({ state: 'failed' }));
/* One's own iCloud (ios/Cloud.swift), from 1.4.0. cloudStands(): 'ready', 'maybe' (signed in, not yet heard from) or 'none'; cloudKeep(text): whether it fitted; cloudRead(): the text, or null;
   onCloud(fn): called as another iPhone of the same person's changes it */
const clouds = typeof Native.cloudRead === 'function';
export const cloudStands = () => { try { return clouds ? Native.cloudStands() : 'none'; } catch (e) { return 'none'; } };
export const cloudKeep = (text) => { try { return clouds && Native.cloudKeep(text); } catch (e) { return false; } };
export const cloudRead = () => { try { return clouds ? Native.cloudRead() : null; } catch (e) { return null; } };
export const onCloud = (fn) => { if (clouds) Native.addListener('onCloud', fn); };
/* The score on the Lock Screen and in the Dynamic Island (ios/Live.swift), from 1.4.0: shown as it is given, or put away with null */
const lives = typeof Native.live === 'function';
export const live = (score) => { if (lives) Native.live(score || null).catch(() => {}); };
// Places by name and the weather there (ios/Conditions.swift), from build 11: { name, line, lat, lon } and { at, c, kind, kmh, day }. null where Apple couldn't be reached
export const weatherHere = typeof Native.weather === 'function';
export const places = (words) => Native.places(words).catch(() => null);
export const weather = ({ lat, lon }, { from, to }) => Native.weather(lat, lon, from, to).catch(() => null);
export const units = () => { try { return Native.units(); } catch (e) { return {}; } };
// The speaker iPhone's sound goes to (ios/Speaker.swift), from 1.3.0: { outside, name }, outside when it isn't iPhone's own; null in a build before
const speakers = typeof Native.speaker === 'function';
export const speaker = () => { try { return speakers ? Native.speaker() : null; } catch (e) { return null; } };
export function onSpeaker(fn) {
  if (!speakers) return () => {};
  const sub = Native.addListener('onSpeaker', fn);
  return () => sub.remove();
}
/* Apple's model on this iPhone (ios/Teller.swift), from 1.4.0: 'ready', 'wait' or 'none', and what it writes, { text } or { state }. */
const summing = typeof Native.summarise === 'function';
export const writesHere = () => { try { return summing ? Native.writesHere() : 'none'; } catch (e) { return 'none'; } };
export const summarise = ({ rules, content }) => (summing ? Native.summarise(rules, content).catch(() => ({ state: 'failed' })) : Promise.resolve({ state: 'failed' }));
// The same asked of Apple's model on its servers, where a build has Apple's leave for it (appleStands().allowed), from 1.5.0: { text } or { state }.
const summingThere = typeof Native.summariseThere === 'function';
export const summariseThere = ({ rules, content }) => (summingThere ? Native.summariseThere(rules, content).catch(() => ({ state: 'failed' })) : Promise.resolve({ state: 'failed' }));
/* Apple's model on its servers (ios/Teller.swift), from 1.4.0. appleStands(): { state: 'ready' | 'limit' | 'wait' | 'none', until, allowed (whether this build has Apple's leave: from 1.5.0) };
   appleWrites({ rules, content, slots, tones, onText(all of it so far) }): { text } or { state } */
const telling = typeof Native.writeStory === 'function';
let asked = 0;
export const appleStands = () => { try { return telling ? Native.teller() : { state: 'none' }; } catch (e) { return { state: 'none' }; } };
export async function appleWrites({ rules, content, slots, tones, onText }) {
  if (!telling) return { state: 'failed' };
  const id = String(++asked);
  const sub = Native.addListener('onTold', (e) => { if (e.id === id) onText(e.text); });
  try { return await Native.writeStory(id, rules, content, slots, tones); } catch (e) { return { state: 'failed' }; } finally { sub.remove(); }
}
export const tell = (state) => Native.tell(state);
export const watch = () => Native.watch();

// fn(state) for each thing the Watch tells, and first for what it told before anyone was listening.
export function onHeard(fn) {
  const sub = Native.addListener('onHeard', fn);
  for (const state of Native.takeHeard()) fn(state);
  return () => sub.remove();
}
