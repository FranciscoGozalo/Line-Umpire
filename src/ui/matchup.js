/* The match a page is about, on the green card: about to be played, its two sides large, with how they have done against each other before;
   or in play, as a scoreboard. Theirs is over yours, or on the left of it. */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { boardOf, formatWords, playNames, sideLabels, stateOf } from '../core/match';
import { rivalryOf, statsFor } from '../core/players';
import { isDecider } from '../core/score';
import { seats, seatWords } from '../core/setup';
import { long } from '../core/stats';
import { clockOf } from '../when';
import { Card } from './card';
import { Flow } from './flow';
import { Ball, oneLine, Rule, Tx } from './kit';
import { fitted, LINE } from './shape';
import { useColours, useType } from './theme';

const PAD = 22;

export function Head({ left, right }) {
  const T = useType();
  return (
    <View style={s.row}>
      <Tx {...oneLine(0.75)} maxFontSizeMultiplier={1.2} style={[T.soft, { flex: 1 }]}>{left}</Tx>
      {right ? <Tx numberOfLines={1} maxFontSizeMultiplier={1.2} style={[T.soft, T.num]}>{right}</Tx> : null}
    </View>
  );
}

/* How the two sides stand, yours first. */
function Before({ setup, matches }) {
  const C = useColours();
  const T = useType();
  const past = rivalryOf(matches, setup);
  if (!past) return null;
  const names = sideLabels(setup);
  return (
    <View style={s.foot} accessible accessibilityLabel={past.played ? `Head to head: ${names[0]} ${past.won[0]}, ${names[1]} ${past.won[1]}` : 'Their first meeting'}>
      <Rule />
      <View style={[s.row, s.before]}>
        <Tx maxFontSizeMultiplier={1.2} style={T.soft}>{past.played ? 'Head to head' : 'First meeting'}</Tx>
        {past.played ? <Tx maxFontSizeMultiplier={1.2} style={[T.head, T.num]}><Tx style={{ color: C.you }}>{past.won[0]}</Tx>{`–${past.won[1]}`}</Tx> : null}
      </View>
    </View>
  );
}

/* w: the card's width; most: the size of its names at most; apart: the sides beside each other; tall: its least height; without one, a pair
   stands on one line; serves: the side with the ball, once it is said. */
export function Setting({ setup, matches, w, most, apart, tall, serves = null }) {
  const one = (apart ? (w - 2 * PAD - 33) / 2 : w - 2 * PAD) - (serves == null ? 0 : 24);
  const flat = !apart && !tall;
  const said = playNames(setup);
  const lines = (side) => seats(setup).map((i) => ({ i, name: setup.players[side][i], words: said[side][i] || seatWords(setup, side, i) }));
  const size = Math.min(...[lines(0), lines(1)].flatMap((of) => (flat ? [of.map((x) => x.words).join(' & ')] : of.map((x) => x.words))).map((words) => fitted(words, one, most)));
  return (
    <Card style={[s.card, { minHeight: tall }]}>
      <Head left={setup.kind === 'doubles' ? 'Doubles' : 'Singles'} right={formatWords(setup.format).split(' · ')[0]} />
      <View style={[s.sides, s.under, apart && s.across]}>
        <Side side={1} {...{ lines: lines(1), size, serves, apart, flat }} />
        <Between apart={apart} />
        <Side side={0} {...{ lines: lines(0), size, serves, apart, flat }} />
      </View>
      <Before setup={setup} matches={matches} />
    </Card>
  );
}
function Between({ apart }) {
  const C = useColours();
  return apart ? <View style={{ width: StyleSheet.hairlineWidth, backgroundColor: C.line, marginHorizontal: 16, marginVertical: 4 }} /> : <Rule />;
}
function Side({ side, lines, size, serves, apart, flat }) {
  const C = useColours();
  const set = (name) => [s.name, { fontSize: size, lineHeight: Math.round(size * LINE), letterSpacing: -size * 0.032, color: name ? (side ? C.ink : C.you) : C.faint }];
  return (
    <View style={[s.side, apart && s.apart, flat && s.flat]}>
      {lines.map(({ i, name, words }) => (
        <React.Fragment key={i}>
          {flat && i ? <Tx maxFontSizeMultiplier={1} style={[set(name), { color: C.faint }]}>{' & '}</Tx> : null}
          <View style={s.ball}>
            <Tx maxFontSizeMultiplier={1} numberOfLines={1} style={set(name)}>{words}</Tx>
            {serves === side && i === lines.length - 1 ? <Ball size={size > 30 ? 13 : 10} /> : null}
          </View>
        </React.Fragment>
      ))}
    </View>
  );
}

/* In play: each side's sets, its games and its points, and the ball by whoever serves; and in the height `line`, where there is
   room for it, the match point by point so far; short: neither that nor what kind of match it is. */
