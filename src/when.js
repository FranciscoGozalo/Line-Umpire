/* When a match was, as this iPhone writes days and times. */

const good = (id) => { const d = new Date(id); return Number.isNaN(d.getTime()) ? null : d; };
// The day, with its year once that isn't this one: "Sat 20 Dec", "Sat 20 Dec 2025".
export function dayOf(id, now = new Date()) {
  const d = good(id);
  if (!d) return '';
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', ...(d.getFullYear() === now.getFullYear() ? null : { year: 'numeric' }) });
}
// The day alone, for the foot of a chart: "20 Dec".
export const shortDay = (id) => { const d = good(id); return d ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : ''; };
// The same whatever the year is, for what leaves this iPhone and may be read long after.
export const wholeDayOf = (id) => dayOf(id, new Date(0));
// A month's name, with its year once that isn't this one: "December", "December 2025".
export const monthWords = ({ year, month }, now = new Date()) => new Date(year, month, 15).toLocaleDateString(undefined, { month: 'long', ...(year === now.getFullYear() ? null : { year: 'numeric' }) });
// When it began, by this iPhone's clock: { time: "19:30" or "7:30 PM", hour: 19 }.
export function beganAt(id) {
  const d = good(id);
  return d ? { time: clockOf(d), hour: d.getHours() } : { time: '' };
}
export const clockOf = (at) => new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' ');
export const whenWords = (id) => (good(id) ? `${dayOf(id)}, ${beganAt(id).time}` : '');
// For a file's name, in the order files sort in: "2026-12-20 10.32", by this iPhone's clock.
export function stampOf(id) {
  const d = new Date(id);
  const two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}`;
}
