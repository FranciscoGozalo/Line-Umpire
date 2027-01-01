/* What iPhone knows of the umpire. The score is kept on the Watch alone (targets/watch/Umpire.swift): here a match is set
   up and begun there (begin), opened, with who serves first said on either (opening), shown as it stands, called out loud and ended (end); the finished ones are kept, and names recorded.

   useUmpire() answers { match, matches, people, links, caption, rest, warm, opens, sound, says, recorded, start, setup, calls }, and redraws with it.
   links is who among people came from a group in The Tennis Broker (core/groups.js).
   calls is the id of the match called here since its scoreboard was opened (calling, below).
   start is a match on its way to the Watch: { id, setup, until, open }, open false once the Watch has to be opened by hand, with the match itself
   in it where it is one that is over, to be played on; opens what
   has been said here of how the match opens and the Watch is yet to do, and rules what its rules have been changed to here (core/state.js);
   changes whether the Watch's app can do either of those, null until it has said; setup what New Match stands at (asSetUp). */
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { calls, have, hush, onHeard, openWatch, say, tell, watch } from '../modules/umpire';
import { armFeel, armOf, armTold, armTurned } from './core/arm';
import { TOSS_WAYS, coins, tossWon, tossed, whoFor, words } from './core/calls';
import { cleanName, closing, isOver, readMatch, sayAgain, setupOf, sideNames, warmed } from './core/match';
import { playedIn, readRenames, renamed, renaming } from './core/rename';
import { keptAs, linked, readLinks, readSayings, withSaying } from './core/groups';
import { youOf } from './core/players';
import { linesWith, tossLines } from './core/ahead';
import { heardOf, idsOf, lineId } from './core/lines';
import { warmBy } from './core/score';
import { afresh, without } from './core/setup';
import { PEOPLE_KEPT, asOpened, calledOn, corrected, leftIn, letGo, letGoIfLeft, newRules, opens, playOnOf, readEnded, readMatches, readRules, readStart, remember, saysOf, startOf, takeIn } from './core/state';
import { archive, bothArchived, readArchived, forgotten } from './core/archive';
import { deleted, readSeasons, renamedIn, started } from './core/seasons';
import { closeSample } from './sample';
import { fileStore } from './store';
import { forgetSummary, prepareSummary } from './summary';
import { previewed, previewNamed } from './preview';

const kept = fileStore('umpire.json');
/* The finished matches have a file of their own, written only when one of them changes: umpire.json is written at every point. Until 1.4.0
   they were in it, and leave it once they are safely in theirs. */
const played = fileStore('matches.json');
const CAPTION_MS = 3200;
const GONE = 2000; // the ids of those deleted, remembered so that they don't come back from elsewhere
const OPENS_MS = 12000; // for the Watch to begin a match set up here, before iPhone says to open it by hand

// as New Match has it: until (when the court is booked to) and step (which of its steps it is at) among it
const asSetUp = (x) => ({ ...setupOf(x), until: x && Number(x.until) > Date.now() ? Number(x.until) : null, step: x && x.step === 1 ? 1 : 0 });

function first() {
  const k = previewed || { ...kept.read(), ...played.read() };
  const all = {
    match: readMatch(k.match), ended: readEnded(k.ended), matches: readMatches(k.matches), people: remember([], k.people), gone: Array.isArray(k.gone) ? k.gone : [],
    dropped: Array.isArray(k.dropped) ? k.dropped : [], links: readLinks(k.links), sayings: readSayings(k.sayings), renames: readRenames(k.renames), seasons: readSeasons(k.seasons), seasonsAt: Number(k.seasonsAt) || 0, archived: readArchived(k.archived),
    cleared: typeof k.cleared === 'string' ? k.cleared : '', sound: k.sound !== false, calls: typeof k.calls === 'string' ? k.calls : '', calledAt: Number(k.calledAt) || 0, says: saysOf(k.says), start: previewed ? previewed.start || null : readStart(k.start), setup: asSetUp(k.setup), arm: armOf(k.arm), twist: armOf(k.twist), minutes: typeof k.minutes === 'boolean' ? k.minutes : null, rules: previewed ? previewed.rules || null : readRules(k.rules), changes: typeof k.changes === 'boolean' ? k.changes : null, caption: (previewed && previewed.caption) || '', rest: (previewed && previewed.rest) || null, warm: (previewed && previewed.warm) || null, opens: null, recorded: 0,
  };
  return previewed ? all : letGoIfLeft(all, Date.now());
}

