/* What iPhone holds, and how it takes in what the Watch tells it. The Watch alone keeps the score (Francisco, 24
   December 2026: "The score tracking during the match needs to exist only on the watch, not the phone"): iPhone shows
   the match as a scoreboard, calls it, keeps the finished ones and makes their reels. So a match goes one way, from the Watch:

     { match, cleared, people, finished, rest, warm, refused, renamed, opened, ruled, toss }

   match is the one being played or just won, cleared the id of the one last put away, finished a match over, sent by
   itself so that it arrives even if iPhone was at home, rest a change of ends being timed, warm the warm-up before its first point, refused a match set up here that couldn't begin for another in
   play there, renamed the last change of a player's name it has heard of (rename.js), opened the last word from here on how a match opens (opens, below) it has done, ruled when the last change of a match's rules from here that it has taken in was made (newRules, below), and toss a coin toss being made there: { setup, way, won, once it is known }. iPhone tells the Watch the names it knows, whether it is calling, and a match
   set up here for the Watch to begin (startOf; Francisco, 25 December 2026: "I would like the initial setup for a match to
   be on the phone"), whose id the match then has (modules/umpire, targets/watch/Start.swift).
   A match can be ended here too, and one the Watch no longer has isn't held on to (Francisco, 26 December 2026: "every time
   I'm opening the app, I'm stuck on a match that doesn't exist"): letGo and takeIn, below. */
import { tossLines } from './ahead.js';
import { armHeard } from './arm.js';
import { editMatch, endMatch, isOver, newer, playBegins, readMatch, servesFirst, setupOf, tossIs } from './match.js';
import { asNamed } from './rename.js';

export const MATCHES_KEPT = 3000; // a player's page goes back over them (players.js)
export const PEOPLE_KEPT = 60; // the players, on the Watch too (Umpire.swift)

const names = (list) => (Array.isArray(list) ? list.filter((n) => typeof n === 'string' && n) : []);

/* A match set up here, to be begun on the Watch: { id, at, setup, until }, until being when the court is booked to (ms), or null. Who serves
   first is said once it has begun. It waits there for the Watch to open, and
   begins by itself for ten minutes (START_FRESH, Start.swift's too); after that it is only set up there, and is let go here. */
export const START_FRESH = 10 * 60 * 1000;
export const startOf = (setup, now = Date.now(), until = null) => ({ id: new Date(now).toISOString(), at: now, setup: setupOf(setup), until: Number(until) > now ? Number(until) : null });
export function readStart(s, now = Date.now()) {
  if (!s || typeof s !== 'object' || typeof s.id !== 'string' || !(Number(s.at) > now - START_FRESH) || !s.setup) return null;
  if (!s.match) return startOf(s.setup, Number(s.at), s.until);
  const match = readMatch(s.match);
  return match && isOver(match) && match.won ? playOnOf(match, setupOf(s.setup).format, Number(s.at)) : null;
}
/* One that is over, to be taken up again there and played on by these rules (Francisco, 31 December 2026: "if needed reopen a closed one to
   continue"): on its way as a new one is, with the match itself in it, which stays among the finished ones until the Watch plays it again. */
export const playOnOf = (match, format, now = Date.now()) => ({ id: match.id, at: now, setup: setupOf({ ...match.setup, format: { ...match.setup.format, ...format } }), until: null, match });
// what the Watch calls one it can't take in for another being played there (Start.swift)
export const askOf = (start) => (start.match ? `${start.id} ${start.at}` : start.id);

/* The rules of the match being played, changed here: { id, at, format, until }, until left out where the court is booked as it was, and 0 for one
   not booked any more. It is told until the Watch says it has taken it in (ruled), done or, for a point played meanwhile, not (match.js whyNot). */
