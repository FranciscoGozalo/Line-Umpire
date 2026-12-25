/* A match once it is over: its score, the numbers both sides are compared in, what stood out, and its reel. */
import React from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { bodyRows } from '../core/reel';
import { formatWords, resultOf, sideLabels } from '../core/match';
import { decidersRow, long, momentsOf, playersTable, rowsOf, serveRows, statsOf, storyOf } from '../core/stats';
import { forget, useUmpire } from '../umpire';
import { useAsk } from '../ui/ask';
import { F, FeatureCard } from '../ui/feature';
import { ArrowIcon } from '../ui/icons';
import { Divider, Group, Row, Tx } from '../ui/kit';
import { Page } from '../ui/layout';
import { ScoreRows } from '../ui/score';
import { themed, useType } from '../ui/theme';
import { dayOf, whenWords } from '../when';

// One number for both sides, with a bar shared between them.
function Compared({ title, values, share, names }) {
  const T = useType();
  const s = useS();
  const said = values.map((v) => (v === '–' ? 'not recorded' : v));
  return (
    <View style={s.compared} accessible accessibilityLabel={`${title}: ${names[0]} ${said[0]}, ${names[1]} ${said[1]}`}>
      <View style={s.line}>
        <Tx style={[s.value, T.num]}>{values[0]}</Tx>
        <Tx style={s.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{title}</Tx>
        <Tx style={[s.value, s.right, T.num]}>{values[1]}</Tx>
      </View>
      <View style={s.bars}>
        <View style={[s.bar, s.first, { flex: Math.max(0.001, share[0]) }]} />
        <View style={[s.bar, s.second, { flex: Math.max(0.001, share[1]) }]} />
      </View>
    </View>
  );
}

/* In doubles, how each of the four served, side by side: a figure under each name, the best of them in green, a line
   between the pairs. */
function PlayerByPlayer({ table }) {
  const T = useType();
  const s = useS();
  const { names, sides, rows } = table;
  const cell = (i) => [s.cell, i && sides[i] !== sides[i - 1] ? s.across : null];
  return (
    <View style={s.table}>
      <View style={s.columns} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {names.map((n, i) => <View key={i} style={cell(i)}><Tx style={s.who} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.4}>{n}</Tx></View>)}
      </View>
      {rows.map((r) => (
        <View key={r.title} style={s.served} accessible accessibilityLabel={`${r.title}: ${names.map((n, i) => `${n} ${r.values[i] === '–' ? 'not recorded' : r.values[i]}`).join(', ')}`}>
          <Tx style={s.what}>{r.title}</Tx>
          <View style={s.columns}>
            {r.values.map((v, i) => <View key={i} style={s.cell}><Tx style={[s.figure, T.num, r.best[i] && s.best]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.4}>{v}</Tx></View>)}
          </View>
        </View>
      ))}
    </View>
  );
}

export default function Match({ go, back, id }) {
  const s = useS();
  const { matches } = useUmpire();
  const [ask, sheet] = useAsk();
  const match = matches.find((m) => m.id === id);
  if (!match) return null;
  const stats = statsOf(match);
  const names = sideLabels(match.setup);
  const { words } = resultOf(match);
  const moments = momentsOf(match, stats);
  const table = playersTable(stats);
  const serve = table ? [] : serveRows(stats);
  const compared = [...rowsOf(stats), decidersRow(stats)].filter(Boolean);
  const body = bodyRows(stats.body);
  const remove = () => ask({ title: 'Delete This Match?', message: words, confirm: 'Delete', onConfirm: () => { back(); forget(id); } });
  return (
    <>
      <Page title={dayOf(id)} onBack={back} actions={{ main: { title: 'Make the Reel', icon: ArrowIcon, onPress: () => go('reel', id) } }}>
        <FeatureCard style={s.card}>
          <ScoreRows match={match} />
          <Tx style={F.foot}>{`${storyOf(match, stats)} ${long(stats.minutes)}, ${stats.played} points.`}</Tx>
        </FeatureCard>
        <Group title={`${names[0]} and ${names[1]}`}>
          <View style={s.list}>{compared.map((r) => <Compared key={r.title} {...r} names={names} />)}</View>
        </Group>
        {table ? <Group title="Player by Player"><PlayerByPlayer table={table} /></Group> : null}
        {serve.length ? (
          <Group title="Serve">
            <View style={s.list}>{serve.map((r) => <Compared key={r.title} {...r} names={names} />)}</View>
          </Group>
        ) : null}
        {moments.length ? (
          <Group title="Moments">
            {moments.map((m, i) => (
              <React.Fragment key={m.label}>
                {i ? <Divider /> : null}
                <Row title={m.label} detail={m.line} value={m.big} />
              </React.Fragment>
            ))}
          </Group>
        ) : null}
        {body.length ? (
          <Group title="From Apple Watch" footer="Seen by you alone, unless you put it in the reel.">
            {body.map((r, i) => (
              <React.Fragment key={r.line}>
                {i ? <Divider /> : null}
                <Row title={r.line} value={`${r.value} ${r.unit}`} />
              </React.Fragment>
            ))}
          </Group>
        ) : null}
        <Group footer={`${whenWords(id)} · ${formatWords(match.setup.format)}`}>
          <Row title="Share the Score" tint onPress={() => Share.share({ message: words }).catch(() => {})} />
          <Divider />
          <Row title="Delete Match" danger onPress={remove} />
        </Group>
      </Page>
      {sheet}
    </>
  );
}

const useS = themed((C) => StyleSheet.create({
  card: { padding: 20, gap: 12 },
  list: { paddingVertical: 8 },
  compared: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  value: { minWidth: 68, color: C.ink, fontSize: 20, lineHeight: 26, fontWeight: '700' },
  right: { textAlign: 'right' },
  title: { flex: 1, textAlign: 'center', color: C.dim, fontSize: 15, lineHeight: 20 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { height: 6, borderRadius: 3 },
  first: { backgroundColor: C.green },
  second: { backgroundColor: C.dark ? '#47564D' : '#C9D4C3' },
  table: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 },
  columns: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', paddingHorizontal: 3 },
  across: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: C.faint },
  who: { color: C.ink, fontSize: 15, lineHeight: 20, fontWeight: '600' },
  served: { marginTop: 10, paddingTop: 9, paddingBottom: 2, gap: 2, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  what: { color: C.dim, fontSize: 14, lineHeight: 18, textAlign: 'center' },
  figure: { color: C.dim, fontSize: 19, lineHeight: 25, fontWeight: '600' },
  best: { color: C.greenInk, fontWeight: '700' },
}));
