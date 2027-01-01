/* The app's first screen where nobody is signed in (Francisco, 1 January 2027: "When you run the app for the first time and you're not signed up or
   logged in, your first screen should be a sign up to the app screen"): the umpire's chair by a court, waiting, and on a dark
   panel what the app is, why to have an account, and Create Account (Join.js), Sign In and Not Now. Not Now is always there: Umpire keeps
   score without an account, and Apple asks that an app which can be used without one is (App Review Guideline 5.1.1(v)). It is asked once. Signing
   out, or deleting the account, comes back to it.

   Settings' Your Account is the same screen while nobody is signed in (Account.js), so there is one way to an account wherever it starts; Not Now is
   then the way back.

   The photograph (assets/welcome, made for Umpire's reels) is the whole screen, sharp to its edges: until that evening it faded into a colour the words
   stood on, which nothing else in the app does (Francisco: "I don't like the blur to full colour background, why don't we try a panel, darker as panels
   are what we constantly use on the app"). The panel is dark and frosted, the court just to be seen through it (Francisco: "dark blur not full green,
   opaque, as you can see the background behind but just barely"): the photograph itself out of focus, lying exactly where the sharp one does, under the
   dark. So it is the same on every iPhone, its words always read, and no glass lies on glass: the buttons are the app's own. Upright, the panel is at the foot and the chair stands over it; on an open Duo, and on its side, it is in
   the right half and the chair in the left. One look in light and dark, as it stands on a photograph. */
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

const TALL = [require('../../assets/welcome/chair.webp'), require('../../assets/welcome/chair-soft.webp')]; // and the same one out of focus, for the panel
const WIDE = [require('../../assets/welcome/chair-wide.webp'), require('../../assets/welcome/chair-wide-soft.webp')];
const DARK = '#0B100D'; // the panel, over what is behind it
const COURT = '#212E1B'; // the photograph's own court, in shade: until iPhone has it
const NATIVE = Platform.OS !== 'web';
const SOFT = Easing.bezier(0.16, 1, 0.3, 1);

// How much of the foot of an iPhone the panel takes, until it has been laid out.
const ABOUT = 428;

function Panel({ go, onLater, hint, low, narrow }) {
  const T = useType();
  const C = useColours();
  const { busy, trouble } = useAccount();
  return (
    <>
      <Tx style={[T.head, { color: C.you }]}>{NAME}</Tx>
      <Tx style={[T.title, s.promise, (low || narrow) && s.smaller]} accessibilityRole="header" accessibilityLabel="Your own umpire, on every court.">{'Your own umpire,\non every court.'}</Tx>
      <Tx style={[T.body, s.why, low && s.closer, { color: C.soft }]}>With an account, your matches come with you to the web and your next iPhone, and friends can follow the score live.</Tx>
      {trouble ? <Tx style={[T.soft, s.trouble, { color: C.danger }]} accessibilityLiveRegion="polite">{trouble}</Tx> : null}
      <View style={[s.ways, low && s.near]}>
        <Go title="Create Account" disabled={!!busy} onPress={() => go('join')} />
        {/* one over the other; on its side there is no height for that, and both are to be seen without scrolling */}
        <View style={[s.others, low && s.beside]}>
          <Go plain title={busy === 'in' ? 'Signing In…' : 'Sign In'} disabled={!!busy} onPress={signIn} style={low && s.half} />
          <Pressable accessibilityRole="button" accessibilityLabel="Not Now" accessibilityHint={hint} onPress={onLater} style={({ pressed }) => [s.later, low && s.half, pressed && { opacity: 0.6 }]}>
            <Tx maxFontSizeMultiplier={1.4} style={[T.head, { color: C.ink }]}>Not Now</Tx>
          </Pressable>
        </View>
      </View>
    </>
  );
}

/* go, and what Not Now does where it isn't the app's own answer (Your Account's is back). leaving: it has been answered: App.js keeps it over the page that
   is there next until it has gone, the panel going down the way it came and the photograph fading; onGone says it has. Nothing with a button on it
   fades: iOS leaves its glass out of what does (App.js). */
