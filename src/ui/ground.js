/* The ground every page lies on: plain, with a lime light in its top right corner, a green one at the bottom left and a
   lime one beside it, and over them the fine lines of a ball's seam, sweeping across the top and echoed at the foot
   (core/ground.js). And Fade, the ground itself drawn over a page's top or foot, for what scrolls under the glass there to
   go away rather than run into it. */
import React, { memo, useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, Ellipse, G, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { boxOf, echoOf, groundLines, linePath } from '../core/ground';
import { useColours } from './theme';

const hidden = { pointerEvents: 'none', accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };
// in a browser every drawing shares one document
const useName = () => useId().replace(/[^A-Za-z0-9]/g, '');

// at a corner, how far across and down: [cx, cy, rx, ry] of the screen's own width and height
const LIGHTS = [[1.04, -0.04, 0.72, 0.46], [-0.08, 1.04, 0.82, 0.44], [0.78, 1.06, 0.54, 0.26]];
function Lights({ id, w, h }) {
  if (useColours().plain) return null;
  return LIGHTS.map(([cx, cy, rx, ry], i) => <Ellipse key={i} cx={w * cx} cy={h * cy} rx={w * rx} ry={h * ry} fill={`url(#${id}${i})`} />);
}

/* The lines for a screen, worked out once for each size: [{ d, strength, box }], the top's and then the echo's. */
const worked = new Map();
function linesOn(w, h) {
  const key = `${w}x${h}`;
  if (!worked.has(key)) {
    const top = groundLines(w, h);
    worked.set(key, [...top, ...echoOf(top, w, h)].map((l) => ({ d: linePath(l.points), strength: l.strength, box: boxOf(l.points) })));
    if (worked.size > 12) worked.delete(worked.keys().next().value);
  }
  return worked.get(key);
}
const WIDE = 0.8; // a line's width, in points
/* within: [left, top, right, bottom] of the screen, where only part of the ground is drawn. */
function Lines({ w, h, within }) {
  const C = useColours();
  if (C.plain || !C.lines) return null;
  const [colour, strength] = C.lines;
  return linesOn(w, h).map((l, i) => (within && (l.box[2] < within[0] || l.box[0] > within[2] || l.box[3] < within[1] || l.box[1] > within[3]) ? null
    : <Path key={i} d={l.d} stroke={colour} strokeOpacity={strength * l.strength} strokeWidth={WIDE} fill="none" />));
}
const glows = (id, C) => C.lights.map(([colour, at], i) => (
  <RadialGradient key={i} id={`${id}${i}`} cx="50%" cy="50%" rx="50%" ry="50%">
    <Stop offset="0" stopColor={colour} stopOpacity={at} />
    <Stop offset="0.5" stopColor={colour} stopOpacity={at * 0.42} />
    <Stop offset="1" stopColor={colour} stopOpacity={0} />
  </RadialGradient>
));

export const Ground = memo(function Ground({ w, h, calm }) {
  const C = useColours();
  const id = useName();
  if (!(w > 0 && h > 0)) return null;
  return (
    <View {...hidden} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, opacity: calm ? 0.6 : 1 }}>
      <Svg width={w} height={h}>
        <Defs>{glows(id, C)}</Defs>
        <Lights id={id} w={w} h={h} />
        <Lines w={w} h={h} />
      </Svg>
    </View>
  );
});

/* screen: { w, h }, and box: where on it this lies, so that its lights are the ground's own. solid: how much of its height,
   from the screen's edge in, is whole. */
export const Fade = memo(function Fade({ screen, box, foot, solid = 0.5 }) {
  const C = useColours();
  const id = useName();
  const { left, top, width: w, height: h } = box;
  if (!(w > 0 && h > 0)) return null;
  return (
    <View {...hidden} style={{ width: w, height: h }}>
      <Svg width={w} height={h}>
        <Defs>
          {glows(id, C)}
          <LinearGradient id={`${id}g`} x1="0" y1={foot ? h : 0} x2="0" y2={foot ? 0 : h} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={1} />
            <Stop offset={solid} stopColor="#FFFFFF" stopOpacity={1} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
          <Mask id={`${id}m`} x="0" y="0" width={w} height={h} maskUnits="userSpaceOnUse"><Rect x={0} y={0} width={w} height={h} fill={`url(#${id}g)`} /></Mask>
        </Defs>
        <G mask={`url(#${id}m)`}>
          <Rect x={0} y={0} width={w} height={h} fill={C.bg} />
          <G transform={`translate(${-left} ${-top})`}>
            <Lights id={id} w={screen.w} h={screen.h} />
            <Lines w={screen.w} h={screen.h} within={[left, top, left + w, top + h]} />
          </G>
        </G>
      </Svg>
    </View>
  );
}, (a, b) => a.screen === b.screen && a.foot === b.foot && a.solid === b.solid && ['left', 'top', 'width', 'height'].every((k) => a.box[k] === b.box[k]));
