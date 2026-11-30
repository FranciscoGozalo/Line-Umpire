"""The ball finders on amateur courts filmed from the back fence (yonggest/tennis-track-26 on Hugging Face, 60 fps,
brought to 1920x1080 as the app's camera gives it; prepared by prep_track26.py), scored per frame.

python eval_track26.py prepared_dir model.onnx mode [options] > result.json
  mode hand                     the app's hand-made finder (tools/ball-finder.mjs)
  mode whole --w 512 --h 288 --s 1   the network on the whole picture shrunk to w x h, frames t-s, t, t+s
  mode crop --c 128 --scale 1 --s 1 --centres gt|hand   the network on c x c crops (of a c/scale square of the
                                     picture) around given points: the true ball moved by up to 40 px, or the
                                     hand-made finder's spots (the second opinion)
Frames scored: those with two frames either side in their run (so every mode has the history it needs)."""
import sys, os, json, time, subprocess, tempfile
import numpy as np
import cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import session, resize_like_wasb, stack, blobs

prep, model, mode = sys.argv[1], sys.argv[2], sys.argv[3]
args = sys.argv[4:]
opt = lambda k, d=None: args[args.index(k) + 1] if k in args else d
S = int(opt("--s", 1))
TAU = 4.0
index = json.load(open(os.path.join(prep, "index.json")))
rng = np.random.default_rng(7)
sess = session(model) if mode != "hand" else None
MEAN_FRAMES = None


def band(w):
    return "far(<5px)" if w < 5 else ("mid(5-8px)" if w < 8 else "near(>=8px)")


