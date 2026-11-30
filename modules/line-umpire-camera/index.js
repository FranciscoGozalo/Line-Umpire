/* The native side of Line Umpire (ios/*.swift), as the app's JavaScript sees it. */
import { requireNativeModule, requireNativeView } from 'expo';

const Native = requireNativeModule('LineUmpireCamera');

// The camera on screen. Props: position ('front' | 'back' | 'backWide'), detecting (bool), roi ([x0, y0, x1, y1]
// in picture pixels). Events: onStatus ({fps, measuredFps, procMs, w, h, fov, position, mirrored, recording} or
// {error}), onFrames ({frames: [[t, n, u, v, d, ...]], w, h}). Methods on its ref: takeStill(), findCrossings(points),
// startClip(seconds), stopClip().
//
// A build with 'ballNet' (the ball network, BallNet.swift; docs/ball-net.md) also takes the prop ballNet ({ on: true,
// ...src/tuning.js BALL_NET }; never sent while that is null), and while it is on: onFrames carries `net` beside the
// frames, a list of the frames it judged since the last ({ t, looked: [[x0, y0, side], ...], spots: [[u, v,
// confidence], ...], ball: [u, v, confidence] where it followed the ball, asked: true when the umpire asked}); the
// status adds netState ('loading', 'ready', 'failed: why'), netMs (each check, its pixels and Core ML), netCoreMs,
// netChecks and netSkipped (this last second); and ballNetLook(path) on its ref has the frames around a bounce judged
// ([[t, u, v, across], ...], src/core/umpire.js netAsks). Off, nothing of it is sent or added.
//
// Give it a width and a height. Asked only to fill its parent (StyleSheet.absoluteFill: edges, no size), iOS leaves
// an Expo view with no size at all: that is why the first version's live picture never showed (seen on the simulator
// on 29 November 2026, with the view coloured in: in a box with a size it is there, filling its parent it is not).
// The same goes for RoutePicker.
export const CameraView = requireNativeView('LineUmpireCamera');

// Apple's button for choosing where sound plays (the Bluetooth speaker).
export const RoutePicker = requireNativeView('LineUmpireRoutePicker');

// What this build's native side can do beyond the first build's (none there): 'sayOptions', 'clips', 'finder',
// 'clipMegabits', 'speakerAwake', and from 0.3.0 'ballNet'. JavaScript arrives in updates, so it asks before using
// any of them.
export const FEATURES = Native.features || [];
export const can = (feature) => FEATURES.includes(feature);

export const audioRoute = () => Native.audioRoute();
// options (rate, pitch, volume) only reach a build that takes them
export const say = (text, options) => (options && can('sayOptions') ? Native.say(text, options) : Native.say(text));
// Recorded calls (docs/calls.md): loadClips({name: file}) answers the names loaded; playClip answers whether it played.
export const loadClips = (clips) => (can('clips') ? Native.loadClips(clips) : Promise.resolve([]));
export const playClip = (name, volume = 1) => (can('clips') ? Native.playClip(name, volume) : Promise.resolve(false));
// A sound too quiet and low to hear, kept playing so a Bluetooth speaker stays awake and doesn't lose the start of
// "Out". how: { level (0 to 0.05), hz (10 to 200) }, both numbers, or nothing for the build's own.
export const keepSpeakerAwake = (on, how) => (can('speakerAwake')
  ? Native.keepSpeakerAwake(!!on, how && Number.isFinite(how.level) ? how.level : null, how && Number.isFinite(how.hz) ? how.hz : null)
  : Promise.resolve(false));
export const cameraAccess = () => Native.cameraAccess();
export const requestCameraAccess = () => Native.requestCameraAccess();
export const motion = () => Native.motion();
export const thermalState = () => Native.thermalState();
export const battery = () => Native.battery();
export const setCalling = (on) => Native.setCalling(on);
