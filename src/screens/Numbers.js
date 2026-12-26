/* Every number of a match: the two sides beside each other, in doubles each of the four, what stood out, and what Apple
   Watch measured; and at the end, the match deleted. */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { formatWords, resultOf, sideLabels } from '../core/match';
import { bySetRows, decidersRow, long, momentsOf, playersTable, pressureRows, rowsOf, serveRows, statsOf } from '../core/stats';
import { forget, useUmpire } from '../umpire';
import { useAsk } from '../ui/ask';
import { Panel } from '../ui/card';
import { Effort } from '../ui/effort';
import { Compared, oneLine, Row, Rows, Rule, Section, SIDE, Tx } from '../ui/kit';
import { Page, useShape } from '../ui/page';
import { themed, useType } from '../ui/theme';
import { whenWords } from '../when';

const MISSED = 'No faults recorded. When a serve misses, tap Fault on Apple Watch before giving the point.';

// Rows of the two sides, their names over them.
function Sides({ names, rows, tight }) {
  const T = useType();
  const s = useS();
  return (
    <Panel>
      <View style={s.names}>
        <Tx style={[T.head, s.you, s.side]} numberOfLines={2}>{names[0]}</Tx>
        <Tx style={[T.head, s.side, s.right]} numberOfLines={2}>{names[1]}</Tx>
      </View>
      {rows.map((r) => <React.Fragment key={r.title}><Rule inset /><Compared {...r} names={names} tight={tight} /></React.Fragment>)}
    </Panel>
  );
}

/* In doubles, how each of the four served, side by side: a figure under each name, the best of them in full. Your two are in
   your colour. */
function PlayerByPlayer({ table, tight }) {
  const T = useType();
  const s = useS();
  const { names, sides, rows } = table;
  const fit = { ...oneLine(0.6), maxFontSizeMultiplier: 1.2 };
  return (
    <Panel style={s.table}>
      <View style={s.columns} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {names.map((n, i) => <View key={i} style={s.cell}><Tx style={[T.head, s.who, !sides[i] && s.you]} {...fit}>{n}</Tx></View>)}
      </View>
      {rows.map((r) => (
        <View key={r.title} accessible accessibilityLabel={`${r.title}: ${names.map((n, i) => `${n} ${r.values[i] === '–' ? 'not recorded' : r.values[i]}`).join(', ')}`}>
          <Rule />
          <View style={s.served}>
            <Tx style={[T.foot, s.what]}>{r.title}</Tx>
            <View style={s.columns}>{r.values.map((v, i) => <View key={i} style={s.cell}><Tx style={[s.figure, tight && s.less, T.num, r.best[i] && (sides[i] ? s.best : s.you)]} {...fit}>{v}</Tx></View>)}</View>
          </View>
        </View>
      ))}
    </Panel>
  );
}

export default function Numbers({ back, home, id }) {
  const s = useS();
  const T = useType();
  const { matches } = useUmpire();
  const tight = useShape().kind === 'low';
  const [ask, sheet] = useAsk();
  const match = matches.find((m) => m.id === id);
  if (!match) return null;
  const stats = statsOf(match);
  const names = sideLabels(match.setup);
  const moments = momentsOf(match, stats);
  const table = playersTable(stats);
  const compared = [...rowsOf(stats), ...(table ? [] : serveRows(stats)), decidersRow(stats)].filter(Boolean);
  const [pressure, bySet] = [pressureRows(stats), bySetRows(stats, match)];
  const { words } = resultOf(match);
  const remove = () => ask({ title: 'Delete This Match?', message: words, confirm: 'Delete', onConfirm: () => { home('matches'); forget(id); } });
  return (
    <>
      <Page
        title="Every Number"
        onBack={back}
        left={(
          <View style={s.near}>
            <Sides names={names} rows={compared} tight={tight} />
            {stats.tapped.some(Boolean) ? null : <Panel><Tx style={[T.soft, s.missed]}>{MISSED}</Tx></Panel>}
          </View>
        )}
        right={(
          <View style={s.parts}>
            {table ? <PlayerByPlayer table={table} tight={tight} /> : null}
            {pressure.length ? <Section title="Serving under pressure" footer="On break points and at deuce. Double Faults is how many of them came then."><Sides names={names} rows={pressure} tight={tight} /></Section> : null}
            {bySet.length ? <Section title="First serves in, set by set"><Sides names={names} rows={bySet} tight={tight} /></Section> : null}
            {moments.length ? <Section title="Moments"><Rows>{moments.map((m) => <Row key={m.label} title={m.label} detail={m.line} value={m.big} />)}</Rows></Section> : null}
            <Effort body={stats.body} match={match} stats={stats} footer="Seen by you alone, unless you put it in the reel." />
            <Section footer={`${whenWords(id)} · ${long(stats.minutes)} · ${formatWords(match.setup.format)}`}><Rows><Row title="Delete Match" danger onPress={remove} /></Rows></Section>
          </View>
        )}
      />
      {sheet}
    </>
  );
}

const useS = themed((C) => StyleSheet.create({
  names: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingHorizontal: SIDE, paddingTop: 15, paddingBottom: 13 },
  side: { flex: 1 },
  right: { textAlign: 'right' },
  you: { color: C.you },
  parts: { gap: 30 },
  near: { gap: 18 },
  missed: { paddingHorizontal: SIDE, paddingVertical: 15 },
  table: { paddingTop: 15, paddingHorizontal: 8 },
  columns: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', paddingHorizontal: 3 },
  who: { marginBottom: 12 },
  served: { paddingTop: 11, paddingBottom: 12, gap: 4 },
  what: { textAlign: 'center' },
  figure: { color: C.soft, fontSize: 21, lineHeight: 26, fontWeight: '600', letterSpacing: -0.4 },
  less: { fontSize: 17, lineHeight: 22 },
  best: { color: C.ink },
}));
