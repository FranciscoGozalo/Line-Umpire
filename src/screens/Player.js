/* A player over their matches: how many they have won, how they serve, how that has gone from match to match, who with,
   and the matches themselves. */
import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { playerOf } from '../core/players';
import { resultOf } from '../core/match';
import { useUmpire } from '../umpire';
import { Disclosure } from '../ui/icons';
import { Group, Row, Rows } from '../ui/kit';
import { Page } from '../ui/layout';
import { Line } from '../ui/line';
import { dayOf } from '../when';
import { wonWords } from './Players';

const LINE_MOST = 12; // matches on the chart, the latest

export default function Player({ go, back, id }) {
  const { matches } = useUmpire();
  const p = useMemo(() => playerOf(matches, id), [matches, id]);
  // their last match deleted
  useEffect(() => { if (!p) back(); }, [!p]);
  if (!p) return null;
  const line = p.line.slice(-LINE_MOST);
  const some = p.line.length < p.played;
  return (
    <Page title={p.name} lede={`${wonWords(p)} ${p.played === 1 ? 'match' : 'matches'}.`} onBack={back}>
      {line.length > 1 ? (
        <Group title="Points Won on Serve">
          <View style={s.chart}><Line points={line.map((x) => ({ label: dayOf(x.id), value: x.percent }))} label={`Points won on serve, match by match: ${line.map((x) => `${dayOf(x.id)} ${x.percent}%`).join(', ')}`} /></View>
        </Group>
      ) : null}
      {p.rows.length ? (
        <Group title="Serve" footer={some ? 'In doubles, from the matches where it was said who served.' : null}>
          <Rows>{p.rows.map((r) => <Row key={r.title} title={r.title} detail={r.last && r.last !== '–' ? `Last match ${r.last}` : null} value={r.value} label={`${r.title}: ${r.value}${r.last && r.last !== '–' ? `. Last match ${r.last}` : ''}`} />)}</Rows>
        </Group>
      ) : null}
      {p.partners.length ? (
        <Group title="Partners">
          <Rows>{p.partners.map((x) => <Row key={x.name.toLowerCase()} title={x.name} value={wonWords(x)} />)}</Rows>
        </Group>
      ) : null}
      <Group title="Matches">
        <Rows>{p.matches.map((m) => { const { words } = resultOf(m); return <Row key={m.id} title={words} detail={dayOf(m.id)} label={`${words}. ${dayOf(m.id)}`} chevron={<Disclosure />} onPress={() => go('match', m.id)} />; })}</Rows>
      </Group>
    </Page>
  );
}

const s = StyleSheet.create({ chart: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 } });
