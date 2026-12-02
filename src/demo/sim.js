/* Line Judge mock engine.
   Simulated here: the match (ball flight with drag, spin and bounce), the camera's ball detector
   (true position + pixel noise + misses) and the racket-hit detector.
   Real logic: court calibration from line marks, ball tracking, finding the bounce,
   mapping it onto the court and making the in/out call. */
(function (root) {
  'use strict';

  const G = 9.81;
  const BALL_R = 0.0335;     // ball radius, m
  const KD = 0.0204;         // drag: 0.5 * rho * Cd * A / m
  const E_BOUNCE = 0.75;     // vertical speed kept at the bounce
  const MU_BOUNCE = 0.62;    // horizontal speed kept at the bounce
  const FOOT = 0.015;        // half width of the ball's mark on the ground
  const COURT = { halfL: 11.885, halfS: 4.115, halfD: 5.485, svc: 6.40, lw: 0.05, netC: 0.914, netP: 1.07, postX: 6.399 };

  // ---------- random ----------
  function makeRand(seed) {
    let a = seed >>> 0;
    const u = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const r = () => u();
    r.range = (lo, hi) => lo + (hi - lo) * u();
    r.gauss = () => { let x = 0; while (x === 0) x = u(); return Math.sqrt(-2 * Math.log(x)) * Math.cos(2 * Math.PI * u()); };
    return r;
  }

  // ---------- small linear algebra ----------
  function solveLinear(A, b) {
    const n = b.length;
    const M = A.map((r, i) => r.concat([b[i]]));
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-12) return null;
      if (p !== c) { const tmp = M[p]; M[p] = M[c]; M[c] = tmp; }
      for (let r = c + 1; r < n; r++) {
        const f = M[r][c] / M[c][c];
        if (f === 0) continue;
        for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
      }
    }
    const x = new Array(n);
    for (let r = n - 1; r >= 0; r--) {
      let s = M[r][n];
      for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
      x[r] = s / M[r][r];
    }
    return x;
  }

  function lstsq(rows, ys, ridge) {
    const m = rows[0].length;
    const A = [], b = new Array(m).fill(0);
    for (let i = 0; i < m; i++) A.push(new Array(m).fill(0));
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let i = 0; i < m; i++) {
        if (row[i] === 0) continue;
        b[i] += row[i] * ys[r];
        for (let j = 0; j < m; j++) A[i][j] += row[i] * row[j];
      }
    }
    if (ridge) for (const [i, l] of ridge) A[i][i] += l;
    const x = solveLinear(A, b);
    if (!x) return null;
    let rss = 0;
    for (let r = 0; r < rows.length; r++) {
      let p = 0;
      for (let i = 0; i < m; i++) p += rows[r][i] * x[i];
      rss += (ys[r] - p) * (ys[r] - p);
    }
    return { x, rss };
  }

  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => Math.hypot(a[0], a[1], a[2]);
  const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const unit = (a) => scale(a, 1 / norm(a));

  // ---------- ball physics ----------
  function acc(vx, vy, vz, S, out) {
    const sp = Math.sqrt(vx * vx + vy * vy + vz * vz);
    const vh = Math.sqrt(vx * vx + vy * vy) || 1e-9;
    const hx = vx / vh, hy = vy / vh;
    out[0] = -KD * sp * vx + S * sp * hx * vz;
    out[1] = -KD * sp * vy + S * sp * hy * vz;
    out[2] = -G - KD * sp * vz + S * sp * (-hy * vy - hx * vx);
  }

  // Fly until the ball comes down to the ground (a bounce), a stop test passes, or maxT.
  function flight(p0, v0, S, opts) {
    const dt = opts.dt || 0.001, maxT = opts.maxT || 4, rec = !!opts.rec, stop = opts.stop;
    let x = p0[0], y = p0[1], z = p0[2], vx = v0[0], vy = v0[1], vz = v0[2];
    const a1 = [0, 0, 0], a2 = [0, 0, 0], a3 = [0, 0, 0], a4 = [0, 0, 0];
    let t = 0, netZ = null, netX = null;
    const T = rec ? [0] : null, P = rec ? [[x, y, z]] : null;
    while (t < maxT) {
      acc(vx, vy, vz, S, a1);
      const bx = vx + a1[0] * dt / 2, by = vy + a1[1] * dt / 2, bz = vz + a1[2] * dt / 2;
      acc(bx, by, bz, S, a2);
      const cx = vx + a2[0] * dt / 2, cy = vy + a2[1] * dt / 2, cz = vz + a2[2] * dt / 2;
      acc(cx, cy, cz, S, a3);
      const ex = vx + a3[0] * dt, ey = vy + a3[1] * dt, ez = vz + a3[2] * dt;
      acc(ex, ey, ez, S, a4);
      const nx = x + dt / 6 * (vx + 2 * bx + 2 * cx + ex);
      const ny = y + dt / 6 * (vy + 2 * by + 2 * cy + ey);
      const nz = z + dt / 6 * (vz + 2 * bz + 2 * cz + ez);
      const nvx = vx + dt / 6 * (a1[0] + 2 * a2[0] + 2 * a3[0] + a4[0]);
      const nvy = vy + dt / 6 * (a1[1] + 2 * a2[1] + 2 * a3[1] + a4[1]);
      const nvz = vz + dt / 6 * (a1[2] + 2 * a2[2] + 2 * a3[2] + a4[2]);
      if (netZ === null && (y < 0) !== (ny < 0)) {
        const f = y / (y - ny);
        netZ = z + f * (nz - z);
        netX = x + f * (nx - x);
      }
      if (nz <= BALL_R && nvz < 0) {
        const f = (z - BALL_R) / (z - nz);
        const tb = t + f * dt;
        const pb = [x + f * (nx - x), y + f * (ny - y), BALL_R];
        const vin = [vx + f * (nvx - vx), vy + f * (nvy - vy), vz + f * (nvz - vz)];
        if (rec) { T.push(tb); P.push(pb); }
        return { bounced: true, tb, pb, vin, netZ, netX, T, P };
      }
      x = nx; y = ny; z = nz; vx = nvx; vy = nvy; vz = nvz; t += dt;
      if (rec) { T.push(t); P.push([x, y, z]); }
      if (stop && stop(t, x, y, z, vx, vy, vz)) return { bounced: false, stopped: true, tEnd: t, p: [x, y, z], v: [vx, vy, vz], netZ, netX, T, P };
    }
    return { bounced: false, tEnd: t, p: [x, y, z], v: [vx, vy, vz], netZ, netX, T, P };
  }

  function netHeightAt(x) {
    const ax = Math.min(Math.abs(x), COURT.postX);
    return COURT.netC + (COURT.netP - COURT.netC) * ax / COURT.postX;
  }

  function solve3(J, f) { return solveLinear(J.map(r => r.slice()), f.slice()); }

  // Find the launch velocity that clears the net at hNet and lands on target.
  function solveShot(p0, target, hNet, S) {
    const f = (0 - p0[1]) / (target[1] - p0[1]);
    if (!(f > 0.05 && f < 0.95)) return null;
    let num = hNet - p0[2] * (1 - f) - f * BALL_R;
    if (num < 0.05) num = 0.05;
    const T = Math.sqrt(num / (0.5 * G * f * (1 - f)));
    let v = [(target[0] - p0[0]) / T, (target[1] - p0[1]) / T, (BALL_R - p0[2] + 0.5 * G * T * T) / T];
    const F = (vv) => {
      const r = flight(p0, vv, S, { dt: 0.002, maxT: 4 });
      if (!r.bounced) return null;
      const nz = r.netZ === null ? BALL_R : r.netZ;
      return [r.pb[0] - target[0], r.pb[1] - target[1], nz - hNet];
    };
    for (let it = 0; it < 16; it++) {
      const f0 = F(v);
      if (!f0) return null;
      if (Math.abs(f0[0]) < 0.002 && Math.abs(f0[1]) < 0.002 && Math.abs(f0[2]) < 0.01) return v;
      const J = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      const h = 0.02;
      for (let k = 0; k < 3; k++) {
        const vv = v.slice(); vv[k] += h;
        const fk = F(vv);
        if (!fk) return null;
        for (let i = 0; i < 3; i++) J[i][k] = (fk[i] - f0[i]) / h;
      }
      const d = solve3(J, f0);
      if (!d) return null;
      const n = Math.hypot(d[0], d[1], d[2]);
      const s = n > 8 ? 8 / n : 1;
      v = [v[0] - s * d[0], v[1] - s * d[1], v[2] - s * d[2]];
    }
    return null;
  }

  // ---------- court areas and the call ----------
  function serverSign(server, side) { return (server === 'near' ? 1 : -1) * (side === 'deuce' ? 1 : -1); }

  function serveRect(server, side) {
    const bs = -serverSign(server, side);
    const x0 = bs < 0 ? -COURT.halfS : -0.025, x1 = bs < 0 ? 0.025 : COURT.halfS;
    const nx0 = bs < 0 ? 'sideline' : 'centre line', nx1 = bs < 0 ? 'centre line' : 'sideline';
    if (server === 'near') return { x0, x1, y0: -100, y1: COURT.svc, n: { x0: nx0, x1: nx1, y0: 'net', y1: 'service line' } };
    return { x0, x1, y0: -COURT.svc, y1: 100, n: { x0: nx0, x1: nx1, y0: 'service line', y1: 'net' } };
  }

  function rallyRect(hitter, lines) {
    const hw = lines === 'doubles' ? COURT.halfD : COURT.halfS;
    if (hitter === 'near') return { x0: -hw, x1: hw, y0: -100, y1: COURT.halfL, n: { x0: 'sideline', x1: 'sideline', y0: 'net', y1: 'baseline' } };
    return { x0: -hw, x1: hw, y0: -COURT.halfL, y1: 100, n: { x0: 'sideline', x1: 'sideline', y0: 'baseline', y1: 'net' } };
  }

  // margin > 0: the ball's mark touches the area (in). Measured to the outside edge of the lines.
  function judge(rect, x, y) {
    const d = { x0: x - rect.x0, x1: rect.x1 - x, y0: y - rect.y0, y1: rect.y1 - y };
    const outX = Math.max(-d.x0, 0, -d.x1), outY = Math.max(-d.y0, 0, -d.y1);
    let m, key;
    if (outX > 0 || outY > 0) {
      m = FOOT - Math.hypot(outX, outY);
      key = outX >= outY ? (d.x0 < 0 ? 'x0' : 'x1') : (d.y0 < 0 ? 'y0' : 'y1');
    } else {
      m = FOOT + Math.min(d.x0, d.x1, d.y0, d.y1);
      key = 'x0';
      for (const k of ['x1', 'y0', 'y1']) if (d[k] < d[key]) key = k;
    }
    return { margin: m, out: m < 0, line: rect.n[key] };
  }

  // ---------- the match ----------
  function serveTarget(rand, server, side, closeProb, second, outProb) {
    const bs = -serverSign(server, side);
    const sy = server === 'near' ? 1 : -1;
    const inner0 = bs < 0 ? -COURT.halfS : 0, inner1 = bs < 0 ? 0 : COURT.halfS;
    const r = rand();
    const pOut = outProb != null ? outProb : second ? 0.03 : 0.12, pClose = closeProb * (second ? 0.6 : 1);
    let x, ya;
    if (r < pOut) {
      if (rand() < 0.65) { ya = COURT.svc + rand.range(0.25, 1.1); x = rand.range(inner0 + 0.5, inner1 - 0.5); }
      else { ya = rand.range(3.6, 6.0); x = bs * (COURT.halfS + rand.range(0.25, 0.9)); }
    } else if (r < pOut + pClose) {
      const w = rand();
      if (w < 0.5) { ya = COURT.svc + rand.gauss() * 0.09; x = rand.range(inner0 + 0.5, inner1 - 0.5); }
      else if (w < 0.75) { ya = rand.range(3.8, 6.1); x = bs * (COURT.halfS + rand.gauss() * 0.09); }
      else { ya = rand.range(3.8, 6.1); x = -bs * 0.025 + rand.gauss() * 0.09; }
    } else {
      ya = rand.range(3.8, 6.0); x = rand.range(inner0 + 0.4, inner1 - 0.4);
    }
    return [x, sy * ya];
  }

  function rallyTarget(rand, hitter, closeProb, lines) {
    const sy = hitter === 'near' ? 1 : -1;
    const hw = lines === 'doubles' ? COURT.halfD : COURT.halfS;
    const r = rand();
    let x, ya;
    if (r < 0.06) {
      if (rand() < 0.55) { ya = COURT.halfL + rand.range(0.3, 1.4); x = rand.range(-hw + 0.5, hw - 0.5); }
      else { ya = rand.range(5.5, 11); x = (rand() < 0.5 ? -1 : 1) * (hw + rand.range(0.3, 1.2)); }
    } else if (r < 0.06 + closeProb) {
      if (rand() < 0.55) { ya = COURT.halfL + rand.gauss() * 0.10; x = rand.range(-hw + 0.4, hw - 0.4); }
      else { ya = rand.range(6.5, 11.4); x = (rand() < 0.5 ? -1 : 1) * (hw + rand.gauss() * 0.10); }
    } else {
      ya = rand.range(6.2, 11.0); x = rand.range(-hw + 0.6, hw - 0.6);
    }
    return [x, sy * ya];
  }

  /* Before a serve (o.preServe and the like; none by default, so play is as it always was): the server bouncing the
     ball by hand behind their baseline, a toss caught and bounced again (o.retoss), then the toss up into the hit at
     p0. A ball in the hand is drawn where the hand holds it. Returns the samples from t0 and the hand bounces. */
  function handAndToss(rand, o, xs, sy, t0, p0) {
    const T = [], P = [], bounces = [];
    const hand = [xs + (sy < 0 ? 0.15 : -0.15), sy * 12.35, 1.0];
    let t = t0;
    const hold = (p, secs) => { for (let k = 0; k <= Math.round(secs / 0.01); k++) { T.push(t + k * 0.01); P.push(p.slice()); } t += secs; };
    // one bounce: pushed down from the hand at 2.5 m/s, up again to about hand height, caught
    const bounce = () => {
      const z0 = hand[2], v0 = -2.5, dt = 0.002;
      const tb = (v0 + Math.sqrt(v0 * v0 + 2 * G * (z0 - BALL_R))) / G;
      const vin = v0 - G * tb, vup = -E_BOUNCE * vin, tup = vup / G;
      for (let s = dt; s <= tb + tup * 0.96; s += dt) {
        const z = s <= tb ? z0 + v0 * s - 0.5 * G * s * s : BALL_R + vup * (s - tb) - 0.5 * G * (s - tb) * (s - tb);
        T.push(t + s); P.push([hand[0], hand[1], z]);
      }
      bounces.push({ t: t + tb, x: hand[0], y: hand[1], kind: 'hand' });
      t += tb + tup * 0.96;
      hold([hand[0], hand[1], P[P.length - 1][2]], 0.3);
    };
    // a toss from the hand, up to 3.1 m: into the hit at p0, or caught again on its way down at 1.3 m
    const toss = (caught) => {
      const a = [hand[0], hand[1], 1.3], top = 3.1, dt = 0.002;
      const vz = Math.sqrt(2 * G * (top - a[2]));
      const end = caught ? a[2] : p0[2];
      const T1 = vz / G + Math.sqrt(2 * (top - end) / G);
      const b = caught ? a : p0;
      for (let s = dt; s <= T1 + 1e-9; s += dt) {
        const f = s / T1;
        T.push(t + s); P.push([a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]), a[2] + vz * s - 0.5 * G * s * s]);
      }
      t += T1;
      if (!caught) { T[T.length - 1] = t; P[P.length - 1] = p0.slice(); }
    };
    hold(hand, 0.4);
    const n = o.preServe || 0;
    for (let i = 0; i < n; i++) bounce();
    if (o.retoss) { toss(true); hold([hand[0], hand[1], 1.3], 0.4); bounce(); }
    toss(false);
    return { T, P, bounces, end: t };
  }

  const speedOf = (v) => Math.hypot(v[0], v[1], v[2]);
  const other = (w) => (w === 'near' ? 'far' : 'near');
  const sideY = (w) => (w === 'near' ? -1 : 1);

  function simulatePoint(rand, o) {
    const segs = [], hits = [], bounces = [], keys = { near: [], far: [] };
    const ss = serverSign(o.server, o.side);
    const recv = other(o.server);
    keys[o.server].push({ t: 0, x: ss * 0.9, y: sideY(o.server) * 12.4 });
    keys[recv].push({ t: 0, x: -ss * 3.0, y: sideY(recv) * 12.7 });
    let t = 0;
    let seg = null;

    function addSamples(T, P, t0, skipFirst) {
      for (let i = skipFirst ? 1 : 0; i < T.length; i++) { seg.T.push(T[i] + t0); seg.P.push(P[i]); }
    }

    // Fly one shot: to its bounce, judge it, then on to the next hit or the end of the point.
    function play(p0, v, S, tHit, rect, kind, by, extra, mayReturn) {
      const a = flight(p0, v, S, { rec: true, maxT: 4 });
      if (!a.bounced) return null;
      addSamples(a.T, a.P, tHit, seg.T.length > 0);
      const tb = tHit + a.tb;
      const j = judge(rect, a.pb[0], a.pb[1]);
      const bounce = { t: tb, x: a.pb[0], y: a.pb[1], vin: a.vin, kind, by, rect, margin: j.margin, out: j.out, line: j.line };
      hits.push(Object.assign({ t: tHit, by, kind, p: p0 }, extra));
      bounces.push(bounce);
      const vout = [MU_BOUNCE * a.vin[0], MU_BOUNCE * a.vin[1], -E_BOUNCE * a.vin[2]];
      const returned = !j.out && mayReturn();
      if (returned) {
        const hitZ = rand.range(0.75, 1.2);
        const b = flight(a.pb, vout, S * 0.3, { rec: true, maxT: 2.0, stop: (tt, x, y, z, vx, vy, vz) => (vz < 0 && z <= hitZ) || Math.abs(y) >= 13.3 });
        addSamples(b.T, b.P, tb, true);
        if (b.bounced || !b.stopped) return { bounce, next: null };
        return { bounce, next: { t: tb + b.tEnd, p: b.p } };
      }
      if (!o.after) {
        const b = flight(a.pb, vout, S * 0.3, { rec: true, maxT: 0.45 });
        addSamples(b.T, b.P, tb, true);
        return { bounce, next: null };
      }
      // the ball left to bounce on for o.after seconds: its second bounce (and any after it) kept, as 'second'
      let left = o.after, at = a.pb, vel = vout, t0 = tb;
      while (left > 0.01) {
        const b = flight(at, vel, S * 0.3, { rec: true, maxT: left });
        addSamples(b.T, b.P, t0, true);
        if (!b.bounced) break;
        bounces.push({ t: t0 + b.tb, x: b.pb[0], y: b.pb[1], vin: b.vin, kind: 'second', by });
        left -= b.tb;
        t0 += b.tb;
        at = b.pb;
        vel = [MU_BOUNCE * b.vin[0], MU_BOUNCE * b.vin[1], -E_BOUNCE * b.vin[2]];
        if (vel[2] < 1) break;
      }
      return { bounce, next: null };
    }

    function moveKey(who, tHit, p) {
      const sx = who === 'near' ? 0.45 : -0.45;
      const k = keys[who];
      const last = k[k.length - 1];
      if (last && tHit - 0.9 > last.t) k.push({ t: tHit - 0.9, x: last.x, y: last.y });
      k.push({ t: tHit, x: p[0] + sx, y: p[1] + sideY(who) * 0.25 });
      k.push({ t: tHit + 0.8, x: p[0] * 0.35, y: sideY(who) * 12.4 });
    }

    // where the server stands: 0.6 m from the centre mark, or a place drawn from o.serverX ([least, most])
    const sxAt = Array.isArray(o.serverX) ? rand.range(o.serverX[0], o.serverX[1]) : o.serverX || 0.6;
    const before = !!(o.preServe || o.retoss);

    // a ball sent to the server from the other end before the first serve (o.feed), caught after its bounce; then
    // a moment with the ball in the server's pocket before they bounce it
    if (o.feed) {
      seg = { T: [], P: [] };
      segs.push(seg);
      const from = [-ss * rand.range(0.5, 3), sideY(recv) * 11.6, 1.0];
      let shot = null;
      for (let k = 0; k < 8 && !shot; k++) {
        const tgt = [ss * sxAt + rand.range(-1.5, 1.5), sideY(o.server) * rand.range(8.5, 12.6)];
        const v = solveShot(from, tgt, rand.range(1.6, 2.4) + 0.1 * k, 0.002);
        if (v && speedOf(v) < 25) shot = v;
      }
      if (shot) {
        const a = flight(from, shot, 0.002, { rec: true, maxT: 4 });
        if (a.bounced) {
          addSamples(a.T, a.P, t, false);
          bounces.push({ t: t + a.tb, x: a.pb[0], y: a.pb[1], vin: a.vin, kind: 'feed' });
          const vout = [MU_BOUNCE * a.vin[0], MU_BOUNCE * a.vin[1], -E_BOUNCE * a.vin[2]];
          const b = flight(a.pb, vout, 0.0006, { rec: true, maxT: 0.35 });
          addSamples(b.T, b.P, t + a.tb, true);
          t = seg.T[seg.T.length - 1] + 1.0;
        }
      }
    }

    // serve, and a second serve after a fault
    let rally = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      const second = attempt === 2;
      const p0 = [ss * sxAt, sideY(o.server) * 12.05, 2.7];
      if (before) {
        const h = handAndToss(rand, o, ss * sxAt, sideY(o.server), t, p0);
        segs.push({ T: h.T, P: h.P });
        for (const b of h.bounces) bounces.push(b);
        t = h.end;
      }
      seg = { T: [], P: [] };
      segs.push(seg);
      const rect = serveRect(o.server, o.side);
      let shot = null;
      for (let k = 0; k < 8 && !shot; k++) {
        const tgt = serveTarget(rand, o.server, o.side, k < 5 ? o.closeProb : 0, second, o.serveOut);
        const hNet = (second ? rand.range(1.35, 1.75) : rand.range(1.0, 1.2)) + 0.08 * k;
        const S = second ? rand.range(0.005, 0.008) : rand.range(0.001, 0.004);
        const v = solveShot(p0, tgt, hNet, S);
        if (v && speedOf(v) < 70) shot = { v, S };
      }
      if (!shot) break;
      moveKey(o.server, t, p0);
      const res = play(p0, shot.v, shot.S, t, rect, 'serve', o.server, { server: o.server, side: o.side }, () => rand() > 0.08);
      if (!res) break;
      if (res.bounce.out) {
        t = seg.T[seg.T.length - 1] + (o.faultGap == null ? 2.2 : o.faultGap);
        if (second) break;
        continue;
      }
      rally = res.next;
      break;
    }

    // the rally
    let hitter = recv, shotNo = 1;
    while (rally) {
      const pos = rally.p, tHit = rally.t;
      const rect = rallyRect(hitter, o.lines);
      let shot = null;
      for (let k = 0; k < 8 && !shot; k++) {
        const tgt = rallyTarget(rand, hitter, k < 5 ? o.closeProb : 0, o.lines);
        const kind = rand();
        let hNet, S;
        if (kind < 0.06) { hNet = rand.range(3.5, 5.5); S = rand.range(0.0005, 0.003); }
        else if (kind < 0.2) { hNet = rand.range(1.05, 1.35); S = rand.range(-0.003, -0.0005); }
        else { hNet = rand.range(1.15, 1.8); S = rand.range(0.002, 0.007); }
        hNet += 0.1 * k;
        const v = solveShot(pos, tgt, hNet, S);
        if (v && speedOf(v) < 45) shot = { v, S };
      }
      if (!shot) break;
      moveKey(hitter, tHit, pos);
      const res = play(pos, shot.v, shot.S, tHit, rect, 'shot', hitter, {}, () => !((shotNo >= 3 && rand() < 0.22) || shotNo >= 9));
      if (!res) break;
      rally = res.next;
      hitter = other(hitter);
      shotNo++;
    }

    let end = 0;
    for (const s of segs) if (s.T.length) end = Math.max(end, s.T[s.T.length - 1]);
    for (const w of ['near', 'far']) keys[w].sort((p, q) => p.t - q.t);
    return { segs: segs.filter(s => s.T.length > 1), hits, bounces, keys, end };
  }

  function shiftPoint(pt, t0) {
    for (const s of pt.segs) for (let i = 0; i < s.T.length; i++) s.T[i] += t0;
    for (const h of pt.hits) h.t += t0;
    for (const b of pt.bounces) b.t += t0;
    for (const w of ['near', 'far']) for (const k of pt.keys[w]) k.t += t0;
    pt.t0 = t0;
    pt.end += t0;
    return pt;
  }

  /* Points one after another. opts: closeProb, lines, and for what goes on around a serve (none of it by default, so
     play is exactly as it always was):
       serverX   where the server stands, metres from the centre mark: a number, or [least, most] drawn each point
       preServe  how many times the server bounces the ball behind their baseline before each serve, then tosses it
       retoss    a toss caught, and the ball bounced once more, before the toss served
       feed      a ball sent to the server from the other end before the first serve
       faultGap  seconds without the ball between a fault and the second serve (2.2 unless given)
       serveOut  how likely each serve is aimed out of its box (0.12 for a first serve, 0.03 for a second, unless given)
       after     seconds the ball is left to bounce on after a point's last bounce (its second bounce kept, kind
                 'second'); 0.45 s of flight and no second bounce unless given
     next(t0, at): at { server: 'near' | 'far', side: 'deuce' | 'ad' } serves the point from there (a match's
     scoreboard); otherwise the near end serves four points, then the far end four, deuce and ad in turn. */
  function Match(seed, opts) {
    this.rand = makeRand(seed);
    this.opts = opts;
    this.n = 0;
  }
  Match.prototype.next = function (t0, at) {
    const n = this.n++;
    const server = at && at.server ? at.server : Math.floor(n / 4) % 2 === 0 ? 'near' : 'far';
    const side = at && at.side ? at.side : n % 2 === 0 ? 'deuce' : 'ad';
    const o = this.opts;
    const pt = simulatePoint(this.rand, {
      server, side, closeProb: o.closeProb, lines: o.lines,
      serverX: o.serverX, preServe: o.preServe, retoss: o.retoss, feed: o.feed,
      faultGap: o.faultGap, serveOut: o.serveOut, after: o.after,
    });
    pt.server = server;
    pt.side = side;
    pt.index = n;
    return shiftPoint(pt, t0);
  };

  function ballAt(pt, t) {
    if (!pt) return null;
    for (const s of pt.segs) {
      const T = s.T;
      if (t < T[0] || t > T[T.length - 1]) continue;
      let lo = 0, hi = T.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
      const f = T[hi] > T[lo] ? (t - T[lo]) / (T[hi] - T[lo]) : 0;
      const a = s.P[lo], b = s.P[hi];
      return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2])];
    }
    return null;
  }

  function playerAt(pt, who, t) {
    const k = pt.keys[who];
    if (!k.length) return null;
    if (t <= k[0].t) return [k[0].x, k[0].y];
    for (let i = 1; i < k.length; i++) {
      if (t <= k[i].t) {
        const a = k[i - 1], b = k[i];
        let f = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1;
        f = f * f * (3 - 2 * f);
        return [a.x + f * (b.x - a.x), a.y + f * (b.y - a.y)];
      }
    }
    const l = k[k.length - 1];
    return [l.x, l.y];
  }

  // ---------- the phone's camera ----------
  const LENSES = { '0.5': 106, '1': 70, 'front': 72 };
  function makeCamera(o) {
    const W = o.res === '4k' ? 3840 : 1920, H = o.res === '4k' ? 2160 : 1080;
    const hfov = LENSES[o.lens] * Math.PI / 180;
    const f = (W / 2) / Math.tan(hfov / 2);
    const C = [o.offsetX == null ? 0.35 : o.offsetX, -COURT.halfL - o.back, o.height];
    const a1 = Math.atan2(o.height, o.back), a2 = Math.atan2(o.height, o.back + 2 * COURT.halfL);
    const pitch = (a1 + a2) / 2;
    const yaw = Math.atan2(-C[0], o.back + COURT.halfL) + 0.01;
    const roll = -0.008;
    const fwd = [Math.sin(yaw) * Math.cos(pitch), Math.cos(yaw) * Math.cos(pitch), -Math.sin(pitch)];
    let right = unit([fwd[1], -fwd[0], 0]);
    let down = cross(fwd, right);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    const r2 = [cr * right[0] + sr * down[0], cr * right[1] + sr * down[1], cr * right[2] + sr * down[2]];
    const d2 = [-sr * right[0] + cr * down[0], -sr * right[1] + cr * down[1], -sr * right[2] + cr * down[2]];
    return { W, H, f, cx: W / 2, cy: H / 2, C, R: [r2, d2, fwd], hfov: LENSES[o.lens] };
  }

  function project(cam, X) {
    const d = sub(X, cam.C);
    const zc = dot(cam.R[2], d);
    if (zc <= 0.05) return null;
    return { u: cam.f * dot(cam.R[0], d) / zc + cam.cx, v: cam.f * dot(cam.R[1], d) / zc + cam.cy, z: zc };
  }
  const inFrame = (cam, p, m) => p && p.u >= m && p.v >= m && p.u <= cam.W - m && p.v <= cam.H - m;

  // Line marks the app looks for: where the painted lines cross (line centres).
  const KEYPOINTS = (function () {
    const b = COURT.halfL - 0.025, sd = COURT.halfD - 0.025, ss = COURT.halfS - 0.025, sv = COURT.svc - 0.025;
    const k = [];
    for (const sy of [-1, 1]) {
      for (const sx of [-1, 1]) k.push([sx * sd, sy * b], [sx * ss, sy * b], [sx * ss, sy * sv]);
      k.push([0, sy * sv], [0, sy * b]);
    }
    return k;
  })();

  function fitHomography(corr) {
    const norm2 = (pts) => {
      let mx = 0, my = 0;
      for (const p of pts) { mx += p[0]; my += p[1]; }
      mx /= pts.length; my /= pts.length;
      let md = 0;
      for (const p of pts) md += Math.hypot(p[0] - mx, p[1] - my);
      md /= pts.length;
      const s = Math.SQRT2 / md;
      return { s, mx, my };
    };
    const A = corr.map(c => [c.X, c.Y]), B = corr.map(c => [c.u, c.v]);
    const na = norm2(A), nb = norm2(B);
    const rows = [], ys = [];
    for (let i = 0; i < corr.length; i++) {
      const X = (A[i][0] - na.mx) * na.s, Y = (A[i][1] - na.my) * na.s;
      const u = (B[i][0] - nb.mx) * nb.s, v = (B[i][1] - nb.my) * nb.s;
      rows.push([X, Y, 1, 0, 0, 0, -u * X, -u * Y]); ys.push(u);
      rows.push([0, 0, 0, X, Y, 1, -v * X, -v * Y]); ys.push(v);
    }
    const r = lstsq(rows, ys);
    if (!r) return null;
    const h = r.x;
    const Hn = [[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]];
    const Ta = [[na.s, 0, -na.s * na.mx], [0, na.s, -na.s * na.my], [0, 0, 1]];
    const TbInv = [[1 / nb.s, 0, nb.mx], [0, 1 / nb.s, nb.my], [0, 0, 1]];
    const H = mul3(TbInv, mul3(Hn, Ta));
    const k = H[2][2];
    return H.map(r => r.map(x => x / k));
  }

  function mul3(A, B) {
    const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) C[i][j] += A[i][k] * B[k][j];
    return C;
  }

  function applyH(H, X, Y) {
    const w = H[2][0] * X + H[2][1] * Y + H[2][2];
    return { u: (H[0][0] * X + H[0][1] * Y + H[0][2]) / w, v: (H[1][0] * X + H[1][1] * Y + H[1][2]) / w };
  }

  function calibrate(cam, rand, focalErr) {
    const pts = [];
    for (const k of KEYPOINTS) {
      const p = project(cam, [k[0], k[1], 0]);
      if (!inFrame(cam, p, 6)) continue;
      pts.push({ X: k[0], Y: k[1], u: p.u + rand.gauss() * 0.25, v: p.v + rand.gauss() * 0.25 });
    }
    const far = pts.filter(p => p.Y > 0).length, near = pts.length - far;
    if (pts.length < 6 || far < 2 || near < 2) return { ok: false, n: pts.length, pts };
    const H = fitHomography(pts);
    if (!H) return { ok: false, n: pts.length, pts };
    const K = { f: cam.f * (1 + (focalErr || 0)), cx: cam.cx, cy: cam.cy };
    const kinv = (c) => [(c[0] - K.cx * c[2]) / K.f, (c[1] - K.cy * c[2]) / K.f, c[2]];
    const m1 = kinv([H[0][0], H[1][0], H[2][0]]), m2 = kinv([H[0][1], H[1][1], H[2][1]]), m3 = kinv([H[0][2], H[1][2], H[2][2]]);
    let l = 2 / (norm(m1) + norm(m2));
    if (m3[2] * l < 0) l = -l;
    let r1 = unit(scale(m1, l));
    let r2 = scale(m2, l);
    r2 = unit(sub(r2, scale(r1, dot(r1, r2))));
    const r3 = cross(r1, r2);
    const t = scale(m3, l);
    const Cw = [-dot(r1, t), -dot(r2, t), -dot(r3, t)];
    let se = 0;
    for (const p of pts) { const q = applyH(H, p.X, p.Y); se += (q.u - p.u) ** 2 + (q.v - p.v) ** 2; }
    return { ok: true, H, K, r1, r2, r3, t, Cw, n: pts.length, near, far, rms: Math.sqrt(se / pts.length), pts, W: cam.W, Hh: cam.H };
  }

  // Where a pixel's ray meets the plane z = zPlane, using what the calibration knows.
  function rayToPlane(cal, u, v, zPlane) {
    const dc = [(u - cal.K.cx) / cal.K.f, (v - cal.K.cy) / cal.K.f, 1];
    const d = [dot(cal.r1, dc), dot(cal.r2, dc), dot(cal.r3, dc)];
    if (d[2] >= -1e-6) return null;
    const lam = (zPlane - cal.Cw[2]) / d[2];
    return [cal.Cw[0] + lam * d[0], cal.Cw[1] + lam * d[1]];
  }

  // The ray through a pixel, in court coordinates.
  function pixelRay(cal, u, v) {
    const dc = [(u - cal.K.cx) / cal.K.f, (v - cal.K.cy) / cal.K.f, 1];
    return { C: cal.Cw, d: [dot(cal.r1, dc), dot(cal.r2, dc), dot(cal.r3, dc)] };
  }

  // Project a world point with what the calibration knows: camera coords = r1*X + r2*Y + r3*Z + t.
  function calProject(cal, X) {
    const Xc = [cal.r1[0] * X[0] + cal.r2[0] * X[1] + cal.r3[0] * X[2] + cal.t[0],
      cal.r1[1] * X[0] + cal.r2[1] * X[1] + cal.r3[1] * X[2] + cal.t[1],
      cal.r1[2] * X[0] + cal.r2[2] * X[1] + cal.r3[2] * X[2] + cal.t[2]];
    if (Xc[2] <= 0.05) return null;
    return { u: cal.K.f * Xc[0] / Xc[2] + cal.K.cx, v: cal.K.f * Xc[1] / Xc[2] + cal.K.cy };
  }

  // ---------- simulated detectors ----------
  function detectFrame(cam, pos, prev, rand, fpRate) {
    const out = [];
    if (pos) {
      const p = project(cam, pos);
      if (inFrame(cam, p, 0)) {
        const D = 2 * cam.f * BALL_R / p.z;
        let L = 0;
        if (prev) { const q = project(cam, prev); if (q) L = Math.hypot(p.u - q.u, p.v - q.v) * 0.5; }
        const pDet = 0.97 * Math.min(1, 0.55 + 0.15 * D) * (L > 8 * D ? 0.85 : 1);
        if (rand() < pDet) {
          const s = 0.3 + 0.6 / Math.max(D, 1) + 0.02 * L;
          out.push({ u: p.u + rand.gauss() * s, v: p.v + rand.gauss() * s, D });
        }
      }
    }
    if (rand() < fpRate) {
      const q = project(cam, [rand.range(-7, 7), rand.range(-13, 14), rand.range(0, 2)]);
      if (inFrame(cam, q, 0)) out.push({ u: q.u, v: q.v, D: 2, fp: true });
    }
    if (out.length === 2 && rand() < 0.5) out.reverse();
    return out;
  }

  // ---------- the umpire: tracking, bounce finding and the call ----------
  function Umpire(cal, fps, lines, params) {
    this.cal = cal;
    this.fps = fps;
    this.lines = lines;
    // Bounces on the near half are big and sharp in the picture; on the far half the ball is a couple of
    // pixels across, so the umpire looks at a longer stretch of flight around the bounce.
    this.p = Object.assign({
      near: { pre: 0.05, post: 0.032, minPre: 5, minPost: 4, fth: 20 },
      far: { pre: 0.12, post: 0.06, minPre: 10, minPost: 6, fth: 20 },
      kinkFrac: 0.35, ridge: 0, minFlight: 0.25,
    }, params || {});
    this.arc = null;
  }

  Umpire.prototype.onHit = function (h) {
    // the bounce comes on the other half from the player who hit it
    const w = h.by === 'near' ? this.p.far : this.p.near;
    this.Kpre = Math.max(w.minPre, Math.round(w.pre * this.fps));
    this.Kpost = Math.max(w.minPost, Math.round(w.post * this.fps));
    this.fth = w.fth;
    this.D = Math.max(2, Math.round(this.Kpost / 2));
    this.arc = { h, pts: [], state: 'seek', F: new Map(), pending: -1, miss: 0, noise: [] };
  };

  Umpire.prototype.onFrame = function (t, cands) {
    const a = this.arc;
    if (!a || a.state !== 'seek') return null;
    if (t < a.h.t + 0.04) return null;
    const P = a.pts, n = P.length;
    let best = null, bd = Infinity;
    if (n >= 2) {
      const p1 = P[n - 1], p0 = P[n - 2];
      const k = (t - p1.t) / (p1.t - p0.t);
      const pu = p1.u + (p1.u - p0.u) * k, pv = p1.v + (p1.v - p0.v) * k;
      const disp = Math.hypot(p1.u - p0.u, p1.v - p0.v) * k;
      const gate = (8 + 0.6 * disp) * (1 + a.miss);
      for (const c of cands) { const d = Math.hypot(c.u - pu, c.v - pv); if (d < gate && d < bd) { bd = d; best = c; } }
    } else if (n === 1) {
      for (const c of cands) { const d = Math.hypot(c.u - P[0].u, c.v - P[0].v); if (d < bd) { bd = d; best = c; } }
    } else if (cands.length) best = cands[0];
    if (best) { P.push({ t, u: best.u, v: best.v }); a.miss = 0; }
    else if (cands.length) {
      a.miss++;
      if (a.miss >= 3 && n < 4) { P.length = 0; P.push({ t, u: cands[0].u, v: cands[0].v }); a.miss = 0; }
    }
    return this.test(t);
  };

  Umpire.prototype.window = function (tb, extra) {
    const fps = this.fps, Tpre = (this.Kpre + 0.5 + (extra || 0)) / fps, Tpost = (this.Kpost + 0.5 + (extra || 0)) / fps;
    const P = this.arc.pts, out = [];
    for (let i = P.length - 1; i >= 0; i--) {
      const q = P[i];
      if (q.t > tb + Tpost) continue;
      if (q.t < tb - Tpre) break;
      out.push(q);
    }
    return out;
  };

  Umpire.prototype.fit = function (tb, pts, single) {
    const fps = this.fps, rows = [], rows1 = [], us = [], vs = [];
    let npre = 0, npost = 0;
    for (const q of pts) {
      const s = (q.t - tb) * fps;
      if (s < 0) { rows.push([1, s, s * s, 0, 0]); npre++; } else { rows.push([1, 0, 0, s, s * s]); npost++; }
      if (single) rows1.push([1, s, s * s, s * s * s / 10]);
      us.push(q.u); vs.push(q.v);
    }
    if (npre < 4 || npost < 3) return null;
    const ridge = this.p.ridge ? [[2, this.p.ridge], [4, this.p.ridge]] : null;
    const fu = lstsq(rows, us, ridge), fv = lstsq(rows, vs, ridge);
    if (!fu || !fv) return null;
    const r = { U: fu.x[0], V: fv.x[0], rss: fu.rss + fv.rss, rssV: fv.rss, kinkV: fv.x[3] - fv.x[1], n: rows.length };
    if (single) { const sv = lstsq(rows1, vs); r.rss1V = sv ? sv.rss : r.rssV; }
    return r;
  };

  // How far up the image a ball moves per frame when it rises at 1 m/s at this spot.
  Umpire.prototype.risePx = function (g) {
    const a = calProject(this.cal, [g[0], g[1], BALL_R]), b = calProject(this.cal, [g[0], g[1], BALL_R + 0.01]);
    if (!a || !b) return 0;
    return (a.v - b.v) / 0.01 / this.fps;
  };

  Umpire.prototype.plausible = function (r) {
    const g = rayToPlane(this.cal, r.U, r.V, BALL_R);
    if (!g || Math.abs(g[0]) > 9.5 || Math.abs(g[1]) > 16) return null;
    // the ball bounces on the far side of the net from the player who hit it
    if ((this.arc.h.by === 'near' && g[1] < -0.5) || (this.arc.h.by === 'far' && g[1] > 0.5)) return null;
    const rise = this.risePx(g);
    // a bounce turns at least ~6 m/s of fall into rise; ask for a share of that
    if (!(r.kinkV < -this.p.kinkFrac * rise * 6)) return null;
    return g;
  };

  Umpire.prototype.test = function (tNow) {
    const a = this.arc, fps = this.fps;
    if (a.pts.length < 8) return null;
    const key = Math.round(tNow * fps) - this.Kpost;
    const tb = (key - 0.5) / fps;
    if (tb > a.h.t + this.p.minFlight) {
      const r = this.fit(tb, this.window(tb), true);
      let F = 0;
      if (r) {
        // noise level from the track so far: the typical misfit of one smooth curve
        a.noise.push(r.rss1V / Math.max(r.n - 4, 1));
        const hist = a.noise.slice(-40).sort((p, q) => p - q);
        const s2 = Math.max(hist[hist.length >> 1], 0.04);
        F = (r.rss1V - r.rssV) / s2;
        if (F > this.fth && this.plausible(r)) { if (a.pending < 0) a.pending = key; } else F = Math.min(F, this.fth);
      }
      a.F.set(key, F);
    }
    if (a.pending >= 0 && key >= a.pending + this.D) return this.decide(tNow);
    return null;
  };

  // Pin the bounce down: the moment where two smooth curves, one before and one after, fit the track best.
  Umpire.prototype.decide = function (tNow) {
    const a = this.arc, fps = this.fps, D = this.D;
    let bestKey = a.pending, bestF = -1;
    for (let k = a.pending - D; k <= a.pending + D; k++) { const F = a.F.get(k); if (F != null && F > bestF) { bestF = F; bestKey = k; } }
    const centre = (bestKey - 0.5) / fps;
    const pts = this.window(centre, 1);
    let best = null;
    for (let i = -12; i <= 12; i++) {
      const tb = centre + i * 0.125 / fps;
      const r = this.fit(tb, pts, false);
      if (r && (!best || r.rss < best.r.rss)) best = { tb, r };
    }
    a.state = 'done';
    if (!best) return null;
    const g = rayToPlane(this.cal, best.r.U, best.r.V, BALL_R);
    if (!g) return null;
    const h = a.h;
    const rect = h.kind === 'serve' ? serveRect(h.server, h.side) : rallyRect(h.by, this.lines);
    const j = judge(rect, g[0], g[1]);
    return { t: tNow, tb: best.tb, x: g[0], y: g[1], U: best.r.U, V: best.r.V, margin: j.margin, out: j.out, line: j.line, kind: h.kind, by: h.by, hitT: h.t };
  };

  const api = { COURT, BALL_R, FOOT, makeRand, Match, ballAt, playerAt, makeCamera, project, inFrame, calibrate, applyH, rayToPlane, calProject, pixelRay, detectFrame, Umpire, judge, serveRect, rallyRect, KEYPOINTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LJ = api;
})(typeof window !== 'undefined' ? window : globalThis);
