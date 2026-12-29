/* What appears, or goes, because of something just touched: its room opens and it fades in, and what is below it glides, as iOS's own
   lists do and The Tennis Broker's (Francisco, 29 December 2026: "Review the app for this minor tweaks and polishing that are
   required"). With Reduce Motion it only fades. It goes inside a panel, after the row that opens it: shut, it takes no room at all. */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReduceMotion } from './theme';

const GLIDE = { duration: 340, easing: Easing.bezier(0.25, 0.8, 0.25, 1) };

export function Unfold({ open, children }) {
  const reduce = useReduceMotion();
  const p = useRef(new Animated.Value(open ? 1 : 0)).current;
  const [here, setHere] = useState(!!open); // drawn: open, or on its way there or back
  const [free, setFree] = useState(!!open); // as tall as what is in it, once it is open
  const [tall, setTall] = useState(0);
  const now = useRef({ open: !!open, waits: false }).current; // waits: for its height, before it opens
  const last = useRef(children); // what it held, while it goes
  if (open) last.current = children;
  const go = (to) => {
    now.waits = false;
    Animated.timing(p, { toValue: to, ...GLIDE, ...(reduce ? { duration: 160 } : null), useNativeDriver: false }).start(({ finished }) => {
      if (!finished) return;
      if (to) setFree(true); else setHere(false);
    });
  };
  useEffect(() => {
    if (now.open === !!open) return;
    now.open = !!open;
    if (!open) { setFree(false); go(0); } else if (here) go(1); else { now.waits = true; setHere(true); }
  }, [open]);
  useEffect(() => () => p.stopAnimation(), []);
  if (!here) return null;
  const measured = (e) => { setTall(e.nativeEvent.layout.height); if (now.waits) go(1); };
  const height = reduce ? tall : p.interpolate({ inputRange: [0, 1], outputRange: [0, tall], extrapolate: 'clamp' });
  return (
    <Animated.View style={free ? null : [s.cut, { height, opacity: p }]} aria-hidden={!open} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}>
      <View onLayout={measured} style={free ? null : s.whole}>{open ? children : last.current}</View>
    </Animated.View>
  );
}

const s = StyleSheet.create({ cut: { overflow: 'hidden' }, whole: { position: 'absolute', left: 0, right: 0, top: 0 } });
