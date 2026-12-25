/* What iPhone knows of the umpire. The score is kept on the Watch alone (targets/watch/Umpire.swift): here a match is set
   up and begun there (begin), shown as it stands and called out loud; the finished ones are kept, and names recorded.

   useUmpire() answers { match, matches, people, links, caption, rest, sound, says, recorded, start, setup }, and redraws with it.
   links is who among people came from a group in The Tennis Broker (core/groups.js).
   start is a match on its way to the Watch: { id, setup, toss, first, open }, open false once the Watch has to be opened by
   hand; setup what New Match stands at, with first, which of the serving pair goes first, or null. */
import { useSyncExternalStore } from 'react';
import { board, have, onHeard, openWatch, say, tell, watch } from '../modules/umpire';
import { NAME_TAKES, takeId, words } from './core/calls';
import { tossed } from './core/calls';
import { cleanName, isOver, readMatch, sayAgain, setupOf, sideNames, spokenNames, voices, wayOf, startMatch } from './core/match';
import { keptAs, linked, readLinks } from './core/groups';
import { nameIds, recordingsOf } from './core/names';
import { nextSetup, without } from './core/setup';
import { readMatches, readStart, remember, saysOf, startOf, takeIn } from './core/state';
import { fileStore } from './store';
import { previewed } from './preview';

const kept = fileStore('umpire.json');
const CAPTION_MS = 3200;

const asSetUp = (kept, matches) => ({ ...nextSetup(kept, matches), first: kept && (kept.first === 0 || kept.first === 1) ? kept.first : null });

function first() {
  const k = previewed || kept.read();
  return {
    match: readMatch(k.match), matches: readMatches(k.matches), people: remember([], k.people), gone: Array.isArray(k.gone) ? k.gone : [],
    dropped: Array.isArray(k.dropped) ? k.dropped : [], links: readLinks(k.links),
    cleared: typeof k.cleared === 'string' ? k.cleared : '', sound: k.sound !== false, says: saysOf(k.says), start: previewed ? previewed.start || null : readStart(k.start), setup: asSetUp(k.setup, readMatches(k.matches)), caption: (previewed && previewed.caption) || '', rest: (previewed && previewed.rest) || null, recorded: 0,
  };
}

let state = first();
let shown = false; // the scoreboard is on
const listeners = new Set();

function set(patch) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}
function keep() {
  const { match, matches, people, links, gone, dropped, cleared, sound, says, start, setup } = state;
  if (!previewed) kept.write({ match, matches, people, links, gone, dropped, cleared, sound, says, start, setup });
}
// all the Watch is to know, each time whole: only the latest reaches a Watch that was away
function share() {
  if (previewed) return;
  const { people, dropped, sound, says, start, match } = state;
  const names = [...people, ...[start, match].flatMap((x) => (x ? voices(x.setup) : []))];
  tell({
    people, dropped, says, board: shown && sound, sentAt: Date.now(),
    named: [...have([...new Set(names)].flatMap(recordingsFor))],
    ...(start ? { start: { id: start.id, at: start.at, setup: start.setup, toss: start.toss, first: start.first } } : {}),
  });
}

export function useUmpire() {
  return useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => state, () => state);
}

/* ---------- names ---------- */

export const hasName = (spoken) => !!spoken && have(nameIds(spoken)).size === 2;
// every take there is of a name's two recordings
const recordingsFor = (spoken) => nameIds(spoken).flatMap((id) => Array.from({ length: NAME_TAKES }, (_, n) => takeId(id, n + 1)));

// a name just recorded is said from the next call
export function namesChanged() {
  set({ recorded: state.recorded + 1 });
  share();
}
/* The players: added as a match is set up or on their own page, and kept. Answers with the name as it is kept, which for one
   there already is as they were first written. */
export function addPlayer(typed) {
  const name = cleanName(typed);
  if (!name) return null;
  const had = state.people.find((n) => n.toLowerCase() === name.toLowerCase()) || name;
  set({ people: remember(state.people, [had]), dropped: state.dropped.filter((n) => n !== had) });
  keep();
  share();
  return had;
}
/* Somebody of a group in The Tennis Broker (src/broker.js), kept as any player is. Answers with the name they go by here. */
export function addFrom(group, player) {
  const name = addPlayer(keptAs(player.name, { people: state.people, links: state.links, group }));
  set({ links: linked(state.links, state.people, name, player) });
  keep();
  return name;
}
// their matches stay
export function removePlayer(name) {
  set({ people: state.people.filter((n) => n !== name), dropped: [name, ...state.dropped.filter((n) => n !== name)].slice(0, 40), setup: without(state.setup, name) });
  keep();
  share();
}

/* ---------- a match set up here ---------- */

// setup: as New Match has it, first among it
export function setUp(setup) {
  set({ setup: { ...setupOf(setup), first: setup.first === 0 || setup.first === 1 ? setup.first : null } });
  keep();
}
// The coin has come down, and they have chosen: called as the Watch calls its own toss.
export function sayToss(setup, won, serve) {
  const match = startMatch(setup);
  const names = spokenNames(setup);
  if (state.sound) say(recordingsOf(tossed(won, serve, { names: sideNames(setup), said: names.map(hasName) }, wayOf(match)), names));
}

/* Begun on the Watch, which is told of it and opened if it isn't already. It has begun once it comes back as the match
   (takeIn), which is what opens the scoreboard; its first call is made here, so the sound is on from now. */
export async function begin(setup, toss = null) {
  const start = { ...startOf(setup, toss, Date.now(), toss ? null : setup.first), open: true };
  const names = start.setup.players.flat().filter(Boolean);
  set({ start, people: remember(state.people, names), dropped: state.dropped.filter((n) => !names.includes(n)) });
  keep();
  scoreboard(true);
  const opened = watch().reachable || (await openWatch());
  if (!opened && state.start && state.start.id === start.id) set({ start: { ...state.start, open: false } });
}
// Not to be played after all, before the Watch has begun it.
export function callOff() {
  if (!state.start) return;
  set({ start: null });
  keep();
  scoreboard(false);
}

/* ---------- the scoreboard ---------- */

// On while its page is open. With its sound on, the Watch's calls are made here.
export function scoreboard(on) {
  shown = on;
  board(shown && state.sound);
  share();
}
// what is called besides the score (state.js saysOf)
export function setSays(says) {
  set({ says: saysOf({ ...state.says, ...says }) });
  keep();
  share();
}
export function setSound(sound) {
  set({ sound });
  keep();
  board(shown && sound);
  share();
}

let captionTimer = null;
// What has just been called, under the score for a moment: the point, or the games once a game is over.
function show(match) {
  const said = words(sayAgain(match, [true, true]).call).split('. ')[0].replace(/\.$/, '');
  clearTimeout(captionTimer);
  set({ caption: said });
  captionTimer = setTimeout(() => set({ caption: '' }), CAPTION_MS);
}

/* ---------- finished matches ---------- */

export function forget(id) {
  set({ matches: state.matches.filter((m) => m.id !== id), gone: [...state.gone, id].slice(-60) });
  keep();
}

// "Fifteen–love." for Hear the Voice
export const sample = () => say([['score_fifteen_love']]);

onHeard((theirs) => {
  const { match: before, start: was } = state;
  const next = takeIn(state, theirs);
  set(next);
  keep();
  const { match } = state;
  // a match begun, whose names may be recorded here; or a start that has been taken in
  if ((match && (!before || before.id !== match.id)) || was !== state.start) share();
  if (match && !isOver(match) && match.won && (!before || before.won !== match.won)) show(match);
});
// the names this iPhone knows, for a Watch app opened since
share();
