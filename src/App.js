/* Line Umpire: the screens, and the one camera they share.

   Home → Speaker → Aim → Mark the court → Checks → Calling. The camera stays on from Aim to Calling, so moving
   between those steps never restarts it.

   The app opens the way the phone is held and turns with it. Home, Speaker and Test Clips work either way up. The
   camera steps need the phone on its side (the court's width only fits a picture that is wider than it is tall), so
   upright they show how to turn it, and a court marked sideways is never drawn over a picture that is the other way
   round. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { File } from 'expo-file-system';
import { CameraView, motion, say } from '../modules/line-umpire-camera';
import { C, T, Tx } from './ui/kit';
import { boxStyle, stageFor, useShape } from './ui/layout';
import { makeMapping } from './ui/mapping';
import { previewState } from './preview';
import Home from './screens/Home';
import Speaker from './screens/Speaker';
import Aim from './screens/Aim';
import Mark from './screens/Mark';
import Checks from './screens/Checks';
import Calling from './screens/Calling';
import Clips from './screens/Clips';
import Turn from './screens/Turn';

const CAMERA_SCREENS = ['aim', 'mark', 'checks', 'calling'];
// where the way back leads from each camera step, for the screen that asks you to turn the phone
const BACK_FROM = { aim: 'speaker', mark: 'aim', checks: 'mark', calling: 'home' };
export const VERSION = '0.1.0';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* Open the way the phone is held. The build starts on its side whatever happens (its settings allow nothing else
   until the next build), so: read which way up the phone really is, hold the screen to that for a moment, then let
   it turn freely. Nothing is drawn until the first of those has been asked for, so the app never shows sideways first. */
function useOpensAsHeld() {
  const [ready, setReady] = useState(Platform.OS === 'web');
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    let live = true;
    const Lock = ScreenOrientation.OrientationLock;
    (async () => {
      let g = null;
      for (let i = 0; i < 12 && live; i++) {
        try { g = motion(); } catch (e) { g = null; }
        if (g && g.gx != null) break;
        await wait(50);
      }
      const known = g && g.gx != null;
      const len = known ? Math.hypot(g.gx, g.gy, g.gz) : 0;
      // on its side only when gravity clearly runs along the phone's width; flat on a table counts as upright
      const sideways = known && Math.abs(g.gx) > Math.abs(g.gy) && Math.abs(g.gx) > 0.35 * len;
      try { await ScreenOrientation.lockAsync(sideways ? Lock.LANDSCAPE : Lock.PORTRAIT_UP); } catch (e) { /* stays as it is */ }
      if (live) setReady(true);
      await wait(700);
      try { await ScreenOrientation.lockAsync(Lock.ALL_BUT_UPSIDE_DOWN); } catch (e) { /* stays as it is */ }
    })();
    return () => { live = false; };
  }, []);
  return ready;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Shell />
    </SafeAreaProvider>
  );
}

