/* History, the last of the app's places (ui/tabs.js): the matches played, month by month, each a small scoreboard, yours first, opened
   with a tap, deleted with a swipe to the left and archived with one to the right (Archived.js has those). The singles or the doubles alone, those of one season once there are any (Seasons.js), the best there has been of each thing (Records.js), and a year
   of them (Year.js). On an open iPhone Duo on its side the list is one half and the match picked the other. Who has played them is
   Players' (Players.js), and how their tennis is changing Trends' (Trends.js). */
import React, { useMemo, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { kindsIn, monthsOf, ofKind, recordsOf, yearOf, yearsOf } from '../core/history';
import { resultOf } from '../core/match';
import { statsFor, tallyOf } from '../core/players';
import { hours } from '../core/stats';
import { chooseFrom } from '../several';
import { useSeason } from '../seasons';
import { archiveMatch, forget, useShown } from '../shown';
import { Panel } from '../ui/card';
import { Opening } from '../ui/drawn';
import { GearIcon, ReportIcon, ShareIcon } from '../ui/icons';
import { Choice, Figures, Go, Row, Rows, Section, Tx } from '../ui/kit';
import { Page, usePaneWidth, useShape } from '../ui/page';
import { kindChosen } from '../ui/shared';
import { Result } from '../ui/result';
import { TrySample } from '../ui/sampled';
import { SeasonChoice } from '../ui/season';
import { useSwipeList } from '../ui/swipeList';
import { Summary } from '../ui/summary';
import { useBig, useType } from '../ui/theme';
import { monthWords } from '../when';
import { Story, Telling } from './Match';
import { wonWords } from './Player';

let kindKept = 'all'; // which matches were looked at last

export default function Matches({ go, back, tab, root }) {
  const T = useType();
  const big = useBig();
  const { sample, away } = useShown();
  const { matches: its, every, seasons, at } = useSeason();
  const [kind_, setKind] = useState(kindKept);
  const kinds = useMemo(() => kindsIn(its), [its]);
  const only = kinds.length ? kind_ : 'all';
  const matches = useMemo(() => ofKind(its, only), [its, only]);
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
  const year = useMemo(() => yearsOf(every).find((y) => yearOf(every, y)), [every]);
  const [rows, sheet] = useSwipeList({
    ruled: false,
    starts: (m) => starts.has(m.id),
    items: matches,
    idOf: (m) => m.id,
    question: (m) => ({ title: 'Delete This Match?', message: resultOf(m).words, confirm: 'Delete' }),
    onDelete: (m) => forget(m.id),
    right: { word: 'Archive', on: (m) => { archiveMatch(m.id, true); AccessibilityInfo.announceForAccessibility('Archived'); } },
    row: (m, { closeFirst, remove, aside }) => (
      <Result match={m} tight={tight} picked={open && match === m} onPress={closeFirst(() => (open ? pick(m.id) : go('match', m.id)))} actions={[{ name: 'archive', label: 'Archive' }, { name: 'delete', label: 'Delete' }]} onAction={(what) => (what === 'archive' ? aside() : remove())} />
    ),
  });
  const list = every.length || away.length ? (
      <View style={own.parts}>
        <SeasonChoice go={go} />
        {its.length ? null : <Tx style={T.say}>{at ? `No matches yet in ${at.name}. Your next one is its first.` : 'Every match you’ve played is archived.'}</Tx>}
        {kinds.length ? <Choice label="Which matches" value={only} onChange={(v) => { kindKept = v; setKind(v); }} options={kinds} /> : null}
        {matches.length > 1 ? <Panel style={own.sum}><Figures of={[[tally.played, 'Played'], [tally.won, 'Won'], [hours(tally.minutes), 'On court']]} /></Panel> : null}
        {sample && !records && !year && !away.length ? null : (
          <Rows>
            {records && matches.length > 1 ? <Row title="Records" value={records} opens onPress={() => go('records', only)} label={`Records, ${records}`} /> : null}
            {year ? <Row title="Your Year" value={year} opens onPress={() => go('year', year)} /> : null}
            {sample ? null : <Row title="Seasons" value={seasons.length || null} opens onPress={() => go('seasons')} label={seasons.length ? `Seasons, ${seasons.length}` : 'Seasons'} />}
            {away.length ? <Row title="Archived" value={away.length} opens onPress={() => go('archived')} label={`Archived, ${away.length}`} /> : null}
          </Rows>
        )}
        {months.reduce(({ at: from, out }, x) => ({ at: from + x.matches.length, out: [...out, <Section key={x.key} title={`${monthWords(x)}${x.played > 1 ? `${big ? '\n' : ' · '}${wonWords(x)}` : ''}`}><Panel>{rows.slice(from, from + x.matches.length)}</Panel></Section>] }), { at: 0, out: [] }).out}
      </View>
  ) : <View style={own.parts}><Tx style={T.say}>Your matches appear here, each with its numbers and a reel to share.</Tx><Rows><TrySample /></Rows></View>;
  let right = null;
  if (open && match) {
    const stats = statsFor(match);
    // one picked draws its line in, as a match opened does; the one there to begin with has it
    right = (
      <Opening.Provider value={picked ? 'here' : null}>
        <View key={match.id} style={own.parts}><Story draws match={match} stats={stats} small room={room} h={214} /><Summary match={match} /><Telling match={match} stats={stats} most={3} onAll={() => go('numbers', match.id)} /></View>
      </Opening.Provider>
    );
  } else if (open) right = <View />;
  return (
    <>
      <Page
        title="History"
        onBack={root ? null : back}
        tabs={root ? { at: 'matches', pick: tab } : null}
        actions={root ? [every.length > 1 ? { icon: ReportIcon, label: 'Report on several matches', short: 'Report', onPress: () => chooseFrom(go, every) } : null, { icon: GearIcon, label: 'Settings', onPress: () => go('settings') }] : null}
        left={list}
        right={right}
        foot={open && match ? <Go title="Share" icon={ShareIcon} onPress={() => go(kindChosen(), match.id)} /> : null}
      />
      {sheet}
    </>
  );
}

const own = StyleSheet.create({ parts: { gap: 18 }, sum: { paddingHorizontal: 18, paddingVertical: 15 } });