export const newRules = (match, { format, until }, now = Date.now()) => ({ id: match.id, at: now, format: setupOf({ ...match.setup, format: { ...match.setup.format, ...format } }).format, ...(until === undefined ? null : { until: until || 0 }) });
export function readRules(r) {
  if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !r.id || !(Number(r.at) > 0) || !r.format) return null;
  return { id: r.id, at: Number(r.at), format: setupOf({ format: r.format }).format, ...(Number.isFinite(r.until) ? { until: r.until } : null) };
}

/* How a match opens, where that is said here rather than on the Watch (screens/Opening.js): { id, at, until, warm, toss, server, player, play }, each
   thing said since the Watch was last heard from: when its warm-up is to be over now, that it is over, who won the toss and what they chose, or who
   serves first, and play. All of it goes together, as only the latest word reaches a Watch that was away; it does it once (Start.swift Opens), and says so
   (opened). Until then it is shown here as it will be (asOpened). */
export const opens = (was, match, step, now = Date.now()) => ({ ...(was && was.id === match.id ? was : null), ...step, id: match.id, at: now });
export function asOpened({ match, warm, opens: said }) {
  if (!said || !match || said.id !== match.id || !match.waits) return { match, warm };
  let m = match;
  if (said.toss) m = tossIs(m, said.toss, m.at);
  if (said.server != null) m = servesFirst(m, said.server, said.player, m.at);
  if (said.play && m.waits === 'play') m = playBegins(m, m.at);
  const over = said.warm || said.toss || said.server != null;
  return { match: m, warm: over || !warm ? null : said.until ? warmTo(warm, said.until) : warm };
}

// What is called besides the score: a change of ends, who serves as a game begins, and faults.
export const saysOf = (s) => ({ ends: !s || s.ends !== false, server: !s || s.server !== false, faults: !!s && s.faults === true });

// The names just used go first.
export function remember(people, used) {
  const now = [...new Set(names(used))];
  return [...now, ...names(people).filter((n) => !now.includes(n))].slice(0, PEOPLE_KEPT);
}

/* Finished matches, the latest first, one copy of each; a match without a point isn't kept. One corrected here stands over what the
   Watch says of it, but for what Apple Watch measured, which may come after. */
export function withMatch(matches, match) {
  const list = Array.isArray(matches) ? matches : [];
  if (!match || !match.won || !isOver(match)) return list;
  const before = list.find((m) => m.id === match.id);
  if (before && newer(before, match) === before) return match.body && !before.body ? list.map((m) => (m === before ? { ...m, body: match.body } : m)) : list;
  return [match, ...list.filter((m) => m.id !== match.id)].sort((a, b) => (a.id < b.id ? 1 : -1)).slice(0, MATCHES_KEPT);
}

// A change of ends being timed, or the longer rest between sets: { until (ms), set }; null for none.
export const restOf = (r) => (r && typeof r === 'object' && Number(r.until) > 0 ? { until: Number(r.until), set: r.set === true } : null);

/* The warm-up before a match, until it is ended: { until (ms), added, called }, until being past where nobody has tapped End Warm-Up yet, added
   the minutes it has been made longer by as it ran (or shorter, below none), and called there once iPhone was asked to say that it is over. */
export const warmOf = (w) => (w && typeof w === 'object' && Number(w.until) > 0 ? { until: Number(w.until), ...(Number.isInteger(w.added) && w.added ? { added: w.added } : null), ...(w.called === true ? { called: true } : null) } : null);
// made longer or shorter, to be over then: not called yet, whatever it was
const warmTo = (warm, until) => { const added = (warm.added || 0) + Math.round((until - warm.until) / 60000); return { until, ...(added ? { added } : null) }; };

/* A finished match put right on its own page: who played, the sets, or how it ended (match.js editMatch). The list as it was where that
   makes no match of it. */
export function corrected(matches, id, change) {
  const of = matches.find((m) => m.id === id);
  const to = of ? editMatch(of, change) : null;
  return to ? matches.map((m) => (m.id === id ? to : m)) : matches;
}

