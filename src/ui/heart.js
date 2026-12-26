/* The wearer's heart rate from the first point to the last, under what Apple Watch measured (Francisco, 26 December 2026): one
   curve, the sets marked, and in words when it was highest and what it was at match point. */
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { heartIn, setEnds } from '../core/chart';
import { stateOf } from '../core/match';
import { heartWords } from '../core/stats';
import { Tx } from './kit';
import { Wide } from './page';
import { themed, useColours, useType } from './theme';

const TALL = 116;

function Drawn({ stats, w }) {
  const C = useColours();
  const T = useType();
  const s = useS();
  const { x, path, ticks, top, end } = useMemo(() => heartIn(stats.pulse, stats.played, w, TALL), [stats, w]);
  return (
    <View style={{ height: TALL }}>
      <Svg width={w} height={TALL} style={StyleSheet.absoluteFill}>
        {ticks.map((t) => <Path key={t.beat} d={`M34 ${t.y}H${w}`} stroke={C.line} strokeWidth={1} />)}
        {setEnds(stats).slice(0, -1).map((n) => <Path key={n} d={`M${x(n - 0.5)} 8V${TALL - 8}`} stroke={C.line} strokeWidth={1} />)}
        <Path d={path} fill="none" stroke={C.you} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx={top.x} cy={top.y} r={4.5} fill={C.bg} stroke={C.ink} strokeWidth={2.2} />
        {end.x - top.x > 12 ? <Circle cx={end.x} cy={end.y} r={4.5} fill={C.you} /> : null}
      </Svg>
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
