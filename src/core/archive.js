/* Matches put away (Francisco, 1 January 2027: "I saw no way to remove/delete a season I previously created nor a way to archive individual
   matches. The swiper left deletes perhaps swipe right archives?"). One that is archived is out of History's list and of every figure: Home, Trends,
   Players, records, the year and the seasons. It has its own page all the same, with its reel and its report, and is kept with the others under
   Archived in History, to be put back whenever one likes. What it won stays won: a patch is sewn on for good (core/achievements.js).

   They are kept by themselves, as { id: ms }: when it was archived, or, below zero, when it was put back. So of two iPhones' the later word on each
   match stands, and neither is lost to the other's.

     readArchived(v)                   what was kept of them
     isArchived(archived, id)
     archive(archived, id, on, at)     with one put away, or back; the same object where nothing changes
     bothArchived(mine, theirs)        two iPhones' as one; mine itself where theirs say nothing newer
     forgotten(archived, id)           with nothing said of one, as it is deleted
     parted(matches, archived)         { counted, away }: the matches themselves, in the order they were */
const later = (a, b) => Math.abs(a || 0) >= Math.abs(b || 0);

export const readArchived = (v) => Object.fromEntries(Object.entries(v && typeof v === 'object' && !Array.isArray(v) ? v : {}).filter(([id, at]) => Number.isFinite(Date.parse(id)) && Number.isFinite(at) && at !== 0));
export const isArchived = (archived, id) => archived[id] > 0;
export function archive(archived, id, on, at = Date.now()) {
  if (isArchived(archived, id) === on) return archived;
  // later than whatever was last said of it, whatever this iPhone's clock has done since
  const when = Math.max(at, Math.abs(archived[id] || 0) + 1);
  return { ...archived, [id]: on ? when : -when };
}
export function bothArchived(mine, theirs) {
  const newer = Object.entries(theirs).filter(([id, at]) => !later(mine[id], at));
  return newer.length ? { ...mine, ...Object.fromEntries(newer) } : mine;
}
export function forgotten(archived, id) {
  if (!(id in archived)) return archived;
  const { [id]: gone, ...rest } = archived;
  return rest;
}

const NONE = [];
export function parted(matches, archived) {
  const away = matches.filter((m) => isArchived(archived, m.id));
  return away.length ? { counted: matches.filter((m) => !isArchived(archived, m.id)), away } : { counted: matches, away: NONE };
}
