/* A stand-in for the native side, for the browser preview only (Metro picks this file for the web; the iPhone gets
   index.js and the Swift). The camera shows a drawn tennis court as a phone on the back fence would see it: a pinhole
   camera 2.6 m up (sim.height), 6 m behind the baseline, a 72° lens. The line finder answers with where the crossings really are,
   so Mark the court works as it does on the phone. `sim` holds what the phone would report (which way up it is, the
   speaker, the battery, the heat, what the build can do); src/preview.web.js sets it from the page's address. Like
   0.2.0 it can do nothing beyond the first build, unless the address asks for the ball network (&net=): then it says
   it has 'ballNet', and while the camera is given the network it reports it as sim.netState says. */
import React, { forwardRef, useEffect, useImperativeHandle, useMemo } from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { COURT, KEYPOINTS, STRIPS } from '../../src/core/geometry';

export const sim = {
  roll: 0, // degrees: the screen's right end lower
  tilt: 12,
  picture: null, // 'landscape' | 'portrait' to say which way the camera's picture is, whatever the window's shape
  crossings: true, // false: the line finder finds none, so the court is from the marks alone
  height: 2.6, // metres: how far up the back fence the phone is (6 m behind the baseline)
  route: { name: 'Speaker', type: 'Speaker' },
  battery: { level: 0.82, state: 'unplugged' },
  heat: 'nominal',
  said: [],
  // what this build can do beyond the first (FEATURES): nothing, unless the address asks for the ball network
  features: [],
  // the ball network's state while the camera is given it ('ready', 'loading', 'failed: why')
  netState: 'ready',
};

const HFOV = 72;
const LONG = 1920;
const SHORT = 1080;
const FOCAL = (LONG / 2) / Math.tan((HFOV * Math.PI) / 360);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// The camera, 6 m behind the baseline and sim.height up (2.6 m; the preview's &height= puts it elsewhere)
let made = null;
function eye() {
  const height = sim.height || 2.6;
  if (made && made.height === height) return made;
  const EYE = [0.3, -COURT.halfL - 6, height];
  const PITCH = (Math.atan2(EYE[2], 6) + Math.atan2(EYE[2], 6 + 2 * COURT.halfL)) / 2;
  const YAW = Math.atan2(-EYE[0], 6 + COURT.halfL);
  const FWD = [Math.sin(YAW) * Math.cos(PITCH), Math.cos(YAW) * Math.cos(PITCH), -Math.sin(PITCH)];
  const RIGHT = (() => { const n = Math.hypot(FWD[0], FWD[1]); return [FWD[1] / n, -FWD[0] / n, 0]; })();
  const DOWN = [FWD[1] * RIGHT[2] - FWD[2] * RIGHT[1], FWD[2] * RIGHT[0] - FWD[0] * RIGHT[2], FWD[0] * RIGHT[1] - FWD[1] * RIGHT[0]];
  made = { height, EYE, PITCH, FWD, RIGHT, DOWN };
  return made;
}

// Where a point of the world lands in a picture w by h (pixels, not mirrored).
export function project(X, w = LONG, h = SHORT) {
  const { EYE, FWD, RIGHT, DOWN } = eye();
  const d = [X[0] - EYE[0], X[1] - EYE[1], X[2] - EYE[2]];
  const z = Math.max(0.05, dot(FWD, d));
  return { u: (FOCAL * dot(RIGHT, d)) / z + w / 2, v: (FOCAL * dot(DOWN, d)) / z + h / 2 };
}

export function pictureSize(windowW, windowH) {
  const landscape = sim.picture ? sim.picture === 'landscape' : windowW >= windowH;
  return landscape ? { w: LONG, h: SHORT } : { w: SHORT, h: LONG };
}

