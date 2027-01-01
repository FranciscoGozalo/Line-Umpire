/* The matches made up to look around the app with, before there are enough of one's own (Francisco, 29 December 2026: "I only have 1 match so
   far. Perhaps create a demo mode"), as The Tennis Broker has a group to try. They are matches and players as umpire.js has its own, and
   whatever is changed among them, a name put right or a match deleted, is changed among them alone. src/sample.js holds them while they
   are open; nothing here knows of anybody's own. */
import { archive } from './archive.js';
import { cleanName, setupOf } from './match.js';
import { playedIn, renamed, renaming } from './rename.js';
import { matchesToLookAt } from './sample.js';
import { corrected, remember } from './state.js';

export function sampled(now) {
  const matches = matchesToLookAt(now);
  // as they would have been added: whoever has played last first
  const people = remember([], matches.flatMap((m) => m.setup.players.flat()));
  return { matches, people, match: null, start: null, setup: setupOf({}), links: {}, dropped: [], renames: [], archived: {} };
}

/* What a page changes, each as umpire.js does it to one's own: from what there is, { to: what there is then, said: what it answers }. */
export const CHANGES = {
  addPlayer(mine, typed) {
    const name = cleanName(typed);
    if (!name) return { to: mine, said: null };
    const said = mine.people.find((n) => n.toLowerCase() === name.toLowerCase()) || name;
    return { to: { ...mine, people: remember(mine.people, [said]) }, said };
  },
  removePlayer: (mine, name) => ({ to: { ...mine, people: mine.people.filter((n) => n !== name) } }),
  wouldRename: (mine, name, typed) => ({ to: mine, said: renaming(mine, name, typed) }),
  renamePlayer(mine, name, typed) {
    const { state, to } = renaming(mine, name, typed);
    if (state !== 'new' && state !== 'one') return { to: mine, said: null };
    return { to: renamed(mine, name, to, 0), said: { to, ids: playedIn(mine.matches, name) } };
  },
  correct(mine, id, change) {
    const matches = corrected(mine.matches, id, change);
    if (matches === mine.matches) return { to: mine, said: false };
    const used = matches.find((m) => m.id === id).setup.players.flat().filter(Boolean);
    return { to: { ...mine, matches, people: [...mine.people, ...used.filter((n) => !mine.people.includes(n))] }, said: true };
  },
  archiveMatch: (mine, id, on) => ({ to: { ...mine, archived: archive(mine.archived, id, on) } }),
  forget: (mine, id) => ({ to: { ...mine, matches: mine.matches.filter((m) => m.id !== id) } }),
};
