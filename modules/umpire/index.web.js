/* The umpire in a browser, for looking at the app and hearing it there: the same recordings, played one after another.
   A sentence recorded for the players only until the page is closed, and no Apple Watch but what tools/walk.mjs plays: window.umpireHeard(what it says), and what it was told
   last in window.umpireTold. */
import { heardOf } from '../../src/core/lines';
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
  for (const id of heardOf(call, (x) => !!CLIPS[x]).flat().flatMap((x, i) => (i ? [null, x] : [x]))) {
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
export const calls = (on, awake) => { if (typeof window !== 'undefined') window.umpireCalls = { on: !!on, awake: !!awake }; };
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
export const keepLine = async (id, uri) => { CLIPS[id] = uri; return true; };
export const forgetLines = (ids) => { for (const id of ids) delete CLIPS[id]; };
export const openWatch = async () => false;
// (one there is, for a walk that signs in: tools/walk.mjs)
export const passkey = async () => (typeof window !== 'undefined' && window.umpirePasskey ? { state: 'ready', credentialId: 'one' } : { state: 'cancelled' });
export const newPasskey = passkey;
export const cloudStands = () => 'none';
export const cloudKeep = () => false;
export const cloudRead = () => null;
export const onCloud = () => {};
export const live = (score) => { if (typeof window !== 'undefined') window.umpireLive = score; };
export const weatherHere = true;
const HOUR = 3600000;
export const places = async (words) => (/^x/i.test(words) ? null : /^zz/i.test(words) ? [] : [['Riverside Courts', 'Glasgow, Scotland', 55.87, -4.29], ['Riverside Park', 'Perth, Scotland', 56.39, -3.43], ['Riverside Drive', 'Dundee, Scotland', 56.45, -3.02]].map(([name, line, lat, lon]) => ({ name, line, lat, lon })));
export const weather = async (place, { from, to }) => Array.from({ length: (to - from) / HOUR }, (_, i) => ({ at: from + i * HOUR, c: 9.4 - i, kind: 'partlyCloudy', kmh: 14, day: true }));
export const units = () => ({ f: false, mph: true });
// a speaker to connect in a browser, and to take away again: src/ui/picker.js
let out = { outside: false, name: '' };
const listening = new Set();
export const speaker = () => out;
export const onSpeaker = (fn) => { listening.add(fn); return () => listening.delete(fn); };
export function connect() {
  out = out.outside ? { outside: false, name: '' } : { outside: true, name: 'Courtside Speaker' };
  for (const fn of listening) fn(out);
}
export const tell = (state) => { if (typeof window !== 'undefined') window.umpireTold = state; };
export const watch = () => ({ supported: true, paired: true, installed: true, reachable: true });
export function onHeard(fn) {
  if (typeof window !== 'undefined') window.umpireHeard = fn;
  return () => {};
}
// Apple's model on this iPhone, played in a browser by whoever looks at the app there (tools/walk.mjs): window.umpireWrites(what is asked) → its words
export const writesHere = () => (typeof window !== 'undefined' && window.umpireWrites ? 'ready' : 'none');
export const summarise = async (what) => { const text = await window.umpireWrites(what); return text ? { text } : { state: 'failed' }; };
export const summariseThere = async () => ({ state: 'failed' });
// no Apple Intelligence in a browser (preview.web.js says how it stands there)
export const appleStands = () => ({ state: 'none' });
export const appleWrites = async () => ({ state: 'failed' });
