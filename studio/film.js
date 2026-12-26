/* Filming a reel on iPhone: the canvas is drawn as it plays and WebKit's own recorder films it, in the time the reel
   takes, with its sound mixed in: the music, the umpire's calls and the narrator, each at its own moment. */
import { silenceIn } from '../src/core/songs.js';
import { secondsIn } from './length.js';

const TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
const MUSIC = 0.63;
const UNDER = 0.22; // the music while someone speaks
const HUSH = 0.03; // and in a silence
const DOWN = 0.3; // seconds it takes to give way, and to come back
const BACK = 0.5;
const BETWEEN = 1.1; // it comes up again between two voices only where there is this long to hear it
const JOIN = 0.8; // from one playing of a track to the next, in a reel longer than it
const VOICE = 0.166; // how loud a voice is: the umpire's recordings are all about this
const SHORT = 1; // a film this many seconds shorter than it should be was cut off

export const canFilm = () => typeof window.MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;

/* How loud the music is all through: [[seconds, gain], …], straight from each to the next. spans: when it gives way, in
   order, [from, to, how far it goes down]. */
export function levels(spans) {
  const points = [[0, MUSIC]];
  const put = (t, v) => points.push([Math.max(points[points.length - 1][0], t), v]);
  let now = MUSIC;
  spans.forEach(([from, to, low], i) => {
    const next = spans[i + 1];
    put(from - DOWN, now);
    put(from, low);
    put(to, low);
    now = low;
    if (!next || next[0] - to > BETWEEN) { put(to + (low === HUSH ? 0.12 : BACK), MUSIC); now = MUSIC; }
  });
  return points;
}
/* When a track is played, for a reel of this length: once; or where it is shorter than the reel twice over, or where it is longer
   from part of the way in, so that its last chord is always the reel's last. Of two, one gives way to the other in a silence, or
   else under a voice, where it isn't heard to.
   [{ at (when it starts: before the reel does, where it is longer), from, to (when it is heard; null: from its start, to its end) }] */
export function playings(length, long, spans = []) {
  if (long > length + 0.3) return [{ at: length - long, from: 0, to: null }];
  if (long >= length - 0.4) return [{ at: 0, from: null, to: null }];
  const second = Math.max(0, length - long);
  const there = spans.map(([a, b, low]) => ({ a: Math.max(a, second), b: Math.min(b, long), low })).filter((x) => x.b - x.a >= JOIN).sort((x, y) => x.low - y.low || y.b - y.a - (x.b - x.a))[0];
  const join = there ? (there.a + there.b - JOIN) / 2 : (second + Math.min(long, length)) / 2 - JOIN / 2;
  return [{ at: 0, from: null, to: join + JOIN }, { at: second, from: join, to: null }];
}

let context = null;
// The page's sound, once it may play it: null when it may not, and the reel is then filmed without.
export async function sound() {
  const Made = window.AudioContext || window.webkitAudioContext;
  if (!Made) return null;
  if (!context || context.state === 'closed') context = new Made();
  if (context.state !== 'running') {
    await Promise.race([context.resume().catch(() => {}), new Promise((ok) => setTimeout(ok, 1500))]);
  }
  return context.state === 'running' ? context : null;
}
async function decoded(c, data) {
  if (!data) return null;
  // a recording as the app sends it, or already as its bytes
  const bytes = typeof data === 'string' ? Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0)).buffer : data.slice(0);
  return new Promise((ok) => {
    const p = c.decodeAudioData(bytes, ok, () => ok(null));
    if (p && p.catch) p.catch(() => ok(null));
  });
}
// How loud a song is, each half second of it.
function halves(buffer) {
  const s = buffer.getChannelData(0);
  const n = Math.round(buffer.sampleRate / 2);
  return Array.from({ length: Math.floor(s.length / n) }, (_, k) => { let sum = 0; for (let j = k * n; j < (k + 1) * n; j += 3) sum += s[j] * s[j]; return Math.sqrt(sum / Math.ceil(n / 3)); });
}
/* When a track's own silence (core/songs.js silenceIn, from its start) is heard in the reel, or null where it isn't, or falls inside
   one the reel has anyway. */
export function gapAt(silence, plays, length, spans = []) {
  if (silence == null) return null;
  const heard = plays.find((p) => { const t = p.at + silence; return t >= Math.max(0, p.from || 0) && t < (p.to == null ? length : p.to); });
  const t = heard && heard.at + silence;
  return heard && !spans.some(([from, to, down]) => down <= HUSH && t >= from - 0.5 && t < to) ? t : null;
}
// What brings a recording to the loudness of the rest: by its louder half, so that its pauses don't count.
function toVoice(buffer) {
  const s = buffer.getChannelData(0);
  const n = Math.round(buffer.sampleRate * 0.05);
  const all = [];
  let peak = 0.001;
  for (let k = 0; k + n <= s.length; k += n) {
    let sum = 0;
    for (let j = k; j < k + n; j++) { sum += s[j] * s[j]; peak = Math.max(peak, Math.abs(s[j])); }
    all.push(sum / n);
  }
  const loud = all.sort((a, b) => b - a).slice(0, Math.ceil(all.length / 2));
  const level = Math.sqrt(loud.reduce((a, b) => a + b, 0) / Math.max(1, loud.length));
  return level > 0.001 ? Math.max(0.5, Math.min(2.5, VOICE / level, 0.95 / peak)) : 1;
}