export default function Welcome({ go, onLater, leaving, onGone }) {
  const shape = useShape();
  const { w, h, pad, mid, side, kind } = shape;
  const reduce = useReduceMotion();
  const still = reduce || !!previewScreen || useContext(Opening) === null; // or it has been come back to
  const solid = [useReduceTransparency(), useIncreaseContrast()].some(Boolean);
  const [tall, setTall] = useState(ABOUT - 42);
  const words = tall + pad.b;
  const on = chairOn(shape, words);
  const [sharp, soft] = side ? WIDE : TALL;
  const near = useRef(new Animated.Value(still ? 0 : 1)).current; // the photograph comes up a little nearer than where it settles
  const seen = useRef(new Animated.Value(still ? 1 : 0)).current;
  const up = useRef(new Animated.Value(still ? 1 : 0)).current;
  const away = useRef(new Animated.Value(1)).current;
  const to = (value, toValue, duration, easing = SOFT, delay = 0) => Animated.timing(value, { toValue, duration, delay, easing, useNativeDriver: NATIVE });
  const come = () => { if (still) { near.setValue(0); seen.setValue(1); } else Animated.parallel([to(seen, 1, 450), to(near, 0, 2400)]).start(); };
  useEffect(() => { if (still) up.setValue(1); else to(up, 1, 780, SOFT, 260).start(); }, []);
  useEffect(() => {
    if (!leaving) return;
    Animated.parallel([...(reduce ? [] : [to(up, 0, 420, Easing.in(Easing.cubic))]), to(away, 0, reduce ? 200 : 460, Easing.inOut(Easing.quad), reduce ? 0 : 120)]).start(onGone);
  }, [leaving]);
  const low = kind === 'low';
  const gap = kind === 'open' ? 36 : 12;
  const room = side ? w - mid - gap - pad.r : w - pad.l - pad.r;
  const wide = Math.min(room, 440);
  // where the panel lies on the screen, for what is behind it to be behind it
  const at = { left: (side ? mid + gap : pad.l) + (room - wide) / 2, top: Math.max(pad.t, side ? pad.t + (h - pad.t - pad.b - tall) / 2 : h - pad.b - tall) };
  const far = Math.min(h, words + 30);
  const rises = (from) => [{ translateY: up.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }];
  return (
    <Tone.Provider value="dark">
      <View style={[StyleSheet.absoluteFill, s.whole, { pointerEvents: leaving ? 'none' : 'auto' }]} accessibilityElementsHidden={!!leaving} importantForAccessibility={leaving ? 'no-hide-descendants' : 'auto'}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: COURT, pointerEvents: 'none', opacity: away }]}>
          <Animated.Image key={side ? 'wide' : 'tall'} source={sharp} accessible={false} fadeDuration={0} onLoad={come} style={[s.at, on, { opacity: seen, transform: [{ scale: near.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }] }]} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, { pointerEvents: 'box-none', transform: rises(far) }, leaving && reduce && { opacity: away }]}>
          <ScrollView
            style={[s.at, side ? { left: mid, top: 0, width: w - mid, height: h } : { left: 0, top: 0, width: w, height: h }]}
            contentContainerStyle={[s.foot, { paddingTop: pad.t, paddingBottom: pad.b }, side ? { paddingLeft: gap, paddingRight: pad.r, justifyContent: 'center' } : { paddingLeft: pad.l, paddingRight: pad.r }]}
            bounces={false}
            showsVerticalScrollIndicator={false}
          >
            <View style={[s.panel, { width: wide, backgroundColor: DARK }]} onLayout={(e) => setTall(Math.round(e.nativeEvent.layout.height))}>
              {solid ? null : (
                <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
                  {/* it stays where the photograph is as the panel comes up over it */}
                  <Animated.Image key={side ? 'wide' : 'tall'} source={soft} accessible={false} fadeDuration={0} style={[s.at, on, { left: on.left - at.left - 1, top: on.top - at.top - 1, transform: rises(-far) }]} />
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: DARK, opacity: 0.7 }]} />
                </View>
              )}
              <View style={low ? s.tight : s.inside}><Panel {...{ go, low }} narrow={wide < 300} onLater={onLater || skip} hint={onLater ? 'Goes back' : 'Goes on without an account'} /></View>
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Tone.Provider>
  );
}

const s = StyleSheet.create({
  whole: { overflow: 'hidden' },
  at: { position: 'absolute' },
  foot: { flexGrow: 1, justifyContent: 'flex-end' },
  panel: { alignSelf: 'center', borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.16)' },
  inside: { padding: 20, paddingBottom: 12 },
  tight: { paddingVertical: 14, paddingHorizontal: 18 },
  promise: { marginTop: 4 },
  smaller: { fontSize: 26, lineHeight: 32 },
  why: { marginTop: 10, lineHeight: 23 },
  closer: { marginTop: 6, lineHeight: 21 },
  trouble: { marginTop: 12 },
  ways: { marginTop: 20, gap: 10 },
  near: { marginTop: 12 },
  others: { gap: 6 },
  beside: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  half: { flex: 1 },
  later: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
