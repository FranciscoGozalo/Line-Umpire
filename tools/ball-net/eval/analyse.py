"""Breaks the amateur-court results down by clip, by the ball's size and by whether it is in flight.

python analyse.py prepared_dir dump.json [dump.json ...]"""
import sys, os, json, collections
import numpy as np

prep = sys.argv[1]
index = {r["name"]: r for r in json.load(open(os.path.join(prep, "index.json")))}


def speed(run, t):
    g = index[run]["gts"]
    a, b = g[t - 1], g[t + 1]
    if len(a) != 1 or len(b) != 1:
        return None
    return float(np.hypot(a[0][0] - b[0][0], a[0][1] - b[0][1]) / 2)


def size(gts):
    w = min(g[2] for g in gts)
    return "far<5" if w < 5 else ("mid5-8" if w < 8 else "near>=8")


for path in sys.argv[2:]:
    d = json.load(open(path))
    print("==", os.path.basename(path))
    recs = d["records"]
    if recs and "dets" in recs[0]:
        groups = collections.defaultdict(lambda: [0, 0, 0, 0])  # frames, found top, any, false spots
        for r in recs:
            gts = r["gts"]
            if not gts:
                continue
            sp = speed(r["run"], r["t"])
            moving = "flight" if (sp is not None and sp >= 3) else ("slow" if sp is not None else "?")
            dist = lambda p: min(np.hypot(p[0] - g[0], p[1] - g[1]) for g in gts)
            top = max(r["dets"], key=lambda x: x[2]) if r["dets"] else None
            found = top is not None and dist(top) < 4
            anyf = any(dist(x) < 4 for x in r["dets"])
            false = sum(1 for x in r["dets"] if dist(x) >= 12)
            for key in ("all", "clip " + r["run"][:5], moving, moving + " " + size(gts), "clip " + r["run"][:5] + " " + moving):
                gg = groups[key]
                gg[0] += 1; gg[1] += found; gg[2] += anyf; gg[3] += false
        for k in sorted(groups):
            f, a, b, c = groups[k]
            print(f"  {k:28s} frames {f:4d}  found {100 * a / f:5.1f}%  among spots {100 * b / f:5.1f}%  false spots/frame {c / f:.2f}")
    if d.get("crops"):
        groups = collections.defaultdict(lambda: [0, 0, 0])
        for c in d["crops"]:
            sp = speed(c["run"], c["t"])
            moving = "flight" if (sp is not None and sp >= 3) else ("slow" if sp is not None else "?")
            sz = ("far<5" if c["gtw"] < 5 else ("mid5-8" if c["gtw"] < 8 else "near>=8")) if c["gtw"] else "?"
            for key in (c["truth"], c["truth"] + " " + moving, c["truth"] + " " + moving + " " + sz, c["truth"] + " clip " + c["run"][:5]):
                gg = groups[key]
                gg[0] += 1; gg[1] += c["said_ball"]; gg[2] += c["right_place"]
        for k in sorted(groups):
            n, s, r = groups[k]
            print(f"  {k:34s} crops {n:4d}  said ball {100 * s / n:5.1f}%  at the ball (<4 px) {100 * r / n:5.1f}%")
