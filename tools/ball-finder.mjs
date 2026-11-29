/* The phone's ball finder, in JavaScript, kept in step with BallFinder in
   modules/line-umpire-camera/ios/Finders.swift. It is here so its settings can be tried on test clips
   (tools/find-ball.mjs) before they are sent to the phone (src/tuning.js). Change one, change the other.

   A ball is a small spot of tennis-ball yellow with movement in it. A pixel has moved when its brightness differs
   from what was there `lag` frames ago. With grow on (the next build's way), a spot starts from yellow pixels that
   moved and grows through all the yellow joined to them, so it is the whole ball: a ball that is large in the
   picture or slow across it covers part of where it was a moment ago, and that part hasn't "moved". With grow off
   (the first build's way) only the moved pixels count, and such a ball is seen as slivers: too small, and off
   centre. Yellow that doesn't move at all (a ball lying by the fence, a painted line) is never a spot either way.

   A frame is the camera's own kind of picture: a brightness plane (y, w × h) and a colour plane at half the width
   and half the height (cb and cr, cw × ch each), all 0 to 255 (full range). */

export const FINDER_DEFAULTS = { cbMax: 104, crMin: 104, crMax: 156, yMin: 90, motionMin: 14, maxArea: 900, keep: 6, lag: 2, grow: 1 };
// The first build's finder: only the pixels that moved.
export const FIRST_BUILD = { ...FINDER_DEFAULTS, grow: 0 };

export class BallFinder {
  constructor(settings = {}) {
    Object.assign(this, FINDER_DEFAULTS, settings);
    this.roi = null; // [x0, y0, x1, y1] in full-frame pixels, or null for the whole picture
    this.cw = 0;
    this.ch = 0;
  }

  // frame: { w, h, y, cw, ch, cb, cr } with y a Uint8Array(w*h), cb and cr Uint8Array(cw*ch).
  // Returns up to `keep` spots, biggest first: { u, v, d } in full-frame pixels (d: how far across).
  find(frame) {
    const { w: yw, h: yh, y: Y, cw: w, ch: h, cb: CB, cr: CR } = frame;
    if (!(w > 4 && h > 4)) return [];
    const sx = Math.max(1, Math.floor(yw / w));
    const sy = Math.max(1, Math.floor(yh / h));
    const lag = Math.max(1, Math.min(12, Math.trunc(this.lag)));
    if (w !== this.cw || h !== this.ch || lag !== this.kept) {
      this.cw = w;
      this.ch = h;
      this.kept = lag;
      // the last `lag` frames' brightness: before[at] is the frame `lag` frames ago, and is overwritten by this one
      this.before = Array.from({ length: lag }, () => new Uint8Array(w * h));
      this.at = 0;
      this.mask = new Uint8Array(w * h);
      this.stack = new Int32Array(w * h);
    }
    let x0 = 0;
    let y0 = 0;
    let x1 = w;
    let y1 = h;
    if (this.roi && this.roi.length === 4) {
      x0 = Math.max(0, Math.trunc(this.roi[0] / sx));
      y0 = Math.max(0, Math.trunc(this.roi[1] / sy));
      x1 = Math.min(w, Math.trunc(this.roi[2] / sx));
      y1 = Math.min(h, Math.trunc(this.roi[3] / sy));
    }
    if (!(x1 > x0 + 2 && y1 > y0 + 2)) return [];

    const { cbMax, crMin, crMax, yMin, motionMin, maxArea, mask: m, stack } = this;
    // in the mask: 1 yellow that moved (a spot starts there), 3 yellow that didn't (joined on only when growing),
    // 2 already part of a spot, 0 neither
    const still = this.grow ? 3 : 0;
    const old = this.before[this.at];
    this.at = (this.at + 1) % lag;
    for (let y = y0; y < y1; y++) {
      const yRow = y * sy * yw;
      const base = y * w;
      for (let x = x0; x < x1; x++) {
        const i = base + x;
        const luma = Y[yRow + x * sx];
        const moved = Math.abs(luma - old[i]) >= motionMin;
        old[i] = luma;
        const cb = CB[i];
        const cr = CR[i];
        const yellow = cb <= cbMax && cr >= crMin && cr <= crMax && luma >= yMin;
        m[i] = yellow ? (moved ? 1 : still) : 0;
      }
    }

    const blobs = [];
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const start = y * w + x;
        if (m[start] !== 1) continue;
        let count = 0;
        let sumX = 0;
        let sumY = 0;
        let minX = x;
        let maxX = x;
        let minY = y;
        let maxY = y;
        let top = 0;
        m[start] = 2;
        stack[top++] = start;
        while (top > 0) {
          const j = stack[--top];
          const jx = j % w;
          const jy = (j - jx) / w;
          count++;
          sumX += jx;
          sumY += jy;
          if (jx < minX) minX = jx;
          if (jx > maxX) maxX = jx;
          if (jy < minY) minY = jy;
          if (jy > maxY) maxY = jy;
          if (jx > x0 && (m[j - 1] === 1 || m[j - 1] === 3)) { m[j - 1] = 2; stack[top++] = j - 1; }
          if (jx + 1 < x1 && (m[j + 1] === 1 || m[j + 1] === 3)) { m[j + 1] = 2; stack[top++] = j + 1; }
          if (jy > y0 && (m[j - w] === 1 || m[j - w] === 3)) { m[j - w] = 2; stack[top++] = j - w; }
          if (jy + 1 < y1 && (m[j + w] === 1 || m[j + w] === 3)) { m[j + w] = 2; stack[top++] = j + w; }
        }
        // a ball is a small spot; a moving yellow shirt is not
        if (count >= 1 && count <= maxArea) {
          const across = Math.min(maxX - minX + 1, maxY - minY + 1);
          blobs.push({ u: (sumX / count + 0.5) * sx, v: (sumY / count + 0.5) * sy, d: across * Math.min(sx, sy), area: count });
        }
      }
    }
    // biggest first; equal ones in a set order (down the picture, then across), so the Swift and this keep the same
    blobs.sort((a, b) => b.d - a.d || a.v - b.v || a.u - b.u);
    return blobs.slice(0, this.keep);
  }
}

// Tennis-ball yellow, a court and white as the camera reports them (full range, BT.601): for tests and made-up clips.
export function toYCbCr(r, g, b) {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  return [Math.round(y), Math.round(128 + (b - y) * 0.564), Math.round(128 + (r - y) * 0.713)];
}
