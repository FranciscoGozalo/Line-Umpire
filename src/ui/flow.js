/* The line of a match, point by point: above the level line where your side was ahead, below it where it wasn't, the sets
   marked, and the one or two things worth pointing at. A finger along it goes back to any point, under a glass lens, and the
   words over it say how things stood there. On a match opened it is drawn from the first point to the last, and what is pointed at is
   there as the line comes to it (drawn.js). What goes where is core/chart.js's; here it is drawn. */
import React, { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { flowIn, marksOf, placed, setEnds, setWords, standing } from '../core/chart';
import { isOver, winnerOf } from '../core/match';
import { long } from '../core/stats';
import { Come, Dot, reached, useDrawn, Wiped } from './drawn';
import { Glass } from './glass';
import { oneLine, Tx } from './kit';
import { useHold } from './page';
import { themed, useColours, useType } from './theme';
import { tick } from './touch';

/* The same line, small and alone, beside a match in a list: its shape, for the eye to know it by. */
export const Spark = memo(function Spark({ stats, w = 84, h = 26 }) {
  const C = useColours();
  const id = useId().replace(/[^A-Za-z0-9]/g, '');
  const { base, path } = useMemo(() => flowIn(stats.flow, w, h, 1.5, 2), [stats, w, h]);
  const half = (key, y, tall, colour) => (
    <React.Fragment key={key}>
      <Defs><ClipPath id={`${id}${key}`}><Rect x={-2} y={y} width={w + 4} height={tall} /></ClipPath></Defs>
      <G clipPath={`url(#${id}${key})`}><Path d={path} fill="none" stroke={colour} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" /></G>
    </React.Fragment>
  );
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={w} height={h}>
        <Path d={`M2 ${base}H${w - 2}`} stroke={C.line} strokeWidth={1} />
        {half('a', -2, base + 2, C.you)}
        {half('b', base, h - base + 2, C.faint)}
      </Svg>
    </View>
  );
});

const READ = 30; // the words over it
const LENS = 44;
const TAKES = 1300; // a whole match is a longer line than a figure's few matches

// what the line is drawn over: where each set ended, and level
const Ruled = memo(function Ruled({ stats, at: { x, base }, w, h }) {
  const C = useColours();
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
      {setEnds(stats).slice(0, -1).map((n) => <Path key={n} d={`M${x(n)} 0V${h}`} stroke={C.line} strokeWidth={1} />)}
      <Path d={`M${x(0)} ${base}H${w - 2}`} stroke={C.faint} strokeOpacity={0.55} strokeWidth={1} />
    </Svg>
  );
});
const Drawn = memo(function Drawn({ at, w, h }) {
  const C = useColours();
  const id = useId().replace(/[^A-Za-z0-9]/g, '');
  const { x, base, path } = at;
  const area = `${path}V${base}H${x(0)}z`;
  return (
    <Svg width={w} height={h}>
      <Defs>
        <ClipPath id={`${id}a`}><Rect x={-4} y={-4} width={w + 8} height={base + 4} /></ClipPath>
        <ClipPath id={`${id}b`}><Rect x={-4} y={base} width={w + 8} height={h - base + 4} /></ClipPath>
        {/* a soft light between the line and level, as in the reel */}
        <LinearGradient id={`${id}c`} x1="0" y1={0} x2="0" y2={base} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={C.you} stopOpacity={0.42} /><Stop offset="1" stopColor={C.you} stopOpacity={0.03} /></LinearGradient>
        <LinearGradient id={`${id}d`} x1="0" y1={base} x2="0" y2={h} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={C.soft} stopOpacity={0.03} /><Stop offset="1" stopColor={C.soft} stopOpacity={0.36} /></LinearGradient>
      </Defs>
      <G clipPath={`url(#${id}a)`}><Path d={area} fill={`url(#${id}c)`} /></G>
      <G clipPath={`url(#${id}b)`}><Path d={area} fill={`url(#${id}d)`} /></G>
      <G clipPath={`url(#${id}a)`}><Path d={path} fill="none" stroke={C.you} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" /></G>
      <G clipPath={`url(#${id}b)`}><Path d={path} fill="none" stroke={C.soft} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" /></G>
    </Svg>
  );
});

