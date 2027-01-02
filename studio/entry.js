/* The page that draws and films a match's reel, in a web view on iPhone (src/ui/Studio.js). The app asks:
     studio.show(content, still)  the reel playing over and over (still: one picture of it, for Reduce Motion), from its
                                  start unless only its colours or its photograph are new
     studio.photograph(id, data)  a photograph a reel can stand on, before the first content that asks for it (content.photo)
     studio.bag(id, data)         the tennis bag's pictures, before the first content that is of it (bag.js; content.of 'bag'; content.film: it is a film of it,
                                  ball.js, which has two more); 'drawn' once it is, and
                                  'sewn' once a new patch is on it. Of one patch by itself (gift.js; content.of 'patch') only what is in colour is drawn,
                                  again at each tap, and it is 'sewn' after the last
     studio.make({ content, music, cues }) films a reel, telling how far along it is, then hands the film back in
                                  pieces, and keeps it here to be watched
     studio.play(wait)            the film just made, with its sound, in the reel's place, with iPhone's own controls, until
                                  the next show (wait: not until its own button is tapped)
     studio.picture()             what is shown, where it is a picture (picture.js), handed over in pieces as a film is
     studio.cover(n, { photo, look }) a photograph under its layer, in a look, for a report's cover to stand on (photograph.js),
                                  as a JPEG in base64: { type: 'cover', n, data, done } a piece at a time, or { type: 'cover', n, why }
     studio.hear(track)           a song by itself, the reel starting over with it ('heard' once it is over); null stops it
     studio.cancel()
   and it answers with messages: { type: 'ready' | 'progress' | 'piece' | 'done' | 'error' | 'playing' | 'heard' | 'drawn' | 'sewn' }. */
import { filming, firstOf } from './ball.js';
import { brought, broughtBag, drawBag, sewing, waitsBag } from './bag.js';
import { film, canFilm } from './film.js';
import { H, W } from './draw.js';
import { arrived, take, under, waits } from './photograph.js';
import { drawPicture } from './picture.js';
import { giving } from './gift.js';
import { drawFrame, lengthOf, stillMs } from './reel.js';
import { drawYear, drawYearPicture } from './year.js';

// a match, or a year of them; and a picture is of the tennis bag too
const reelAt = (c, ms) => (c.of === 'year' ? drawYear : drawFrame)(canvas, c, ms);
const pictured = (c) => (c.of === 'bag' ? drawBag : c.of === 'year' ? drawYearPicture : drawPicture)(canvas, c);

const canvas = document.getElementById('view');
const screen = document.getElementById('film');
const tell = (m) => {
  const words = JSON.stringify(m);
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(words);
  else window.parent.postMessage(words, '*');
};

let content = null;
let still = false;
let from = 0;
let making = false;
let stop = false;
let drawn = null; // what the still picture was last drawn for
let made = null; // the film just made, for the page itself to play
let rough = false; // a bag is there, and is to be drawn once more, finer (bag.js drawBag)
let sews = null; // a new patch being sewn on the bag: { begin }, and { step } once its stitches are worked out (bag.js sewing)
let rolls = null; // a film of the bag, once it is ready: { of (the content), at (ms) → it as it is then }
let asked = 0; // when it was asked for
let gives = null; // the patch that is given, from one tap to the next (gift.js giving)

function frame(now) {
  requestAnimationFrame(frame);
  if (content && content.of === 'patch') {
    if (!gives) { from = 0; gives = still ? () => false : giving(canvas, content); return; }
    if (!from) from = now;
    if (gives(now - from)) tell({ type: 'sewn' });
    return;
  }
  // one on its way: the reel before stays until it can be drawn
  if (!content || making || !screen.hidden || (content.of === 'bag' ? waitsBag(content.film) : waits(content.photo))) return;
  if (content.film) { rolling(now); return; }
  if (sews) {
    // the bag is there to see before its stitches are worked out, which the page stands still for
    if (!sews.step) { sews.step = sews.begin(); return; }
    if (!from) from = now;
    if (sews.step(now - from)) { sews = null; tell({ type: 'sewn' }); }
    return;
  }
  if (still || content.picture) {
    if (drawn === content) { if (rough) { rough = false; pictured(content); } return; }
    drawn = content;
    rough = false;
    if (content.sew && !still) { from = 0; sews = { begin: sewing(canvas, content), step: null }; }
    else if (content.of === 'bag') rough = !drawBag(canvas, content, true); else if (content.picture) pictured(content); else reelAt(content, stillMs(content));
    if (content.of === 'bag') { tell({ type: 'drawn' }); if (content.sew && still) tell({ type: 'sewn' }); }
    return;
  }
  if (!from) from = now;
  reelAt(content, (now - from) % (lengthOf(content) + 600));
}

/* What it starts on is there at once; the rest is got ready, which the page stands still for, once its colour has been left alone for a moment.
   still: as it ends. */
function rolling(now) {
  if (drawn !== content) {
    drawn = content;
    asked = now;
    rolls = null;
    firstOf(canvas, content);
    tell({ type: 'drawn' });
    return;
  }
  if (rolls && still) return;
  if (!rolls) {
    if (now - asked < 260) return;
    rolls = { of: content, at: filming(canvas, content) };
    from = 0;
    if (still) rolls.at(content.ms);
    return;
  }
  if (!from) from = now;
  rolls.at((now - from) % (content.ms + 900));
}

