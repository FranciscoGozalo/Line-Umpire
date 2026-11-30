/* Following another phone: the second phone's view of the live link (src/follow.js asks the server; the formats are
   src/core/live.js's). The same screen in Safari, from the link or its QR code (the site serves the app's own web
   build: App.js opens this for /l/<id>), and in the app (Follow Another Phone, from the first screen).

   Made for a phone held in the hand, upright first, and read at a glance:
   - how the link is: Live (green), Last heard from the phone 2 min ago (yellow), Calling has stopped (grey);
   - the latest call, large ("OUT", "FAULT", "IN"), in Calling's own words under it ("Out by 4.2 cm · baseline");
   - with a match on, the score as a scoreboard shows it, a Point button for each side by its name, and Undo: the same
     rules as the Apple Watch's buttons, and a point given here shows at once, confirmed by the phone on the fence,
     whose chair calls the score;
   - the court from above with the session's calls, and the list of them, newest first.
   Any call, in the list, on the court or the latest, opens from above (CallView.js), with Previous and Next. Nothing
   here moves by itself, so there is nothing for Reduce Motion to still. Where the window is wide (an iPhone on its
   side, an iPhone Duo open on its side) the list is a column of its own on the right.

     id       the link's id; made, the browser preview's made-up answer (src/follow.js); onBack, the way back in the
              app (none in Safari); view, the call open from above as the preview opens it (1: the latest) */
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { liveCounts } from '../core/live';
import { PLAN_SHAPE, callSpoken, callWords, planFor, serveWords } from '../core/review';
import { useFollow } from '../follow';
import { Disclosure, UndoIcon } from '../ui/icons';
import { Button, C, Card, SIZE, T, Tx } from '../ui/kit';
import { BackButton, useShape } from '../ui/layout';
import { COLOUR, CourtPlan } from '../ui/plan';
import CallView from './CallView';

// the calls listed at first, and how many more each Show Earlier Calls adds
const LISTED = 30;
const TONE = { live: C.go, warn: C.warn, quiet: C.dim, gone: C.dim };
const BIG = { out: 'OUT', in: 'IN', close: 'TOO CLOSE TO CALL' };
const bigWord = (c) => (c.serve && c.verdict === 'out' ? 'FAULT' : BIG[c.verdict]);
// "Call 38 · far half", or for a serve "Call 40 · Serve · deuce court"
const where = (c) => [`Call ${c.n}`, serveWords(c) || (c.half ? `${c.half} half` : null), c.muted ? 'muted, so not said' : null].filter(Boolean).join(' · ');

function StatusPill({ status }) {
  const colour = TONE[status.tone] || C.dim;
  return (
    <View style={s.pill} accessible accessibilityRole="text" accessibilityLabel={status.title} accessibilityLiveRegion="polite">
      <View style={[s.pillDot, { backgroundColor: colour }]} />
      <Tx style={[s.pillText, { color: status.tone === 'live' ? C.ink : colour }]} numberOfLines={2}>{status.title}</Tx>
    </View>
  );
}

// The latest call, large: touched, it opens from above. Its word as large as the card's width takes on one line
// (heavy capitals are about two thirds of their size wide), as CallView sizes its verdict.
const bigSize = (word, width, most) => Math.max(26, Math.min(most, Math.floor(width / (word.length * 0.68))));

// low: a screen on its side, where the score must still be in view under it
function Latest({ call, width, low, onOpen }) {
  if (!call) {
    return (
      <Card style={s.latest}>
        <Tx style={[T.title, s.none]}>No calls yet</Tx>
        <Tx style={T.sub}>The latest call shows here, large, as soon as it is made.</Tx>
      </Card>
    );
  }
  const word = bigWord(call);
  const size = bigSize(word, width - 36 - 28, low ? 44 : 64);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`The latest call: ${callSpoken(call)}, call ${call.n}`}
      accessibilityHint="Opens it from above."
      accessibilityLiveRegion="polite"
      onPress={() => onOpen(call.n)}
      style={({ pressed }) => [s.card, s.latest, pressed && s.pressed]}
    >
      <View style={s.latestTop}>
        <Tx style={[s.big, { color: COLOUR[call.verdict], fontSize: size, lineHeight: Math.round(size * 1.1) }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1}>{word}</Tx>
        <Disclosure />
      </View>
      <Tx style={[T.head, T.num]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{callWords(call)}</Tx>
      <Tx style={[T.foot, T.num]} numberOfLines={1}>{where(call)}</Tx>
    </Pressable>
  );
}