// w and h: the room there is for all of it, its words included; draws: it was opened, and draws itself in
export function Flow({ match, stats, w, h, draws }) {
  const T = useType();
  const C = useColours();
  const s = useS();
  const hold = useHold();
  const [on, setOn] = useState(null); // the point under the finger
  const tall = Math.max(90, h - READ - 30);
  const at = useMemo(() => flowIn(stats.flow, w, tall), [stats, w, tall]);
  const winner = winnerOf(match);
  const marks = useMemo(() => marksOf(stats, winner), [stats, winner]);
  const words = useMemo(() => placed(marks, stats.flow, w, tall, setEnds(stats).slice(0, -1)), [marks, w, tall]);
  const names = useMemo(() => setWords(match, stats, w), [match, stats, w]);
  const { view, line, finish } = useDrawn(w > 0, { takes: TAKES, still: !draws });
  const now = useRef(null);
  const off = useRef(null);
  now.current = { at, hold, n: stats.flow.length - 1, on, finish };
  useEffect(() => () => clearTimeout(off.current), []);
  const pan = useRef(null);
  if (!pan.current) {
    let from = 0;
    const to = (px) => {
      const { n, on: was } = now.current;
      const i = Math.max(0, Math.min(n, Math.round(((px - 2) / Math.max(1, now.current.at.x(n) - 2)) * n)));
      if (i !== was) { if (stats.marks.some((k) => (was == null ? false : (was < k.at) !== (i < k.at)))) tick(); setOn(i); }
    };
    const end = () => { now.current.hold(false); clearTimeout(off.current); off.current = setTimeout(() => setOn(null), 1600); };
    pan.current = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
      // the page may still be scrolled from here, until the finger goes along the line
      onPanResponderTerminationRequest: (_, g) => Math.abs(g.dx) < 8,
      onPanResponderGrant: (e) => { clearTimeout(off.current); now.current.finish(); from = e.nativeEvent.locationX; to(from); },
      onPanResponderMove: (_, g) => { if (Math.abs(g.dx) > 8) now.current.hold(true); to(from + g.dx); },
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    });
  }
  const said = on == null ? null : standing(match, stats, on);
  const v = on == null ? 0 : stats.flow[on];
  const last = stats.flow.length - 1;
  const pins = on == null ? words : NONE;
  const edge = { from: 0, to: w };
  return (
    <View
      ref={view}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Point by point: ${long(stats.minutes)}, ${stats.played} points. ${marks.map((m) => `${m.words.join(' ')} in the ${m.set}`).join('. ')}`}
    >
      <View style={s.read}>
        <Tx maxFontSizeMultiplier={1.15} {...oneLine(0.75)} style={[T.head, T.num, s.fits]}>{said || 'Point by point'}</Tx>
        <Tx maxFontSizeMultiplier={1.15} {...oneLine(0.75)} style={[T.body, T.num, s.fits, { color: C.soft }]}>{on == null ? long(stats.minutes) : v ? `${Math.abs(v)} ${v > 0 ? 'ahead' : 'behind'}` : 'Level'}</Tx>
      </View>
      <View style={{ width: w, height: tall }}>
        <Ruled {...{ stats, at, w, h: tall }} />
        <Wiped line={line} {...edge} h={tall}><Drawn {...{ at, w, h: tall }} /></Wiped>
        {pins.some((p) => p.at === last) ? null : <Dot line={line} {...edge} x={at.x(last)} y={at.y(last)} r={4.5} wide={0} fill={at.y(last) > at.base + 1 ? C.soft : C.you} />}
        {pins.map((p) => <Dot key={p.at} line={line} {...edge} x={p.x} y={p.y} r={4.5} wide={2.2} fill={C.bg} ring={C.ink} />)}
        {on == null ? words.map((p) => (
          <Come key={p.at} at={reached(line, p.x, 0, w, 60)}>
            <View style={[s.mark, { left: p.left, top: p.top, width: p.width }]}>
              {p.words.map((t) => <Tx key={t} maxFontSizeMultiplier={1} numberOfLines={1} style={[s.words, { textAlign: p.right ? 'right' : 'left' }]}>{t}</Tx>)}
            </View>
          </Come>
        )) : (
          <View style={[s.lens, { transform: [{ translateX: at.x(on) - LENS / 2 }, { translateY: at.y(on) - LENS / 2 }] }]}>
            <Glass style={s.glass}><View style={s.dot} /></Glass>
          </View>
        )}
        {/* all of it is the finger's, so that where it is touched is always counted from the same edge */}
        <View {...pan.current.panHandlers} style={s.touch} />
      </View>
      <View style={s.sets}>
        {names.map((n) => <Tx key={n.at} maxFontSizeMultiplier={1} numberOfLines={1} style={[T.foot, s.set, n.right ? { right: 0 } : { left: n.left }]}>{n.words}</Tx>)}
      </View>
    </View>
  );
}
const NONE = [];

const useS = themed((C) => StyleSheet.create({
  read: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, height: READ },
  fits: { flexShrink: 1 },
  mark: { position: 'absolute' },
  words: { color: C.ink, fontSize: 14, lineHeight: 17, fontWeight: '500', letterSpacing: -0.15 },
  lens: { position: 'absolute', left: 0, top: 0 },
  glass: { width: LENS, height: LENS, borderRadius: LENS / 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.ink },
  touch: { position: 'absolute', left: 0, right: 0, top: -READ, bottom: -22 },
  sets: { height: 22, marginTop: 8 },
  set: { position: 'absolute', top: 0 },
}));