/* The match being played, let go of here as it stands: kept with the finished ones, if a point was played, as long as it
   was played. retired: the side that couldn't go on, 0 or 1. ended is what is remembered of it, { id, at, asked, retired }: what the Watch tells again of how it stood before then
   doesn't bring it back, and asked, somebody here having ended it, is what tells the Watch to end it too. */
export function letGo(mine, now, asked = false, retired = null) {
  const { match } = mine;
  if (!match) return mine;
  const out = { ...mine, match: null, rest: null, warm: null, opens: null, rules: null };
  if (isOver(match)) return out;
  if (!names(mine.gone).includes(match.id)) out.matches = withMatch(mine.matches, endMatch(match, match.at, retired).match);
  return { ...out, ended: { id: match.id, at: now, asked, retired } };
}
export const readEnded = (e) => (e && typeof e === 'object' && typeof e.id === 'string' && e.id && Number(e.at) > 0 ? { id: e.id, at: Number(e.at), asked: e.asked === true, retired: e.retired === 0 || e.retired === 1 ? e.retired : null } : null);

/* Nobody has scored for this long: the match was left, and iPhone lets it go by itself. The Watch isn't told, and a point
   scored there brings it back. Start.swift's too, for a match left on the Watch. */
export const LEFT = 3 * 60 * 60 * 1000;
export function letGoIfLeft(mine, now) {
  const out = mine.match && now - mine.match.at > LEFT ? letGo(mine, mine.match.at) : mine;
  // nor is a match set up here waited for once the Watch would no longer begin it
  return out.start && now - out.start.at >= START_FRESH ? { ...out, start: null } : out;
}
// How long until there is anything to let go of, in ms; null for nothing.
export function leftIn({ match, start }, now) {
  const at = [match && match.at + LEFT + 1, start && start.at + START_FRESH].filter(Boolean);
  return at.length ? Math.max(0, Math.min(...at) - now) : null;
}

/* Whether the match in play is called here though nobody has opened its scoreboard: set up here (start, as it stood before the Watch
   was heard), or begun within the hour of one that was called (calls, as last heard of at calledAt), with iPhone still in the bag beside the
   speaker. That one may be no finished match: ended in its warm-up, before a point, it isn't kept. */
export const SOON = 60 * 60 * 1000;
export function calledOn({ match, calls, calledAt }, start) {
  if (!match || match.id === calls) return false;
  if (start && (start.match ? match.id === start.id : match.id >= start.id)) return true;
  return !!calls && match.id > calls && match.at - calledAt < SOON;
}

export const readMatches = (list) => (Array.isArray(list) ? list.map(readMatch).filter(Boolean) : []);

/* mine with what the Watch says taken in. An older copy of the match changes nothing; one no longer over, its last point
   taken back, leaves the finished ones until it is over again. The Watch saying how things stand, and no match among them,
   has none: one still shown here is let go of. One ended here (letGo) is played on only if a point has been scored since, or
   if another couldn't begin for it. gone: the ids of those deleted here, and dropped the names taken off here, which don't
   return. */
