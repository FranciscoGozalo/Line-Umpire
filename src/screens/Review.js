/* Looking back over the sessions called so far: each is a calls file kept beside the test clips when calling stops.
   For the one chosen: its totals, the court from above with every judged ball where it landed, a way to step through
   the calls, the list of them, and Share Calls. Touching a call in the list, or a ball on the court, opens it from
   above (CallView.js), over this screen, which is as it was when that is closed.

   On an iPhone Duo that is open it is the first screen, both at once: on its side, the sessions are a column on the
   left and the session fills the rest; upright, the session's court comes first, across the whole width, with the
   sessions and the calls side by side under it.

   Everywhere else it is opened from the first screen (Sessions) and is two pages: the sessions, newest first, then
   the one chosen, its court and its calls (on its side, the court on the left and the calls on the right).

   A session is deleted from its row (swiped left, as in Mail, or VoiceOver's Delete) or from its own page (the trash
   beside Share), always asked first (ui/ask.js); its row then closes up, and the open Duo goes on to the next one
   (src/core/deleting.js says what goes and what is shown next; src/sessions.js deletes it, as Test Clips does).

   What a session's file says is read by src/core/review.js; nothing here is worked out twice. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, PanResponder, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import * as Sharing from 'expo-sharing';
import { clipsDuring, deleteQuestion, shownAfter } from '../core/deleting';
import {
  PLAN_SHAPE, callDetail, callSpoken, callWords, lookBack, nearestShown, placeOf, planFor, sessionWords, shownAt, shownCalls, stepFrom,
} from '../core/review';
import { callsFiles, clipNames, deleteSession, readSession } from '../sessions';
import { useAsk } from '../ui/ask';
import { FeatureCard } from '../ui/feature';
import { Echo, Ground } from '../ui/ground';
import { Chevron, Disclosure, ShareIcon, TrashIcon } from '../ui/icons';
import { Card, RoundButton, Row, Rows, Segmented, SIZE, Tx, useReduceMotion } from '../ui/kit';
import { BackButton, Page, Strip, useShape } from '../ui/layout';
import { CourtPlan, MAP_PAD, verdictColour } from '../ui/plan';
import { BRAND, themed, useColours, useType } from '../ui/theme';
import { SwipeRow } from '../ui/swipeRow';
import CallView from './CallView';

// the sessions' column: as wide as a page's left column at its narrowest (ui/layout.js)
const SIDE = 264;
const GAP = 16;
// a call's row is a button: 44 points
const ROW = SIZE.control;
// the line the calls are stepped along: its thumb, and the rail the thumb runs on
const THUMB = 14;
const RAIL = 3;
// the stepper under the court: a 44-point row and the card's margin under it
const STEPPER = SIZE.control + MAP_PAD;
// the narrowest a column of calls can be with each row's words whole
const LIST_LEAST = 276;
const SHOWS = [['all', 'All'], ['out', 'Out'], ['close', 'Too Close']];
// what the list says when it has nothing to list
const NOTHING = { all: 'No calls were judged in this session.', out: 'No balls were called out.', close: 'No balls were too close to call.' };
const NONE = [];
// VoiceOver's action on a session's row
const DELETE = [{ name: 'delete', label: 'Delete' }];
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };

/* The sessions kept on this iPhone: null until the first has been read, then the list as it fills. The files are
   read a few at a time, so a long history never holds the screen up. `made` is the preview's made-up sessions.
   drop(name) takes a deleted one out of the list, and the reading still going on never brings it back. */
function useSessions(made) {
  const [sessions, setSessions] = useState(() => (made ? made.map((it) => ({ name: it.name, file: it.file, ...lookBack(it.data, it.name) })) : null));
  const dropped = useRef(new Set());
  const drop = useCallback((name) => {
    dropped.current.add(name);
    setSessions((list) => (list ? list.filter((it) => it.name !== name) : list));
  }, []);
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
      if (read.length || i >= files.length) setSessions(read.filter((it) => !dropped.current.has(it.name)));
      if (i < files.length) timer = setTimeout(more, 0);
    };
    more();
    return () => { live = false; if (timer) clearTimeout(timer); };
  }, [made]);
  return [sessions, drop];
}

