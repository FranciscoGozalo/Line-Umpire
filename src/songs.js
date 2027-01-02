/* The songs composed on this iPhone for its reels (core/songs.js): asked of ElevenLabs with the key kept in Settings
   (src/elevenlabs.js), and kept in Documents. One that nobody kept stays with its match, so that one style can be tried
   against another, until another of its style is composed for it or a few have come after it.

   songs.json: { all: [{ id, style, seconds, match (the match's id it was composed for), label (who played, and when), kept }] },
   the latest first. */
import { Directory, File, Paths } from 'expo-file-system';
import { mp3Seconds } from './core/phrases';
import { mp3Length } from './core/songs';
import { compose as ask } from './elevenlabs';
import { previewKeys, previewScreen } from './preview';
import { fileStore } from './store';

const SPARE = 12; // songs that stay without being kept: two genres' worth of trying, for a match
const index = fileStore('songs.json');
const folder = () => new Directory(Paths.document, '.songs');
const fileOf = (song) => new File(folder(), `${song.id}.mp3`);
const SAMPLE = [{ id: 's1', style: 'garage', seconds: 30, label: 'Morag v Sam, Sun 20 Dec', kept: true }, { id: 's2', style: 'afrohouse', seconds: 40, label: 'Morag & Ewan v Priya & Callum, Wed 16 Dec', kept: true }];

const all = () => (previewScreen ? (previewKeys ? SAMPLE : []) : Array.isArray(index.read().all) ? index.read().all : []);
const write = (list) => { if (!previewScreen) index.write({ all: list }); };

export const keptSongs = () => all().filter((s) => s.kept);
export const songById = (id) => all().find((s) => s.id === id) || null;
// The one composed last in this style for this match, kept or not.
export const songFor = (match, style) => all().find((s) => s.match === match && s.style === style) || null;
export function songData(song) {
  try { return fileOf(song).base64Sync(); } catch (e) { return null; }
}

function forget(song) {
  try { fileOf(song).delete(); } catch (e) { /* gone already */ }
}
/* Composes one: { state: 'ready', song }, or { state } with what stopped it (elevenlabs.js compose, or 'full'). Asked for again
   while it is being composed, it is the same one: whoever paid for a song and left the page finds it there. score: what the reel
   it is for asks of its music, moment by moment (core/soundtrack.js). */
const now = new Map();
export const composing = (match, style) => now.has(`${match} ${style}`);
export const composingAny = () => now.size > 0;
export function composeSong(style, seconds, about, score = null) {
  const at = `${about.match} ${style}`;
  if (!now.has(at)) now.set(at, make(style, seconds, about, score).finally(() => now.delete(at)));
  return now.get(at);
}
async function make(style, seconds, { match, label }, score) {
  const { state, data } = await ask(style, seconds, score);
  if (state !== 'ready') return { state };
  const long = mp3Length(data) || mp3Seconds(data.length);
  if (long < 5) return { state: 'failed' };
  const song = { id: String(Date.now()), style, seconds: Math.round(long), match, label, kept: false };
  try {
    const dir = folder();
    if (!dir.exists) dir.create({ intermediates: true });
    const f = fileOf(song);
    f.create();
    f.writeSync(data);
  } catch (e) {
    forget(song);
    return { state: 'full' };
  }
  // of those nobody kept, the one it takes the place of goes, and any but the latest few
  const spare = all().filter((s) => !s.kept);
  const go = new Set(spare.filter((s, i) => (s.match === match && s.style === style) || i >= SPARE - 1));
  go.forEach(forget);
  write([song, ...all().filter((s) => !go.has(s))]);
  return { state: 'ready', song };
}
export function keepSong(id, kept) {
  write(all().map((s) => (s.id === id ? { ...s, kept } : s)));
}
export function removeSong(id) {
  const song = songById(id);
  if (song) forget(song);
  write(all().filter((s) => s.id !== id));
}
