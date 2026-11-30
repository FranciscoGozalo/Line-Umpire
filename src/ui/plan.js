/* The court from above, as looking back draws it (src/screens/Review.js, src/screens/CallView.js, the second phone's
   Viewer.js): a picture of a court in the app's own greens (ui/theme.js COURT), the same on a light page as on a dark
   one, the phone's end on the left, every judged ball a dot where it landed (lime in, red out, amber too close to
   call), the chosen one ringed, and where it was a serve, the service box it was judged against, lit (review.js
   readCall's box). Fine white lines, as painted.

     faint   the other balls drawn faintly, and the chosen one with its way in and on (the call's own view)
     onPick  a ball touched: called with its number (the nearest dot within reach of the touch)
     bare    no ground of its own: it lies on a feature card's green, which is its run-off (Sessions)
     radius  the corners of its ground where it has one */
import React, { useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { COURT } from '../core/geometry';
import { headingOf, pathOf } from '../core/path';
import { courtLines, fitPlan, LABEL, phoneLabelTop } from '../core/review';
import { HALO, LINE } from './camera';
import { Tx } from './kit';
import { COURT as LOOK, BRAND, useType } from './theme';

// the court's own colours, and each ball's on it
export const SURFACE = LOOK.surface;
export const DOT = LOOK.dot;
const PAINT = LOOK.paint;
// a verdict in words or as a dot on a card (not on the court): the palette's, readable on the page
export const verdictColour = (C, verdict) => (verdict === 'out' ? C.out : verdict === 'close' ? C.close : C.in);
// the room kept clear round the plan, for the ring round a ball at its very edge
export const MAP_PAD = 12;
// how far from a dot a touch still picks it
const REACH = 24;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };
const quiet = () => {};

/* The way in and on for the chosen ball, in points: the way in as kept (solid), and the way on after the bounce
   (dashed) along the same heading, a little shorter, as a bounce keeps a ball's direction across the court but
   slows it. Nothing is kept of the flight after the bounce (src/core/path.js says why), so it is drawn, not known. */
export function wayPoints(call, at) {
  const path = call ? pathOf(call.path) : null;
  const heading = call ? headingOf(call.path, call.x, call.y) : null;
  if (!path || !heading) return null;
  const into = path.filter((p) => p[0] < 0);
  const first = into[0];
  const reach = Math.hypot(call.x - first[1], call.y - first[2]);
  const on = 0.6 * reach;
  return {
    into: [...into.map((p) => at(p[1], p[2])), at(call.x, call.y)],
    on: [at(call.x, call.y), at(call.x + heading[0] * on, call.y + heading[1] * on)],
  };
}

const polyline = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

// a small open arrowhead at the end of a segment a→b, in points
function arrowHead(a, b, size = 5) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const l = { x: b.x - size * ux + size * 0.7 * uy, y: b.y - size * uy - size * 0.7 * ux };
  const r = { x: b.x - size * ux - size * 0.7 * uy, y: b.y - size * uy + size * 0.7 * ux };
  return `M${l.x.toFixed(1)} ${l.y.toFixed(1)} L${b.x.toFixed(1)} ${b.y.toFixed(1)} L${r.x.toFixed(1)} ${r.y.toFixed(1)}`;
}

