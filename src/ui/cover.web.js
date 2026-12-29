/* A report's cover in a browser, for looking at the app there: the page itself, as wide as its frame, never scrolled. */
import React, { useEffect, useRef, useState } from 'react';
import { PAPER } from '../core/report';

export function Cover({ html, label }) {
  const box = useRef(null);
  const [k, setK] = useState(1);
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const fit = () => setK(el.clientWidth / PAPER.w || 1);
    fit();
    const seen = new ResizeObserver(fit);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return (
    <div ref={box} role="img" aria-label={label} style={{ width: '100%', height: '100%', overflow: 'hidden', pointerEvents: 'none' }}>
      <iframe title="Report" tabIndex={-1} scrolling="no" srcDoc={html} style={{ border: 0, width: PAPER.w, height: `${100 / k}%`, transform: `scale(${k})`, transformOrigin: '0 0', display: 'block' }} />
    </div>
  );
}
