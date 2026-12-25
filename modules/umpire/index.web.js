/* The umpire in a browser, for looking at the app and hearing it there: the same recordings, played one after another.
   No Apple Watch, and no name's recording. */
import { CLIPS } from './clips.web';

// a reel is looked at without its music in a browser
const MUSIC = {};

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
export const board = () => {};
export async function bytes(id) {
  const src = id.startsWith('music_') ? MUSIC[id] : CLIPS[id];
  if (!src) return null;
  try {
    const data = new Uint8Array(await (await fetch(typeof src === 'string' ? src : src.uri || src)).arrayBuffer());
    let out = '';
    for (let i = 0; i < data.length; i += 0x8000) out += String.fromCharCode(...data.subarray(i, i + 0x8000));
    return window.btoa(out);
  } catch (e) { return null; }
}
export const keepName = async () => false;
export const openWatch = async () => false;
export const passkey = async () => ({ state: 'cancelled' });
export const tell = () => {};
export const watch = () => ({ supported: true, paired: true, installed: true, reachable: true });
export const onHeard = () => () => {};
