/* A match's reel on iPhone: studio/'s page in a web view, playing it, and filming it when asked. make() answers with the
   film as a file for the share sheet, and play() shows it here with its sound. (Studio.web.js: the same page in a frame.) */
import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Directory, File, Paths } from 'expo-file-system';
import { WebView } from 'react-native-webview';
import html from '../studio/page';
import photographs from '../studio/photographs';

/* A folder for the next film, so that it can have its match's name however often it is made. The film being shared stays,
   as it may still be read; those before it go. */
function room() {
  const all = new Directory(Paths.cache, 'reels');
  if (!all.exists) all.create({ intermediates: true });
  const before = all.list().sort((a, b) => (a.name < b.name ? 1 : -1));
  for (const f of before.slice(1)) { try { f.delete(); } catch (e) { /* being read */ } }
  const dir = new Directory(all, String(Date.now()));
  dir.create();
  return dir;
}

const OPENING = 30000; // how long a reel asked for early waits for its page
const ANSWERS = 3000; // and Cancel for the page to stop

/* Through its ref: make({ content, name, music, cues, onProgress }) → { uri, silent, gap (where its music falls silent, or null) },
   and cancel(). picture(name) → { uri }: what is shown, where it is a picture (core/picture.js). name: the file's; cues: what is heard in it (src/core/reel.js cuesOf). Asked for before the page has opened, a
   reel waits for it and is then made. play(wait): the film just made, watched with its sound in the reel's place, until content
   changes (wait: from its own button). hear(track in base64, or null): a song by itself; onHeard() once it is over or was stopped. content: the reel shown
   playing; still: one picture of it. label: what the film is, to VoiceOver, once there is one to play.
   cover({ photo, look }) → { data }: a photograph under its layer, in a look, as a picture for a report's cover (a data: address);
   content may then be null, as nothing is shown. Any number may be asked for at once: each is answered by itself.
   content may be of the tennis bag too (core/bag.js): onDrawn() once it is there to see, onSewn() once its new patch is on it. */
