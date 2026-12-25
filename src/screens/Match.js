/* A match once it is over. What happened: who won, the sets, a sentence, and the whole of it as one line, point by point.
   Then the numbers that tell it, the rest of them a page away; and its reel. On an open iPhone Duo the first is one half and
   the second the other. */
import React from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { resultOf, sideLabels, stateOf } from '../core/match';
import { rowsOf, serveRows, statsOf, taleOf } from '../core/stats';
import { useUmpire } from '../umpire';
import { Flow } from '../ui/flow';
import { ShareIcon } from '../ui/icons';
import { Compared, Go, Round, Row, Rows, Rule, Tx } from '../ui/kit';
import { Page, useShape, Wide } from '../ui/page';
import { LINE } from '../ui/shape';
import { themed, useType } from '../ui/theme';
import { dayOf } from '../when';

const wonBy = (names, side) => (side == null ? `${names[0]} v ${names[1]}` : `${{ You: 'You', Us: 'You', Them: 'They' }[names[side]] || names[side]} won`);

// The sets, yours first and in your colour.
export function Sets({ sets, size = 44, style }) {
  const s = useS();
  return (
    <View style={[s.sets, { gap: size * 0.36 }, style]}>
      {sets.map((g, i) => (
        <Tx key={i} maxFontSizeMultiplier={1.1} numberOfLines={1} style={[s.set, { fontSize: size, lineHeight: Math.round(size * LINE), marginVertical: Math.round(size * (1.14 - LINE) / 2), letterSpacing: -size * 0.045 }]}><Tx style={s.own}>{g[0]}</Tx>{`–${g[1]}`}</Tx>
      ))}
    </View>
  );
}

/* What happened. h: the room for it and its line together, where that is all there is (above the fold); beside: the sets
   stand beside the name. */
export function Story({ match, stats, h, beside, small, line = true }) {
  const T = useType();
  const s = useS();
  const { sets } = resultOf(match);
  const names = sideLabels(match.setup);
  const winner = stateOf(match).winner;
  const three = sets.length > 2;
  const title = <Tx style={[T.title, small && s.small, beside && { flex: 1 }]} accessibilityRole="header">{wonBy(names, winner)}</Tx>;
  return (
    <View>
      {beside ? <View style={s.beside}>{title}<Sets sets={sets} size={36} /></View> : <>{title}<Sets sets={sets} size={small ? 34 : three ? 42 : 50} style={s.under} /></>}
      <Tx style={[T.say, beside ? s.close : s.tale, small && s.less]}>{taleOf(match, stats)}</Tx>
      {line ? <Wide style={beside ? s.tight : s.line}>{(w) => <Flow match={match} stats={stats} w={w} h={h || 250} />}</Wide> : null}
    </View>
  );
}

// The numbers that tell it, `most` of them, and the way to all of them.
export function Telling({ match, stats, most = 3, first = true, tight, onAll }) {
  const rows = rowsOf(stats);
  const serve = serveRows(stats);
  const names = sideLabels(match.setup);
  const all = [...rows.filter((r) => r.title !== 'Points Won on Serve'), ...(serve.length ? [serve[3], ...serve.slice(0, 3)] : []), ...rows.filter((r) => r.title === 'Points Won on Serve')].slice(0, most);
  return (
    <View>
      {all.map((r, i) => <React.Fragment key={r.title}>{i || first ? <Rule /> : null}<Compared {...r} names={names} tight={tight} /></React.Fragment>)}
      <Rows><Row title="Every Number" opens onPress={onAll} /></Rows>
    </View>
  );
}

export default function Match({ go, back, id }) {
  const { matches } = useUmpire();
  const { kind, w, h, mid, pad } = useShape();
  const match = matches.find((m) => m.id === id);
  if (!match) return null;
  const stats = statsOf(match);
  const over = kind === 'tall';
  const low = kind === 'low';
  const open = kind === 'open';
  const most = open ? Math.max(3, Math.min(6, Math.floor((h - pad.t - pad.b - 150) / 69))) : over ? Math.max(3, Math.min(4, Math.floor((h - mid - pad.b - 140) / 69))) : 3;
  const line = (
    <Wide key="line" style={s.first}>{(w) => <Flow match={match} stats={stats} w={w} h={226} />}</Wide>
  );
  return (
    <Page
      onBack={back}
      bar={dayOf(id)}
      actions={<Round icon={ShareIcon} label="Share the Score" onPress={() => Share.share({ message: resultOf(match).words }).catch(() => {})} />}
      left={<Story match={match} stats={stats} small={low} line={!low} beside={over} h={open ? Math.max(230, Math.min(330, h - pad.t - pad.b - 250)) : over ? mid - pad.t - 60 - 118 : 262} />}
      right={<View style={over || open || low ? null : s.up}>{low ? line : null}<Telling match={match} stats={stats} most={most} first={!open && !over} tight={low && w < 760} onAll={() => go('numbers', id)} /></View>}
      over
      foot={<Go title="Make the Reel" onPress={() => go('reel', id)} />}
    />
  );
}

const s = StyleSheet.create({ up: { marginTop: -10 }, first: { marginBottom: 18 } });
const useS = themed((C) => StyleSheet.create({
  small: { fontSize: 28, lineHeight: 34 },
  sets: { flexDirection: 'row' },
  under: { marginTop: 10 },
  beside: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  set: { paddingRight: 3, color: C.faint, fontWeight: '600', fontVariant: ['tabular-nums'] },
  own: { color: C.you },
  tale: { marginTop: 12 },
  close: { marginTop: 6 },
  less: { fontSize: 17, lineHeight: 23 },
  line: { marginTop: 24 },
  tight: { marginTop: 14 },
}));
