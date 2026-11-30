/* The page's ground, as The Tennis Broker's (its Page.js Texture and Echo): a lime light in the top left corner, a
   fresh green one opposite and a spark between them, with fine court lines curving across like a guilloche and a
   racquet's sweep of arcs from the corner, all fading into the plain ground by the first cards, so lists and numbers
   stay calm. Echoed at the page's foot, turned over and fainter, anchored to the screen's foot behind the page.

   - Ground: behind a page's top (absolute, from the screen's top).
   - Echo: behind a page's foot (absolute, at the screen's foot).
   - Edge: drawn again over what scrolls, as iOS draws its scroll edge under its bars: the ground opaque to `depth`
     (where the controls at the top end), fading out over the next 22 points, so what scrolls up never shows through
     the way back or under the Dynamic Island. With `foot`, the same at the page's foot under its button: the page's
     colour and the echo, opaque to `depth` from the foot and fading out above it.
   Drawn with react-native-svg, which every build has; nothing of it takes touches or is read by VoiceOver. */
import React, { useId, useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { BRAND, useColours } from './theme';

const EDGE_FADE = 22;
export const GROUND_H = 470;
const ECHO_OPACITY = 0.33;
const LOOK = {
  light: { lime: 0.6, limeMid: 0.2, green: '#5FB98A', greenAt: 0.28, spark: 0.5, line: 'rgba(47,107,79,0.12)', arc: 'rgba(47,107,79,0.09)' },
  dark: { lime: 0.24, limeMid: 0.07, green: '#2F6B4F', greenAt: 0.5, spark: 0.1, line: 'rgba(215,242,74,0.09)', arc: 'rgba(143,211,174,0.11)' },
};
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };

// The lines, for a width: one family of waves, each shifted a little (a guilloche), and the arcs from the corner.
function groundLines(width) {
  const waves = [];
  for (let i = 0; i < 22; i += 1) {
    const y = 18 + i * 13;
    const amp = 16 + 10 * Math.sin(i * 0.55);
    const ph = i * 0.42;
    let d = '';
    for (let x = -20; x <= width + 20; x += 12) {
      const yy = y + amp * Math.sin(x / 62 + ph) + 8 * Math.sin(x / 23 - ph * 1.7);
      d += `${x === -20 ? 'M' : ' L'}${x} ${yy.toFixed(1)}`;
    }
    waves.push(d);
  }
  const arcs = [];
  for (let k = 0; k < 9; k += 1) {
    const r = 90 + k * 34;
    arcs.push(`M ${width + 40 - r} -10 A ${r} ${r} 0 0 0 ${width + 40} ${r - 10}`);
  }
  return { waves, arcs };
}

// each drawing's own names for its gradients and masks: in a browser every page shares one document
const useSvgIds = () => useId().replace(/[^A-Za-z0-9]/g, '');

/* The drawing itself. edge: drawn over the page at its top, opaque to that depth; foot: the same at its foot (the
   echo's ground on the page's colour, turned over); clear: faded out by transparency rather than into the ground (the
   echo, which lies over the page's foot). */
