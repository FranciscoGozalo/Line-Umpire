// Numbers and scores as the narrator says them (telling.js).
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export function inWords(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${ONES[n % 10]}` : ''}`;
  return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${inWords(n % 100)}` : ''}`;
}
export const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${inWords(n)} times`);
// a score of games or points: "six–one", "three–love", "two–all"
export const score = ([a, b]) => (a === b ? `${a ? inWords(a) : 'love'}–all` : `${a ? inWords(a) : 'love'}–${b ? inWords(b) : 'love'}`);
