/* How long a recording lasts, from its bytes in base64: iPhone's copies are M4A (tools/voice-files.mjs), a browser's WAV. 0 where
   it can't be told. */
import { secondsIn } from '../../studio/length.js';
import { wavSeconds } from './narrator.js';

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const AT = new Uint8Array(128);
for (let i = 0; i < ABC.length; i++) AT[ABC.charCodeAt(i)] = i;

function bytesOf(base64) {
  const n = base64.replace(/=+$/, '').length;
  const out = new Uint8Array(Math.floor((n * 3) / 4));
  for (let i = 0, o = 0; i < n; i += 4) {
    const v = [0, 1, 2, 3].reduce((x, k) => (x << 6) | (i + k < n ? AT[base64.charCodeAt(i + k) & 127] : 0), 0);
    for (let k = 16; k >= 0 && o < out.length; k -= 8) out[o++] = (v >> k) & 255;
  }
  return out;
}

export const soundSeconds = (base64) => (base64 ? wavSeconds(base64) || secondsIn(bytesOf(base64).buffer) || 0 : 0);