const STEPS = [{ name: 'increment' }, { name: 'decrement' }];

/* Stepping through the calls: back, on, and between them where you are, over a line that is the session from its
   first call to its last. The line can be touched or dragged along; VoiceOver adjusts it a call at a time. */
function Stepper({ shown, total, call, width, onChoose, onStep }) {
  const s = useS();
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
  // where the line is short (a narrow screen), the call's own words alone (the list says which it is), and where it
  // is shorter still, only what it was
  const said = !call ? '' : track >= 180 ? callWords(call) : call.name;
  return (
    <View style={s.bar}>
      <RoundButton look="lime" label="Previous Call" disabled={!call || stepFrom(shown, call.n, -1) == null} onPress={() => onStep(-1, true)}>
        <Chevron size={20} color={BRAND.lime} />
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
            <Tx style={[s.scrubWords, s.num]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              <Tx style={s.what}>{said}</Tx>
              {track >= 300 ? ` · ${where}` : ''}
            </Tx>
          ) : <Tx style={s.scrubWords} numberOfLines={1}>No calls shown</Tx>}
          <View style={s.track}>
            <View style={s.rail} />
            {call ? <View style={[s.railOn, { width: x }]} /> : null}
            {call ? <View style={[s.thumb, { left: x - THUMB / 2 }]} /> : null}
          </View>
        </View>
      </View>
      <RoundButton look="lime" label="Next Call" disabled={!call || stepFrom(shown, call.n, 1) == null} onPress={() => onStep(1, true)}>
        <Chevron size={20} dir="right" color={BRAND.lime} />
      </RoundButton>
    </View>
  );
}

