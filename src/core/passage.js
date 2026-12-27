/* Sentences recorded several at a time: read as one passage in The Tennis Broker's own delivery, as its calls are, then parted where the
   voice pauses, so that each is a whole recording of its own.

   Asked for one at a time in the very same words, lines this short came out up to two and a half semitones from one another, some low and
   some high; read together they keep within about one, as the sentences of The Tennis Broker's own calls do (measured on 27 December 2026,
   as the umpire's lines were all recorded again). So one or two by themselves are read after others, which are let go of. */
import { HOW, saidOf } from './lines.js';

export const RATE = 24000; // raw 16-bit mono, which can be parted without a decoder
export const MOST = 8; // to a passage: some twenty seconds
const LEAST = 3;
const LEAD = ['Thirty–love.', 'Change ends, please.'];
const BETWEEN = '[long pause]';
const STEP = RATE / 100; // of 10 ms

const leadOf = (lines) => LEAD.slice(0, Math.max(0, LEAST - lines.length));
export const passageOf = (lines, saidAs) => `${HOW} ${[...leadOf(lines).map((t) => saidOf({ own: [t, '', ''] })), ...lines.map((l) => saidOf(l, saidAs))].join(` ${BETWEEN} `)}`;

/* The recording of a passage as its lines': a list of samples for each, or null where it can't be told for certain which is which. The
   pauses between lines are the longest there are, and have to be longer by far than any inside one. bytes: as ElevenLabs sent it. */
export function partsOf(bytes, lines) {
  const samples = new Int16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + (bytes.byteLength & ~1)));
  const count = leadOf(lines).length + lines.length;
  const level = [];
  for (let i = 0; i + STEP <= samples.length; i += STEP) {
    let sum = 0;
    for (let n = i; n < i + STEP; n++) sum += samples[n] * samples[n];
    level.push(Math.sqrt(sum / STEP));
  }
  const loudest = level.reduce((a, b) => Math.max(a, b), 0);
  if (loudest < 300) return null;
  const heard = level.flatMap((l, i) => (l > loudest * 0.02 ? [i] : []));
  const gaps = heard.slice(1).map((h, i) => ({ after: i, long: h - heard[i] })).sort((a, b) => b.long - a.long);
  const between = gaps.slice(0, count - 1);
  if (between.length < count - 1) return null;
  const shortest = between[between.length - 1].long;
  if (shortest < 60 || (gaps[count - 1] && gaps[count - 1].long > shortest * 0.75)) return null;
  const cuts = between.map((g) => g.after).sort((a, b) => a - b);
  const all = [0, ...cuts.map((i) => i + 1)].map((first, i) => [heard[first], heard[i < cuts.length ? cuts[i] : heard.length - 1] + 1]);
  // a click or a breath by itself is nobody's line
  if (all.some(([a, b]) => b - a < 25)) return null;
  return all.slice(count - lines.length).map(([a, b]) => samples.slice(Math.max(0, a * STEP - RATE / 10), b * STEP + RATE / 5));
}

// A WAV file of these samples, for iPhone to tidy and keep (src/keep.js).
export function wavOf(samples) {
  const out = new Uint8Array(44 + samples.length * 2);
  const v = new DataView(out.buffer);
  const text = (at, t) => { for (let i = 0; i < 4; i++) out[at + i] = t.charCodeAt(i); };
  text(0, 'RIFF'); v.setUint32(4, out.length - 8, true); text(8, 'WAVE');
  text(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  text(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, samples[i], true);
  return out;
}