let state = first();
let open = false; // the scoreboard is the page the app is on
let held = AppState.currentState === 'active'; // the app is in front, and not behind the lock or another app
const shown = () => open && held;
const listeners = new Set();
const playing = () => !!state.match && !isOver(state.match);
/* Whether the Watch's calls are made here: with the sound on, for as long as the scoreboard is on the screen and, once it has been in
   a match, until that match is over, wherever iPhone is by then: locked in a bag beside the speaker, on another page or behind another
   app (Francisco, 26 December 2026: "1 is critical"). So too for a match set up here, from then on, and for one begun soon after a match
   called here (state.js calledOn). Any other the Watch plays is never called from a pocket: its scoreboard opens when the Watch wakes
   the app behind the lock, which is nobody opening it.
   Over, a match is called a little longer: its result comes only once a double fault can't be a let any more, and an Undo is said too. */
const LINGER_MS = 2 * 60 * 1000;
const lingers = () => (state.match && isOver(state.match) ? state.match.at + LINGER_MS - Date.now() : 0);
const followed = () => !!state.match && state.calls === state.match.id && (playing() || lingers() > 0);
export const calling = () => state.sound && (shown() || !!state.start || followed());

function set(patch) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}
let written = null; // the matches as their file has them
function keep() {
  const { match, ended, matches, people, links, sayings, gone, dropped, renames, cleared, sound, calls: called, calledAt, says, start, setup, arm, twist, minutes, rules, changes, seasons, seasonsAt, archived } = state;
  if (previewed) return;
  if (matches !== written && played.write({ matches })) written = matches;
  kept.write({ match, ended, matches: matches === written ? undefined : matches, people, links, sayings, gone, dropped, renames, cleared, sound, calls: called, calledAt, says, start, setup, arm, twist, minutes, rules, changes, seasons, seasonsAt, archived });
  lookLater();
}
/* A match nobody is playing any more, and one the Watch never began, are let go of: when their time comes, or as the app is
   opened again after it. */
let later = null;
function lookLater() {
  clearTimeout(later);
  const wait = leftIn(state, Date.now());
  if (wait != null) later = setTimeout(look, wait);
}
function look() {
  const next = letGoIfLeft(state, Date.now());
  if (next === state) { lookLater(); return; }
  set(next);
  keep();
  share();
}
// iPhone's own side of it (Voice.swift): whether it calls, and whether there is a match to stay awake for.
let done = null;
function tune() {
  const now = followed();
  calls(calling(), now || !!state.start);
  clearTimeout(done);
  if (now && !playing()) done = setTimeout(share, lingers() + 1);
}
// all the Watch is to know, each time whole: only the latest reaches a Watch that was away
// who wears the Watch, which its next match then has in it already
const wearer = () => youOf(state.people, state.matches) || '';
let toldOf = null;
function share() {
  tune();
  if (previewed) return;
  const { people, dropped, renames, says, start, ended, opens: said, arm, twist, rules } = state;
  toldOf = wearer();
  tell({
    people, you: wearer(), dropped, renames, says, board: calling(), sentAt: Date.now(),
    // Raised Arm and Double Twist, and how the arm has to move where that isn't the Watch's own (core/arm.js)
    arm: armTold(arm), twist: armTold(twist), feel: armFeel(),
    ...(start && !start.match ? { start: { id: start.id, at: start.at, setup: start.setup, until: start.until } } : {}),
    // a match's rules changed, or, with the match, one that is over taken up again (Start.swift NewRules)
    ...(start && start.match ? { rules: { id: start.id, at: start.at, format: start.setup.format, match: start.match } } : rules ? { rules } : {}),
    ...(said ? { opens: said } : {}),
    ...(ended && ended.asked ? { ended: { id: ended.id, at: ended.at, ...(ended.retired == null ? {} : { retired: ended.retired }) } } : {}),
  });
}

export function useUmpire() {
  return useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => state, () => state);
}

/* ---------- names ---------- */

// whether a sentence recorded whole for the players (core/lines.js) is here
const here = (id) => have([id]).has(id);
export const canSay = (sentence) => here(lineId(sentence));
// The sentence somebody's name is heard in, as it has been recorded: null until one has.
export const nameHeard = (spoken) => (spoken && linesWith(spoken).map((l) => l.id).find(here)) || null;
export const hasName = (spoken) => !!spoken && (previewNamed.includes(spoken) || !!nameHeard(spoken));
export const canServe = (spoken) => !!spoken && canSay(`${spoken} to serve.`);
/* Whether a warm-up can be of any length, and is called as it starts and ends: as the Watch says (minutes), and until it has said anything
   as this build of iPhone's app has it, its recordings being here and its Watch app of the same day. */
