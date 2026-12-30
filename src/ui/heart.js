/* The wearer's heart rate from the first point to the last, under what Apple Watch measured (Francisco, 26 December 2026): one
   curve, the sets marked, and in words when it was highest and what it was at match point. It draws itself in once it is seen
   (drawn.js). */
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { heartIn, lengthOf, setEnds } from '../core/chart';
import { stateOf } from '../core/match';
import { heartWords } from '../core/stats';
import { Dot, useDrawn, Wiped } from './drawn';
import { Tx } from './kit';
import { Wide } from './page';
import { themed, useColours, useType } from './theme';

const TALL = 116;

function Drawn({ stats, w }) {
  const C = useColours();
  const T = useType();
  const s = useS();
  const { x, path, ticks, top, end } = useMemo(() => heartIn(stats.pulse, lengthOf(stats), w, TALL), [stats, w]);
  const { view, line } = useDrawn(w > 0, { takes: 1300 });
  const edge = { from: 34, to: w };
  return (
    <View ref={view} style={{ height: TALL }}>
      <Svg width={w} height={TALL} style={StyleSheet.absoluteFill}>
        {ticks.map((t) => <Path key={t.beat} d={`M34 ${t.y}H${w}`} stroke={C.line} strokeWidth={1} />)}
        {setEnds(stats).slice(0, -1).map((n) => <Path key={n} d={`M${x(n - 0.5)} 8V${TALL - 8}`} stroke={C.line} strokeWidth={1} />)}
      </Svg>
      <Wiped line={line} {...edge} h={TALL}><Svg width={w} height={TALL}><Path d={path} fill="none" stroke={C.you} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" /></Svg></Wiped>
      <Dot line={line} {...edge} x={top.x} y={top.y} r={4.5} wide={2.2} fill={C.bg} ring={C.ink} />
      {end.x - top.x > 12 ? <Dot line={line} {...edge} x={end.x} y={end.y} r={4.5} wide={0} fill={C.you} /> : null}
      {ticks.map((t) => <Tx key={t.beat} maxFontSizeMultiplier={1.2} style={[T.foot, T.num, s.tick, { top: t.y - 9 }]}>{t.beat}</Tx>)}
    </View>
  );
}

export function Heart({ match, stats }) {
  const T = useType();
  const words = heartWords(match, stats, stateOf(match).over);
  return (
    <View style={styles.all} accessible accessibilityLabel={`Heart rate through the match. ${words}`}>
      <Wide>{(w) => <Drawn stats={stats} w={w} />}</Wide>
      <Tx style={T.soft}>{words}</Tx>
    </View>
  );
}

const styles = StyleSheet.create({ all: { gap: 10 } });
const useS = themed(() => StyleSheet.create({ tick: { position: 'absolute', left: 0, width: 32 } }));
