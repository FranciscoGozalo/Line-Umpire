/* What Apple's model writes, on its panel: a match in a paragraph or two, on its page above the numbers (src/summary.js), and what a
   figure in Trends means (src/reading.js), its sparkles before the first word (sparkles.js). While it is being written its lines are
   there, faint, so that nothing below them moves far as the words come, and the sparkles twinkle where they will be. Umpire's own words
   have none. */
import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { useSummary } from '../summary';
import { Panel } from './card';
import { grows, SIDE } from './kit';
import { Marked, Sparkling } from './sparkles';
import { themed, useLarger, useReduceMotion, useType } from './theme';

const LINES = [[1, 0.96, 0.62], [0.98, 1, 0.44]];
// a score, or a stretch of minutes, is never broken over two lines
export const whole = (words) => words.replace(/(\d)–(\d)/g, '$1\u2060–\u2060$2');

export function Summary({ match }) {
  const { paragraphs, writing, apple } = useSummary(match);
  return <Written paragraphs={paragraphs} writing={writing} apple={apple} what="the summary" from="this match’s own figures" lines={LINES} />;
}

/* writing: 'server' or 'here', who is asked, while they do; apple: whose words they are, or false for Umpire's own; what: what is being
   written, for VoiceOver; from: what it is written from, said as the sparkles are touched */
export function Written({ paragraphs, writing, apple, what, from, lines }) {
  const T = useType();
  const s = useS();
  const by = Math.min(useLarger(), grows(WORDS.fontSize)); // the lines wait at the height of the words to come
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
        <View accessible accessibilityLabel={`Apple Intelligence is writing ${what}`} style={s.of}>
          {lines.map((of, i) => (
            <View key={i} style={{ gap: 12 * by, paddingVertical: 6 * by }}>
              {of.map((w, k) => <View key={k} style={[s.bar, { height: 13 * by, width: `${w * 100}%` }, !i && !k ? { width: 'auto', marginLeft: 28 * by } : null]} />)}
            </View>
          ))}
          <Sparkling style={[T.body, s.words]} />
        </View>
      ) : (
        <Animated.View style={[s.of, { opacity: come }]}>
          {paragraphs.map((p, i) => <Marked key={i} mark={apple && !i ? { title: 'Written by Apple Intelligence', message: `${apple === 'server' ? 'On Apple’s servers' : 'On your iPhone'}, from ${from}. It can make mistakes.` } : null} selectable accessibilityLabel={p} style={[T.body, s.words]}>{whole(p)}</Marked>)}
        </Animated.View>
      )}
    </Panel>
  );
}

const WORDS = { fontSize: 17, lineHeight: 25, letterSpacing: -0.25 };
const useS = themed((C) => StyleSheet.create({
  panel: { paddingHorizontal: SIDE, paddingTop: 16, paddingBottom: 16 },
  of: { gap: 12 },
  words: { color: C.ink, ...WORDS },
  bar: { borderRadius: 99, backgroundColor: C.fill },
}));
