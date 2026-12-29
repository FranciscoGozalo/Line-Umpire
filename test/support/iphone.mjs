/* Stands in for what the app's own modules (src/, outside the core) ask of iPhone: react-native, and the umpire's native side (modules/umpire), with an
   Apple Watch and an Apple Intelligence the test plays. */
import { registerHooks } from 'node:module';

const here = import.meta.url;
const files = new URL('./files.mjs', here).href;
registerHooks({
  resolve(name, context, next) {
    if (name === 'expo-file-system') return { url: files, shortCircuit: true };
    if (name === 'react-native' || name.endsWith('modules/umpire')) return { url: here, shortCircuit: true };
    try { return next(name, context); } catch (e) { if (name.startsWith('.')) return next(`${name}.js`, context); throw e; }
  },
});

// how long the app would wait for something is no reason for a test to go on
const wait = globalThis.setTimeout;
globalThis.setTimeout = (...of) => { const timer = wait(...of); timer.unref(); return timer; };

export const iphone = { told: [], heard: null, asked: [], writes: () => null };
export const AppState = { currentState: 'active', addEventListener: () => ({ remove() {} }) };
export const Settings = { get: () => null };

export const have = () => new Set();
export const say = async () => true;
export const hush = () => {};
export const calls = () => {};
export const tell = (state) => { iphone.told.push(state); };
export const watch = () => ({ paired: true, installed: true, reachable: true });
export const openWatch = async () => true;
export const onHeard = (fn) => { iphone.heard = fn; return () => {}; };
export const appleStands = () => ({ state: 'none' });
export const writesHere = () => 'ready';
export const summarise = async (what) => { iphone.asked.push(what); const text = iphone.writes(what); return text ? { text } : { state: 'failed' }; };
export const summariseThere = async () => ({ state: 'failed' });
