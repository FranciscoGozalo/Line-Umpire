/* Trends' own drawings (screens/Trends.js): a figure's small line from match to match, the row it stands in, the chart of two
   stretches of matches side by side, bars, a table set by set, and two figures beside each other. A row or a chart is pressed to
   ask what it means (screens/Insight.js); each drawing says all of itself to VoiceOver in words. A drawing is as wide as it is measured to be, never a shape sized in percent
   (card.js). What is opened draws itself in (drawn.js); the small lines in a list are still. */
import React, { useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line as Stroke, Path, Rect } from 'react-native-svg';
import { through } from '../core/chart';
import { Come, Dot, inTurn, reached, useDrawn, Wiped } from './drawn';
import { Chevron } from './icons';
import { oneLine, SIDE, Tx } from './kit';
import { themed, useBig, useColours, useType } from './theme';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };

/* A figure from match to match, the latest last and marked: no axis, only its shape. */
export function Spark({ values, soft, colour, w = 52, h = 26 }) {
  const C = useColours();
  if (!values || values.length < 2) return <View style={{ width: w, height: h }} />;
  const lo = Math.min(...values);
  const span = Math.max(...values) - lo;
  const at = values.map((v, i) => [3 + (i * (w - 9)) / (values.length - 1), span ? 5 + (h - 10) * (1 - (v - lo) / span) : h / 2]);
  const ink = colour || (soft ? C.faint : C.you);
  const [x, y] = at[at.length - 1];
  return (
    <Svg width={w} height={h} {...hidden}>
      <Path d={through(at)} fill="none" stroke={ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={x} cy={y} r={3} fill={ink} />
    </Svg>
  );
}

/* How a figure has moved: "up 6", with a mark for which way; in your colour only where that is the better way. after: words after it. */
export function Change({ figure, after = '', style }) {
  const C = useColours();
  const T = useType();
  if (!figure || figure.change == null) return null;
  const ink = figure.way === 'better' ? C.you : C.soft;
  const up = figure.diff > 0;
  return (
    <View style={[c.change, style]}>
      {figure.diff ? <Svg width={10} height={10} viewBox="0 0 10 10" {...hidden}><Path d={up ? 'M5 1.5 9 8 1 8Z' : 'M5 8.5 9 2 1 2Z'} fill={ink} /></Svg> : null}
      <Tx {...oneLine(0.8)} maxFontSizeMultiplier={1.3} style={[T.foot, { color: ink, fontWeight: figure.diff ? '600' : '400', flexShrink: 1 }]}>{`${figure.change}${after}`}</Tx>
    </View>
  );
}
// The same in words, for VoiceOver.
export const changeSaid = (f) => (f.change == null ? '' : f.diff ? `, ${f.change} from ${f.was}` : `, no change from ${f.was}`);
const unitOf = (f) => (f.unit ? ` ${f.unit}` : '');

/* Under a chart, the way to what it means (screens/Insight.js). of: what the chart is of, for VoiceOver. */
export function Means({ of, onPress }) {
  const C = useColours();
  const s = useS();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`What ${of} means`} onPress={onPress} style={({ pressed }) => [s.means, { opacity: pressed ? 0.5 : 1 }]}>
      <Tx style={s.meansWords}>What It Means</Tx>
      <Chevron dir="right" size={14} color={C.faint} />
    </Pressable>
  );
}

/* A figure on Trends: what it is and what it was, its line, what it is now and how it has moved. onPress: it says what it means. */
export function TrendRow({ figure: f, onPress, soft }) {
  const C = useColours();
  const T = useType();
  const big = useBig();
  const s = useS();
  const was = f.was == null ? f.unit : `${f.unit ? `${f.unit}, ` : ''}was ${f.was}`;
  const calm = soft == null ? f.way != null && f.way !== 'better' : soft;
  const inside = (
    <>
      <View style={s.words}>
        <Tx style={s.name}>{f.title}</Tx>
        {was ? <Tx style={T.foot}>{was}</Tx> : null}
        {big ? <View style={s.under}><Tx style={[s.value, T.num]}>{f.words}</Tx><Change figure={f} /></View> : null}
      </View>
      {big ? null : <Spark values={f.line} soft={calm} w={46} />}
      {big ? null : (
        <View style={s.end}>
          <Tx {...oneLine(0.7)} maxFontSizeMultiplier={1.25} style={[s.value, T.num]}>{f.words}</Tx>
          <Change figure={f} />
        </View>
      )}
      {onPress ? <Chevron dir="right" size={14} color={C.faint} /> : null}
    </>
  );
  const label = `${f.title}: ${f.words}${unitOf(f)}${changeSaid(f)}`;
  if (!onPress) return <View style={s.row} accessible accessibilityLabel={label}>{inside}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Says what it means" onPress={onPress} style={({ pressed }) => [s.row, pressed && { backgroundColor: C.fill }]}>{inside}</Pressable>;
}

