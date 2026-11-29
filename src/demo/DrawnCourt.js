/* The picture the made-up camera sees: a court, its lines and its net, under a plain sky, drawn where the made-up
   camera puts them, so what the umpire follows lines up with what is on screen. */
import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Polygon, Rect } from 'react-native-svg';
import { COURT, STRIPS } from '../core/geometry';
import { boxStyle } from '../ui/layout';
import { demoCamera, demoProject } from './play';

function shapes() {
  const pts = (list) => list.map((X) => { const p = demoProject(X); return `${p.u.toFixed(1)},${p.v.toFixed(1)}`; }).join(' ');
  const L = COURT.halfL;
  const D = COURT.halfD;
  const fence = L + 6.5;
  const post = 6.4;
  // where the ground meets the sky: a point far away on the ground, straight ahead
  const horizon = demoProject([0, 4000, 0]).v;
  const out = [];
  out.push({ fence: true, points: pts([[-30, fence, 0], [30, fence, 0], [30, fence, 3.2], [-30, fence, 3.2]]), fill: '#1F3B2C' });
  out.push({ points: pts([[-D, L, 0], [D, L, 0], [D, -L, 0], [-D, -L, 0]]), fill: '#3A6EA8' });
  for (const [x0, x1, y0, y1] of STRIPS) out.push({ points: pts([[x0, y1, 0], [x1, y1, 0], [x1, y0, 0], [x0, y0, 0]]), fill: '#F4F6F2' });
  out.push({ points: pts([[-post, 0, 0], [post, 0, 0], [post, 0, COURT.netP], [0, 0, COURT.netC], [-post, 0, COURT.netP]]), fill: '#0B1410', opacity: 0.42 });
  out.push({ points: pts([[-post, 0, COURT.netP - 0.06], [0, 0, COURT.netC - 0.06], [post, 0, COURT.netP - 0.06], [post, 0, COURT.netP], [0, 0, COURT.netC], [-post, 0, COURT.netP]]), fill: '#FFFFFF' });
  for (const x of [-post, post]) out.push({ points: pts([[x - 0.05, 0, 0], [x + 0.05, 0, 0], [x + 0.05, 0, COURT.netP + 0.03], [x - 0.05, 0, COURT.netP + 0.03]]), fill: '#1B1B1B' });
  return { horizon, out };
}

export default function DrawnCourt({ box }) {
  const { horizon, out } = useMemo(shapes, []);
  const { W, H } = demoCamera;
  return (
    <View style={[boxStyle(box), { overflow: 'hidden', backgroundColor: '#000' }]} accessible accessibilityLabel="A drawing of a tennis court, seen from the back fence">
      <Svg width={box.w} height={box.h} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
        <Rect x={0} y={0} width={W} height={H} fill="#A9C6DF" />
        <Rect x={0} y={horizon} width={W} height={Math.max(0, H - horizon)} fill="#2E6A57" />
        {out.map((s, i) => <Polygon key={i} points={s.points} fill={s.fill} fillOpacity={s.opacity == null ? 1 : s.opacity} />)}
      </Svg>
    </View>
  );
}
