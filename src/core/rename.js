/* A player's name put right (Francisco, 27 December 2026: "Like the tennis broker, i would also like to be able to edit the player's
   name"). A player is their name here, so it is changed wherever it stands: among the players, in every match they have played,
   in the one being played, on New Match, and on the Watch, which is told (targets/watch/Start.swift Renamed). Another player's name makes the two
   one, as somebody written two ways is; not where both are in one match, who are two people.

     { from, to, at }   one of them, as it is kept: a match the Watch sends as it had it, begun before then, is given the new name too */
import { cleanName, isOver } from './match.js';

export const RENAMES_KEPT = 40;
const small = (s) => s.toLowerCase();
const same = (a, b) => small(a) === small(b);
const seated = (setup) => (setup.kind === 'doubles' ? setup.players.flat() : [setup.players[0][0], setup.players[1][0]]);
const setups = ({ matches, match, start }) => [...matches, match, start].filter(Boolean).map((m) => m.setup);

/* What a name typed for a player would do: { state, to }.
     none     nothing is typed        same  it is their name already         new  theirs from now on
     one      another player's, or that of somebody no longer kept who has played: the two become one, under `to`, as it is written there
     two      the same, but they have been in one match, so they are two people */
export function renaming(mine, from, typed) {
  const to = cleanName(typed);
  if (!to) return { state: 'none', to };
  if (to === from) return { state: 'same', to };
  if (same(to, from)) return { state: 'new', to };
  const all = setups(mine).map(seated);
  const had = mine.people.find((n) => same(n, to)) || all.flat().find((n) => n && same(n, to));
  if (!had) return { state: 'new', to };
  return { state: all.some((who) => who.some((n) => same(n, from)) && who.some((n) => same(n, to))) ? 'two' : 'one', to: had };
}

const inSetup = (setup, from, to) => (setup.players.flat().some((n) => n && same(n, from)) ? { ...setup, players: setup.players.map((pair) => pair.map((n) => (n && same(n, from) ? to : n))) } : setup);
const inMatch = (m, from, to) => { const setup = m && inSetup(m.setup, from, to); return m && setup !== m.setup ? { ...m, setup } : m; };

// mine with a player's new name everywhere. Asked for only where renaming (above) says new or one.
export function renamed(mine, from, to, now) {
  const { setup } = mine;
  // the two of one name, both picked for the next match, are one seat
  const both = setup.players.flat().some((n) => n && same(n, to)) && !same(from, to);
  const key = small(from);
  const { [key]: link, ...links } = mine.links;
  return {
    ...mine,
    people: mine.people.filter((n) => same(n, from) || !same(n, to)).map((n) => (same(n, from) ? to : n)),
    // said as it is written from now on; who they are in The Tennis Broker is still known
    links: link ? { ...links, [small(to)]: links[small(to)] || { ...link, own: true } } : links,
    matches: mine.matches.map((m) => inMatch(m, from, to)),
    match: inMatch(mine.match, from, to),
    start: mine.start && mine.start.match ? { ...inMatch(mine.start, from, to), match: inMatch(mine.start.match, from, to) } : inMatch(mine.start, from, to),
    setup: { ...inSetup(setup, from, both ? '' : to) },
    dropped: [from, ...mine.dropped.filter((n) => n !== from && n !== to)].slice(0, 40),
    renames: [...mine.renames, { from, to, at: now }].slice(-RENAMES_KEPT),
  };
}

/* A match as the Watch has it, with the names changed since. told: when the last change it has heard of was made, which are in it
   already. A match begun after a change has whoever was meant by then. */
export const asNamed = (match, renames, told = 0) => (match ? (renames || []).filter((r) => r.at > told && Date.parse(match.id) < r.at).reduce((m, r) => inMatch(m, r.from, r.to), match) : match);

export const readRenames = (list) => (Array.isArray(list) ? list.filter((r) => r && typeof r === 'object' && cleanName(r.from) && cleanName(r.to) && Number(r.at) > 0).map((r) => ({ from: r.from, to: r.to, at: Number(r.at) })).slice(-RENAMES_KEPT) : []);

// Which matches a player is in: the ids, for what was written of them (narrator.js).
export const playedIn = (matches, name) => matches.filter((m) => seated(m.setup).some((n) => n && same(n, name))).map((m) => m.id);
// Whether they are in the match being played, or in one on its way to the Watch.
export const playingNow = ({ match, start }, name) => [match && !isOver(match) ? match : null, start].some((m) => m && seated(m.setup).some((n) => n && same(n, name)));

// Their name in words already written ("Ana’s serve"), whole words alone.
const LETTER = /[A-Za-zÀ-ɏ]/;
export function inWords(text, from, to) {
  let out = '';
  for (let i = 0; i < text.length;) {
    const there = text.startsWith(from, i) && !(i && LETTER.test(text[i - 1])) && !LETTER.test(text[i + from.length] || '');
    out += there ? to : text[i];
    i += there ? from.length : 1;
  }
  return out;
}
