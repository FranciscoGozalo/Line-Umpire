/* Looking back: the first screen of an iPhone Duo that is open. Line calling is set up and run with it closed, on the
   fence; opened, it is for looking back over a session. The sessions are on the left, newest first (each is a calls
   file kept beside the test clips when calling stops), and for the one chosen: its totals, the court from above with
   every judged ball where it landed, a way to step through the calls, the list of them, and Share Calls.

   On its side, the sessions are a column on the left and the session fills the rest. Upright, the session's court
   comes first, across the whole width, with the sessions and the calls side by side under it.

   What a session's file says is read by src/core/review.js; nothing here is worked out twice. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, PanResponder, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import * as Sharing from 'expo-sharing';
import { File } from 'expo-file-system';
import { clipsDirectory } from '../clips';
import { COURT } from '../core/geometry';
import {
  PLAN_SHAPE, callDetail, callSpoken, callWords, courtLines, fitPlan, lookBack, nearestShown, placeOf, planFor, sessionWords, shownAt, shownCalls,
  stepFrom,
} from '../core/review';
import { GUIDE, HALO, LINE } from '../ui/camera';
import { Chevron, Disclosure, ShareIcon } from '../ui/icons';
import { C, Card, RoundButton, Row, Rows, Segmented, SIZE, T, Tx, useReduceMotion } from '../ui/kit';
import { useShape } from '../ui/layout';

// the sessions' column: as wide as a page's left column at its narrowest (ui/layout.js)
const SIDE = 264;
const GAP = 16;
const MAP_PAD = 12;
// a call's row is a button: 44 points
const ROW = SIZE.control;
// the line the calls are stepped along: its thumb, and the rail the thumb runs on
const THUMB = 14;
const RAIL = 3;
// the court's own ground, a shade above the card it lies on
const SURFACE = '#1E2622';
const COLOUR = { in: C.go, out: C.stop, close: C.warn };
const SHOWS = [['all', 'All'], ['out', 'Out'], ['close', 'Too Close']];
// what the list says when it has nothing to list
const NOTHING = { all: 'No calls were judged in this session.', out: 'No balls were called out.', close: 'No balls were too close to call.' };
const NONE = [];
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };

// The calls files in the clips folder (calls-….json, named by when calling stopped), newest first.
function callsFiles() {
  const dir = clipsDirectory();
  if (!dir.exists) return [];
  return dir.list()
    .filter((f) => f instanceof File && /^calls-.*\.json$/.test(f.name))
    .sort((a, b) => (a.name < b.name ? 1 : -1));
}

// A session from its file; a file that can't be read is left out (it is still under Test Clips).
function readSession(file) {
  try {
    return { name: file.name, file, ...lookBack(JSON.parse(file.textSync()), file.name) };
  } catch (e) {
    return null;
  }
}

/* The sessions kept on this iPhone: null until the first has been read, then the list as it fills. The files are
   read a few at a time, so a long history never holds the screen up. `made` is the preview's made-up sessions. */
function useSessions(made) {
  const [sessions, setSessions] = useState(() => (made ? made.map((it) => ({ name: it.name, file: it.file, ...lookBack(it.data, it.name) })) : null));
  useEffect(() => {
    if (made) return undefined;
    let live = true;
    let timer = null;
    let files = [];
    try { files = callsFiles(); } catch (e) { files = []; }
    const read = [];
    let i = 0;
    const more = () => {
      timer = null;
      const until = Date.now() + 30;
      while (i < files.length) {
        const session = readSession(files[i++]);
        if (session) read.push(session);
        if (Date.now() >= until) break;
      }
      if (!live) return;
      if (read.length || i >= files.length) setSessions(read.slice());
      if (i < files.length) timer = setTimeout(more, 0);
    };
    more();
    return () => { live = false; if (timer) clearTimeout(timer); };
  }, [made]);
  return sessions;
}

/* The court from above, in a box width by height with MAP_PAD kept clear all round (the card's own margin, which a
   ring round a ball at the plan's very edge may reach into): the phone's end on the left, every ball shown as a dot
   where it landed (green in, red out, yellow too close to call) and the chosen one ringed. Fine lines, as over the
   camera. */
