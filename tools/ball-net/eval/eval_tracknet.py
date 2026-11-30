"""WASB on the TrackNet tennis test games (8, 9, 10: broadcast, 1280x720, 30 fps), as the paper scores it:
3 frames in, 3 heatmaps out, non-overlapping windows (step 3), the online tracker, distance threshold 4 px.

python eval_tracknet.py model.onnx Dataset/ [--games game8,game9,game10] [--out results.json]"""
import sys, os, json, glob, csv, time
import numpy as np
import cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import session, resize_like_wasb, stack, blobs, OnlineTracker, Score

model, root = sys.argv[1], sys.argv[2]
args = sys.argv[3:]
opt = lambda k, d=None: args[args.index(k) + 1] if k in args else d
games = opt("--games", "game8,game9,game10").split(",")
sess = session(model)
W, H = 512, 288

score = Score(4.0)
score_notrack = Score(4.0)
per_game = {}
t_net = 0.0
n_fwd = 0
for g in games:
    sg = Score(4.0)
    for clip in sorted(glob.glob(os.path.join(root, g, "Clip*")), key=lambda p: int(p.split("Clip")[-1])):
        rows = list(csv.DictReader(open(os.path.join(clip, "Label.csv"))))
        names = [r["file name"] for r in rows]
        gts = []
        for r in rows:
            v = int(r["visibility"] or 0)
            gts.append([(float(r["x-coordinate"]), float(r["y-coordinate"]))] if v in (1, 2) else [])
        n = len(names)
        starts = list(range(0, n - 2, 3))
        if n % 3:
            starts.append(n - 3)
        dets = [None] * n
        for s in starts:
            fr = []
            for i in range(s, s + 3):
                bgr = cv2.imread(os.path.join(clip, names[i]))
                rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
                small, k = resize_like_wasb(rgb, W, H)
                fr.append(small.astype(np.float32) / 255.0)
            t0 = time.time()
            hm = sess.run(None, {"frames": stack(fr)})[0][0]
            t_net += time.time() - t0
            n_fwd += 1
            for j in range(3):
                if dets[s + j] is None:
                    dets[s + j] = [(x / k, y / k, sc, mx) for (x, y, sc, mx) in blobs(hm[j])]
        tr = OnlineTracker(300.0)
        for i in range(n):
            best = tr.update(dets[i])
            p = (best[0], best[1]) if best is not None else None
            score.add(p, gts[i])
            sg.add(p, gts[i])
            nt = max(dets[i], key=lambda d: d[2]) if dets[i] else None
            score_notrack.add((nt[0], nt[1]) if nt else None, gts[i])
    per_game[g] = sg.summary()
    print(g, per_game[g], flush=True)

res = dict(all=score.summary(), all_without_tracker=score_notrack.summary(), per_game=per_game,
           cpu_ms_per_forward=round(1000 * t_net / max(1, n_fwd)), forwards=n_fwd)
print(json.dumps(res, indent=1))
if opt("--out"):
    json.dump(res, open(opt("--out"), "w"), indent=1)
