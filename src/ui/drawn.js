/* A drawing that draws itself in as it is opened (Francisco, 29 December 2026: "The trends all lines when expanding an item should be
   animated"): its line goes from the first match to the last, each dot is there as the line comes to it, and what is said of them all
   comes once it has. The line is whole from the start, under an edge that goes from left to right, so that nothing is drawn again as it
   goes and iPhone can move it by itself.

   A drawing begins once it is seen: as its page comes up, or as it is scrolled to. It is drawn in once: a page come back to is as it was
   left, a finger on it has it whole at once, and with Reduce Motion, or for a photograph, it is simply there. */
import React, { createContext, useContext, useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import { previewDraw, previewScreen, previewThen } from '../preview';
import { useReduceMotion } from './theme';

const NATIVE = Platform.OS !== 'web';
const POSED = previewScreen && !previewThen; // for a photograph: done, or on its way where that is asked for (draw=40)
const TAKES = 1000; // a chart's line, from its first match to its last
const LATER = 340; // and then what is said of it
const SETTLE = 320; // how long a page or a sheet is on its way up
const EASE = Easing.bezier(0.45, 0.05, 0.25, 1);

// How what is on the page got there: up, its page or its sheet on its way; here, in the place of another; null, it was there before, or has been come back to.
export const Opening = createContext('up');
export const Eyes = createContext(null); // the page's own, which says when it is scrolled: { view, watch } (page.js)

// once the middle of it is on the page, now or when it is scrolled to
export function whenSeen(view, eyes, then) {
  if (!eyes) { then(); return () => {}; }
  let on = true;
  let off = null;
  const look = () => {
    if (!on || !view.current || !eyes.view.current) return;
    eyes.view.current.measureInWindow((_, top, __, tall) => {
      if (!on || !view.current) return;
      view.current.measureInWindow((___, y, ____, h) => {
        if (!on || !h || y + h / 2 > top + tall) return;
        on = false;
        if (off) off();
        then();
      });
    });
  };
  off = eyes.watch(look);
  look();
  return () => { on = false; off(); };
}

/* ready: it has been measured. takes: how long its line does. still: it isn't what was opened, and is simply there. What it gives: view, for the drawing's own View; line, from 0 to 1 as it is
   drawn; after, from 0 to 1 once it has been; and finish, for a finger that would have it now. */
export function useDrawn(ready, { takes = TAKES, still = false } = {}) {
  const reduce = useReduceMotion();
  const how = useContext(Opening);
  const eyes = useContext(Eyes);
  const view = useRef(null);
  const kept = useRef(null);
  if (!kept.current) {
    const at = still ? 1 : POSED ? (previewDraw == null ? 1 : previewDraw) : !how || reduce ? 1 : 0;
    const line = new Animated.Value(at);
    const after = new Animated.Value(at === 1 ? 1 : 0);
    const it = { view, line, after, begun: !!POSED || at === 1, from: Date.now() + (how === 'up' ? SETTLE : 0), run: null };
    it.finish = () => { if (it.run) it.run.stop(); it.begun = true; it.run = null; line.setValue(1); after.setValue(1); };
    kept.current = it;
  }
  const it = kept.current;
  useEffect(() => {
    if (POSED) return undefined;
    if (reduce) { it.finish(); return undefined; }
    if (it.begun || !ready) return undefined;
    return whenSeen(view, eyes, () => {
      it.begun = true;
      const wait = Math.max(60, it.from - Date.now());
      const to = (value, by) => Animated.timing(value, { toValue: 1, isInteraction: false, useNativeDriver: NATIVE, ...by });
      it.run = Animated.parallel([to(it.line, { delay: wait, duration: takes, easing: EASE }), to(it.after, { delay: wait + takes * 0.82, duration: LATER, easing: Easing.out(Easing.quad) })]);
      it.run.start(() => { it.run = null; });
    });
  }, [ready, reduce]);
  useEffect(() => () => { if (it.run) it.run.stop(); }, []);
  return it;
}

// How far along the line is when its edge comes to x, and a little after: from and to are where the edge starts and ends up.
const along = (x, from, to, over) => {
  const at = Math.max(0, Math.min(0.94, (x - from) / (to - from)));
  return [at, Math.min(1, Math.max(at + 0.02, at + over / (to - from)))];
};
export const reached = (line, x, from, to, over = 30) => line.interpolate({ inputRange: along(x, from, to, over), outputRange: [0, 1], extrapolate: 'clamp' });
// One of a few things that come one after another, each on its way before the last is there.
export const inTurn = (line, i, n, outputRange) => {
  const at = n > 1 ? (0.34 * i) / (n - 1) : 0;
  return line.interpolate({ inputRange: [at, at + 0.66], outputRange, extrapolate: 'clamp' });
};

/* What is in it is seen from the left as far as the line has come: one box goes along and what is in it the other way, so that it stands
   still. to: how wide it all is. */
export function Wiped({ line, from = 0, to, h, style, children }) {
  const far = to - from;
  return (
    <Animated.View style={[s.at, s.cut, { width: to, height: h, transform: [{ translateX: line.interpolate({ inputRange: [0, 1], outputRange: [-far, 0] }) }] }, style]}>
      <Animated.View style={{ width: to, height: h, transform: [{ translateX: line.interpolate({ inputRange: [0, 1], outputRange: [far, 0] }) }] }}>{children}</Animated.View>
    </Animated.View>
  );
}

// A dot on the line, there as the line comes to it: r to the middle of its ring, two points wide, as an SVG's own circle is.
export function Dot({ line, from, to, x, y, r, fill, ring, wide = 2 }) {
  const out = r + wide / 2;
  return <Animated.View style={[s.at, s.dot, { left: x - out, top: y - out, width: 2 * out, height: 2 * out, borderRadius: out, borderWidth: wide, borderColor: ring, backgroundColor: fill, transform: [{ scale: reached(line, x - r, from, to) }] }]} />;
}

// What is there only once something else is: at is after, or reached() of a place on the line.
export const Come = ({ at, style, children }) => <Animated.View style={[s.whole, { opacity: at }, style]}>{children}</Animated.View>;

const s = StyleSheet.create({ at: { position: 'absolute', left: 0, top: 0 }, cut: { overflow: 'hidden', pointerEvents: 'none' }, dot: { pointerEvents: 'none' }, whole: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, pointerEvents: 'none' } });
