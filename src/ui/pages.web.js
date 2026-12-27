/* The report in a browser, for looking at the app there: the pages it would be made of, as wide as their frame. */
import React, { useEffect, useRef, useState } from 'react';
import { PAPER } from '../core/report';

export function Pages({ html }) {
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
    <div ref={box} style={{ width: '100%', height: '100%', overflow: 'hidden', background: '#fff' }}>
      <iframe title="Report" srcDoc={html} style={{ border: 0, width: PAPER.w, height: `${100 / k}%`, transform: `scale(${k})`, transformOrigin: '0 0', display: 'block', background: '#fff' }} />
    </div>
  );
}