const said = (c) => c && JSON.stringify({ ...c, look: null, photo: null });
// The film put away, and the reel in its place again.
function away() {
  if (screen.hidden) return;
  screen.pause();
  screen.hidden = true;
  canvas.hidden = false;
}

/* A song is heard as a page's sound rather than mixed (film.js), so that it plays with an iPhone on silent, as its films do. */
const player = new Audio();
let song = null;
function quiet(asked) {
  if (!song) return;
  player.pause();
  URL.revokeObjectURL(song);
  song = null;
  if (asked !== true) tell({ type: 'heard' });
}
player.addEventListener('ended', quiet);
player.addEventListener('error', quiet);
// iPhone may go on calling a match behind the lock (modules/umpire/ios/Voice.swift); a song or a film may not.
document.addEventListener('visibilitychange', () => { if (document.hidden) { quiet(); screen.pause(); } });

const PIECE = 600000; // characters of base64, a multiple of four
async function hand({ blob, ext, silent, gap }) {
  const data = await new Promise((ok, no) => {
    const reader = new FileReader();
    reader.onload = () => ok(String(reader.result).split(',')[1]);
    reader.onerror = () => no(new Error('empty'));
    reader.readAsDataURL(blob);
  });
  for (let i = 0; i < data.length; i += PIECE) tell({ type: 'piece', data: data.slice(i, i + PIECE) });
  tell({ type: 'done', ext, silent, gap });
}

window.studio = {
  photograph(id, data) { take(id, data); },
  bag(id, data) { brought(id, data); },
  show(next, isStill) {
    if (said(content) !== said(next)) from = 0;
    content = next;
    still = !!isStill;
    drawn = null;
    rolls = null;
    sews = null;
    gives = null;
    away();
  },
  async make({ content: wanted, music, cues }) {
    if (making) return;
    quiet();
    away();
    content = wanted;
    if (!canFilm()) { tell({ type: 'error', why: 'unsupported' }); return; }
    making = true;
    stop = false;
    if (made) { URL.revokeObjectURL(made); made = null; }
    let last = 0;
    try {
      if (content.film) {
        await broughtBag(content.film);
        if (!rolls || rolls.of !== content) rolls = { of: content, at: filming(canvas, content) };
        drawn = content;
      } else await arrived(content.photo);
      const filmed = await film({
        canvas, ms: lengthOf(content), music, cues, full: content.film ? 0.42 : undefined, // a ball's bounces are to be heard over it
        draw: content.film ? rolls.at : (ms) => reelAt(content, ms),
        onProgress: (p) => { if (p - last > 0.01 || p === 1) { last = p; tell({ type: 'progress', p }); } },
        cancelled: () => stop,
      });
      made = URL.createObjectURL(filmed.blob);
      await hand(filmed);
    } catch (e) {
      tell({ type: 'error', why: (e && e.message) || 'stopped', more: e && e.more });
    }
    making = false;
    from = 0;
  },
  // A4's shape, cut from the middle of the reel's: what a report's cover is printed on (src/core/report.js)
  async cover(n, { photo, look }) {
    try {
      await arrived(photo);
      const laid = under(photo, look, W, H);
      if (!laid) throw new Error('empty');
      const sheet = Object.assign(document.createElement('canvas'), { width: 1190, height: 1684 });
      const tall = Math.round((W * sheet.height) / sheet.width);
      const g = sheet.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(laid, 0, Math.round((H - tall) / 2), W, tall, 0, 0, sheet.width, sheet.height);
      const data = sheet.toDataURL('image/jpeg', 0.86).split(',')[1];
      if (!data) throw new Error('empty');
      for (let i = 0; i < data.length; i += PIECE) tell({ type: 'cover', n, data: data.slice(i, i + PIECE), done: i + PIECE >= data.length });
    } catch (e) {
      tell({ type: 'cover', n, why: (e && e.message) || 'empty' });
    }
  },
  async picture() {
    try {
      if (content.of === 'bag') await broughtBag();
      pictured(content);
    } catch (e) { tell({ type: 'error', why: 'empty' }); return; }
    canvas.toBlob((blob) => { (blob ? hand({ blob, ext: 'png' }) : Promise.reject(new Error('empty'))).catch((e) => tell({ type: 'error', why: e.message })); }, 'image/png');
  },
  play(wait) {
    if (!made) return;
    quiet();
    if (screen.src !== made) screen.src = made;
    screen.currentTime = 0;
    canvas.hidden = true;
    screen.hidden = false;
    if (wait) return;
    // where it may not start by itself, its own button does
    screen.play().then(() => tell({ type: 'playing' })).catch(() => {});
  },
  hear(track) {
    quiet(true);
    if (!track) return;
    song = URL.createObjectURL(new Blob([Uint8Array.from(atob(track), (c) => c.charCodeAt(0))], { type: 'audio/mpeg' }));
    player.src = song;
    from = 0;
    player.play().catch(quiet);
  },
  cancel() { stop = true; },
};
requestAnimationFrame(frame);
tell({ type: 'ready' });
