/* A layer above the whole app, for a control that grows while a finger is on it (a page's actions growing to show their names,
   actions.js): drawn over the page and the tabs alike, so a group growing towards the tabs is never behind them. Never touched
   itself (the finger stays with the control that grew); one control at a time. As The Tennis Broker has it.

   There is one over the pages and one in a sheet (sheet.js), which is over them all: the last to come is the one in front, and the
   only one a control can be in, as it is the only one a finger reaches. */
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';

let shown = null; // { key, node }
const layers = []; // each layer there is: { frame: its own place in the window, { x, y, w, h } }, the last in front
const hearing = new Set();
const hear = (fn) => { hearing.add(fn); return () => hearing.delete(fn); };
const now = () => shown;
const tell = () => hearing.forEach((fn) => fn());

// Where the layer is in the window (null until it has measured itself).
export const floatFrame = () => (layers.length ? layers[layers.length - 1].frame : null);

// Shows a control's grown self in the layer (key: the control's own, so only it can take it away).
export function showFloat(key, node) {
  shown = { key, node };
  tell();
}

export function hideFloat(key) {
  if (!shown || shown.key !== key) return;
  shown = null;
  tell();
}

// on: it is there to be seen (a sheet's own is not once the sheet has been put away, whatever is still kept of it)
export function FloatHost({ on = true }) {
  const there = useSyncExternalStore(hear, now, now);
  const ref = useRef(null);
  const [me] = useState(() => ({ frame: null }));
  useEffect(() => {
    if (!on) return undefined;
    layers.push(me);
    return () => { const i = layers.indexOf(me); if (i >= 0) layers.splice(i, 1); };
  }, [me, on]);
  const measure = () => { if (ref.current && ref.current.measureInWindow) ref.current.measureInWindow((x, y, w, h) => { me.frame = { x, y, w, h }; }); };
  const front = layers[layers.length - 1] === me;
  return <View ref={ref} collapsable={false} onLayout={measure} style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>{there && front ? there.node : null}</View>;
}
