/* The umpire in a browser, for looking at the app and hearing it there: the same recordings, played one after another.
   No Apple Watch, and no name's recording. */
import { CLIPS } from './clips.web';

const PAUSE = 280;
let audio = null;
let turn = 0;

export const have = (ids) => new Set(ids.filter((id) => CLIPS[id]));
export function hush() {
  turn++;
  if (audio) audio.pause();
  audio = null;
}
export async function say(call) {
  hush();
  const mine = turn;
  for (const id of call.flatMap((part, i) => (i ? [null, ...part] : part))) {
    if (mine !== turn) return true;
    if (!id) { await new Promise((ok) => setTimeout(ok, PAUSE)); continue; }
    const src = CLIPS[id];
    if (!src) continue;
    audio = new window.Audio(typeof src === 'string' ? src : src.uri || src);
    try {
      await audio.play();
      await new Promise((ok) => { audio.onended = ok; audio.onpause = ok; });
    } catch (e) { return false; }
  }
  return true;
}
export const keepSpeakerAwake = () => {};
export const route = () => ({ name: '', type: '' });
export const keepName = async () => false;
export const sendNames = () => {};
export const tell = () => {};
export const watch = () => ({ supported: true, paired: true, installed: true, reachable: true });
export const onHeard = () => () => {};
