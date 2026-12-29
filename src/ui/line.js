/* A figure from match to match, in percent: one curve, a dot for each match, and the figure beside the one chosen, the
   latest until another is tapped. points: [{ label: the day, value }], the first played first, two at least. label: all of
   it in words, which is what VoiceOver reads (the matches are listed below it on the page as well). Opened, it draws itself in
   (drawn.js). */
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Line as Rule, Path } from 'react-native-svg';
import { through, wordsBy } from '../core/chart';
import { Come, Dot, useDrawn, Wiped } from './drawn';
import { Tx } from './kit';
import { themed, useColours, useType } from './theme';

const TALL = 132;
const TOP = 34; // room for the figure over the highest dot
const FOOT = 34; // and for one under the lowest, where the line comes down to it
const AXIS = 34;
const EDGE = 14;
const ALL = TOP + TALL + FOOT;
const STEP = 20;

export function Line({ points, label }) {
  const C = useColours();
  const T = useType();
  const s = useS();
  const [w, setW] = useState(0);
  const [picked, pick] = useState(null);
  const [wide, setWide] = useState(56); // the figure's own width, once it is written
  const { view, line, after, finish } = useDrawn(w > 0);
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
  const at = points.map((p, i) => [x(i), y(p.value)]);
  const by = w ? wordsBy(at, chosen, { wide, tall: 22, from: AXIS, to: w }) : null;
  const edge = { from: x(0) - 7, to: w };
  return (
    <View ref={view} accessible accessibilityRole="image" accessibilityLabel={label} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={{ height: ALL }}>
        {w ? (
          <>
            <Svg width={w} height={ALL} style={StyleSheet.absoluteFill}>
              {ticks.map((t) => <Rule key={t} x1={AXIS} x2={w} y1={y(t)} y2={y(t)} stroke={C.line} strokeWidth={1} />)}
            </Svg>
            <Wiped line={line} {...edge} h={ALL}>
              <Svg width={w} height={ALL}><Path d={through(at)} fill="none" stroke={C.you} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" /></Svg>
            </Wiped>
            {at.map((p, i) => <Dot key={i} line={line} {...edge} x={p[0]} y={p[1]} r={i === chosen ? 6 : 4.5} fill={C.you} ring={C.bg} />)}
            {ticks.map((t) => <Tx key={t} maxFontSizeMultiplier={1} style={[T.foot, T.num, s.tick, { top: y(t) - 9 }]}>{`${t}%`}</Tx>)}
            <Come at={after}>
              <View style={[s.said, by]} onLayout={(e) => setWide(Math.ceil(e.nativeEvent.layout.width))}><Tx maxFontSizeMultiplier={1.2} numberOfLines={1} style={[T.head, T.num, s.on]}>{words}</Tx></View>
            </Come>
            {points.map((p, i) => <Pressable key={i} accessible={false} onPress={() => { finish(); pick(i); }} style={[s.touch, { left: x(i) - slot / 2, width: slot }]} />)}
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
  days: { flexDirection: 'row', justifyContent: 'space-between', paddingLeft: AXIS },
}));
