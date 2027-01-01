/* The app's first screen where nobody is signed in (Francisco, 1 January 2027: "When you run the app for the first time and you're not signed up or
   logged in, your first screen should be a sign up to the app screen"): the umpire's chair by a court, waiting, and over it what the app is, why to
   have an account, and Create Account (Join.js), Sign In and Not Now. Not Now is always there: Umpire keeps score without an account, and Apple asks
   that an app which can be used without one is (App Review Guideline 5.1.1(v)). It is asked once. Signing out, or deleting the account, comes back to it.

   Settings' Your Account is the same screen while nobody is signed in (Account.js), so there is one way to an account wherever it starts; Not Now is
   then the way back.

   The photograph (assets/welcome, made for Umpire) is the whole screen, and the whole of it is a little out of focus and darker under the words, never so
   far that it isn't a chair by a court any more. He chose that over a fade into a colour ("I don't like the blur to full colour background"), a panel
   ("could you just mock here blurring the image instead?", "soften the blur enough so that you can see what's behind") and a blur under the words alone,
   lovely on an iPhone and cut in two on a Duo ("since we do, 1 is better"). It comes up sharp, and goes out of focus as the words come. Upright, the
   words are at the foot and the chair stands over them; on an open Duo, and on its side, they are in the right half and the chair in the left. One
   look in light and dark, as it stands on a photograph. */
import React, { useContext, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { signIn, skip, useAccount } from '../account';
import { NAME } from '../core/brand';
import { chairOn } from '../core/welcome';
import { previewScreen } from '../preview';
import { Opening } from '../ui/drawn';
import { Go, Tx } from '../ui/kit';
import { useShape } from '../ui/page';
import { Tone, useColours, useIncreaseContrast, useReduceMotion, useReduceTransparency, useType } from '../ui/theme';

const TALL = [require('../../assets/welcome/chair.webp'), require('../../assets/welcome/chair-soft.webp')]; // and the same one a little out of focus
const WIDE = [require('../../assets/welcome/chair-wide.webp'), require('../../assets/welcome/chair-wide-soft.webp')];
const COURT = '#212E1B'; // the photograph's own court, in shade: until iPhone has it
const DARK = '#0B100D'; // over the photograph, under the words
const SHADE = 0.5; // how much of it: the small words read at 4.5:1 or better on the lightest the photograph has (test/welcome.test.mjs)
const MORE = 0.8; // with Increase Contrast or Reduce Transparency
const TROUBLE = '#FFCDC5'; // the app's red is too deep for it
const NATIVE = Platform.OS !== 'web';
const SOFT = Easing.bezier(0.16, 1, 0.3, 1);

// How much of the foot of an iPhone the words take, until they have been laid out.
const ABOUT = 400;

/* go, and what Not Now does where it isn't the app's own answer (Your Account's is back). leaving: it has been answered: App.js keeps it over the page that
   is there next until it has gone, its words and the photograph fading and its buttons going down; onGone says it has. Nothing with a button on it
   fades: iOS leaves its glass out of what does (App.js). */
export default function Welcome({ go, onLater, leaving, onGone }) {
  const shape = useShape();
  const { w, h, pad, mid, side, kind } = shape;
  const reduce = useReduceMotion();
  const still = reduce || !!previewScreen || useContext(Opening) === null; // or it has been come back to
  const shade = [useReduceTransparency(), useIncreaseContrast()].some(Boolean) ? MORE : SHADE;
  const [tall, setTall] = useState(ABOUT);
  const on = chairOn(shape, tall + pad.b);
  const [sharp, soft] = side ? WIDE : TALL;
  const value = (from) => useRef(new Animated.Value(from)).current;
  const near = value(still ? 0 : 1); // the photograph comes up a little nearer than where it settles
  const seen = value(still ? 1 : 0);
  const up = value(still ? 1 : 0); // the words, and the photograph out of focus with them
  const off = value(0);
  const to = (it, toValue, duration, easing = SOFT, delay = 0) => Animated.timing(it, { toValue, duration, delay, easing, useNativeDriver: NATIVE });
  const come = () => { if (still) { near.setValue(0); seen.setValue(1); } else Animated.parallel([to(seen, 1, 450), to(near, 0, 2400)]).start(); };
  useEffect(() => { if (still) up.setValue(1); else to(up, 1, 1100, SOFT, 420).start(); }, []);
  useEffect(() => { if (leaving) to(off, 1, reduce ? 200 : 520, Easing.inOut(Easing.quad)).start(onGone); }, [leaving]);
  const low = kind === 'low';
  const gap = kind === 'open' ? 36 : 12;
  const lift = low ? Math.min(18, Math.max(0, (h - pad.t - pad.b - tall) / 2)) : 0; // clear of the white tape along the net, where there is room
  const room = side ? w - mid - gap - pad.r : w - pad.l - pad.r;
  const moves = { transform: [{ scale: near.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }] };
  const photograph = (source, opacity, onLoad) => <Animated.Image key={`${side} ${source === soft}`} source={source} accessible={false} fadeDuration={0} onLoad={onLoad} style={[s.at, on, moves, { opacity }]} />;
  // each part a moment after the one over it; gone before the page under it is there
  const part = (i) => {
    const at = up.interpolate({ inputRange: [0, 0.12 * i, 0.12 * i + 0.64, 1], outputRange: [0, 0, 1, 1], extrapolate: 'clamp' });
    return { opacity: Animated.multiply(at, off.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 0, 0] })), transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) }] };
  };
  const buttons = { transform: [{ translateY: Animated.add(up.interpolate({ inputRange: [0, 1], outputRange: [260, 0] }), off.interpolate({ inputRange: [0, 1], outputRange: [0, reduce ? 0 : 420] })) }] };
  return (
    <Tone.Provider value="dark">
      <View style={[StyleSheet.absoluteFill, s.whole, { pointerEvents: leaving ? 'none' : 'auto' }]} accessibilityElementsHidden={!!leaving} importantForAccessibility={leaving ? 'no-hide-descendants' : 'auto'}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: COURT, pointerEvents: 'none', opacity: off.interpolate({ inputRange: [0, 0.25, 1], outputRange: [1, 1, 0] }) }]}>
          {photograph(sharp, seen, come)}
          {photograph(soft, Animated.multiply(seen, up))}
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: DARK, opacity: up.interpolate({ inputRange: [0, 1], outputRange: [0, shade] }) }]} />
        </Animated.View>
        <ScrollView
          style={[s.at, side ? { left: mid, top: 0, width: w - mid, height: h } : { left: 0, top: 0, width: w, height: h }]}
          contentContainerStyle={[s.foot, { paddingTop: pad.t, paddingBottom: pad.b }, side ? { paddingLeft: gap, paddingRight: pad.r, justifyContent: 'center' } : { paddingLeft: pad.l, paddingRight: pad.r }]}
          bounces={false}
          showsVerticalScrollIndicator={false}
        >
          <View style={[s.all, { width: Math.min(room, 400), top: -lift }]} onLayout={(e) => setTall(Math.round(e.nativeEvent.layout.height))}>
            <Words {...{ go, low, part, buttons }} narrow={room < 290} onLater={onLater || skip} hint={onLater ? 'Goes back' : 'Goes on without an account'} />
          </View>
        </ScrollView>
      </View>
    </Tone.Provider>
  );
}

