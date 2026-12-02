/* Line Umpire: the screens, and the one camera they share.

   Home → Speaker → Aim → Calling: Aim finds the court by itself and calling starts once the phone has stayed still.
   Or by hand, as before: Aim → Mark the court → Checks → Calling. The camera stays on from Aim to Calling, so moving
   between those steps never restarts it.

   The app opens the way the phone is held and turns with it. Home, Speaker and Test Clips work either way up. The
   camera steps need the phone on its side (the court's width only fits a picture that is wider than it is tall), so
   upright they show how to turn it, and a court marked sideways is never drawn over a picture that is the other way
   round.

   An iPhone Duo that is open is for looking back: its first screen is Review (the sessions called so far), with Home
   a tap away from it, and the camera steps ask for it to be closed. Everywhere else Review is a screen of its own,
   opened from Home (Sessions).

   The match being played (Match, src/core/match.js) lives here, so it carries on through the camera steps, calling
   stopping and starting, and the app being closed (it is remembered in src/store.js). A match ended, or won, is
   kept among the results. The app's voice (src/voice.js) loads its recordings as the app opens.

   The live link (README, "Second phone"): Share, on the first screen and over Calling, opens a sheet with a link and
   its QR code for a second phone (Share.js; src/live.js keeps the share for as long as the app is open), and Follow
   Another Phone is that second phone's way in, in the app (Follow.js, then Viewer.js). In a browser the same app is
   the link's site: /l/<id> is the second phone's view, and the site's root a short page saying what this is
   (Site.js), never the camera's screens. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Image, Linking, Platform, Settings, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { File } from 'expo-file-system';
import { CameraView, can, motion } from '../modules/line-umpire-camera';
import { Tx } from './ui/kit';
import { Scheme, themed, useScheme } from './ui/theme';
import { boxStyle, Sized, stageFor, useShape } from './ui/layout';
import { makeMapping } from './ui/mapping';
import { previewState } from './preview';
import { forgetResult, saveCourt, savedCourt, savedMatch, savedResults, savedSettings, saveMatch, saveResult, saveSettings } from './store';
import { endMatch, resultOf, stateOf } from './core/match';
import { sayChair, startVoice } from './voice';
import { clipsDirectory } from './clips';
import { stayAwake } from './awake';
import { useWatchPhone } from './watch';
import { resumeSharing } from './live';
import { LINK_SITE, idFromLink, idFromPath } from './core/live';
import { ballNetFor, CLIP_MEGABITS, FINDER } from './tuning';
import { DEMO_FPS, DEMO_STATUS, DemoPlay, demoCourt } from './demo/play';
import DrawnCourt from './demo/DrawnCourt';
import Home from './screens/Home';
import Speaker from './screens/Speaker';
import Aim from './screens/Aim';
import Mark from './screens/Mark';
import Checks from './screens/Checks';
import Calling from './screens/Calling';
import Clips from './screens/Clips';
import Review from './screens/Review';
import Turn from './screens/Turn';
import Match from './screens/Match';
import Key from './screens/Key';
import Follow from './screens/Follow';
import Viewer from './screens/Viewer';
import Site from './screens/Site';
import ShareSheet from './screens/Share';

const CAMERA_SCREENS = ['aim', 'mark', 'checks', 'calling'];
// where the way back leads from each camera step, for the screen that asks you to turn the phone
const BACK_FROM = { aim: 'speaker', mark: 'aim', checks: 'mark', calling: 'home' };
export const VERSION = '0.4.0';

// The way the app itself last turned the screen: 'side' or 'up' (null until it has).
let turnedByApp = null;

// Which way up the phone really is, from gravity: 'right' or 'left' when it is clearly on its side, 'up' when it is
// clearly upright, null in between, flat on a table, or where there is no motion sensor.
function heldNow() {
  let g = null;
  try { g = motion(); } catch (e) { g = null; }
  if (!g || g.gx == null) return null;
  const len = Math.hypot(g.gx, g.gy, g.gz) || 1;
  const ax = Math.abs(g.gx);
  const ay = Math.abs(g.gy);
  // gravity towards the phone's left edge is the screen's "landscape right", and the other way round
  if (ax > 0.5 * len && ax > 1.6 * ay) return g.gx < 0 ? 'right' : 'left';
  if (ay > 0.5 * len && ay > 1.6 * ax) return 'up';
  return null;
}

/* Opening. The build opens the way the phone is held by itself (since 0.2.0 its own settings allow every way up), so
   nothing is asked of iOS as the app opens. The first build could only start on its side, and had to be turned as it
   opened: the screen was held one way for a moment and then freed. On an open iPhone Duo that freeing swung the
   screen round and back about 0.7 seconds after opening (Francisco's recording, 29 November 2026), and the build no
   longer needs any of it. */
