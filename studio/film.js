/* Filming a reel on iPhone: the canvas is drawn as it plays and WebKit's own recorder films it, in the time the reel
   takes, with its sound mixed in: the music, lowered while the umpire speaks, and the umpire. */
import { secondsIn } from './length.js';

const TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
const MUSIC = 0.63;
const UNDER = 0.22; // the music while the umpire speaks
const HUSH = 0.03; // and in a trailer's silence
const CALL_AT = 0.45; // seconds in, as the names arrive
const PAUSE = 0.28; // between two sentences
const SHORT = 1; // a film this many seconds shorter than it should be was cut off

export const canFilm = () => typeof window.MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;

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
async function decoded(c, base64) {
  if (!base64) return null;
  // a recording as the app sends it, or already as its bytes
  const bytes = typeof base64 === 'string' ? Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0)).buffer : base64.slice(0);
  return new Promise((ok) => {
    const p = c.decodeAudioData(bytes, ok, () => ok(null));
    if (p && p.catch) p.catch(() => ok(null));
  });
}

/* music: a track in base64, or null. call: sentences, each a list of recordings in base64 with whether the sentence
   goes on straight after ({ data, on }). cues: a trailer's, each at its own moment: { at (seconds), ms, data: its
   recordings, one after another ([] for a line nobody has recorded), hush: true for its silence }. aloud: played as it is
   rather than kept for a film. */
export async function mix(length, music, call, cues = [], aloud = false) {
  const c = await sound();
  if (!c || (!music && !call.length && !cues.length)) return null;
  const track = await decoded(c, music);
  const parts = [];
  let at = CALL_AT;
  for (const [n, sentence] of call.entries()) {
    if (n) at += PAUSE;
    for (const { data } of sentence) {
      const buffer = await decoded(c, data);
      if (!buffer) continue;
      parts.push({ buffer, at });
      at += buffer.duration;
    }
  }
  const spans = []; // when the music gives way, to what, in order
  for (const cue of cues) {
    let end = cue.at;
    for (const data of cue.data || []) {
      const buffer = await decoded(c, data);
      if (!buffer) continue;
      parts.push({ buffer, at: end });
      end += buffer.duration;
    }
    if (cue.hush) spans.push([cue.at, cue.at + cue.ms / 1000, HUSH]);
    else if (end > cue.at) spans.push([cue.at, end, UNDER]);
  }
  if (!track && !parts.length) return null;
  const to = aloud ? c.destination : c.createMediaStreamDestination();
  const playing = [];
  const start = () => {
    const now = c.currentTime + 0.05;
    const put = (buffer, when, gain) => {
      const src = c.createBufferSource();
      src.buffer = buffer;
      src.connect(gain).connect(to);
      src.start(when);
      playing.push(src);
    };
    if (track) {
      const g = c.createGain();
      g.gain.setValueAtTime(MUSIC, now);
      let level = MUSIC;
      spans.forEach(([from, to, low], i) => {
        const next = spans[i + 1];
        g.gain.setValueAtTime(level, now + Math.max(0, from - 0.3));
        g.gain.linearRampToValueAtTime(low, now + Math.max(0.01, from));
        g.gain.setValueAtTime(low, now + to);
        level = low;
        // up again between two, where there is the time to be heard
        if (!next || next[0] - to > 1.1) { g.gain.linearRampToValueAtTime(MUSIC, now + to + (low === HUSH ? 0.12 : 0.45)); level = MUSIC; }
      });
      if (parts.length && !cues.length) {
        g.gain.setValueAtTime(MUSIC, now + Math.max(0, CALL_AT - 0.3));
        g.gain.linearRampToValueAtTime(UNDER, now + CALL_AT);
        g.gain.setValueAtTime(UNDER, now + at);
        g.gain.linearRampToValueAtTime(MUSIC, now + at + 0.6);
      }
      // a track longer than the reel is let down at its end
      if (track.duration > length + 0.3) {
        g.gain.setValueAtTime(MUSIC, now + length - 1.2);
        g.gain.linearRampToValueAtTime(0, now + length);
      }
      put(track, now, g);
    }
    const voice = c.createGain();
    voice.gain.value = 1;
    for (const p of parts) put(p.buffer, now + p.at, voice);
  };
  return { stream: to.stream, start, stop: () => playing.forEach((x) => { try { x.stop(); } catch (e) { /* over */ } }) };
}

/* Films draw(ms) from 0 to ms. Resolves to { blob, ext, silent }: silent when a sound was asked for and couldn't be
   played. cancelled(): asked at every frame. */
export async function film({ canvas, ms, draw, music, call, cues, onProgress, cancelled }) {
  const mixed = await mix(ms / 1000, music, call || [], cues || []);
  const video = canvas.captureStream(30);
  const stream = mixed ? new MediaStream([...video.getVideoTracks(), ...mixed.stream.getAudioTracks()]) : video;
  const type = TYPES.find((t) => window.MediaRecorder.isTypeSupported && window.MediaRecorder.isTypeSupported(t)) || '';
  // enough for the wide green to stay one even colour, and a whole picture every two seconds where that can be asked
  const rec = new window.MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 8000000, videoKeyFrameIntervalDuration: 2000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  let hidden = false;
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
  if (seconds != null && seconds < ms / 1000 - SHORT) throw new Error('short');
  return { blob, ext: mime.includes('mp4') ? 'mp4' : 'webm', silent: !mixed && !!(music || (call && call.length) || (cues && cues.length)) };
}
