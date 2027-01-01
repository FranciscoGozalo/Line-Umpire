/* A journey of a few steps on one page, as The Tennis Broker's New Session is (Francisco, 27 December 2026: "The app should have a familiar
   journey like the tennis broker as in with steps before the match"): its steps as numbered circles on a line, still at the top, and what
   each is about sliding across under them, the next in from the right and the one before from the left. A step done is green with a tick,
   the line to the next filling; the one it is at is lime; those to come are outlined. A step once seen stays as it was left. With Reduce
   Motion nothing slides: one gives way to the other.

     steps      their names                            at         which of them it is at
     onBack     to the step before, or out of it all from the first
     children   a Body (page.js) for each step that has a page */
import React, { Children, useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Keyboard, Platform, StyleSheet, View } from 'react-native';
import { previewScreen } from '../preview';
import { liquidGlass } from './glass';
import { Ground } from './ground';
import { Chevron, CloseIcon, TickIcon } from './icons';
import { oneLine, Round, Tx } from './kit';
import { usePaneWidth, useShape } from './page';
import { useSheet } from './sheet';
import { useColours, useReduceMotion } from './theme';

const NATIVE = Platform.OS !== 'web';
const GLIDE = { duration: 400, easing: Easing.bezier(0.25, 0.8, 0.25, 1) };
const DOT = 24;
const NAME = 72; // a step's name: this wide, its middle under its circle's
const GREEN = '#2F6B4F'; // done, and what is being done, in light and dark alike: The Tennis Broker's own

const come = (value, toValue, still) => Animated.timing(value, { toValue, ...GLIDE, ...(still ? { duration: 1 } : null), useNativeDriver: NATIVE }).start();

function Line({ done, still }) {
  const C = useColours();
  const full = useRef(new Animated.Value(done ? 1 : 0)).current;
  useEffect(() => { come(full, done ? 1 : 0, still); }, [done]);
  return (
    <View style={[s.line, { backgroundColor: C.faint }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: GREEN, transformOrigin: 'left', transform: [{ scaleX: full }] }]} />
    </View>
  );
}

export const stepWords = (steps, at) => `Step ${at + 1} of ${steps.length}, ${steps[at]}`;

export function Steps({ steps, at, still, style }) {
  const C = useColours();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={`${stepWords(steps, at)}${at ? `. ${steps.slice(0, at).join(', ')} done` : ''}`} accessibilityValue={{ min: 1, max: steps.length, now: at + 1 }} style={[s.steps, style]}>
      {steps.map((name, i) => {
        const done = i < at;
        const on = i === at;
        const last = i === steps.length - 1;
        return (
          <View key={name} style={[s.step, last ? { width: DOT } : { flex: 1 }]}>
            <View style={s.one}>
              <View style={[s.dot, done ? { backgroundColor: GREEN } : on ? { backgroundColor: C.lime } : { borderWidth: 1.5, borderColor: C.faint }]}>
                {done ? <TickIcon size={13} color="#FFFFFF" /> : <Tx maxFontSizeMultiplier={1} style={[s.number, { color: on ? C.onLime : C.soft }]}>{i + 1}</Tx>}
              </View>
              <Tx {...oneLine(0.8)} maxFontSizeMultiplier={1.2} style={[s.name, { color: on ? C.ink : done ? C.you : C.soft, fontWeight: on ? '600' : '400' }]}>{name}</Tx>
            </View>
            {last ? null : <Line done={done} still={still} />}
          </View>
        );
      })}
    </View>
  );
}

function Slide({ i, on, at, fade, still, w, children }) {
  // Liquid Glass inside what fades in from nothing can be left out for good (App.js): there a step that isn't shown is simply not drawn
  const style = still ? (liquidGlass ? { display: on ? 'flex' : 'none' } : { opacity: on ? fade : 0 }) : { transform: [{ translateX: at.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [w, 0, -w] }) }] };
  return <Animated.View aria-hidden={!on} style={[StyleSheet.absoluteFill, { pointerEvents: on ? 'auto' : 'none' }, style]}>{children}</Animated.View>;
}

export function Journey({ steps, at, onBack, children }) {
  const { w, h, pad, side } = useShape();
  const still = useReduceMotion();
  const sheet = useSheet(); // opened from a page of the same sheet, its first step goes back to that page rather than closing anything
  const deep = at > 0 || (!!sheet && !sheet.first);
  const half = usePaneWidth(true, false) - 54;
  const pages = Children.toArray(children);
  const seen = useRef(new Set()).current;
  seen.add(at);
  const now = useRef(new Animated.Value(at)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const was = useRef(at);
  useEffect(() => {
    if (was.current === at) return;
    was.current = at;
    Keyboard.dismiss();
    if (previewScreen) now.setValue(at); else come(now, at, still);
    if (still) { fade.setValue(0); come(fade, 1); }
    AccessibilityInfo.announceForAccessibility(stepWords(steps, at));
  }, [at]);
  return (
    <View style={s.fill}>
      <Ground w={w} h={h} />
      {pages.map((page, i) => (seen.has(i) ? <Slide key={i} {...{ i, still, fade, w }} at={now} on={i === at}>{page}</Slide> : null))}
      {/* beside the way back: in the middle of the page, or of its first half where it has two */}
      <Steps {...{ steps, at, still }} style={[s.at, { top: pad.t }, side ? { left: pad.l + 54, width: Math.min(320, half) } : { left: pad.l + 54, right: pad.r + 54 }]} />
      <View style={[s.at, { left: pad.l - 4, top: pad.t }]}><Round icon={deep ? Chevron : CloseIcon} label={deep ? 'Back' : 'Close'} onPress={onBack} /></View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  at: { position: 'absolute' },
  steps: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: (NAME - DOT) / 2 },
  step: { flexDirection: 'row', alignItems: 'flex-start' },
  one: { width: NAME, marginHorizontal: -(NAME - DOT) / 2, alignItems: 'center' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: 'center', justifyContent: 'center' },
  number: { fontSize: 13, lineHeight: 17, fontWeight: '700' },
  name: { marginTop: 4, fontSize: 12, lineHeight: 16 },
  line: { flex: 1, height: 2, marginTop: DOT / 2 - 1, marginHorizontal: 6, borderRadius: 1, overflow: 'hidden' },
});