function useOpensAsHeld() {
  return true;
}

/* On the camera steps (and in Try It Here) the screen follows the phone itself, not the iPhone's rotation lock: once
   the phone is on its side (gravity runs along its width) the screen is held that way round, so the words read level
   even with Portrait Orientation Lock on; upright again, it is free to turn back. Everywhere else it simply turns
   with the phone, with one thing seen to: a screen the app put on its side is put upright again when the phone is
   next held upright, because with Portrait Orientation Lock on iOS would leave it sideways for good. */
function useFollowsPhone(ready, cameraOn) {
  const held = useRef(false);
  useEffect(() => {
    if (Platform.OS === 'web' || !ready) return undefined;
    const Lock = ScreenOrientation.OrientationLock;
    const lock = (l) => ScreenOrientation.lockAsync(l).catch(() => {});
    let free = null;
    // upright again: a free lock alone would leave the screen as it is (it allows sideways too), so hold it upright
    // for a moment first
    const upright = () => {
      turnedByApp = 'up';
      lock(Lock.PORTRAIT_UP);
      free = setTimeout(() => { free = null; lock(Lock.DEFAULT); }, 700);
    };
    if (!cameraOn) {
      // leaving the camera steps frees the screen again (at opening, useOpensAsHeld has already seen to it)
      if (held.current) lock(Lock.DEFAULT);
      held.current = false;
      if (turnedByApp !== 'side') return undefined;
      // left on its side by the app: watch for the phone being held upright, and turn back with it
      const id = setInterval(() => {
        if (heldNow() !== 'up') return;
        clearInterval(id);
        upright();
      }, 300);
      return () => { clearInterval(id); if (free) clearTimeout(free); };
    }
    held.current = true;
    let way = null;
    const look = () => {
      // in between (or flat on a table) it stays as it was
      const want = heldNow() || way;
      if (want === way) return;
      way = want;
      if (free) { clearTimeout(free); free = null; }
      if (want === 'right') { turnedByApp = 'side'; lock(Lock.LANDSCAPE_RIGHT); }
      else if (want === 'left') { turnedByApp = 'side'; lock(Lock.LANDSCAPE_LEFT); }
      else upright();
    };
    look();
    const id = setInterval(look, 300);
    return () => { clearInterval(id); if (free) clearTimeout(free); };
  }, [ready, cameraOn]);
}

/* A picture under the camera's own. The first build's live picture may not draw on every iPhone (his Duo's Aim
   screenshot showed none), so while a step needs the picture, a still is taken every second and a half and shown
   exactly where the live picture goes. Where the live picture works it covers this; where it doesn't, this is what
   you aim by. A build that reports its live picture is on screen (status.previewing) doesn't need it. */
function StillUnder({ cam, box, mirrored, on, held }) {
  const [uri, setUri] = useState(null);
  const last = useRef(null);
  useEffect(() => {
    if (!on) return undefined;
    let live = true;
    const forget = (u) => { if (u && Platform.OS !== 'web') { try { new File(u).delete(); } catch (e) { /* already gone */ } } };
    const take = async () => {
      // while Aim looks for the court in its own still, no other is taken (the line finder reads the latest one)
      if (held && held.current) return;
      try {
        const st = await cam.current.takeStill();
        if (!live) { forget(st.uri); return; }
        const old = last.current;
        last.current = st.uri;
        setUri(st.uri);
        // the picture before stays on screen until the new one has loaded
        setTimeout(() => forget(old), 1000);
      } catch (e) {
        // a newer still was asked for, or the camera isn't ready: the next one will do
      }
    };
    const first = setTimeout(take, 400);
    const id = setInterval(take, 1500);
    return () => {
      live = false;
      clearTimeout(first);
      clearInterval(id);
      forget(last.current);
      last.current = null;
      setUri(null);
    };
  }, [on, cam]);
  if (!on || !uri) return null;
  return <Image source={{ uri }} style={[boxStyle(box), mirrored && { transform: [{ scaleX: -1 }] }]} resizeMode="stretch" fadeDuration={0} accessible={false} />;
}

