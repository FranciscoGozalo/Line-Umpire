/* The page's ground, as The Tennis Broker's quality has it (its Page.js Texture and Echo): soft lights in the top
   corners and a spark between them, with a fine motif across them, all fading into the plain ground by the first
   cards, so lists and numbers stay calm. Echoed at the page's foot, turned over and fainter, anchored to the screen's
   foot behind the page. The lights and the motif are the look's (ui/looks.js ground):
   - waves: the shipped look's, TTB's fine court lines curving across like a guilloche and a racquet's sweep of arcs.
   - fence: the court as the phone on the fence sees it, its lines converging.
   - scale: a measuring scale down each side, in points as a ruler's millimetres, over a fine grid.
   - flight: a ball's flights seen from the side, the ball strobed along each as the camera sees it frame by frame,
     and its mark where it bounced.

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
import { LOOK, useColours } from './theme';

const EDGE_FADE = 22;
export const GROUND_H = 470;
const ECHO_OPACITY = 0.33;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };
const f1 = (n) => n.toFixed(1);

// waves: one family of waves, each shifted a little (a guilloche), and the arcs from the corner
function waves(width) {
  const out = [];
  for (let i = 0; i < 22; i += 1) {
    const y = 18 + i * 13;
    const amp = 16 + 10 * Math.sin(i * 0.55);
    const ph = i * 0.42;
    let d = '';
    for (let x = -20; x <= width + 20; x += 12) {
      const yy = y + amp * Math.sin(x / 62 + ph) + 8 * Math.sin(x / 23 - ph * 1.7);
      d += `${x === -20 ? 'M' : ' L'}${x} ${yy.toFixed(1)}`;
    }
    out.push({ d, kind: 'line' });
  }
  for (let k = 0; k < 9; k += 1) {
    const r = 90 + k * 34;
    out.push({ d: `M ${width + 40 - r} -10 A ${r} ${r} 0 0 0 ${width + 40} ${r - 10}`, kind: 'arc' });
  }
  return out;
}

/* fence: the court as the phone on the back fence sees it, its lines converging: the far baseline near the top, the
   net across the title and the near baseline low, where the ground has faded; its sidelines run on, faintly, towards
   where they meet. On a phone the near corners just reach the screen's edges; wider, the court keeps its size. */
function fence(width) {
  const out = [];
  const cx = width / 2;
  // a camera above the middle of the back fence: points across (x) and along (y, from the near baseline), in metres
  const f = 415.7;
  const fH = 4082;
  const hz = -85.4;
  const back = 8.77;
  const P = (x, y) => { const z = y + back; return [cx + (f * x) / z, hz + fH / z]; };
  const seg = (a, b) => `M${f1(a[0])} ${f1(a[1])} L${f1(b[0])} ${f1(b[1])}`;
  const L = 23.77;
  const net = L / 2;
  const D = 5.485;
  const S = 4.115;
  const lines = [
    [[-D, 0], [D, 0]], [[-D, L], [D, L]],
    [[-D, 0], [-D, L]], [[D, 0], [D, L]],
    [[-S, 0], [-S, L]], [[S, 0], [S, L]],
    [[-S, net - 6.4], [S, net - 6.4]], [[-S, net + 6.4], [S, net + 6.4]],
    [[0, net - 6.4], [0, net + 6.4]],
  ];
  for (const [a, b] of lines) out.push({ d: seg(P(a[0], a[1]), P(b[0], b[1])), kind: 'line', width: 1.1 });
  // the net, a band from post to post
  out.push({ d: `${seg(P(-6.4, net), P(6.4, net))} ${seg(P(-6.4, net + 0.25), P(6.4, net + 0.25))}`, kind: 'line', width: 1.1 });
  // the sidelines and the centre mark run on past the far baseline, and the near baseline out to the edges
  for (const x of [-D, -S, S, D]) out.push({ d: seg(P(x, L), P(x, L + 60)), kind: 'arc', width: 1 });
  out.push({ d: seg(P(-40, 0), P(40, 0)), kind: 'arc', width: 1 });
  out.push({ d: seg(P(-40, L), P(40, L)), kind: 'arc', width: 1 });
  for (const x of [-D, D]) out.push({ d: seg(P(x, 0), P(x * 3, -6)), kind: 'arc', width: 1 });
  return out;
}

/* scale: a ruler down each side, a tick every 6 points, longer at every fifth and tenth, over a fine grid of 12
   points with every fifth line drawn again. */