const Court = React.memo(function Court({ width, height, lines, plan, shown, call }) {
  const fit = useMemo(() => fitPlan(plan, width, height, MAP_PAD), [plan, width, height]);
  const ground = useMemo(() => {
    const { painted, play } = courtLines(lines);
    const a = fit.at(-COURT.halfD, -COURT.halfL);
    const b = fit.at(COURT.halfD, COURT.halfL);
    const net = [fit.at(-COURT.halfD - 0.5, 0), fit.at(COURT.halfD + 0.5, 0)];
    const line = (seg, key, opacity) => {
      const p = fit.at(seg[0][0], seg[0][1]);
      const q = fit.at(seg[1][0], seg[1][1]);
      return <Line key={key} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={GUIDE} strokeOpacity={opacity} strokeWidth={LINE} strokeLinecap="round" />;
    };
    return (
      <>
        <Rect x={a.x} y={a.y} width={b.x - a.x} height={b.y - a.y} fill={SURFACE} />
        {painted.map((seg, i) => line(seg, `a${i}`, 0.35))}
        {play.map((seg, i) => line(seg, `p${i}`, 1))}
        <Line x1={net[0].x} y1={net[0].y} x2={net[1].x} y2={net[1].y} stroke={GUIDE} strokeOpacity={0.55} strokeWidth={LINE} strokeDasharray="3 3" />
      </>
    );
  }, [fit, lines]);
  // balls that were in go down first, so an out or a close one is never hidden under them
  const dots = useMemo(() => ['in', 'close', 'out'].flatMap((verdict) => shown
    .filter((c) => c.verdict === verdict && c.x != null)
    .map((c) => {
      const p = fit.at(c.x, c.y);
      return <Circle key={c.n} cx={p.x} cy={p.y} r={verdict === 'in' ? 2.6 : 3.2} fill={COLOUR[verdict]} fillOpacity={verdict === 'in' ? 0.75 : 1} />;
    })), [fit, shown]);
  const phone = fit.at(plan.phone.x, plan.phone.y);
  const ring = call && call.x != null ? fit.at(call.x, call.y) : null;
  const tally = ['in', 'out', 'close'].map((v) => [shown.filter((c) => c.verdict === v).length, v === 'close' ? 'too close to call' : v]).filter(([k]) => k > 0).map(([k, v]) => `${k} ${v}`);
  return (
    <View style={{ width, height }} accessible accessibilityRole="image" accessibilityLabel={`The court from above, the phone’s end on the left. ${tally.length ? tally.join(', ') : 'No balls shown'}.`}>
      <Svg width={width} height={height} pointerEvents="none" {...hidden}>
        {ground}
        <Rect x={phone.x - 4.5} y={phone.y - 9} width={9} height={18} rx={2.5} fill="none" stroke={C.dim} strokeWidth={LINE} />
        {dots}
        {ring ? (
          <>
            <Circle cx={ring.x} cy={ring.y} r={9} fill="none" stroke={HALO} strokeWidth={LINE + 2} />
            <Circle cx={ring.x} cy={ring.y} r={9} fill="none" stroke={C.ink} strokeWidth={LINE} />
            <Circle cx={ring.x} cy={ring.y} r={3.4} fill={COLOUR[call.verdict]} />
          </>
        ) : null}
      </Svg>
      <Tx style={[T.caps, s.phone, { left: phone.x - 30, top: phone.y + 13 }]} maxFontSizeMultiplier={1}>Phone</Tx>
    </View>
  );
});

const STEPS = [{ name: 'increment' }, { name: 'decrement' }];

/* Stepping through the calls: back, on, and between them where you are, over a line that is the session from its
   first call to its last. The line can be touched or dragged along; VoiceOver adjusts it a call at a time. */