function Texture({ width, edge = 0, foot = 0, clear = false }) {
  const C = useColours();
  const g = C.dark ? LOOK.dark : LOOK.light;
  const h = GROUND_H;
  const id = `g${useSvgIds()}`;
  const { waves, arcs } = useMemo(() => groundLines(width), [width]);
  const cut = edge || foot;
  const lights = (
    <>
      <Rect x={0} y={0} width={width} height={h} fill={`url(#${id}Green)`} />
      <Rect x={0} y={0} width={width} height={h} fill={`url(#${id}Lime)`} />
      <Rect x={0} y={0} width={width} height={h} fill={`url(#${id}Spark)`} />
      {waves.map((d) => <Path key={d} d={d} stroke={g.line} strokeWidth={0.8} fill="none" />)}
      {arcs.map((d) => <Path key={d} d={d} stroke={g.arc} strokeWidth={0.8} fill="none" />)}
    </>
  );
  const ground = (
    <>
      {cut ? <Rect x={0} y={0} width={width} height={h} fill={C.bg} /> : null}
      {foot ? <G opacity={ECHO_OPACITY}>{lights}</G> : lights}
      {clear || foot ? null : <Rect x={0} y={0} width={width} height={h} fill={`url(#${id}Fade)`} />}
    </>
  );
  const tall = cut ? cut + EDGE_FADE : h;
  const drawing = (
    <Svg pointerEvents="none" width={width} height={tall} style={foot ? null : { position: 'absolute', top: 0, left: 0 }} {...hidden}>
      <Defs>
        <RadialGradient id={`${id}Lime`} cx={40} cy={10} r={300} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={BRAND.lime} stopOpacity={g.lime} />
          <Stop offset="0.55" stopColor={BRAND.lime} stopOpacity={g.limeMid} />
          <Stop offset="1" stopColor={BRAND.lime} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id={`${id}Green`} cx={width - 10} cy={120} r={290} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={g.green} stopOpacity={g.greenAt} />
          <Stop offset="1" stopColor={g.green} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id={`${id}Spark`} cx={width * 0.64} cy={34} r={120} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#EEFF9E" stopOpacity={g.spark} />
          <Stop offset="1" stopColor="#EEFF9E" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id={`${id}Fade`} x1="0" y1="0" x2="0" y2={h} gradientUnits="userSpaceOnUse">
          <Stop offset="0.42" stopColor={C.bg} stopOpacity={0} />
          <Stop offset="1" stopColor={C.bg} stopOpacity={1} />
        </LinearGradient>
        {clear ? (
          <>
            <LinearGradient id={`${id}Clear`} x1="0" y1="0" x2="0" y2={h} gradientUnits="userSpaceOnUse">
              <Stop offset="0.42" stopColor="#FFFFFF" stopOpacity={1} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </LinearGradient>
            <Mask id={`${id}ClearMask`} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={h}>
              <Rect x={0} y={0} width={width} height={h} fill={`url(#${id}Clear)`} />
            </Mask>
          </>
        ) : null}
        {cut ? (
          <>
            <LinearGradient id={`${id}Shade`} x1="0" y1="0" x2="0" y2={tall} gradientUnits="userSpaceOnUse">
              <Stop offset={cut / tall} stopColor="#FFFFFF" stopOpacity={1} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </LinearGradient>
            <Mask id={`${id}Mask`} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={tall}>
              <Rect x={0} y={0} width={width} height={tall} fill={`url(#${id}Shade)`} />
            </Mask>
          </>
        ) : null}
      </Defs>
      {cut ? <G mask={`url(#${id}Mask)`}>{ground}</G> : clear ? <G mask={`url(#${id}ClearMask)`}>{ground}</G> : ground}
    </Svg>
  );
  return foot ? (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: 0, width, height: tall, transform: [{ rotate: '180deg' }] }} {...hidden}>{drawing}</View>
  ) : drawing;
}

// The ground behind a page's top.
export function Ground({ width }) {
  return <Texture width={width} />;
}

// The ground echoed at the page's foot, turned over and fainter, anchored to the screen's foot.
export function Echo({ width }) {
  return (
    <View
      pointerEvents="none"
      {...hidden}
      style={{ position: 'absolute', left: 0, bottom: 0, width, height: GROUND_H, opacity: ECHO_OPACITY, transform: [{ rotate: '180deg' }] }}
    >
      <Texture width={width} clear />
    </View>
  );
}

/* The scroll edge: the ground drawn over what scrolls, opaque to depth and fading out past it (at the top, or with
   foot at the foot). width is the screen's; from and to, the part of it covered (a page's column of cards beside its
   title), drawn as the whole screen's would be there, so it lies exactly over the ground behind. */
export function Edge({ width, depth, foot = false, from = 0, to = width }) {
  if (!(depth > 0) || !(width > 0) || !(to > from)) return null;
  const tall = depth + EDGE_FADE;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: from, width: to - from, height: tall, overflow: 'hidden', ...(foot ? { bottom: 0 } : { top: 0 }) }} {...hidden}>
      <View style={{ position: 'absolute', left: -from, top: 0, width, height: tall }}>
        {foot ? <Texture width={width} foot={depth} /> : <Texture width={width} edge={depth} />}
      </View>
    </View>
  );
}