/* music: a track in base64, or null. cues: what is heard (src/core/reel.js cuesOf), each at its own moment: { at (seconds),
   ms, data: its recordings, one after another ([] for a line nobody has recorded), hush: true for a silence }. gap: where the
   track itself falls silent, or null. */
export async function mix(length, music, cues = []) {
  const c = await sound();
  if (!c || (!music && !cues.some((x) => (x.data || []).length))) return null;
  const track = await decoded(c, music);
  const parts = [];
  const spans = []; // when the music gives way, to what, in order
  for (const cue of cues) {
    let end = cue.at;
    for (const data of cue.data || []) {
      const buffer = await decoded(c, data);
      if (!buffer) continue;
      parts.push({ buffer, at: end, gain: toVoice(buffer) });
      end += buffer.duration;
    }
    if (cue.hush) spans.push([cue.at, cue.at + cue.ms / 1000, HUSH]);
    else if (end > cue.at) spans.push([cue.at, end, UNDER]);
  }
  if (!track && !parts.length) return null;
  const to = c.createMediaStreamDestination();
  const playing = [];
  const start = () => {
    const now = c.currentTime + 0.05;
    const put = (buffer, when, gain) => {
      const src = c.createBufferSource();
      src.buffer = buffer;
      src.connect(gain);
      src.start(Math.max(now, when), Math.max(0, now - when)); // one that began before the reel is part of the way in
      playing.push(src);
    };
    if (track) {
      const g = c.createGain();
      g.connect(to);
      levels(spans).forEach(([t, v], i) => (i ? g.gain.linearRampToValueAtTime(v, now + t) : g.gain.setValueAtTime(v, now + t)));
      for (const p of playings(length, track.duration, spans)) {
        const own = c.createGain();
        own.connect(g);
        if (p.from != null) { own.gain.setValueAtTime(0, now); own.gain.setValueAtTime(0, now + p.from); own.gain.linearRampToValueAtTime(1, now + p.from + JOIN); }
        if (p.to != null) { own.gain.setValueAtTime(1, now + p.to - JOIN); own.gain.linearRampToValueAtTime(0, now + p.to); }
        put(track, now + p.at, own);
      }
    }
    for (const p of parts) {
      const voice = c.createGain();
      voice.gain.value = p.gain;
      voice.connect(to);
      put(p.buffer, now + p.at, voice);
    }
  };
  return { gap: track ? gapAt(silenceIn(halves(track)), playings(length, track.duration, spans), length, spans) : null, stream: to.stream, start, stop: () => playing.forEach((x) => { try { x.stop(); } catch (e) { /* over */ } }) };
}

/* Films draw(ms) from 0 to ms. Resolves to { blob, ext, silent, gap }: silent when a sound was asked for and couldn't be
   played, gap where its music falls silent. cancelled(): asked at every frame. */
export async function film({ canvas, ms, draw, music, cues = [], onProgress, cancelled }) {
  const mixed = await mix(ms / 1000, music, cues);
  const video = canvas.captureStream(30);
  const stream = mixed ? new MediaStream([...video.getVideoTracks(), ...mixed.stream.getAudioTracks()]) : video;
  const type = TYPES.find((t) => window.MediaRecorder.isTypeSupported && window.MediaRecorder.isTypeSupported(t)) || '';
  // enough for the wide green to stay one even colour, and a whole picture every two seconds where that can be asked
  const rec = new window.MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 8000000, videoKeyFrameIntervalDuration: 2000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  let hidden = false;
  let frames = 0;
  const away = () => { if (document.visibilityState === 'hidden') hidden = true; };
  document.addEventListener('visibilitychange', away);
  try {
    await new Promise((ok, no) => {
      rec.onstop = ok;
      rec.onerror = () => no(new Error('stopped'));
      draw(0);
      rec.start(250);
      if (mixed) mixed.start();
      const from = performance.now();
      const tick = () => {
        const t = performance.now() - from;
        // iPhone stops drawing for an app that isn't in front: what was filmed is spoilt
        if (hidden || cancelled()) { rec.onstop = null; try { rec.stop(); } catch (e) { /* stopped */ } no(new Error(hidden ? 'away' : 'cancelled')); return; }
        draw(Math.min(t, ms));
        frames++;
        onProgress(Math.min(1, t / ms));
        if (t < ms + 150) requestAnimationFrame(tick); else rec.stop();
      };
      requestAnimationFrame(tick);
    });
  } finally {
    document.removeEventListener('visibilitychange', away);
    if (mixed) mixed.stop();
    stream.getTracks().forEach((t) => t.stop());
  }
  const mime = (rec.mimeType || type || 'video/mp4').split(';')[0];
  const blob = new Blob(chunks, { type: mime });
  if (!blob.size) throw new Error('empty');
  // held up, iPhone can lose the end of a film and still call it done: that one is never handed over
  const seconds = secondsIn(await blob.arrayBuffer());
  if (seconds != null && seconds < ms / 1000 - SHORT) throw Object.assign(new Error('short'), { more: `${seconds.toFixed(1)} of ${(ms / 1000).toFixed(1)} s, ${frames} frames, ${blob.size} bytes` });
  return { blob, ext: mime.includes('mp4') ? 'mp4' : 'webm', gap: mixed ? mixed.gap : null, silent: !mixed && (!!music || cues.some((x) => (x.data || []).length)) };
}
