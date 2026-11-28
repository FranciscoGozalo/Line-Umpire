/* The screen stays on from Aim to Calling: the phone is on the fence and nobody is touching it. Dimming for
   calling (the camera module's setCalling) uses the same iPhone setting and clears it when it ends, so after that
   the wish is put back with again(). */
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

const TAG = 'line-umpire';
let wanted = false;

async function apply() {
  try {
    await deactivateKeepAwake(TAG);
    if (wanted) await activateKeepAwakeAsync(TAG);
  } catch (e) {
    // the iPhone keeps its own time to sleep
  }
}

export function stayAwake(on) {
  wanted = !!on;
  apply();
}

export function again() {
  apply();
}
