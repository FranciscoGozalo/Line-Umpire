/* The matches played, and who has played them: each match a small scoreboard, yours first, opened with a tap and deleted
   with a swipe. On an open iPhone Duo on its side the list is one half and what is picked the other. */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { resultOf, sideLabels, stateOf } from '../core/match';
import { rosterOf } from '../core/players';
import { long, statsOf } from '../core/stats';
import { previewMenu } from '../preview';
import { addPlayer, forget, removePlayer, useUmpire } from '../umpire';
import { Choice, Go, oneLine, Row, Rule, Tx } from '../ui/kit';
import { Page, useShape } from '../ui/page';
import { AddPlayer, narrowed, REMOVE } from '../ui/players';
import { useSwipeList } from '../ui/swipeList';
import { themed, useType } from '../ui/theme';
import { dayOf } from '../when';
import { Story, Telling } from './Match';
import { PlayerParts, wonWords } from './Player';

let kept = previewMenu === 'players' ? 'players' : 'matches'; // which of the two was looked at last

function Small({ match, picked, inset, onPress, actions, onAction }) {
  const T = useType();
  const s = useS();
  const { sets, words } = resultOf(match);
  const names = sideLabels(match.setup);
  const over = stateOf(match).over;
  const two = sets.some((g) => Math.max(...g) > 9);
  const line = (side) => (
    <View style={s.line}>
      <Tx {...oneLine(0.7)} style={[s.name, !side && s.you]}>{names[side]}</Tx>
      {sets.map((g, i) => <Tx key={i} maxFontSizeMultiplier={1.2} style={[s.figure, two && s.wide, T.num, !side && s.you, over && g[side] < g[1 - side] && s.lost]}>{g[side]}</Tx>)}
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${words}. ${dayOf(match.id)}`}
      accessibilityState={{ selected: !!picked }}
      accessibilityActions={actions}
      onAccessibilityAction={onAction ? (e) => onAction(e.nativeEvent.actionName) : undefined}
      onPress={onPress}
      style={({ pressed }) => [s.small, inset && s.inset, { opacity: pressed ? 0.5 : 1 }]}
    >
      {picked ? <View style={s.picked} /> : null}
      {line(0)}
      {line(1)}
      <Tx style={[T.soft, s.day]}>{`${dayOf(match.id)} · ${long(statsOf(match).minutes)}`}</Tx>
    </Pressable>
  );
}

export default function Matches({ go, back }) {
  const T = useType();
  const { matches, people } = useUmpire();
  const { kind } = useShape();
  const [which, setWhich] = useState(kept);
  const [at, setAt] = useState({});
  const open = kind === 'open';
  const players = useMemo(() => rosterOf(people, matches), [people, matches]);
  const [typed, setTyped] = useState('');
  const show = (v) => { kept = v; setWhich(v); };
  // on two halves something is always shown beside the list: the latest, until another is picked
  const match = open ? matches.find((m) => m.id === at.match) || matches[0] : null;
  const player = open ? (players.find((p) => p.name === at.player) || players[0] || {}).name : null;
  const [rows, sheet] = useSwipeList({
    items: matches,
    idOf: (m) => m.id,
    question: (m) => ({ title: 'Delete This Match?', message: resultOf(m).words, confirm: 'Delete' }),
    onDelete: (m) => forget(m.id),
    row: (m, { closeFirst, remove }) => (
      <Small match={m} inset={open} picked={open && match === m} onPress={closeFirst(() => (open ? setAt({ ...at, match: m.id }) : go('match', m.id)))} actions={[{ name: 'delete', label: 'Delete' }]} onAction={remove} />
    ),
  });
  const [names, asked] = useSwipeList({
    items: narrowed(players, typed, (p) => p.name),
    idOf: (p) => p.name,
    question: (p) => REMOVE(p.name, p.played),
    onDelete: (p) => removePlayer(p.name),
    word: 'Remove',
    row: (p, { closeFirst, remove }) => <Row title={p.name} value={wonWords(p)} opens={!open} big={open && p.name === player} onPress={closeFirst(() => (open ? setAt({ ...at, player: p.name }) : go('player', p.name)))} actions={[{ name: 'delete', label: 'Remove' }]} onAction={remove} />,
  });
  const list = which === 'matches'
    ? matches.length ? <View style={open ? own.wider : null}>{rows}</View> : <Tx style={T.say}>Each match you play is kept here, with its numbers and its reel.</Tx>
    : <View><Rule /><AddPlayer typed={typed} setTyped={setTyped} onAdd={(name) => setAt({ ...at, player: addPlayer(name) })} />{names}</View>;
  let right = null;
  if (open && which === 'matches' && match) {
    const stats = statsOf(match);
    right = <View key={match.id}><Story match={match} stats={stats} small h={210} /><View style={own.numbers}><Telling match={match} stats={stats} most={3} onAll={() => go('numbers', match.id)} /></View></View>;
  } else if (open && which === 'players' && player) right = <PlayerParts key={player} name={player} go={go} whole />;
  else if (open) right = <View />;
  return (
    <>
      <Page
        title={which === 'matches' ? 'Matches' : 'Players'}
        onBack={back}
        left={list}
        right={right}
        footLeft={<Choice label="What is listed" value={which} onChange={show} options={[['matches', 'Matches'], ['players', 'Players']]} />}
        foot={open && which === 'matches' && match ? <Go title="Make the Reel" onPress={() => go('reel', match.id)} /> : null}
      />
      {sheet}
      {asked}
    </>
  );
}

const own = StyleSheet.create({ numbers: { marginTop: 14 }, wider: { marginHorizontal: -14 } });
const useS = themed((C) => StyleSheet.create({
  small: { paddingTop: 14, paddingBottom: 15, gap: 1 },
  inset: { paddingHorizontal: 14 },
  picked: { position: 'absolute', left: 0, right: 0, top: 5, bottom: 5, borderRadius: 18, backgroundColor: C.fill },
  line: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1, color: C.ink, fontSize: 21, lineHeight: 27, fontWeight: '600', letterSpacing: -0.45, paddingRight: 10 },
  you: { color: C.you },
  figure: { width: 31, textAlign: 'right', color: C.ink, fontSize: 21, lineHeight: 27, fontWeight: '600', letterSpacing: -0.4 },
  wide: { width: 37 },
  lost: { opacity: 0.42 },
  day: { marginTop: 5 },
}));