export const anyWarmUp = ({ minutes }) => (minutes == null ? here('warm_up') : minutes);
/* And where the Watch's app is all that is behind: iPhone's is updated and opened first, more often than not, and what it then has of the
   Watch is what the app before said last. New Match says what to do about it. */
export const warmUpBehind = ({ minutes }) => minutes === false && here('warm_up');
// a sentence just recorded is said from the next call
export const linesChanged = () => set({ recorded: state.recorded + 1 });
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
/* New Match: played as the last was, with nobody in it but oneself (core/players.js youOf). Until a match has been played under a name, that is whoever
   a group in The Tennis Broker says one is, else whoever the account is (own, its first name), unless they have been taken off the list here. */
export function newMatch(groups = [], own = null) {
  let you = youOf(state.people, state.matches);
  const named = state.matches.some((m) => m.setup.players[0][0]);
  const group = named ? null : groups.find((g) => g.me);
  if (group) {
    const me = group.players.find((p) => p.id === group.me);
    if (!state.dropped.includes(keptAs(me.name, { people: state.people, links: state.links, group }))) you = addFrom(group, me);
  } else if (!named && own && !state.dropped.includes(own)) you = addPlayer(own);
  setUp(afresh(state.setup, you));
}
// their matches stay
export function removePlayer(name) {
  set({ people: state.people.filter((n) => n !== name), dropped: [name, ...state.dropped.filter((n) => n !== name)].slice(0, 40), setup: without(state.setup, name) });
  keep();
  share();
}

/* Their name changed, everywhere it stands (core/rename.js). What a name typed would do is asked first, and changing it answers with
   the name they now go by and the matches they are in, for what was written of those. */
export const wouldRename = (name, typed) => renaming(state, name, typed);
export function renamePlayer(name, typed) {
  const { state: does, to } = renaming(state, name, typed);
  if (does !== 'new' && does !== 'one') return null;
  const ids = playedIn(state.matches, name);
  set(renamed(state, name, to, Date.now()));
  keep();
  share();
  return { to, ids };
}

/* ---------- a match set up here ---------- */

export function setUp(setup) {
  set({ setup: asSetUp(setup) });
  keep();
}
// Raised Arm turned on or off among a match's rules: the Watch hears at once, or as it next opens.
export function setArm(on) {
  set({ arm: armTurned(state.arm, on, Date.now()) });
  keep();
  share();
}
// and Double Twist
export function setTwist(on) {
  set({ twist: armTurned(state.twist, on, Date.now()) });
  keep();
  share();
}
/* The toss here: the coin is heard as it flies and whoever won it is named as it settles, then what they chose. No two tosses
   running are called alike: the wording turns with each, and so does the sound of the coin. */
const nextCoin = coins(here);
let tosses = Math.floor(Math.random() * TOSS_WAYS);
const toSay = (call) => heardOf(idsOf(call), here);
// what the next toss may need recorded, in the wording it will have (names.js)
export const nextToss = (setup, won) => tossLines(setup, tosses + 1, won);
// Whether whoever won can be called as they are named: that sentence is recorded, or no name was given.
export const canName = (setup, won) => tossWon(won, whoFor(sideNames(setup)), tosses + 1, setup.kind === 'doubles').every((l) => !l.own || canSay(l.words));
/* Answers whether whoever won is called. coin: heard first, in step with the one on the screen. wait: the coin alone, for a name
   still being recorded. */
export function callToss(setup, won, coin, wait) {
  if (!state.sound || state.start) return false;
  if (!wait) tosses += 1;
  const call = wait ? [] : toSay(tossWon(won, whoFor(sideNames(setup)), tosses, setup.kind === 'doubles'));
  const flown = coin ? nextCoin() : null;
  const all = [...(flown ? [[flown]] : []), ...call];
  if (all.length) say(all);
  return call.length > 0;
}
// They have chosen. called: whoever won has been named already; else they are first.
export function sayToss(setup, won, serve, called) {
  if (!state.sound || state.start) return; // a match begun has calls of its own
  if (!called) tosses += 1;
  const who = whoFor(sideNames(setup));
  const call = toSay([...(called ? [] : tossWon(won, who, tosses, setup.kind === 'doubles')), ...tossed(won, serve, who, tosses)]);
  if (call.length) say(call);
}
export const hushToss = () => hush();

/* Begun on the Watch, which is told of it and opened if it isn't already. It has begun once it comes back as the match
   (takeIn), which is what opens the scoreboard; its first call is made here, so the sound is on from now. */
