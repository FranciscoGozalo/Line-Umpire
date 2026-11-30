"""Can the network follow the ball once it has it? For each stretch of frames with the ball in flight: start from the
ball's true place in its first frame (as if the hand-made finder had found it, and the network confirmed it), then
every 1/30 of a second look only at one crop where the ball should be by now (straight on from its last two places
the network found), shrunk so a ball there would be about 4 network pixels across. Score each step: found within
4 frame pixels (or the crop's own pixel, whichever is bigger), found somewhere wrong, or lost (nothing in the crop:
the next crop is aimed from the last place found). Nothing else of the picture is looked at.

python follow.py model.onnx out.json prepared_dir [prepared_dir ...]"""
import sys, os, json, collections
import numpy as np
import cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import session, stack, blobs

model, outp = sys.argv[1], sys.argv[2]
dirs = sys.argv[3:]
sess = session(model)
S = 2
TARGET = 4.0


def look(frames, t, u, v, size):
    scale = max(min(1.0, TARGET / size) if size > 0 else 1.0, 128 / 1080, 0.2)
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
    return (x0 + b[0] / scale, y0 + b[1] / scale), scale


rows = []
for prep in dirs:
    for run in json.load(open(os.path.join(prep, "index.json"))):
        frames = np.load(os.path.join(prep, run["name"] + ".npy"), mmap_mode="r")
        g = run["gts"]
        n = run["n"]
        ys = np.array([b[1] for gg in g for b in gg]); ws = np.array([b[2] for gg in g for b in gg])
        coef, *_ = np.linalg.lstsq(np.vstack([ys, np.ones_like(ys)]).T, ws, rcond=None)
        size_at = lambda y: float(max(2.5, coef[0] * y + coef[1]))
        fly = [False] * n
        for t in range(1, n - 1):
            if len(g[t - 1]) == 1 and len(g[t]) == 1 and len(g[t + 1]) == 1:
                fly[t] = np.hypot(g[t - 1][0][0] - g[t + 1][0][0], g[t - 1][0][1] - g[t + 1][0][1]) / 2 >= 3
        t = S
        while t < n - S:
            if not fly[t]:
                t += 1
                continue
            # a stretch in flight: follow it every S frames
            start = t
            hist = [(g[t][0][0], g[t][0][1])]
            t += S
            while t < n - S and fly[t]:
                if len(hist) >= 2:
                    pu, pv = 2 * hist[-1][0] - hist[-2][0], 2 * hist[-1][1] - hist[-2][1]
                else:
                    pu, pv = hist[-1]
                size = size_at(pv)
                got, scale = look(frames, t, pu, pv, size)
                b = g[t][0]
                if got is None:
                    res = "lost"
                elif np.hypot(got[0] - b[0], got[1] - b[1]) < max(4.0, 1 / scale):
                    res = "found"
                    hist.append(got)
                else:
                    res = "wrong"
                    hist.append(got)
                rows.append(dict(run=run["name"], t=t, start=start, result=res, w=b[2], aim=float(np.hypot(pu - b[0], pv - b[1])),
                                 err=float(np.hypot(got[0] - b[0], got[1] - b[1])) if got else None))
                t += S
        print(run["name"], len(rows), flush=True)
json.dump(rows, open(outp, "w"))
c = collections.Counter(r["result"] for r in rows)
n = len(rows)
print(f"steps {n}: found {100 * c['found'] / n:.1f}%, somewhere wrong {100 * c['wrong'] / n:.1f}%, nothing {100 * c['lost'] / n:.1f}%")
for lo, hi, name in [(0, 5, "far (under 5 px)"), (5, 8, "middle (5-8 px)"), (8, 100, "near (8 px or more)")]:
    sub = [r for r in rows if lo <= r["w"] < hi]
    if sub:
        cc = collections.Counter(r["result"] for r in sub)
        print(f"  {name}: {len(sub)} steps, found {100 * cc['found'] / len(sub):.1f}%, wrong {100 * cc['wrong'] / len(sub):.1f}%, nothing {100 * cc['lost'] / len(sub):.1f}%")
errs = [r["err"] for r in rows if r["result"] == "found"]
if errs:
    print(f"  position error when found: median {np.median(errs):.2f} px, 90% within {np.percentile(errs, 90):.2f} px")
