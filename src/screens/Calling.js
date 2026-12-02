/* Calling the lines: the ball finder runs on every frame, the umpire decides each bounce, and "Out" (for a serve
   out of its box, "Fault") goes to the speaker. The picture dims to keep the phone cool, and the last call shows
   large enough to read from across the court. If the phone is knocked, or turned, calls pause until you say the
   court still lines up.

   If in doubt, it's in: a ball measured out by less than the camera can tell at that spot, for a ball crossing the
   line that fast, is not called (it is listed as too close to call). When calling stops, what it decided is kept
   beside the test clips.

   Any call listed (in the panel beside the picture) or shown (the last one, in the bar under it) can be touched to
   look at it from above (CallView.js). That view is laid over this screen: calling carries on under it, and a new
   call never takes the view away from the one being looked at.

   Everything is said through the app's voice (src/voice.js): recorded in The Tennis Broker voice where there is a
   recording, the iPhone voice where there isn't.

   With a match on (Match.js), the score shows beside the picture with a button for each side's point and Undo; an
   "Out" that is said gives the point to the side at that end of the court if the match says so (match.js
   pointFromOut), and the chair announces the score after every point, once the "Out" has been said. The umpire is
   told where each serve comes from (match.js serveOf: the server's end and court, so the box), and a second "Fault"
   on a point is a double fault: the point to the receiver, kept as 'fault' (match.js afterCall). The chair says
   nothing after a first fault, as the ITF's procedure has it. Each call kept in the session's notes has the score as
   it stood, and the notes keep the match.

   Let, beside Undo (the panel beside the picture; not in the slim bar under it, where it doesn't fit without the
   rest giving way, so Test Clip floats over the picture's top right in its place in the panel, as it does over the
   bar): the phone can't see a let, so this says the last serve was one, and it is played again, the same serve,
   first or second (match.js giveLet). A fault the phone called on that very serve is taken back with it, a double
   fault's point too. The umpire looks for that serve again (umpire.js letServe), and the chair says "Let. First
   service." or "Let. Second service." It is offered while the last serve is what it would be about (umpire.js
   letOpen: not in the middle of a rally), and from the Apple Watch and the second phone too; Undo takes it back.

   With Neural Ball Finder on (the first screen; only where the build has the ball network: src/tuning.js
   ballNetFor), each call waits for the network to confirm the ball (src/core/umpire.js) while the camera says it is
   ready; the badge over the picture then reads "Calling · Neural", and the status line what each of its checks costs.
   Until it is ready the standard finder calls on its own; if it fails to start, or stops answering, the standard
   finder carries on calling and a calm line says so, once. The session's notes say which finder called. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { battery, can, keepSpeakerAwake, motion, setCalling, thermalState } from '../../modules/line-umpire-camera';
import { again } from '../awake';
import { ahead, open as openPhrases } from '../broker';
import { doubtAt, lineCall, uncalled } from '../core/calls';
import { FELL_BACK, finderInfo, finderNow, sessionFinder } from '../core/finder';
import { afterCall, aheadPhrases, canTakeBack, give, giveLet, lastLet, nextSentences, opening, scoreboard, scoreLine, serveOf, stateOf, takeBack } from '../core/match';
import { applyH, lineSegments } from '../core/geometry';
import { searchArea } from '../core/guide';
import { wayIn } from '../core/path';
import { planFor, readCall } from '../core/review';
import { Steady } from '../core/steady';
import { LiveUmpire } from '../core/umpire';
import { ballNetFor, SPEAKER_AWAKE } from '../tuning';
import { useWatchCalling, useWatchMatch } from '../watch';
import { ClipButton, GlassButton, HALO, LINE, TopCorners } from '../ui/camera';
import { Disclosure, EyeIcon, LetIcon, RecordDot, SpeakerIcon, UndoIcon } from '../ui/icons';
import { Button, SIZE, Tx } from '../ui/kit';
import { BAR_ROOMY, BAR_TEXT, boxStyle, StepPanel } from '../ui/layout';
import { PointButton, ScoreBlock } from '../ui/match';
import { hush, sayChair, sayLine, sayScore, sayWords, unrecorded } from '../voice';
import CallView from './CallView';
import { ShareButton } from './Share';
import { PALETTES, TYPES } from '../ui/theme';

// a camera step: always dark around the picture (App.js), so its colours and type are the dark ones. The call on the
// picture: OUT and FAULT in red, IN in lime, too close in amber, in the system's heaviest weight, with no shadow.
const C = PALETTES.dark;
const T = TYPES.dark;

const cm = (m) => { const v = Math.abs(m) * 100; return v >= 100 ? `${(v / 100).toFixed(1)} m` : `${v < 10 ? v.toFixed(1) : Math.round(v)} cm`; };

// A round control with its name under it; the control alone (bare) where the bar under the picture is too slim for
// the name. VoiceOver reads its label either way.
function Tool({ title, label, on, disabled, onPress, bare, narrow, children }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!on, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [bare ? s.toolBare : s.tool, narrow && s.toolNarrow, { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }]}
    >
      <View style={[s.toolDisc, on && s.toolOn]}>{children}</View>
      {bare ? null : <Tx style={s.toolText} numberOfLines={1}>{title}</Tx>}
    </Pressable>
  );
}

// What a call reads as: "Out" (a serve's, "Fault"), "In", or "Close" for a ball measured out by too little to call.
const verdict = (c) => (c.close ? 'Close' : c.out ? (c.serve ? 'Fault' : 'Out') : 'In');
// how many of this session's calls can be stepped through from above (each a few hundred bytes)
const VIEW_KEEPS = 1000;
// a call in the panel's list: a row this tall, touched anywhere within 44 points
const ITEM = 32;

/* demo: Try It Here. A made-up rally is being played through the umpire: nothing of the real phone is watched (it is
   in your hand, not on a fence), the screen stays bright, and nothing is kept afterwards. */
