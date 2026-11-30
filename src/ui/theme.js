/* The look: the colours, the type and light or dark. Which colours is the look this export was made in (ui/looks.js:
   the shipped one, The Tennis Broker's family, or one of Line Umpire's own being mocked); everything here reads them
   from there. Light or dark as the iPhone is; the camera's steps always dark around the picture, as Apple's Camera is.

   - BRAND: the look's two colours (its main colour and its accent).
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
import { lookFor } from './looks';

/* Which look this export is made in (ui/looks.js): EXPO_PUBLIC_LOOK=a, b or c as the app is exported, the shipped one
   when unset. Expo writes the value into the bundle, so a build shows one look and never changes it. */
export const LOOK = lookFor(process.env.EXPO_PUBLIC_LOOK);

export const BRAND = LOOK.brand;

const LIGHT = { name: 'light', dark: false, ...LOOK.light };
const DARK = { name: 'dark', dark: true, ...LOOK.dark };

export const PALETTES = { light: LIGHT, dark: DARK };

/* The court drawn from above (ui/plan.js) and close up (CallView.js): the run-off and the court a shade apart, white
   lines, the ball's way, and each ball as it was judged (in, out, too close to call). It is a picture of a court, so
   it is the same on a light page as on a dark one. */
export const COURT = LOOK.court;

/* The colour of a feature card (ui/feature.js), and what is written on it. */
export const FEATURE = LOOK.feature;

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