/* The score as a scoreboard shows it, as the Watch's does: a row a side, the server's ball, the finished sets faint,
   the set in play and the game in play. */
function Scoreboard({ match }) {
  const label = match.over
    ? `Match over: ${match.names[match.winner === 1 ? 1 : 0]} won, ${match.line}`
    : `Score: ${match.names[0]} against ${match.names[1]}, ${match.line}, ${match.names[match.server]} to serve`;
  const row = (side) => (
    <View style={s.boardRow} key={side}>
      <View style={[s.ball, { opacity: !match.over && match.server === side ? 1 : 0 }]} />
      <Tx style={[T.head, s.boardName]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{match.names[side]}</Tx>
      {match.sets.map((g, i) => <Tx key={i} style={[T.body, T.num, s.boardSet]}>{`${g[side]}`}</Tx>)}
      <Tx style={[T.head, T.num, s.boardGames]}>{`${match.games[side]}`}</Tx>
      <Tx style={[T.head, T.num, s.boardPoints]}>{match.points[side]}</Tx>
    </View>
  );
  return (
    <View style={s.board} accessible accessibilityLabel={label} accessibilityLiveRegion="polite">
      {row(0)}
      {row(1)}
    </View>
  );
}

// A point to one side: "Point" over its name, a ball beside it while it serves.
function PointButton({ name, serving, onPress, disabled }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Point to ${name}`}
      accessibilityHint={serving ? `${name} is serving` : undefined}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.point, { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }]}
    >
      <Tx style={s.pointCaps} maxFontSizeMultiplier={1.1}>Point</Tx>
      <View style={s.pointName}>
        {serving ? <View style={[s.ball, s.ballInk]} /> : null}
        <Tx style={s.pointText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.1}>{name}</Tx>
      </View>
    </Pressable>
  );
}

/* can: the fence phone is calling and was heard from just now, so a point sent from here reaches it in time (it lets
   go of one it hasn't taken within 20 seconds). */
function MatchCard({ match, can, busy, note, onPoint, onUndo }) {
  return (
    <Card style={s.matchCard}>
      <Scoreboard match={match} />
      {match.over ? (
        <Tx style={[T.head, s.won]}>{`Game, set and match, ${match.names[match.winner === 1 ? 1 : 0]}.`}</Tx>
      ) : (
        <View style={s.points}>
          {[0, 1].map((side) => (
            <PointButton key={side} name={match.names[side]} serving={match.server === side} disabled={!can || busy} onPress={() => onPoint(side)} />
          ))}
        </View>
      )}
      <Button title="Undo" label="Undo the Last Point" size="card" icon={<UndoIcon size={20} />} disabled={!can || busy || !match.canUndo} onPress={onUndo} />
      <Tx style={[T.foot, note && s.noteWords]} accessibilityLiveRegion="polite">
        {note || (busy ? 'Sent. The phone on the fence calls the score.' : can ? 'The chair on the fence calls the score after each point.' : 'Points can be given here once the phone on the fence is heard from again.')}
      </Tx>
    </Card>
  );
}

function CallRow({ call, onOpen }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Call ${call.n}, ${callSpoken(call)}`}
      accessibilityHint="Opens the call from above."
      onPress={() => onOpen(call.n)}
      style={({ pressed }) => [s.row, pressed && s.rowPressed]}
    >
      <Tx style={[T.foot, T.num, s.rowN]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{`${call.n}`}</Tx>
      <View style={[s.dot, { backgroundColor: COLOUR[call.verdict] }]} />
      <View style={s.rowWords}>
        <Tx style={[T.body, T.num]} numberOfLines={2}>{callWords(call)}</Tx>
        {call.serve ? <Tx style={T.foot} numberOfLines={1}>{serveWords(call)}</Tx> : null}
      </View>
      <Disclosure />
    </Pressable>
  );
}