export const begin = (setup) => send(startOf(setup, Date.now(), setup.until));
/* One that is over, played on from where it stands by these rules, on the Watch as a new one is (core/rules.js longer: whether it can be). */
export function playOn(id, format) {
  const match = state.matches.find((m) => m.id === id);
  if (!match || playing() || state.start) return;
  archiveMatch(id, false); // one being played again counts
  send(playOnOf(match, format));
}
async function send(asked) {
  const start = { ...asked, open: true };
  const names = start.setup.players.flat().filter(Boolean);
  closeSample();
  set({ start, people: remember(state.people, names), dropped: state.dropped.filter((n) => !names.includes(n)) });
  keep();
  scoreboard(true);
  const byHand = () => { if (state.start && state.start.id === start.id) set({ start: { ...state.start, open: false } }); };
  // the Watch may say it has opened and not begin, or nothing at all
  setTimeout(byHand, OPENS_MS);
  if (!watch().reachable && !(await openWatch())) byHand();
}
// Not to be played after all, before the Watch has begun it.
export function callOff() {
  if (!state.start) return;
  set({ start: null });
  keep();
  scoreboard(false);
}

/* The rules of the match being played, changed here, and when its court is booked to (left out where it is as it was, null for not): the Watch,
   which keeps the score, does it, and says how it then stands (core/match.js playUnder). */
export function changeRules({ format, until }) {
  if (!playing()) return;
  set({ rules: newRules(state.match, { format, until }) });
  keep();
  share();
}

/* How it opens, said here (screens/Opening.js), which the Watch does: { until } for its warm-up made longer or shorter (nudge), { warm: true } for it over, { toss: { won, serve } }, { server,
   player } for who serves first, and { play: true }. A warm-up ended before its time is over is called here, at once, as a toss made here is;
   once it is, the Watch has called it. */
export function opening(step) {
  if (!playing() || !state.match.waits) return;
  const { warm } = asOpened(state);
  // a Watch from before 1.5.0 (20) doesn't say whether it has called it, which it does as its time comes
  const called = warm && (state.minutes ? warm.called : warm.until <= Date.now());
  if (step.warm && state.sound && warm && !called) { const call = toSay(warmed(state.match)); if (call.length) say(call); }
  set({ opens: opens(state.opens, state.match, step) });
  share();
}
/* A minute more or less of the warm-up as it runs (core/score.js warmBy). Shown at once; the Watch has it end then, and be called then. Only where
   the Watch would (minutes): one from before it would go on to its own end. */
export function nudge(by) {
  const { warm } = asOpened(state);
  if (warm && state.minutes && warmBy(Math.ceil((warm.until - Date.now()) / 1000), by)) opening({ until: warm.until + by * 60000 });
}

/* ---------- the end of it ---------- */

/* Ended here, as it stands: the Watch, which keeps the score, is told to end it too (targets/watch/Start.swift Ended). retired: the side
   that couldn't go on, whose other side then won it, or null for a match not finished. The umpire closes it aloud where the match was being
   called (core/match.js closing), and here alone: the Watch says so only of one ended there. */
export function end(retired = null) {
  if (!state.match || isOver(state.match)) return;
  const call = state.sound && followed() ? toSay(closing(state.match, retired)) : [];
  set(letGo(state, Date.now(), true, retired));
  keep();
  share();
  if (call.length) say(call);
}

/* ---------- the scoreboard ---------- */

// Whether its page is open. The match on it is called here from the moment it is seen until it is over (calling).
export function scoreboard(on) {
  open = on;
  if (shown()) follow();
  share();
}
// The app comes to the front, or goes behind the lock or another app.
function hold(on) {
  const called = calling();
  held = on;
  if (shown()) follow();
  if (called !== calling()) share();
  else tune();
}
// The match in play is one that is called here.
function follow() {
  if (!playing() || state.calls === state.match.id) return;
  set({ calls: state.match.id, calledAt: state.match.at });
  keep();
}
// how a name is said, where it isn't as it is written (core/groups.js withSaying): kept on this iPhone, as its recordings are
export function setSaying(spoken, typed) {
  set({ sayings: withSaying(state.sayings, spoken, typed) });
  keep();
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
  share();
}
// The same from the page of a match in play, whose scoreboard may never have been opened.
export function callHere(on) {
  if (on) follow();
  setSound(on);
}

let captionTimer = null;
// What has just been called, under the score for a moment: the point, or the games once a game is over.
function show(match) {
  const said = words(sayAgain(match).call).split('. ')[0].replace(/\.$/, '');
  clearTimeout(captionTimer);
  set({ caption: said });
  captionTimer = setTimeout(() => set({ caption: '' }), CAPTION_MS);
}

