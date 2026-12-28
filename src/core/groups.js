/* The players of your groups in The Tennis Broker, for Who's Playing? (Francisco, 25 December 2026: "Can it connect to tennis
   broker groups to access players list, etc?", then signing in with that account). A group is { ref, name, me, players },
   its players { id, name, say } A to Z as The Tennis Broker answers them (src/broker.js); me is which of them you are, and
   say how a name is said where it isn't as it is written, or null.

   In a list they are by their name in full; in a match, on the scoreboard and out loud by their first, as every player here
   is, with an initial only where two would be the same. `links` remembers who is who: { [name as kept here, in small
   letters]: { full, say, own } }, own once their name here was changed by hand (rename.js), which is then said as it is written. Plain rules, tested (test/groups.test.mjs). */
import { cleanName } from './match.js';

const small = (s) => s.toLowerCase();
const text = (v, most = 60) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, most) : '');
const firstOf = (full) => cleanName(full.split(' ')[0]);

export function readGroups(list) {
  if (!Array.isArray(list)) return [];
  return list.map((g) => {
    if (!g || typeof g !== 'object' || !text(g.ref)) return null;
    const seen = new Set();
    const players = (Array.isArray(g.players) ? g.players : [])
      .map((p) => ({ id: Number(p && p.id), name: text(p && p.name), say: text(p && p.say) || null }))
      .filter((p) => Number.isFinite(p.id) && p.name && !seen.has(p.id) && seen.add(p.id));
    return { ref: text(g.ref), name: text(g.name) || 'Unnamed Group', me: players.some((p) => p.id === g.me) ? g.me : null, players };
  }).filter(Boolean);
}

// You first, then everyone else as they came.
export const inOrder = (group) => [...group.players.filter((p) => p.id === group.me), ...group.players.filter((p) => p.id !== group.me)];

/* The name somebody of a group goes by here: the one they already have, else their first name, else that with as much of
   their last as tells them from everyone else. people: the players kept here. A first name typed here before is taken to
   be them where the group has nobody else of that name. */
export function keptAs(full, { people, links, group }) {
  const had = people.find((n) => links[small(n)] && small(links[small(n)].full) === small(full));
  if (had) return had;
  const first = firstOf(full);
  const taken = (name) => people.some((n) => small(n) === small(name));
  const sole = group.players.filter((p) => small(firstOf(p.name)) === small(first)).length < 2;
  if (sole && !links[small(first)]) return people.find((n) => small(n) === small(first)) || first;
  const last = full.split(' ').slice(1).pop() || '';
  const others = group.players.filter((p) => p.name !== full && small(firstOf(p.name)) === small(first)).map((p) => small(p.name.split(' ').slice(1).pop() || ''));
  for (let k = 1; k < last.length; k++) {
    const name = cleanName(`${first} ${last.slice(0, k)}.`);
    if (!taken(name) && !others.some((o) => o.startsWith(small(last.slice(0, k))))) return name;
  }
  const whole = cleanName(full);
  for (let n = 2, name = whole; ; name = cleanName(`${whole.slice(0, 16)} ${n++}`)) if (!taken(name)) return name;
}

// links with somebody picked, and without anyone no longer kept here.
export function linked(links, people, name, { name: full, say }) {
  const here = new Set([...people, name].map(small));
  return Object.fromEntries([...Object.entries(links).filter(([k]) => here.has(k)), [small(name), { full, say: say || null }]]);
}
export const readLinks = (l) => (l && typeof l === 'object' && !Array.isArray(l) ? Object.fromEntries(Object.entries(l).filter(([, v]) => v && text(v.full)).map(([k, v]) => [k, { full: text(v.full), say: text(v.say) || null, ...(v.own === true ? { own: true } : null) }])) : {});

/* Say It As (Players' Names): how a name is said, typed out by whoever heard the voice get it wrong, as The Tennis Broker has for its
   players. sayings is { [the name as the umpire says it, in small letters]: how it sounds }, so everyone of one name is said one way.
   Anything the voice would take for a direction (its delivery is in square brackets) is left out. */
const SAY_MOST = 40;
const sound = (typed) => (typeof typed === 'string' ? text(typed.replace(/[\[\]<>{}]/g, ' '), SAY_MOST) : '');
export const readSayings = (s) => (s && typeof s === 'object' && !Array.isArray(s)
  ? Object.fromEntries(Object.entries(s).map(([k, v]) => [small(text(k)), sound(v)]).filter(([k, v]) => k && v)) : {});
// sayings with this name said so: as it is written again where nothing is typed, or only the name itself
export function withSaying(sayings, spoken, typed) {
  const { [small(spoken)]: had, ...rest } = sayings;
  const to = sound(typed);
  return to && small(to) !== small(spoken) ? { ...rest, [small(spoken)]: to } : rest;
}

/* What the voice is asked for, for a name or a pair's ("Ana and Sam L."): how it is said where that is known, and the whole
   name for one with an initial, which no umpire would read out. What was typed here (sayings) comes before what The Tennis Broker has. */
export const saidAs = (spoken, links, sayings = {}) => spoken.split(' and ').map((name) => {
  if (sayings[small(name)]) return sayings[small(name)];
  const who = links[small(name)];
  if (!who || who.own) return name;
  const whole = small(name) !== small(firstOf(who.full));
  if (!who.say) return whole ? who.full : name;
  const said = who.say.split(' ');
  // "Pree-ya Shah" for Priya Shah: the first of it is how Priya is said
  return whole || said.length !== who.full.split(' ').length ? who.say : said[0];
}).join(' and ');