function CallList({ calls, onOpen }) {
  const [shown, setShown] = useState(LISTED);
  const newest = useMemo(() => calls.slice(-shown).reverse(), [calls, shown]);
  if (!calls.length) return null;
  return (
    <View style={s.listWrap}>
      <Tx style={[T.caps, s.listTitle]} accessibilityRole="header">Calls</Tx>
      <Card>
        {newest.map((c, i) => (
          <React.Fragment key={c.n}>
            {i > 0 ? <View style={s.rule} /> : null}
            <CallRow call={c} onOpen={onOpen} />
          </React.Fragment>
        ))}
        {calls.length > shown ? (
          <>
            <View style={s.rule} />
            <Pressable accessibilityRole="button" onPress={() => setShown((n) => n + 50)} style={({ pressed }) => [s.row, pressed && s.rowPressed]}>
              <Tx style={[T.body, s.more]}>Show Earlier Calls</Tx>
            </Pressable>
          </>
        ) : null}
      </Card>
    </View>
  );
}

export default function Viewer({ id, made = null, onBack, view = null }) {
  const shape = useShape();
  const f = useFollow(id, made);
  const { calls, state, status } = f;
  const [looking, setLooking] = useState(() => (view && calls.length ? (view > 1 ? view : calls[calls.length - 1].n) : null));
  const plan = useMemo(() => planFor(calls), [calls]);
  const lines = state && state.lines === 'doubles' ? 'doubles' : 'singles';
  const last = calls.length ? calls[calls.length - 1] : null;
  const total = Math.max(state && Number.isFinite(state.total) ? state.total : 0, last ? last.n : 0);

  // in Safari, the tab says what it is
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.title = `Line Umpire · ${status.title}`;
  }, [status.title]);

  const { pad, w } = shape;
  // on its side (an iPhone, an iPhone Duo open) the calls are a column of their own beside the rest
  const wide = shape.sideways && w - pad.left - pad.right >= 600;
  const columnW = Math.min(wide ? Math.round((w - pad.left - pad.right - 24) * 0.56) : w - pad.left - pad.right, 560);
  const planW = columnW;
  const planH = Math.round(planW * PLAN_SHAPE);

  const head = (
    <View style={s.head}>
      <View style={s.headRow}>
        {onBack ? <BackButton onPress={onBack} label="Back" /> : null}
        <StatusPill status={status} />
        {/* the app's name, where the status leaves room for it */}
        {status.title.length <= 24 ? <Tx style={[T.caps, s.name]} numberOfLines={1}>Line Umpire</Tx> : null}
      </View>
      {status.detail ? <Tx style={[T.foot, s.detail]}>{status.detail}</Tx> : null}
    </View>
  );

  // a link that has ended, or never was, with nothing to show of it
  if (f.ended && !calls.length && !state) {
    return (
      <View style={[s.root, { paddingTop: pad.top, paddingLeft: pad.left, paddingRight: pad.right, paddingBottom: pad.bottom }]}>
        {onBack ? <View style={s.headRow}><BackButton onPress={onBack} label="Back" /></View> : null}
        <View style={s.endWrap}>
          <Tx style={T.caps}>Line Umpire</Tx>
          <Tx style={T.large} accessibilityRole="header">{status.title}</Tx>
          <Tx style={T.sub}>{status.detail}</Tx>
        </View>
      </View>
    );
  }

  const match = f.match && state && state.calling && !f.ended ? f.match : null;
  const court = (
    <View style={s.courtWrap}>
      <View style={s.countsRow}>
        <Tx style={[T.head, T.num]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{state ? liveCounts(state) : ' '}</Tx>
        <Tx style={T.foot}>{lines === 'doubles' ? 'Doubles' : 'Singles'}</Tx>
      </View>
      <Card style={s.planCard}>
        <CourtPlan width={planW} height={planH} lines={lines} plan={plan} shown={calls} onPick={setLooking} />
      </Card>
      {calls.length ? <Tx style={T.foot}>The court from above, the phone’s end on the left. Touch a ball to see its call close up.</Tx> : null}
    </View>
  );
  const first = (
    <>
      {head}
      <Latest call={last} width={columnW} low={shape.h < 500} onOpen={setLooking} />
      {match ? <MatchCard match={match} can={f.fresh} busy={f.busy} note={f.note} onPoint={f.point} onUndo={f.undo} /> : null}
      {court}
    </>
  );
  const list = <CallList calls={calls} onOpen={setLooking} />;

  return (
    <View style={s.root}>
      {wide ? (
        <View style={[s.wide, { paddingLeft: pad.left, paddingRight: pad.right }]}>
          <ScrollView style={{ width: columnW, flexGrow: 0, flexShrink: 0 }} contentContainerStyle={[s.column, { paddingTop: pad.top, paddingBottom: pad.bottom + 12 }]} showsVerticalScrollIndicator={false}>
            {first}
          </ScrollView>
          <ScrollView style={s.fill} contentContainerStyle={[s.column, { paddingTop: pad.top + 52, paddingBottom: pad.bottom + 12 }]}>
            {calls.length ? list : <Tx style={T.foot}>The calls are listed here as they are made.</Tx>}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingTop: pad.top, paddingBottom: pad.bottom + 16, paddingLeft: pad.left, paddingRight: pad.right, alignItems: 'center' }}>
          <View style={[s.column, { width: columnW }]}>
            {first}
            {list}
          </View>
        </ScrollView>
      )}
      {looking != null ? (
        <CallView calls={calls} n={looking} total={total} plan={plan} lines={lines} onStep={setLooking} onClose={() => setLooking(null)} />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  fill: { flex: 1 },
  wide: { flex: 1, flexDirection: 'row', gap: 24 },
  column: { gap: 16 },
  head: { gap: 6 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: SIZE.control },
  name: { flex: 1, textAlign: 'right', color: C.faint },
  detail: { marginLeft: 2 },
  pill: { flexShrink: 1, minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 5, borderRadius: 16, backgroundColor: C.raised },
  pillDot: { width: 9, height: 9, borderRadius: 4.5 },
  pillText: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  card: { backgroundColor: C.card, borderRadius: SIZE.radius, overflow: 'hidden' },
  latest: { padding: 18, gap: 4 },
  latestTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  big: { flexShrink: 1, fontWeight: '900', letterSpacing: 2 },
  none: { color: C.dim },
  pressed: { opacity: 0.7 },
  matchCard: { padding: 16, gap: 12 },
  board: { gap: 6 },
  boardRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 30 },
  boardName: { flex: 1 },
  boardSet: { color: C.dim, minWidth: 14, textAlign: 'center' },
  boardGames: { minWidth: 18, textAlign: 'center' },
  boardPoints: { color: C.ball, minWidth: 34, textAlign: 'right' },
  ball: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.ball },
  ballInk: { backgroundColor: C.goInk },
  points: { flexDirection: 'row', gap: 10 },
  point: { flex: 1, minHeight: 64, borderRadius: 18, backgroundColor: C.go, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 8 },
  pointCaps: { color: C.goInk, fontSize: 12, fontWeight: '600', opacity: 0.8 },
  pointName: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  pointText: { color: C.goInk, fontSize: 18, fontWeight: '800', flexShrink: 1 },
  won: { color: C.go },
  noteWords: { color: C.warn },
  courtWrap: { gap: 8 },
  countsRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginHorizontal: 4 },
  planCard: { alignItems: 'center' },
  listWrap: { gap: 8 },
  listTitle: { marginLeft: 16 },
  row: { minHeight: SIZE.row, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 8 },
  rowPressed: { backgroundColor: C.raised },
  rowN: { width: 34, color: C.faint },
  dot: { width: 8, height: 8, borderRadius: 4 },
  rowWords: { flex: 1, gap: 1 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: C.edge, marginLeft: 16 },
  more: { color: C.go },
  endWrap: { flex: 1, justifyContent: 'center', gap: 10, maxWidth: 520, alignSelf: 'center', width: '100%' },
});
