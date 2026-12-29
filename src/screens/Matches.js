/* History, the third of the app's places (ui/tabs.js): the matches played, month by month, each a small scoreboard, yours first, opened
   with a tap and deleted with a swipe. The singles or the doubles alone, the best there has been of each thing (Records.js), and a year
   of them (Year.js). On an open iPhone Duo on its side the list is one half and the match picked the other. Who has played them is
   Players' (Players.js). */
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { kindsIn, monthsOf, ofKind, recordsOf, yearOf, yearsOf } from '../core/history';
import { resultOf } from '../core/match';
import { statsFor, tallyOf } from '../core/players';
import { hasTrends } from '../core/trends';
import { hours } from '../core/stats';
import { forget, useUmpire } from '../umpire';
import { Panel } from '../ui/card';
import { GearIcon, ShareIcon } from '../ui/icons';
import { Choice, Figures, Go, Row, Rows, Section, Tx } from '../ui/kit';
import { Page, usePaneWidth, useShape } from '../ui/page';
import { kindChosen } from '../ui/shared';
import { Result } from '../ui/result';
import { useSwipeList } from '../ui/swipeList';
import { Summary } from '../ui/summary';
import { useType } from '../ui/theme';
import { TRIAL } from '../trial';
import { monthWords } from '../when';
import { Story, Telling } from './Match';
import { wonWords } from './Player';

let kindKept = 'all'; // which matches were looked at last

export default function Matches({ go, back, tab, root }) {
  const T = useType();
  const { matches: every } = useUmpire();
  const [kind_, setKind] = useState(kindKept);
  const kinds = useMemo(() => kindsIn(every), [every]);
  const only = kinds.length ? kind_ : 'all';
  const matches = useMemo(() => ofKind(every, only), [every, only]);
  const { kind } = useShape();
  const tight = usePaneWidth(false) < 300;
  const room = usePaneWidth(true, true) - 42;
  const [picked, pick] = useState(null);
  const open = kind === 'open';
  // on two halves something is always shown beside the list: the latest, until another is picked
  const match = open ? matches.find((m) => m.id === picked) || matches[0] : null;
  const tally = useMemo(() => tallyOf(matches), [matches]);
  const months = useMemo(() => monthsOf(matches), [matches]);
  const starts = useMemo(() => new Set(months.map((x) => x.matches[0].id)), [months]);
  const records = useMemo(() => recordsOf(matches).length, [matches]);
  const trends = useMemo(() => hasTrends(matches), [matches]);
  const year = useMemo(() => yearsOf(every).find((y) => yearOf(every, y)), [every]);
  const [rows, sheet] = useSwipeList({
    ruled: false,
    starts: (m) => starts.has(m.id),
    items: matches,
    idOf: (m) => m.id,
    question: (m) => ({ title: 'Delete This Match?', message: resultOf(m).words, confirm: 'Delete' }),
    onDelete: (m) => forget(m.id),
    row: (m, { closeFirst, remove }) => (
      <Result match={m} tight={tight} picked={open && match === m} onPress={closeFirst(() => (open ? pick(m.id) : go('match', m.id)))} actions={[{ name: 'delete', label: 'Delete' }]} onAction={remove} />
    ),
  });
  const list = every.length ? (
      <View style={own.parts}>
        {kinds.length ? <Choice label="Which matches" value={only} onChange={(v) => { kindKept = v; setKind(v); }} options={kinds} /> : null}
        {matches.length > 1 ? <Panel style={own.sum}><Figures of={[[tally.played, 'Played'], [tally.won, 'Won'], [hours(tally.minutes), 'On court']]} /></Panel> : null}
        {matches.length > 1 && (trends || records || year) ? (
          <Rows>
            {trends ? <Row title="Trends" opens onPress={() => go('trends', only)} /> : null}
            {records ? <Row title="Records" value={records} opens onPress={() => go('records', only)} label={`Records, ${records}`} /> : null}
            {year ? <Row title="Your Year" value={year} opens onPress={() => go('year', year)} /> : null}
          </Rows>
        ) : null}
        {months.reduce(({ at: from, out }, x) => ({ at: from + x.matches.length, out: [...out, <Section key={x.key} title={`${monthWords(x)}${x.played > 1 ? ` · ${wonWords(x)}` : ''}`}><Panel>{rows.slice(from, from + x.matches.length)}</Panel></Section>] }), { at: 0, out: [] }).out}
      </View>
  ) : <View style={own.parts}><Tx style={T.say}>Your matches appear here, each with its numbers and a reel to share.</Tx><Rows><Row title="See a Sample Match" step opens onPress={() => go('match', TRIAL)} /></Rows></View>;
  let right = null;
  if (open && match) {
    const stats = statsFor(match);
    right = <View key={match.id} style={own.parts}><Story match={match} stats={stats} small room={room} h={214} /><Summary match={match} /><Telling match={match} stats={stats} most={3} onAll={() => go('numbers', match.id)} /></View>;
  } else if (open) right = <View />;
  return (
    <>
      <Page
        title="History"
        onBack={root ? null : back}
        tabs={root ? { at: 'matches', pick: tab } : null}
        actions={root ? [{ icon: GearIcon, label: 'Settings', onPress: () => go('settings') }] : null}
        left={list}
        right={right}
        foot={open && match ? <Go title="Share" icon={ShareIcon} onPress={() => go(kindChosen(), match.id)} /> : null}
      />
      {sheet}
    </>
  );
}

const own = StyleSheet.create({ parts: { gap: 18 }, sum: { paddingHorizontal: 18, paddingVertical: 15 } });
