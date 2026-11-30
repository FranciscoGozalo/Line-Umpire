/* The look: The Tennis Broker's family (/home/user/ttb, its "Design rules"), so the two apps read as siblings. Deep
   green and electric lime on a calm ground, light or dark as the iPhone is, white cards in light and TTB's dark cards
   in dark; the camera's steps always dark around the picture, as Apple's Camera is.

   - BRAND: the two colours both apps are made of.
   - LIGHT and DARK: every colour a screen uses, by what it is for, never by what it looks like.
   - useColours(): the palette for where it is drawn: the iPhone's appearance (useColorScheme), unless a screen sits
     inside <Scheme dark> (the camera's steps, and what is laid over them).
   - themed(make): a screen's own StyleSheet made from the palette (and the type), once for each, so a screen's styles
     stay beside it as they always have: const useS = themed((C, T) => StyleSheet.create({ ... })), then const s = useS().
   - useType(): the type, one style for each kind of words, coloured for the palette.
   - COURT: the court as it is drawn from above and close up: a picture of a court, the same in light and dark.

   The iPhone's appearance reaches the app as React Native's Appearance does. A build whose app.json asks for dark
   (userInterfaceStyle, 0.2.0 and 0.3.0) is told dark whatever the iPhone is set to, and so shows the dark look; the
   browser, and a build that asks for "automatic", follow the phone. */
import { createContext, createElement, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, useColorScheme } from 'react-native';

export const BRAND = { green: '#2F6B4F', lime: '#D7F24A', limeInk: '#173404' };

const LIGHT = {
  name: 'light',
  dark: false,
  bg: '#F7F7F3',
  card: '#FFFFFF',
  // a control's own ground inside a card (the segmented control's track, a grey button), and a row being pressed
  raised: '#EEF1E8',
  line: '#E2E7DB',
  edge: 'rgba(22, 35, 29, 0.10)',
  ink: '#16231D',
  dim: '#5B6E62',
  // chevrons and what is there to be seen past, never words that must be read
  faint: '#9AA79F',
  green: BRAND.green,
  onGreen: '#FFFFFF',
  greenInk: '#2F6B4F',
  tint: 'rgba(47, 107, 79, 0.10)',
  lime: BRAND.lime,
  limeInk: BRAND.limeInk,
  // the verdicts in words: 4.5:1 or more on the page and on a card
  out: '#C8382B',
  in: '#2F6B4F',
  close: '#9A6A00',
  warn: '#9A6A00',
  danger: '#C8382B',
  dangerInk: '#AE2E22',
  dangerTint: 'rgba(200, 56, 43, 0.10)',
  glass: 'rgba(255, 255, 255, 0.74)',
  glassLine: 'rgba(255, 255, 255, 0.92)',
  glassSolid: '#FFFFFF',
  shadow: 'rgba(15, 21, 18, 0.14)',
  scrim: 'rgba(15, 21, 18, 0.32)',
  // the tennis ball beside the side serving: optic yellow, with an edge where the ground is light
  ball: '#D7F24A',
  ballEdge: 'rgba(23, 52, 4, 0.45)',
  stage: '#000000',
  cyan: '#64D2FF',
};

const DARK = {
  name: 'dark',
  dark: true,
  bg: '#0F1512',
  card: '#18211C',
  raised: '#222D27',
  line: '#2A3731',
  edge: 'rgba(255, 255, 255, 0.12)',
  ink: '#E9EEE6',
  dim: '#A3B3A8',
  faint: '#66766C',
  green: BRAND.green,
  onGreen: '#FFFFFF',
  greenInk: '#8FD3AE',
  tint: 'rgba(143, 211, 174, 0.14)',
  lime: BRAND.lime,
  limeInk: BRAND.limeInk,
  out: '#FF6B5E',
  in: BRAND.lime,
  close: '#FFC94D',
  warn: '#FFC94D',
  danger: '#C8382B',
  dangerInk: '#FF7A6E',
  dangerTint: 'rgba(255, 107, 94, 0.16)',
  glass: 'rgba(30, 40, 35, 0.74)',
  glassLine: 'rgba(255, 255, 255, 0.12)',
  glassSolid: '#222D27',
  shadow: 'rgba(0, 0, 0, 0.45)',
  scrim: 'rgba(0, 0, 0, 0.5)',
  ball: '#D7F24A',
  ballEdge: 'transparent',
  stage: '#000000',
  cyan: '#64D2FF',
};