export default function Calling({ go, cam, cal, setCal, status, settings, setDetecting, setRoi, framesListener, map, frame, record, recording, initial, setWantPicture, saveNotes, setNote, demo, match, setMatch, openShare, shareOpen }) {
  // a court remembered from before the app was closed is checked against the picture before it is trusted
  const [paused, setPaused] = useState(!!(initial && initial.paused) || !!(cal && cal.remembered));
  const [muted, setMuted] = useState(false);
  // in the demo there is no ball in the picture, so what the umpire follows is shown from the start
  const [seeing, setSeeing] = useState(!!(initial && initial.seeing) || !!demo);
  const [calls, setCalls] = useState((initial && initial.calls) || []);
  const [, setTick] = useState(0);
  const ump = useRef(null);
  const ref = useRef(null);
  // whether the phone is steady, shaking (a ball into the fence: calls are held for the moment) or has moved
  const steady = useRef(null);
  const shaking = useRef(false);
  const [shake, setShake] = useState(false);
  const view = useRef({ cands: (initial && initial.cands) || [], track: (initial && initial.track) || [] });
  const mutedRef = useRef(false);
  mutedRef.current = muted;
  const pausedRef = useRef(false);
  pausedRef.current = paused;
  const warned = useRef({});
  const started = useRef(Date.now());
  const begun = useRef(false);
  const notes = useRef({ events: [], started: new Date().toISOString() });
  /* The ball network, with Neural Ball Finder on and a build that has it (never for the made-up rally, which has no
     camera): its settings (null: off), what the camera last said of it, whether it has confirmed calls this session
     (then the session was called with the neural finder), each time the standard finder took over or the network
     came back (the umpire's netChanges, gathered as letGo is), and whether the calm line has been shown. */
  const ballNet = demo ? null : ballNetFor(settings, can('ballNet'));
  const net = useRef({ state: null, used: false, changes: [], told: false });
  net.current.state = status && status.netState ? status.netState : net.current.state;
  /* Every call of the session as it can be looked at from above (review.js readCall), oldest first, each with its
     number in the session (n, from 1) for good: a newer call never renumbers it. A new array with each call, so the
     view sees it come. In the preview, the made-up calls the address asked for. */
  const viewCalls = useRef(null);
  if (!viewCalls.current) viewCalls.current = initial && initial.callEvents ? initial.callEvents.map((e, i) => readCall(e, i + 1)) : [];
  const judged = useRef(viewCalls.current.length);
  // how many of them were called out (said or muted): the count beside the number of calls
  const outsSeen = useRef(viewCalls.current.filter((c) => c.verdict === 'out').length);
  // of them, the serves out of their box: faults
  const faultsSeen = useRef(viewCalls.current.filter((c) => c.verdict === 'out' && c.serve).length);
  // the call being looked at from above, by its number; null when none is
  const [looking, setLooking] = useState(() => {
    const kept = viewCalls.current;
    if (!(initial && initial.view) || !kept.length) return null;
    // the preview's view=1 is the newest call; another number, that call
    return ((initial.view > 1 && kept.find((c) => c.n === initial.view)) || kept[kept.length - 1]).n;
  });
  // a call open from above, or the share's sheet (Share.js) over the screen: brighter, as calling carries on
  const lookingRef = useRef(false);
  lookingRef.current = looking != null || !!shareOpen;
  const viewPlan = useMemo(() => planFor(viewCalls.current), [viewCalls.current]);
  const closeView = useCallback(() => setLooking(null), []);
  // the court and camera it last called with: stopped from the screen that asks you to turn the phone back, both
  // have already gone
  const about = useRef({});
  about.current = { cal: cal || about.current.cal, status: status || about.current.status, settings };
  // the match as it stands (Try It Here plays none): a point given here is in it at once, before the screen redraws
  const matchOn = !!match && !demo;
  const matchRef = useRef(null);
  matchRef.current = matchOn ? match : null;
  // the faults called on the point being played (match.js serveOf): the next serve is the second after one
  const faults = useRef(null);
  // the last serve the umpire saw, for a let to be about (match.js giveLet): { points, second, fault, gave }
  const lastServe = useRef(null);
  // where the next serve comes from, for the umpire to judge it against its box: from the scoreboard in a match, with
  // how many points it has, so a point given or taken back tells the umpire the next ball across the net is the serve
  const tellServe = () => {
    const m = matchRef.current;
    const at = m ? serveOf(m, faults.current) : null;
    if (ump.current) ump.current.serveFrom(at ? { ...at, point: m.points.length } : null);
  };
  // the sentences with names the next point could bring, asked for while it is played (src/broker.js)
  const phrases = useRef(null);
  useEffect(() => {
    phrases.current = openPhrases();
    return () => { phrases.current.close(); phrases.current = null; hush(); };
  }, []);
  const wantNext = (st) => { if (st && phrases.current) phrases.current.want(unrecorded(nextSentences(st))); };
  useEffect(() => {
    const m = matchRef.current;
    if (!m) return;
    ahead(unrecorded(aheadPhrases(m.setup)));
    wantNext(stateOf(m));
  }, [matchOn]);
  // the match changed, however it did: the umpire is told where the next serve comes from
  useEffect(() => { tellServe(); }, [matchOn ? match : null]);

  // A point to side 0 or 1 ('tap', 'out' from a call, or 'watch'), announced in its turn (after an "Out" that gave it).
  function givePoint(to, by) {
    const m = matchRef.current;
    if (!m) return null;
    const r = give(m, to, by);
    if (r.match === m) return null;
    matchRef.current = r.match;
    setMatch(r.match);
    notes.current.points = (notes.current.points || 0) + 1;
    tellServe();
    sayScore(r.said);
    wantNext(r.state);
    return r;
  }

  // The last point taken back, however it was given, or a let given since it: "Correction." and the score as it now
  // stands. A let taken back leaves the faults on the point as they were before it.
  function undoPoint() {
    const m = matchRef.current;
    if (!m) return;
    const r = takeBack(m);
    if (!r.taken) return;
    matchRef.current = r.match;
    setMatch(r.match);
    if (r.was === 'let') {
      faults.current = r.faults;
      lastServe.current = r.last;
    }
    notes.current.points = (notes.current.points || 0) + 1;
    tellServe();
    // the score of the point taken back, if it is still waiting to be said, isn't said
    hush();
    sayScore(r.said);
    wantNext(r.state);
  }

  // Whether a let can be given now: a match in play, and the last serve is what it would be about (umpire.js
  // letOpen). Paused, the umpire isn't watching: a serve is due when calls carry on.
  function letOpen() {
    const m = matchRef.current;
    const st = m ? stateOf(m) : null;
    if (!st || st.over) return false;
    return pausedRef.current || !ump.current || ump.current.letOpen();
  }

  /* A let ('tap' here, 'watch' or 'live'): the last serve is played again, the same serve, first or second, and a
     fault the phone called on it taken back (match.js giveLet). The umpire looks for that serve again; the chair
     says "Let. First service." or "Let. Second service." in its turn (a double fault's score taken back with it, if
     still waiting to be said, isn't said). Returns { said }, or null if nothing was done. */
  function giveLetNow(by) {
    const m = matchRef.current;
    if (!m || !letOpen()) return null;
    const r = giveLet(m, faults.current, lastServe.current, by);
    if (r.match === m) return null;
    matchRef.current = r.match;
    setMatch(r.match);
    faults.current = r.faults;
    lastServe.current = null;
    notes.current.points = (notes.current.points || 0) + 1;
    tellServe();
    if (ump.current) ump.current.letServe({ second: r.second });
    if (r.took === 'double') hush();
    sayChair(r.second ? 'letSecond' : 'letFirst');
    wantNext(r.state);
    return { said: r.said.join(' ') };
  }

  // paused, the court's lines are checked against the picture: ask for the picture to be there
  useEffect(() => {
    setWantPicture(paused && !demo);
    return () => setWantPicture(false);
  }, [paused, demo]);

  // when calling stops (Stop, or the way back), keep what it decided
  useEffect(() => () => {
    const n = notes.current;
    const letGo = (n.letGo || []).concat(ump.current ? ump.current.letGo : []).slice(-300);
    // a session where nothing was judged is kept too, if it says why, or if points of a match were played
    if ((!n.events.length && !letGo.length && !n.points) || !saveNotes || demo) return;
    const { cal: c, status: st, settings: se } = about.current;
    const m = matchRef.current;
    saveNotes({
      started: n.started,
      ended: new Date().toISOString(),
      camera: st ? { position: st.position, fps: st.fps, width: st.w, height: st.h, fovDegrees: st.fov } : null,
      lines: se && se.lines,
      calibration: c ? { H: c.H, K: c.K, height: c.height, offMiddle: c.x, fenceBehindBaseline: c.back, refined: c.refined, crossingsFound: c.found, ...(c.farRough ? { farRough: true } : null) } : null,
      // every bounce the umpire judged or let go: where (metres from the court's middle), by how much, and what was said
      events: n.events,
      // turns in the ball's flight it looked at and did not take for a bounce, with why
      letGo,
      // the match (match.js: its setup and every point), with the score as calling stopped
      ...(m ? { match: { ...m, score: scoreLine(stateOf(m)) } } : null),
      /* which ball finder called (src/core/finder.js sessionFinder): finder, 'neural' where Neural Ball Finder was on
         and the network was ready to confirm the calls for at least part of the session (each call it confirmed has
         `net`; any other was the standard finder's), else 'standard'; with it on, ballNet: the settings it called
         with, what the camera last said of it, and each time the standard finder took over or the network came back.
         Older files have neither, and read as the standard finder (finder.js finderOf). */
      ...sessionFinder({ settings: ballNet, used: net.current.used, state: net.current.state, changes: net.current.changes.concat(ump.current ? ump.current.netChanges : []) }),
    });
  }, []);

  useEffect(() => {
    if (!cal || !cal.ok || !status) {
      // the court no longer belongs to the picture (the phone was turned): nothing is called until you say it lines up
      if (begun.current && !pausedRef.current) {
        setPaused(true);
        sayChair('moved', { interrupt: true });
      }
      return undefined;
    }
    // a new umpire for a court found again: what the last one let go is kept for the notes
    if (ump.current) {
      notes.current.letGo = (notes.current.letGo || []).concat(ump.current.letGo);
      net.current.changes = net.current.changes.concat(ump.current.netChanges);
    }
    // the ball network as a second opinion, where Neural Ball Finder is on and the build has it: a bounce it doesn't
    // confirm is not called (src/core/umpire.js), once the camera says it is ready
    const netReady = net.current.state === 'ready';
    ump.current = new LiveUmpire(cal, status.fps || 120, { lines: settings.lines, ...(ballNet ? { ballNet, netReady } : null) });
    if (ballNet && netReady) net.current.used = true;
    tellServe();
    ref.current = demo ? null : motion();
    steady.current = ref.current && ref.current.gx != null ? new Steady(ref.current) : null;
    shaking.current = false;
    // the part of the picture searched, only if the court gives one (anything else and the whole picture is searched)
    const area = searchArea(cal);
    setRoi(Array.isArray(area) && area.length === 4 && area.every(Number.isFinite) ? area : null);
    setDetecting(!pausedRef.current && !demo);
    // dim only while it is really calling: paused, the picture has to be seen
    if (!demo) setCalling(!pausedRef.current && !lookingRef.current).catch(() => {}).then(again);
    if (!begun.current) {
      begun.current = true;
      const m = matchRef.current;
      if (demo) sayWords('A made-up rally. This is how the calls will sound.');
      else if (pausedRef.current) sayWords('Check the court still lines up.');
      // a match not yet begun: "Sam to serve. Play."
      else if (m && !m.points.length) sayScore(opening(stateOf(m)));
      else sayChair('ready');
    }
    framesListener.current = (e) => {
      // while the phone shakes the picture is moving: nothing is judged until it is still again
      if (pausedRef.current || shaking.current || !ump.current) return;
      // what the ball network said (only while it is on), before the frames it is about are judged
      if (e.net) ump.current.netSaid(e.net);
      for (const row of e.frames) {
        const t = row[0];
        const n = row[1];
        const cands = [];
        for (let i = 0; i < n; i++) cands.push({ u: row[2 + i * 3], v: row[3 + i * 3], d: row[4 + i * 3] });
        view.current.cands = cands;
        const ev = ump.current.frame(t, cands);
        if (!ev) continue;
        const r3 = (v) => Math.round(v * 1000) / 1000;
        const note = { t: r3(ev.t), bounce: r3(ev.tb), x: r3(ev.x), y: r3(ev.y), half: ev.half };
        // at a far baseline that can't be called from here (guide.js farBaseline), a bounce is let go, whatever it measured
        const notHere = ev.type === 'call' ? uncalled(ev) : null;
        if (ev.type === 'call' && !notHere) {
          // judged by the umpire, a serve against its service box, with the doubt it used (grown by the ball's speed)
          const serve = !!ev.serve;
          const doubt = Number.isFinite(ev.doubt) ? ev.doubt : doubtAt(cal, ev.x, ev.y);
          const call = lineCall(ev, { serve, doubt });
          const close = !!(call && !call.said);
          const said = !!(call && call.said) && !mutedRef.current;
          if (said) sayLine(call.level, serve ? { call: 'fault' } : undefined);
          const n = ++judged.current;
          setCalls((list) => [{ ...ev, close, at: Date.now(), n }, ...list].slice(0, 30));
          /* with a match on: the score as the call was made, and the point a call that was said gave: an "Out" to
             the side at that end, a second "Fault" on a point (a double fault) to the receiver. The chair says
             nothing after a first fault. */
          const m = matchRef.current;
          const before = m ? stateOf(m) : null;
          const after = m ? afterCall(m, faults.current, { serve, said, half: ev.half }) : null;
          if (after) faults.current = after.faults;
          const to = after ? after.to : null;
          const second = !!(after && after.second);
          const scored = before ? { score: scoreLine(before), ...(to != null ? { point: to } : null) } : null;
          // the last serve seen, for a let: whether a fault was counted on it, and whether that gave a point
          if (serve && m) lastServe.current = { points: m.points.length, second, fault: after.by === 'fault', gave: to != null };
          if (to != null) givePoint(to, after.by);
          /* A judged call, as the session's file keeps it (and the Apple Watch reads it):
               t, bounce  when the call was made and when the ball bounced: seconds on the camera's own clock
               x, y       where it bounced: metres from the middle of the net, x across (right as seen from the
                          phone), y along (away from the phone), the ball's centre over the court
               half       'near' (the phone's) or 'far'; line 'baseline' or 'sideline' (a serve's: 'service line',
                          'centre line', 'sideline' or in doubles 'singles sideline', or 'net')
               out, margin  whether out, and by how much in metres: the gap from the outside of the line to the
                          ball's mark (negative when out)
               called     'in', 'out', 'out, muted' or 'too close'; for a serve out of its box, 'fault' or
                          'fault, muted'
               serve      only for a serve: the box it was judged against, 'deuce' or 'ad' (the court served from), or
                          'either' where it couldn't be told (then only the lines both boxes share were judged: never
                          the centre line); from, how the box was known: 'match', 'way in' or 'server' (where
                          the server bounced the ball; src/core/umpire.js); second, true for a second serve in a
                          match
               doubt      metres: how far out the ball had to be measured to be called (calls.js doubtFor): the
                          spot's doubt, grown by the ball's speed across the line; out by no more than this is
                          'too close'
               doubtSpeed metres: the part of the doubt that came from the ball's speed (new with the doubt that grows
                          with speed, 30 November 2026); absent where the speed wasn't known (the doubt is then the
                          spot's alone) or added less than half a millimetre
               path       the ball's way in over the court, or absent where it couldn't be told: [[s, x, y], ...],
                          oldest first, s seconds before the bounce (negative; −0.15, −0.1 and −0.05 where seen that
                          far back), x and y metres as above, the point on the court under the ball then. Fitted to the
                          frames before the bounce as one flight under gravity (src/core/path.js says why frames can't
                          simply be put on the court). Nothing after the bounce is kept; a later version may add
                          points with s > 0, so a reader draws what is there, in order.
               score, point  only with a match on: the score as the call was made (match.js scoreLine), and the side
                          (0 or 1) the call gave the point to, where it gave one: an "Out", or a second "Fault" on a
                          point, a double fault (docs/scoring.md)
               net        only with the ball network on: what it saw either side of the bounce, which let the call out
                          (src/core/umpire.js)
             doubt and path are new with 0.3.0, serve with serve calls: older files lack them (review.js works the
             doubt out again from the session's court where it can, and draws no way in; their serves were never
             judged, and are kept with notCalled). A bounce at the far baseline where that can't be called from
             where the phone is (guide.js farBaseline, from 2 December 2026) is no call either: kept with notCalled,
             'far baseline: not called from where the phone is' (calls.js uncalled). */
          const path = wayIn(cal, ump.current.pts, ev);
          const fast = Number.isFinite(ev.doubtSpeed) && r3(ev.doubtSpeed) > 0 ? { doubtSpeed: r3(ev.doubtSpeed) } : null;
          const event = { ...note, ...scored, out: ev.out, margin: r3(ev.margin), line: ev.line, called: close ? 'too close' : ev.out ? (said ? (serve ? 'fault' : 'out') : (serve ? 'fault, muted' : 'out, muted')) : 'in', doubt: r3(doubt), ...fast, ...(path ? { path } : null), ...(serve ? { serve: ev.serve, ...(ev.from ? { from: ev.from } : null), ...(second ? { second } : null) } : null), ...(ev.net ? { net: ev.net } : null) };
          notes.current.events.push(event);
          if (ev.out && !close) outsSeen.current++;
          if (serve && ev.out && !close) faultsSeen.current++;
          viewCalls.current = viewCalls.current.concat(readCall(event, n)).slice(-VIEW_KEEPS);
        } else {
          notes.current.events.push({ ...note, notCalled: notHere || ev.why });
          // a serve taken as good without being judged (too far from the boxes to judge): the last serve, for a let
          const m = matchRef.current;
          if (m && !notHere && typeof ev.why === 'string' && ev.why.startsWith('serve:')) {
            const at = serveOf(m, faults.current);
            if (at) lastServe.current = { points: m.points.length, second: at.second, fault: false, gave: false };
          }
        }
        if (notes.current.events.length > 4000) notes.current.events.shift();
      }
      view.current.track = ump.current.pts.slice(-40);
      // the frames around each bounce held for the ball network, for the camera to judge where the umpire's curves put
      // the ball; and, should it have stopped answering, the calm line saying the standard finder carries on
      if (ump.current.bnet) {
        for (const path of ump.current.netAsks()) {
          if (cam && cam.current && cam.current.ballNetLook) cam.current.ballNetLook(path).catch(() => {});
        }
        if (ump.current.netQuiet) tellFellBack('quiet');
      }
    };
    // knocks, heat and battery
    const watch = setInterval(async () => {
      if (demo) return;
      const g = motion();
      if (!pausedRef.current && steady.current && g && g.gx != null) {
        const was = shaking.current;
        const now = steady.current.read(Date.now() / 1000, g);
        if (now === 'moved') {
          // it has come to rest somewhere else (or been lifted off): the court no longer lines up
          shaking.current = false;
          setShake(false);
          setPaused(true);
          setDetecting(false);
          sayChair('moved', { interrupt: true });
        } else {
          shaking.current = now === 'shaking';
          if (was !== shaking.current) {
            setShake(shaking.current);
            // still again, and back where it was: the ball's path from before the shake is forgotten
            if (!shaking.current && ump.current) ump.current.reset();
          }
        }
      }
      if (Date.now() - started.current > 5000) {
        const heat = thermalState();
        if ((heat === 'serious' || heat === 'critical') && !warned.current.heat) { warned.current.heat = true; sayChair('hot'); }
        try {
          const b = await battery();
          if (b.level >= 0 && b.level < 0.15 && b.state !== 'charging' && !warned.current.battery) { warned.current.battery = true; sayChair('battery'); }
        } catch (e) { /* not on this device */ }
      }
    }, 200);
    const redraw = setInterval(() => setTick((n) => n + 1), 100);
    return () => {
      clearInterval(watch);
      clearInterval(redraw);
      framesListener.current = null;
      setDetecting(false);
      if (!demo) setCalling(false).catch(() => {}).then(again);
    };
  }, [cal, status && status.fps]);

  /* The network as the camera reports it (status.netState, each second): the umpire holds calls for it only while it
     is ready; until then, and once it has failed, the standard finder calls on its own (calls held as it stops are
     made then). Failing to start is said once, calmly. */
  const netState = status && status.netState;
  useEffect(() => {
    if (!ballNet || !netState) return;
    const ready = netState === 'ready';
    if (ump.current && ump.current.bnet) ump.current.netReady(ready, ready ? 'the ball network is ready' : `the ball network is ${netState}`);
    if (ready) net.current.used = true;
    if (netState.startsWith('failed')) tellFellBack('failed');
  }, [netState]);

  // The calm line, once a session, when the standard finder carries on in the neural one's place.
  function tellFellBack(why) {
    if (net.current.told || !setNote) return;
    net.current.told = true;
    setNote(FELL_BACK[why]);
  }

  // the screen's brightness follows: dim while calling, bright while paused, and bright while a call is looked at
  // from above (it is still calling: only the screen is brighter, for as long as the call is open)
  useEffect(() => {
    if (begun.current && !demo) setCalling(!paused && looking == null && !shareOpen).catch(() => {}).then(again);
  }, [paused, looking == null, !!shareOpen]);

  // iPhone keeps an app's brightness after you leave it: put it back on the way out, and dim again on return
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      // the sound that keeps the speaker awake stops when the app is left: start it again
      if (state === 'active' && SPEAKER_AWAKE) keepSpeakerAwake(true, SPEAKER_AWAKE).catch(() => {});
      if (!begun.current || demo) return;
      setCalling(state === 'active' && !pausedRef.current && !lookingRef.current).catch(() => {}).then(again);
    });
    return () => sub.remove();
  }, []);

  // the speaker is kept awake for as long as this screen is up (the made-up rally too: it is how the calls will sound)
  useEffect(() => {
    if (!SPEAKER_AWAKE) return undefined;
    keepSpeakerAwake(true, SPEAKER_AWAKE).catch(() => {});
    return () => { keepSpeakerAwake(false).catch(() => {}); };
  }, []);

  /* The Apple Watch (src/watch.js): this session's calls as they are looked at from above (with their doubt and way
     in), and Mute and Stop from the wrist; and the match, whose Point, Undo and Let there are this screen's own
     buttons' (a point given there is 'watch' in the match's points), with whether the serve to come is the second and
     a let can be given now. The live link's second phone (src/live.js) reads the same, and its Point, Undo and Let
     come through the same handlers (its points are 'live'). */
  useWatchCalling({ calls: viewCalls.current, total: judged.current, outs: outsSeen.current, faults: faultsSeen.current, paused, muted, demo, cal, lines: settings.lines, stop: () => stop(), mute: setMuted });
  const serveNow = matchOn ? serveOf(match, faults.current) : null;
  const canLet = matchOn && letOpen();
  useWatchMatch(matchOn ? match : null, {
    point: (side, by) => (givePoint(side, by === 'live' ? 'live' : 'watch') ? null : { ok: false, error: 'The point wasn’t added on your iPhone.' }),
    undo: () => { undoPoint(); },
    let: (by) => {
      if (!letOpen()) return { ok: false, error: 'A rally is on. Give the let once it stops.' };
      return giveLetNow(by === 'live' ? 'live' : 'watch') || { ok: false, error: 'The let wasn’t given on your iPhone.' };
    },
  }, { second: !!(serveNow && serveNow.second), canLet });

  function resume() {
    if (!demo) {
      ref.current = motion();
      steady.current = ref.current && ref.current.gx != null ? new Steady(ref.current) : null;
      shaking.current = false;
      setShake(false);
    }
    if (ump.current) ump.current.reset();
    setPaused(false);
    setDetecting(true);
    // "Play.", or for a match not yet begun "Sam to serve. Play."
    const m = matchRef.current;
    if (m && !m.points.length) sayScore(opening(stateOf(m)));
    else sayChair('resumed');
    if (cal && cal.remembered) setCal({ ...cal, remembered: false });
  }

  function stop() {
    if (demo) sayWords('That’s the demonstration.', { interrupt: true });
    else sayChair('off', { interrupt: true });
    go('home');
  }

  const { stage, panel } = frame;
  const ready = !!(cal && cal.ok);

  if (!ready && !begun.current) {
    return (
      <View style={StyleSheet.absoluteFill}>
        <StepPanel frame={frame} title="Mark the court first" text="Calling needs the court the phone has found.">
          <Button title="Mark the Court" kind="primary" onPress={() => go('mark')} />
          <Button title="Stop" onPress={() => go('home')} />
        </StepPanel>
      </View>
    );
  }

  // the session's own count (the list on screen keeps only the latest few)
  const total = judged.current;
  const outs = outsSeen.current;
  const faultCount = faultsSeen.current;
  const remembered = !!(cal && cal.remembered);
  const last = calls[0];
  const showLast = last && Date.now() - last.at < 2500;
  const outline = ready && (paused || seeing) && map;
  // the slim bar under the picture, or a panel: a column beside the picture or under it, a row where it is wide
  const { bar } = frame;
  const column = frame.side || panel.w < 440;
  // in the bar each control has its name under it only where the bar has the height
  const named = !bar || panel.h >= BAR_ROOMY;
  const big = Math.max(72, Math.min(stage.h * 0.46, stage.w * 0.3, 220));
  const counts = `${total} ${total === 1 ? 'call' : 'calls'} · ${outs - faultCount} out${faultCount ? ` · ${faultCount} ${faultCount === 1 ? 'fault' : 'faults'}` : ''}`;
  /* the latest call's word, held large: "OUT", "FAULT" or "IN", in the middle of the picture, and never wider than the
     safe part of it either side of the middle allows (heavy capitals are under seven tenths of their size wide): it
     floats over the picture, so it keeps clear of the system's pill as the rest does */
  const lastWord = last ? (last.out ? (last.serve ? 'FAULT' : 'OUT') : 'IN') : '';
  const wordRoom = 2 * Math.min(stage.w / 2 - frame.over.left, stage.w / 2 - frame.over.right);
  const lastSize = Math.max(40, Math.min(big, wordRoom / (Math.max(3, lastWord.length) * 0.72)));
  // with Neural Ball Finder on: which finder is calling, and while the network confirms the calls, what each of its
  // checks costs (status.netMs); the badge over the picture says it too, where the status line has no room (a match)
  const finder = finderNow(!!ballNet, netState, !!(ump.current && ump.current.netQuiet));
  const netInfo = finderInfo(finder, status && status.netMs);
  const info = demo ? 'A demonstration' : status ? `${Math.round(status.measuredFps || status.fps)} fps · ${(status.procMs || 0).toFixed(1)} ms a frame${netInfo}` : '';
  // the match's score, for the bar or the panel (scoreboard: the same values the Watch is to show)
  const board = matchOn ? scoreboard(stateOf(match)) : null;
  // the earlier calls are listed where there is a panel to hold them: as many as its height takes, each a button (a
  // match's score and its point buttons take some of it)
  const room = panel.h - 196 - (board ? 84 : 0);
  const shown = calls.slice(0, column ? Math.max(board ? 0 : 1, Math.min(6, Math.floor(room / ITEM))) : 2);
  // a call that can be looked at from above: one this session still keeps (calls listed before a preview's made-up
  // ones were kept have none)
  const canLook = (c) => !!c && c.n != null && viewCalls.current.length > 0 && c.n >= viewCalls.current[0].n;
  const words = (c) => `${verdict(c)} · ${cm(c.margin)} · ${c.line}`;
  const dot = (c) => ({ backgroundColor: c.close ? C.close : c.out ? C.out : C.in });

  /* with a match, the panel's four controls share its width: Undo and Let (until the match is won), Mute and View,
     with Test Clip floating over the picture's top right beside Share (once it is won, Undo, Mute, View and Clip, as
     without Let). In the bar, beside the score, the last call and the point buttons, there is room for Undo only, and
     Mute, View and Clip float over the picture's top right: Let would make the rest give way, so it is left out
     there (the Apple Watch and the second phone give it) */
  const narrow = !!board && !bar;
  const undoTool = board ? (
    <Tool key="undo" bare={!named} narrow={narrow} title="Undo" label={lastLet(match) ? 'Undo the Let' : 'Undo the Last Point'} disabled={!canTakeBack(match)} onPress={undoPoint}>
      <UndoIcon />
    </Tool>
  ) : null;
  const letShown = !!board && !bar && !board.over;
  const letTool = letShown ? (
    <Tool key="let" bare={!named} narrow={narrow} title="Let" label={`Let: Play the ${serveNow && serveNow.second ? 'Second' : 'First'} Serve Again`} disabled={!canLet} onPress={() => giveLetNow('tap')}>
      <LetIcon />
    </Tool>
  ) : null;
  const muteTool = (
    <Tool key="mute" bare={!named} narrow={narrow} title={muted ? 'Muted' : 'Mute'} label={muted ? 'Unmute the Calls' : 'Mute the Calls'} on={muted} onPress={() => setMuted(!muted)}>
      <SpeakerIcon muted={muted} color={muted ? '#000' : '#fff'} />
    </Tool>
  );
  const viewTool = (
    <Tool key="view" bare={!named} narrow={narrow} title="View" label={seeing ? 'Hide What It Sees' : 'Show What It Sees'} on={seeing} onPress={() => setSeeing(!seeing)}>
      <EyeIcon color={seeing ? '#000' : '#fff'} />
    </Tool>
  );
  const clipTool = (
    <Tool key="clip" bare={!named} narrow={narrow} title="Clip" label={demo ? 'Test clips are recorded on a real court' : recording ? 'Recording a test clip' : 'Record a Test Clip'} disabled={!!recording || !!demo} onPress={() => record()}>
      <RecordDot />
    </Tool>
  );
  const floating = !!board && bar;
  const tools = (
    <View style={bar ? s.toolsBar : s.tools}>
      {floating ? [undoTool] : letShown ? [undoTool, letTool, muteTool, viewTool] : [undoTool, muteTool, viewTool, clipTool].filter(Boolean)}
    </View>
  );
  // a point to a side, by its name; none once the match is won
  const points = board && !board.over
    ? [0, 1].map((side) => <PointButton key={side} name={board.names[side]} serving={board.server === side} grow={!bar} onPress={() => givePoint(side, 'tap')} />)
    : null;
  const matchBlock = board && !bar ? (
    <View style={column ? s.matchBlock : s.matchBlockRow}>
      <ScoreBlock board={board} />
      {points ? <View style={s.points}>{points}</View> : null}
    </View>
  ) : null;
  // in the bar, the last call's words, touched to open it from above: under the count, or under a match's score
  const lastCall = bar ? (
    <Pressable
      style={({ pressed }) => [s.itemBar, pressed && s.pressed]}
      accessibilityRole={canLook(last) ? 'button' : undefined}
      accessibilityLabel={last ? `The last call: ${words(last)}` : 'No calls yet'}
      accessibilityHint={canLook(last) ? 'Opens it from above.' : undefined}
      disabled={!canLook(last)}
      hitSlop={{ top: 12, bottom: 12 }}
      onPress={() => setLooking(last.n)}
    >
      {last ? <View style={[s.itemDot, dot(last)]} /> : null}
      <Tx style={[T.sub, T.num, s.itemText, last && last.out && !last.close && { color: C.ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={BAR_TEXT}>{last ? words(last) : 'No calls yet.'}</Tx>
      {canLook(last) ? <Disclosure size={12} /> : null}
    </Pressable>
  ) : null;
  // in the bar: the count with what the camera is doing beside it (not beside a match's result: no room), and under
  // them the last call's words
  const tally = bar ? (
    <View style={s.tallyBar}>
      <View style={s.countsBar}>
        <Tx style={[T.head, T.num, s.countsKept]} numberOfLines={1} maxFontSizeMultiplier={BAR_TEXT} accessibilityLiveRegion="polite">{counts}</Tx>
        {info && !board ? <Tx style={[T.foot, T.num, s.itemText]} numberOfLines={1} maxFontSizeMultiplier={BAR_TEXT}>{info}</Tx> : null}
      </View>
      {lastCall}
    </View>
  ) : (
    <View style={s.tally}>
      <Tx style={[board ? T.head : T.title, T.num]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityLiveRegion="polite">{counts}</Tx>
      {info && !board ? <Tx style={[T.foot, T.num]} numberOfLines={1}>{info}</Tx> : null}
      <View style={[s.list, board && s.listMatch]} accessibilityLabel="The latest calls">
        {shown.length === 0 && !(board && calls.length) ? <Tx style={T.foot}>No calls yet.</Tx> : null}
        {shown.map((c, i) => (
          <Pressable
            key={`${c.at}-${i}`}
            style={({ pressed }) => [s.item, pressed && s.pressed]}
            accessibilityRole={canLook(c) ? 'button' : undefined}
            accessibilityLabel={words(c)}
            accessibilityHint={canLook(c) ? 'Opens it from above.' : undefined}
            disabled={!canLook(c)}
            hitSlop={{ top: (44 - ITEM) / 2, bottom: (44 - ITEM) / 2 }}
            onPress={() => setLooking(c.n)}
          >
            <View style={[s.itemDot, dot(c)]} />
            <Tx style={[T.sub, T.num, s.itemText, c.out && !c.close && { color: C.ink }]} numberOfLines={1}>{words(c)}</Tx>
          </Pressable>
        ))}
      </View>
    </View>
  );

  /* The bar's start. With a match, the score with the last call under it (the names are on the point buttons beside
     it); once the match is won, and there are no point buttons, who won with the count and the last call beside it. */
  const barStart = !bar ? null : !board ? tally : board.over ? (
    <>
      <ScoreBlock board={board} bar />
      {tally}
    </>
  ) : <ScoreBlock board={board} bar under={lastCall} />;

  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={boxStyle(stage)}>
        {!paused ? <View style={[StyleSheet.absoluteFill, { backgroundColor: seeing ? 'rgba(0, 0, 0, 0.15)' : 'rgba(0, 0, 0, 0.6)' }]} /> : null}
        <Svg width={stage.w} height={stage.h} style={StyleSheet.absoluteFill} pointerEvents="none">
          {outline
            ? lineSegments().map(([a, b], i) => {
              const p = map.toView(applyH(cal.H, a[0], a[1]).u, applyH(cal.H, a[0], a[1]).v);
              const q = map.toView(applyH(cal.H, b[0], b[1]).u, applyH(cal.H, b[0], b[1]).v);
              return (
                <React.Fragment key={i}>
                  <Line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={HALO} strokeWidth={LINE + 2} strokeLinecap="round" />
                  <Line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={paused ? C.warn : 'rgba(143, 211, 174, 0.95)'} strokeWidth={LINE} strokeLinecap="round" />
                </React.Fragment>
              );
            })
            : null}
          {seeing && map && !paused ? view.current.track.map((p, i) => { const P = map.toView(p.u, p.v); return <Circle key={`t${i}`} cx={P.x} cy={P.y} r={1.75} fill={C.cyan} />; }) : null}
          {seeing && map && !paused ? view.current.cands.map((p, i) => { const P = map.toView(p.u, p.v); return <Circle key={`c${i}`} cx={P.x} cy={P.y} r={6} fill="none" stroke={C.ball} strokeWidth={LINE} />; }) : null}
        </Svg>
        {showLast && !paused ? (
          <View style={[StyleSheet.absoluteFill, s.lastWrap]} pointerEvents="none" accessible accessibilityLiveRegion="assertive" accessibilityLabel={last.close ? `Too close to call: ${cm(last.margin)} out, ${last.line}, ${last.half} half` : `${verdict(last)} by ${cm(last.margin)}, ${last.line}, ${last.half} half`}>
            {last.close ? null : <Tx style={[s.last, { fontSize: lastSize, lineHeight: lastSize * 1.05, color: last.out ? C.out : C.in }]} numberOfLines={1} maxFontSizeMultiplier={1}>{lastWord}</Tx>}
            <View style={s.lastSub}>
              <Tx style={[T.head, T.num, last.close && { color: C.close }]} numberOfLines={1}>
                {last.close ? `Too close to call · ${cm(last.margin)} out · ${last.line}` : `${verdict(last)} by ${cm(last.margin)} · ${last.line} · ${last.half} half`}
              </Tx>
            </View>
          </View>
        ) : null}
        <TopCorners
          over={frame.over}
          right={floating && !paused ? (
            <>
              <ShareButton onPress={openShare} showTitle={false} made={initial && initial.shareMade} />
              <GlassButton label={muted ? 'Unmute the Calls' : 'Mute the Calls'} icon={<SpeakerIcon muted={muted} color={muted ? '#000' : '#fff'} />} showTitle={false} on={muted} onPress={() => setMuted(!muted)} />
              <GlassButton label={seeing ? 'Hide What It Sees' : 'Show What It Sees'} icon={<EyeIcon color={seeing ? '#000' : '#fff'} />} showTitle={false} on={seeing} onPress={() => setSeeing(!seeing)} />
              {recording ? <View style={s.recordingRoom} /> : <ClipButton record={record} recording={recording} showTitle={false} />}
            </>
          ) : (
            <>
              {/* sharing with a second phone (the live link); the time left on a test clip sits beside it, and with Let in
                  the panel, Test Clip itself */}
              <ShareButton onPress={openShare} made={initial && initial.shareMade} />
              {recording ? <View style={s.recordingRoom} /> : letShown && !paused ? <ClipButton record={record} recording={recording} /> : null}
            </>
          )}
          left={(
            <View style={[s.pill, { backgroundColor: paused ? '#8A6A00' : C.danger }]} accessible accessibilityLabel={paused ? 'Calls paused' : shake ? 'Steadying after a shake' : demo ? 'A made-up rally' : finder === 'neural' ? 'Calling with the neural ball finder' : 'Calling'}>
              {paused ? null : <View style={s.pillDot} />}
              <Tx style={s.pillText}>{paused ? 'Paused' : shake ? 'Steadying' : demo ? 'A Made-Up Rally' : finder === 'neural' ? 'Calling · Neural' : 'Calling'}</Tx>
            </View>
          )}
        />
      </View>

      {paused ? (
        <StepPanel
          frame={frame}
          title={remembered ? 'Check the court' : 'The phone moved'}
          tone="warn"
          text={!ready
            ? 'Calls are paused. Turn the phone back on its side, as it was when the court was set up.'
            : remembered
              ? 'This is the court set up earlier. If the yellow lines sit on the court’s lines, carry on. If not, mark it again.'
              : 'Calls are paused. If the yellow lines still sit on the court’s lines, carry on. If not, mark the court again.'}
          brief={!ready
            ? 'Turn the phone back as it was when set up.'
            : remembered
              ? 'Do the yellow lines sit on the court’s lines?'
              : 'Do the yellow lines still sit on the court’s lines?'}
        >
          <Button title="Still Lined Up" kind="primary" disabled={!ready} onPress={resume} />
          <Button title="Mark Again" onPress={() => go('mark')} />
        </StepPanel>
      ) : bar ? (
        <View style={[boxStyle(panel), s.bar, board && s.barMatch]}>
          {barStart}
          {points}
          {tools}
          <Button title="Stop" kind="stop" size="card" onPress={stop} label="Stop Calling" style={s.stopBar} />
        </View>
      ) : (
        <View style={[boxStyle(panel), frame.side ? s.column : column ? s.stack : s.row]}>
          {matchBlock}
          {tally}
          <View style={column ? s.controls : s.controlsRow}>
            {tools}
            <Button title="Stop" kind="stop" onPress={stop} label="Stop Calling" style={column ? null : s.stopRow} />
          </View>
        </View>
      )}
      {looking != null ? (
        <CallView calls={viewCalls.current} n={looking} total={total} plan={viewPlan} lines={settings.lines} onStep={setLooking} onClose={closeView} />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  barMatch: { gap: 12 },
  matchBlock: { gap: 10 },
  matchBlockRow: { flex: 1, gap: 8 },
  points: { flexDirection: 'row', gap: 8 },
  listMatch: { marginTop: 2 },
  recordingRoom: { width: 72 },
  column: { justifyContent: 'space-between', gap: 12 },
  stack: { gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  tally: { flex: 1, gap: 4, overflow: 'hidden' },
  tallyBar: { flex: 1 },
  countsBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  // the count stays whole beside the status line, which is cut where its room ends
  countsKept: { flexShrink: 0 },
  list: { marginTop: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, height: ITEM },
  itemBar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pressed: { opacity: 0.6 },
  itemDot: { width: 8, height: 8, borderRadius: 4 },
  itemText: { flexShrink: 1 },
  controls: { gap: 14 },
  controlsRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stopRow: { width: 100 },
  stopBar: { minWidth: 92 },
  tools: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  toolsBar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tool: { minWidth: 52, alignItems: 'center', gap: 4 },
  toolNarrow: { minWidth: SIZE.control },
  toolBare: { alignItems: 'center' },
  toolDisc: { width: SIZE.control, height: SIZE.control, borderRadius: SIZE.control / 2, backgroundColor: C.raised, alignItems: 'center', justifyContent: 'center' },
  toolOn: { backgroundColor: '#FFFFFF' },
  toolText: { color: C.dim, fontSize: 12, fontWeight: '500' },
  lastWrap: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  last: { fontWeight: '900', letterSpacing: 2, textAlign: 'center' },
  lastSub: { height: 32, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 16, backgroundColor: 'rgba(0, 0, 0, 0.72)' },
  pill: { height: 32, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: 16 },
  pillDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
  pillText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