function Stepper({ shown, total, call, width, onChoose, onStep }) {
  const track = Math.max(0, width - 2 * SIZE.control - 2 * 12);
  const run = Math.max(0, track - THUMB);
  const latest = useRef(null);
  latest.current = { shown, total, run, onChoose };
  // made once, so a drag is never cut off when the screen redraws
  const pan = useMemo(() => {
    let start = 0;
    const to = (x) => {
      const now = latest.current;
      if (!(now.run > 0)) return;
      const n = shownAt(now.shown, now.total, Math.max(0, Math.min(1, (x - THUMB / 2) / now.run)));
      if (n != null) now.onChoose(n);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      // nothing inside takes touches, so the touch is measured from this view's own left edge
      onPanResponderGrant: (e) => { start = e.nativeEvent.locationX; to(start); },
      onPanResponderMove: (_, g) => to(start + g.dx),
    });
  }, []);
  const x = THUMB / 2 + (call ? placeOf(call.n, total) : 0) * run;
  const where = call ? `call ${call.n} of ${total}` : '';
  return (
    <View style={s.bar}>
      <RoundButton label="Previous Call" style={s.step} disabled={!call || stepFrom(shown, call.n, -1) == null} onPress={() => onStep(-1, true)}>
        <Chevron size={20} />
      </RoundButton>
      <View
        style={s.scrub}
        {...pan.panHandlers}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Call"
        accessibilityValue={{ text: call ? `${callSpoken(call)}, ${where}` : 'No calls shown' }}
        accessibilityActions={STEPS}
        onAccessibilityAction={(e) => onStep(e.nativeEvent.actionName === 'increment' ? 1 : -1, false)}
      >
        <View style={s.scrubInside} pointerEvents="none">
          {call ? (
            <Tx style={[T.sub, T.num]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              <Tx style={s.what}>{callWords(call)}</Tx>
              {` · ${where}`}
            </Tx>
          ) : <Tx style={T.sub} numberOfLines={1}>No calls shown</Tx>}
          <View style={s.track}>
            <View style={s.rail} />
            {call ? <View style={[s.railOn, { width: x }]} /> : null}
            {call ? <View style={[s.thumb, { left: x - THUMB / 2 }]} /> : null}
          </View>
        </View>
      </View>
      <RoundButton label="Next Call" style={s.step} disabled={!call || stepFrom(shown, call.n, 1) == null} onPress={() => onStep(1, true)}>
        <Chevron size={20} dir="right" />
      </RoundButton>
    </View>
  );
}