/* A chart's scale: from a round figure under the least to one over the most, in two to four round steps. In whole numbers. */
export function scaleOf(values) {
  const low = Math.min(...values);
  const high = Math.max(...values);
  for (const step of [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000]) {
    const lo = Math.floor(low / step) * step;
    let hi = Math.ceil(high / step) * step;
    if (hi === lo) hi += step;
    if ((hi - lo) / step <= 4) return { lo, hi, ticks: Array.from({ length: (hi - lo) / step + 1 }, (_, k) => lo + k * step) };
  }
  return { lo: low, hi: high || 1, ticks: [low, high || 1] };
}
const TALL = 168;
const AXIS = 44;
const END = 10;
const TOP = 12;
const FOOT = 12;
/* A figure over the matches it is counted from, the latest last: the stretch looked at on a band, its dots filled, and the stretch
   before it hollow, each with its own average as a dotted line. span: how many matches are in each (0: nothing is compared, and every
   dot is filled). days: the first and the last, as they are written. Opened, its line goes from match to match, and each stretch's
   average is there once its matches are. */
export function Stretch({ figure: f, span, over, days, label }) {
  const C = useColours();
  const T = useType();
  const s = useS();
  const [w, setW] = useState(0);
  const { view, line, after } = useDrawn(w > 0);
  const by = 10 ** f.decimals;
  const { lo, hi, ticks } = scaleOf([...f.points.map((p) => p.value), f.value, f.before].filter((v) => v != null).map((v) => v * by));
  const n = Math.max(over, 2);
  const x = (back) => AXIS + END + ((w - AXIS - 2 * END) * (n - 1 - back)) / (n - 1);
  const y = (v) => TOP + (TALL - TOP - FOOT) * (1 - (v * by - lo) / (hi - lo));
  const write = (v) => (v / by).toFixed(f.decimals);
  const latest = (back) => !span || back < span;
  const from = span && n > span ? (x(span) + x(span - 1)) / 2 : AXIS;
  const edge = { from: x(f.points[0].back) - 6, to: w }; // where the line's edge starts, and where it ends up
  const mean = (first, last, v, colour) => <Svg width={w} height={TALL}><Stroke x1={x(first)} x2={x(last)} y1={y(v)} y2={y(v)} stroke={colour} strokeWidth={2} strokeDasharray="2 5" strokeLinecap="round" /></Svg>;
  return (
    <View ref={view} accessible accessibilityRole="image" accessibilityLabel={label} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      <View style={{ height: TALL }}>
        {w ? (
          <>
            <Svg width={w} height={TALL} style={StyleSheet.absoluteFill}>
              {span ? <Rect x={from} y={TOP - 6} width={w - from} height={TALL - TOP - FOOT + 12} rx={10} fill={C.you} opacity={C.dark ? 0.08 : 0.07} /> : null}
              {ticks.map((t) => <Stroke key={t} x1={AXIS} x2={w} y1={y(t / by)} y2={y(t / by)} stroke={C.line} strokeWidth={1} />)}
            </Svg>
            {span && f.before != null && n >= 2 * span ? <Come at={reached(line, x(span), edge.from, edge.to, 70)}>{mean(2 * span - 1, span, f.before, C.faint)}</Come> : null}
            {span ? <Come at={after}>{mean(span - 1, 0, f.value, C.you)}</Come> : null}
            <Wiped line={line} {...edge} h={TALL}>
              <Svg width={w} height={TALL}><Path d={through(f.points.map((p) => [x(p.back), y(p.value)]))} fill="none" stroke={C.you} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></Svg>
            </Wiped>
            {f.points.map((p) => <Dot key={p.back} line={line} {...edge} x={x(p.back)} y={y(p.value)} r={p.back === 0 ? 5 : 3.5} fill={latest(p.back) ? C.you : C.bg} ring={C.you} />)}
            {ticks.map((t, k) => <Tx key={t} {...hidden} numberOfLines={1} maxFontSizeMultiplier={1} style={[T.foot, T.num, s.tick, { top: y(t / by) - 9 }]}>{`${write(t)}${f.percent && k === ticks.length - 1 ? '%' : ''}`}</Tx>)}
          </>
        ) : null}
      </View>
      <View style={s.days} {...hidden}>
        <Tx maxFontSizeMultiplier={1.3} style={T.foot}>{days[0]}</Tx>
        {span && n >= 2 * span ? <Tx maxFontSizeMultiplier={1.3} style={T.foot}>{`${span} before`}</Tx> : null}
        {span ? <Tx maxFontSizeMultiplier={1.3} style={[T.foot, { color: C.you, fontWeight: '600' }]}>{`Last ${span}`}</Tx> : null}
        <Tx maxFontSizeMultiplier={1.3} style={T.foot}>{days[1]}</Tx>
      </View>
    </View>
  );
}

