/* The matches played, month by month, and who has played them: each match a small scoreboard, yours first, opened with a tap and deleted
   with a swipe. The singles or the doubles alone, the best there has been of each thing (Records.js), and a year of them (Year.js). On an open iPhone Duo on its side the list is one half and what is picked the other. */
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { kindsIn, monthsOf, ofKind, recordsOf, yearOf, yearsOf } from '../core/history';
import { resultOf } from '../core/match';
import { rosterOf, statsFor, tallyOf } from '../core/players';
import { hours } from '../core/stats';
import { previewMenu } from '../preview';
import { addPlayer, forget, removePlayer, useUmpire } from '../umpire';
import { Panel } from '../ui/card';
import { ShareIcon } from '../ui/icons';
import { Choice, Disc, Figures, Go, Row, Rows, Section, Tx } from '../ui/kit';
import { Page, usePaneWidth, useShape } from '../ui/page';
import { AddPlayer, narrowed, REMOVE } from '../ui/players';
import { kindChosen } from '../ui/shared';
import { useRename } from '../ui/rename';
import { Result } from '../ui/result';
import { useSwipeList } from '../ui/swipeList';
import { Summary } from '../ui/summary';
import { useType } from '../ui/theme';
import { TRIAL } from '../trial';
import { monthWords } from '../when';
import { Story, Telling } from './Match';
import { EditName, PlayerParts, wonWords } from './Player';

let kept = previewMenu === 'players' ? 'players' : 'matches'; // which of the two was looked at last
let kindKept = 'all'; // and which matches

export default function Matches({ go, back }) {
  const T = useType();
  const { matches: every, people } = useUmpire();
  const [kind_, setKind] = useState(kindKept);
  const kinds = useMemo(() => kindsIn(every), [every]);
  const only = kinds.length ? kind_ : 'all';
  const matches = useMemo(() => ofKind(every, only), [every, only]);
  const { kind } = useShape();
  const tight = usePaneWidth(false) < 300;
  const room = usePaneWidth(true, true) - 42;
  const [which, setWhich] = useState(kept);
  const [at, setAt] = useState({});
  const open = kind === 'open';
  const players = useMemo(() => rosterOf(people, every), [people, every]);
  const [typed, setTyped] = useState('');
  const show = (v) => { kept = v; setWhich(v); };
  // on two halves something is always shown beside the list: the latest, until another is picked
  const match = open ? matches.find((m) => m.id === at.match) || matches[0] : null;
  const player = open ? (players.find((p) => p.name === at.player) || players[0] || {}).name : null;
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
    row: (m, { closeFirst, remove }) => (
      <Result match={m} tight={tight} picked={open && match === m} onPress={closeFirst(() => (open ? setAt({ ...at, match: m.id }) : go('match', m.id)))} actions={[{ name: 'delete', label: 'Delete' }]} onAction={remove} />
    ),
  });
  const [names, asked] = useSwipeList({
    items: narrowed(players, typed, (p) => p.name),
    idOf: (p) => p.name,
    question: (p) => REMOVE(p.name, p.played),
    onDelete: (p) => removePlayer(p.name),
    word: 'Remove',
    row: (p, { closeFirst, remove }) => <Row title={p.name} value={wonWords(p)} left={<Disc name={p.name} />} opens={!open} picked={open && p.name === player} onPress={closeFirst(() => (open ? setAt({ ...at, player: p.name }) : go('player', p.name)))} actions={[{ name: 'delete', label: 'Remove' }]} onAction={remove} />,
  });
  const [edit, over] = useRename((to) => setAt({ ...at, player: to }));
  const list = which === 'matches'
    ? every.length ? (
      <View style={own.parts}>
        {kinds.length ? <Choice label="Which matches" value={only} onChange={(v) => { kindKept = v; setKind(v); }} options={kinds} /> : null}
        {matches.length > 1 ? <Panel style={own.sum}><Figures of={[[tally.played, 'Played'], [tally.won, 'Won'], [hours(tally.minutes), 'On court']]} /></Panel> : null}
        {matches.length > 1 && (records || year) ? (
          <Rows>
            {records ? <Row title="Records" value={records} opens onPress={() => go('records', only)} label={`Records, ${records}`} /> : null}
            {year ? <Row title="Your Year" value={year} opens onPress={() => go('year', year)} /> : null}
          </Rows>
        ) : null}
        {months.reduce(({ at: from, out }, x) => ({ at: from + x.matches.length, out: [...out, <Section key={x.key} title={`${monthWords(x)}${x.played > 1 ? ` · ${wonWords(x)}` : ''}`}><Panel>{rows.slice(from, from + x.matches.length)}</Panel></Section>] }), { at: 0, out: [] }).out}
      </View>
    ) : <View style={own.parts}><Tx style={T.say}>Your matches appear here, each with its numbers and a reel to share.</Tx><Rows><Row title="See a Sample Match" step opens onPress={() => go('match', TRIAL)} /></Rows></View>
    : <Section footer={players.length ? null : 'Add the people you play with. Each of them gets a page with their results and numbers.'}><Panel><AddPlayer typed={typed} setTyped={setTyped} onAdd={(name) => setAt({ ...at, player: addPlayer(name) })} />{names}</Panel></Section>;
  let right = null;
  if (open && which === 'matches' && match) {
    const stats = statsFor(match);
    right = <View key={match.id} style={own.parts}><Story match={match} stats={stats} small room={room} h={214} /><Summary match={match} /><Telling match={match} stats={stats} most={3} onAll={() => go('numbers', match.id)} /></View>;
  } else if (open && which === 'players' && player) right = <PlayerParts key={player} name={player} go={go} whole />;
  else if (open) right = <View />;
  return (
    <>
      <Page
        title={which === 'matches' ? 'Matches' : 'Players'}
        onBack={back}
        actions={open && which === 'players' && player ? <EditName name={player} onPress={() => edit(player)} /> : null}
        left={list}
        right={right}
        footLeft={<Choice label="What is listed" value={which} onChange={show} options={[['matches', 'Matches'], ['players', 'Players']]} />}
        foot={open && which === 'matches' && match ? <Go title="Share" icon={ShareIcon} onPress={() => go(kindChosen(), match.id)} /> : null}
      />
      {sheet}
      {asked}
      {over}
    </>
  );
}

const own = StyleSheet.create({ parts: { gap: 18 }, sum: { paddingHorizontal: 18, paddingVertical: 15 } });