export const PALETTES = { light: LIGHT, dark: DARK };

/* The court drawn from above (ui/plan.js) and close up (CallView.js): the run-off and the court a shade apart in the
   app's own greens, white lines, and each ball as it was judged (lime in, red out, amber too close to call). It is a
   picture of a court, so it is the same on a light page as on a dark one. */
export const COURT = {
  run: '#1B4431',
  surface: '#24563E',
  paint: '#F4F6F1',
  dot: { in: BRAND.lime, out: '#FF6B5E', close: '#FFC94D' },
};

/* The deep green of a feature card (ui/feature.js), as TTB's, and what is written on it. */
export const FEATURE = {
  green: '#1F4D37',
  ink: '#FFFFFF',
  dim: 'rgba(255, 255, 255, 0.74)',
  caps: 'rgba(255, 255, 255, 0.78)',
  lime: BRAND.lime,
  // a verdict on the green: lime in, a lighter red out (3:1 and more at its size), amber too close
  out: '#FF8A7D',
  close: '#FFD36B',
};

const Forced = createContext(null);

// Everything inside is drawn dark, whatever the iPhone's appearance (the camera's steps).
export function Scheme({ dark, children }) {
  return createElement(Forced.Provider, { value: dark ? 'dark' : null }, children);
}

export function useScheme() {
  const forced = useContext(Forced);
  const system = useColorScheme();
  return forced || (system === 'dark' ? 'dark' : 'light');
}

export const useColours = () => PALETTES[useScheme()];

// The radius of each kind of surface: a grouped list's card, a card of content, a feature card.
export const RADIUS = { list: 16, card: 22, feature: 26 };

function typeFor(C) {
  return StyleSheet.create({
    large: { color: C.ink, fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: -0.4 },
    title: { color: C.ink, fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.2 },
    head: { color: C.ink, fontSize: 17, lineHeight: 22, fontWeight: '600' },
    body: { color: C.ink, fontSize: 17, lineHeight: 22 },
    sub: { color: C.dim, fontSize: 15, lineHeight: 20 },
    foot: { color: C.dim, fontSize: 13, lineHeight: 18 },
    // a group's heading, as iOS's grouped lists have it
    group: { color: C.dim, fontSize: 13, lineHeight: 18, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase' },
    // small capitals: a feature card's label, the step's line over the camera
    caps: { color: C.dim, fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 1.1, textTransform: 'uppercase' },
    num: { fontVariant: ['tabular-nums'] },
  });
}
const TYPE = { light: typeFor(LIGHT), dark: typeFor(DARK) };
export const TYPES = TYPE;

export const useType = () => TYPE[useScheme()];

/* A screen's styles from the palette and the type: made once for each, and the same object every time after. */
export function themed(make) {
  const made = {};
  return function useStyles() {
    const scheme = useScheme();
    if (!made[scheme]) made[scheme] = make(PALETTES[scheme], TYPE[scheme]);
    return made[scheme];
  };
}

// Followed as it changes: Reduce Motion, Reduce Transparency (glass made solid) and Increase Contrast (a feature card
// its plain green).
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
export const useIncreaseContrast = () => useAccessibility(Platform.OS === 'ios' ? 'isDarkerSystemColorsEnabled' : 'isHighTextContrastEnabled', Platform.OS === 'ios' ? 'darkerSystemColorsChanged' : 'highTextContrastChanged');