/* For checking the app on a simulator, where nothing can be tapped from a script: an address opens a screen.
     lineumpire://show?screen=clips            any of home, speaker, aim, mark, checks, calling, clips, review,
                                               match, key
     &lock=up|left|right|free                  hold the screen that way round (the simulator can't be turned)
     &camera=front|back|backWide               choose a camera, as the first screen does (and remember it)
     &notes=1                                  keep a session's calls, as calling does when it stops
     &camtint=box|fill                         colour the camera's own view, to see where iOS really puts it: in the
                                               picture's box as the app asks, or filling the screen as the first
                                               version asked (whose live picture didn't show on his Duo)
   The simulator asks before it lets an address open an app, and nobody is there to answer, so the same words can
   also come with the app as it is launched (xcrun simctl launch … -lineUmpireShow "screen=clips&lock=right"),
   which the app reads from its settings. The simulator run (.github/workflows/ios-simulator.yml) uses that to
   photograph each screen on real iOS. */
/* A second phone's link, https://line-umpire.netlify.app/l/<id>, handed to the app by iOS. From 0.4.0 the app is tied
   to the site's address (app.json `associatedDomains`, the site's apple-app-site-association for /l/*), so scanning the
   fence phone's code with the iPhone's Camera, or tapping the link in a message, opens it here, in the same view Follow
   Another Phone opens. Earlier builds never receive such an address: iOS opens it in Safari. */
function useLinkFollowed(follow) {
  const latest = useRef(follow);
  latest.current = follow;
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    const open = (url) => {
      if (!url || !LINK_SITE.test(url)) return;
      const id = idFromLink(url);
      if (id) latest.current(id);
    };
    Linking.getInitialURL().then(open).catch(() => {});
    const sub = Linking.addEventListener('url', (e) => open(e.url));
    return () => sub.remove();
  }, []);
}

function useShownByAddress(act) {
  const latest = useRef(act);
  latest.current = act;
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    const open = (url) => {
      if (!url || !/^lineumpire:\/\/show/.test(url)) return;
      const q = {};
      for (const pair of (url.split('?')[1] || '').split('&')) {
        const [k, v] = pair.split('=');
        if (k) q[k] = decodeURIComponent(v || '');
      }
      latest.current(q);
    };
    Linking.getInitialURL().then(open).catch(() => {});
    const sub = Linking.addEventListener('url', (e) => open(e.url));
    // words given at launch wait until the app has opened the way it is held
    let later = null;
    if (Platform.OS === 'ios') {
      let words = null;
      try { words = Settings.get('lineUmpireShow'); } catch (e) { words = null; }
      if (typeof words === 'string' && words) later = setTimeout(() => open(`lineumpire://show?${words}`), 1800);
    }
    return () => { sub.remove(); if (later) clearTimeout(later); };
  }, []);
}

/* Try It Here: while the demo is on screen, the made-up rally moves on in step with the clock and hands its frames
   to whoever is listening, as the camera would. */
function useDemoPlay(on, lines, framesListener) {
  useEffect(() => {
    if (!on) return undefined;
    const play = new DemoPlay({ lines });
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const rows = play.step((now - last) / 1000);
      last = now;
      if (rows.length && framesListener.current) framesListener.current({ frames: rows, w: DEMO_STATUS.w, h: DEMO_STATUS.h });
    }, Math.round(3000 / DEMO_FPS));
    return () => clearInterval(id);
  }, [on, lines, framesListener]);
}

/* In a browser: a link's address (/l/<id>) is a second phone following the phone on the fence; the site's root, when
   this is the site's own build (netlify.toml sets EXPO_PUBLIC_LIVE_SITE), is a short page about it. The browser
   preview (tools/preview.mjs) is everything else, and shows the site's root too, as ?screen=site. On the iPhone,
   always the app. */
const ON_WEB = Platform.OS === 'web' && typeof window !== 'undefined';
const LINKED = ON_WEB ? idFromPath(window.location.pathname) : null;
const SITE = ON_WEB && (process.env.EXPO_PUBLIC_LIVE_SITE === '1' || new URLSearchParams(window.location.search).get('screen') === 'site');

export default function App() {
  return (
    <SafeAreaProvider>
      <Sized>
        {LINKED ? <Viewer id={LINKED} /> : SITE ? <Site /> : <Shell />}
      </Sized>
    </SafeAreaProvider>
  );
}

