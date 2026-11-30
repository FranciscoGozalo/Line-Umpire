/* The phone's line finder, in JavaScript, kept in step with LineFinder in
   modules/line-umpire-camera/ios/Finders.swift, line for line. It is here for tests only: the search that finds the
   court without marks (src/core/findCourt.js) asks the phone's line finder about thousands of spots, and this lets it
   be tried on pictures here (tools/court-picture.mjs draws them). Change one, change the other.

   Near where a crossing of two painted lines is expected, it finds each line's centre every 2 pixels along it (from
   8 to 44 pixels either side of the spot, on a profile of 25 pixels across the line), fits a straight line through
   those, and crosses the two lines. It answers only if the crossing is within 30 pixels of where it was told to look.

   A picture is its brightness: a Uint8Array of w * h, or anything with at(i) (a picture drawn only where it is
   looked at). */

export class LineFinder {
  constructor(luma, width, height) {
    this.luma = luma;
    this.w = width;
    this.h = height;
    this.px = typeof luma.at === 'function' && !(luma instanceof Uint8Array) ? (i) => luma.at(i) : (i) => luma[i];
    this.prof = new Float64Array(25);
  }

  sample(x, y) {
    const { w, h } = this;
    // written so that a number that isn't one (NaN) is turned away too
    if (!(x >= 0 && y >= 0 && x < w - 1 && y < h - 1)) return null;
    const ix = Math.trunc(x);
    const iy = Math.trunc(y);
    const fx = x - ix;
    const fy = y - iy;
    const i = iy * w + ix;
    const a = this.px(i);
    const b = this.px(i + 1);
    const c = this.px(i + w);
    const d = this.px(i + w + 1);
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
  }

  // A straight line through the centre of the painted line that runs through (u, v) along direction (ex, ey).
  fitLine(u, v, ex, ey) {
    const nx = -ey;
    const ny = ex;
    const prof = this.prof;
    const pts = [];
    for (let k = -44; k <= 44; k += 2) {
      if (Math.abs(k) < 7) continue;
      const cx = u + k * ex;
      const cy = v + k * ey;
      let inside = true;
      let lo = Infinity;
      let hi = -Infinity;
      for (let j = -12; j <= 12; j++) {
        const s = this.sample(cx + j * nx, cy + j * ny);
        if (s == null) { inside = false; break; }
        prof[j + 12] = s;
        if (s < lo) lo = s;
        if (s > hi) hi = s;
      }
      if (!inside || !(hi - lo >= 10)) continue;
      const thr = lo + 0.5 * (hi - lo);
      let sw = 0;
      let sj = 0;
      for (let idx = 0; idx < 25; idx++) {
        const val = prof[idx];
        if (val > thr) {
          const wt = val - thr;
          sw += wt;
          sj += wt * (idx - 12);
        }
      }
      if (sw <= 0) continue;
      const off = sj / sw;
      pts.push([cx + off * nx, cy + off * ny]);
    }
    const fit = (keep) => {
      let mx = 0;
      let my = 0;
      for (const p of keep) { mx += p[0]; my += p[1]; }
      mx /= keep.length;
      my /= keep.length;
      let sxx = 0;
      let sxy = 0;
      let syy = 0;
      for (const p of keep) { const dx = p[0] - mx; const dy = p[1] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
      const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
      return { px: mx, py: my, dx: Math.cos(angle), dy: Math.sin(angle), n: keep.length };
    };
    let keep = pts;
    for (let round = 0; round < 2; round++) {
      if (keep.length < 4) return null;
      const f = fit(keep);
      const next = keep.filter((p) => Math.abs(-(p[0] - f.px) * f.dy + (p[1] - f.py) * f.dx) < 1.5);
      if (next.length === keep.length || next.length < 4) return f;
      keep = next;
    }
    if (keep.length < 4) return null;
    return fit(keep);
  }

  // The crossing near (u, v) of the two lines running along e1 and e2, or null if it can't be found.
  crossing(u, v, e1, e2) {
    const a = this.fitLine(u, v, e1[0], e1[1]);
    if (!a) return null;
    const b = this.fitLine(u, v, e2[0], e2[1]);
    if (!b) return null;
    // a.p + s * a.d = b.p + t * b.d
    const det = a.dx * (-b.dy) - a.dy * (-b.dx);
    if (Math.abs(det) < 0.05) return null;
    const rx = b.px - a.px;
    const ry = b.py - a.py;
    const s = (rx * (-b.dy) - ry * (-b.dx)) / det;
    const cx = a.px + s * a.dx;
    const cy = a.py + s * a.dy;
    if (Math.hypot(cx - u, cy - v) > 30) return null;
    return { u: cx, v: cy, quality: Math.min(a.n, b.n) };
  }
}

/* What the camera's findCrossings answers, for a picture here: points are [u, v, e1u, e1v, e2u, e2v] each, and the
   answer is [u, v, quality] each (quality 0, and the spot asked about, where no crossing was found). */
export function findCrossings(finder, points) {
  return points.map((p) => {
    if (!p || p.length < 6) return [0, 0, 0];
    const r = finder.crossing(p[0], p[1], [p[2], p[3]], [p[4], p[5]]);
    return r ? [r.u, r.v, r.quality] : [p[0], p[1], 0];
  });
}
