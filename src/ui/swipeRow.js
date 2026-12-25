/* A row of a list that is swiped left to delete, as Mail's are, with React Native's own PanResponder and Animated (the
   app has no gesture library, and the same JavaScript runs on every build). Where a swipe ends is ui/swipe.js's rule.

   - Swiped left, the row slides over a red Delete behind it, which deletes when touched.
   - Swiped far (a long swipe), it goes the rest of the way at once, red across, and deleting is asked for; at the
     point where letting go would do that, the iPhone ticks, as Mail's does.
   - The list holds which row is open (open), which one is long-swiped while its question is asked (full) and which is
     going (gone), so one row is open at a time, and Cancel brings a row back. Touching an open row closes it: the
     list's own onPress says so (src/screens/Review.js).
   - Going, it leaves the way it was going (to the left, if it was swiped; else its words fade) while the rows under
     it close up the gap; then onGone. With Reduce Motion the whole row fades instead, and then the gap closes.
   VoiceOver never sees the red Delete: the row itself carries a Delete action (kit.js Row's actions).

     onSwipe(how)  'start' as a drag begins, then where it ended: 'open', 'closed' or 'delete' (the long swipe)
     onDelete()    the red Delete touched
     word          what the red one says, where it isn't Delete */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Tx } from './kit';
import { ACTION, dragged, fullAt, swipeEnd } from './swipe';

// The row is moved on the native side on iPhone; the browser preview has no native side (and warns if asked).
const NATIVE = Platform.OS !== 'web';
// iOS's own smooth spring: no bounce, settling in about 0.4 seconds
const SPRING = { stiffness: 247, damping: 31.4, mass: 1, overshootClamping: true, restDisplacementThreshold: 0.5, restSpeedThreshold: 0.5 };
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };

function tick() {
  if (Platform.OS !== 'ios') return;
  try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); } catch (e) { /* no tick, all the same */ }
}

export function SwipeRow({ children, open, full, gone, onSwipe, onDelete, onGone, reduce, word = 'Delete' }) {
  const x = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  // where the row is, or is going to (Animated's own value can't be read back as it moves on the native side)
  const at = useRef(0);
  const dragging = useRef(false);
  const [size, setSize] = useState(null);
  const width = useRef(0);
  width.current = size ? size.w : 0;
  // its height as it goes, from what it was, down to nothing
  const tall = useRef(null);
  if (gone && size && !tall.current) tall.current = new Animated.Value(size.h);
  const latest = useRef(null);
  latest.current = { onSwipe, onGone, reduce };

  const move = (to) => {
    at.current = to;
    (latest.current.reduce
      ? Animated.timing(x, { toValue: to, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE })
      : Animated.spring(x, { toValue: to, ...SPRING, useNativeDriver: NATIVE })).start();
  };

  // made once, so a drag is never cut off when the list redraws
  const pan = useRef(null);
  if (!pan.current) {
    let start = 0;
    let past = false;
    const end = (vx) => {
      dragging.current = false;
      const how = swipeEnd(at.current, vx, width.current);
      move(how === 'delete' ? -width.current : how === 'open' ? -ACTION : 0);
      latest.current.onSwipe(how);
    };
    pan.current = PanResponder.create({
      // across more than along, and to the left (or either way once open); a list scrolled up or down keeps its touch
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > 1.5 * Math.abs(g.dy) && (g.dx < 0 || at.current < 0),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        x.stopAnimation();
        start = at.current;
        past = -start >= fullAt(width.current);
        dragging.current = true;
        latest.current.onSwipe('start');
      },
      onPanResponderMove: (_, g) => {
        const to = dragged(start, g.dx, width.current);
        at.current = to;
        x.setValue(to);
        const now = -to >= fullAt(width.current);
        if (now && !past) tick();
        past = now;
      },
      onPanResponderRelease: (_, g) => end(g.vx),
      onPanResponderTerminate: () => end(0),
    });
  }

  // the list's say: open, long-swiped (red across while its question is asked) or closed (Cancel, another row opened)
  useEffect(() => {
    if (dragging.current || gone || !size) return;
    const to = full ? -size.w : open ? -ACTION : 0;
    if (to !== at.current) move(to);
  }, [open, full, gone, size]);

  // going: the way it was going, and the gap closed up; with Reduce Motion, a fade, and then the gap
  useEffect(() => {
    if (!gone || !tall.current) return;
    const done = () => latest.current.onGone();
    if (latest.current.reduce) {
      Animated.timing(fade, { toValue: 0, duration: 200, useNativeDriver: NATIVE }).start(done);
      return;
    }
    const swiped = at.current < 0;
    at.current = swiped ? -width.current : at.current;
    Animated.parallel([
      swiped
        ? Animated.timing(x, { toValue: -width.current, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE })
        : Animated.timing(fade, { toValue: 0, duration: 200, useNativeDriver: NATIVE }),
      Animated.timing(tall.current, { toValue: 0, duration: 320, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
    ]).start(done);
  }, [gone, !!tall.current]);

  const w = size ? size.w : 0;
  // the red comes in from the right at the row's own edge, as the rows lie on the page's ground and nothing is behind them
  const red = { opacity: fade, transform: [{ translateX: Animated.add(x, w || 9999) }] };
  return (
    <Animated.View
      style={[s.row, gone && tall.current ? { height: tall.current } : null]}
      onLayout={(e) => {
        const { width: lw, height: lh } = e.nativeEvent.layout;
        // once going, its height is the one it is losing
        if (gone && size) return;
        setSize((old) => (old && old.w === lw && old.h === lh ? old : { w: lw, h: lh }));
      }}
      {...pan.current.panHandlers}
    >
      <Animated.View style={[StyleSheet.absoluteFill, s.red, red]} {...hidden}>
        <Pressable onPress={onDelete} style={({ pressed }) => [s.action, pressed && s.pressed]}>
          <Tx style={s.actionText} numberOfLines={1}>{word}</Tx>
        </Pressable>
      </Animated.View>
      <Animated.View style={[{ opacity: fade, transform: [{ translateX: x }] }]}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  row: { overflow: 'hidden' },
  red: { backgroundColor: '#C4372B', borderRadius: 14 },
  action: { position: 'absolute', top: 0, bottom: 0, left: 0, width: ACTION, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
