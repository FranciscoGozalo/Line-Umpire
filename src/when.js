/* When a match was, as this iPhone writes days and times. */
export function dayOf(id) {
  const d = new Date(id);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}
export function whenWords(id) {
  const d = new Date(id);
  if (Number.isNaN(d.getTime())) return '';
  return `${dayOf(id)}, ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
}
// For a file's name, in the order files sort in: "2026-12-20 10.32", by this iPhone's clock.
export function stampOf(id) {
  const d = new Date(id);
  const two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}`;
}