/* How much of something was won, as a bar each: [{ title, percent, of }]. */
export function Bars({ of }) {
  const T = useType();
  const s = useS();
  const [w, setW] = useState(0);
  const { view, line } = useDrawn(w > 0, { takes: 900 });
  const long = (b) => Math.max(8, (w * Math.max(2, Math.min(100, b.percent))) / 100);
  return (
    <View ref={view} style={s.bars} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width) - 2 * SIDE)}>
      {of.map((b, i) => (
        <View key={b.title} style={s.bar} accessible accessibilityLabel={`${b.title}: ${b.percent}% of ${b.of}`}>
          <View style={s.barWords}>
            <Tx style={[s.name, s.grow]}>{b.title}</Tx>
            <Tx style={T.foot}><Tx style={[s.figure, T.num]}>{`${b.percent}%`}</Tx>{` of ${b.of}`}</Tx>
          </View>
          <View style={s.track}>{w > 0 ? <Animated.View style={[s.filled, { width: long(b), transform: [{ translateX: inTurn(line, i, of.length, [-long(b), 0]) }] }]} /> : null}</View>
        </View>
      ))}
    </View>
  );
}

/* Points won, quarter of an hour by quarter of an hour: each a bar from the line of half the points, up where more were won and down
   where fewer. quarters: [{ label, percent }]. */
const HALF = 60; // from the line to the tallest a bar can be
const OVER = 26; // the figures, over the bars
const UNDER = 24; // the minutes, under them
const SAID = 38; // room at the end for "50%"
export function Clock({ quarters, label }) {
  const C = useColours();
  const T = useType();
  const s = useS();
  const [w, setW] = useState(0);
  const { view, line } = useDrawn(w > 0, { takes: 900 });
  const reach = Math.max(10, Math.ceil(Math.max(...quarters.map((q) => Math.abs(q.percent - 50))) / 5) * 5);
  const tallOf = (q) => Math.max(3, (Math.abs(q.percent - 50) / reach) * HALF);
  const room = (up) => Math.max(10, ...quarters.filter((q) => (q.percent >= 50) === up).map(tallOf)) + 6;
  const slot = (w - SAID) / quarters.length;
  const wide = Math.min(40, slot - 12);
  const mid = OVER + room(true);
  const all = mid + room(false) + UNDER;
  return (
    <View ref={view} accessible accessibilityRole="image" accessibilityLabel={label} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      <View style={{ height: all }}>
        {w ? (
          <>
            {/* each comes out of the line, up or down, in the order the minutes were played */}
            {quarters.map((q, i) => {
              const tall = tallOf(q);
              const up = q.percent >= 50;
              return (
                <View key={q.label} style={[s.slot, { left: i * slot + (slot - wide) / 2, top: up ? mid - tall : mid, width: wide, height: tall }]}>
                  <Animated.View style={{ height: tall, borderRadius: Math.min(4, tall / 2), backgroundColor: up ? C.you : C.faint, transform: [{ translateY: inTurn(line, i, quarters.length, [up ? tall : -tall, 0]) }] }} />
                </View>
              );
            })}
            <Svg width={w} height={all} style={StyleSheet.absoluteFill}>
              <Stroke x1={0} x2={w - SAID + 4} y1={mid} y2={mid} stroke={C.ink} strokeOpacity={0.5} strokeWidth={1.5} strokeDasharray="2 5" strokeLinecap="round" />
            </Svg>
            {quarters.map((q, i) => <Tx key={q.label} {...hidden} {...oneLine(0.7)} maxFontSizeMultiplier={1.15} style={[s.over, T.num, { left: i * slot, width: slot }]}>{`${q.percent}%`}</Tx>)}
            {quarters.map((q, i) => <Tx key={q.label} {...hidden} {...oneLine(0.7)} maxFontSizeMultiplier={1.15} style={[T.foot, s.under2, { left: i * slot, width: slot }]}>{q.label}</Tx>)}
            <Tx {...hidden} maxFontSizeMultiplier={1} style={[T.foot, s.half, { top: mid - 9 }]}>50%</Tx>
          </>
        ) : null}
      </View>
    </View>
  );
}

