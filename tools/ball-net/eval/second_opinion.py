"""The network as a second opinion on the hand-made finder's spots, as BallNet.swift would ask it: a 128 x 128 crop
around each spot, shrunk so a ball there would be about 4 network pixels across (never enlarged). The size a ball
would have at each place is a straight-line fit of the boxed balls' sizes against their height in the picture, clip
by clip (standing in for the court's geometry, which the app knows). Also crops at random places away from the ball,
and crops around the true ball moved by up to 40 network pixels (as a tracker's guess would be).

A spot is confirmed if the network's strongest spot in its crop lies within max(4, ball size) frame pixels of it.
Frames 1/30 of a second apart (every second frame at 60 a second).

python second_opinion.py model.onnx out.json prepared_dir [prepared_dir ...]"""
import sys, os, json, subprocess, tempfile, collections
import numpy as np
import cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import session, resize_like_wasb, stack, blobs

HERE = os.path.dirname(os.path.abspath(__file__))
model, outp = sys.argv[1], sys.argv[2]
dirs = sys.argv[3:]
sess = session(model)
S = 2
TARGET = 4.0
rng = np.random.default_rng(5)


def hand_spots(frames):
    n, h, w, _ = frames.shape
    with tempfile.NamedTemporaryFile(suffix=".yuv", delete=False, dir=os.environ.get("TMPDIR")) as f:
        for i in range(n):
            ycc = cv2.cvtColor(np.asarray(frames[i]), cv2.COLOR_RGB2YCrCb)
            f.write(ycc[:, :, 0].tobytes())
            f.write(cv2.resize(ycc[:, :, 2], (w // 2, h // 2), interpolation=cv2.INTER_AREA).tobytes())
            f.write(cv2.resize(ycc[:, :, 1], (w // 2, h // 2), interpolation=cv2.INTER_AREA).tobytes())
        path = f.name
    out = subprocess.run(["node", os.path.join(HERE, "hand_finder.mjs"), path, str(w), str(h), str(n)],
                         capture_output=True, check=True).stdout
    os.unlink(path)
    return json.loads(out)


def look(frames, t, u, v, size):
    scale = min(1.0, TARGET / size) if size > 0 else 1.0
    scale = max(scale, 128 / 1080, 0.2)
    side = 128 / scale
    x0 = min(max(0.0, u - side / 2), 1920 - side)
    y0 = min(max(0.0, v - side / 2), 1080 - side)
    if scale == 1:
        x0, y0 = round(x0), round(y0)
    M = np.array([[scale, 0, -scale * x0], [0, scale, -scale * y0]], dtype=np.float32)
    fr = [cv2.warpAffine(np.asarray(frames[i]), M, (128, 128), flags=cv2.INTER_LINEAR).astype(np.float32) / 255.0
          for i in (t - S, t, t + S)]
    hm = sess.run(None, {"frames": stack(fr)})[0][0][1]
    d = blobs(hm)
    if not d:
        return None, scale
    b = max(d, key=lambda q: q[2])
    return (x0 + b[0] / scale, y0 + b[1] / scale, b[3]), scale


def to_ball(p, gts):
    """how far a place is from the nearest boxed ball (None: no place, or no ball boxed)"""
    if p is None or not gts:
        return None
    return float(min(np.hypot(p[0] - b[0], p[1] - b[1]) for b in gts))


rows = []
for prep in dirs:
    for run in json.load(open(os.path.join(prep, "index.json"))):
        frames = np.load(os.path.join(prep, run["name"] + ".npy"), mmap_mode="r")
        g = run["gts"]
        n = run["n"]
        # ball size against height in the picture, this clip
        ys = np.array([b[1] for gg in g for b in gg]); ws = np.array([b[2] for gg in g for b in gg])
        A = np.vstack([ys, np.ones_like(ys)]).T
        coef, *_ = np.linalg.lstsq(A, ws, rcond=None)
        size_at = lambda y: float(max(2.5, coef[0] * y + coef[1]))
        spots = hand_spots(frames)
        for t in range(S, n - S):
            gts = g[t]
            sp = None
            if len(g[t - 1]) == 1 and len(g[t + 1]) == 1:
                sp = float(np.hypot(g[t - 1][0][0] - g[t + 1][0][0], g[t - 1][0][1] - g[t + 1][0][1]) / 2)
            flight = sp is not None and sp >= 3
            for (u, v, d) in spots[t]:
                size = size_at(v)
                isball = any(np.hypot(u - b[0], v - b[1]) < max(4.0, d, b[2]) for b in gts)
                best, scale = look(frames, t, u, v, size)
                conf = best is not None and np.hypot(best[0] - u, best[1] - v) < max(4.0, size)
                rows.append(dict(run=run["name"], t=t, kind="finder spot", ball=bool(isball), flight=flight,
                                 confirmed=bool(conf), peak=best[2] if best else 0.0, scale=scale,
                                 net_to_ball=to_ball(best, gts), spot_to_ball=to_ball((u, v), gts)))
            if t % 2 == 0 and gts:
                # a random place well away from every ball, on the lower two thirds of the picture
                for _ in range(50):
                    u, v = rng.uniform(64, 1856), rng.uniform(360, 1016)
                    if all(np.hypot(u - b[0], v - b[1]) > 150 for b in gts):
                        break
                size = size_at(v)
                best, scale = look(frames, t, u, v, size)
                rows.append(dict(run=run["name"], t=t, kind="elsewhere", ball=False, flight=flight,
                                 confirmed=best is not None, peak=best[2] if best else 0.0, scale=scale,
                                 net_to_ball=to_ball(best, gts)))
                if len(gts) == 1:
                    b = gts[0]
                    off = rng.uniform(-40, 40, size=2)
                    sc = max(min(1.0, TARGET / size_at(b[1])), 0.2)
                    best, scale = look(frames, t, b[0] + off[0] / sc, b[1] + off[1] / sc, size_at(b[1]))
                    ok = best is not None and np.hypot(best[0] - b[0], best[1] - b[1]) < max(4.0, 4.0 / scale)
                    rows.append(dict(run=run["name"], t=t, kind="near the ball", ball=True, flight=flight,
                                     confirmed=bool(ok), peak=best[2] if best else 0.0, scale=scale,
                                     err=float(np.hypot(best[0] - b[0], best[1] - b[1])) if best else None))
        print(run["name"], len(rows), flush=True)
json.dump(rows, open(outp, "w"))
groups = collections.defaultdict(lambda: [0, 0])
for r in rows:
    for key in (f"{r['kind']}: {'ball' if r['ball'] else 'not the ball'}",
                f"{r['kind']}: {'ball' if r['ball'] else 'not the ball'}, {'in flight' if r['flight'] else 'not in flight'}",
                f"{r['kind']}: {'ball' if r['ball'] else 'not the ball'}, clip {r['run'][:5]}"):
        groups[key][0] += 1
        groups[key][1] += r["confirmed"]
for k in sorted(groups):
    n, c = groups[k]
    print(f"  {k:55s} {n:5d}  network says ball there: {100 * c / n:5.1f}%")
# "says ball" where there is none: the network's spot is 8 px or more from every boxed ball
for kind in ("finder spot", "elsewhere"):
    sub = [r for r in rows if r["kind"] == kind and not r["ball"]]
    said = [r for r in sub if r["confirmed"]]
    wrong = [r for r in said if r.get("net_to_ball") is None or r["net_to_ball"] >= 8]
    print(f"  {kind}, not the ball: {len(sub)}; the network said ball {len(said)} times, {len(said) - len(wrong)} of them on the "
          f"real ball beside it, {len(wrong)} where there is no ball ({100 * len(wrong) / max(1, len(sub)):.1f}%)")
    for clip in sorted(set(r["run"][:5] for r in sub)):
        cs = [r for r in sub if r["run"][:5] == clip]
        cw = [r for r in wrong if r["run"][:5] == clip]
        print(f"     clip {clip}: {len(cw)} of {len(cs)}")
errs = [r["err"] for r in rows if r["kind"] == "near the ball" and r["confirmed"] and r.get("err") is not None]
if errs:
    print(f"  position error when found near the ball: median {np.median(errs):.2f} px, 90% within {np.percentile(errs, 90):.2f} px")
