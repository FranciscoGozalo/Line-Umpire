/* The native side of Line Umpire (ios/*.swift), as the app's JavaScript sees it. */
import { requireNativeModule, requireNativeView } from 'expo';

const Native = requireNativeModule('LineUmpireCamera');

// The camera on screen. Props: position ('front' | 'back' | 'backWide'), detecting (bool), roi ([x0, y0, x1, y1]
// in picture pixels). Events: onStatus ({fps, measuredFps, procMs, w, h, fov, position, mirrored, recording} or
// {error}), onFrames ({frames: [[t, n, u, v, d, ...]], w, h}). Methods on its ref: takeStill(), findCrossings(points),
// startClip(seconds), stopClip().
export const CameraView = requireNativeView('LineUmpireCamera');

// Apple's button for choosing where sound plays (the Bluetooth speaker).
export const RoutePicker = requireNativeView('LineUmpireRoutePicker');

export const audioRoute = () => Native.audioRoute();
export const say = (text) => Native.say(text);
export const cameraAccess = () => Native.cameraAccess();
export const requestCameraAccess = () => Native.requestCameraAccess();
export const motion = () => Native.motion();
export const thermalState = () => Native.thermalState();
export const battery = () => Native.battery();
export const setCalling = (on) => Native.setCalling(on);
