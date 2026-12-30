/* What the umpire says of a match's last point, as the ids of its own recordings (/voice): for whoever hears the calls on its page (live.js). */
import { closing, give } from '../../src/core/match.js';

export function called(m) {
  const n = m.won.length - 1;
  if (n < 0) return [];
  if (m.ended) return closing({ ...m, ended: null, retired: null }, m.retired, m.at).flatMap((s) => s.say || []); // ended by hand
  const less = (x) => (x ? x.slice(0, n) : x);
  const before = { ...m, won: less(m.won), when: less(m.when), faults: less(m.faults), shots: less(m.shots), filled: less(m.filled), pulse: [], second: false, ended: null, retired: null };
  return give(before, Number(m.won[n]), { ends: true, server: true }, m.at).call.flatMap((s) => s.say || []);
}
