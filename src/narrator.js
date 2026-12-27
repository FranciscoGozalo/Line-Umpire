/* A reel's narrator on this iPhone: the words, and their recordings.

   The words are one telling of the match over the pages ticked: written by Apple's model, or by Claude with one's own key, as the
   reel is made or when it is asked for, and kept with the match; or the app's own (core/telling.js), where neither can be had or it is
   chosen. Where the one chosen can't write it the reel isn't made with others in their place without a word: it says so. The recordings are The Tennis Broker's,
   made by ElevenLabs as the reel is made (Francisco, 25 December 2026: "The narrator should be sent to elevenlabs to generate
   on the fly like the reels in the tennis broker app"), each once: they are kept here by their words. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Directory, File, Paths } from 'expo-file-system';
import { fetch } from 'expo/fetch';
import { appleStands, appleWrites } from '../modules/umpire';
import { MODELS, askFor, askedPlainly, readPasted, tellable, writeStory, writeWithApple } from './core/brief';
import { keyFrom, keyShown, mp3Seconds, wordsHash } from './core/phrases';
import { sceneKey } from './core/conditions';
import { inWords } from './core/rename';
import { checked } from './core/story';
import { NAMES, stepped } from './core/stream';
import { ownTelling } from './core/telling';
import { writersOf } from './core/writers';
import { speech } from './elevenlabs';
import { patiently } from './patient';
import { previewApple, previewChoices, previewKeys, previewScreen, previewTold, previewWriter } from './preview';
import { getSecret, setSecret } from './secure';
import { fileStore } from './store';

/* ---------- recordings ---------- */

const MOST = 240; // recordings kept, the oldest let go: about ten megabytes
const folder = () => new Directory(Paths.document, '.narrator');
const fileOf = (text) => new File(folder(), `${wordsHash(text)}.mp3`);
const lengths = new Map(); // by text, once looked at

// How long a line's recording lasts, in seconds; null where there is none.
export function recordedFor(text) {
  if (previewScreen) return null;
  if (!lengths.has(text)) {
    try {
      const f = fileOf(text);
      const seconds = f.exists ? mp3Seconds(f.size) : 0;
      if (!seconds) return null;
      lengths.set(text, seconds);
    } catch (e) { return null; }
  }
  return lengths.get(text);
}
export function recordingOf(text) {
  try { return fileOf(text).base64Sync(); } catch (e) { return null; }
}
export async function recordLine(text) {
  const { state, data } = await speech(text);
  if (state !== 'ready') return state;
  // too short to be anyone saying anything
  if (mp3Seconds(data.length) < 0.3) return 'offline';
  try {
    const dir = folder();
    if (!dir.exists) dir.create({ intermediates: true });
    const f = fileOf(text);
    if (f.exists) f.delete();
    f.create();
    f.writeSync(data);
    lengths.delete(text);
    return 'ready';
  } catch (e) {
    return 'full';
  }
}
// Lets lines' recordings go, so that they are recorded afresh: one may have come out wrong, and it would be kept for good.
export function forgetLines(texts) {
  for (const text of texts) { try { fileOf(text).delete(); } catch (e) { /* none */ } lengths.delete(text); }
}
// After a reel is made: those of the reels before it that there is no more room for.
export function tidy() {
  try {
    const all = folder().list().sort((a, b) => (b.modificationTime || 0) - (a.modificationTime || 0));
    for (const f of all.slice(MOST)) f.delete();
    lengths.clear();
  } catch (e) { /* none kept yet */ }
}

/* ---------- Claude's key ---------- */

const KEY = 'claude';
const WORKS = 'claudeWorks'; // whether it has been accepted since it was pasted
// { key (as shown: sk-…9c1e, or null), state: 'none' | 'unchecked' | 'ready' | 'refused' | 'offline' | 'bad' }, as elevenlabs.js
export async function claudeKey() {
  const key = await getSecret(KEY);
  return key ? { key: keyShown(key), state: (await getSecret(WORKS)) ? 'ready' : 'unchecked' } : { key: null, state: 'none' };
}
// Asks which models it may use, which costs nothing.
export async function checkClaudeKey() {
  const key = await getSecret(KEY);
  if (!key) return { key: null, state: 'none' };
  let state = 'offline';
  try {
    const res = await patient(MODELS.url, { headers: MODELS.headers(key) }, 20000);
    state = res.ok ? 'ready' : res.status === 401 || res.status === 403 ? 'refused' : 'offline';
  } catch (e) { /* no signal */ }
  await setSecret(WORKS, state === 'ready' ? 'yes' : null);
  return { key: keyShown(key), state };
}
export async function keepClaudeKey(text) {
  const key = keyFrom(text);
  if (!key || !key.startsWith('sk-ant-')) return { key: null, state: 'bad' };
  await setSecret(KEY, key);
  return checkClaudeKey();
}
export async function forgetClaudeKey() { await setSecret(KEY, null); await setSecret(WORKS, null); }