export const Studio = forwardRef(function Studio({ content, still, style, onHeard, onDrawn, onSewn, label }, ref) {
  const web = useRef(null);
  const ready = useRef(false);
  const job = useRef(null);
  const run = (code) => { if (ready.current && web.current) web.current.injectJavaScript(`${code};true;`); };
  // the photograph a reel stands on goes to the page once, before the reel that asks for it
  const sent = useRef(new Set());
  const bring = (id) => { if (!id || !photographs[id] || !ready.current || sent.current.has(id)) return; sent.current.add(id); run(`studio.photograph('${id}', '${photographs[id]}')`); };
  // and the tennis bag's three, read only by a page that has the bag on it
  const bag = () => { if (sent.current.has('bag') || !ready.current) return; sent.current.add('bag'); const three = require('../studio/bagged').default; for (const id of Object.keys(three)) run(`studio.bag('${id}', '${three[id]}')`); };
  // and the ball's two, where it is a film (studio/ball.js)
  const ball = () => { if (sent.current.has('ball') || !ready.current) return; sent.current.add('ball'); const two = require('../studio/ball').default; for (const id of ['ball', 'grass']) run(`studio.bag('${id}', '${two[id]}')`); };
  const show = () => { if (!content) return; if (content.of === 'bag') bag(); if (content.film) ball(); bring(content.photo); run(`studio.show(${JSON.stringify(content)}, ${!!still})`); };
  // a cover's photograph: asked for by number, and waiting until the page is there
  const covers = useRef(new Map());
  const count = useRef(0);
  const cover = (n) => { const c = covers.current.get(n); if (!c || !c.ask || !ready.current) return; bring(c.photo); run(c.ask); c.ask = null; };
  const uncover = (why) => { for (const c of covers.current.values()) c.no(new Error(why)); covers.current.clear(); };
  const fail = (why, more) => {
    const j = job.current;
    job.current = null;
    if (!j) return;
    clearTimeout(j.wait);
    try { if (j.file) j.file.delete(); } catch (e) { /* gone */ }
    j.no(Object.assign(new Error(why), { more }));
  };
  const afresh = () => { ready.current = false; uncover('stopped'); if (web.current) web.current.reload(); };
  const begin = () => {
    const j = job.current;
    if (!j || !j.ask) return;
    clearTimeout(j.wait);
    bring(j.photo);
    run(j.ask);
    j.ask = null;
  };
  useEffect(show, [content, still]);
  useEffect(() => () => { fail('cancelled'); uncover('cancelled'); }, []);
  useImperativeHandle(ref, () => ({
    make: ({ content: reel, name, music, cues, onProgress }) => new Promise((ok, no) => {
      if (job.current) { no(new Error('stopped')); return; }
      job.current = { ok, no, name: `${name}.mp4`, onProgress, file: null, photo: reel.photo, ask: `studio.make(${JSON.stringify({ content: reel, music, cues })})`, wait: null };
      if (ready.current) begin(); else job.current.wait = setTimeout(() => fail('stopped'), OPENING);
    }),
    picture: (name) => new Promise((ok, no) => {
      if (job.current) { no(new Error('stopped')); return; }
      job.current = { ok, no, name: `${name}.png`, file: null, ask: 'studio.picture()', wait: null };
      if (ready.current) begin(); else job.current.wait = setTimeout(() => fail('stopped'), OPENING);
    }),
    cover: ({ photo, look }) => new Promise((ok, no) => {
      const n = ++count.current;
      covers.current.set(n, { ok, no, parts: [], photo, ask: `studio.cover(${n}, ${JSON.stringify({ photo, look })})` });
      cover(n);
    }),
    show, // what is shown once more, where a film of it was being watched
    play: (wait) => run(`studio.play(${!!wait})`),
    hear: (track) => run(`studio.hear(${JSON.stringify(track || null)})`),
    cancel: () => {
      const j = job.current;
      if (!j) return;
      if (j.ask) { fail('cancelled'); return; }
      run('studio.cancel()');
      // a page that no longer answers is opened again
      setTimeout(() => { if (job.current === j) { fail('cancelled'); afresh(); } }, ANSWERS);
    },
  }));
  const heard = (event) => {
    let m;
    try { m = JSON.parse(event.nativeEvent.data); } catch (e) { return; }
    if (m.type === 'ready') { ready.current = true; sent.current.clear(); show(); begin(); for (const n of [...covers.current.keys()]) cover(n); return; }
    if (m.type === 'cover') {
      const c = covers.current.get(m.n);
      if (!c) return;
      if (m.data) c.parts.push(m.data);
      if (!m.done && !m.why) return;
      covers.current.delete(m.n);
      if (m.why) c.no(new Error(m.why)); else c.ok({ data: `data:image/jpeg;base64,${c.parts.join('')}` });
      return;
    }
    if (m.type === 'heard') { if (onHeard) onHeard(); return; }
    if (m.type === 'drawn') { if (onDrawn) onDrawn(); return; }
    if (m.type === 'sewn') { if (onSewn) onSewn(); return; }
    const j = job.current;
    if (!j) return;
    if (m.type === 'progress') { j.onProgress(m.p); return; }
    if (m.type === 'error') { fail(m.why, m.more); return; }
    try {
      if (m.type === 'piece') {
        if (!j.file) {
          j.file = new File(room(), j.name);
          j.file.create();
        }
        j.file.writeSync(m.data, { encoding: 'base64', append: true });
      } else if (m.type === 'done') {
        job.current = null;
        j.ok({ uri: j.file.uri, silent: m.silent, gap: m.gap });
      }
    } catch (e) {
      fail('full');
    }
  };
  // short of memory, iOS may stop the page: what was being made is over, and the reel plays again
  const gone = () => { if (!job.current || !job.current.ask) fail('stopped'); afresh(); };
  return (
    <WebView
      ref={web}
      source={{ html, baseUrl: 'https://localhost/' }}
      originWhitelist={['*']}
      onMessage={heard}
      mediaPlaybackRequiresUserAction={false}
      allowsInlineMediaPlayback
      scrollEnabled={false}
      bounces={false}
      automaticallyAdjustContentInsets={false}
      contentInsetAdjustmentBehavior="never"
      onContentProcessDidTerminate={gone}
      accessibilityElementsHidden={!label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
      accessibilityLabel={label}
      style={[{ backgroundColor: 'transparent' }, style]}
    />
  );
});
