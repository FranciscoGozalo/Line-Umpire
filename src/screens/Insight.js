/* What a figure in Trends says, tapped: the figure as it was, what it means, one thing to try, and what usually moves it. What it means
   is written by Apple's model where iPhone has it (reading.js), its sparkles before it; everything else, and that too wherever there is no
   model, is Umpire's own (core/insights.js). It opens as a sheet over Trends or one of its closer looks, so that putting it away is
   back where the tap was. */
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { insightOf, WRITTEN, WRITTEN_REST } from '../core/insights';
import { besideOf } from '../core/reading';
import { trendsOf } from '../core/trends';
import { useInsight } from '../reading';
import { useShown } from '../shown';
import { Card, Panel } from '../ui/card';
import { Row, Rows, Section, SIDE, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { Written } from '../ui/summary';
import { themed, useColours, useType } from '../ui/theme';
import { LOOKS, Shown } from './Trends';

// a score, or a stretch of minutes, is never broken over two lines
const LINES = [[1, 0.97, 1, 0.93, 0.48]];
const whole = (words) => words.replace(/(\d)–(\d)/g, '$1\u2060–\u2060$2');

function Try({ tip: [short, how] }) {
  const T = useType(); // the card's own: it is asked for within it
  const C = useColours();
  const s = useS();
  return (
    <>
      <Tx style={[T.foot, s.small]} accessibilityRole="header">One thing to try</Tx>
      <View accessible accessibilityLabel={`${short} ${how}`}>
        <Tx maxFontSizeMultiplier={1.3} style={[s.short, { color: C.ink }]}>{short}</Tx>
        <Tx style={[s.words, { color: C.soft }]}>{whole(how)}</Tx>
      </View>
    </>
  );
}

// id: the figure, the matches it is of, and whether it was opened from Trends itself, "firstIn:all:trends"
export default function Insight({ go, back, id }) {
  const T = useType();
  const s = useS();
  const [key, kind = 'all', from] = String(id || '').split(':');
  const { matches } = useShown();
  const t = useMemo(() => trendsOf(matches, kind), [matches, kind]);
  const x = useMemo(() => insightOf(t, key), [t, key]);
  const { text, writing, apple } = useInsight(t, kind, key);
  const own = useMemo(() => (x ? [x.means, besideOf(t, key)].filter(Boolean) : []), [t, x, key]);
  if (!x) return <Page title="Trends" onBack={back} near left={<Tx style={T.say}>There is too little here yet. It fills in as you play.</Tx>} />;
  // from Trends itself there is more to see of it; a closer look is where the others were opened from
  const look = from === 'trends' && LOOKS.find(([page]) => page === x.page);
  return (
    <Page
      title={x.title}
      onBack={back}
      near
      left={(
        <View style={s.parts}>
          <Shown t={t} of={key} />
          <Section title="What it means"><Written paragraphs={text ? [text] : own} writing={writing} apple={apple} what="what it means" from="these figures" lines={LINES} draw={whole} /></Section>
          <Card><Try tip={x.tip} /></Card>
          <Section title="What usually moves it">
            <Panel style={[s.panel, s.why]}>
              {x.why.map(([what, words]) => (
                <View key={what} accessible accessibilityLabel={`${what}. ${words}`} style={s.one}>
                  <Tx style={s.what}>{what}</Tx>
                  <Tx style={T.soft}>{whole(words)}</Tx>
                </View>
              ))}
            </Panel>
          </Section>
          {look ? <Section title="Look closer"><Rows><Row title={look[1]} opens onPress={() => go('trend', `${look[0]}:${kind}`)} /></Rows></Section> : null}
          <Tx style={[T.foot, s.note]}>{apple || writing ? x.note.replace(WRITTEN, WRITTEN_REST) : x.note}</Tx>
        </View>
      )}
    />
  );
}

const useS = themed((C) => StyleSheet.create({
  parts: { gap: 18 },
  panel: { paddingHorizontal: SIDE, paddingVertical: 16 },
  words: { color: C.ink, fontSize: 17, lineHeight: 25, letterSpacing: -0.25 },
  small: { fontWeight: '600' },
  short: { fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.5, marginTop: 4, marginBottom: 6 },
  why: { gap: 14 },
  one: { gap: 2 },
  what: { color: C.ink, fontSize: 15, lineHeight: 20, fontWeight: '600', letterSpacing: -0.2 },
  note: { marginHorizontal: SIDE },
}));
