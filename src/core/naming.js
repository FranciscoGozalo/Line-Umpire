/* How a player is named, and where (Francisco, 27 December 2026: "the app breaks with long names like mine", then "there's no need to keep
   repeating a players full name. If same player names use first name and initial. The full name record should appear just on the app. Reels,
   etc, should use first name + initial").

   The whole name is the record: a match keeps it, and the players' list, a player's page and editing a match show it.

   In play (the scoreboard, a card, a list of matches, the numbers, the umpire's calls, a story's sentences) a player goes by the first name
   alone, "Morag"; two in the match with the same first name take a letter of the surname each, "Sam L" and "Sam O", more of it while they
   would still be the same, and no full stop, as it stands inside sentences and is said aloud.

   On what leaves the iPhone (a picture, a reel, a report, a match's link) it is the first name and the surname's initial, "Morag D.", unless
   Full Name or Initials is chosen there.

     namesInPlay(players)            setup.players' own shape, each as said in play
     sharedNames(names, style)       Map of a name in small letters to how it is shown: 'initial', 'full' or 'initials'
     namedFor(match, style)          the match as it is shared; its setup says its names stand as they are (asIs)
     NAME_STYLES, nameStyle(id)      the three ways, as they are offered; the one meant by whatever was kept */
import { initialsOf } from './initials.js';

export const NAME_STYLES = [
  { id: 'initial', title: 'First Name and Initial' },
  { id: 'full', title: 'Full Name' },
  { id: 'initials', title: 'Initials' },
];
export const nameStyle = (id) => (NAME_STYLES.some((s) => s.id === id) ? id : 'initial');

const small = (s) => s.toLowerCase();
const wordsOf = (name) => String(name || '').split(' ').filter(Boolean);
const letters = (word, n) => Array.from(word).slice(0, n).join('');
// each once, as it is first written
const distinct = (names) => { const seen = new Set(); return names.filter((n) => n && !seen.has(small(n)) && seen.add(small(n))); };

// "Sam", "Sam L" (or "Sam L."), "Sam Le"… then "Sam Lee": the first name and `n` letters of the last, whole once it has them all
const firstAnd = (name, n, stop = '') => {
  const all = wordsOf(name);
  if (all.length < 2 || !n) return all[0] || '';
  const last = all[all.length - 1];
  return `${all[0]} ${n >= Array.from(last).length ? last : `${letters(last, n)}${stop}`}`;
};

/* Each of `names` by the first of `forms` under which no two of them are the same, and whole where none tells them apart. */
function apart(names, forms) {
  for (const form of forms) {
    const out = names.map(form);
    if (new Set(out.map(small)).size === names.length) return out;
  }
  return names;
}

/* Each of `names` by `alone`, the short way; those who would then be the same by the first of `forms` that tells them apart. */
function each(names, alone, forms) {
  const all = distinct(names);
  const out = new Map();
  for (const n of all) {
    if (out.has(small(n))) continue;
    const group = all.filter((x) => small(alone(x)) === small(alone(n)));
    const said = group.length < 2 ? [alone(n)] : apart(group, forms);
    group.forEach((x, i) => out.set(small(x), said[i]));
  }
  return out;
}
const playMap = (names) => each(names, (n) => wordsOf(n)[0] || '', [1, 2, 3, 99].map((k) => (x) => firstAnd(x, k)));

const kept = new WeakMap();
export function namesInPlay(players) {
  if (kept.has(players)) return kept.get(players);
  const to = playMap(players.flat());
  const out = players.map((pair) => pair.map((n) => (n ? to.get(small(n)) : n)));
  kept.set(players, out);
  return out;
}
// One name among others it is played with or listed beside
export const inPlay = (name, among = [name]) => (name ? playMap([name, ...among]).get(small(name)) : name);

export function sharedNames(names, style = 'initial') {
  const all = distinct(names);
  if (style === 'initials') return initialsOf(all);
  if (style === 'full') return new Map(all.map((n) => [small(n), n]));
  return each(all, (n) => firstAnd(n, 1, '.'), [2, 3, 99].map((k) => (x) => firstAnd(x, k, '.')));
}

const renamed = (match, to) => ({ ...match, setup: { ...match.setup, asIs: true, players: match.setup.players.map((pair) => pair.map((n) => (n ? to.get(small(n)) || n : n))) } });
export const namedFor = (match, style = 'initial') => (match.setup.asIs ? match : renamed(match, sharedNames(match.setup.players.flat(), nameStyle(style))));
// Several matches told together (a year): one person one name, whichever match they are in
export function allNamedFor(matches, style = 'initial') {
  const to = sharedNames(matches.filter((m) => !m.setup.asIs).flatMap((m) => m.setup.players.flat()), nameStyle(style));
  return matches.map((m) => (m.setup.asIs ? m : renamed(m, to)));
}