function Shell() {
  const s = useS();
  const preview = useMemo(previewState, []);
  const ready = useOpensAsHeld();
  const shape = useShape();
  const [screen, setScreen] = useState((preview && preview.screen) || 'home');
  const [settings, setSettings] = useState(() => (preview && preview.settings) || { camera: 'front', lines: 'singles', voice: true, clipSeconds: 30, ...(savedSettings() || {}) });
  const [camStatus, setStatus] = useState(null);
  const [realCal, setCal] = useState(() => (preview ? preview.cal || null : savedCourt(settings.camera)));
  // Try It Here: a made-up camera and court take the real ones' place, and nothing of the real ones is touched
  const demo = screen === 'demo';
  const demoCal = useMemo(() => (demo ? demoCourt() : null), [demo]);
  const status = demo ? DEMO_STATUS : camStatus;
  const cal = demo ? demoCal : realCal;
  const [wantPicture, setWantPicture] = useState(false);
  const [camTint, setCamTint] = useState(null);
  const collecting = useRef(null);
  // while a clip records with the ball network on: what the network said, beside what the finder saw
  const collectingNet = useRef(null);
  const [detecting, setDetecting] = useState(false);
  const [roi, setRoi] = useState(null);
  const [recording, setRecording] = useState((preview && preview.recording) || null);
  const [note, setNote] = useState((preview && preview.note) || null);
  const [setUp, setSetUp] = useState(!!(preview && preview.setUp));
  // the corners Mark starts from when a court the phone found is adjusted by hand (Aim's Adjust)
  const [markFrom, setMarkFrom] = useState(null);
  // the live link: the share's sheet open over the screen, and the link being followed (Follow Another Phone)
  const [shareOpen, setShareOpen] = useState(!!(preview && preview.shareOpen));
  const [followId, setFollowId] = useState((preview && preview.followId) || null);
  // while Aim looks for the court in a still, no other still is taken (StillUnder), so the picture it looks at stays
  const stillsHeld = useRef(false);
  const holdStills = useCallback((on) => { stillsHeld.current = !!on; }, []);
  const camRef = useRef(null);
  const framesListener = useRef(null);
  // the ball network as the camera takes it: its settings (src/tuning.js) while Neural Ball Finder is on (the first
  // screen) and the build has it, else nothing; made again only when that changes, so the camera isn't told it again
  // at every redraw
  const ballNet = ballNetFor(settings, can('ballNet'));
  const ballNetProp = useMemo(() => (ballNet ? { ...ballNet, on: true } : null), [ballNet]);
  // the real camera and court, whatever Try It Here is showing: a clip's note is about these
  const realRef = useRef({});
  realRef.current = { status: camStatus, cal: realCal, lines: settings.lines };

  // the recordings, loaded once as the app opens (nothing in the browser preview: it has no player for them)
  useEffect(() => { startVoice(); }, []);
  // a link shared before the app was last closed carries on (src/live.js)
  useEffect(() => { if (!preview) resumeSharing(); }, [preview]);

  /* The match being played, and the results of the last ones. A match that is won is kept among the results at
     once (and taken out again should its last point be undone); one ended before it is won, when it is ended. */
  const [match, setMatchNow] = useState(() => (preview ? preview.match || null : savedMatch()));
  const [results, setResults] = useState(() => (preview ? preview.results || [] : savedResults()));
  const keepResult = useCallback((result) => {
    setResults((list) => [result, ...list.filter((r) => r.started !== result.started)].slice(0, 30));
    if (!preview) saveResult(result);
  }, [preview]);
  const keepMatch = useCallback((next) => {
    setMatchNow(next);
    if (preview) return;
    saveMatch(next);
    if (!next) return;
    if (stateOf(next).over) keepResult(resultOf(next));
    else {
      setResults((list) => list.filter((r) => r.started !== next.started));
      forgetResult(next.started);
    }
  }, [preview, keepResult]);
  const matchNow = useRef(match);
  matchNow.current = match;
  // End Match, or New Match once one is won: the result is kept (a match with no point played leaves none)
  const finishMatch = useCallback(() => {
    const m = matchNow.current;
    if (m && m.points.length) keepResult(resultOf(endMatch(m)));
    setMatchNow(null);
    if (!preview) saveMatch(null);
  }, [preview, keepResult]);

  useEffect(() => {
    if (!note) return undefined;
    AccessibilityInfo.announceForAccessibility(note);
    if (preview && preview.note) return undefined;
    const id = setTimeout(() => setNote(null), 4000);
    return () => clearTimeout(id);
  }, [note, preview]);

  const cameraOn = CAMERA_SCREENS.includes(screen);
  useEffect(() => { if (!cameraOn) setStatus(null); }, [cameraOn]);
  // not on an open iPhone Duo: there the camera steps only ask for it to be closed, and holding the screen one way
  // and freeing it is what made it swing round
  useFollowsPhone(ready, (cameraOn || demo) && Math.min(shape.w, shape.h) < 600);
  useEffect(() => { stayAwake(cameraOn || demo); }, [cameraOn, demo]);
  useDemoPlay(demo && ready, settings.lines, framesListener);

  // A court belongs to the camera it was marked with. Both are remembered for the next opening.
  const changeSettings = (next) => {
    if (next.camera !== settings.camera) { setCal(null); if (!preview) saveCourt(null); }
    setSettings(next);
    if (!preview) saveSettings(next);
  };
  const keepCal = (next) => {
    setCal(next);
    if (!preview) saveCourt(next, settings.camera);
  };

  const sw = status && status.w;
  const sh = status && status.h;
  const mirrored = !!(status && status.mirrored);
  // the camera steps need a picture wider than it is tall: the picture itself says so once the camera is running
  const upright = sw ? sh > sw : shape.h > shape.w;
  // A screen whose shorter side is 600 points or more is an iPhone Duo unfolded (an iPhone's is under 450, the Duo's
  // closed 466). Calling is set up and run closed, on the fence; open, the camera steps say so.
  const open = Math.min(shape.w, shape.h) >= 600;
  // Open, its first screen is for looking back over the sessions (Review). The first screen as it is everywhere else
  // (Set Up and its settings) is a tap away from there, and is put away again when the Duo is closed.
  useEffect(() => { if (!open) setSetUp(false); }, [open]);
  const turn = cameraOn && (upright || open);
  const aspect = sw && sw > sh ? sw / sh : 16 / 9;
  const { w, h, inset } = shape;
  const frame = useMemo(() => stageFor(w, h, inset, aspect), [w, h, inset.top, inset.left, inset.bottom, inset.right, aspect]);
  const map = useMemo(
    () => (sw && frame.stage.w > 0 ? makeMapping(frame.stage.w, frame.stage.h, sw, sh, mirrored) : null),
    [frame.stage.w, frame.stage.h, sw, sh, mirrored],
  );
  // a court marked on a picture of another shape is not this picture's court
  const calFits = !!(cal && cal.ok && (!sw || (cal.K.w === sw && cal.K.h === sh)));

  const clipSeconds = settings.clipSeconds === 5 ? 5 : 30;
  /* A test clip: straight from the camera for 5 or 30 seconds (chosen under Test Clips), and beside it what the app
     knew: the court, the lens and, while it is calling, every spot the ball finder reported in each frame, so the
     clip can be played back against what the phone saw. */
  const record = useCallback(async () => {
    if (!camRef.current || recording) return;
    const seconds = clipSeconds;
    setRecording({ until: Date.now() + seconds * 1000 });
    collecting.current = [];
    collectingNet.current = [];
    let giveUp = null;
    // what the app knew as the clip began: by its end the camera may already be off (the step was left mid-clip)
    const began = realRef.current;
    try {
      // the camera ends a clip on a frame; should frames stop coming, it is given up on rather than left recording
      const res = await Promise.race([
        camRef.current.startClip(seconds),
        new Promise((_, reject) => { giveUp = setTimeout(() => reject(new Error('the camera stopped before the clip was finished')), (seconds + 6) * 1000); }),
      ]);
      const st = realRef.current.status || began.status || {};
      const c = realRef.current.cal || began.cal;
      const frames = collecting.current || [];
      const nets = collectingNet.current || [];
      const info = {
        app: `Line Umpire ${VERSION}`,
        recordedAt: new Date().toISOString(),
        seconds,
        camera: st.position, fps: st.fps, width: st.w, height: st.h, fovDegrees: st.fov,
        lines: began.lines,
        calibration: c ? { H: c.H, K: c.K, height: c.height, offMiddle: c.x, fenceBehindBaseline: c.back, refined: c.refined, crossingsFound: c.found, ...(c.farRough ? { farRough: true } : null), marks: c.marks, which: c.which } : null,
        // each frame the ball finder looked at: [time, how many spots, then x, y and size of each], in picture pixels
        ballFinder: frames.length ? frames : null,
        // with the ball network on, each frame it judged: { t, looked: [[x0, y0, side]], spots: [[x, y, confidence]],
        // ball (where it followed the ball to), asked (judged because the umpire asked) }, in picture pixels
        ...(nets.length ? { ballNet: nets } : null),
      };
      try {
        const video = new File(res.uri);
        const side = new File(video.parentDirectory, video.name.replace(/\.mov$/, '.json'));
        if (!side.exists) side.create();
        side.writeSync(JSON.stringify(info));
      } catch (e) {
        // the clip is saved all the same
      }
      setNote('Test clip saved. Find it under Test Clips on the first screen.');
    } catch (e) {
      // given up on, or refused: whatever the camera still has recording is ended, so the next clip can start
      try { if (camRef.current) camRef.current.stopClip(); } catch (e2) { /* the camera has gone */ }
      setNote(`The clip was not saved: ${e && e.message ? e.message : e}`);
    } finally {
      if (giveUp) clearTimeout(giveUp);
      collecting.current = null;
      collectingNet.current = null;
      setRecording(null);
    }
  }, [recording, clipSeconds]);

  // Leaving the camera steps ends a clip that is recording (the camera stops there, and the clip with it).
  const go = (next) => {
    if (recording && !CAMERA_SCREENS.includes(next) && camRef.current) {
      try { camRef.current.stopClip(); } catch (e) { /* it ends by itself */ }
    }
    if (next !== 'mark') setMarkFrom(null);
    setScreen(next);
  };

  // What a session of calling decided, kept beside the test clips (small, and easy to send).
  const saveNotes = useCallback((notes) => {
    try {
      const dir = clipsDirectory();
      if (!dir.exists) dir.create();
      const stamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
      const f = new File(dir, `calls-${stamp}Z.json`);
      if (!f.exists) f.create();
      f.writeSync(JSON.stringify({ app: `Line Umpire ${VERSION}`, ...notes }));
    } catch (e) {
      // nothing kept of this session
    }
  }, []);

  // a second phone's link opened in the app (0.4.0 on: the iPhone's Camera, Messages, Safari's banner); never while
  // this phone is on the fence with its camera on, where leaving the step would stop it
  useLinkFollowed((id) => {
    if (CAMERA_SCREENS.includes(screen)) return;
    setFollowId(id);
    go('viewer');
  });

  useShownByAddress((q) => {
    const Lock = ScreenOrientation.OrientationLock;
    const locks = { up: Lock.PORTRAIT_UP, left: Lock.LANDSCAPE_LEFT, right: Lock.LANDSCAPE_RIGHT, free: Lock.DEFAULT };
    if (locks[q.lock] != null) ScreenOrientation.lockAsync(locks[q.lock]).catch(() => {});
    if (['front', 'back', 'backWide'].includes(q.camera)) changeSettings({ ...settings, camera: q.camera });
    if (q.camtint === 'box' || q.camtint === 'fill') setCamTint(q.camtint);
    // a few made-up calls and one entry that isn't a call, as a session's file holds them, so Test Clips and Review
    // have something to show (the first two with their way in and doubt, as calling keeps them now; the rest as an
    // older file kept them)
    if (q.notes) {
      saveNotes({
        started: new Date(Date.now() - 600000).toISOString(), ended: new Date().toISOString(), lines: 'singles',
        events: [
          { t: 12.1, bounce: 12.05, x: 1.2, y: 9.4, half: 'far', out: false, margin: 2.485, line: 'baseline', called: 'in', doubt: 0.038, path: [[-0.15, 0.6, 6.4], [-0.1, 0.8, 7.4], [-0.05, 1, 8.4]] },
          { t: 15.8, bounce: 15.74, x: -3.9, y: 11.942, half: 'far', out: true, margin: -0.042, line: 'baseline', called: 'out', doubt: 0.031, path: [[-0.15, -3.21, 8.94], [-0.1, -3.44, 9.94], [-0.05, -3.67, 10.94]] },
          { t: 19.3, bounce: 19.22, x: 4.151, y: -6.2, half: 'near', out: true, margin: -0.021, line: 'sideline', called: 'too close' },
          { t: 23.9, bounce: 23.81, x: 4.615, y: 7.7, half: 'far', out: true, margin: -0.485, line: 'sideline', called: 'out' },
          { t: 27.4, bounce: 27.33, x: -2.2, y: -8.8, half: 'near', out: false, margin: 1.915, line: 'sideline', called: 'in' },
          { note: 'kept from an address, to check that it can be' },
        ],
      });
    }
    if (['home', 'speaker', 'clips', 'demo', 'review', 'match', 'key', 'follow', ...CAMERA_SCREENS].includes(q.screen)) setScreen(q.screen);
  });

  // the Apple Watch (targets/watch, src/watch.js): whether a court is set, and Start Calling from the wrist
  useWatchPhone({
    ready: !!(realCal && realCal.ok),
    lines: settings.lines,
    startCalling: () => {
      if (screen === 'calling' || screen === 'demo') return null;
      if (!(realCal && realCal.ok)) return { ok: false, error: 'Set up the court on your iPhone first.' };
      go('calling');
      return null;
    },
  });

  if (!ready) return <Blank />;

  const props = {
    go, screen, settings, setSettings: changeSettings, cam: camRef, status, cal: calFits && !(cameraOn && open) ? cal : null, setCal: keepCal, map, frame,
    setDetecting, setRoi, framesListener, record, recording, setNote, initial: preview, setWantPicture, saveNotes, version: VERSION,
    match, setMatch: keepMatch, finishMatch, results,
    markFrom, setMarkFrom, holdStills, turn,
    shareOpen, openShare: () => setShareOpen(true),
    follow: (id) => { setFollowId(id); go('viewer'); },
  };
  // what only a later build's camera takes: asked for only where the build says it can (src/tuning.js)
  const tuned = {
    ...(FINDER && can('finder') ? { finder: FINDER } : null),
    ...(can('clipMegabits') ? { clipMegabits: CLIP_MEGABITS[clipSeconds] } : null),
    // the ball network: only while Neural Ball Finder is on, and only to a build that has it (0.2.0 never hears of it)
    ...(ballNetProp ? { ballNet: ballNetProp } : null),
  };
  // a still under the live picture where a step needs the picture and it can't be told that the live one is showing
  const stillUnder = cameraOn && !turn && !!status && !(status.previewing === true) && (screen === 'aim' || wantPicture);
  const onCamera = (cameraOn && screen !== 'checks') || demo;
  // what floats above every screen: while a clip records, the time left (over the camera, where the Test Clip button
  // was; on a page, in the middle of its top bar), and a few words about what just happened. Over the camera both
  // keep inside the safe areas, as its other controls do (the picture itself runs under them)
  const overStage = onCamera && !turn;
  const { stage, over } = frame;
  const recStyle = overStage
    ? { top: stage.y + over.top, right: shape.w - stage.x - stage.w + over.right, height: 44, borderRadius: 22 }
    : { top: shape.pad.top + 8, alignSelf: 'center' };
  const noteStyle = overStage
    ? { top: stage.y + over.top, left: stage.x + over.left + 52, width: stage.w - over.left - over.right - 104 }
    : { bottom: shape.pad.bottom + 80, left: shape.pad.left, right: shape.pad.right };

  // The camera's steps (and what is laid over them) are dark around the picture whatever the iPhone's appearance, as
  // Apple's Camera is; every other page follows the iPhone, light or dark (ui/theme.js).
  const dark = cameraOn || demo;
  return (
    <Scheme dark={dark}>
      <Screens onCamera={onCamera} hidden={cameraOn || demo}>
        {cameraOn ? <StillUnder cam={camRef} box={frame.stage} mirrored={mirrored} on={stillUnder && !recording} held={stillsHeld} /> : null}
        {demo ? <DrawnCourt box={frame.stage} /> : null}
        {cameraOn ? (
          <CameraView
            ref={camRef}
            style={camTint ? [camTint === 'fill' ? StyleSheet.absoluteFill : boxStyle(frame.stage), s.cameraTint] : [boxStyle(frame.stage), s.camera]}
            position={settings.camera}
            detecting={detecting}
            roi={roi || []}
            {...tuned}
            onStatus={(e) => {
              const st = e.nativeEvent;
              if (st.error) setNote(st.error === 'camera-denied' ? 'Camera access is off. Turn it on in Settings › Line Umpire › Camera.' : 'No camera could be opened.');
              else if (st.w) setStatus(st);
            }}
            onFrames={(e) => {
              const ev = e.nativeEvent;
              // while a clip records, keep what the ball finder saw (to a tenth of a pixel)
              if (collecting.current && ev.frames) {
                for (const row of ev.frames) collecting.current.push(row.map((v, i) => (i === 0 ? Math.round(v * 10000) / 10000 : Math.round(v * 10) / 10)));
              }
              if (collectingNet.current && Array.isArray(ev.net)) for (const r of ev.net) collectingNet.current.push(netForNote(r));
              if (framesListener.current) framesListener.current(ev);
            }}
          />
        ) : null}
        <View style={StyleSheet.absoluteFill} pointerEvents={turn ? 'none' : 'auto'} accessibilityElementsHidden={turn} importantForAccessibility={turn ? 'no-hide-descendants' : 'auto'}>
          {screen === 'home' && open && !setUp && <Review {...props} onSetUp={() => setSetUp(true)} />}
          {screen === 'home' && !(open && !setUp) && <Home {...props} onBack={open ? () => setSetUp(false) : undefined} />}
          {screen === 'review' && <Review {...props} onBack={open ? undefined : () => go('home')} onSetUp={open ? () => { setSetUp(true); go('home'); } : undefined} />}
          {screen === 'speaker' && <Speaker {...props} />}
          {screen === 'aim' && <Aim {...props} />}
          {screen === 'mark' && <Mark {...props} />}
          {screen === 'checks' && <Checks {...props} />}
          {screen === 'calling' && <Calling {...props} />}
          {demo && <Calling {...props} demo />}
          {screen === 'clips' && <Clips {...props} />}
          {screen === 'match' && <Match {...props} />}
          {screen === 'key' && <Key {...props} />}
          {screen === 'follow' && <Follow {...props} />}
          {screen === 'viewer' && followId ? (
            <Viewer id={followId} made={preview && preview.liveMade} view={preview && preview.view} onBack={preview && !preview.viewerInApp ? undefined : () => go('follow')} />
          ) : null}
        </View>
        {turn ? (
          <Turn
            screen={screen}
            fold={open}
            onBack={() => {
              if (screen === 'calling') sayChair('off', { interrupt: true });
              go(BACK_FROM[screen]);
            }}
          />
        ) : null}
        {shareOpen ? <ShareSheet onClose={() => setShareOpen(false)} made={preview && preview.shareMade} /> : null}
        {recording ? <RecordingBadge until={recording.until} style={recStyle} /> : null}
        {note ? <Note style={noteStyle}>{note}</Note> : null}
      </Screens>
    </Scheme>
  );
}

