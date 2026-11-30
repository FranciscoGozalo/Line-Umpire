"""The network's second opinion on a Test Clip from the court, here, before the phone is ever asked: every spot the
hand-made finder reported is looked at as BallNet.check would look at it (a 128 x 128 crop around it, shrunk so the
spot's own size is about 4 network pixels, the frames `spacing` before and after it), and said to be a ball or not.

  node tools/find-ball.mjs clip.mov --out seen.json            the hand-made finder's spots, frame by frame
  python tools/ball-net/eval/cost.py wasb_tennis_best.pth.tar ballnet.onnx   (once: an ONNX copy of the network)
  python tools/ball-net/eval/on_clip.py ballnet.onnx clip.mov seen.json [--spacing 4] [--every 4] [--out net.json]

It prints how many spots it confirmed, and writes, for each frame it judged, each spot with the network's answer
(confirmed, where it put the ball, its confidence): to compare with what was seen on court. The clip's own
frames are used as they are (1920 x 1080 from the app)."""
import os
import sys
import json
import collections

import numpy as np
import cv2

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import session, stack, blobs  # noqa: E402

args = sys.argv[1:]
opt = lambda k, d=None: args[args.index(k) + 1] if k in args else d
model, clip, seen = args[0], args[1], args[2]
S = int(opt("--spacing", 4))
EVERY = int(opt("--every", 4))
TARGET = 4.0
sess = session(model)
rows = json.load(open(seen))["frames"]

cap = cv2.VideoCapture(clip)
ring = collections.deque(maxlen=2 * S + 1)
out = []
confirmed = judged = 0
i = 0
while True:
    ok, bgr = cap.read()
    if not ok:
        break
    ring.append(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
    j = i - S  # the frame judged: S frames back
    i += 1
    if len(ring) < 2 * S + 1 or j % EVERY or j >= len(rows):
        continue
    h, w = ring[0].shape[:2]
    row = rows[j]
    spots = [row[2 + 3 * k: 5 + 3 * k] for k in range(int(row[1]))]
    answers = []
    for (u, v, d) in spots:
        scale = max(min(1.0, TARGET / d) if d > 0 else 1.0, 128 / min(w, h), 0.2)
        side = 128 / scale
        x0 = min(max(0.0, u - side / 2), w - side)
        y0 = min(max(0.0, v - side / 2), h - side)
        M = np.array([[scale, 0, -scale * x0], [0, scale, -scale * y0]], dtype=np.float32)
        fr = [cv2.warpAffine(ring[k], M, (128, 128), flags=cv2.INTER_LINEAR).astype(np.float32) / 255.0 for k in (0, S, 2 * S)]
        hm = sess.run(None, {"frames": stack(fr)})[0][0][1]
        b = max(blobs(hm), key=lambda q: q[2], default=None)
        nu, nv, peak = (x0 + b[0] / scale, y0 + b[1] / scale, b[3]) if b else (None, None, 0.0)
        yes = b is not None and np.hypot(nu - u, nv - v) < max(4.0, d)
        judged += 1
        confirmed += yes
        answers.append([u, v, d, bool(yes), nu, nv, round(peak, 3)])
    out.append([row[0], answers])

print(f"{clip}: {len(out)} frames judged (every {EVERY}th, frames {S} apart), {judged} spots, "
      f"{confirmed} confirmed as a ball ({100 * confirmed / max(1, judged):.0f}%)")
if opt("--out"):
    json.dump({"clip": clip, "spacing": S, "every": EVERY, "frames": out}, open(opt("--out"), "w"))
