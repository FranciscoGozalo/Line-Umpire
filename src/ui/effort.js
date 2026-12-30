/* What Apple Watch measured of whoever wore it, on their match's own page (Francisco, 25 December 2026: "I don't see any of
   the health data capture by the watch?"): the four figures in a row, or two and two where that is too narrow. Where nothing was measured, what to turn on for the
   next one. It is theirs alone: never on the scoreboard, never sent anywhere, and in a reel only if they choose it there. */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Panel } from './card';
import { Heart } from './heart';
import { Figures, Rule, Section, SIDE, Tx } from './kit';
import { usePaneWidth } from './page';
import { useType } from './theme';

const TITLE = 'From Apple Watch';
/* Under the figures on a match's page, where nothing else is said of them: App Review asks an app that works with Health to say so on
   its own pages too (guideline 2.5.1). Every Number says who can see them there. */
const SAVED = 'Apple Watch saves the match to Health as a tennis workout.';
const MISSED = 'Heart rate and calories weren’t measured in this match. To measure your next one, turn on Match as a Workout in Options on Apple Watch, and allow Tennis Umpire in Settings › Privacy & Security › Health on iPhone.';

export const effortOf = (body) => [
  body.kcal ? [String(body.kcal), 'kcal'] : null,
  body.heart ? [String(body.heart), 'avg bpm'] : null,
  body.peak ? [String(body.peak), 'max bpm'] : null,
  body.metres >= 100 ? [(body.metres / 1000).toFixed(1), 'km'] : null,
].filter(Boolean);

// match and stats: with the heart rate through the match too, where the Watch kept it (Every Number)
export function Effort({ body, footer, match, stats }) {
  const T = useType();
  const of = body ? effortOf(body) : [];
  const narrow = usePaneWidth(true, true) < 300;
  const lines = of.length > 3 && narrow ? [of.slice(0, 2), of.slice(2)] : of.length ? [of] : [];
  const heart = match && stats.pulse;
  return (
    <Section title={TITLE} footer={of.length || heart ? footer || SAVED : null}>
      <Panel>{of.length || heart ? lines.map((line, i) => <React.Fragment key={line[0][1]}>{i ? <Rule inset /> : null}<View style={s.of}><Figures of={line} close /></View></React.Fragment>) : <Tx style={[T.soft, s.missed]}>{MISSED}</Tx>}{heart ? <>{lines.length ? <Rule inset /> : null}<View style={s.heart}><Heart match={match} stats={stats} /></View></> : null}</Panel>
    </Section>
  );
}

const s = StyleSheet.create({ of: { paddingHorizontal: SIDE, paddingVertical: 14 }, heart: { paddingHorizontal: SIDE, paddingTop: 12, paddingBottom: 15 }, missed: { paddingHorizontal: SIDE, paddingVertical: 15 } });
