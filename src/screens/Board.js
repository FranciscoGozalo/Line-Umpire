/* The match on iPhone: a scoreboard to stand by the net or on a bench, and to give points on. The screen is the court:
   the other side at the top and yours at the foot, or yours on the left when iPhone is on its side; a tap on a side is
   its point. Over the net, the few things that aren't a point. When the match is won, its result. */
import React, { useEffect } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { stayAwake } from '../awake';
import { boardOf, canTakeBack, isOver, resultOf, sideLabels, sideNames } from '../core/match';
import { again, changeSettings, done, point, swapServer, undo, useUmpire } from '../umpire';
import { F, FeatureCard } from '../ui/feature';
import { CallIcon, Chevron, ShareIcon, SpeakerIcon, SwapIcon, TickIcon, UndoIcon } from '../ui/icons';
import { RoundButton, SIZE, Tx } from '../ui/kit';
import { Page, useShape } from '../ui/layout';
import { Ball, ScoreRows } from '../ui/score';
import { BRAND, Scheme } from '../ui/theme';

const INK = { on: BRAND.limeInk, off: '#FFFFFF' };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// The points' size: the same on both sides, from the smaller of the two's rooms.
const bigFor = (w, h) => Math.round(clamp(Math.min(w * 0.46, h * 0.62), 60, 300));