function Words({ go, onLater, hint, low, narrow, part, buttons }) {
  const T = useType();
  const C = useColours();
  const { busy, trouble } = useAccount();
  return (
    <>
      <Animated.View style={part(0)}>
        <Tx style={[T.head, { color: C.you }]}>{NAME}</Tx>
        <Tx style={[T.title, s.promise, (low || narrow) && s.smaller]} accessibilityRole="header" accessibilityLabel="Your own umpire, on every court.">{'Your own umpire,\non every court.'}</Tx>
      </Animated.View>
      <Animated.View style={part(1)}><Tx style={[T.body, s.why, low && s.closer]}>With an account, your matches come with you to the web and your next iPhone, and friends can follow the score live.</Tx></Animated.View>
      {trouble ? <Tx style={[T.soft, s.trouble]} accessibilityLiveRegion="polite">{trouble}</Tx> : null}
      <Animated.View style={[s.ways, low && s.near, buttons]}>
        <Go title="Create Account" disabled={!!busy} onPress={() => go('join')} />
        {/* one over the other; on its side there is no height for that, and both are to be seen without scrolling */}
        <View style={[s.others, low && s.beside]}>
          <Go plain title={busy === 'in' ? 'Signing In…' : 'Sign In'} disabled={!!busy} onPress={signIn} style={low && s.half} />
          <Pressable accessibilityRole="button" accessibilityLabel="Not Now" accessibilityHint={hint} onPress={onLater} style={({ pressed }) => [s.later, low && s.half, pressed && { opacity: 0.6 }]}>
            <Tx maxFontSizeMultiplier={1.4} style={[T.head, { color: C.ink }]}>Not Now</Tx>
          </Pressable>
        </View>
      </Animated.View>
    </>
  );
}

const s = StyleSheet.create({
  whole: { overflow: 'hidden' },
  at: { position: 'absolute' },
  foot: { flexGrow: 1, justifyContent: 'flex-end' },
  all: { alignSelf: 'center' },
  promise: { marginTop: 4 },
  smaller: { fontSize: 26, lineHeight: 32 },
  why: { marginTop: 10, lineHeight: 23, color: 'rgba(255, 255, 255, 0.88)' },
  closer: { marginTop: 6, lineHeight: 21 },
  trouble: { marginTop: 12, color: TROUBLE },
  ways: { marginTop: 20, gap: 10 },
  near: { marginTop: 12 },
  others: { gap: 6 },
  beside: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  half: { flex: 1 },
  later: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
