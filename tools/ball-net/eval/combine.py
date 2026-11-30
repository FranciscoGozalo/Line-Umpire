"""The table in docs/ball-net.md: per-frame results on balls in flight (moving 3 pixels a frame or more), several
prepared folders together, by the ball's size: found (the strongest spot within 4 px of the ball) and spots a frame
12 px or more from it.

python combine.py prepared_dir:dump.json [prepared_dir:dump.json ...]   (dumps from eval_track26.py --dump)"""
import os
import sys
import json

import numpy as np

tot = {k: [0, 0] for k in ("all", "far", "mid", "near")}
false = [0, 0]
for pair in sys.argv[1:]:
    prep, dump = pair.split(":", 1)
    index = {r["name"]: r for r in json.load(open(os.path.join(prep, "index.json")))}
    for r in json.load(open(dump))["records"]:
        g = index[r["run"]]["gts"]
        t = r["t"]
        if not (len(g[t - 1]) == 1 and len(g[t]) == 1 and len(g[t + 1]) == 1):
            continue
        if np.hypot(g[t - 1][0][0] - g[t + 1][0][0], g[t - 1][0][1] - g[t + 1][0][1]) / 2 < 3:
            continue
        b = g[t][0]
        size = "far" if b[2] < 5 else ("mid" if b[2] < 8 else "near")
        dets = r["dets"]
        top = max(dets, key=lambda d: d[2]) if dets else None
        ok = top is not None and np.hypot(top[0] - b[0], top[1] - b[1]) < 4
        for k in ("all", size):
            tot[k][0] += 1
            tot[k][1] += ok
        false[0] += 1
        false[1] += sum(1 for d in dets if np.hypot(d[0] - b[0], d[1] - b[1]) >= 12)
print({k: f"{100 * v[1] / v[0]:.1f}% of {v[0]}" for k, v in tot.items() if v[0]},
      f"spots a frame away from the ball {false[1] / max(1, false[0]):.2f}")
