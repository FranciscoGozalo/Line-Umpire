/* The scoreboard: iPhone out on the bench or by the net post, showing the match the Watch is keeping. It is only looked
   at (Francisco, 24 December 2026: "The phone can be used as a tiny scoreboard instead"): two rows, as on a court's own
   board, with nothing to tap by mistake but the way out and the sound. While it is on, with its sound, the calls come from
   here. On its side the rows have the figures beside the names; upright, below them. In a pair, whoever serves is bright
   and their partner isn't; under the rows is what was just called, else what the next point is. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { stayAwake } from '../awake';
import { boardOf, formatWords, isOver, serverOf, sideLabels, stateOf } from '../core/match';
import { isDecider } from '../core/score';
import { scoreboard, setSound, useUmpire } from '../umpire';
import { CloseIcon, SpeakerIcon } from '../ui/icons';
import { RoundButton, SIZE, Tx } from '../ui/kit';
import { useShape } from '../ui/layout';
import { Ball } from '../ui/score';
import { BRAND, Scheme } from '../ui/theme';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const said = (b, side) => (b.points[side] === 'Ad' ? 'advantage' : b.points[side] === '' ? '40' : b.points[side] === '0' && !b.tiebreak ? 'love' : b.points[side]);

// serves: in doubles, which of this side's two is serving (0 or 1), or null
function Row({ b, side, name, serves, big, wide, last }) {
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
  const two = serves == null ? null : name.split(' & ');
  const text = { color: b.over && !won ? DIM : '#FFFFFF', fontWeight: '700', fontSize: size, lineHeight: size * 1.28 };
  const fitted = { maxFontSizeMultiplier: 1, numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.5 };
  const as = (i) => (i === serves ? null : s.partner);
  const ball = !b.over && b.server === side ? <Ball size={Math.round(big * 0.15)} /> : null;
  const label = (
    <View style={[s.name, wide && s.nameWide]}>
      <View style={[{ width: big * 0.24 }, pair && two && { height: size * 2.56, paddingTop: size * (0.64 + 1.28 * serves) - big * 0.075 }]}>{ball}</View>
      <View style={{ flexShrink: 1 }}>
        {two && !pair ? <Tx {...fitted} style={text}><Tx style={as(0)}>{two[0]}</Tx>{'\u2002'}<Tx style={as(1)}>{two[1]}</Tx></Tx>
          : (pair ? two || name.split(/(?<=&) /) : [name]).map((words, i) => <Tx key={i} {...fitted} style={[text, two && as(i)]}>{words}</Tx>)}
      </View>
    </View>
  );
  return (
    <View
      accessible
      accessibilityLabel={`${name}${b.server === side && !b.over ? `, ${two ? `${two[serves]} ` : ''}serving` : ''}. ${b.over ? '' : `${said(b, side)}. `}${b.games ? `Games ${b.games[side]}. ` : ''}${b.sets.length ? `Sets ${b.sets.map((x) => x[side]).join(', ')}` : ''}`}
      style={[wide ? s.rowWide : s.row, !last && s.rule, { paddingVertical: big * (wide ? 0.1 : 0.16) }]}
    >
      {label}
      {figures}
    </View>
  );
}

const DIM = 'rgba(255,255,255,0.55)';

// "Change of ends 1:24", drawn again each second while it lasts.
function useRest(rest) {
  const left = rest ? Math.ceil((rest.until - Date.now()) / 1000) : 0;
  const [, tick] = useState(0);
  useEffect(() => {
    if (left <= 0) return undefined;
    const next = setTimeout(() => tick((n) => n + 1), Math.max(50, rest.until - Date.now() - (left - 1) * 1000));
    return () => clearTimeout(next);
  });
  return left > 0 ? `${rest.set ? 'Set break' : 'Change of ends'} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : null;
}

export default function Board({ go }) {
  const { match, caption, sound, rest } = useUmpire();
  const { w, h, inset } = useShape();
  const live = !!match && !isOver(match);
  useEffect(() => {
    stayAwake(true);
    scoreboard(true);
    return () => { stayAwake(false); scoreboard(false); };
  }, []);
  // put away on the Watch
  useEffect(() => { if (!match) go('home'); }, [!match]);
  const resting = useRest(live ? rest : null);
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
  const state = stateOf(match);
  const serves = live ? serverOf(match) : null;
  const next = b.tiebreak === 'match' ? 'Match tie-break' : b.tiebreak ? 'Tie-break' : isDecider(state) ? 'Sudden-death deuce' : null;
  const foot = !live ? 'Game, set and match' : caption || resting || next || (serves == null ? formatWords(match.setup.format) : `${match.setup.players[b.server][serves]} to serve`);
  const row = (side) => ({ b, side, name: names[side], serves: b.server === side ? serves : null, big, wide });
  return (
    <Scheme dark>
      <StatusBar style="light" hidden={wide} />
      <View style={[s.page, { paddingTop: pad.top, paddingBottom: pad.bottom, paddingLeft: pad.left, paddingRight: pad.right }]}>
        <View style={s.bar}>
          <RoundButton glass label="Close the Scoreboard" onPress={() => go('home')}><CloseIcon color="#FFFFFF" /></RoundButton>
          <RoundButton glass label={sound ? 'Turn iPhone’s Calls Off' : 'Turn iPhone’s Calls On'} onPress={() => setSound(!sound)}><SpeakerIcon color={sound ? BRAND.lime : '#FFFFFF'} muted={!sound} /></RoundButton>
        </View>
        <View style={s.board}>
          <Row {...row(1)} />
          <Row {...row(0)} last />
          <View style={{ minHeight: big * 0.5, justifyContent: 'flex-end' }}>
            <Tx maxFontSizeMultiplier={1.2} style={[s.foot, foot === resting && s.timed, { fontSize: footSize, lineHeight: footSize * 1.3, color: caption && live ? BRAND.lime : DIM }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{foot}</Tx>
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
  partner: { color: 'rgba(255,255,255,0.5)', fontWeight: '500' },
  foot: { fontWeight: '600', textAlign: 'center' },
  timed: { fontVariant: ['tabular-nums'] },
});