export function Playing({ match, warm, w, onPress, tall, line, short }) {
  const { setup } = match;
  const b = boardOf(match);
  const state = stateOf(match);
  const stats = statsFor(match);
  const names = sideLabels(setup);
  const now = warm ? (warm.called || warm.until <= Date.now() ? 'Warm-up over' : `Warm-up until ${clockOf(warm.until)}`) : match.waits ? 'About to begin' : b.tiebreak === 'match' ? 'Match tie-break' : b.tiebreak ? 'Tie-break' : isDecider(state) ? 'Sudden-death deuce'
    : setup.format.sets === 1 ? formatWords(setup.format).split(' · ')[0] : `${['First', 'Second', 'Final'][state.sets.length] || 'Final'} set`;
  const points = (side) => b.points[side] || '40';
  const sets = (side) => [...b.sets.map((x) => x[side]), ...(b.games ? [b.games[side]] : [])];
  return (
    <Card style={[s.card, { minHeight: tall }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${now}. ${names[0]} ${sets(0).join(' ')}, ${points(0)}. ${names[1]} ${sets(1).join(' ')}, ${points(1)}`} accessibilityHint="Opens the scoreboard." onPress={onPress} style={({ pressed }) => [s.sides, { opacity: pressed ? 0.6 : 1 }]}>
        <Head left={now} right={!stats ? null : !line ? long(stats.minutes) : setup.format.sets === 3 ? formatWords(setup.format).split(' · ')[0] : null} />
        {[1, 0].map((side) => (
          <React.Fragment key={side}>
            {side ? null : <Rule />}
            <Scored {...{ side, w, sets: sets(side), points: points(side), serves: !match.waits && b.server === side, lines: setup.kind === 'doubles' && setup.players[side][0] && setup.players[side][1] ? playNames(setup)[side] : [names[side]] }} />
          </React.Fragment>
        ))}
      </Pressable>
      {short ? null : <View style={s.foot}><Rule />{line && stats ? <View style={s.before}><Flow match={match} stats={stats} w={w - 2 * PAD - 2} h={line} /></View> : <Format words={formatWords(setup.format)} />}</View>}
    </Card>
  );
}
const Format = ({ words }) => { const T = useType(); return <Tx numberOfLines={1} maxFontSizeMultiplier={1.2} style={[T.soft, s.before]}>{words}</Tx>; };
function Scored({ side, w, sets, points, serves, lines }) {
  const C = useColours();
  const T = useType();
  const colour = side ? C.ink : C.you;
  const small = w < 300;
  const each = small ? 21 : 27;
  const room = w - 2 * PAD - (small ? 54 : 78) - sets.length * each - 24;
  const size = Math.min(...lines.map((n) => fitted(n, room, lines.length > 1 ? 22 : 28)));
  return (
    <View style={[s.side, s.scored]}>
      <View style={{ flex: 1 }}>
        {lines.map((n) => <Tx key={n} maxFontSizeMultiplier={1} numberOfLines={1} style={{ color: colour, fontSize: size, lineHeight: Math.round(size * 1.25), fontWeight: '600', letterSpacing: -size * 0.025 }}>{n}</Tx>)}
      </View>
      {serves ? <Ball size={9} /> : null}
      <View style={s.games}>{sets.map((g, i) => <Tx key={i} maxFontSizeMultiplier={1} style={[s.game, T.num, { width: each }, small && s.gameSmall, { color: colour, opacity: i < sets.length - 1 ? 0.7 : 1 }]}>{g}</Tx>)}</View>
      <Tx maxFontSizeMultiplier={1} style={[s.points, T.num, small && s.pointsSmall, { color: colour }]}>{points}</Tx>
    </View>
  );
}

const s = StyleSheet.create({
  card: { paddingHorizontal: PAD, paddingTop: 16, paddingBottom: 15 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sides: { flexGrow: 1 },
  under: { marginTop: 4 },
  across: { flexDirection: 'row' },
  side: { flexGrow: 1, justifyContent: 'center', paddingVertical: 12 },
  apart: { flexBasis: 0, paddingVertical: 4 },
  flat: { flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center' },
  scored: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ball: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontWeight: '600', paddingRight: 3 }, // the last letter's own edge, which the tracking takes
  games: { flexDirection: 'row' },
  gameSmall: { fontSize: 19 },
  pointsSmall: { width: 46, fontSize: 32, lineHeight: 40, letterSpacing: -1.2 },
  game: { textAlign: 'right', fontSize: 22, lineHeight: 28, fontWeight: '600' },
  points: { width: 68, textAlign: 'right', fontSize: 42, lineHeight: 51, fontWeight: '600', letterSpacing: -1.6 },
  foot: { marginTop: 2 },
  before: { marginTop: 13 },
});
