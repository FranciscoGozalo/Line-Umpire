/* The silver coin, drawn (src/core/coin.js has how it flies and what it looks like). o: where it is in its flight; from: the
   face it began with; letters: each side's; r: its radius; rise: how far up it goes. Its middle rests on x, y of the page.

   It is drawn again for every frame, so it is two small pictures: what lies on the floor, which stays, and the coin with what trails
   it, which is moved up and down whole. However high it flies, no frame draws more than the coin's own room. */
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
  const [half, above, below, floor] = [r * 1.7, r * 2, r * 3.2, r * 1.1];
  const word = face ? letters[face.side] : '';
  const size = Math.min(78 / CAP, 132 / (widthOf(word) * 104)) / 100;
  const width = Math.max(1.5, r * 0.042);
  const stroke = (l, i) => <Line key={i} x1={l.from[0]} y1={l.from[1]} x2={l.to[0]} y2={l.to[1]} stroke={C.you} strokeWidth={width} strokeLinecap="round" opacity={l.opacity} />;
  return (
    <>
      <View style={{ position: 'absolute', pointerEvents: 'none', left: x - half, top: y + r - floor, width: half * 2, height: floor + r * 0.2 }}>
        <Svg width={half * 2} height={floor + r * 0.2} viewBox={`${-half} ${r - floor} ${half * 2} ${floor + r * 0.2}`}>
          <Ellipse cx={0} cy={all.shadow.y} rx={all.shadow.rx} ry={all.shadow.ry} fill={C.ink} opacity={all.shadow.opacity * (C.dark ? 0.1 : 0.11)} />
          {all.dust.map(stroke)}
        </Svg>
      </View>
      <View style={{ position: 'absolute', pointerEvents: 'none', left: x - half, top: y - above, width: half * 2, height: above + below, transform: [{ translateY: all.y }] }}>
        <Svg width={half * 2} height={above + below} viewBox={`${-half} ${-above} ${half * 2} ${above + below}`}>
          <G transform={`translate(0 ${-all.y})`}>{all.lines.map(stroke)}</G>
          <G transform={`matrix(${1 + 0.05 * all.squash} 0 0 ${1 - 0.07 * all.squash} 0 ${(r - all.y) * 0.07 * all.squash})`}>
            {shapes.map((s, i) => <Path key={i} d={s.d} fill={s.fill || 'none'} stroke={s.stroke || 'none'} strokeWidth={s.width || 0} />)}
            {face ? (
              <G transform={`matrix(${face.matrix.map((n) => n.toFixed(4)).join(' ')})`}>
                <G transform={`scale(${size.toFixed(5)})`}><SvgText x={0} y={CAP / 2} fontSize={100} fontWeight="700" {...FONT} textAnchor="middle" fill={SILVER.ink[face.side]}>{word}</SvgText></G>
              </G>
            ) : null}
          </G>
          {all.glint ? <G transform={`translate(0 ${-all.y})`}><Path d={all.glint} fill={C.dark ? C.ink : C.you} /></G> : null}
        </Svg>
      </View>
    </>
  );
}
