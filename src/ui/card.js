/* What a page's content stands on. Card: the one thing a page is about, on the app's deep green, lit from its top corners as
   The Tennis Broker's own cards are, where your side is lime and the other white in light and dark alike. Panel: the rest,
   its rows on a plain sheet. Neither is glass, which is for what is pressed and floats. */
import React, { memo, useId, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { CARD, themed, Tone, useIncreaseContrast } from './theme';

const hidden = { pointerEvents: 'none', accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };

/* A drawing of 100 by 100 stretched over the card, never a shape sized in percent: iPhone keeps such a shape at the size it
   was first drawn (The Tennis Broker's cards, 15 November 2026). The lights are lamps: sized in points, whatever the card is. */
const Lit = memo(function Lit({ w }) {
  const id = useId().replace(/[^A-Za-z0-9]/g, '');
  const lamp = (key, [colour, at], box, rx, ry) => (
    <Svg key={key} width={rx * 2} height={ry * 2} style={[s.at, box]}>
      <Defs>
        <RadialGradient id={`${id}${key}`} cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={colour} stopOpacity={at} />
          <Stop offset="0.5" stopColor={colour} stopOpacity={at * 0.4} />
          <Stop offset="1" stopColor={colour} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={rx} cy={ry} rx={rx} ry={ry} fill={`url(#${id}${key})`} />
    </Svg>
  );
  const wide = Math.max(150, Math.min(260, w * 0.62));
  return (
    <View {...hidden} style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={CARD.top} />
            <Stop offset="1" stopColor={CARD.foot} />
          </LinearGradient>
        </Defs>
        <Path d="M0 0H100V100H0z" fill={`url(#${id}f)`} />
      </Svg>
      {lamp('r', CARD.lamps[0], { right: -wide * 0.7, top: -120 }, wide, 130)}
      {lamp('l', CARD.lamps[1], { left: -wide * 0.8, top: -90 }, wide, 120)}
    </View>
  );
});

export function Card({ children, style, onPress, label, hint }) {
  const c = useS();
  const [w, setW] = useState(320);
  const plain = useIncreaseContrast();
  const inside = (
    <>
      {plain ? null : <Lit w={w} />}
      <Tone.Provider value="card">{children}</Tone.Provider>
    </>
  );
  const own = [c.card, style];
  const onLayout = (e) => setW(Math.round(e.nativeEvent.layout.width));
  if (!onPress) return <View style={c.cast}><View style={own} onLayout={onLayout}>{inside}</View></View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [c.cast, { opacity: pressed ? 0.85 : 1 }]}>
      <View style={own} onLayout={onLayout}>{inside}</View>
    </Pressable>
  );
}

export function Panel({ children, style }) {
  const c = useS();
  return <View style={c.cast2}><View style={[c.panel, style]}>{children}</View></View>;
}

const s = StyleSheet.create({ at: { position: 'absolute' } });
const useS = themed((C) => StyleSheet.create({
  cast: { borderRadius: 28, ...(C.dark ? null : { boxShadow: '0 8px 22px rgba(20, 55, 39, 0.2)' }) },
  card: { borderRadius: 28, overflow: 'hidden', padding: 20, backgroundColor: CARD.foot, borderWidth: 1, borderColor: C.plain ? 'rgba(255, 255, 255, 0.5)' : 'rgba(255, 255, 255, 0.13)' },
  cast2: { borderRadius: 24, ...(C.dark ? null : { boxShadow: '0 5px 18px rgba(15, 21, 18, 0.05)' }) },
  panel: { borderRadius: 24, overflow: 'hidden', backgroundColor: C.panel, borderWidth: 1, borderColor: C.edge },
}));
