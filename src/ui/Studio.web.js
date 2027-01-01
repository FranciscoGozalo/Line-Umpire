/* The reel's page in a browser, for looking at the app there: it plays; nothing is filmed. A report's cover is made, as on iPhone. */
import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import html from '../studio/page';
import photographs from '../studio/photographs';

export const Studio = forwardRef(function Studio({ content, still, label, onDrawn, onSewn }, ref) {
  const frame = useRef(null);
  const told = useRef({});
  told.current = { onDrawn, onSewn };
  const covers = useRef(new Map());
  const count = useRef(0);
  const page = () => { const w = frame.current && frame.current.contentWindow; return w && w.studio ? w : null; };
  const cover = (n) => { const [w, c] = [page(), covers.current.get(n)]; if (!w || !c || !c.ask) return; if (photographs[c.ask.photo]) w.studio.photograph(c.ask.photo, photographs[c.ask.photo]); w.studio.cover(n, c.ask); c.ask = null; };
  const show = () => {
    const w = page();
    if (!w) return;
    if (content && content.of === 'bag' && !w.bagged) { w.bagged = true; const three = require('../studio/bagged').default; for (const id of Object.keys(three)) w.studio.bag(id, three[id]); }
    if (content && content.film && !w.balled) { w.balled = true; const two = require('../studio/ball').default; for (const id of ['ball', 'grass']) w.studio.bag(id, two[id]); }
    if (content) { if (photographs[content.photo]) w.studio.photograph(content.photo, photographs[content.photo]); w.studio.show(content, still); }
    for (const n of [...covers.current.keys()]) cover(n);
  };
  useEffect(show, [content, still]);
  useEffect(() => {
    const heard = (e) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      let m;
      try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.type === 'drawn') { frame.current.dataset.drawn = '1'; if (told.current.onDrawn) told.current.onDrawn(); }
      if (m.type === 'sewn' && told.current.onSewn) told.current.onSewn();
      const c = m.type === 'cover' && covers.current.get(m.n);
      if (!c) return;
      if (m.data) c.parts.push(m.data);
      if (!m.done && !m.why) return;
      covers.current.delete(m.n);
      if (m.why) c.no(new Error(m.why)); else c.ok({ data: `data:image/jpeg;base64,${c.parts.join('')}` });
    };
    window.addEventListener('message', heard);
    return () => window.removeEventListener('message', heard);
  }, []);
  useImperativeHandle(ref, () => ({
    make: () => Promise.reject(new Error('unsupported')),
    picture: () => Promise.reject(new Error('unsupported')),
    cover: ({ photo, look }) => new Promise((ok, no) => { const n = ++count.current; covers.current.set(n, { ok, no, parts: [], ask: { photo, look } }); cover(n); }),
    cancel: () => {},
    show,
    play: () => {},
    hear: () => {},
  }));
  return <iframe ref={frame} data-bag={content && content.of === 'bag' ? '1' : undefined} title={label || 'Reel'} srcDoc={html} onLoad={show} style={{ border: 0, width: '100%', height: '100%', display: 'block' }} />;
});
