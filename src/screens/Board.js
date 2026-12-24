/* The scoreboard: iPhone out on the bench or by the net post, showing the match the Watch is keeping. It is only looked
   at (Francisco, 24 December 2026: "The phone can be used as a tiny scoreboard instead"): two rows, as on a court's own
   board, with nothing to tap by mistake but the way out and the sound. While it is on, with its sound, the calls come from
   here. On its side the rows have the figures beside the names; upright, below them. */
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { stayAwake } from '../awake';
import { boardOf, formatWords, isOver, sideLabels } from '../core/match';
import { scoreboard, setSound, useUmpire } from '../umpire';
import { CloseIcon, SpeakerIcon } from '../ui/icons';
import { RoundButton, SIZE, Tx } from '../ui/kit';
import { useShape } from '../ui/layout';
import { Ball } from '../ui/score';
import { BRAND, Scheme } from '../ui/theme';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const said = (b, side) => (b.points[side] === 'Ad' ? 'advantage' : b.points[side] === '' ? '40' : b.points[side] === '0' && !b.tiebreak ? 'love' : b.points[side]);

function Row({ b, side, name, big, wide, last }) {
  const cell = big * 0.74;
  const won = b.over && b.winner === side;
  const figures = (
    <View style={s.figures}>
      {b.sets.map((x, i) => <Tx key={i} maxFontSizeMultiplier={1} style={[s.figure, { width: cell * 0.8, fontSize: big * 0.62, lineHeight: big * 1.1, color: b.over ? (won ? '#FFFFFF' : DIM) : DIM }]}>{x[side]}</Tx>)}
      {b.games ? <Tx maxFontSizeMultiplier={1} style={[s.figure, { width: cell, fontSize: big * 0.86, lineHeight: big * 1.1, color: '#FFFFFF', fontWeight: '600' }]}>{b.games[side]}</Tx> : null}
      {b.over ? null : (
        <View style={{ width: big * 1.5 }}>
          <Tx maxFontSizeMultiplier={1} style={[s.points, { fontSize: big, lineHeight: big * 1.1 }]}>{b.points[side]}</Tx>
        </View>
      )}
    </View>
  );
  // a pair beside the figures has a line each, so both can be read from the court
  const pair = wide && name.includes(' & ');
  const size = big * (pair ? 0.33 : wide ? 0.42 : 0.3);
  const label = (
    <View style={[s.name, wide && s.nameWide]}>
      <View style={{ width: big * 0.24 }}>{!b.over && b.server === side ? <Ball size={Math.round(big * 0.15)} /> : null}</View>
      <View style={{ flexShrink: 1 }}>
        {(pair ? name.split(/(?<=&) /) : [name]).map((words) => (
          <Tx key={words} maxFontSizeMultiplier={1} style={{ color: b.over && !won ? DIM : '#FFFFFF', fontWeight: '700', fontSize: size, lineHeight: size * 1.28 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>{words}</Tx>
        ))}
      </View>
    </View>
  );
  return (
    <View
      accessible
      accessibilityLabel={`${name}${b.server === side && !b.over ? ', serving' : ''}. ${b.over ? '' : `${said(b, side)}. `}${b.games ? `Games ${b.games[side]}. ` : ''}${b.sets.length ? `Sets ${b.sets.map((x) => x[side]).join(', ')}` : ''}`}
      style={[wide ? s.rowWide : s.row, !last && s.rule, { paddingVertical: big * (wide ? 0.1 : 0.16) }]}
    >
      {label}
      {figures}
    </View>
  );
}

const DIM = 'rgba(255,255,255,0.55)';

export default function Board({ go }) {
  const { match, caption, sound } = useUmpire();
  const { w, h, inset } = useShape();
  const live = !!match && !isOver(match);
  useEffect(() => {
    stayAwake(true);
    scoreboard(true);
    return () => { stayAwake(false); scoreboard(false); };
  }, []);
  // put away on the Watch
  useEffect(() => { if (!match) go('home'); }, [!match]);
  if (!match) return null;

  const b = boardOf(match);
  const names = sideLabels(match.setup);
  const wide = w > h;
  const pad = { left: Math.max(20, inset.left + 8), right: Math.max(20, inset.right + 8), top: Math.max(14, inset.top), bottom: Math.max(14, inset.bottom) };
  const across = w - pad.left - pad.right;
  const down = h - pad.top - pad.bottom - SIZE.control;
  // as large as the room lets the figures be: every set, the games and the points in a row
  const columns = b.sets.length * 0.6 + (b.games ? 0.74 : 0) + (b.over ? 0 : 1.5);
  const big = Math.round(wide ? clamp(Math.min(across / (columns + 1.9), down / 3.1), 56, 210) : clamp(Math.min(across / (columns + 0.1), down / 4.6), 56, 170));
  // what has just been called stands out; what kind of match it is doesn't
  const footSize = caption && live ? clamp(big * 0.26, 20, 38) : clamp(big * 0.17, 15, 24);
  const foot = !live ? 'Game, set and match' : caption || (b.tiebreak === 'match' ? 'Match tie-break' : b.tiebreak ? 'Tie-break' : formatWords(match.setup.format));
  return (
    <Scheme dark>
      <StatusBar style="light" hidden={wide} />
      <View style={[s.page, { paddingTop: pad.top, paddingBottom: pad.bottom, paddingLeft: pad.left, paddingRight: pad.right }]}>
        <View style={s.bar}>
          <RoundButton glass label="Close the Scoreboard" onPress={() => go('home')}><CloseIcon color="#FFFFFF" /></RoundButton>
          <RoundButton glass label={sound ? 'Turn iPhone’s Calls Off' : 'Turn iPhone’s Calls On'} onPress={() => setSound(!sound)}><SpeakerIcon color={sound ? BRAND.lime : '#FFFFFF'} muted={!sound} /></RoundButton>
        </View>
        <View style={s.board}>
          <Row b={b} side={1} name={names[1]} big={big} wide={wide} />
          <Row b={b} side={0} name={names[0]} big={big} wide={wide} last />
          <View style={{ minHeight: big * 0.5, justifyContent: 'flex-end' }}>
            <Tx maxFontSizeMultiplier={1.2} style={[s.foot, { fontSize: footSize, lineHeight: footSize * 1.3, color: caption && live ? BRAND.lime : DIM }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{foot}</Tx>
          </View>
        </View>
      </View>
    </Scheme>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0B100D' },
  bar: { flexDirection: 'row', justifyContent: 'space-between', height: SIZE.control },
  board: { flex: 1, justifyContent: 'center' },
  row: { gap: 2 },
  rowWide: { flexDirection: 'row', alignItems: 'center' },
  rule: { borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.16)' },
  name: { flexDirection: 'row', alignItems: 'center' },
  nameWide: { flex: 1, paddingRight: 12 },
  figures: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  figure: { fontVariant: ['tabular-nums'], textAlign: 'center', fontWeight: '500' },
  points: { color: BRAND.lime, fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'right', letterSpacing: -1 },
  foot: { fontWeight: '600', textAlign: 'center' },
});
