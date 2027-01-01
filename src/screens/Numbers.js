/* Every number of a match (core/figures.js): the two sides beside each other, in doubles each of the four, what stood out, and what Apple
   Watch measured; and at the end, the match deleted. */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { formatWords, resultOf, sideLabels } from '../core/match';
import { partsOf, unseenWords } from '../core/figures';
import { long, momentsOf, playersTable, statsOf } from '../core/stats';
import { archiveMatch, forget, useMatch } from '../shown';
import { useAsk } from '../ui/ask';
import { Panel } from '../ui/card';
import { Effort } from '../ui/effort';
import { Compared, oneLine, Row, Rows, Rule, Section, SIDE, Tx } from '../ui/kit';
import { Page, useShape } from '../ui/page';
import { themed, useType } from '../ui/theme';
import { whenWords } from '../when';

const MISSED = 'No faults recorded. When a serve misses, tap Fault on Apple Watch before giving the point.';
// and the same for how points were won: nothing on Apple Watch's score says a half can be held (Francisco, 28 December 2026, after a whole
// match: "The only thing that we didn't test because we didn't know how to at the time was just the aces and winners")
const HELD = 'No aces or winners recorded. On Apple Watch, touch and hold whoever won the point until it shows Ace or Winner, then let go.';
const NEITHER = 'No faults, aces or winners recorded. On Apple Watch, tap Fault when a serve misses, before giving the point. Touch and hold whoever won a point until it shows Ace or Winner, then let go.';

// Rows of the two sides, their names over them.
function Sides({ names, rows, tight }) {
  const T = useType();
  const s = useS();
  return (
    <Panel>
      <View style={s.names}>
        <Tx style={[T.head, s.you, s.side]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{names[0]}</Tx>
        <Tx style={[T.head, s.side, s.right]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{names[1]}</Tx>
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
  const { match, archived } = useMatch(id);
  const tight = useShape().kind === 'low';
  const [ask, sheet] = useAsk();
  if (!match) return null;
  const stats = statsOf(match);
  const names = sideLabels(match.setup);
  const moments = momentsOf(match, stats);
  const table = playersTable(stats);
  const [all, ...parts] = partsOf(match, stats);
  const unseen = unseenWords(stats);
  const calm = stats.calm;
  const { words } = resultOf(match);
  const aside = () => { archiveMatch(id, !archived); home('matches'); };
  const remove = () => ask({ title: 'Delete This Match?', message: words, confirm: 'Delete', onConfirm: () => { home('matches'); forget(id); } });
  return (
    <>
      <Page
        title="Every Number"
        onBack={back}
        left={(
          <View style={s.near}>
            <Sides names={names} rows={all.rows} tight={tight} />
            {stats.tapped.some(Boolean) && stats.shots ? null : <Panel><Tx style={[T.soft, s.missed]}>{stats.tapped.some(Boolean) ? HELD : stats.shots ? MISSED : NEITHER}</Tx></Panel>}
            {unseen ? <Panel><Tx style={[T.soft, s.missed]}>{unseen}</Tx></Panel> : null}
          </View>
        )}
        right={(
          <View style={s.parts}>
            {table ? <PlayerByPlayer table={table} tight={tight} /> : null}
            {parts.map((p) => <Section key={p.id} title={p.title} footer={p.footer}><Sides names={names} rows={p.rows} tight={tight} /></Section>)}
            {moments.length ? <Section title="Moments"><Rows>{moments.map((m) => <Row key={m.label} title={m.label} detail={m.line} value={m.big} />)}</Rows></Section> : null}
            <Effort body={stats.body} match={match} stats={stats} footer={`${calm ? `Your heart rate averaged ${calm.big} on break points and at deuce, and ${calm.rest} on other points. ` : ''}Only you can see this, unless you add it to a reel.`} />
            <Section footer={`${whenWords(id)} · ${long(stats.minutes)} · ${formatWords(match.setup.format)}`}><Rows><Row title={archived ? 'Put Match Back' : 'Archive Match'} detail={archived ? 'It counts in your statistics again.' : 'It stays in History, out of your statistics.'} step onPress={aside} /><Row title="Delete Match" danger onPress={remove} /></Rows></Section>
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