def hand_spots(frames):
    n, h, w, _ = frames.shape
    with tempfile.NamedTemporaryFile(suffix=".yuv", delete=False, dir=os.environ.get("TMPDIR")) as f:
        for i in range(n):
            ycc = cv2.cvtColor(np.asarray(frames[i]), cv2.COLOR_RGB2YCrCb)  # BT.601 full range, as the finder's toYCbCr
            y = ycc[:, :, 0]
            cr = cv2.resize(ycc[:, :, 1], (w // 2, h // 2), interpolation=cv2.INTER_AREA)
            cb = cv2.resize(ycc[:, :, 2], (w // 2, h // 2), interpolation=cv2.INTER_AREA)
            f.write(y.tobytes()); f.write(cb.tobytes()); f.write(cr.tobytes())
        path = f.name
    outp = subprocess.run(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "hand_finder.mjs"),
                           path, str(w), str(h), str(n)], capture_output=True, check=True).stdout
    os.unlink(path)
    return json.loads(outp)


def run_crop(frames, t, cx, cy, c, scale):
    """the network on the c x c crop (of a (c/scale)-pixel square) centred near (cx, cy) in frames t-S, t, t+S;
    returns blobs in full-frame pixels"""
    side = int(round(c / scale))
    x0 = int(round(cx - side / 2)); y0 = int(round(cy - side / 2))
    x0 = min(max(0, x0), frames.shape[2] - side); y0 = min(max(0, y0), frames.shape[1] - side)
    fr = []
    for i in (t - S, t, t + S):
        crop = frames[i, y0:y0 + side, x0:x0 + side]
        if scale != 1:
            crop, _ = resize_like_wasb(crop, c, c)
        fr.append(crop.astype(np.float32) / 255.0)
    hm = sess.run(None, {"frames": stack(fr)})[0][0][1]
    return [(x0 + x / scale, y0 + y / scale, sc, mx) for (x, y, sc, mx) in blobs(hm)]


records = []  # per scored frame
crop_records = []
t_net, n_net = 0.0, 0
for run in index:
    frames = np.load(os.path.join(prep, run["name"] + ".npy"), mmap_mode="r")
    n = run["n"]
    gts_all = run["gts"]
    every = int(opt("--every", 1))
    ts = [t for t in range(2, n - 2) if t - S >= 0 and t + S < n and t % every == 0]
    spots = hand_spots(frames) if (mode == "hand" or opt("--centres") == "hand") else None
    if mode == "whole":
        W, H = int(opt("--w", 512)), int(opt("--h", 288))
        small = {}
        def get(i):
            if i not in small:
                s, k = resize_like_wasb(np.asarray(frames[i]), W, H)
                small[i] = (s.astype(np.float32) / 255.0, k)
            return small[i]
    for t in ts:
        gts = gts_all[t]
        rec = dict(run=run["name"], t=t, gts=gts)
        if mode == "hand":
            rec["dets"] = [(u, v, d, d) for (u, v, d) in spots[t]]
        elif mode == "whole":
            fr = [get(i)[0] for i in (t - S, t, t + S)]
            k = get(t)[1]
            t0 = time.time()
            hm = sess.run(None, {"frames": stack(fr)})[0][0][1]
            t_net += time.time() - t0; n_net += 1
            rec["dets"] = [(x / k, y / k, sc, mx) for (x, y, sc, mx) in blobs(hm)]
        elif mode == "crop":
            c, scale = int(opt("--c", 128)), float(opt("--scale", 1))
            centres = []
            if opt("--centres", "gt") == "gt":
                for g in gts:
                    off = rng.uniform(-40, 40, size=2)
                    centres.append((g[0] + off[0], g[1] + off[1], "ball"))
                # and one somewhere else in the lower two thirds of the picture, well away from any ball
                for _ in range(50):
                    p = (rng.uniform(64, 1856), rng.uniform(360, 1016))
                    if all(np.hypot(p[0] - g[0], p[1] - g[1]) > 120 for g in gts):
                        centres.append((p[0], p[1], "elsewhere"))
                        break
            else:
                for (u, v, d) in spots[t]:
                    near = any(np.hypot(u - g[0], v - g[1]) < max(TAU, d, g[2]) for g in gts)
                    centres.append((u, v, "ball" if near else "not ball"))
            for (cx, cy, truth) in centres:
                t0 = time.time()
                dets = run_crop(frames, t, cx, cy, c, scale)
                t_net += time.time() - t0; n_net += 1
                best = max(dets, key=lambda d: d[2]) if dets else None
                ok = best is not None and any(np.hypot(best[0] - g[0], best[1] - g[1]) < TAU for g in gts)
                crop_records.append(dict(run=run["name"], t=t, truth=truth, said_ball=best is not None,
                                         right_place=ok, best=best,
                                         gtw=min((g[2] for g in gts), default=None)))
        records.append(rec)
    print(run["name"], file=sys.stderr, flush=True)


def summarise_frames(records):
    out = {}
    for tau in (4.0, 8.0):
        tot = dict(frames=0, ball_frames=0, top_right=0, top_wrong=0, none=0, any_right=0, false_spots=0,
                   frames_with_false=0, err=[])
        bands = {}
        for r in records:
            gts = r["gts"]; dets = r["dets"]
            tot["frames"] += 1
            if not gts:
                continue
            tot["ball_frames"] += 1
            b = band(min(g[2] for g in gts))
            bb = bands.setdefault(b, dict(frames=0, top_right=0, any_right=0))
            bb["frames"] += 1
            dist = lambda d: min(np.hypot(d[0] - g[0], d[1] - g[1]) for g in gts)
            if dets:
                top = max(dets, key=lambda d: d[2])
                if dist(top) < tau:
                    tot["top_right"] += 1; bb["top_right"] += 1; tot["err"].append(dist(top))
                else:
                    tot["top_wrong"] += 1
            else:
                tot["none"] += 1
            if any(dist(d) < tau for d in dets):
                tot["any_right"] += 1; bb["any_right"] += 1
            nf = sum(1 for d in dets if dist(d) >= max(tau, 12.0))
            tot["false_spots"] += nf
            tot["frames_with_false"] += 1 if nf else 0
        bf = max(1, tot["ball_frames"])
        out[f"tau{int(tau)}"] = dict(
            frames=tot["frames"], ball_frames=tot["ball_frames"],
            found_pct=round(100 * tot["top_right"] / bf, 1),
            wrong_place_pct=round(100 * tot["top_wrong"] / bf, 1),
            nothing_pct=round(100 * tot["none"] / bf, 1),
            among_spots_pct=round(100 * tot["any_right"] / bf, 1),
            false_spots_per_frame=round(tot["false_spots"] / bf, 2),
            frames_with_false_pct=round(100 * tot["frames_with_false"] / bf, 1),
            median_err_px=round(float(np.median(tot["err"])), 2) if tot["err"] else None,
            by_size={k: dict(frames=v["frames"], found_pct=round(100 * v["top_right"] / v["frames"], 1),
                             among_spots_pct=round(100 * v["any_right"] / v["frames"], 1)) for k, v in sorted(bands.items())})
    return out


def summarise_crops(cr):
    out = {}
    for truth in sorted(set(c["truth"] for c in cr)):
        sub = [c for c in cr if c["truth"] == truth]
        d = dict(crops=len(sub), said_ball_pct=round(100 * sum(c["said_ball"] for c in sub) / len(sub), 1))
        if truth == "ball":
            d["right_place_pct"] = round(100 * sum(c["right_place"] for c in sub) / len(sub), 1)
            bands = {}
            for c in sub:
                b = band(c["gtw"]) if c["gtw"] is not None else "?"
                bb = bands.setdefault(b, [0, 0]); bb[0] += 1; bb[1] += c["right_place"]
            d["right_place_by_size"] = {k: f"{v[1]}/{v[0]} ({round(100 * v[1] / v[0], 1)}%)" for k, v in sorted(bands.items())}
        out[truth] = d
    return out


res = dict(mode=mode, args=args, spacing=S)
if mode in ("hand", "whole"):
    res["frames"] = summarise_frames(records)
if mode == "crop":
    res["crops"] = summarise_crops(crop_records)
if n_net:
    res["cpu_ms_per_forward"] = round(1000 * t_net / n_net, 1)
print(json.dumps(res, indent=1))
if opt("--dump"):
    json.dump(dict(records=records, crops=crop_records), open(opt("--dump"), "w"))