// The app's ground under every screen, and the status bar's words in the colour that reads on it.
function Screens({ onCamera, hidden, children }) {
  const s = useS();
  const scheme = useScheme();
  return (
    <View style={[s.root, onCamera && s.stage]}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} hidden={hidden} />
      {children}
    </View>
  );
}

function Blank() {
  const s = useS();
  return <View style={s.root} />;
}

// A few words about what just happened, floating over the screen: glass, as what floats over content is.
function Note({ style, children }) {
  const s = useS();
  return (
    <View style={[s.noteWrap, style]} pointerEvents="none">
      <View style={s.note}>
        <Tx style={s.noteText}>{children}</Tx>
      </View>
    </View>
  );
}

// One of the ball network's answers as a clip's note keeps it: times to a tenth of a millisecond, places to a tenth
// of a pixel, confidences to a thousandth.
function netForNote(r) {
  const p1 = (v) => Math.round(v * 10) / 10;
  const out = {
    t: Math.round(r.t * 10000) / 10000,
    looked: (r.looked || []).map((w) => w.map(p1)),
    spots: (r.spots || []).map((q) => [p1(q[0]), p1(q[1]), Math.round(q[2] * 1000) / 1000]),
  };
  if (r.ball) out.ball = [p1(r.ball[0]), p1(r.ball[1]), Math.round(r.ball[2] * 1000) / 1000];
  if (r.asked) out.asked = true;
  return out;
}