/* A few figures set by set: columns across, a row for each figure, the first set's in your colour. At Accessibility's sizes each
   figure has its sets under it. */
export function SetTable({ columns, rows }) {
  const C = useColours();
  const T = useType();
  const big = useBig();
  const s = useS();
  if (big) {
    return (
      <View>
        {rows.map((r, i) => (
          <View key={r.title} style={[s.tall, i > 0 && s.ruled]} accessible accessibilityLabel={`${r.title}: ${columns.map((c2, k) => `${c2} ${r.values[k]}`).join(', ')}`}>
            <Tx style={s.name}>{r.title}</Tx>
            {columns.map((c2, k) => <Tx key={c2} style={T.soft}><Tx style={[s.figure, T.num, k === 0 && { color: C.you }]}>{r.values[k]}</Tx>{`  ${c2}`}</Tx>)}
          </View>
        ))}
      </View>
    );
  }
  return (
    <View>
      <View style={s.heads} {...hidden}>
        <View style={s.grow} />
        {columns.map((c2) => <Tx key={c2} {...oneLine(0.75)} maxFontSizeMultiplier={1.2} style={[T.foot, s.cell]}>{c2}</Tx>)}
      </View>
      {rows.map((r) => (
        <View key={r.title} style={[s.line, s.ruled]} accessible accessibilityLabel={`${r.title}: ${columns.map((c2, k) => `${c2} ${r.values[k]}`).join(', ')}`}>
          <Tx maxFontSizeMultiplier={1.3} style={[s.name, s.grow]}>{r.title}</Tx>
          {r.values.map((v, k) => <Tx key={columns[k]} {...oneLine(0.7)} maxFontSizeMultiplier={1.2} style={[s.figure, T.num, s.cell, k === 0 && { color: C.you }]}>{v}</Tx>)}
        </View>
      ))}
    </View>
  );
}

/* Two figures of one thing beside each other, each over what it is: values and labels, two of each. lit: the first is yours to look at.
   onPress: it says what it means. */
export function Pair({ title, note, values, labels, lit = true, onPress }) {
  const C = useColours();
  const T = useType();
  const big = useBig();
  const s = useS();
  const cell = (k) => (
    <View key={k} style={big ? s.cellBig : s.two}>
      <Tx {...oneLine(0.7)} maxFontSizeMultiplier={1.25} style={[s.value, T.num, k === 0 && lit && { color: C.you }]}>{values[k]}</Tx>
      <Tx {...oneLine(0.7)} maxFontSizeMultiplier={1.25} style={T.foot}>{labels[k]}</Tx>
    </View>
  );
  const label = `${title}${note ? `, ${note}` : ''}: ${values[0]} ${labels[0]}${values[1] != null ? `, ${values[1]} ${labels[1]}` : ''}`;
  const inside = (
    <>
      <View style={s.words}>
        <Tx style={s.name}>{title}</Tx>
        {note ? <Tx style={T.foot}>{note}</Tx> : null}
      </View>
      <View style={s.cells}>{values.map((v, k) => (v == null ? null : cell(k)))}</View>
      {onPress && !big ? <Chevron dir="right" size={14} color={C.faint} /> : null}
    </>
  );
  if (!onPress) return <View style={[s.row, big && s.stack]} accessible accessibilityLabel={label}>{inside}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Says what it means" onPress={onPress} style={({ pressed }) => [s.row, big && s.stack, pressed && { backgroundColor: C.fill }]}>{inside}</Pressable>;
}

