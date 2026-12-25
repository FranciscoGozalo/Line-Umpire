/* The look, settled with Francisco on 25 December 2026 ("polished, clean, minimalist where it counts, meaningful where it
   needs to"; then "reuse/refine the [palette] from the tennis broker app"; "build from day 0 as an iPhone Duo App"; "Use
   Apple's liquid glass design language"):

   - One colour means one thing: your side. The Tennis Broker's green on light, its lime on dark; the other side is plain
     ink, and everything else ink or grey. Lime is besides that the page's one main button, and the ball of whoever serves.
   - A page is words and figures on a plain, warm ground with a little light at its corners: no cards, hairlines between rows.
   - What can be pressed floats over it, in Apple's Liquid Glass (glass.js, menu.ios.js). The score never does.

   useColours() is the palette for the iPhone's appearance; themed(make) a screen's own styles, made once for each. */
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, useColorScheme } from 'react-native';

const LIME = '#D7F24A';

const LIGHT = {
  dark: false,
  bg: '#F7F7F3',
  ink: '#0F1512',
  soft: '#5F6963', // words that explain: 5.3:1
  faint: '#838C86', // large figures passed over, and marks: 3.2:1
  line: 'rgba(15, 21, 18, 0.11)',
  fill: 'rgba(15, 21, 18, 0.06)',
  you: '#24744F', // your side: 5.3:1 on the ground, and 3.2:1 beside the ink of the other's
  wash: 'rgba(215, 242, 74, 0.62)', // under the match's line, where you were ahead
  wane: 'rgba(15, 21, 18, 0.07)', // and where you weren't
  ring: '#24744F', // round the ball, which light wouldn't show
  lights: [[LIME, 0.42], ['#2F6B4F', 0.2], [LIME, 0.34]],
  danger: '#AE2E22',
  glass: ['rgba(255, 255, 255, 0.78)', 'rgba(255, 255, 255, 0.98)', 'rgba(15, 21, 18, 0.13)'],
};
const DARK = {
  dark: true,
  bg: '#0F1512',
  ink: '#FFFFFF',
  soft: '#A3AEA7',
  faint: '#6F7A73',
  line: 'rgba(255, 255, 255, 0.13)',
  fill: 'rgba(255, 255, 255, 0.09)',
  you: LIME,
  wash: 'rgba(215, 242, 74, 0.2)',
  wane: 'rgba(255, 255, 255, 0.08)',
  ring: LIME,
  lights: [[LIME, 0.2], ['#2F6B4F', 0.5], [LIME, 0.2]],
  danger: '#FF7A6E',
  glass: ['rgba(255, 255, 255, 0.13)', 'rgba(255, 255, 255, 0.22)', 'rgba(0, 0, 0, 0.4)'],
};
for (const C of [LIGHT, DARK]) { C.lime = LIME; C.onLime = '#0F1512'; }
export const PALETTES = { light: LIGHT, dark: DARK };

export const useScheme = () => (useColorScheme() === 'dark' ? 'dark' : 'light');
export const useColours = () => PALETTES[useScheme()];

function typeFor(C) {
  return StyleSheet.create({
    title: { color: C.ink, fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: -0.85 },
    name: { color: C.ink, fontSize: 24, lineHeight: 30, fontWeight: '600', letterSpacing: -0.55 },
    head: { color: C.ink, fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.25 },
    body: { color: C.ink, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
    say: { color: C.soft, fontSize: 19, lineHeight: 26, letterSpacing: -0.25 },
    soft: { color: C.soft, fontSize: 15, lineHeight: 20, letterSpacing: -0.1 },
    foot: { color: C.soft, fontSize: 13, lineHeight: 18 },
    num: { fontVariant: ['tabular-nums'] },
  });
}
const TYPE = { light: typeFor(LIGHT), dark: typeFor(DARK) };
export const useType = () => TYPE[useScheme()];

export function themed(make) {
  const made = {};
  return function useStyles() {
    const scheme = useScheme();
    if (!made[scheme]) made[scheme] = make(PALETTES[scheme], TYPE[scheme]);
    return made[scheme];
  };
}

function useAccessibility(ask, event) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    const read = AccessibilityInfo[ask];
    if (typeof read === 'function') Promise.resolve().then(() => read.call(AccessibilityInfo)).then((v) => { if (live) setOn(!!v); }).catch(() => {});
    let sub = null;
    if (Platform.OS !== 'web') {
      try { sub = AccessibilityInfo.addEventListener(event, (v) => setOn(!!v)); } catch (e) { sub = null; }
    }
    return () => { live = false; if (sub && sub.remove) sub.remove(); };
  }, [ask, event]);
  return on;
}
export const useReduceMotion = () => useAccessibility('isReduceMotionEnabled', 'reduceMotionChanged');
export const useReduceTransparency = () => useAccessibility('isReduceTransparencyEnabled', 'reduceTransparencyChanged');
