/* What Apple's model writes, on its panel: a match in a paragraph or two, on its page above the numbers (src/summary.js), and what a
   figure in Trends means (src/reading.js). While it is being written its lines are there, still and faint, so that nothing below them
   moves far as the words come, and under it is said whose words they are; under Umpire's own, nothing. */
import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { useSummary } from '../summary';
import { Panel } from './card';
import { SIDE, Tx } from './kit';
import { themed, useReduceMotion, useType } from './theme';

const LINES = [[1, 0.96, 0.62], [0.98, 1, 0.44]];

export function Summary({ match }) {
  const { paragraphs, writing, apple } = useSummary(match);
  return <Written paragraphs={paragraphs} writing={writing} apple={apple} label="Writing the summary" lines={LINES} />;
}

// writing: 'server' or 'here', who is asked, while they do; apple: whose words they are, or false for Umpire's own; draw: how they are written
export function Written({ paragraphs, writing, apple, label, lines, draw = (p) => p }) {
  const T = useType();
  const s = useS();
  const reduce = useReduceMotion();
  const come = useRef(new Animated.Value(1)).current;
  const waited = useRef(writing);
  useEffect(() => {
    if (writing) { waited.current = true; return; }
    if (!waited.current) return;
    waited.current = false;
    come.setValue(0);
    Animated.timing(come, { toValue: 1, duration: reduce ? 160 : 420, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [writing]);
  if (!writing && !paragraphs.length) return null;
  return (
    <Panel style={s.panel}>
      {writing ? (
        <View accessible accessibilityLabel={label} style={s.of}>
          {lines.map((of, i) => <View key={i} style={s.lines}>{of.map((w, k) => <View key={k} style={[s.bar, { width: `${w * 100}%` }]} />)}</View>)}
        </View>
      ) : (
        <Animated.View style={[s.of, { opacity: come }]}>
          {paragraphs.map((p, i) => <Tx key={i} selectable style={[T.body, s.words]}>{draw(p)}</Tx>)}
        </Animated.View>
      )}
      {/* whose words they are: where they were written is said only where that is this iPhone */}
      {writing || apple ? <Tx style={[T.foot, s.by]}>{writing ? (writing === 'server' ? 'Apple Intelligence is writing this.' : 'Apple Intelligence is writing this on your iPhone.') : apple === 'server' ? 'Written by Apple Intelligence.' : 'Written on this iPhone by Apple Intelligence.'}</Tx> : null}
    </Panel>
  );
}

const useS = themed((C) => StyleSheet.create({
  panel: { paddingHorizontal: SIDE, paddingTop: 16, paddingBottom: 16 },
  of: { gap: 12 },
  words: { color: C.ink, fontSize: 17, lineHeight: 25, letterSpacing: -0.25 },
  lines: { gap: 12, paddingVertical: 6 },
  bar: { height: 13, borderRadius: 7, backgroundColor: C.fill },
  by: { marginTop: 12 },
}));
