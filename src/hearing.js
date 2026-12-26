/* What is being heard on iPhone, one thing at a time, whichever page started it: Hear the Umpire, or a player's name. iPhone says when
   a call begins and never when it is over (modules/umpire), so it is over once its recordings have had their time.
   useHearing() answers { id, ms (how long it lasts, 0 until that is known) }, or null; it is drawn by ui/hear.js. */
import { useSyncExternalStore } from 'react';
import { bytes, have, hush, say } from '../modules/umpire';
import { takes } from './core/calls';
import { soundSeconds } from './core/sound';
import { previewHearing } from './preview';

const PAUSE = 280; // between two sentences, as Voice.swift has it
const SPARE = 120; // the last of it is heard before its button goes back
const LONG = 3000; // for a recording whose length can't be told

let now = previewHearing ? { id: previewHearing, ms: 20000 } : null;
let over = null;
const listeners = new Set();
const set = (next) => { now = next; for (const fn of listeners) fn(); };
export const useHearing = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => now, () => now);

// each time another take, as in a match
const pick = takes((id) => have([id]).size === 1);

export function stopHearing() {
  if (!now) return;
  clearTimeout(over);
  set(null);
  hush();
}

// call: its sentences, each a list of recordings. What was being heard stops, and that is all where it was this.
export async function hear(id, call) {
  const same = now && now.id === id;
  stopHearing();
  if (same) return;
  const mine = { id, ms: 0 };
  set(mine);
  const said = call.filter((l) => l.length).map((l) => l.map(pick));
  const all = await Promise.all(said.flat().map((r) => bytes(r).then(soundSeconds)));
  if (now !== mine) return;
  const ms = all.length && all.every(Boolean) ? Math.round(all.reduce((n, x) => n + x, 0) * 1000) + PAUSE * (said.length - 1) : LONG;
  const playing = { id, ms };
  set(playing);
  over = setTimeout(() => { if (now === playing) set(null); }, ms + SPARE);
  if (!(await say(said)) && now === playing) stopHearing();
}