function scale(width) {
  const out = [];
  const h = 470;
  let grid = '';
  for (let x = 6; x <= width; x += 12) grid += `M${x} 0 V${h} `;
  for (let y = 6; y <= h; y += 12) grid += `M0 ${y} H${width} `;
  out.push({ d: grid, kind: 'arc', width: 0.5 });
  let major = '';
  for (let x = 6; x <= width; x += 60) major += `M${x} 0 V${h} `;
  for (let y = 6; y <= h; y += 60) major += `M0 ${y} H${width} `;
  out.push({ d: major, kind: 'arc', width: 0.9 });
  let ticks = '';
  for (let i = 0, y = 6; y <= h; i += 1, y += 6) {
    const len = i % 10 === 0 ? 13 : i % 5 === 0 ? 8.5 : 4.5;
    ticks += `M0 ${y} H${len} M${width} ${y} H${width - len} `;
  }
  out.push({ d: ticks, kind: 'line', width: 0.9 });
  out.push({ d: `M0.5 0 V${h} M${width - 0.5} 0 V${h}`, kind: 'line', width: 0.9 });
  return out;
}

/* flight: three flights seen from the side, each a parabola to its bounce and a lower one after it; the ball strobed
   along it at equal steps across (as frames at a steady speed), and its mark where it bounced. */
function flight(width) {
  const out = [];
  const w = width;
  const flights = [
    // [vertex x, vertex y, bounce x, ground y, second vertex x, second vertex y, direction]
    [0.18 * w, 58, 0.5 * w, 238, 0.74 * w, 150, 1],
    [0.8 * w, 186, 0.42 * w, 346, 0.16 * w, 280, -1],
    [0.55 * w, 8, 0.9 * w, 128, 1.06 * w, 84, 1],
  ];
  for (const [vx, vy, bx, gy, v2x, v2y, dir] of flights) {
    const k1 = (gy - vy) / ((bx - vx) ** 2);
    const k2 = (gy - v2y) / ((bx - v2x) ** 2);
    const y1 = (x) => vy + k1 * (x - vx) ** 2;
    const y2 = (x) => v2y + k2 * (x - v2x) ** 2;
    const from = dir > 0 ? -30 : w + 30;
    const to = dir > 0 ? w + 30 : -30;
    let d = '';
    let dots = '';
    const steps = 48;
    for (let i = 0; i <= steps; i += 1) {
      const x = from + ((bx - from) * i) / steps;
      d += `${i ? ' L' : 'M'}${f1(x)} ${f1(y1(x))}`;
    }
    for (let i = 1; i <= steps; i += 1) {
      const x = bx + ((to - bx) * i) / steps;
      const y = y2(x);
      if (y > gy + 40) break;
      d += ` L${f1(x)} ${f1(y)}`;
    }
    out.push({ d, kind: 'line', width: 0.9 });
    const r = 1.5;
    const dot = (x, y) => `M${f1(x - r)} ${f1(y)} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 `;
    for (let x = bx - dir * 16; dir > 0 ? x > from : x < from; x -= dir * 16) dots += dot(x, y1(x));
    for (let x = bx + dir * 13; dir > 0 ? x < to : x > to; x += dir * 13) { const y = y2(x); if (y > gy + 40) break; dots += dot(x, y); }
    out.push({ d: dots, kind: 'arc', fill: true });
    out.push({ d: `M${f1(bx - 7)} ${gy + 1} a7 2.4 0 1 0 14 0 a7 2.4 0 1 0 -14 0`, kind: 'arc', width: 1 });
  }
  return out;
}

const MOTIFS = { waves, fence, scale, flight };
const motifOf = (width) => (MOTIFS[LOOK.ground.motif] || waves)(width);

// each drawing's own names for its gradients and masks: in a browser every page shares one document
const useSvgIds = () => useId().replace(/[^A-Za-z0-9]/g, '');

/* The drawing itself. edge: drawn over the page at its top, opaque to that depth; foot: the same at its foot (the
   echo's ground on the page's colour, turned over); clear: faded out by transparency rather than into the ground (the
   echo, which lies over the page's foot). */
function Texture({ width, edge = 0, foot = 0, clear = false }) {
  const C = useColours();
  const g = C.dark ? LOOK.ground.dark : LOOK.ground.light;
  const h = GROUND_H;
  const id = `g${useSvgIds()}`;
  const marks = useMemo(() => motifOf(width), [width]);
  const cut = edge || foot;
  const lights = (
    <>
      {g.lights.map((l, i) => <Rect key={`l${i}`} x={0} y={0} width={width} height={h} fill={`url(#${id}L${i})`} />)}
      {marks.map((m, i) => (m.fill
        ? <Path key={`m${i}`} d={m.d} fill={g[m.kind]} />
        : <Path key={`m${i}`} d={m.d} stroke={g[m.kind]} strokeWidth={m.width || 0.8} fill="none" />))}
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
        {g.lights.map((l, i) => (
          <RadialGradient key={`l${i}`} id={`${id}L${i}`} cx={l.fx * width + l.dx} cy={l.y} r={l.r} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={l.colour} stopOpacity={l.opacity} />
            {l.mid != null ? <Stop offset="0.55" stopColor={l.colour} stopOpacity={l.mid} /> : null}
            <Stop offset="1" stopColor={l.colour} stopOpacity={0} />
          </RadialGradient>
        ))}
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
