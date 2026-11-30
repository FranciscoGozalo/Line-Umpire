"""How big should the ball be in the network's crop? For frames with the ball in flight, a 128 x 128 crop around the
true ball (moved by up to 40 network pixels) at several scales; found if the strongest spot is within 4 frame
pixels (or 4 network pixels, whichever is more) of the ball.

python scale_sweep.py prepared_dir model.onnx out.json [prepared_dir ...]"""
import sys, os, json
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import session, resize_like_wasb, stack, blobs

model, outp = sys.argv[2], sys.argv[3]
dirs = [sys.argv[1]] + sys.argv[4:]
sess = session(model)
S = 2
SCALES = [1.0, 0.75, 0.5, 0.35, 0.25]
rng = np.random.default_rng(11)
rows = []
for prep in dirs:
    for run in json.load(open(os.path.join(prep, "index.json"))):
        frames = np.load(os.path.join(prep, run["name"] + ".npy"), mmap_mode="r")
        g = run["gts"]
        n = run["n"]
        for t in range(2, n - 2, 2):
            a, b, c = g[t - 1], g[t], g[t + 1]
            if len(a) != 1 or len(b) != 1 or len(c) != 1:
                continue
            speed = np.hypot(a[0][0] - c[0][0], a[0][1] - c[0][1]) / 2
            if speed < 3:
                continue
            x, y, w = b[0]
            off = rng.uniform(-40, 40, size=2)
            row = dict(run=run["name"], t=t, w=w, speed=speed)
            for sc in SCALES:
                side = int(round(128 / sc))
                cx, cy = x + off[0] / sc, y + off[1] / sc
                x0 = int(min(max(0, round(cx - side / 2)), 1920 - side))
                y0 = int(min(max(0, round(cy - side / 2)), 1080 - side))
                fr = []
                for i in (t - S, t, t + S):
                    crop = np.asarray(frames[i, y0:y0 + side, x0:x0 + side])
                    if sc != 1:
                        crop = resize_like_wasb(crop, 128, 128)[0]
                    fr.append(crop.astype(np.float32) / 255.0)
                hm = sess.run(None, {"frames": stack(fr)})[0][0][1]
                d = blobs(hm)
                best = max(d, key=lambda q: q[2]) if d else None
                tol = max(4.0, 4.0 / sc)
                ok = best is not None and np.hypot(x0 + best[0] / sc - x, y0 + best[1] / sc - y) < tol
                row[str(sc)] = dict(found=bool(ok), said=best is not None,
                                    err=float(np.hypot(x0 + best[0] / sc - x, y0 + best[1] / sc - y)) if best else None)
            rows.append(row)
        print(run["name"], len(rows), flush=True)
json.dump(rows, open(outp, "w"))
# by the ball's size in the network's input
print("ball across in the crop (px) -> found %")
bins = [(0, 1.5), (1.5, 2.5), (2.5, 3.5), (3.5, 5), (5, 7), (7, 10), (10, 100)]
for lo, hi in bins:
    hits = [r[str(sc)]["found"] for r in rows for sc in SCALES if lo <= r["w"] * sc < hi]
    if hits:
        print(f"  {lo:4.1f}-{hi:5.1f}: {100 * np.mean(hits):5.1f}% of {len(hits)}")
print("by scale, and by the ball's size in the frame")
for sc in SCALES:
    for lo, hi in [(0, 5), (5, 8), (8, 100)]:
        hits = [r[str(sc)]["found"] for r in rows if lo <= r["w"] < hi]
        if hits:
            print(f"  scale {sc}: frame ball {lo}-{hi}px: {100 * np.mean(hits):5.1f}% of {len(hits)}")
best = []
for r in rows:
    want = min(SCALES, key=lambda sc: abs(r["w"] * sc - 4.0))
    best.append(r[str(want)]["found"])
print(f"scale chosen so the ball is about 4 px in the crop: {100 * np.mean(best):.1f}% of {len(best)}")
