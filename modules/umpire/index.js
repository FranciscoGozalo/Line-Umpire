/* The umpire's voice on iPhone and its link with the Apple Watch, as the app calls them (ios/). A recording goes by its
   id (src/core/calls.js), a call is a list of sentences, each a list of recordings. index.web.js answers the same in a
   browser, for looking at the app and hearing it there. */
import { requireNativeModule } from 'expo';

const Native = requireNativeModule('Umpire');

export const have = (ids) => new Set(Native.have(ids));
export const say = (call) => Native.say(call).catch(() => false);
export const hush = () => { Native.hush().catch(() => {}); };
export const keepSpeakerAwake = (on) => { Native.keepSpeakerAwake(!!on).catch(() => {}); };
export const route = () => Native.route();
export const keepName = (id, uri) => Native.keepName(id, uri).catch(() => false);
export const sendNames = (ids) => Native.sendNames(ids);
export const tell = (state) => Native.tell(state);
export const watch = () => Native.watch();

// fn(state) for each thing the Watch tells, and first for what it told before anyone was listening.
export function onHeard(fn) {
  const sub = Native.addListener('onHeard', fn);
  for (const state of Native.takeHeard()) fn(state);
  return () => sub.remove();
}
