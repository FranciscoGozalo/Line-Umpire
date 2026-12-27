/* The space something is being made for, until it is there (Francisco, 27 December 2026: "on the 'space' where they'll be add an
   animation like you have here on claude when opening an artefact. Just make it tennis inspired"): a rally. A ball is struck, clears
   the net, lands and comes up to be struck back, over and over, on the ground the report or the reel will have, at the pace a
   rally has (core/rally.js: "it should be paced like tennis").

   Everything in it moves by transform and opacity alone, so iPhone keeps it moving while the app itself is busy making the thing.
   Nothing of it is said: what is being made is said by the words with it, or beside it. Reduce Motion: the ball at rest over the net. */
import React, { memo, useEffect, useId, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { LOOP, NET, REACH, RESTS, RUN, TOP } from '../core/rally';
import { Tx } from './kit';
import { Tone, useIncreaseContrast, useReduceMotion, useType } from './theme';

const NATIVE = Platform.OS !== 'web';
const hidden = { pointerEvents: 'none', accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };

/* ---------- a rally (core/rally.js) ---------- */

const TIMES = RUN.map((p) => p.t);
const across = { inputRange: TIMES, outputRange: RUN.map((p) => p.x) };
const up = { inputRange: TIMES, outputRange: RUN.map((p) => -p.h) };
// its shadow: under it, lighter and wider the higher it is
const cast = { inputRange: TIMES, outputRange: RUN.map((p) => 0.34 - 0.24 * (p.h / TOP)) };
const spread = { inputRange: TIMES, outputRange: RUN.map((p) => 1 + 0.9 * (p.h / TOP)) };

const BALL = 11;
// what follows it, each a little later, smaller and fainter: [how much later (seconds), how large, how strong]. The quicker the
// ball, the longer its tail: longest off the strings, shortest as it comes up off the court.
const TAIL = [[0.022, 10, 0.34], [0.044, 9, 0.26], [0.066, 8, 0.19], [0.088, 7, 0.13], [0.11, 6, 0.08], [0.132, 5, 0.04]];
const WIDE = 2 * REACH + 36;
const HIGH = TOP + BALL + 10;
const FLOOR = HIGH - 6; // the court's line, from the top

const Rally = memo(function Rally({ accent, still }) {
  const at = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return undefined;
    at.setValue(0);
    const run = Animated.loop(Animated.timing(at, { toValue: LOOP, duration: Math.round(LOOP * 1000), easing: Easing.linear, useNativeDriver: NATIVE }));
    run.start();
    return () => run.stop();
  }, [still]);
  const later = (by) => Animated.modulo(Animated.add(at, LOOP - by), LOOP);
  const placed = (when, size) => (still
    ? [{ translateX: RESTS.x }, { translateY: -RESTS.h }]
    : [{ translateX: when.interpolate(across) }, { translateY: when.interpolate(up) }]).concat(size === BALL ? [] : [{ scale: size / BALL }]);
  return (
    <View {...hidden} style={s.court}>
      <View style={s.line} />
      <View style={s.net} />
      <Animated.View style={[s.cast, still ? { opacity: 0.12, transform: [{ scaleX: 1.9 }] } : { opacity: at.interpolate(cast), transform: [{ translateX: at.interpolate(across) }, { scaleX: at.interpolate(spread) }] }]} />
      {still ? null : TAIL.map(([by, size, strong]) => <Animated.View key={by} style={[s.ball, { backgroundColor: accent, opacity: strong, transform: placed(later(by), size) }]} />)}
      <Animated.View style={[s.ball, { backgroundColor: accent, transform: placed(at, BALL) }]} />
    </View>
  );
});

/* ---------- the ground it is on ---------- */

/* A fall of colour from the top to the foot and one soft light in the top right corner, as the cover and the reel have: a drawing
   of 100 by 100 stretched over the space, and a lamp sized in points (ui/card.js). */