// One call in the list: its number in the session, its verdict, how far and which line. Touched, it opens.
const CallRow = React.memo(function CallRow({ call, on, first, onOpen }) {
  const C = useColours();
  const T = useType();
  const s = useS();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Call ${call.n}, ${callSpoken(call)}`}
      accessibilityHint="Opens the call from above."
      accessibilityState={{ selected: on }}
      onPress={() => onOpen(call.n)}
      style={({ pressed }) => [s.call, on && s.callOn, pressed && s.pressed]}
    >
      {on || first ? null : <View style={s.rule} />}
      <Tx style={[T.foot, T.num, s.callN]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{`${call.n}`}</Tx>
      <View style={[s.dot, { backgroundColor: verdictColour(C, call.verdict) }]} />
      <Tx style={[T.sub, s.callName]} numberOfLines={1}>{call.name}</Tx>
      <Tx style={[T.foot, T.num, s.callBy]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{callDetail(call)}</Tx>
    </Pressable>
  );
});

/* The calls, in order, in one column or two (read across). The chosen one is kept in view as the calls are stepped
   through. */
function CallList({ shown, call, columns, show, onOpen, reduce }) {
  const T = useType();
  const s = useS();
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
      style={s.listCard}
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={32}
      onScroll={(e) => { offset.current = e.nativeEvent.contentOffset.y; }}
      onLayout={(e) => { tall.current = e.nativeEvent.layout.height; bring(false); }}
    >
      {shown.length === 0 ? <Tx style={[T.sub, s.nothing]}>{NOTHING[show]}</Tx> : null}
      {rows.map((row, i) => (
        <View key={row[0].n} style={s.pair}>
          {row.map((c) => <CallRow key={c.n} call={c} first={i === 0} on={!!call && c.n === call.n} onOpen={onOpen} />)}
          {row.length < columns ? <View style={s.blank} /> : null}
        </View>
      ))}
    </ScrollView>
  );
}

export default function Review({ setNote, initial, onSetUp, onBack }) {
  const C = useColours();
  const T = useType();
  const s = useS();
  const shape = useShape();
  const reduce = useReduceMotion();
  // With Larger Text on, words are drawn up to a third larger (ui/kit.js), and what sits side by side at the usual
  // size no longer fits: the calls go in one column, and a session's counts go under its name.
  const larger = useWindowDimensions().fontScale > 1.15 || !!(initial && initial.largerText);
  const made = (initial && initial.sessions) || null;
  const [sessions, drop] = useSessions(made);
  const [name, setName] = useState(() => { const first = made && made[(initial && initial.session) || 0]; return first ? first.name : null; });
  const [show, setShow] = useState(initial && NOTHING[initial.show] ? initial.show : 'all');
  // the call asked for, by its number in the session; the one stood on is the nearest of those shown
  const [at, setAt] = useState((initial && initial.call) || null);
  // the call open from above (CallView), over this screen
  const [viewing, setViewing] = useState(!!(initial && initial.view));
  // away from the open iPhone Duo, the sessions and a session are two pages: whether the session's is showing
  const [opened, setOpened] = useState(!!(initial && initial.opened));
  // an iPhone Duo that is open shows both at once
  const both = Math.min(shape.w, shape.h) >= 600;
  // the row swiped open, { name, full } (full: swiped all the way, its question being asked), or null. The preview
  // opens with one (&swiped=1; with &ask=1, swiped all the way)
  const [swiped, setSwiped] = useState(() => {
    const it = made && initial.swiped != null ? made[initial.swiped] : null;
    return it ? { name: it.name, full: !!initial.ask } : null;
  });
  // the sessions deleted whose rows are still closing up: no longer shown or chosen
  const [going, setGoing] = useState(NONE);
  const [ask, asking] = useAsk();

  const live = useMemo(() => (sessions || NONE).filter((it) => !going.includes(it.name)), [sessions, going]);
  const session = live.length ? live.find((it) => it.name === name) || live[0] : null;
  const calls = session ? session.calls : NONE;
  const shown = useMemo(() => shownCalls(calls, show), [calls, show]);
  const plan = useMemo(() => planFor(calls), [calls]);
  const n = shown.some((c) => c.n === at) ? at : nearestShown(shown, at);
  const call = n == null ? null : shown.find((c) => c.n === n);

  const choose = useCallback((k) => setAt(k), []);
  // a call touched in the list or on the court: stood on, and open from above
  const look = useCallback((k) => { setAt(k); setViewing(true); }, []);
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
  const pick = (it) => { setName(it.name); setAt(null); setOpened(true); };

  /* Deleting a session, from its row or its own page: asked first, with what goes and what stays (the test clips
     recorded during it). Deleted, it is no longer chosen: the open Duo goes on to the next one (or the empty state)
     and a session's own page goes back to the list, where its row closes up. If it couldn't be deleted, it stays,
     and the note says so. */
  const current = useRef(null);
  current.current = { live, session };
  const remove = (it) => {
    setSwiped(null);
    try {
      if (!made) deleteSession(it);
    } catch (e) {
      setNote('The session could not be deleted. It is still on this iPhone.');
      return;
    }
    const { live: was, session: shown } = current.current;
    const names = was.map((x) => x.name);
    setName(shownAfter(names, shown ? shown.name : null, it.name));
    if (shown && shown.name === it.name) { setAt(null); setViewing(false); setOpened(false); }
    // the last one on the open Duo: the empty state takes the sessions' place at once, so there is no row to close up
    if (both && names.length <= 1) drop(it.name);
    else setGoing((g) => g.concat(it.name));
    AccessibilityInfo.announceForAccessibility('Session deleted.');
  };
  const askDelete = (it) => {
    const clips = clipsDuring(it, made ? initial.clipNames || NONE : clipNames()).length;
    ask({ ...deleteQuestion({ calls: it.totals.calls, clips }), onConfirm: () => remove(it), onCancel: () => setSwiped(null) });
  };
  const closedUp = useCallback((n) => { drop(n); setGoing((g) => g.filter((x) => x !== n)); }, [drop]);
  // a row swiped: one open at a time, and a long swipe asks to delete
  const swipe = (it, how) => {
    if (how === 'start') setSwiped((o) => (o && o.name !== it.name ? null : o));
    else if (how === 'open') setSwiped({ name: it.name, full: false });
    else if (how === 'closed') setSwiped((o) => (o && o.name === it.name ? null : o));
    else if (how === 'delete') { setSwiped({ name: it.name, full: true }); askDelete(it); }
  };
  // the browser preview: the question already asked as the screen opens (&ask=1), of the row swiped or the session
  useEffect(() => {
    if (!(made && initial.ask)) return;
    const it = (swiped && live.find((x) => x.name === swiped.name)) || session;
    if (it) askDelete(it);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const { pad, sideways } = shape;
  const now = Date.now();
  const words = session ? sessionWords(session, now) : null;
  const frame = { paddingTop: pad.top, paddingBottom: pad.bottom, paddingLeft: pad.left, paddingRight: pad.right };
  const shareButton = session ? (
    <RoundButton glass label={`Share the calls of ${words.title}`} onPress={share}>
      <ShareIcon color={C.ink} />
    </RoundButton>
  ) : null;
  const deleteButton = session ? (
    <RoundButton glass label="Delete Session" onPress={() => askDelete(session)}>
      <TrashIcon />
    </RoundButton>
  ) : null;
  const filter = <Segmented snug={both} label="Calls Shown" value={show} onChange={setShow} options={SHOWS} />;
  // the call open from above, over everything here
  const over = viewing && call ? (
    <CallView calls={shown} n={call.n} total={calls.length} others={calls} plan={plan} lines={session.lines} onStep={choose} onClose={() => setViewing(false)} />
  ) : null;
  // the page's hero (ui/feature.js): the session's court with its calls, and the way through them, on the green
  const map = (cardW, cardH, mapW) => (session ? (
    <FeatureCard>
      <CourtPlan bare width={cardW} height={cardH} lines={session.lines} plan={plan} shown={shown} call={call} onPick={look} />
      <Stepper shown={shown} total={calls.length} call={call} width={mapW} onChoose={choose} onStep={step} />
    </FeatureCard>
  ) : null);
  // each session's row, swiped left to delete; touched while a row is open, it closes that row rather than opening
  const sessionRows = (wide) => (sessions || []).map((it) => {
    const w = sessionWords(it, now);
    const side = wide && !larger;
    const open = !!swiped && swiped.name === it.name;
    const leaving = going.includes(it.name);
    return (
      <SwipeRow
        key={it.name}
        open={open}
        full={open && swiped.full}
        gone={leaving}
        reduce={reduce}
        onSwipe={(how) => swipe(it, how)}
        onDelete={() => askDelete(it)}
        onGone={() => closedUp(it.name)}
      >
        <Row
          title={w.day}
          detail={`${side ? w.detail : `${w.detail} · ${w.counts}`}${w.finder ? `\n${w.finder}` : ''}`}
          right={side ? <Tx style={[T.foot, T.num]} numberOfLines={1}>{w.counts}</Tx> : null}
          label={`${w.title}, ${w.lines}, ${w.finder ? `${w.finder}, ` : ''}${w.counts.replace(' · ', ', ')}`}
          selected={both ? it === session : undefined}
          chevron={both ? null : <Disclosure />}
          onPress={() => (leaving ? null : swiped ? setSwiped(null) : pick(it))}
          actions={DELETE}
          onAction={(a) => { if (a === 'delete') askDelete(it); }}
        />
      </SwipeRow>
    );
  });

  if (!both) {
    // the sessions, newest first; one touched opens its own page
    if (!opened || !session) {
      return (
        <View style={s.fill}>
          <Page title="Sessions" onBack={onBack} lede="Every call of each session, newest first.">
            {sessions && sessions.length ? (
              <Card list>
                <Rows>{sessionRows(shape.innerW >= 340)}</Rows>
              </Card>
            ) : sessions ? (
              <Card style={s.empty}>
                <Tx style={T.head}>No Sessions Yet</Tx>
                <Tx style={[T.sub, s.centre]}>When calling stops, its calls are kept and appear here.</Tx>
              </Card>
            ) : null}
          </Page>
          {asking}
        </View>
      );
    }

    // a session's own page: its court with the stepper, and its calls; on its side, the calls beside the court
    const inStrip = !sideways && !!shape.strip;
    // on its side the calls keep the width their rows need, and the court has the rest
    const columnW = sideways ? Math.round(Math.min(shape.innerW * 0.55, shape.innerW - GAP - LIST_LEAST)) : shape.innerW;
    const cardW = Math.max(160, columnW);
    const mapW = cardW - 2 * MAP_PAD;
    // on its side the title is in the bar where the column has room for it beside the way back and Delete; where it
    // hasn't (iPhone Duo closed), it is a line of its own under the bar, as upright, in the height that column has
    const titled = sideways && columnW >= 330;
    const above = titled ? 44 + 8 + 20 + 12 : sideways ? 44 + 12 + 28 + 4 + 20 + 12 : 44 + 8 + 34 + 22 + 12 + 36 + 12;
    const mapH = Math.round(Math.min(mapW * PLAN_SHAPE, Math.max(100, shape.innerH - above - STEPPER - (sideways ? 0 : 4 * ROW))));
    const cardH = mapH + 2 * MAP_PAD;
    // upright, the way back, Share and Delete share a bar over the large title (in the strip, where the screen has
    // one, Share and Delete are discs there). On its side Delete ends the bar, and Share sits over the calls, beside
    // the choice of which are shown, which has no room for another button beside it
    const bar = (
      <View style={s.pageBar}>
        <BackButton onPress={() => setOpened(false)} label="Sessions" />
        {titled ? <Tx style={[T.title, s.barTitle]} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{words.title}</Tx> : <View style={s.fill} />}
        {inStrip || sideways ? null : shareButton}
        {inStrip ? null : deleteButton}
      </View>
    );
    const list = <CallList key={`${session.name} ${show}`} shown={shown} call={call} columns={1} show={show} onOpen={look} reduce={reduce} />;
    const page = sideways ? (
      <View style={[s.page, s.across, frame]}>
        <View style={[s.over, { width: columnW }]}>
          {bar}
          <View style={s.titled}>
            {titled ? null : <Tx style={T.title} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{words.title}</Tx>}
            <Tx style={[T.foot, T.num]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{words.summary}</Tx>
          </View>
          {map(cardW, cardH, mapW)}
        </View>
        <View style={s.main}>
          <View style={s.head}>
            <View style={s.headText}>{filter}</View>
            {shareButton}
          </View>
          {list}
        </View>
      </View>
    ) : (
      <View style={[s.page, s.upright, frame]}>
        {bar}
        <View style={s.heading}>
          <Tx style={T.large} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{words.title}</Tx>
          <Tx style={[T.foot, T.num]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{words.summary}</Tx>
        </View>
        {filter}
        {map(cardW, cardH, mapW)}
        {list}
      </View>
    );
    return (
      <View style={s.screen}>
        <Ground width={shape.w} />
        <Echo width={shape.w} />
        {page}
        {inStrip ? (
          <Strip
            at={shape.strip}
            others={[
              { title: 'Share', label: `Share the calls of ${words.title}`, icon: ShareIcon, onPress: share },
              { title: 'Delete', label: 'Delete Session', icon: TrashIcon, onPress: () => askDelete(session), danger: true },
            ]}
          />
        ) : null}
        {over}
        {asking}
      </View>
    );
  }

  // an iPhone Duo that is open: everything at once
  // the card the court is drawn in, and the court's own box inside the card's margin
  const cardW = Math.max(160, sideways ? shape.innerW - SIDE - GAP : shape.innerW);
  const mapW = cardW - 2 * MAP_PAD;
  // the court keeps its shape, and gives way only where the screen is too low for it and the list under it
  const mapH = Math.round(Math.min(mapW * PLAN_SHAPE, Math.max(120, shape.innerH - (sideways ? 300 : 480))));
  const cardH = mapH + 2 * MAP_PAD;

  const heading = (
    <View style={[s.heading, sideways ? s.headingSide : s.headingOver]}>
      <Tx style={T.large} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Line Umpire</Tx>
      <Tx style={T.sub}>Looking back over your sessions.</Tx>
    </View>
  );

  // the sessions: a card as tall as its rows where there is room, and where there isn't, the rows scroll inside it
  const chooser = session ? (
    <View style={s.shrink}>
      <Tx style={[T.group, s.caps]} accessibilityRole="header">Sessions</Tx>
      <Card list style={s.shrink}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Rows>{sessionRows(true)}</Rows>
        </ScrollView>
      </Card>
    </View>
  ) : null;

  // the way to the first screen as it is with iPhone Duo closed, and how the lines get called
  const setUp = onSetUp ? (
    <Card list style={s.setUp}>
      <Row title="Set Up and Settings" onPress={onSetUp} chevron={<Disclosure />} />
    </Card>
  ) : null;
  const foot = <Tx style={[T.foot, s.foot, !sideways && s.fill]}>To call the lines, close iPhone Duo and put it on the fence, on its side.</Tx>;

  const head = session ? (
    <View style={s.head}>
      <View style={s.headText}>
        <Tx style={T.title} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{words.title}</Tx>
        <Tx style={[T.foot, T.num]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{words.summary}</Tx>
      </View>
      {filter}
      {shareButton}
      {deleteButton}
    </View>
  ) : null;

  const list = session ? (
    <CallList key={`${session.name} ${show}`} shown={shown} call={call} columns={sideways && !larger ? 2 : 1} show={show} onOpen={look} reduce={reduce} />
  ) : null;

  // nothing kept yet: the court, empty, and where sessions come from. Until the files have been looked at, nothing.
  const none = sessions && !session ? (
    <View style={s.none}>
      <CourtPlan width={cardW} height={cardH} lines="singles" plan={plan} shown={NONE} call={null} radius={26} />
      <View style={s.noneWords}>
        <Tx style={T.title} accessibilityRole="header">No Sessions Yet</Tx>
        <Tx style={[T.sub, s.centre]}>Sessions appear here after calling. Calling is done with iPhone Duo closed, on its side on the fence.</Tx>
      </View>
    </View>
  ) : <View style={s.fill} />;

  if (sideways) {
    return (
      <View style={s.screen}>
        <Ground width={shape.w} />
        <Echo width={shape.w} />
        <View style={[s.page, s.across, frame]}>
          <View style={s.side}>
            {heading}
            {chooser}
            <View style={s.fill} />
            {setUp}
            {foot}
          </View>
          {session ? <View style={s.main}>{head}{map(cardW, cardH, mapW)}{list}</View> : <View style={s.main}>{none}</View>}
        </View>
        {over}
        {asking}
      </View>
    );
  }
  return (
    <View style={s.screen}>
      <Ground width={shape.w} />
      <Echo width={shape.w} />
      <View style={[s.page, s.upright, frame]}>
        {heading}
        {session ? <View style={s.over}>{head}{map(cardW, cardH, mapW)}</View> : none}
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
      {over}
      {asking}
    </View>
  );
}

const useS = themed((C) => StyleSheet.create({
  fill: { flex: 1 },
  // the screen's own ground (ui/ground.js) under its page
  screen: { flex: 1, backgroundColor: C.bg },
  page: { flex: 1, gap: GAP },
  across: { flexDirection: 'row' },
  upright: { gap: 12 },
  side: { width: SIDE, gap: 12 },
  shrink: { flexShrink: 1 },
  // as a group's own heading sits over its card (ui/kit.js)
  caps: { marginLeft: 16, marginBottom: 6 },
  heading: { gap: 6 },
  headingSide: { marginTop: 4, marginBottom: 8 },
  headingOver: { marginBottom: 4 },
  setUp: { width: SIDE },
  foot: { color: C.dim, marginHorizontal: 4 },
  main: { flex: 1, minWidth: 0, gap: 12 },
  over: { gap: 12 },
  under: { flex: 1, flexDirection: 'row', gap: GAP },
  // upright, the way to Set Up and the line about calling share the foot of the page
  strip: { flexDirection: 'row', alignItems: 'center', gap: GAP },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headText: { flex: 1, minWidth: 0 },
  // a session's own page, away from the open iPhone Duo
  pageBar: { height: SIZE.control, flexDirection: 'row', alignItems: 'center', gap: 12 },
  // on its side, a title under the bar and the totals under it, together
  titled: { gap: 4 },
  barTitle: { flex: 1 },
  empty: { alignItems: 'center', gap: 4, paddingVertical: 32, paddingHorizontal: 16 },
  // the way through the calls, on the hero's green: lime for what stands out, white for the words
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: MAP_PAD, paddingBottom: MAP_PAD + 2 },
  scrub: { flex: 1, height: SIZE.control, justifyContent: 'center' },
  scrubInside: { gap: 5 },
  scrubWords: { color: 'rgba(255, 255, 255, 0.74)', fontSize: 15, lineHeight: 20 },
  num: { fontVariant: ['tabular-nums'] },
  what: { color: '#FFFFFF', fontWeight: '600' },
  track: { height: THUMB },
  rail: { position: 'absolute', left: 0, right: 0, top: (THUMB - RAIL) / 2, height: RAIL, borderRadius: RAIL / 2, backgroundColor: 'rgba(255, 255, 255, 0.2)' },
  railOn: { position: 'absolute', left: 0, top: (THUMB - RAIL) / 2, height: RAIL, borderRadius: RAIL / 2, backgroundColor: BRAND.lime },
  thumb: { position: 'absolute', top: 0, width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: BRAND.lime, boxShadow: '0 1px 4px rgba(0, 0, 0, 0.35)' },
  // the calls, in a card of their own
  listCard: { flex: 1, backgroundColor: C.card, borderRadius: 16 },
  // two columns of calls sit side by side in the card, their own margins the gap between them
  pair: { flexDirection: 'row' },
  call: { flex: 1, height: ROW, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 10, borderRadius: 10 },
  // the place of a call that isn't there, at the end of an odd number of them: as wide as a call
  blank: { flex: 1, paddingHorizontal: 10 },
  callOn: { backgroundColor: C.tint },
  pressed: { opacity: 0.7 },
  rule: { position: 'absolute', top: 0, left: 10, right: 10, height: StyleSheet.hairlineWidth, backgroundColor: C.dark ? C.edge : 'rgba(22, 35, 29, 0.12)' },
  // room for four figures: a session keeps at most 4,000 bounces
  callN: { width: 34, color: C.dim },
  dot: { width: 8, height: 8, borderRadius: 4 },
  callName: { color: C.ink },
  callBy: { flex: 1, textAlign: 'right' },
  nothing: { paddingVertical: 24, textAlign: 'center' },
  none: { flex: 1, justifyContent: 'center', gap: 20 },
  noneWords: { alignItems: 'center', gap: 6, paddingHorizontal: 24 },
  centre: { textAlign: 'center', maxWidth: 420 },
}));
