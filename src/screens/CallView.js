/* One call, looked at as a line-call replay shows it: opened by touching a call wherever it is listed or drawn (in
   Calling's list and bar, in Review's list and on its court), laid over the screen it was opened from, which carries
   on underneath (calling never stops for it) and is just as it was when this is closed.

   - The close-up from above, edge to edge: the line the call was about at its true width (5 cm), the ball's mark
     where it landed, the gap between them measured, and a faint ring for how far this camera can be off there
     (src/core/closeup.js says how each is placed). This camera is not Hawk-Eye, and the ring says so.
   - The verdict, large, and the call in Calling's own words ("Out by 4.2 cm · baseline"; a serve's, "Fault by 4.2 cm ·
     service line", with which serve and which box under it).
   - The court from above: this ball ringed, its way in (solid) and on (dashed), the session's other balls faint; for
     a serve, the service box it was judged against.
   - Previous and Next: buttons in a glass capsule at the foot (in the strip of a closed, upright iPhone Duo), a swipe
     across the view, and for VoiceOver the call itself is adjustable.

   Upright, the close-up runs across the top; on its side, down the side with the larger safe area (under the
   Dynamic Island or the system's pill, as the camera's picture does), with everything else on the other side.

   What it is given:
     calls    the calls to step through, oldest first, as review.js readCall makes them
     n        the number of the one shown; total, how many calls the session has
     others   every call of the session, drawn faintly on the court (calls, if not given)
     plan     the court's plan (review.js planFor of others); lines 'singles' or 'doubles'
     onStep   (n) => another call chosen; onClose, the way out */