function Shell() {
  const preview = useMemo(previewState, []);
  const ready = useOpensAsHeld();
  const shape = useShape();
  const [screen, setScreen] = useState((preview && preview.screen) || 'home');
  const [settings, setSettings] = useState((preview && preview.settings) || { camera: 'front', lines: 'singles', voice: true });
  const [status, setStatus] = useState(null);
  const [cal, setCal] = useState((preview && preview.cal) || null);
  const [detecting, setDetecting] = useState(false);
  const [roi, setRoi] = useState(null);
  const [recording, setRecording] = useState((preview && preview.recording) || null);
  const [note, setNote] = useState((preview && preview.note) || null);
  const camRef = useRef(null);
  const framesListener = useRef(null);
  const calRef = useRef(null);
  calRef.current = cal;
  const statusRef = useRef(null);
  statusRef.current = status;

  useEffect(() => {
    if (!note) return undefined;
    AccessibilityInfo.announceForAccessibility(note);
    if (preview && preview.note) return undefined;
    const id = setTimeout(() => setNote(null), 4000);
    return () => clearTimeout(id);
  }, [note, preview]);

  const cameraOn = CAMERA_SCREENS.includes(screen);
  useEffect(() => { if (!cameraOn) setStatus(null); }, [cameraOn]);

  // A court belongs to the camera it was marked with.
  const changeSettings = (next) => {
    if (next.camera !== settings.camera) setCal(null);
    setSettings(next);
  };

  const sw = status && status.w;
  const sh = status && status.h;
  const mirrored = !!(status && status.mirrored);
  // the camera steps need a picture wider than it is tall: the picture itself says so once the camera is running
  const upright = sw ? sh > sw : shape.h > shape.w;
  const turn = cameraOn && upright;
  const aspect = sw && sw > sh ? sw / sh : 16 / 9;
  const { w, h, inset } = shape;
  const frame = useMemo(() => stageFor(w, h, inset, aspect), [w, h, inset.top, inset.left, inset.bottom, inset.right, aspect]);
  const map = useMemo(
    () => (sw && frame.stage.w > 0 ? makeMapping(frame.stage.w, frame.stage.h, sw, sh, mirrored) : null),
    [frame.stage.w, frame.stage.h, sw, sh, mirrored],
  );
  // a court marked on a picture of another shape is not this picture's court
  const calFits = !!(cal && cal.ok && (!sw || (cal.K.w === sw && cal.K.h === sh)));

  // A test clip: 30 seconds straight from the camera, and beside it what the app knew (the court, the lens).
  const record = useCallback(async (seconds = 30) => {
    if (!camRef.current || recording) return;
    setRecording({ until: Date.now() + seconds * 1000 });
    try {
      const res = await camRef.current.startClip(seconds);
      const st = statusRef.current || {};
      const c = calRef.current;
      const info = {
        app: `Line Umpire ${VERSION}`,
        recordedAt: new Date().toISOString(),
        camera: st.position, fps: st.fps, width: st.w, height: st.h, fovDegrees: st.fov,
        calibration: c ? { H: c.H, K: c.K, height: c.height, offMiddle: c.x, fenceBehindBaseline: c.back, refined: c.refined, crossingsFound: c.found, marks: c.marks, which: c.which } : null,
      };
      try {
        const video = new File(res.uri);
        const side = new File(video.parentDirectory, video.name.replace(/\.mov$/, '.json'));
        side.write(JSON.stringify(info, null, 2));
      } catch (e) {
        // the clip is saved all the same
      }
      setNote('Test clip saved. Find it under Test Clips on the first screen.');
    } catch (e) {
      setNote(`The clip was not saved: ${e && e.message ? e.message : e}`);
    } finally {
      setRecording(null);
    }
  }, [recording]);

  if (!ready) return <View style={s.root} />;

  const props = {
    go: setScreen, screen, settings, setSettings: changeSettings, cam: camRef, status, cal: calFits ? cal : null, setCal, map, frame,
    setDetecting, setRoi, framesListener, record, recording, setNote, initial: preview,
  };
  const onCamera = cameraOn && screen !== 'checks';
  // what floats above every screen: while a clip records, the time left (over the camera, where the Test Clip button
  // was; on a page, in the middle of its top bar), and a few words about what just happened
  const overStage = onCamera && !turn;
  const recStyle = overStage
    ? { top: frame.stage.y + 8, right: shape.w - frame.stage.x - frame.stage.w + 8, height: 44, borderRadius: 22 }
    : { top: shape.pad.top + 8, alignSelf: 'center' };
  const noteStyle = overStage
    ? { top: frame.stage.y + 8, left: frame.stage.x + 60, width: frame.stage.w - 120 }
    : { bottom: shape.pad.bottom + 74, left: shape.pad.left, right: shape.pad.right };

  return (
    <View style={[s.root, onCamera && s.stage]}>
      <StatusBar style="light" hidden={cameraOn} />
      {cameraOn ? (
        <CameraView
          ref={camRef}
          style={boxStyle(frame.stage)}
          position={settings.camera}
          detecting={detecting}
          roi={roi || []}
          onStatus={(e) => {
            const st = e.nativeEvent;
            if (st.error) setNote(st.error === 'camera-denied' ? 'Camera access is off. Turn it on in Settings › Line Umpire › Camera.' : 'No camera could be opened.');
            else if (st.w) setStatus(st);
          }}
          onFrames={(e) => { if (framesListener.current) framesListener.current(e.nativeEvent); }}
        />
      ) : null}
      <View style={StyleSheet.absoluteFill} pointerEvents={turn ? 'none' : 'auto'} accessibilityElementsHidden={turn} importantForAccessibility={turn ? 'no-hide-descendants' : 'auto'}>
        {screen === 'home' && <Home {...props} />}
        {screen === 'speaker' && <Speaker {...props} />}
        {screen === 'aim' && <Aim {...props} />}
        {screen === 'mark' && <Mark {...props} />}
        {screen === 'checks' && <Checks {...props} />}
        {screen === 'calling' && <Calling {...props} />}
        {screen === 'clips' && <Clips {...props} />}
      </View>
      {turn ? (
        <Turn
          screen={screen}
          onBack={() => {
            if (screen === 'calling') say('Line umpire off.').catch(() => {});
            setScreen(BACK_FROM[screen]);
          }}
        />
      ) : null}
      {recording ? <RecordingBadge until={recording.until} style={recStyle} /> : null}
      {note ? (
        <View style={[s.noteWrap, noteStyle]} pointerEvents="none">
          <View style={s.note}>
            <Tx style={[T.sub, s.noteText]}>{note}</Tx>
          </View>
        </View>
      ) : null}
    </View>
  );
}

// While a test clip records: how long is left, top centre, wherever you are.
function RecordingBadge({ until, style }) {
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

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  stage: { backgroundColor: C.stage },
  noteWrap: { position: 'absolute', alignItems: 'center' },
  note: { backgroundColor: C.raised, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: C.edge, paddingVertical: 10, paddingHorizontal: 16, maxWidth: 440 },
  noteText: { color: C.ink, textAlign: 'center' },
  rec: { position: 'absolute', height: 28, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#C8261F', paddingHorizontal: 14, borderRadius: 14 },
  recDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
  recText: { color: '#fff', fontWeight: '700', fontSize: 14, fontVariant: ['tabular-nums'] },
});
