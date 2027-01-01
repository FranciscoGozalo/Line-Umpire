/* The app's first screen where nobody is signed in (Francisco, 1 January 2027: "When you run the app for the first time and you're not signed up or
   logged in, your first screen should be a sign up to the app screen"): the umpire's chair by a court, waiting; what the app is, and why to have an
   account; then Create Account (Join.js), Sign In and Not Now. Not Now is always there: Umpire keeps score without an account, and Apple asks that
   an app which can be used without one is (App Review Guideline 5.1.1(v)). It is asked once. Signing out, or deleting the account, comes back to it.

   One look in light and dark, as it stands on a photograph (assets/welcome/chair.webp, made for Umpire's reels). Upright, the photograph is the whole
   screen, the chair standing over the words and the court going on under them; on an open Duo, and on its side, it has the left half. */
import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { signIn, skip, useAccount } from '../account';
import { NAME } from '../core/brand';
import { chairOn } from '../core/welcome';
import { previewScreen } from '../preview';
import { Go, Tx } from '../ui/kit';
import { useShape } from '../ui/page';
import { Tone, useColours, useReduceMotion, useType } from '../ui/theme';

const CHAIR = require('../../assets/welcome/chair.webp');
const COURT = '#212E1B'; // the photograph's own court, in shade: what the words stand on
const NATIVE = Platform.OS !== 'web';
const SOFT = Easing.bezier(0.16, 1, 0.3, 1);