async function patient(url, init, wait) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), wait);
  try { return await fetch(url, { ...init, signal: ctl.signal }); } finally { clearTimeout(timer); }
}

/* ---------- the story ---------- */

/* reels.json: stories [{ id (the match's), style (core/styles.js), pages (the slots it was written for), turn (how many had been
   written of it before), lines, title, pasted (whether another AI's, or Claude's from its own app), by ('apple', or none for Claude, as those before it) }], the latest first. What the versions before this one kept, as `tellings`,
   were lines that didn't follow one another, and go. */
const kept = fileStore('reels.json');
const KEPT = 60;
const stories = () => (!previewScreen && Array.isArray(kept.read().stories) ? kept.read().stories : []);
const same = (a, b) => a.id === b.id && a.style === b.style && a.pages === b.pages;
const remember = (one) => { if (!previewScreen) kept.write({ tellings: undefined, stories: [one, ...stories().filter((x) => !same(x, one))].slice(0, KEPT) }); };
/* A player's name changed (core/rename.js): the stories of the matches they are in say the new one. What was recorded of a line goes by its
   words, so the lines with their name are recorded again as the next reel is made. */
export function renameStories(ids, from, to) {
  if (previewScreen || !ids.length) return;
  const said = (text) => (typeof text === 'string' ? inWords(text, from, to) : text);
  kept.write({ stories: stories().map((x) => (ids.includes(x.id) ? { ...x, title: said(x.title), lines: x.lines.map((l) => ({ ...l, line: said(l.line) })) } : x)) });
}
// What is being written now, whichever page is open: { done (a promise), steps (core/stream.js), heard (when Claude last sent anything), on (who is told) }.
const asking = new Map();
export const writingAny = () => asking.size > 0;
const APPLE_QUIET = 180000; // Apple's model says nothing while it thinks
const QUIET = 90000; // Claude sends something about once a second while it thinks: this long without is a connection that has gone

/* A match's story over the pages ticked, in a style. asked: who was last chosen to write it (core/writers.js), or null.
     writer, writers   who writes it as things stand here, and everyone who can be chosen
     lines, title   the story as it stands: the one written for these very pages, or the app's own until there is one
     theirs         who wrote it: 'apple', 'claude' or, pasted, the person's own AI; null for the app's own
     pasted         whether it was pasted, which stands whoever is to write
     due            whether it has still to be written, which making the reel does
     writing        it is being written: { steps, heard(), who } (core/stream.js; when it last sent anything), or null
     state          what the last asking came back with (core/brief.js), null when nothing is wrong
     key            Claude's, as shown, or null: Settings keeps it
     write()        has it written now, afresh where it already is: → 'ready' with the story, or { state }
     another()      the app's own told another way, or theirs written again
     prompt()       what to ask an AI elsewhere, or what to ask it next where its last answer couldn't be used whole (toFix)
     paste(text)    its answer, read and kept: → 'ready', 'unread' (no story in it) or 'unusable' (core/brief.js readPasted)
     drop()         lets a pasted story go */
