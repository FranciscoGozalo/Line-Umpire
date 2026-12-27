/* Whoever played by their initials alone, for what leaves this iPhone: a picture, a report, a reel, a match's link (Francisco, 27 December
   2026, among what was missing: "Initials as a choice on anything shared").

     withInitials(match)   the match with M for Morag; Sa and Sh for Sam and Shona, who would be the same; and a number after two who
                           still are */
export function initialsOf(names) {
  const all = [...new Map(names.filter(Boolean).map((n) => [n.toLowerCase(), n])).values()];
  const first = (n) => n.split(/\s+/).map((w) => Array.from(w)[0]).filter((c) => /[\p{L}\p{N}]/u.test(c)).slice(0, 3).join('').toUpperCase() || Array.from(n)[0];
  const more = (n) => { const [a, ...rest] = Array.from(n); return rest.length && !/\s/.test(n) ? `${a.toUpperCase()}${rest[0].toLowerCase()}` : first(n); };
  const twice = (list) => list.filter((x) => list.indexOf(x) !== list.lastIndexOf(x));
  const short = all.map(first);
  const longer = all.map((n, i) => (twice(short).includes(short[i]) ? more(n) : short[i]));
  const seen = new Map();
  return new Map(all.map((n, i) => {
    const by = longer[i];
    if (!twice(longer).includes(by)) return [n.toLowerCase(), by];
    seen.set(by, (seen.get(by) || 0) + 1);
    return [n.toLowerCase(), `${by}${seen.get(by)}`];
  }));
}
export function withInitials(match) {
  const to = initialsOf(match.setup.players.flat());
  return { ...match, setup: { ...match.setup, players: match.setup.players.map((pair) => pair.map((n) => (n ? to.get(n.toLowerCase()) : n))) } };
}
