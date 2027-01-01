/* A match once it is over. What happened: who won, the sets, a sentence, and the whole of it as one line, point by point.
   Then the match in a paragraph or two, what Apple Watch measured, and the numbers that tell it, the rest of them a page away; its
   link; Share, which is its reel, its picture and its report (ui/shared.js); and the way to put it right, a pencil at the top as a
   player's page has. On an open iPhone Duo the first is one half and the second the other. */
import React, { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { isOver, resultOf, sideLabels, winnerOf } from '../core/match';
import { statsFor } from '../core/players';
import { longer } from '../core/rules';
import { taleOf, tellingOf } from '../core/stats';
import { askSoon } from '../review';
import { archiveMatch, useMatch } from '../shown';
import { useUmpire } from '../umpire';
import { Card, Panel } from '../ui/card';
import { Effort } from '../ui/effort';
import { Flow } from '../ui/flow';
import { PencilIcon, ShareIcon } from '../ui/icons';
import { Compared, Go, Row, Rows, Rule, Tx } from '../ui/kit';
import { Page, usePaneWidth, useShape, Wide } from '../ui/page';
import { kindChosen } from '../ui/shared';
import { LINE } from '../ui/shape';
import { MatchPatches } from '../ui/newpatch';
import { Summary } from '../ui/summary';
import { themed, useType } from '../ui/theme';
import { dayOf } from '../when';

const wonBy = (names, side) => (side == null ? `${names[0]} v ${names[1]}` : `${{ You: 'You', Us: 'You', Them: 'They' }[names[side]] || names[side]} won`);

// The sets, the winner's games first as a score is said, yours in your colour whichever they are; as large as `size` where the room lets them all be.
export function Sets({ sets, first = 0, size: most = 44, room, style }) {
  const s = useS();
  const wide = sets.reduce((n, g) => n + `${g[0]}${g[1]}`.length * 0.65 + 0.62, 0) + (sets.length - 1) * 0.36;
  const size = room ? Math.min(most, Math.floor((room - 3 * sets.length) / wide)) : most;
  return (
    <View style={[s.sets, { gap: size * 0.36 }, style]}>
      {sets.map((g, i) => (
        <Tx key={i} maxFontSizeMultiplier={1.1} numberOfLines={1} style={[s.set, { fontSize: size, lineHeight: Math.round(size * LINE), marginVertical: Math.round(size * (1.14 - LINE) / 2), letterSpacing: -size * 0.045 }]}><Tx style={first ? s.won : s.own}>{g[first]}</Tx>–<Tx style={first ? s.own : null}>{g[1 - first]}</Tx></Tx>
      ))}
    </View>
  );
}

/* What happened. h: the room for it and its line together, where that is all there is (above the fold); beside: the sets
   stand beside the name; over: something above it all; onPress: the words of it are pressed, the line left to the finger. */
export function Story({ style, ...rest }) {
  return <Card style={[styles.card, style]}><Told {...rest} /></Card>;
}
function Told({ match, stats, h, beside, small, room, line = true, over, onPress, draws }) {
  const T = useType();
  const s = useS();
  const { sets, words } = resultOf(match);
  const names = sideLabels(match.setup);
  const winner = winnerOf(match);
  const three = sets.length > 2;
  const title = <Tx style={[T.title, small && s.small, beside && { flex: 1 }]} accessibilityRole="header">{wonBy(names, winner)}</Tx>;
  const told = (
    <>
      {over || null}
      {beside ? <View style={s.beside}>{title}<Sets sets={sets} first={winner || 0} size={36} /></View> : <>{title}<Sets sets={sets} first={winner || 0} size={small ? 34 : three ? 42 : 50} room={room} style={s.under} /></>}
      <Tx style={[T.say, beside ? s.close : s.tale, small && s.less]}>{taleOf(match, stats)}</Tx>
    </>
  );
  return (
    <View>
      {onPress ? <Pressable accessibilityRole="button" accessibilityLabel={`${words}. ${dayOf(match.id)}`} accessibilityHint="Opens the match." onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>{told}</Pressable> : told}
      {line ? <Wide style={beside ? s.tight : s.line}>{(w) => <Flow match={match} stats={stats} w={w} h={h || 250} draws={draws} />}</Wide> : null}
    </View>
  );
}

// The numbers that tell it, `most` of them, and the way to all of them.
export function Telling({ match, stats, most = 3, tight, onAll }) {
  const names = sideLabels(match.setup);
  return (
    <Panel>
      {tellingOf(stats).slice(0, most).map((r) => <React.Fragment key={r.title}><Compared {...r} names={names} tight={tight} /><Rule inset /></React.Fragment>)}
      {stats.tapped.some(Boolean) ? null : <><Row title="Faults" value="None recorded" /><Rule inset /></>}
      <Row title="Every Number" step opens onPress={onAll} />
    </Panel>
  );
}

export default function Match({ go, back, id }) {
  const { match, matches, archived, sample } = useMatch(id);
  const { kind, h, mid, pad } = useShape();
  const room = usePaneWidth(true, false) - 42;
  const { match: now, start } = useUmpire();
  // stopped before its time, or longer after all; one at a time is played
  const further = useMemo(() => !!match && !sample && !!longer(match), [match, sample]) && !start && !(now && !isOver(now));
  useEffect(() => (sample ? undefined : askSoon(match, matches)), [id]);
  if (!match) return null;
  const stats = statsFor(match);
  const over = kind === 'tall';
  const low = kind === 'low';
  const open = kind === 'open';
  // measured, or never yet: what to turn on is said on the latest match alone
  const effort = !!stats.body || (match === matches[0] && !matches.some((m) => m.body));
  const under = (effort ? 128 : 0) + (stats.tapped.some(Boolean) ? 0 : 50);
  const most = open ? Math.max(3, Math.min(6, Math.floor((h - pad.t - pad.b - 150 - under) / 69))) : over ? Math.max(3, Math.min(4, Math.floor((h - mid - pad.b - 140 - under) / 69))) : 3 + (stats.tapped.some(Boolean) ? 1 : 0) + (stats.shots ? 1 : 0);
  return (
    <Page
      onBack={back}
      bar={dayOf(id)}
      actions={[{ icon: PencilIcon, label: 'Edit Match', onPress: () => go('edit', id) }]}
      left={<Story draws match={match} stats={stats} small={low} room={room} line={!low} beside={over} h={open ? Math.max(230, h - pad.t - 60 - pad.b - 236) : over ? mid - pad.t - 60 - 148 : kind === 'closed' && effort ? 164 : 252} />}
      right={(
        <View style={styles.parts}>
          {low ? <Panel style={styles.card}><Wide>{(x) => <Flow match={match} stats={stats} w={x} h={210} draws />}</Wide></Panel> : null}
          {archived ? <Rows><Row title="Put Match Back" detail="Archived, so it isn’t in your statistics." step onPress={() => archiveMatch(id, false)} /></Rows> : null}
          <MatchPatches id={id} go={go} />
          <Summary match={match} />
          {effort ? <Effort body={stats.body} /> : null}
          <Telling match={match} stats={stats} most={most} tight={low} onAll={() => go('numbers', id)} />
          {/* a link is to a match on the website, where the sample's never are, nor can one of them be played on */}
          {sample ? null : <Rows>{further ? <Row title="Play On" detail="Carry on from where it stands." step opens onPress={() => go('rules', id)} label="Play on, carry on from where it stands" /> : null}<Row title="Match Link" step opens onPress={() => go('link', id)} /></Rows>}
        </View>
      )}
      over
      near
      foot={<Go title="Share" icon={ShareIcon} onPress={() => go(kindChosen(), id)} />}
    />
  );
}

const styles = StyleSheet.create({ card: { paddingHorizontal: 20, paddingTop: 17, paddingBottom: 14 }, parts: { gap: 18 } });
const useS = themed((C) => StyleSheet.create({
  small: { fontSize: 28, lineHeight: 34 },
  sets: { flexDirection: 'row' },
  under: { marginTop: 10 },
  beside: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  set: { paddingRight: 3, color: C.faint, fontWeight: '600', fontVariant: ['tabular-nums'] },
  own: { color: C.you },
  won: { color: C.ink },
  tale: { marginTop: 12 },
  close: { marginTop: 6 },
  less: { fontSize: 17, lineHeight: 23 },
  line: { marginTop: 24 },
  tight: { marginTop: 14 },
}));