export const CourtPlan = React.memo(function CourtPlan({ width, height, lines, plan, shown, call, faint, onPick, label, bare, radius = 16 }) {
  const T = useType();
  const fit = useMemo(() => fitPlan(plan, width, height, MAP_PAD), [plan, width, height]);
  const ground = useMemo(() => {
    const { painted, play } = courtLines(lines);
    const a = fit.at(-COURT.halfD, -COURT.halfL);
    const b = fit.at(COURT.halfD, COURT.halfL);
    const net = [fit.at(-COURT.halfD - 0.5, 0), fit.at(COURT.halfD + 0.5, 0)];
    const line = (seg, key, opacity) => {
      const p = fit.at(seg[0][0], seg[0][1]);
      const q = fit.at(seg[1][0], seg[1][1]);
      return <Line key={key} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={PAINT} strokeOpacity={opacity} strokeWidth={LINE} strokeLinecap="round" />;
    };
    return (
      <>
        {bare ? null : <Rect x={0} y={0} width={width} height={height} rx={radius} fill={LOOK.run} />}
        <Rect x={a.x} y={a.y} width={b.x - a.x} height={b.y - a.y} fill={SURFACE} />
        {painted.map((seg, i) => line(seg, `a${i}`, 0.4))}
        {play.map((seg, i) => line(seg, `p${i}`, 1))}
        <Line x1={net[0].x} y1={net[0].y} x2={net[1].x} y2={net[1].y} stroke={PAINT} strokeOpacity={0.6} strokeWidth={LINE} strokeDasharray="3 3" />
      </>
    );
  }, [fit, lines, bare, width, height, radius]);
  // balls that were in go down first, so an out or a close one is never hidden under them
  const dots = useMemo(() => ['in', 'close', 'out'].flatMap((verdict) => shown
    .filter((c) => c.verdict === verdict && c.x != null && !(faint && call && c.n === call.n))
    .map((c) => {
      const p = fit.at(c.x, c.y);
      const r = verdict === 'in' ? 2.6 : 3.2;
      return (
        <Circle key={c.n} cx={p.x} cy={p.y} r={faint ? r * 0.8 : r} fill={DOT[verdict]} fillOpacity={faint ? 0.32 : verdict === 'in' ? 0.85 : 1}
          stroke={faint || verdict === 'in' ? 'none' : 'rgba(0, 0, 0, 0.35)'} strokeWidth={0.75} />
      );
    })), [fit, shown, faint, call]);
  const phone = fit.at(plan.phone.x, plan.phone.y);
  const ring = call && call.x != null ? fit.at(call.x, call.y) : null;
  // a serve's box: the rectangle it was judged against, filled faintly and edged
  const box = ring && call.box ? (() => {
    const a = fit.at(call.box.x0, call.box.y0);
    const b = fit.at(call.box.x1, call.box.y1);
    return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
  })() : null;
  const way = faint && ring ? wayPoints(call, fit.at) : null;
  // the word Phone keeps clear of the balls, the ring and the chosen ball's way in and on (its arrow's tip most)
  const labelTop = phoneLabelTop({ ...phone, baseline: fit.at(0, -COURT.halfL).x }, [
    ...(way ? [...way.into.map((p) => ({ ...p, r: 2 })), { ...way.on[1], r: 6, weight: 2 }] : []),
    ...(ring ? [{ ...ring, r: 9, weight: 3 }] : []),
    ...shown.filter((c) => c.x != null).map((c) => ({ ...fit.at(c.x, c.y), r: 3.2 })),
  ]);
  const tally = ['in', 'out', 'close'].map((v) => [shown.filter((c) => c.verdict === v).length, v === 'close' ? 'too close to call' : v]).filter(([k]) => k > 0).map(([k, v]) => `${k} ${v}`);

  // a touch picks the nearest ball within reach of it (the drawing takes no touches of its own, so the touch is
  // measured from this view's own corner)
  const latest = useRef(null);
  latest.current = { shown, fit, onPick };
  const touch = useMemo(() => {
    let start = null;
    return {
      onStartShouldSetResponder: () => !!latest.current.onPick,
      onResponderGrant: (e) => { start = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY }; },
      onResponderRelease: (e) => {
        const now = latest.current;
        const end = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY };
        if (!start || !now.onPick || Math.hypot(end.x - start.x, end.y - start.y) > 12) return;
        let best = null;
        for (const c of now.shown) {
          if (c.x == null) continue;
          const p = now.fit.at(c.x, c.y);
          const d = Math.hypot(p.x - start.x, p.y - start.y);
          if (d <= REACH && (!best || d < best.d)) best = { d, n: c.n };
        }
        if (best) now.onPick(best.n);
      },
    };
  }, []);

  // VoiceOver's double tap would otherwise touch the middle of the court and could open whatever ball is there: with
  // VoiceOver, calls are opened from the list
  return (
    <View
      style={{ width, height }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label || `The court from above, the phone’s end on the left. ${tally.length ? tally.join(', ') : 'No balls shown'}.`}
      {...(onPick ? touch : null)}
      onAccessibilityTap={onPick ? quiet : undefined}
    >
      {/* the word goes under the drawing, so a ball is never hidden by it (it lies behind the baseline, off the
          court's ground, so nothing else covers it), and to whichever side of the mark has no ball by it */}
      {labelTop == null ? null : (
        <View style={[s.phoneAt, { left: Math.max(0, phone.x - LABEL.w / 2), top: labelTop }]} pointerEvents="none">
          <Tx style={[T.caps, s.phone]} maxFontSizeMultiplier={1}>Phone</Tx>
        </View>
      )}
      <Svg width={width} height={height} pointerEvents="none" {...hidden}>
        {ground}
        {box ? <Rect {...box} fill={PAINT} fillOpacity={0.14} stroke={PAINT} strokeOpacity={0.95} strokeWidth={LINE + 0.5} /> : null}
        <Rect x={phone.x - 4.5} y={phone.y - 9} width={9} height={18} rx={2.5} fill="none" stroke={PAINT} strokeOpacity={0.75} strokeWidth={LINE} />
        {dots}
        {way ? (
          <>
            <Path d={polyline(way.into)} fill="none" stroke={HALO} strokeWidth={LINE + 2} strokeLinecap="round" strokeLinejoin="round" />
            <Path d={polyline(way.into)} fill="none" stroke={BRAND.lime} strokeWidth={LINE + 0.25} strokeLinecap="round" strokeLinejoin="round" />
            <Path d={polyline(way.on)} fill="none" stroke={BRAND.lime} strokeOpacity={0.8} strokeWidth={LINE} strokeDasharray="2.5 3" />
            <Path d={arrowHead(way.on[0], way.on[1])} fill="none" stroke={BRAND.lime} strokeOpacity={0.8} strokeWidth={LINE} strokeLinecap="round" strokeLinejoin="round" />
          </>
        ) : null}
        {ring ? (
          <>
            <Circle cx={ring.x} cy={ring.y} r={9} fill="none" stroke={HALO} strokeWidth={LINE + 2} />
            <Circle cx={ring.x} cy={ring.y} r={9} fill="none" stroke="#FFFFFF" strokeWidth={LINE + 0.25} />
            <Circle cx={ring.x} cy={ring.y} r={3.4} fill={DOT[call.verdict]} />
          </>
        ) : null}
      </Svg>
    </View>
  );
});

const s = StyleSheet.create({
  phoneAt: { position: 'absolute', width: LABEL.w },
  phone: { textAlign: 'center', color: 'rgba(255, 255, 255, 0.62)' },
});
