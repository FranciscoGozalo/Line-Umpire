/* The first page: the match on Apple Watch while there is one, and the way to its scoreboard; else the last one played,
   its reel a tap away. The score is kept on the Watch alone, so nothing here starts a match or gives a point. */
import React from 'react';
import { StyleSheet } from 'react-native';
import { watch } from '../../modules/umpire';
import { boardOf, formatWords, isOver } from '../core/match';
import { useUmpire } from '../umpire';
import { F, FeatureCard } from '../ui/feature';
import { ArrowIcon, CallIcon, MatchIcon, PeopleIcon } from '../ui/icons';
import { Group, Row, Tx } from '../ui/kit';
import { ListedActions, Page } from '../ui/layout';
import { ScoreRows } from '../ui/score';
import { whenWords } from '../when';

function watchWords() {
  const w = watch();
  if (!w.paired) return 'Umpire keeps the score on Apple Watch. Pair one with this iPhone to use it.';
  if (!w.installed) return 'Umpire keeps the score on Apple Watch. Install it there from the Watch app on this iPhone.';
  return 'Open Umpire on Apple Watch, toss the coin and start. The score shows here as you play.';
}

export default function Home({ go }) {
  const { match, matches } = useUmpire();
  const live = match && !isOver(match) ? match : null;
  const last = !live && matches[0];
  const others = [
    { title: 'Matches', icon: MatchIcon, onPress: () => go('matches'), listed: true },
    { title: 'Players', icon: PeopleIcon, onPress: () => go('players'), listed: true },
    { title: 'Names', icon: CallIcon, onPress: () => go('names'), listed: true },
  ];
  const main = live ? { title: 'Scoreboard', icon: ArrowIcon, onPress: () => go('board') } : last ? { title: 'Make the Reel', icon: ArrowIcon, onPress: () => go('reel', last.id) } : null;
  const b = live && boardOf(live);
  return (
    <Page title="Umpire" lede={live ? null : 'Tap the score on Apple Watch. The Tennis Broker voice calls it.'} actions={{ main, others }}>
      {live ? (
        <FeatureCard style={s.card} onPress={() => go('board')} accessibilityRole="button" accessibilityLabel="Scoreboard">
          <Tx style={F.caps}>{b.tiebreak === 'match' ? 'Match tie-break' : b.tiebreak ? 'Tie-break' : 'On Apple Watch now'}</Tx>
          <ScoreRows match={live} />
          <Tx style={F.foot}>{formatWords(live.setup.format)}</Tx>
        </FeatureCard>
      ) : last ? (
        <FeatureCard style={s.card} onPress={() => go('match', last.id)} accessibilityRole="button" accessibilityLabel="The last match">
          <Tx style={F.caps}>Last match</Tx>
          <ScoreRows match={last} />
          <Tx style={F.foot}>{whenWords(last.id)}</Tx>
        </FeatureCard>
      ) : null}
      {live ? null : (
        <Group title="A New Match">
          <Row title={watchWords()} />
        </Group>
      )}
      <Group><ListedActions first /></Group>
    </Page>
  );
}

const s = StyleSheet.create({ card: { padding: 20, gap: 12 } });