// From nothing to the court's colour: down, or across from the left.
function Shade({ style, across }) {
  return (
    <View style={[s.at, style, { pointerEvents: 'none' }]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={across ? 'across' : 'down'} x1="0" y1="0" x2={across ? '1' : '0'} y2={across ? '0' : '1'}>
            <Stop offset="0" stopColor={COURT} stopOpacity="0" />
            <Stop offset="0.5" stopColor={COURT} stopOpacity="0.5" />
            <Stop offset="1" stopColor={COURT} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${across ? 'across' : 'down'})`} />
      </Svg>
    </View>
  );
}

// How tall the words at its foot are, measured as they are laid out, for the chair to stand over them: on an iPhone, until then, about this.
let tall = 427;
const hearing = new Set();
const isTall = (now) => { if (now !== tall) { tall = now; for (const fn of hearing) fn(); } };
const useTall = () => useSyncExternalStore((fn) => { hearing.add(fn); return () => hearing.delete(fn); }, () => tall, () => tall);

/* The photograph under the first screen. App.js draws it, and draws the same one until it has gone: it comes up as soon as iPhone has it, a little
   nearer than where it settles; and once the screen has been answered (leaving) it lies over the page that is there next and fades away, rather than
   cutting to it. Drawn again instead, it would be read again from its file, and flash. */
export function Chair({ leaving, onGone }) {
  const shape = useShape();
  const reduce = useReduceMotion();
  const still = reduce || !!previewScreen;
  const { w, h, mid, side } = shape;
  const on = chairOn(shape, useTall());
  const near = useRef(new Animated.Value(still ? 0 : 1)).current;
  const seen = useRef(new Animated.Value(still ? 1 : 0)).current;
  const away = useRef(new Animated.Value(1)).current;
  const to = (value, toValue, duration, easing = SOFT) => Animated.timing(value, { toValue, duration, easing, useNativeDriver: NATIVE });
  const come = () => { if (still) { near.setValue(0); seen.setValue(1); } else Animated.parallel([to(seen, 1, 450), to(near, 0, 2400)]).start(); };
  useEffect(() => { if (leaving) to(away, 0, 520, Easing.out(Easing.cubic)).start(onGone); }, [leaving]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: COURT, overflow: 'hidden', pointerEvents: 'none', zIndex: leaving ? 1 : 0, opacity: away }]}>
      <View style={[s.at, { left: 0, top: 0, width: side ? mid : w, height: h, overflow: 'hidden' }]}>
        <Animated.Image source={CHAIR} accessible={false} fadeDuration={0} onLoad={come} style={[s.at, { left: on.left, top: on.top, width: on.width, height: on.height, opacity: seen, transform: [{ scale: near.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) }] }]} />
      </View>
      {side ? <Shade across style={{ left: mid - 90, top: 0, width: 91, height: h }} /> : (
        <>
          <Shade style={{ left: 0, top: on.shade, width: w, height: on.solid - on.shade + 1 }} />
          <View style={[s.at, { left: 0, right: 0, top: on.solid, bottom: 0, backgroundColor: COURT }]} />
        </>
      )}
    </Animated.View>
  );
}

function Words({ go, come }) {
  const T = useType();
  const C = useColours();
  const { w, h, pad, mid, side, kind } = useShape();
  const { busy, trouble } = useAccount();
  const low = kind === 'low';
  const gap = kind === 'open' ? 36 : 15;
  const room = side ? w - mid - gap - pad.r : w - pad.l - pad.r;
  const wide = Math.min(room, 400);
  // each a moment after the one over it. Only the words come from nothing: iOS can leave its glass out of what does (App.js)
  const part = (i, fades = true) => {
    const at = come.interpolate({ inputRange: [0, 0.12 * i, 0.12 * i + 0.64, 1], outputRange: [0, 0, 1, 1], extrapolate: 'clamp' });
    return { ...(fades ? { opacity: at } : null), transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) }] };
  };
  return (
    <ScrollView
      style={[s.at, side ? { left: mid, top: 0, width: w - mid, height: h } : { left: 0, top: 0, width: w, height: h }]}
      contentContainerStyle={[s.foot, { paddingTop: pad.t, paddingBottom: pad.b }, side ? { paddingLeft: gap, paddingRight: pad.r, justifyContent: 'center' } : { paddingLeft: pad.l, paddingRight: pad.r }]}
      bounces={false}
      showsVerticalScrollIndicator={false}
    >
      <View style={{ width: wide, alignSelf: 'center' }} onLayout={(e) => isTall(Math.round(e.nativeEvent.layout.height) + pad.b)}>
        <Animated.View style={part(0)}>
          <Tx style={[T.head, { color: C.you }]}>{NAME}</Tx>
          <Tx style={[T.title, s.promise, low && s.smaller]} accessibilityRole="header" accessibilityLabel="Your own umpire, on every court.">{'Your own umpire,\non every court.'}</Tx>
        </Animated.View>
        <Animated.View style={part(1)}><Tx style={[T.body, s.why, { color: C.soft }]}>With an account, your matches come with you to the web and your next iPhone, and friends can follow the score live.</Tx></Animated.View>
        {trouble ? <Tx style={[T.soft, s.trouble, { color: C.danger }]} accessibilityLiveRegion="polite">{trouble}</Tx> : null}
        <Animated.View style={[s.ways, part(2, false)]}>
          <Go title="Create Account" disabled={!!busy} onPress={() => go('join')} />
          {/* one over the other; on its side there is no height for that, and both are to be seen without scrolling */}
          <View style={[s.others, low && s.beside]}>
            <Go plain title={busy === 'in' ? 'Signing In…' : 'Sign In'} disabled={!!busy} onPress={signIn} style={low && s.half} />
            <Pressable accessibilityRole="button" accessibilityLabel="Not Now" accessibilityHint="Goes on without an account" onPress={skip} style={({ pressed }) => [s.later, low && s.half, pressed && { opacity: 0.6 }]}>
              <Tx maxFontSizeMultiplier={1.4} style={[T.head, { color: C.ink }]}>Not Now</Tx>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </ScrollView>
  );
}

export default function Welcome({ go }) {
  const reduce = useReduceMotion();
  const still = reduce || !!previewScreen;
  const come = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) come.setValue(1); else Animated.timing(come, { toValue: 1, duration: 1100, delay: 180, easing: SOFT, useNativeDriver: NATIVE }).start();
  }, [still]);
  return <Tone.Provider value="dark"><View style={s.fill}><Words go={go} come={come} /></View></Tone.Provider>;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  at: { position: 'absolute' },
  foot: { flexGrow: 1, justifyContent: 'flex-end' },
  promise: { marginTop: 4 },
  smaller: { fontSize: 28, lineHeight: 34 },
  others: { gap: 10 },
  beside: { flexDirection: 'row', alignItems: 'center' },
  half: { flex: 1 },
  why: { marginTop: 10, lineHeight: 23 },
  trouble: { marginTop: 14 },
  ways: { marginTop: 22, gap: 10 },
  later: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