const Ground = memo(function Ground({ colours, accent }) {
  const id = useId().replace(/[^A-Za-z0-9]/g, '');
  return (
    <View {...hidden} style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={colours[0]} />
            <Stop offset="1" stopColor={colours[1]} />
          </LinearGradient>
        </Defs>
        <Path d="M0 0H100V100H0z" fill={`url(#${id}f)`} />
      </Svg>
      <Svg width={360} height={300} style={s.lamp}>
        <Defs>
          <RadialGradient id={`${id}l`} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={accent} stopOpacity={0.2} />
            <Stop offset="0.5" stopColor={accent} stopOpacity={0.07} />
            <Stop offset="1" stopColor={accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={180} cy={150} rx={180} ry={150} fill={`url(#${id}l)`} />
      </Svg>
    </View>
  );
});

function Words({ children }) {
  const T = useType();
  return <Tx style={[T.say, s.words]} accessibilityLiveRegion="polite">{children}</Tx>;
}

// A reel's ground, for the space it is made in: its own flat colour, with its second light's over the top of it.
export function reelGround(look) {
  const flat = [1, 3, 5].map((i) => parseInt(look.flat.slice(i, i + 2), 16));
  const light = look.lights[1][0].split(',').map(Number);
  return [`rgb(${flat.map((v, i) => Math.round(v + 0.3 * (light[i] - v))).join(', ')})`, look.flat];
}

/* ---------- the space ---------- */

/* show: while it is being made; gone, it fades from over what was made. colours: the ground's, top and foot. accent: the ball's.
   words: what is being made, where nothing beside it says so. It fills whatever it is put in. */
export function Making({ show = true, words = null, colours, accent = '#D7F24A', style }) {
  const still = useReduceMotion();
  const plain = useIncreaseContrast();
  const seen = useRef(new Animated.Value(show ? 1 : 0)).current;
  const [there, setThere] = useState(show);
  useEffect(() => {
    if (show) setThere(true);
    const run = Animated.timing(seen, { toValue: show ? 1 : 0, duration: show ? 200 : 340, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE });
    run.start(({ finished }) => { if (finished && !show) setThere(false); });
    return () => run.stop();
  }, [show]);
  if (!there && !show) return null;
  // as it goes, the rally and the words are gone before the ground is: no words are seen through what was made
  const drawn = seen.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0, 1] });
  return (
    <Animated.View pointerEvents={show ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, s.whole, { backgroundColor: colours[1], opacity: seen }, style]}>
      {plain ? null : <Ground colours={colours} accent={accent} />}
      <Animated.View style={[StyleSheet.absoluteFill, s.space, { opacity: drawn }]}>
        <Rally accent={accent} still={still} />
        {words ? <Tone.Provider value="card"><Words>{words}</Words></Tone.Provider> : null}
      </Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  whole: { overflow: 'hidden' },
  space: { alignItems: 'center', justifyContent: 'center', gap: 22, padding: 24 },
  lamp: { position: 'absolute', right: -150, top: -130 },
  court: { width: WIDE, height: HIGH },
  line: { position: 'absolute', left: 0, right: 0, top: FLOOR, height: 1.5, borderRadius: 1, backgroundColor: 'rgba(255, 255, 255, 0.2)' },
  net: { position: 'absolute', left: WIDE / 2 - 1.25, top: FLOOR - NET, width: 2.5, height: NET, borderTopLeftRadius: 1.25, borderTopRightRadius: 1.25, backgroundColor: 'rgba(255, 255, 255, 0.62)' },
  cast: { position: 'absolute', left: WIDE / 2 - 6, top: FLOOR - 1, width: 12, height: 3.5, borderRadius: 2, backgroundColor: '#000000' },
  ball: { position: 'absolute', left: WIDE / 2 - BALL / 2, top: FLOOR - BALL, width: BALL, height: BALL, borderRadius: BALL / 2 },
  words: { textAlign: 'center', color: 'rgba(255, 255, 255, 0.8)' },
});
