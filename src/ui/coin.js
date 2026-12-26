/* The silver coin, drawn (src/core/coin.js has how it flies and what it looks like). o: where it is in its flight; from: the
   face it began with; letters: each side's; r: its radius; rise: how far up it goes. Its middle rests on x, y of the page. */
import React from 'react';
import { Platform, View } from 'react-native';
import Svg, { Ellipse, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { SILVER, around, drawn } from '../core/coin';
import { widthOf } from './shape';
import { useColours } from './theme';

const CAP = 70.5; // a capital's height, set at 100
const FONT = Platform.OS === 'web' ? { fontFamily: '-apple-system, system-ui, Inter, sans-serif' } : null; // iPhone's own otherwise

export function Coin({ o, from, letters, r, rise, x, y }) {
  const C = useColours();
  const all = around(o, from, r, rise);
  const { shapes, face } = drawn(all.pose, r);
  // the room it moves in, and no more: it is drawn again for every frame
  const [half, above, below] = [r * 1.7, rise + r * 1.5, r * 1.3];
  const word = face ? letters[face.side] : '';
  const size = Math.min(78 / CAP, 132 / (widthOf(word) * 104)) / 100;
  const width = Math.max(1.5, r * 0.042);
  return (
    <View style={{ position: 'absolute', pointerEvents: 'none', left: x - half, top: y - above, width: half * 2, height: above + below }}>
      <Svg width={half * 2} height={above + below} viewBox={`${-half} ${-above} ${half * 2} ${above + below}`}>
        <Ellipse cx={0} cy={all.shadow.y} rx={all.shadow.rx} ry={all.shadow.ry} fill={C.ink} opacity={all.shadow.opacity * (C.dark ? 0.1 : 0.11)} />
        {all.lines.map((l, i) => <Line key={i} x1={l.from[0]} y1={l.from[1]} x2={l.to[0]} y2={l.to[1]} stroke={C.you} strokeWidth={width} strokeLinecap="round" opacity={l.opacity} />)}
        <G transform={`matrix(${1 + 0.05 * all.squash} 0 0 ${1 - 0.07 * all.squash} 0 ${all.y + (r - all.y) * 0.07 * all.squash})`}>
          {shapes.map((s, i) => <Path key={i} d={s.d} fill={s.fill || 'none'} stroke={s.stroke || 'none'} strokeWidth={s.width || 0} />)}
          {face ? (
            <G transform={`matrix(${face.matrix.map((n) => n.toFixed(4)).join(' ')})`}>
              <G transform={`scale(${size.toFixed(5)})`}><SvgText x={0} y={CAP / 2} fontSize={100} fontWeight="700" {...FONT} textAnchor="middle" fill={SILVER.ink[face.side]}>{word}</SvgText></G>
            </G>
          ) : null}
        </G>
        {all.glint ? <Path d={all.glint} fill={C.dark ? C.ink : C.you} /> : null}
      </Svg>
    </View>
  );
}
