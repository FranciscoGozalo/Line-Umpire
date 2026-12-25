/* The narrator recorded for a reel as it is made (src/narrator.js): what is asked for, and in what order. A line is recorded
   once and kept by its words and delivery, so the same reel made again, or another with the same page, costs nothing. */
const AT_ONCE = 2; // more and ElevenLabs refuses some

export const spokenIn = (reel) => reel.scenes.flatMap((s) => s.parts).filter((p) => p.who === 'narrator' && p.spoken);

/* Records what a reel says that isn't recorded yet, and gives the reel again, as long as its lines now turn out to be.
     reelNow()     the reel, by the lengths known now
     textOf(part)  what is asked of the voice for a line
     there(text)   whether that is recorded
     record(text)  records it: 'ready', or what stopped it
   Answers { state: 'ready', reel }, or { state } with what stopped it; what was recorded stays recorded. */
export async function narrated({ reelNow, textOf, there, record, onProgress = () => {}, cancelled = () => false }) {
  const all = [...new Set(spokenIn(reelNow()).map(textOf))];
  const left = all.filter((t) => !there(t));
  let done = all.length - left.length;
  let stopped = null;
  const one = async () => {
    while (left.length && !stopped) {
      const state = await record(left.shift());
      if (cancelled()) stopped = stopped || 'cancelled';
      else if (state !== 'ready') stopped = stopped || state;
      else onProgress(++done, all.length);
    }
  };
  if (left.length) onProgress(done, all.length);
  await Promise.all(Array.from({ length: AT_ONCE }, one));
  return stopped ? { state: stopped } : { state: 'ready', reel: reelNow() };
}

// How long a recording lasts, from its first bytes in base64 (a WAV's header) and its length; 0 where it isn't one.
export function wavSeconds(base64) {
  if (!base64) return 0;
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const byte = (n) => {
    const at = Math.floor(n / 3) * 4;
    const v = [0, 1, 2, 3].reduce((x, i) => x * 64 + Math.max(0, ABC.indexOf(base64[at + i])), 0);
    return (v >> (16 - 8 * (n % 3))) & 255;
  };
  const text = (n) => String.fromCharCode(byte(n), byte(n + 1), byte(n + 2), byte(n + 3));
  const number = (n) => byte(n) + byte(n + 1) * 256 + byte(n + 2) * 65536 + byte(n + 3) * 16777216;
  if (text(0) !== 'RIFF') return 0;
  let rate = 0;
  for (let n = 12; n < 4096;) {
    const size = number(n + 4);
    if (text(n) === 'fmt ') rate = number(n + 16);
    if (text(n) === 'data') return rate ? size / rate : 0;
    n += 8 + size + (size % 2);
  }
  return 0;
}
