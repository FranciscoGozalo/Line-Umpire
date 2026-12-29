/* The look, settled with Francisco on 25 December 2026 ("polished, clean, minimalist where it counts, meaningful where it
   needs to"; then "reuse/refine the [palette] from the tennis broker app"; "build from day 0 as an iPhone Duo App"; "Use
   Apple's liquid glass design language"):

   - One colour means one thing: your side. The Tennis Broker's green on light, its lime on dark; the other side is plain
     ink, and everything else ink or grey. Lime is besides that the page's one main button, and the ball of whoever serves.
   - A page's ground is plain and warm, with a wash of light from its top and another from its foot, which drift (ground.js). What the page is about stands on it in a deep green
     card, lit as The Tennis Broker's are, and the rest on plain panels, a hairline between rows (card.js; Francisco, once it
     was on an iPhone: "The app interface looks barebones"). The scoreboard alone is bare: two scores, as large as they go.
   - What can be pressed floats over it, in Apple's Liquid Glass (glass.js, menu.ios.js). The score never does.

   useColours() is the palette for the iPhone's appearance; themed(make) a screen's own styles, made once for each. */
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, useColorScheme, useWindowDimensions } from 'react-native';
import { previewLooks } from '../preview';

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
  ring: '#24744F', // round the ball, which light wouldn't show
  // the ground's fine lines (core/ground.js): as strong as a word that explains can lie on and still read at 4.5:1; its light is
  // core/wash.js's, held to the same
  lines: ['#2F6B4F', 0.11],
  panel: 'rgba(255, 255, 255, 0.74)',
  edge: 'rgba(255, 255, 255, 0.95)',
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
  ring: LIME,
  lines: [LIME, 0.1],
  panel: 'rgba(255, 255, 255, 0.065)',
  edge: 'rgba(255, 255, 255, 0.09)',
  danger: '#FF7A6E',
  glass: ['rgba(255, 255, 255, 0.13)', 'rgba(255, 255, 255, 0.22)', 'rgba(0, 0, 0, 0.4)'],
};
// on the deep green card (card.js), the same in light and dark: every small word at 4.5:1 or better, its lights included
export const CARD = { top: '#255A45', foot: '#1A4331', lamps: [[LIME, 0.14], ['#5FA37F', 0.28]] };
const ON_CARD = {
  ...DARK,
  bg: '#225340',
  soft: 'rgba(255, 255, 255, 0.86)',
  faint: 'rgba(255, 255, 255, 0.6)',
  line: 'rgba(255, 255, 255, 0.2)',
  fill: 'rgba(255, 255, 255, 0.13)',
};
// With Increase Contrast: every word at 7:1 or better, lines that can be seen, and nothing lit from behind
const more = { plain: true, lines: null, glass: null };
const LIGHT_MORE = { ...LIGHT, ...more, bg: '#FFFFFF', soft: '#3B443F', faint: '#565F59', line: 'rgba(15, 21, 18, 0.45)', fill: 'rgba(15, 21, 18, 0.1)', you: '#145238', ring: '#145238', panel: '#FFFFFF', edge: 'rgba(15, 21, 18, 0.45)', danger: '#8A1C12' };
const DARK_MORE = { ...DARK, ...more, bg: '#000000', soft: '#D6DDD9', faint: '#AEB8B2', line: 'rgba(255, 255, 255, 0.5)', fill: 'rgba(255, 255, 255, 0.18)', panel: '#101613', edge: 'rgba(255, 255, 255, 0.5)', danger: '#FF9C92' };
const ON_CARD_MORE = { ...ON_CARD, ...more, bg: '#1A4331', soft: '#FFFFFF', faint: 'rgba(255, 255, 255, 0.82)', line: 'rgba(255, 255, 255, 0.5)', fill: 'rgba(255, 255, 255, 0.2)' };
const ALL = { light: LIGHT, dark: DARK, card: ON_CARD, lightMore: LIGHT_MORE, darkMore: DARK_MORE, cardMore: ON_CARD_MORE };
for (const C of Object.values(ALL)) { C.lime = LIME; C.onLime = '#0F1512'; }
export const PALETTES = ALL;

// Increase Contrast, asked for once for every part of the page
let contrast = previewLooks.contrast;
const hearing = new Set();
const found = (on) => { if (!!on !== contrast) { contrast = !!on; for (const fn of hearing) fn(); } };
if (Platform.OS === 'ios') {
  AccessibilityInfo.isDarkerSystemColorsEnabled().then(found, () => {});
  AccessibilityInfo.addEventListener('darkerSystemColorsChanged', found);
}
export const useIncreaseContrast = () => useSyncExternalStore((fn) => { hearing.add(fn); return () => hearing.delete(fn); }, () => contrast, () => contrast);

/* Larger Text: how much larger than it is drawn, and whether it is one of Accessibility's own sizes, where what stands beside a name goes
   under it. */
export const useLarger = () => { const { fontScale } = useWindowDimensions(); return previewLooks.text || fontScale || 1; };
export const useBig = () => useLarger() >= 1.5;

export const useScheme = () => (useColorScheme() === 'dark' ? 'dark' : 'light');
export const Tone = createContext(null); // 'card' for what stands on one
function useTone() { const scheme = useScheme(); const strong = useIncreaseContrast(); const tone = useContext(Tone) || scheme; return strong ? `${tone}More` : tone; }
export const useColours = () => PALETTES[useTone()];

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
const TYPE = Object.fromEntries(Object.entries(ALL).map(([tone, C]) => [tone, typeFor(C)]));
export const useType = () => TYPE[useTone()];

export function themed(make) {
  const made = {};
  return function useStyles() {
    const scheme = useTone();
    if (!made[scheme]) made[scheme] = make(PALETTES[scheme], TYPE[scheme]);
    return made[scheme];
  };
}

const known = {}; // what was answered last, so that a page opened next has it from its first frame
function useAccessibility(ask, event) {
  const [on, set] = useState(() => !!known[ask]);
  const setOn = (v) => { known[ask] = v; set(v); };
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