function Half({ match, side, lit, pad, w, h, big, corners }) {
  const b = boardOf(match);
  const name = sideLabels(match.setup)[side];
  const ink = lit ? INK.on : INK.off;
  const small = Math.round(clamp(big * 0.36, 26, 84));
  const points = b.points[side];
  const said = points === 'Ad' ? 'advantage' : points === '' ? '40' : points === '0' && !b.tiebreak ? 'love' : points;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}${b.server === side ? ', serving' : ''}, ${said}${b.games ? `, ${b.games[side]} ${b.games[side] === 1 ? 'game' : 'games'}` : ''}`}
      accessibilityHint={`Gives the point to ${name}.`}
      onPress={() => point(side)}
      style={({ pressed }) => [s.half, corners, { width: w, height: h, paddingTop: pad.top, paddingBottom: pad.bottom, paddingLeft: pad.left, paddingRight: pad.right, backgroundColor: lit ? BRAND.lime : side ? '#1F4D37' : '#285E44', opacity: pressed && !lit ? 0.9 : 1 }]}
    >
      <View style={s.nameRow}>
        {b.server === side ? <Ball size={14} color={lit ? BRAND.limeInk : BRAND.lime} /> : null}
        <Tx style={[s.name, { color: ink, fontSize: clamp(big * 0.2, 22, 38), lineHeight: clamp(big * 0.2, 22, 38) * 1.25 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{name}</Tx>
      </View>
      <View style={s.figures}>
        <View style={s.left}>
          {b.sets.map((x, i) => <Tx key={i} maxFontSizeMultiplier={1} style={[s.figure, { color: ink, opacity: 0.6, fontSize: small * 0.78, lineHeight: small * 1.1, fontWeight: '500' }]}>{x[side]}</Tx>)}
          {b.games ? <Tx maxFontSizeMultiplier={1} style={[s.figure, { color: ink, fontSize: small, lineHeight: small * 1.1 }]}>{b.games[side]}</Tx> : null}
        </View>
        <Tx maxFontSizeMultiplier={1} style={[s.points, { color: lit ? BRAND.limeInk : BRAND.lime, fontSize: big, lineHeight: big * 1.02 }]}>{points}</Tx>
      </View>
    </Pressable>
  );
}

function Won({ match, go }) {
  const r = resultOf(match);
  const b = boardOf(match);
  const typed = b.winner == null ? '' : sideNames(match.setup)[b.winner];
  const title = b.winner == null ? 'Match Ended' : !typed ? (b.winner ? 'They Win' : 'You Win') : `${typed} ${typed.includes(' & ') ? 'Win' : 'Wins'}`;
  const others = [
    r ? { title: 'Share', icon: ShareIcon, onPress: () => Share.share({ message: r.words }).catch(() => {}) } : null,
    canTakeBack(match) ? { title: 'Undo', label: 'Undo the Last Point', icon: UndoIcon, onPress: undo } : null,
  ];
  return (
    <Page title={title} actions={{ main: { title: 'Done', icon: TickIcon, onPress: () => { done(); go('home'); } }, others }}>
      <FeatureCard style={s.card}>
        <Tx style={F.caps}>{b.winner == null ? 'As it stood' : 'Game, set and match'}</Tx>
        <ScoreRows match={match} />
        {r ? <Tx style={F.foot}>{`${r.minutes} ${r.minutes === 1 ? 'minute' : 'minutes'}`}</Tx> : null}
      </FeatureCard>
    </Page>
  );
}

const BAR = 68;
const GAP = 6;

export default function Board({ go }) {
  const { match, settings, caption, lit } = useUmpire();
  const { w, h, inset } = useShape();
  const live = !!match && !isOver(match);
  useEffect(() => {
    stayAwake(live);
    return () => stayAwake(false);
  }, [live]);
  // put away on Apple Watch while it was looked at here
  useEffect(() => { if (!match) go('home'); }, [!match]);
  if (!match) return null;
  if (!live) return <Won match={match} go={go} />;

  const wide = w > h;
  const side = { left: Math.max(20, inset.left + 8), right: Math.max(20, inset.right + 8) };
  const foot = Math.max(12, inset.bottom);
  // the bar over the net, or along the foot of a wide screen, where the Home indicator's room is its own
  const inBar = wide ? { left: side.left, right: side.right, foot: foot - 8 } : { left: side.left - 4, right: side.right - 4, foot: 0 };
  const bar = (
    <View style={[s.bar, { height: BAR + inBar.foot, paddingBottom: inBar.foot, paddingLeft: inBar.left, paddingRight: inBar.right }]}>
      <RoundButton glass label="Back" onPress={() => go('home')}><Chevron color="#FFFFFF" /></RoundButton>
      <RoundButton glass label="Undo the Last Point" onPress={undo} disabled={!canTakeBack(match)}><UndoIcon color="#FFFFFF" /></RoundButton>
      <View style={s.apart} />
      <RoundButton glass label="Say It Again" onPress={again}><CallIcon color="#FFFFFF" /></RoundButton>
      <RoundButton glass label={settings.calls ? 'Turn Calls Off' : 'Turn Calls On'} onPress={() => changeSettings({ calls: !settings.calls })}><SpeakerIcon color={settings.calls ? BRAND.lime : '#FFFFFF'} muted={!settings.calls} /></RoundButton>
      <RoundButton glass label="Change Server" onPress={swapServer}><SwapIcon color="#FFFFFF" /></RoundButton>
      {caption ? (
        // over the controls to its right: the way back and Undo stay, for a point given by mistake
        <View style={[s.captionAt, { left: inBar.left + 2 * SIZE.control + 26, right: inBar.right, bottom: inBar.foot }]} pointerEvents="none">
          <Tx style={s.captionText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>{caption}</Tx>
        </View>
      ) : null}
    </View>
  );
  let court;
  if (wide) {
    const hh = h - (BAR + foot - 8);
    const hw = (w - GAP) / 2;
    const top = Math.max(16, inset.top);
    const big = bigFor(hw - 20 - Math.max(side.left, side.right), hh - top - 14);
    court = (
      <>
        <View style={s.across}>
          <Half match={match} side={0} lit={lit === 0} w={hw} h={hh} big={big} pad={{ top, bottom: 14, left: side.left, right: 20 }} corners={{ borderBottomRightRadius: 18, borderBottomLeftRadius: 18 }} />
          <Half match={match} side={1} lit={lit === 1} w={hw} h={hh} big={big} pad={{ top, bottom: 14, left: 20, right: side.right }} corners={{ borderBottomRightRadius: 18, borderBottomLeftRadius: 18 }} />
        </View>
        {bar}
      </>
    );
  } else {
    // the two sides have the same room for their score, whatever the screen keeps at its top and foot
    const top = Math.max(16, inset.top + 4);
    const room = (h - BAR - top - foot) / 2;
    const big = bigFor(w - side.left - side.right, room - 16);
    court = (
      <>
        <Half match={match} side={1} lit={lit === 1} w={w} h={room + top} big={big} pad={{ ...side, top, bottom: 14 }} corners={{ borderBottomRightRadius: 26, borderBottomLeftRadius: 26 }} />
        {bar}
        <Half match={match} side={0} lit={lit === 0} w={w} h={room + foot} big={big} pad={{ ...side, top: 16, bottom: foot }} corners={{ borderTopRightRadius: 26, borderTopLeftRadius: 26 }} />
      </>
    );
  }
  return (
    <Scheme dark>
      <StatusBar style="light" />
      <View style={s.court}>{court}</View>
    </Scheme>
  );
}

const s = StyleSheet.create({
  court: { flex: 1, backgroundColor: '#0B100D' },
  across: { flexDirection: 'row', gap: GAP },
  half: { overflow: 'hidden', justifyContent: 'space-between' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontWeight: '700', flexShrink: 1 },
  figures: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  left: { flexDirection: 'row', alignItems: 'baseline', gap: 14, paddingBottom: 8 },
  figure: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  points: { fontWeight: '800', letterSpacing: -2, fontVariant: ['tabular-nums'] },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  apart: { flex: 1 },
  captionAt: { position: 'absolute', top: 0, marginVertical: 8, borderRadius: 26, paddingHorizontal: 18, justifyContent: 'center', backgroundColor: BRAND.lime },
  captionText: { color: BRAND.limeInk, fontSize: 24, lineHeight: 30, fontWeight: '700', textAlign: 'center' },
  card: { padding: 20, gap: 12 },
});
