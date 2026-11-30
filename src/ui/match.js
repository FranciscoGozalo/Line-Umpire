/* The match while calling (Calling.js): the score, and a button for each side to give it the point. The side about
   to serve has a small ball beside its name. */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SIZE, Tx } from './kit';
import { BAR_TEXT } from './layout';
import { themed, useType } from './theme';

function Ball() {
  const s = useS();
  return <View style={s.ball} />;
}

/* The two names, the server's with a ball, and the score in one line (score.js scoreLine: the sets, the games, the
   points with the server's first, as the chair calls them). In the bar under the picture it is smaller, and while
   the match is in play the names there are on the point buttons beside it (in the same order, the server's with
   its ball), so under the score it has what it is given instead (under: Calling's last call, which opens it from
   above). */
export function ScoreBlock({ board, bar, under }) {
  const T = useType();
  const s = useS();
  const { names, server, over, winner, line } = board;
  const label = over
    ? `Match over: ${names[winner]} won, ${line}`
    : `Score: ${names[0]} against ${names[1]}, ${line}, ${names[server]} to serve`;
  if (bar && under && !over) {
    // the score read as the block's own; what is under it is a button of its own, so VoiceOver reaches it too
    return (
      <View style={s.blockBar}>
        <Tx
          style={[T.head, T.num]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          maxFontSizeMultiplier={BAR_TEXT}
          accessible
          accessibilityLabel={label}
          accessibilityLiveRegion="polite"
        >
          {line}
        </Tx>
        {under}
      </View>
    );
  }
  const name = (side) => (
    <View style={s.name}>
      {!over && server === side ? <Ball /> : null}
      <Tx style={[T.foot, s.nameText]} numberOfLines={1} maxFontSizeMultiplier={bar ? BAR_TEXT : 1.3}>{names[side]}</Tx>
    </View>
  );
  return (
    <View style={bar ? s.blockBar : s.block} accessible accessibilityLabel={label} accessibilityLiveRegion="polite">
      {over ? (
        <Tx style={[T.foot, s.won]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={bar ? BAR_TEXT : 1.3}>{`Game, set and match: ${names[winner]}`}</Tx>
      ) : (
        <View style={s.names}>
          {name(0)}
          <Tx style={[T.foot, s.v]} maxFontSizeMultiplier={bar ? BAR_TEXT : 1.3}>v</Tx>
          {name(1)}
        </View>
      )}
      <Tx
        style={[bar ? T.head : T.title, T.num]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        maxFontSizeMultiplier={bar ? BAR_TEXT : 1.3}
      >
        {line}
      </Tx>
    </View>
  );
}

// The point to one side: its name on a button, a ball beside it while it serves.
export function PointButton({ name, serving, onPress, disabled, grow }) {
  const s = useS();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Point to ${name}`}
      accessibilityHint={serving ? `${name} is serving` : undefined}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.point, grow ? s.grow : s.snug, { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }]}
    >
      {serving ? <Ball /> : null}
      <Tx style={s.pointText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.1}>{name}</Tx>
    </Pressable>
  );
}

const useS = themed((C) => StyleSheet.create({
  block: { gap: 2 },
  // in the bar the score keeps room for itself before the point buttons have theirs
  blockBar: { flex: 1, minWidth: 176 },
  names: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1, minWidth: 0 },
  nameText: { color: C.dim, flexShrink: 1 },
  v: { color: C.dim },
  won: { color: C.greenInk, fontWeight: '600' },
  ball: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.ball, borderWidth: C.dark && C.onGreen === '#FFFFFF' ? 0 : 1, borderColor: C.ballEdge },
  // a point: the app's green, its name in white, as TTB's buttons with one purpose are
  point: { height: SIZE.control, borderRadius: SIZE.control / 2, backgroundColor: C.green, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 14 },
  snug: { minWidth: 84, maxWidth: 132, flexShrink: 1 },
  grow: { flex: 1, minWidth: 0, paddingHorizontal: 10 },
  pointText: { color: C.onGreen, fontSize: 16, fontWeight: '600', flexShrink: 1 },
}));