import React, { useMemo, useRef } from 'react';
import { AccessibilityInfo, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import { COURT, STRIPS } from '../core/geometry';
import { closeUp, closeUpArea, outline, scaleBar } from '../core/closeup';
import { headingOf } from '../core/path';
import { PLAN_SHAPE, callSpoken, callWords, distance, planFor, serveWords, stepFrom } from '../core/review';
import { HALO, LINE } from '../ui/camera';
import { Chevron, CloseIcon } from '../ui/icons';
import { Glass } from '../ui/glass';
import { RoundButton, Tx } from '../ui/kit';
import { Strip, useShape } from '../ui/layout';
import { CourtPlan, DOT, verdictColour } from '../ui/plan';
import { BRAND, COURT as LOOK, themed, useColours, useType } from '../ui/theme';

const GUTTER = 16;
const NAV_H = 50;
// the close-up's ground: a picture of the court, as the court from above is (ui/theme.js COURT), the same in light and
// dark: the court a shade lighter than the run-off round it, and its lines painted white
const OUTSIDE = LOOK.run;
const COURTSIDE = LOOK.surface;
const PAINT = LOOK.paint;
const VERDICT = { out: 'OUT', in: 'IN', close: 'TOO CLOSE TO CALL' };
// the verdict as drawn: a serve out of its box is a fault
const verdictOf = (call) => (call.serve && call.verdict === 'out' ? 'FAULT' : VERDICT[call.verdict]);
const STEPS = [{ name: 'increment' }, { name: 'decrement' }];
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pathOfPoints = (pts) => `${pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')} Z`;

/* Where everything goes, from the screen's size and its safe areas alone.
     close  the close-up's box, edge to edge; focus the part of it the line and the mark are fitted into (inside the
            safe areas and clear of the glass buttons over it)
     info   the column of words, the court and (unless strip) the capsule of Previous and Next at its foot */
function layoutFor({ w, h, inset, strip }) {
  const top = inset.top || 0;
  const left = inset.left || 0;
  const right = inset.right || 0;
  const bottom = inset.bottom > 0 ? inset.bottom : 12;
  if (w > h) {
    // the close-up on the side with the larger safe area; the words inside the safe area on the other
    const onLeft = left >= right;
    const cw = Math.round(clamp(w * 0.47, 260, h * 1.25));
    const close = { x: onLeft ? 0 : w - cw, y: 0, w: cw, h };
    const focus = {
      x: close.x + (onLeft ? left : 0) + 8,
      y: Math.max(top, 8) + 52,
      w: cw - (onLeft ? left : right) - 16,
      h: h - Math.max(top, 8) - 52 - bottom - 8,
    };
    const x0 = onLeft ? cw + GUTTER + 4 : Math.max(left, 0) + GUTTER;
    const x1 = onLeft ? w - Math.max(right, 0) - GUTTER : w - cw - GUTTER - 4;
    return { sideways: true, close, focus, info: { x: x0, y: Math.max(top, 0) + 14, w: x1 - x0, h: h - Math.max(top, 0) - 14 - bottom - 6 } };
  }
  // upright: the close-up across the top, clear of a strip down the side (the strip holds Previous and Next)
  const cw = strip ? (strip.side === 'right' ? w - right : w - left) : w;
  const cx = strip && strip.side === 'left' ? left : 0;
  const ch = Math.round(clamp(h * 0.42, 220, cw * 1.05));
  const close = { x: cx, y: 0, w: cw, h: ch };
  const focus = { x: cx + 8 + (strip ? 0 : left), y: top + 60, w: cw - 16 - (strip ? 0 : left + right), h: ch - top - 68 };
  const ix = cx + (strip ? 0 : left) + GUTTER;
  const iw = cw - (strip ? 0 : left + right) - 2 * GUTTER;
  return { sideways: false, close, focus, info: { x: ix, y: ch + 14, w: iw, h: h - ch - 14 - bottom - 6 } };
}

/* The close-up: the line, the mark, the gap and the ring, at one scale (points to a metre: k), fitted into the
   focus; the ground runs to the box's own edges. */
const CloseUp = React.memo(function CloseUp({ call, lines, box, focus }) {
  const T = useType();
  const s = useS();
  const c = useMemo(() => (call ? closeUp(call, lines) : null), [call, lines]);
  const drawing = useMemo(() => {
    if (!c) return null;
    const area = closeUpArea(c);
    // the box's x runs along the court (away from the phone), its y across it (the phone's right is down), as on
    // the court from above, so the close-up is a magnifying glass over the ringed ball
    const k = Math.min(focus.w / (area.y1 - area.y0), focus.h / (area.x1 - area.x0));
    const mx = (area.x0 + area.x1) / 2;
    const my = (area.y0 + area.y1) / 2;
    const fx = focus.x - box.x + focus.w / 2;
    const fy = focus.y - box.y + focus.h / 2;
    const at = (x, y) => ({ x: fx + (y - my) * k, y: fy + (x - mx) * k });
    // what of the court the box shows (with a little over), so nothing far off it is drawn: the court and its lines
    // are tens of metres long, thousands of points at this scale
    const seen = { x0: mx - fy / k - 0.05, x1: mx + (box.h - fy) / k + 0.05, y0: my - fx / k - 0.05, y1: my + (box.w - fx) / k + 0.05 };
    const rect = (x0, x1, y0, y1) => {
      const cx0 = Math.max(x0, seen.x0);
      const cx1 = Math.min(x1, seen.x1);
      const cy0 = Math.max(y0, seen.y0);
      const cy1 = Math.min(y1, seen.y1);
      if (!(cx1 > cx0 && cy1 > cy0)) return null;
      const a = at(cx0, cy0);
      const b = at(cx1, cy1);
      return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
    };
    // the lines of the court being played; a serve's box is always the singles court's
    const hw = lines === 'doubles' && !call.serve ? COURT.halfD : COURT.halfS;
    const strips = [];
    STRIPS.forEach((r, i) => {
      const painted = rect(r[0], r[1], r[2], r[3]);
      if (painted) strips.push(<Rect key={`a${i}`} {...painted} fill={PAINT} fillOpacity={0.4} />);
      const play = rect(Math.max(r[0], -hw), Math.min(r[1], hw), r[2], r[3]);
      if (play) strips.push(<Rect key={`p${i}`} {...play} fill={PAINT} />);
    });
    const toPts = (pts) => pts.map((p) => at(p[0], p[1]));
    const mark = pathOfPoints(toPts(outline(c, 0)));
    const ring = c.doubt ? pathOfPoints(toPts(outline(c, c.doubt))) : null;
    // the gap, where there is one: from the line's outer edge out to the mark
    let gap = null;
    if (c.gap > 0) {
      const p = at(c.foot[0], c.foot[1]);
      const e = at(c.edge[0], c.edge[1]);
      const len = Math.hypot(e.x - p.x, e.y - p.y) || 1;
      const t = { x: -(e.y - p.y) / len, y: (e.x - p.x) / len };
      const tick = (q) => `M${(q.x - 6 * t.x).toFixed(1)} ${(q.y - 6 * t.y).toFixed(1)} L${(q.x + 6 * t.x).toFixed(1)} ${(q.y + 6 * t.y).toFixed(1)}`;
      const d = `M${p.x.toFixed(1)} ${p.y.toFixed(1)} L${e.x.toFixed(1)} ${e.y.toFixed(1)} ${tick(p)} ${tick(e)}`;
      // the words beside the gap, on whichever side of it has more room in the focus
      const mid = { x: (p.x + e.x) / 2, y: (p.y + e.y) / 2 };
      const away = Math.max(c.a, c.b) * k + 22;
      const sides = [1, -1].map((sgn) => ({ x: mid.x + sgn * t.x * away, y: mid.y + sgn * t.y * away }));
      const fc = { x: fx, y: fy };
      const label = sides.sort((u, v) => Math.hypot(u.x - fc.x, u.y - fc.y) - Math.hypot(v.x - fc.x, v.y - fc.y))[0];
      gap = { d, label };
    }
    // the ball's way in, faint, as far as the view reaches
    const heading = headingOf(call.path, call.x, call.y);
    let way = null;
    if (heading) {
      const from = [c.centre[0] - heading[0] * 4, c.centre[1] - heading[1] * 4];
      const a = at(from[0], from[1]);
      const b = at(c.centre[0], c.centre[1]);
      way = `M${a.x.toFixed(1)} ${a.y.toFixed(1)} L${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
    }
    const bar = scaleBar(k);
    const court = rect(-COURT.halfD, COURT.halfD, -COURT.halfL, COURT.halfL);
    return { k, strips, mark, ring, gap, way, bar, court };
  }, [c, lines, box.x, box.y, focus.x, focus.y, focus.w, focus.h, call]);

  const colour = call ? DOT[call.verdict] : '#FFFFFF';
  const said = !c ? 'Where this ball landed wasn’t kept.' : call.verdict === 'in'
    ? `From above: the ball’s mark ${distance(call.margin)} inside the outer edge of the ${call.line || 'line'}.`
    : `From above: the ball’s mark ${distance(call.margin)} beyond the ${call.line || 'line'}${call.verdict === 'close' ? ', inside the ring of what this camera can tell' : ''}.`;
  return (
    <View style={[s.abs, { left: box.x, top: box.y, width: box.w, height: box.h, backgroundColor: OUTSIDE }]} accessible accessibilityRole="image" accessibilityLabel={said}>
      {drawing ? (
        <Svg width={box.w} height={box.h} pointerEvents="none" {...hidden}>
          {drawing.court ? <Rect {...drawing.court} fill={COURTSIDE} /> : null}
          {drawing.strips}
          {drawing.way ? <Path d={drawing.way} stroke={BRAND.lime} strokeOpacity={0.55} strokeWidth={LINE} strokeDasharray="1 5" strokeLinecap="round" fill="none" /> : null}
          {drawing.ring ? (
            <>
              <Path d={drawing.ring} fill={colour} fillOpacity={0.14} stroke="none" />
              <Path d={drawing.ring} fill="none" stroke={HALO} strokeWidth={LINE + 2} />
              <Path d={drawing.ring} fill="none" stroke={colour} strokeOpacity={0.9} strokeWidth={LINE} strokeDasharray="4 4" />
            </>
          ) : null}
          <Path d={drawing.mark} fill={colour} fillOpacity={0.9} stroke="rgba(0, 0, 0, 0.45)" strokeWidth={1} />
          {drawing.gap ? (
            <>
              <Path d={drawing.gap.d} fill="none" stroke={HALO} strokeWidth={LINE + 2} strokeLinecap="round" />
              <Path d={drawing.gap.d} fill="none" stroke="#FFFFFF" strokeWidth={LINE} strokeLinecap="round" />
            </>
          ) : null}
          <Line x1={focus.x - box.x + 8} y1={focus.y - box.y + focus.h - 6} x2={focus.x - box.x + 8 + drawing.bar * drawing.k} y2={focus.y - box.y + focus.h - 6} stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" />
        </Svg>
      ) : null}
      {drawing && drawing.gap ? (
        <View style={[s.gapLabel, { left: drawing.gap.label.x - 36, top: drawing.gap.label.y - 13 }]} pointerEvents="none" {...hidden}>
          <Tx style={[s.gapText, T.num]} numberOfLines={1} maxFontSizeMultiplier={1}>{distance(c.gap)}</Tx>
        </View>
      ) : null}
      {drawing ? (
        <View style={[s.scale, { left: focus.x - box.x + 4, top: focus.y - box.y + focus.h - 28 }]} pointerEvents="none" {...hidden}>
          <Tx style={[T.foot, s.scaleText]} maxFontSizeMultiplier={1}>{barWords(drawing.bar)}</Tx>
        </View>
      ) : (
        <View style={[s.abs, s.nothing, { left: focus.x - box.x, top: focus.y - box.y, width: focus.w, height: focus.h }]} pointerEvents="none">
          <Tx style={[T.sub, s.centre, s.onCourt]}>Where this ball landed wasn’t kept.</Tx>
        </View>
      )}
    </View>
  );
});

// A scale bar's length in words: "5 cm", "10 cm", "1 m".
const barWords = (m) => (m >= 1 ? `${m} m` : `${Math.round(m * 100)} cm`);

// The verdict's size: as large as it is drawn, smaller where its words would not fit the width on one line (heavy
// capitals are about two thirds of their size wide).
const verdictSize = (words, width) => Math.max(24, Math.min(46, Math.floor(width / (words.length * 0.66))));

// What the doubt at this spot means for this call, in a sentence, and for a serve whose box couldn't be told, what
// that meant; nothing where the file can't say.
function doubtWords(call) {
  const either = call.serve === 'either' ? 'Which box it was served to wasn’t known, so the centre line wasn’t judged.' : null;
  if (!call.doubt) return either;
  const d = distance(call.doubt);
  const said = call.verdict === 'close'
    ? `Out by less than this camera can tell here (${d}), so it was played as ${call.serve ? 'good' : 'in'}.`
    : `This camera is typically within ${d} here: the faint ring.`;
  return either ? `${said} ${either}` : said;
}

// A glass capsule floating over the content (ui/glass.js: Apple's Liquid Glass where the iPhone has it): Previous on
// its left half, Next on its right.
function StepCapsule({ back, on, onStep }) {
  const C = useColours();
  const s = useS();
  const half = (dir, can, title) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dir < 0 ? 'Previous Call' : 'Next Call'}
      accessibilityState={{ disabled: !can }}
      disabled={!can}
      onPress={() => onStep(dir)}
      style={({ pressed }) => [s.half, dir < 0 ? s.halfLeft : s.halfRight, { opacity: !can ? 0.35 : pressed ? 0.6 : 1 }]}
    >
      {dir < 0 ? <Chevron size={18} color={C.ink} /> : null}
      <Tx style={s.halfText} numberOfLines={1} maxFontSizeMultiplier={1.15}>{title}</Tx>
      {dir > 0 ? <Chevron size={18} dir="right" color={C.ink} /> : null}
    </Pressable>
  );
  return (
    <Glass style={s.capsule}>
      {half(-1, back, 'Previous')}
      <View style={s.capsuleRule} />
      {half(1, on, 'Next')}
    </Glass>
  );
}

/* Drawn again only when what it shows changes: under Calling, whose screen is redrawn ten times a second, it
   isn't redrawn with it. */
export default React.memo(function CallView({ calls, n, total, others, plan, lines = 'singles', onStep, onClose }) {
  const C = useColours();
  const T = useType();
  const s = useS();
  const shape = useShape();
  const call = useMemo(() => calls.find((c) => c.n === n) || null, [calls, n]);
  const everyone = others || calls;
  const ownPlan = useMemo(() => plan || planFor(everyone), [plan, everyone]);
  const back = call ? stepFrom(calls, call.n, -1) : null;
  const on = call ? stepFrom(calls, call.n, 1) : null;
  const where = call ? `call ${call.n} of ${Math.max(total || 0, call.n)}` : '';

  const latest = useRef(null);
  latest.current = { calls, call, back, on, onStep, total };
  // stepping: to the call before (−1) or after (1); say spoken where it led, as VoiceOver stays on the button
  const step = (dir, say) => {
    const now = latest.current;
    const to = dir < 0 ? now.back : now.on;
    if (to == null) return;
    now.onStep(to);
    if (say) {
      const next = now.calls.find((c) => c.n === to);
      if (next) AccessibilityInfo.announceForAccessibility(`${callSpoken(next)}, call ${next.n} of ${Math.max(now.total || 0, next.n)}`);
    }
  };
  // a swipe across the view steps: to the left for the next call, to the right for the one before
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > 1.6 * Math.abs(g.dy),
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) < 48 && Math.abs(g.vx) < 0.4) return;
      step(g.dx < 0 ? 1 : -1, true);
    },
    onPanResponderTerminationRequest: () => true,
  }), []);

  const { w, h, inset, strip } = shape;
  const stripSide = strip ? strip.side : null;
  const L = useMemo(() => layoutFor({ w, h, inset, strip }), [w, h, inset.top, inset.left, inset.right, inset.bottom, stripSide]);
  const { info } = L;
  const navInStrip = !L.sideways && !!shape.strip;
  // the column under (or beside) the close-up: the verdict and its words, then the court, then the capsule
  const wordsH = 132;
  const planRoom = info.h - wordsH - (navInStrip ? 0 : NAV_H + 14) - 12;
  const planW = Math.max(120, Math.min(info.w, planRoom / PLAN_SHAPE));
  const planH = Math.max(60, Math.round(Math.min(planW * PLAN_SHAPE, planRoom)));
  const colour = call ? verdictColour(C, call.verdict) : C.dim;
  const doubt = call ? doubtWords(call) : null;
  // a serve: which serve and which box ("Serve · deuce court"), in place of the half, which its box says
  const detail = call ? [serveWords(call) || (call.half ? `${call.half === 'far' ? 'Far' : 'Near'} half` : null), where, call.muted ? 'muted, so not said' : null].filter(Boolean).join(' · ') : '';

  return (
    <View style={[StyleSheet.absoluteFill, s.root]} accessibilityViewIsModal onAccessibilityEscape={onClose} {...swipe.panHandlers}>
      <CloseUp call={call} lines={lines} box={L.close} focus={L.focus} />
      <View style={[s.float, { left: L.close.x + (L.sideways && L.close.x > 0 ? 8 : (shape.inset.left || 0) + 8), top: Math.max(shape.inset.top || 0, 8) + 4 }]}>
        <RoundButton glass label="Close" onPress={onClose}>
          <CloseIcon color={C.ink} />
        </RoundButton>
      </View>

      <View style={[s.abs, { left: info.x, top: info.y, width: info.w, height: info.h }]}>
        {call ? (
          <View
            style={s.words}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel="Call"
            accessibilityValue={{ text: `${callSpoken(call)}, ${where}` }}
            accessibilityActions={STEPS}
            onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1, false)}
          >
            <Tx style={[s.verdict, { color: colour, fontSize: verdictSize(verdictOf(call), info.w), lineHeight: Math.round(verdictSize(verdictOf(call), info.w) * 1.13) }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1}>{verdictOf(call)}</Tx>
            <Tx style={[T.head, T.num]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{call.verdict === 'close' ? [call.by && `${call.by} out`, call.line].filter(Boolean).join(' · ') || 'Out by too little to tell' : callWords(call)}</Tx>
            <Tx style={[T.foot, T.num]} numberOfLines={1}>{detail}</Tx>
            {doubt ? <Tx style={[T.foot, s.doubt]} numberOfLines={2}>{doubt}</Tx> : null}
          </View>
        ) : <View style={s.words}><Tx style={T.sub}>This call is no longer kept.</Tx></View>}
        <View style={s.planRoom}>
          <View style={{ width: planW, height: planH }}>
            <CourtPlan
              width={planW}
              height={planH}
              lines={lines}
              plan={ownPlan}
              shown={everyone}
              call={call}
              faint
            label={call && call.x != null ? `The court from above, the phone’s end on the left: this ball ringed on the ${call.half || 'court'} half${call.box ? `, in the ${call.serve === 'either' ? 'two service boxes it was judged against' : 'service box it was judged against'}` : ''}${call.path ? ', with its way in and on' : ''}, the session’s other balls faint.` : 'The court from above, the phone’s end on the left.'}
            />
          </View>
        </View>
        {navInStrip ? null : (
          <View style={s.navRow}>
            <StepCapsule back={back != null} on={on != null} onStep={(dir) => step(dir, true)} />
          </View>
        )}
      </View>

      {navInStrip ? (
        <Strip
          at={shape.strip}
          others={[
            { title: 'Previous', label: 'Previous Call', icon: Chevron, disabled: back == null, onPress: () => step(-1, true) },
            { title: 'Next', label: 'Next Call', icon: NextChevron, disabled: on == null, onPress: () => step(1, true) },
          ]}
        />
      ) : null}
    </View>
  );
});

function NextChevron(props) {
  return <Chevron {...props} dir="right" />;
}

const useS = themed((C) => StyleSheet.create({
  root: { backgroundColor: C.bg },
  abs: { position: 'absolute' },
  float: { position: 'absolute' },
  words: { gap: 4 },
  verdict: { fontSize: 46, lineHeight: 52, fontWeight: '900', letterSpacing: 1 },
  doubt: { color: C.dim, marginTop: 2 },
  planRoom: { flex: 1, minHeight: 60, alignItems: 'center', justifyContent: 'center' },
  navRow: { height: NAV_H, marginTop: 14, alignItems: 'center' },
  capsule: { height: NAV_H, flexDirection: 'row', alignItems: 'center', borderRadius: NAV_H / 2 },
  half: { height: NAV_H, minWidth: 124, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  halfLeft: { paddingLeft: 14, paddingRight: 18 },
  halfRight: { paddingLeft: 18, paddingRight: 14 },
  halfText: { color: C.ink, fontSize: 16, fontWeight: '600' },
  capsuleRule: { width: StyleSheet.hairlineWidth, height: 24, backgroundColor: C.dark ? C.edge : 'rgba(22, 35, 29, 0.18)' },
  // on the court's own green, whatever the page is
  gapLabel: { position: 'absolute', width: 72, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(12, 28, 20, 0.78)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255, 255, 255, 0.22)' },
  gapText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  scale: { position: 'absolute', width: 80 },
  scaleText: { color: '#FFFFFF' },
  onCourt: { color: 'rgba(255, 255, 255, 0.78)' },
  nothing: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  centre: { textAlign: 'center' },
}));
