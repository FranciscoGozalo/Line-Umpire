/* A figure from match to match, in percent: one curve, a dot for each match, and the figure beside the one chosen, the
   latest until another is tapped. points: [{ label: the day, value }], the first played first, two at least. label: all of
   it in words, which is what VoiceOver reads (the matches are listed below it on the page as well). */
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line as Rule, Path } from 'react-native-svg';
import { through } from '../core/chart';
import { Tx } from './kit';
import { themed, useColours, useType } from './theme';

const TALL = 132;
const TOP = 34; // room for the figure over the highest dot
const AXIS = 34;
const EDGE = 14;
const STEP = 20;

export function Line({ points, label }) {
  const C = useColours();
  const T = useType();
  const s = useS();
  const [w, setW] = useState(0);
  const [picked, pick] = useState(null);
  const chosen = picked == null || picked >= points.length ? points.length - 1 : picked;
  const values = points.map((p) => p.value);
  let lo = Math.floor(Math.min(...values) / STEP) * STEP;
  let hi = Math.ceil(Math.max(...values) / STEP) * STEP;
  if (lo === hi) { if (hi < 100) hi += STEP; else lo -= STEP; }
  const ticks = Array.from({ length: (hi - lo) / STEP + 1 }, (_, i) => lo + i * STEP);
  const x = (i) => AXIS + EDGE + ((w - AXIS - EDGE * 2) * i) / (points.length - 1);
  const y = (v) => TOP + TALL * (1 - (v - lo) / (hi - lo));
  const slot = w ? (w - AXIS - EDGE * 2) / (points.length - 1) : 0;
  const words = `${points[chosen].value}%${chosen > 0 && chosen < points.length - 1 ? `  ${points[chosen].label}` : ''}`;
  const room = 150;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={{ height: TOP + TALL + 8 }}>
        {w ? (
          <>
            <Svg width={w} height={TOP + TALL + 8} style={StyleSheet.absoluteFill}>
              {ticks.map((t) => <Rule key={t} x1={AXIS} x2={w} y1={y(t)} y2={y(t)} stroke={C.line} strokeWidth={1} />)}
              <Path d={through(points.map((p, i) => [x(i), y(p.value)]))} fill="none" stroke={C.you} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
              {points.map((p, i) => <Circle key={i} cx={x(i)} cy={y(p.value)} r={i === chosen ? 6 : 4.5} fill={C.you} stroke={C.bg} strokeWidth={2} />)}
            </Svg>
            {ticks.map((t) => <Tx key={t} maxFontSizeMultiplier={1.2} style={[T.foot, T.num, s.tick, { top: y(t) - 9 }]}>{`${t}%`}</Tx>)}
            <View style={[s.said, { width: room, top: y(points[chosen].value) - 33, left: Math.max(AXIS, Math.min(w - room, x(chosen) - room / 2)), alignItems: x(chosen) + room / 2 > w ? 'flex-end' : x(chosen) - room / 2 < AXIS ? 'flex-start' : 'center' }]}>
              <Tx maxFontSizeMultiplier={1.2} style={[T.head, T.num, s.on]}>{words}</Tx>
            </View>
            {points.map((p, i) => <Pressable key={i} accessible={false} onPress={() => pick(i)} style={[s.touch, { left: x(i) - slot / 2, width: slot }]} />)}
          </>
        ) : null}
      </View>
      <View style={s.days}>
        <Tx maxFontSizeMultiplier={1.4} style={T.foot}>{points[0].label}</Tx>
        <Tx maxFontSizeMultiplier={1.4} style={T.foot}>{points[points.length - 1].label}</Tx>
      </View>
    </View>
  );
}

const useS = themed((C) => StyleSheet.create({
  tick: { position: 'absolute', left: 0, width: AXIS - 4 },
  said: { position: 'absolute' },
  on: { backgroundColor: C.bg, paddingHorizontal: 4, borderRadius: 6, overflow: 'hidden' },
  touch: { position: 'absolute', top: 0, bottom: 0 },
  days: { flexDirection: 'row', justifyContent: 'space-between', paddingLeft: AXIS, marginTop: 6 },
}));