export function takeIn(mine, theirs) {
  if (!theirs || typeof theirs !== 'object') return mine;
  // sentAt: all of how things stand, not a finished match by itself. Each comes twice, by two ways that keep no order between them: one that a
  // later word has passed on the way has nothing to add, and would put things back as they were (a warm-up made longer by one tap after
  // another). By more than a minute, it is the Watch's clock that was put back
  if (theirs.sentAt < mine.toldAt && mine.toldAt - theirs.sentAt < 60000) return mine;
  const none = theirs.match == null && !theirs.finished && Number(theirs.sentAt) > 0 && !!mine.match && mine.match.id !== theirs.cleared && theirs.sentAt > mine.match.at;
  const out = none ? letGo(mine, theirs.sentAt) : { ...mine };
  const gone = names(out.gone);
  const keep = (m) => { if (m && !gone.includes(m.id)) out.matches = withMatch(out.matches, m); };
  const heard = Number(theirs.renamed) || 0;
  const told = asNamed(readMatch(theirs.match), out.renames, heard);
  if (typeof theirs.cleared === 'string' && theirs.cleared) out.cleared = theirs.cleared;
  // put away there, and taken up again since: it stands over the copy of it that is over (match.js AGAIN)
  const finished = told && !isOver(told) && (out.matches || []).find((m) => m.id === told.id);
  if (finished && told.id === out.cleared && theirs.cleared !== told.id && newer(finished, told) === told) out.cleared = '';
  if (told && told.id === out.calls) out.calledAt = told.at;
  const { start, ended } = out;
  let here = !!told && !!ended && told.id === ended.id; // ended here, or let go of
  if (here && !isOver(told) && (told.at > ended.at || (start && theirs.refused === askOf(start)))) {
    here = false;
    out.ended = null;
    out.matches = (out.matches || []).filter((m) => m.id !== told.id);
  }
  const was = out.match;
  // (one being played there is what there is, whichever was over here before)
  if (told && !here && told.id !== out.cleared) out.match = out.match && isOver(out.match) && !isOver(told) && out.match.id !== told.id ? told : newer(out.match, told);
  // another has begun, and how the one before it ended was never heard
  if (was && out.match !== was && out.match.id !== was.id && !isOver(was)) keep(endMatch(was, was.at).match);
  if (out.match && out.match.id === out.cleared) out.match = null;
  // begun there, or one after it; or not to be, for another match in play. One to be played on has been seen to there whatever came of it: taken
  // back again, perhaps, before anything of it was heard here
  if (start && (start.match ? (told && !here && told.id === start.id && !isOver(told)) || theirs.refused === askOf(start) || Number(theirs.ruled) >= start.at
    : (told && told.id >= start.id) || [theirs.finished && theirs.finished.id, theirs.cleared, theirs.refused].includes(start.id))) out.start = null;
  // the Watch says so for as long as it lasts, and no longer
  if (told) {
    const on = !!out.match && out.match.id === told.id && !isOver(told);
    out.rest = on ? restOf(theirs.rest) : null;
    out.warm = on && !told.won ? warmOf(theirs.warm) : null;
  }
  if (!out.match) { out.rest = null; out.warm = null; }
  if (out.rules && (!out.match || out.match.id !== out.rules.id || isOver(out.match) || Number(theirs.ruled) >= out.rules.at)) out.rules = null;
  if (out.opens && (!out.match || out.match.id !== out.opens.id || Number(theirs.opened) >= out.opens.at)) out.opens = null;
  if (told) {
    if (isOver(told)) keep(told);
    else if (here) keep(endMatch(told, told.at, ended.retired).match);
    else out.matches = (out.matches || []).filter((m) => m.id !== told.id || newer(m, told) === m);
  }
  // sent as it was won, and perhaps passed on the way by news that its last point was taken back
  const over = asNamed(readMatch(theirs.finished), out.renames, heard);
  if (over && !(out.match && out.match.id === over.id && !isOver(out.match) && newer(out.match, over) === out.match)) keep(over);
  // a toss being made there: what may be said of it
  if (theirs.sentAt) out.tossing = theirs.toss ? tossLines(setupOf(theirs.toss.setup), Number(theirs.toss.way) || 0, [0, 1].includes(theirs.toss.won) ? theirs.toss.won : null) : null;
  if (theirs.people) out.people = remember(out.people, names(theirs.people).filter((n) => !names(out.dropped).includes(n)));
  // Raised Arm as the Watch has it, if that is the later word on it
  if (theirs.arm) out.arm = armHeard(out.arm, theirs.arm);
  if (theirs.twist) out.twist = armHeard(out.twist, theirs.twist);
  // whether it has a warm-up of any length (setup.js rules): one from before 1.5.0 (20) says nothing of it
  if (theirs.sentAt) {
    out.minutes = theirs.minutes === true;
    // and whether a match's rules can be changed as it is played, and one that is over taken up again: from build 24
    out.changes = typeof theirs.ruled === 'number';
    out.toldAt = theirs.sentAt;
  }
  return out;
}
