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
// From the first of them to the last, where they aren't one day: "Sun 27 Dec – Thu 31 Dec 2026".
export function daysOf(first, last) {
  const [a, b] = [wholeDayOf(first), wholeDayOf(last)];
  if (a === b) return b;
  return `${good(first) && good(last) && good(first).getFullYear() === good(last).getFullYear() ? dayOf(first, good(last)) : a} – ${b}`;
}
// As a file's name has it, with no day of the week: "20 Dec 2026", "20 Dec – 22 Dec 2026".
export function fileDay(first, last = first) {
  const [a, b] = [good(first), good(last)];
  if (!a || !b) return '';
  const words = (d, year) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : null) });
  if (words(a, true) === words(b, true)) return words(b, true);
  return `${words(a, a.getFullYear() !== b.getFullYear())} – ${words(b, true)}`;
}
// Which day it was, by this iPhone's clock: what puts matches together by the day.
export const dayKey = (id) => stampOf(id).slice(0, 10);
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
