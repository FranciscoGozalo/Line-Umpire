/* The reel's page in a browser, for looking at the app there: it plays; nothing is filmed. */
import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import html from '../studio/page';
import photographs from '../studio/photographs';

export const Studio = forwardRef(function Studio({ content, still }, ref) {
  const frame = useRef(null);
  const show = () => { const w = frame.current && frame.current.contentWindow; if (!w || !w.studio) return; if (photographs[content.photo]) w.studio.photograph(content.photo, photographs[content.photo]); w.studio.show(content, still); };
  useEffect(show, [content, still]);
  useImperativeHandle(ref, () => ({ make: () => Promise.reject(new Error('unsupported')), picture: () => Promise.reject(new Error('unsupported')), cancel: () => {}, play: () => {}, hear: () => {} }));
  return <iframe ref={frame} title="Reel" srcDoc={html} onLoad={show} style={{ border: 0, width: '100%', height: '100%', display: 'block' }} />;
});