/* The last matches, won or lost, the latest last: on the green card. */
export function Results({ results }) {
  const s = useS();
  return (
    <View style={s.results} accessible accessibilityRole="image" accessibilityLabel={`Your last ${results.length === 1 ? 'match' : `${results.length} matches`}, the latest last: ${results.map((won) => (won ? 'won' : 'lost')).join(', ')}`}>
      {results.map((won, i) => (
        <View key={i} style={[s.result, won ? s.won : s.lost]}>
          <Tx maxFontSizeMultiplier={1} style={[s.letter, won ? s.onWon : s.onLost]}>{won ? 'W' : 'L'}</Tx>
        </View>
      ))}
    </View>
  );
}

const c = StyleSheet.create({ change: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 } });
const useS = themed((C) => StyleSheet.create({
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: SIDE },
  stack: { flexDirection: 'column', alignItems: 'stretch' },
  means: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: SIDE, paddingVertical: 10 },
  meansWords: { flex: 1, color: C.you, fontSize: 15, lineHeight: 20, fontWeight: '600', letterSpacing: -0.2 },
  words: { flex: 1, gap: 2 },
  grow: { flex: 1 },
  name: { color: C.ink, fontSize: 15, lineHeight: 20, fontWeight: '600', letterSpacing: -0.2 },
  value: { color: C.ink, fontSize: 20, lineHeight: 25, fontWeight: '700', letterSpacing: -0.4 },
  figure: { color: C.ink, fontSize: 17, lineHeight: 22, fontWeight: '700', letterSpacing: -0.3 },
  end: { width: 70, alignItems: 'flex-end', gap: 2 },
  under: { flexDirection: 'row', alignItems: 'baseline', gap: 12, marginTop: 4 },
  tick: { position: 'absolute', left: 0, width: AXIS - 4, textAlign: 'right' },
  days: { flexDirection: 'row', justifyContent: 'space-between', paddingLeft: AXIS, marginTop: 4 },
  bars: { gap: 16, paddingHorizontal: SIDE, paddingVertical: 16 },
  bar: { gap: 7 },
  barWords: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10 },
  track: { height: 8, borderRadius: 4, backgroundColor: C.fill, overflow: 'hidden' },
  filled: { height: 8, borderRadius: 4, backgroundColor: C.you },
  slot: { position: 'absolute', overflow: 'hidden' },
  over: { position: 'absolute', top: 0, textAlign: 'center', color: C.ink, fontSize: 14, lineHeight: 18, fontWeight: '700' },
  under2: { position: 'absolute', bottom: 0, textAlign: 'center' },
  half: { position: 'absolute', right: 0, width: SAID - 6, textAlign: 'right' },
  heads: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: SIDE, paddingTop: 12, paddingBottom: 6, gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 50, paddingVertical: 10, paddingHorizontal: SIDE, gap: 6 },
  tall: { paddingVertical: 12, paddingHorizontal: SIDE, gap: 3 },
  ruled: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  cell: { width: 62, textAlign: 'right' },
  cells: { flexDirection: 'row', gap: 10 },
  two: { width: 74, alignItems: 'flex-end', gap: 2 },
  cellBig: { flex: 1, gap: 2 },
  results: { flexDirection: 'row', gap: 5 },
  result: { flexBasis: 26, flexShrink: 1, maxWidth: 26, aspectRatio: 1, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  won: { backgroundColor: C.lime },
  lost: { borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.55)' },
  letter: { fontSize: 12, lineHeight: 15, fontWeight: '700' },
  onWon: { color: C.onLime },
  onLost: { color: 'rgba(255, 255, 255, 0.86)', fontWeight: '600' },
}));
