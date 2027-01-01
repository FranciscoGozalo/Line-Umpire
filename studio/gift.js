/* The patch that is given to everybody, by itself on its own page (src/screens/Gift.js), sewn on by tapping it (core/achievements.js). Only what is in
   colour is drawn here: until it is sewn on, the undyed one is the app's own picture, under this.

     giving(canvas, { id, taps })   from a tap to the next: answers (ms since the tap, or since the page opened) → whether its last stitch has just
                                    gone in. Before the last tap a soft band of its colours passes over it, now and then, and at once as it is
                                    tapped; with the last it is sewn whole, one thread from the first stripe to the border, and a light passes over it. */
import { TAPS } from '../src/core/achievements.js';
import { large, workOf } from './bag.js';
import { sew } from './stitch.js';

const SIZE = 660;
const [FIRST, EVERY, PASSES] = [900, 3600, 1500]; // the band: when it first comes, how often, and for how long
const [QUICK, RESTS] = [620, 2400]; // and as it is tapped, and how long there is then none
const [WAITS, SEWS, SHINES] = [120, 5200, 1100];
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const sheet = () => Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });

let whole = null; // { id, art }: all of it, as it is once it is sewn
const wholeOf = (id) => { if (!whole || whole.id !== id) whole = { id, art: large(id, SIZE) }; return whole.art; };
let layer = null;
// A soft band of a picture, on its way from one side to the other (p: 0 to 1); lit: of light, and not of its own colours.
function band(g, art, p, most, lit) {
  if (p <= 0 || p >= 1) return;
  if (!layer) layer = sheet();
  const q = layer.getContext('2d');
  q.globalCompositeOperation = 'source-over';
  q.clearRect(0, 0, SIZE, SIZE);
  q.drawImage(art, 0, 0);
  if (lit) { q.globalCompositeOperation = 'source-atop'; q.fillStyle = '#FFFFFF'; q.fillRect(0, 0, SIZE, SIZE); }
  const at = SIZE * (-0.4 + 1.8 * ease(p));
  const [x, y] = [SIZE * 0.3, SIZE * 0.12];
  const d = q.createLinearGradient(at - x, SIZE / 2 - y, at + x, SIZE / 2 + y);
  for (const [s, a] of [[0, 0], [0.25, 0.3], [0.5, 1], [0.75, 0.3], [1, 0]]) d.addColorStop(s, `rgba(0,0,0,${a})`);
  q.globalCompositeOperation = 'destination-in';
  q.fillStyle = d;
  q.fillRect(0, 0, SIZE, SIZE);
  g.globalAlpha = most;
  g.drawImage(layer, 0, 0);
  g.globalAlpha = 1;
}

export function giving(canvas, { id, taps }) {
  if (canvas.width !== SIZE) canvas.width = SIZE;
  if (canvas.height !== SIZE) canvas.height = SIZE;
  const g = canvas.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  const art = wholeOf(id);
  if (taps < TAPS) {
    return (ms) => {
      g.clearRect(0, 0, SIZE, SIZE);
      const since = ms - (taps ? RESTS : FIRST);
      if (taps && ms < QUICK) band(g, art, ms / QUICK, 0.95);
      else if (since > 0) band(g, art, (since % EVERY) / PASSES, 0.95);
      return false;
    };
  }
  const work = workOf(id);
  const own = sheet(); // as far as it has been sewn, and nothing where it hasn't been
  const a = own.getContext('2d');
  let from = -1e-9; // (from nothing, its cloth would be laid down first, over the undyed one)
  let told = false;
  return (ms) => {
    const v = clamp((ms - WAITS) / SEWS);
    const to = v * 0.62 + ease(v) * 0.38; // as one thread, only a little slower to begin and to end
    if (to > Math.max(from, 0)) { sew(a, SIZE, work, from, to); from = to; }
    const after = ms - WAITS - SEWS;
    if (after > 260 + SHINES && told) return false;
    g.clearRect(0, 0, SIZE, SIZE);
    if (after < 200) g.drawImage(own, 0, 0);
    if (after > 0) { g.globalAlpha = clamp(after / 200); g.drawImage(art, 0, 0); g.globalAlpha = 1; band(g, art, (after - 120) / SHINES, 0.5, true); }
    if (v < 1 || told) return false;
    told = true;
    return true;
  };
}