/* ---------- finished matches ---------- */

// change: { players, sets, retired }, as match.js editMatch has them. Whether anything was changed.
export function correct(id, change) {
  const matches = corrected(state.matches, id, change);
  if (matches === state.matches) return false;
  const { setup } = matches.find((m) => m.id === id);
  const used = setup.players.flat().filter(Boolean);
  set({ matches, people: [...state.people, ...used.filter((n) => !state.people.includes(n))], dropped: state.dropped.filter((n) => !used.includes(n)) });
  keep();
  return true;
}

export function forget(id) {
  forgetSummary(id);
  set({ matches: state.matches.filter((m) => m.id !== id), gone: [...state.gone, id].slice(-GONE), archived: forgotten(state.archived, id) });
  keep();
}

/* ---------- seasons (core/seasons.js) ---------- */

// seasonsAt: when they were last changed, so that of two iPhones' the later stand (backup.js)
function season(seasons, at = Date.now()) {
  if (seasons === state.seasons) return false;
  set({ seasons, seasonsAt: at });
  keep();
  return true;
}
export const startSeason = (of) => season(started(state.seasons, state.matches, of));
export const renameSeason = (id, name) => season(renamedIn(state.seasons, id, name));
export const deleteSeason = (id) => season(deleted(state.seasons, id));
export const takeSeasons = (list, at) => at > state.seasonsAt && season(readSeasons(list), at);

/* ---------- matches put away (core/archive.js) ---------- */

function putAway(archived) {
  if (archived === state.archived) return false;
  set({ archived });
  keep();
  return true;
}
export const archiveMatch = (id, on) => putAway(archive(state.archived, id, on));
export const takeArchived = (theirs) => putAway(bothArchived(state.archived, readArchived(theirs)));

/* The same matches kept elsewhere (src/account.js, src/backup.js): what there is here, told of each change of it, and what has come from
   there, taken in. */
export const stateNow = () => state;
export const listen = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export function takeMatches({ matches, gone, people = [] }) {
  if (matches === state.matches && gone === state.gone && !people.length) return;
  const still = new Set(matches.map((m) => m.id));
  for (const m of state.matches) if (!still.has(m.id)) forgetSummary(m.id);
  // one being played again is over only where it was read from
  if (playing() && still.has(state.match.id)) matches = matches.filter((m) => m.id !== state.match.id);
  const known = new Set(state.people.map((n) => n.toLowerCase()));
  const came = [...people, ...matches.slice(0, 40).flatMap((m) => m.setup.players.flat())].filter((n) => n && !known.has(n.toLowerCase()) && !state.dropped.includes(n) && known.add(n.toLowerCase()));
  set({ matches, gone: gone.slice(-GONE), people: [...state.people, ...came].slice(0, PEOPLE_KEPT) });
  keep();
  if (came.length) share();
}

const notIn = (had) => { if (state.matches === had) return null; const ids = new Set(had.map((m) => m.id)); return state.matches.find((m) => !ids.has(m.id)); };
onHeard((theirs) => {
  const { match: before, start: was, rules: asked, matches: had } = state;
  const called = calling();
  const next = takeIn(state, theirs);
  // told of a match left long ago, as the Watch's last word is each time the app opens; shown all the same where it is why another can't begin
  set(was && theirs.refused === was.id ? next : letGoIfLeft(next, Date.now()));
  if (shown() || calledOn(state, was)) follow();
  const { match } = state;
  // the next one is chosen anew
  if (match && (!before || before.id !== match.id) && !(was && was.match)) set({ setup: asSetUp(afresh(state.setup)) });
  keep();
  // a match begun, whose names may be recorded here; a start, or rules, that have been taken in; one over that was called to its end; or one that says who wears it
  if ((match && (!before || before.id !== match.id)) || was !== state.start || asked !== state.rules || called !== calling() || wearer() !== toldOf) share();
  else tune();
  if (match && !isOver(match) && match.won && (!before || before.won !== match.won)) show(match);
  // over just now: one there was no finished copy of, whichever day it was begun
  const over = notIn(had);
  if (over) prepareSummary(over);
  // a match of one's own, being played or just over, is what the app shows from then on
  if (over || playing()) closeSample();
});
// the names this iPhone knows, for a Watch app opened since
share();
if (!previewed) lookLater();
AppState.addEventListener('change', (now) => {
  if (now === 'active' && !previewed) look();
  if (now === 'active' || now === 'background') hold(now === 'active');
});
