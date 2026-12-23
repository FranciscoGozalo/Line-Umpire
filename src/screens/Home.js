/* The first page: the next match, set up as the last one was so that starting it is one tap, or the match being played.
   Whatever is set here is on Apple Watch too. */
import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { boardOf, cleanName, formatWords, isOver, ownSide, sideLabels } from '../core/match';
import { watch } from '../../modules/umpire';
import { changeSetup, end, start, useUmpire } from '../umpire';
import { useAsk } from '../ui/ask';
import { F, FeatureCard } from '../ui/feature';
import { ArrowIcon, CallIcon, MatchIcon } from '../ui/icons';
import { Divider, Field, FieldRow, Group, Row, Segmented, SwitchRow, Tx } from '../ui/kit';
import { ListedActions, Page } from '../ui/layout';
import { ScoreRows } from '../ui/score';
import { useType } from '../ui/theme';

// A first name, as it is typed: kept without its loose spaces, shown as typed.
function NameField({ value, onChange, placeholder, label, last }) {
  const [text, setText] = useState(value);
  useEffect(() => { if (cleanName(text) !== value) setText(value); }, [value]);
  return (
    <Field
      value={text}
      placeholder={placeholder}
      accessibilityLabel={label}
      autoCapitalize="words"
      autoComplete="off"
      textContentType="none"
      returnKeyType={last ? 'done' : 'next'}
      maxLength={20}
      onChangeText={(t) => { setText(t); onChange(cleanName(t)); }}
      onBlur={() => setText(cleanName(text))}
    />
  );
}

function watchWords() {
  const w = watch();
  if (!w.paired) return null;
  return w.installed ? 'Umpire is on your Apple Watch. Start on either: both keep the same match.' : 'Umpire can keep the score from your Apple Watch. Install it in the Watch app on iPhone.';
}

export default function Home({ go }) {
  const T = useType();
  const { match, setup } = useUmpire();
  const [ask, sheet] = useAsk();
  const others = [
    { title: 'Matches', icon: MatchIcon, onPress: () => go('matches'), listed: true },
    { title: 'Calls', icon: CallIcon, onPress: () => go('calls'), listed: true },
  ];

  if (match && !isOver(match)) {
    const b = boardOf(match);
    const askEnd = () => ask({ title: 'End This Match?', message: 'The score as it stands is kept in Matches.', confirm: 'End Match', onConfirm: () => { end(); go('board'); } });
    return (
      <>
        <Page title="Umpire" actions={{ main: { title: 'Carry On', icon: ArrowIcon, onPress: () => go('board') }, others }}>
          <FeatureCard style={s.card} onPress={() => go('board')} accessibilityRole="button" accessibilityLabel="Carry On">
            <Tx style={F.caps}>{b.tiebreak === 'match' ? 'Match tie-break' : b.tiebreak ? 'Tie-break' : 'In play'}</Tx>
            <ScoreRows match={match} />
            <Tx style={F.foot}>{formatWords(match.setup.format)}</Tx>
          </FeatureCard>
          <Group>
            <Row title="End Match" danger onPress={askEnd} />
          </Group>
          <Group><ListedActions first /></Group>
        </Page>
        {sheet}
      </>
    );
  }

  const doubles = setup.kind === 'doubles';
  const labels = sideLabels(setup);
  const name = (side, i) => ({
    value: setup.players[side][i],
    onChange: (text) => changeSetup({ players: setup.players.map((p, x) => p.map((n, y) => (x === side && y === i ? text : n))) }),
  });
  const format = (patch) => changeSetup({ format: { ...setup.format, ...patch } });
  const side = (title, at) => (
    <FieldRow title={title}>
      <NameField key={`${at}0`} {...name(at, 0)} placeholder="First name" label={`${title}, first name`} />
      {doubles ? <Tx style={T.sub}>&amp;</Tx> : null}
      {doubles ? <NameField key={`${at}1`} {...name(at, 1)} placeholder="First name" label={`${title}, second player’s first name`} last /> : null}
    </FieldRow>
  );
  return (
    <Page title="Umpire" lede="Give each point with a tap. The Tennis Broker voice calls the score." actions={{ main: { title: 'Start Match', icon: ArrowIcon, onPress: () => { start(); go('board'); } }, others }}>
      <Group title="Players" footer="Names are optional. Without them the umpire calls the score alone.">
        <Row title="Match" right={<Segmented snug label="Match" value={setup.kind} onChange={(kind) => changeSetup({ kind })} options={[['singles', 'Singles'], ['doubles', 'Doubles']]} />} />
        <Divider />
        {side(ownSide(setup), 0)}
        <Divider />
        {side('Them', 1)}
        <Divider />
        <Row title="Serves First" right={<Segmented snug label="Serves First" value={setup.server} onChange={(server) => changeSetup({ server })} options={[[0, labels[0]], [1, labels[1]]]} />} />
      </Group>
      <Group title="Format">
        <Row title="Sets" right={<Segmented snug label="Sets" value={setup.format.sets} onChange={(sets) => format({ sets })} options={[[3, 'Best of 3'], [1, 'One Set']]} />} />
        {setup.format.sets === 3 ? <Divider /> : null}
        {setup.format.sets === 3 ? <SwitchRow title="Match Tie-Break" detail="First to ten, in place of a third set." value={setup.format.final === 'tiebreak'} onChange={(on) => format({ final: on ? 'tiebreak' : 'set' })} /> : null}
        <Divider />
        <SwitchRow title="Deciding Point" detail="At deuce, the next point wins the game." value={setup.format.deciding} onChange={(deciding) => format({ deciding })} />
      </Group>
      <Group footer={watchWords()}><ListedActions first /></Group>
    </Page>
  );
}

const s = StyleSheet.create({ card: { padding: 20, gap: 12 } });