// While a test clip records: how long is left, top centre, wherever you are.
function RecordingBadge({ until, style }) {
  const s = useS();
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  return (
    <View style={[s.rec, style]} pointerEvents="none" accessible accessibilityLabel={`Recording a test clip, ${left} seconds left`}>
      <View style={s.recDot} />
      <Tx style={s.recText}>{`${left} s`}</Tx>
    </View>
  );
}

const useS = themed((C) => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  stage: { backgroundColor: C.stage },
  // the camera view paints itself black unless told otherwise, which would hide the still kept under it
  camera: { backgroundColor: 'transparent' },
  cameraTint: { backgroundColor: '#8A4B00' },
  noteWrap: { position: 'absolute', alignItems: 'center' },
  note: {
    backgroundColor: C.dark ? 'rgba(34, 45, 39, 0.94)' : 'rgba(255, 255, 255, 0.96)',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.glassLine,
    boxShadow: `0 8px 22px ${C.shadow}`,
    paddingVertical: 11,
    paddingHorizontal: 18,
    maxWidth: 440,
  },
  noteText: { color: C.ink, fontSize: 15, lineHeight: 20, fontWeight: '600', textAlign: 'center' },
  rec: { position: 'absolute', height: 28, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.danger, paddingHorizontal: 14, borderRadius: 14 },
  recDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
  recText: { color: '#fff', fontWeight: '700', fontSize: 14, fontVariant: ['tabular-nums'] },
}));