export function useStory({ match, plot, chosen, umpire, style, asked }) {
  const tell = useMemo(() => tellable(match, plot, chosen, { umpire }), [match, plot, chosen, umpire]);
  // one written of a match in the rain isn't one of it indoors
  const which = { id: plot.id, style, pages: [tell.slots.join(' '), sceneKey(plot.scene)].filter(Boolean).join(' | ') };
  const at = `${which.id} ${which.style} ${which.pages}`;
  const [had, setHad] = useState({}); // as they come, by `at`
  const [turn, setTurn] = useState(0); // of the app's own
  const [writing, setWriting] = useState(null); // the one being written: { at, steps, heard }
  const [trouble, setTrouble] = useState({});
  const [fixes, setFixes] = useState({}); // what to ask next of an AI elsewhere, by `at`
  const [key, setKey] = useState(previewKeys ? 'sk-…9c1e' : null);
  const [apple, setApple] = useState(() => (previewScreen && previewApple !== 'real' ? { state: previewApple === 'ask' ? 'ready' : previewApple || 'none' } : appleStands()));
  const open = useRef(true);
  useEffect(() => {
    if (!previewScreen) claudeKey().then(({ key: k }) => { if (open.current) setKey(k); });
    return () => { open.current = false; };
  }, []);

  const { writer, writers } = writersOf({ apple, key, asked });
  const wanted = writer !== 'own';
  const last = at in had ? had[at] : stories().find((x) => same(x, which));
  const found = last && (last.pasted || asked !== 'own') ? last : null; // one already written stays, whoever wrote it and whether or not they still can
  const own = useMemo(() => ownTelling(match, plot, chosen, { turn, style }), [match, plot, chosen, turn, style]);
  // read again as it is used: a match before it may have been deleted since, and what was said of it with it
  const theirs = useMemo(() => {
    const read = found && checked({ lines: found.lines }, plot, tell.slots, tell.known);
    return read && !read.wrong.length ? { lines: read.lines, title: found.title } : null;
  }, [found, tell]);

  // which telling this is, and what was said in those before it, so that it is not like them
  const telling = () => ({ turn: found ? found.turn + 1 : 0, before: stories().filter((x) => !same(x, which) || found).map((x) => x.lines.map((l) => l.line)), style });
  const keep = (one) => {
    remember(one);
    if (open.current) setHad((all) => ({ ...all, [at]: one }));
  };
  function paste(text) {
    const got = readPasted(text, plot, tell, telling());
    if (got.state !== 'unread') setFixes((all) => ({ ...all, [at]: got.fix }));
    if (got.state === 'ready') {
      setTrouble((all) => ({ ...all, [at]: null }));
      keep({ ...which, turn: telling().turn, lines: got.lines, title: got.title, pasted: true });
    }
    return got;
  }
  function drop() {
    if (!previewScreen) kept.write({ stories: stories().filter((x) => !same(x, which)) });
    setHad((all) => ({ ...all, [at]: null }));
    setFixes((all) => ({ ...all, [at]: null }));
  }

  async function write() {
    setTrouble((all) => ({ ...all, [at]: null }));
    let job = asking.get(at);
    if (!job) {
      // noted before anything is waited for, so that it is only ever asked for once
      job = { steps: [{ at: 'connecting' }], heard: Date.now(), on: new Set() };
      asking.set(at, job);
      const who = writer === 'apple' ? 'apple' : 'claude';
      job.who = NAMES[who];
      const post = (url, headers, body, { onOpen, onText }) => {
        job.heard = Date.now();
        return patiently(previewWriter || url, headers, body, { wait: QUIET, onOpen, onText: (text) => { job.heard = Date.now(); onText(text); } });
      };
      const onStep = (step) => {
        const steps = stepped(job.steps, step);
        if (steps !== job.steps) { job.steps = steps; job.on.forEach((f) => f()); }
      };
      // one that says nothing for as long as that isn't coming
      const ask = ({ onText, ...what }) => Promise.race([
        appleWrites({ ...what, onText: (text) => { job.heard = Date.now(); onText(text); } }),
        new Promise((ok) => { job.heard = Date.now(); const each = setInterval(() => { if (Date.now() - job.heard > APPLE_QUIET || !asking.has(at)) { clearInterval(each); ok({ state: 'offline' }); } }, 1000); }),
      ]);
      job.done = (who === 'apple' ? writeWithApple(plot, tell, { ask, onStep, ...telling() }) : getSecret(KEY).then((k) => writeStory(plot, tell, { key: k, post, onStep, ...telling() })))
        .then((got) => ({ ...got, by: who })).finally(() => asking.delete(at));
    }
    const show = () => { if (open.current) setWriting({ at, steps: job.steps, heard: () => job.heard, who: job.who }); };
    job.on.add(show);
    show();
    const got = await job.done;
    job.on.delete(show);
    if (got.state === 'ready') {
      keep({ ...which, turn: found ? found.turn + 1 : 0, lines: got.lines, title: got.title, ...(got.by === 'apple' ? { by: 'apple' } : null) });
    } else if (open.current) setTrouble((all) => ({ ...all, [at]: { state: got.state, by: got.by } }));
    if (got.by === 'apple' && open.current && !previewScreen) setApple(appleStands()); // its daily use may be up now
    if (open.current) setWriting((now) => (now && now.at === at ? null : now));
    return got;
  }
  // one being written since before the page was opened
  useEffect(() => { if (asking.has(at) || previewApple === 'ask') write(); }, [at]);
  return {
    ...(theirs || own), theirs: theirs ? found.by || 'claude' : previewTold ? (writer === 'apple' ? 'apple' : 'claude') : null, writer, writers, due: wanted && !theirs && !previewTold, writing: writing && writing.at === at ? writing : null, state: trouble[at] || null, key,
    write, another: () => (wanted ? write() : setTurn((n) => n + 1)),
    pasted: !!(theirs && found.pasted), toFix: !!fixes[at], paste, drop, at,
    prompt: () => fixes[at] || askedPlainly(askFor(plot, tell, telling()), tell.slots, style, plot.scene),
  };
}

/* ---------- what is chosen ---------- */

// What the last reel was made with, for the next: { chosen, colour, hue, style, photo, writer (who writes the story), music (core/songs.js), umpire, narrator }.
export const choices = () => (previewScreen ? previewChoices : kept.read().choices || {});
export const choose = (patch) => { if (!previewScreen) kept.write({ choices: { ...choices(), ...patch } }); };
