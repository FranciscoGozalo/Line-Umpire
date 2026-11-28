/* Line Umpire: the screens, and the one camera they share.

   Home → Speaker → Aim → Mark the court → Checks → Calling. The camera stays on from Aim to Calling, so moving
   between those steps never restarts it. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { File } from 'expo-file-system';
import { CameraView } from '../modules/line-umpire-camera';
import { C } from './ui/kit';
import { makeMapping } from './ui/mapping';
import Home from './screens/Home';
import Speaker from './screens/Speaker';
import Aim from './screens/Aim';
import Mark from './screens/Mark';
import Checks from './screens/Checks';
import Calling from './screens/Calling';
import Clips from './screens/Clips';

const CAMERA_SCREENS = ['aim', 'mark', 'checks', 'calling'];
export const VERSION = '0.1.0';

export default function App() {
  const [screen, setScreen] = useState('home');
  const [settings, setSettings] = useState({ camera: 'front', lines: 'singles', voice: true });
  const [status, setStatus] = useState(null);
  const [cal, setCal] = useState(null);
  const [layout, setLayout] = useState({ w: 0, h: 0 });
  const [detecting, setDetecting] = useState(false);
  const [roi, setRoi] = useState(null);
  const [recording, setRecording] = useState(null);
  const [note, setNote] = useState(null);
  const camRef = useRef(null);
  const framesListener = useRef(null);
  const calRef = useRef(null);
  calRef.current = cal;
  const statusRef = useRef(null);
  statusRef.current = status;

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
  }, []);

  useEffect(() => {
    if (!note) return undefined;
    const id = setTimeout(() => setNote(null), 4000);
    return () => clearTimeout(id);
  }, [note]);

  const cameraOn = CAMERA_SCREENS.includes(screen);
  const sw = status && status.w;
  const sh = status && status.h;
  const mirrored = !!(status && status.mirrored);
  const map = useMemo(() => (sw && layout.w ? makeMapping(layout.w, layout.h, sw, sh, mirrored) : null), [layout.w, layout.h, sw, sh, mirrored]);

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
      setNote('Test clip saved. Find it under Test clips on the first screen.');
    } catch (e) {
      setNote(`The clip was not saved: ${e && e.message ? e.message : e}`);
    } finally {
      setRecording(null);
    }
  }, [recording]);

  const props = {
    go: setScreen, screen, settings, setSettings, cam: camRef, status, cal, setCal, map, layout,
    setDetecting, setRoi, framesListener, record, recording, setNote,
  };

  return (
    <SafeAreaProvider>
      <View style={s.root} onLayout={(e) => setLayout({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        <StatusBar hidden />
        {cameraOn && (
          <CameraView
            ref={camRef}
            style={StyleSheet.absoluteFill}
            position={settings.camera}
            detecting={detecting}
            roi={roi || []}
            onStatus={(e) => {
              const st = e.nativeEvent;
              if (st.error) setNote(st.error === 'camera-denied' ? 'Camera access is off: Settings › Line Umpire › Camera.' : 'No camera could be opened.');
              else if (st.w) setStatus(st);
            }}
            onFrames={(e) => { if (framesListener.current) framesListener.current(e.nativeEvent); }}
          />
        )}
        {screen === 'home' && <Home {...props} />}
        {screen === 'speaker' && <Speaker {...props} />}
        {screen === 'aim' && <Aim {...props} />}
        {screen === 'mark' && <Mark {...props} />}
        {screen === 'checks' && <Checks {...props} />}
        {screen === 'calling' && <Calling {...props} />}
        {screen === 'clips' && <Clips {...props} />}
        {recording && <RecordingBadge until={recording.until} />}
        {note && (
          <View style={s.note} pointerEvents="none">
            <Text style={s.noteText}>{note}</Text>
          </View>
        )}
      </View>
    </SafeAreaProvider>
  );
}

function RecordingBadge({ until }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  return (
    <View style={s.rec} pointerEvents="none">
      <View style={s.recDot} />
      <Text style={s.recText}>Recording a test clip · {left} s</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  note: { position: 'absolute', left: 0, right: 0, bottom: 18, alignItems: 'center' },
  noteText: { backgroundColor: C.panel, color: C.ink, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 14, fontSize: 15, overflow: 'hidden', maxWidth: 560, textAlign: 'center' },
  rec: { position: 'absolute', top: 14, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(200, 30, 25, 0.9)', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999 },
  recDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff', marginRight: 8 },
  recText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
