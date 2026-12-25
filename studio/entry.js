/* The page that draws and films a match's reel, in a web view on iPhone (src/ui/Studio.js). The app asks:
     studio.show(content, still)  the reel playing over and over (still: one picture of it, for Reduce Motion)
     studio.make({ music, call, cues }) films it, telling how far along it is, then hands the film back in pieces
     studio.cancel()
   and it answers with messages: { type: 'ready' | 'progress' | 'piece' | 'done' | 'error' }. */
import { film, canFilm } from './film.js';
import * as reel from './reel.js';
import * as trailer from './trailer.js';

const canvas = document.getElementById('view');
const tell = (m) => {
  const words = JSON.stringify(m);
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(words);
  else window.parent.postMessage(words, '*');
};

// A match's reel, or its trailer.
const drawFrame = (to, what, ms) => (what.kind === 'trailer' ? trailer.drawTrailer(to, what, ms) : reel.drawFrame(to, what, ms));
const lengthOf = (what) => (what.kind === 'trailer' ? trailer : reel).lengthOf(what);
const stillMs = (what) => (what.kind === 'trailer' ? trailer : reel).stillMs(what);

let content = null;
let still = false;
let from = 0;
let making = false;
let stop = false;
let drawn = null; // what the still picture was last drawn for

function frame(now) {
  requestAnimationFrame(frame);
  if (!content || making) return;
  if (still) {
    if (drawn !== content) { drawFrame(canvas, content, stillMs(content)); drawn = content; }
    return;
  }
  if (!from) from = now;
  drawFrame(canvas, content, (now - from) % (lengthOf(content) + 600));
}

const PIECE = 600000; // characters of base64, a multiple of four
async function hand({ blob, ext, silent }) {
  const data = await new Promise((ok, no) => {
    const reader = new FileReader();
    reader.onload = () => ok(String(reader.result).split(',')[1]);
    reader.onerror = () => no(new Error('empty'));
    reader.readAsDataURL(blob);
  });
  for (let i = 0; i < data.length; i += PIECE) tell({ type: 'piece', data: data.slice(i, i + PIECE) });
  tell({ type: 'done', ext, silent });
}

window.studio = {
  show(next, isStill) {
    content = next;
    still = !!isStill;
    from = 0;
    drawn = null;
  },
  async make({ music, call, cues }) {
    if (making || !content) return;
    if (!canFilm()) { tell({ type: 'error', why: 'unsupported' }); return; }
    making = true;
    stop = false;
    let last = 0;
    try {
      const made = await film({
        canvas, ms: lengthOf(content), music, call, cues,
        draw: (ms) => drawFrame(canvas, content, ms),
        onProgress: (p) => { if (p - last > 0.01 || p === 1) { last = p; tell({ type: 'progress', p }); } },
        cancelled: () => stop,
      });
      await hand(made);
    } catch (e) {
      tell({ type: 'error', why: (e && e.message) || 'stopped' });
    }
    making = false;
    from = 0;
  },
  cancel() { stop = true; },
};
requestAnimationFrame(frame);
tell({ type: 'ready' });
