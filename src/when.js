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
