/* A layer above the whole app, for a control that grows while a finger is on it (a page's actions growing to show their names,
   actions.js): drawn over the page and the tabs alike, so a group growing towards the tabs is never behind them. Never touched
   itself (the finger stays with the control that grew); one control at a time. As The Tennis Broker has it. */
import React, { useRef, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';

let shown = null; // { key, node }
let frame = null; // the layer's own place in the window: { x, y, w, h }
const hearing = new Set();
const hear = (fn) => { hearing.add(fn); return () => hearing.delete(fn); };
const now = () => shown;
const tell = () => hearing.forEach((fn) => fn());

// Where the layer is in the window (null until it has measured itself).
export const floatFrame = () => frame;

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

export function FloatHost() {
  const there = useSyncExternalStore(hear, now, now);
  const ref = useRef(null);
  const measure = () => { if (ref.current && ref.current.measureInWindow) ref.current.measureInWindow((x, y, w, h) => { frame = { x, y, w, h }; }); };
  return <View ref={ref} collapsable={false} onLayout={measure} style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>{there ? there.node : null}</View>;
}