// One call in the list: its number in the session, its verdict, how far and which line.
const CallRow = React.memo(function CallRow({ call, on, onChoose }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Call ${call.n}, ${callSpoken(call)}`}
      accessibilityState={{ selected: on }}
      onPress={() => onChoose(call.n)}
      style={({ pressed }) => [s.call, on && s.callOn, pressed && s.pressed]}
    >
      {on ? null : <View style={s.rule} />}
      <Tx style={[T.foot, T.num, s.callN]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{`${call.n}`}</Tx>
      <View style={[s.dot, { backgroundColor: COLOUR[call.verdict] }]} />
      <Tx style={[T.sub, s.callName]} numberOfLines={1}>{call.name}</Tx>
      <Tx style={[T.foot, T.num, s.callBy]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{callDetail(call)}</Tx>
    </Pressable>
  );
});

/* The calls, in order, in one column or two (read across). The chosen one is kept in view as the calls are stepped
   through. */
function CallList({ shown, call, columns, show, onChoose, reduce }) {
  const ref = useRef(null);
  const offset = useRef(0);
  const tall = useRef(0);
  const index = call ? shown.findIndex((c) => c.n === call.n) : -1;
  const bring = (animated) => {
    if (index < 0 || !(tall.current > 0) || !ref.current) return;
    const top = Math.floor(index / columns) * ROW;
    let y = null;
    if (top < offset.current) y = top;
    else if (top + ROW > offset.current + tall.current) y = top + ROW - tall.current;
    if (y == null) return;
    offset.current = y;
    ref.current.scrollTo({ y, animated });
  };
  useEffect(() => { bring(!reduce); }, [index]);

  const rows = [];
  for (let i = 0; i < shown.length; i += columns) rows.push(shown.slice(i, i + columns));
  return (
    <ScrollView
      ref={ref}
      style={s.fill}
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={32}
      onScroll={(e) => { offset.current = e.nativeEvent.contentOffset.y; }}
      onLayout={(e) => { tall.current = e.nativeEvent.layout.height; bring(false); }}
    >
      {shown.length === 0 ? <Tx style={[T.sub, s.nothing]}>{NOTHING[show]}</Tx> : null}
      {rows.map((row) => (
        <View key={row[0].n} style={s.pair}>
          {row.map((c) => <CallRow key={c.n} call={c} on={!!call && c.n === call.n} onChoose={onChoose} />)}
          {row.length < columns ? <View style={s.blank} /> : null}
        </View>
      ))}
    </ScrollView>
  );
}

export default function Review({ setNote, initial, onSetUp }) {
  const shape = useShape();
  const reduce = useReduceMotion();
  // With Larger Text on, words are drawn up to a third larger (ui/kit.js), and what sits side by side at the usual
  // size no longer fits: the calls go in one column, and a session's counts go under its name.
  const larger = useWindowDimensions().fontScale > 1.15 || !!(initial && initial.largerText);
  const made = (initial && initial.sessions) || null;
  const sessions = useSessions(made);
  const [name, setName] = useState(() => { const first = made && made[(initial && initial.session) || 0]; return first ? first.name : null; });
  const [show, setShow] = useState(initial && NOTHING[initial.show] ? initial.show : 'all');
  // the call asked for, by its number in the session; the one stood on is the nearest of those shown
  const [at, setAt] = useState((initial && initial.call) || null);

  const session = sessions && sessions.length ? sessions.find((it) => it.name === name) || sessions[0] : null;
  const calls = session ? session.calls : NONE;
  const shown = useMemo(() => shownCalls(calls, show), [calls, show]);
  const plan = useMemo(() => planFor(calls), [calls]);
  const n = shown.some((c) => c.n === at) ? at : nearestShown(shown, at);
  const call = n == null ? null : shown.find((c) => c.n === n);

  const choose = useCallback((k) => setAt(k), []);
  const step = (by, say) => {
    const next = call ? shown.find((c) => c.n === stepFrom(shown, call.n, by)) : null;
    if (!next) return;
    setAt(next.n);
    // VoiceOver stays on the button that was pressed, so it is told where that led
    if (say) AccessibilityInfo.announceForAccessibility(`${callSpoken(next)}, call ${next.n} of ${calls.length}`);
  };
  async function share() {
    try { await Sharing.shareAsync(session.file.uri); } catch (e) { setNote('It could not be shared.'); }
  }

  const { pad, sideways } = shape;
  // the card the court is drawn in, and the court's own box inside the card's margin
  const cardW = Math.max(160, sideways ? shape.innerW - SIDE - GAP : shape.innerW);
  const mapW = cardW - 2 * MAP_PAD;
  // the court keeps its shape, and gives way only where the screen is too low for it and the list under it
  const mapH = Math.round(Math.min(mapW * PLAN_SHAPE, Math.max(120, shape.innerH - (sideways ? 300 : 480))));
  const cardH = mapH + 2 * MAP_PAD;
  const now = Date.now();
  const words = session ? sessionWords(session, now) : null;
  const frame = { paddingTop: pad.top, paddingBottom: pad.bottom, paddingLeft: pad.left, paddingRight: pad.right };

  const heading = (
    <View style={[s.heading, sideways ? s.headingSide : s.headingOver]}>
      <Tx style={T.large} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Line Umpire</Tx>
      <Tx style={T.sub}>Looking back over your sessions.</Tx>
    </View>
  );

  // the sessions: a card as tall as its rows where there is room, and where there isn't, the rows scroll inside it
  const chooser = session ? (
    <View style={s.shrink}>
      <Tx style={[T.caps, s.caps]} accessibilityRole="header">Sessions</Tx>
      <Card style={s.shrink}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Rows>
            {sessions.map((it) => {
              const w = sessionWords(it, now);
              return (
                <Row
                  key={it.name}
                  title={w.day}
                  detail={larger ? `${w.detail} · ${w.counts}` : w.detail}
                  right={larger ? null : <Tx style={[T.foot, T.num]} numberOfLines={1}>{w.counts}</Tx>}
                  label={`${w.title}, ${w.lines}, ${w.counts.replace(' · ', ', ')}`}
                  selected={it === session}
                  onPress={() => { setName(it.name); setAt(null); }}
                />
              );
            })}
          </Rows>
        </ScrollView>
      </Card>
    </View>
  ) : null;

  // the way to the first screen as it is with iPhone Duo closed, and how the lines get called
  const setUp = (
    <Card style={s.setUp}>
      <Row title="Set Up and Settings" onPress={onSetUp} chevron={<Disclosure />} />
    </Card>
  );
  const foot = <Tx style={[T.foot, s.foot, !sideways && s.fill]}>To call the lines, close iPhone Duo and put it on the fence, on its side.</Tx>;

  const head = session ? (
    <View style={s.head}>
      <View style={s.headText}>
        <Tx style={T.title} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{words.title}</Tx>
        <Tx style={[T.foot, T.num]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{words.summary}</Tx>
      </View>
      <Segmented snug label="Calls Shown" value={show} onChange={setShow} options={SHOWS} />
      <RoundButton label={`Share the calls of ${words.title}`} onPress={share}>
        <ShareIcon />
      </RoundButton>
    </View>
  ) : null;

  const map = session ? (
    <Card>
      <Court width={cardW} height={cardH} lines={session.lines} plan={plan} shown={shown} call={call} />
      <Stepper shown={shown} total={calls.length} call={call} width={mapW} onChoose={choose} onStep={step} />
    </Card>
  ) : null;

  const list = session ? (
    <CallList key={`${session.name} ${show}`} shown={shown} call={call} columns={sideways && !larger ? 2 : 1} show={show} onChoose={choose} reduce={reduce} />
  ) : null;

  // nothing kept yet: the court, empty, and where sessions come from. Until the files have been looked at, nothing.
  const none = sessions && !session ? (
    <View style={s.none}>
      <Card>
        <Court width={cardW} height={cardH} lines="singles" plan={plan} shown={NONE} call={null} />
      </Card>
      <View style={s.noneWords}>
        <Tx style={T.title} accessibilityRole="header">No Sessions Yet</Tx>
        <Tx style={[T.sub, s.centre]}>Sessions appear here after calling. Calling is done with iPhone Duo closed, on its side on the fence.</Tx>
      </View>
    </View>
  ) : <View style={s.fill} />;

  if (sideways) {
    return (
      <View style={[s.page, s.across, frame]}>
        <View style={s.side}>
          {heading}
          {chooser}
          <View style={s.fill} />
          {setUp}
          {foot}
        </View>
        {session ? <View style={s.main}>{head}{map}{list}</View> : <View style={s.main}>{none}</View>}
      </View>
    );
  }
  return (
    <View style={[s.page, s.upright, frame]}>
      {heading}
      {session ? <View style={s.over}>{head}{map}</View> : none}
      {session ? (
        <View style={s.under}>
          <View style={s.side}>{chooser}</View>
          {list}
        </View>
      ) : null}
      <View style={s.strip}>
        {setUp}
        {foot}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, backgroundColor: C.bg, gap: GAP },
  across: { flexDirection: 'row' },
  upright: { gap: 12 },
  side: { width: SIDE, gap: 12 },
  shrink: { flexShrink: 1 },
  // as a group's own heading sits over its card (ui/kit.js)
  caps: { marginLeft: 16, marginBottom: 8 },
  heading: { gap: 8 },
  headingSide: { marginTop: 4, marginBottom: 8 },
  headingOver: { marginBottom: 4 },
  setUp: { width: SIDE },
  foot: { color: C.faint, marginHorizontal: 4 },
  main: { flex: 1, minWidth: 0, gap: 12 },
  over: { gap: 12 },
  under: { flex: 1, flexDirection: 'row', gap: GAP },
  // upright, the way to Set Up and the line about calling share the foot of the page
  strip: { flexDirection: 'row', alignItems: 'center', gap: GAP },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headText: { flex: 1, minWidth: 0 },
  phone: { position: 'absolute', width: 60, textAlign: 'center', color: C.faint },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: MAP_PAD, paddingBottom: MAP_PAD },
  step: { backgroundColor: C.raised },
  scrub: { flex: 1, height: SIZE.control, justifyContent: 'center' },
  scrubInside: { gap: 4 },
  what: { color: C.ink, fontWeight: '600' },
  track: { height: THUMB },
  rail: { position: 'absolute', left: 0, right: 0, top: (THUMB - RAIL) / 2, height: RAIL, borderRadius: RAIL / 2, backgroundColor: C.raised },
  railOn: { position: 'absolute', left: 0, top: (THUMB - RAIL) / 2, height: RAIL, borderRadius: RAIL / 2, backgroundColor: C.ink },
  thumb: { position: 'absolute', top: 0, width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: C.ink },
  pair: { flexDirection: 'row', gap: GAP },
  call: { flex: 1, height: ROW, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 8, borderRadius: 10 },
  // the place of a call that isn't there, at the end of an odd number of them: as wide as a call
  blank: { flex: 1, paddingHorizontal: 8 },
  callOn: { backgroundColor: C.card },
  pressed: { opacity: 0.7 },
  rule: { position: 'absolute', top: 0, left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: C.line },
  // room for four figures: a session keeps at most 4,000 bounces
  callN: { width: 34, color: C.faint },
  dot: { width: 8, height: 8, borderRadius: 4 },
  callName: { color: C.ink },
  callBy: { flex: 1, textAlign: 'right' },
  nothing: { paddingVertical: 24, textAlign: 'center' },
  none: { flex: 1, justifyContent: 'center', gap: 20 },
  noneWords: { alignItems: 'center', gap: 6, paddingHorizontal: 24 },
  centre: { textAlign: 'center', maxWidth: 420 },
});
