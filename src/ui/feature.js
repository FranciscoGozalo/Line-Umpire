/* The card lit from within, made as The Tennis Broker's is (its FeatureCard.js), in the look's own colour
   (ui/looks.js lit): the one hero of a page (Home's state of play, a session's court and its calls, the second phone's
   latest call). Its colour a shade lighter at the top than at its foot, a soft light in each top corner, a lighter top
   edge, and in light a soft shadow that sits it on the page; in dark a thin light edge instead, where a shadow can't
   be seen. Nothing is drawn inside it but what it holds. With Increase Contrast, the plain colour.

   Words on it are FEATURE's (ui/theme.js): white, a softer white for what is under them, the look's figure colour for
   what stands out. Its lights are kept faint enough that every small word at a card's top reads at 4.5:1 or better. */
import React, { useId } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { FEATURE, LOOK, RADIUS, useColours, useIncreaseContrast } from './theme';

const LIT = LOOK.lit;

// the lights' size in points, as a lamp's: the same on every card, whatever its width
const LIME = { rx: 465, ry: 228, w: 480, h: 240 };
const GREEN = { rx: 304, ry: 180, w: 320, h: 200 };
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };

// what places the card (its margins, its share of a row) goes on the outer view; its padding and gap on the card's
const PLACING = new Set(['margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal',
  'marginVertical', 'alignSelf', 'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'width', 'minWidth', 'maxWidth',
  'height', 'minHeight', 'maxHeight', 'position', 'top', 'left', 'right', 'bottom', 'zIndex']);

function split(style) {
  const flat = StyleSheet.flatten(style) || {};
  const outer = {};
  const inner = {};
  for (const [k, v] of Object.entries(flat)) (PLACING.has(k) ? outer : inner)[k] = v;
  // a card given a height fills it
  if (outer.height != null || outer.minHeight != null) inner.flexGrow = 1;
  return [outer, inner];
}

/* style takes its padding, gap and margins; anything else (accessible, a label, a role) is the card's own. With
   onPress the whole card is a button, dimming a little while pressed. */
export function FeatureCard({ style, children, ...rest }) {
  const C = useColours();
  const plain = useIncreaseContrast();
  const lit = C.dark ? LIT.dark : LIT.light;
  const id = `f${useId().replace(/[^A-Za-z0-9]/g, '')}`;
  const [outer, inner] = split(style);
  const Outer = rest.onPress ? Pressable : View;
  const place = [{ borderRadius: RADIUS.feature }, lit.shadow && !plain ? { boxShadow: lit.shadow } : null, outer];
  return (
    <Outer {...rest} style={rest.onPress ? ({ pressed }) => [place, pressed && { opacity: 0.86 }] : place}>
      <View style={[{ borderRadius: RADIUS.feature, overflow: 'hidden', backgroundColor: plain ? FEATURE.green : lit.mid }, inner]}>
        {plain ? null : (
          <>
            <View pointerEvents="none" style={StyleSheet.absoluteFill} {...hidden}>
              <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id={`${id}Fall`} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={lit.top} />
                    <Stop offset="0.52" stopColor={lit.mid} />
                    <Stop offset="1" stopColor={lit.foot} />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100" height="100" fill={`url(#${id}Fall)`} />
              </Svg>
            </View>
            <Svg pointerEvents="none" width={GREEN.w} height={GREEN.h} style={{ position: 'absolute', top: 0, left: 0 }} {...hidden}>
              <Defs>
                <RadialGradient id={`${id}Green`} cx={0} cy={0} r={1} gradientUnits="userSpaceOnUse" gradientTransform={`scale(${GREEN.rx} ${GREEN.ry})`}>
                  <Stop offset="0" stopColor={lit.left[0]} stopOpacity={lit.left[1]} />
                  <Stop offset="0.62" stopColor={lit.left[0]} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Rect x="0" y="0" width={GREEN.w} height={GREEN.h} fill={`url(#${id}Green)`} />
            </Svg>
            <Svg pointerEvents="none" width={LIME.w} height={LIME.h} style={{ position: 'absolute', top: 0, right: 0 }} {...hidden}>
              <Defs>
                <RadialGradient id={`${id}Lime`} cx={0} cy={0} r={1} gradientUnits="userSpaceOnUse" gradientTransform={`translate(${LIME.w} 0) scale(${LIME.rx} ${LIME.ry})`}>
                  <Stop offset="0" stopColor={lit.right[0]} stopOpacity={lit.right[1]} />
                  <Stop offset="0.32" stopColor={lit.right[0]} stopOpacity={lit.right[1] * 0.32} />
                  <Stop offset="0.58" stopColor={lit.right[0]} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Rect x="0" y="0" width={LIME.w} height={LIME.h} fill={`url(#${id}Lime)`} />
            </Svg>
          </>
        )}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: RADIUS.feature, boxShadow: lit.edge }]} />
        {children}
      </View>
    </Outer>
  );
}

/* Words on a feature card, one style for each kind: its small capitals, a title, a name, a line under them, and the
   figure that stands out (a score) in lime, in tabular figures. */
export const F = StyleSheet.create({
  caps: { color: FEATURE.caps, fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 1.1, textTransform: 'uppercase', marginBottom: 2 },
  title: { color: FEATURE.ink, fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.2 },
  name: { color: FEATURE.ink, fontSize: 17, lineHeight: 22, fontWeight: '600' },
  line: { color: FEATURE.dim, fontSize: 15, lineHeight: 20 },
  foot: { color: FEATURE.dim, fontSize: 13, lineHeight: 18 },
  figure: { color: FEATURE.lime, fontSize: 30, lineHeight: 36, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.3 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: FEATURE.rule },
});
