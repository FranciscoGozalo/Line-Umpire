/* A player over their matches: how many they have won, how they serve and how that has gone from match to match, who with,
   and the matches themselves. */
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { resultOf } from '../core/match';
import { playerOf } from '../core/players';
import { useUmpire } from '../umpire';
import { Row, Rows, Section, Tx } from '../ui/kit';
import { Line } from '../ui/line';
import { Page } from '../ui/page';
import { useType } from '../ui/theme';
import { dayOf } from '../when';

const LINE_MOST = 12; // matches on the chart, the latest
export const wonWords = ({ played, won }) => (played ? `Won ${won} of ${played}` : 'No matches yet');

// part: 'serve' or 'rest'; whole: all of them under each other, with the name over them (beside the list on an open Duo)
export function PlayerParts({ name, go, part, whole }) {
  const T = useType();
  const { matches } = useUmpire();
  const p = useMemo(() => playerOf(matches, name), [matches, name]);
  if (!p) return part === 'rest' ? null : <View>{whole ? <Tx style={T.title} accessibilityRole="header">{name}</Tx> : null}<Tx style={T.say}>No matches yet.</Tx></View>;
  const line = p.line.slice(-LINE_MOST);
  const some = p.line.length < p.played;
  const serve = (
    <View style={s.parts}>
      <View>
        {whole ? <Tx style={T.title} accessibilityRole="header">{p.name}</Tx> : null}
        <Tx style={T.say}>{`${wonWords(p)} ${p.played === 1 ? 'match' : 'matches'}.`}</Tx>
      </View>
      {line.length > 1 ? (
        <Section title="Points won on serve"><Line points={line.map((x) => ({ label: dayOf(x.id), value: x.percent }))} label={`Points won on serve, match by match: ${line.map((x) => `${dayOf(x.id)} ${x.percent}%`).join(', ')}`} /></Section>
      ) : null}
    </View>
  );
  const rest = (
    <View style={s.parts}>
      {p.rows.length ? (
        <Section title="Serve" footer={some ? 'In doubles, from the matches where it was said who served.' : null}>
          <Rows>{p.rows.map((r) => <Row key={r.title} title={r.title} detail={r.last && r.last !== '–' ? `Last match ${r.last}` : null} value={r.value} label={`${r.title}: ${r.value}${r.last && r.last !== '–' ? `. Last match ${r.last}` : ''}`} />)}</Rows>
        </Section>
      ) : null}
      {p.partners.length ? <Section title="Partners"><Rows>{p.partners.map((x) => <Row key={x.name.toLowerCase()} title={x.name} value={wonWords(x)} />)}</Rows></Section> : null}
      <Section title="Matches">
        <Rows>{p.matches.map((m) => { const { words } = resultOf(m); return <Row key={m.id} title={words} detail={dayOf(m.id)} label={`${words}. ${dayOf(m.id)}`} opens onPress={() => go('match', m.id)} />; })}</Rows>
      </Section>
    </View>
  );
  return whole ? <View style={s.parts}>{serve}{rest}</View> : part === 'serve' ? serve : rest;
}

export default function Player({ go, back, id }) {
  const { matches } = useUmpire();
  const p = useMemo(() => playerOf(matches, id), [matches, id]);
  return <Page title={p ? p.name : id} onBack={back} left={<PlayerParts name={id} go={go} part="serve" />} right={p ? <PlayerParts name={id} go={go} part="rest" /> : null} />;
}

const s = StyleSheet.create({ parts: { gap: 32 } });