function sceneSvg(w, h) {
  const P = (x, y, z = 0) => { const p = project([x, y, z], w, h); return `${p.u.toFixed(1)},${p.v.toFixed(1)}`; };
  const poly = (pts, fill, extra = '') => `<polygon points="${pts.map((p) => P(...p)).join(' ')}" fill="${fill}" ${extra}/>`;
  const horizon = h / 2 - FOCAL * Math.tan(eye().PITCH);
  const L = COURT.halfL;
  const D = COURT.halfD;
  const fenceY = L + 6.5;
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`);
  out.push('<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8FB6DA"/><stop offset="1" stop-color="#D3E2EE"/></linearGradient></defs>');
  out.push(`<rect width="${w}" height="${h}" fill="url(#sky)"/>`);
  // trees behind the far fence
  let trees = `M0 ${horizon}`;
  for (let i = 0; i <= 24; i++) {
    const x = (w * i) / 24;
    const top = horizon - 90 - 46 * Math.abs(Math.sin(i * 1.7)) - 30 * Math.abs(Math.cos(i * 0.9));
    trees += ` Q${x - w / 48} ${top - 26} ${x} ${top + 18}`;
  }
  out.push(`<path d="${trees} L${w} ${horizon} Z" fill="#33523A"/>`);
  out.push(`<rect y="${horizon}" width="${w}" height="${h - horizon}" fill="#2E6A57"/>`);
  out.push(poly([[-30, fenceY, 0], [30, fenceY, 0], [30, fenceY, 3], [-30, fenceY, 3]], '#1F3B2C', 'fill-opacity="0.9"'));
  for (let x = -27; x <= 27; x += 3) out.push(poly([[x - 0.05, fenceY, 0], [x + 0.05, fenceY, 0], [x + 0.05, fenceY, 3.1], [x - 0.05, fenceY, 3.1]], '#101F17'));
  // the court, its lines, the net
  out.push(poly([[-D, L, 0], [D, L, 0], [D, -L, 0], [-D, -L, 0]], '#3A6EA8'));
  for (const [x0, x1, y0, y1] of STRIPS) out.push(poly([[x0, y1, 0], [x1, y1, 0], [x1, y0, 0], [x0, y0, 0]], '#F4F6F2'));
  const post = 6.4;
  out.push(poly([[-post, 0, 0], [post, 0, 0], [post, 0, COURT.netP], [0, 0, COURT.netC], [-post, 0, COURT.netP]], '#0B1410', 'fill-opacity="0.42"'));
  out.push(poly([[-post, 0, COURT.netP - 0.06], [0, 0, COURT.netC - 0.06], [post, 0, COURT.netP - 0.06], [post, 0, COURT.netP], [0, 0, COURT.netC], [-post, 0, COURT.netP]], '#FFFFFF'));
  for (const x of [-post, post]) out.push(poly([[x - 0.05, 0, 0], [x + 0.05, 0, 0], [x + 0.05, 0, COURT.netP + 0.03], [x - 0.05, 0, COURT.netP + 0.03]], '#1B1B1B'));
  out.push('</svg>');
  return out.join('');
}

const uriOf = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
const FPS = { front: 120, back: 240, backWide: 60 };

export const CameraView = forwardRef(function CameraView({ style, position = 'front', onStatus, ballNet }, ref) {
  const win = useWindowDimensions();
  const { w, h } = pictureSize(win.width, win.height);
  const uri = useMemo(() => uriOf(sceneSvg(w, h)), [w, h, sim.height]);
  const mirrored = position === 'front';

  useImperativeHandle(ref, () => ({
    takeStill: async () => ({ uri, w, h }),
    // each asked-for crossing: the nearest real one, with a score the app takes as found
    findCrossings: async (points) => points.map(([u, v]) => {
      let best = null;
      for (const [X, Y] of KEYPOINTS) {
        const p = project([X, Y, 0], w, h);
        const d = Math.hypot(p.u - u, p.v - v);
        if (!best || d < best.d) best = { d, p };
      }
      return sim.crossings && best && best.d < 80 ? [best.p.u, best.p.v, 9] : [u, v, 0];
    }),
    startClip: (seconds) => new Promise((resolve) => { setTimeout(() => resolve({ uri: 'file:///clips/clip-preview.mov' }), seconds * 1000); }),
    stopClip: async () => {},
  }), [uri, w, h]);

  // given the ball network (a build that has it), the status says how it is, as the phone's does
  const netOn = !!(ballNet && ballNet.on);
  useEffect(() => {
    const net = netOn ? { netState: sim.netState, netMs: sim.netState === 'ready' ? 2.1 : 0, netCoreMs: sim.netState === 'ready' ? 1.4 : 0, netChecks: sim.netState === 'ready' ? 58 : 0, netSkipped: 0 } : null;
    const send = () => onStatus && onStatus({ nativeEvent: { fps: FPS[position] || 120, measuredFps: (FPS[position] || 120) - 1.6, procMs: 2.1, w, h, fov: HFOV, position, mirrored, recording: false, ...net } });
    send();
    const id = setInterval(send, 1000);
    return () => clearInterval(id);
  }, [w, h, position, mirrored, netOn]);

  return (
    <View style={[style, s.camera]}>
      <Image source={{ uri }} resizeMode="contain" style={[StyleSheet.absoluteFill, mirrored && s.mirrored]} />
    </View>
  );
});

// Apple's button for choosing a speaker, drawn here as its usual picture.
export function RoutePicker({ style }) {
  return (
    <View style={[style, s.picker]}>
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Path d="M12 15.5 6.5 21h11z" fill="#fff" />
        <Path d="M7.6 16.6a6.2 6.2 0 1 1 8.8 0M5 19.2a9.8 9.8 0 1 1 14 0" stroke="#fff" strokeWidth={1.7} fill="none" strokeLinecap="round" />
        <Circle cx={12} cy={12} r={1.4} fill="#fff" />
      </Svg>
    </View>
  );
}

export const FEATURES = sim.features;
export const can = (feature) => sim.features.includes(feature);
export const loadClips = async () => [];
export const playClip = async () => false;
export const keepSpeakerAwake = async () => false;
export const audioRoute = () => sim.route;
export const say = async (text) => { sim.said.push(text); };
export const cameraAccess = () => 'granted';
export const requestCameraAccess = async () => 'granted';
export const thermalState = () => sim.heat;
export const battery = async () => sim.battery;
export const setCalling = async () => {};

// Gravity as the phone would feel it: upright in an upright window, else on its side with the roll and tilt asked for.
export function motion() {
  const upright = typeof window !== 'undefined' && window.innerHeight > window.innerWidth && sim.picture !== 'landscape';
  if (upright) return { gx: 0.02, gy: -0.97, gz: -0.24, peak: 0 };
  const a = (sim.roll * Math.PI) / 180;
  const t = (sim.tilt * Math.PI) / 180;
  return { gx: -Math.cos(a) * Math.cos(t), gy: -Math.sin(a) * Math.cos(t), gz: Math.sin(t), peak: 0 };
}

const s = StyleSheet.create({
  camera: { backgroundColor: '#000', overflow: 'hidden' },
  mirrored: { transform: [{ scaleX: -1 }] },
  picker: { alignItems: 'center', justifyContent: 'center' },
});
