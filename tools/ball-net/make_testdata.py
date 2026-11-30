"""Makes tools/ball-net/testdata: three frames of a real tennis court with the ball in flight, the network's inputs
cut from them, and what the original network (PyTorch, float32) gives on each, for the Mac check to compare Core ML
and the Swift class against (check_coreml.py, swift-check/main.swift, .github/workflows/ball-net.yml).

  .venv/bin/python tools/ball-net/make_testdata.py [--weights wasb_tennis_best.pth.tar]

The frames: clip OST01 of "Tennis Shot Side-View and Top-View Data Set for Player Analysis in Tennis" (Lai, Huang,
Lin, Lin and Lin, National Kaohsiung University of Science and Technology; Mendeley Data, doi 10.17632/75m8vz7jr2.4),
licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changed: three frames taken out of the clip
(18, 20 and 22, 1/30 of a second apart), saved as JPEG; the inputs cut and shrunk from them.
"""
import os
import sys
import json
import hashlib
import argparse
import tempfile
import urllib.request

import numpy as np
import cv2
import torch

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from ballnet_model import BallNet, build_wasb, fetch_weights  # noqa: E402

CLIP_URL = ("https://data.mendeley.com/public-files/datasets/75m8vz7jr2/files/"
            "76012c73-6ec3-44b9-bcd2-01e74b27296e/file_downloaded")
CLIP_SHA256 = "5654c81889eb979495112d52cb50cb064934d35c250196cbb4b7a3f80919f42d"
FRAMES = (18, 20, 22)
BALL = (1270.0, 517.0)  # roughly where the ball is in the middle frame (the network gives it exactly)
ACROSS = 9.5            # how many frame pixels across it is there
BALL_PIXELS = 4.0       # BallNet.swift's ballPixels: a crop is shrunk until the ball is about this across


def resize_like_wasb(rgb, out_w, out_h):
    """WASB's own resize: frame pixel (x / k, y / k) to network pixel (x, y), bilinear, no smoothing first."""
    k = out_w / rgb.shape[1]
    M = np.array([[k, 0, 0], [0, k, 0]], dtype=np.float32)
    return cv2.warpAffine(rgb, M, (out_w, out_h), flags=cv2.INTER_LINEAR)


def spots(hm, thresh=0.5):
    out = []
    n, labels = cv2.connectedComponents((hm > thresh).astype(np.uint8), connectivity=8)
    for m in range(1, n):
        ys, xs = np.where(labels == m)
        ws = hm[ys, xs].astype(np.float64)
        out.append([float((xs * ws).sum() / ws.sum()), float((ys * ws).sum() / ws.sum()), float(ws.max()), float(ws.sum())])
    return sorted(out, key=lambda s: -s[3])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--weights", default=os.path.join(HERE, "wasb_tennis_best.pth.tar"))
    ap.add_argument("--out", default=os.path.join(HERE, "testdata"))
    ap.add_argument("--clip", help="OST01.mp4 already downloaded")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    net = BallNet(build_wasb(fetch_weights(a.weights))).eval()

    with tempfile.TemporaryDirectory() as tmp:
        clip = a.clip or os.path.join(tmp, "OST01.mp4")
        if not a.clip:
            # Mendeley turns away Python's own client name, so this one says what it is
            req = urllib.request.Request(CLIP_URL, headers={"User-Agent": "line-umpire-tools/1.0"})
            with urllib.request.urlopen(req) as r, open(clip, "wb") as f:
                f.write(r.read())
        if hashlib.sha256(open(clip, "rb").read()).hexdigest() != CLIP_SHA256:
            raise SystemExit("the test clip is not the one these were made from")
        cap = cv2.VideoCapture(clip)
        got = {}
        i = 0
        while True:
            ok, f = cap.read()
            if not ok:
                break
            if i in FRAMES:
                got[i] = f
            i += 1
    # the JPEGs are what both checks start from: read them back, so the inputs are exactly what the Mac decodes
    full = []
    for k, n in enumerate(FRAMES):
        path = os.path.join(a.out, f"frame-{k}.jpg")
        cv2.imwrite(path, got[n], [cv2.IMWRITE_JPEG_QUALITY, 90])
        full.append(cv2.cvtColor(cv2.imread(path), cv2.COLOR_BGR2RGB))

    inputs = {}
    inputs["whole"] = ([resize_like_wasb(f, 512, 288) for f in full], dict(x0=0.0, y0=0.0, scale=512 / 1920))
    # crops as BallNet.check makes them: around the point, shrunk so the ball is about BALL_PIXELS across
    for side in (128, 96):
        scale = max(min(1.0, BALL_PIXELS / ACROSS), side / 1080, 0.2)
        cover = side / scale
        x0 = min(max(0.0, BALL[0] - cover / 2), 1920 - cover)
        y0 = min(max(0.0, BALL[1] - cover / 2), 1080 - cover)
        M = np.array([[scale, 0, -scale * x0], [0, scale, -scale * y0]], dtype=np.float32)
        inputs[f"crop{side}"] = ([cv2.warpAffine(f, M, (side, side), flags=cv2.INTER_LINEAR) for f in full],
                                 dict(x0=x0, y0=y0, scale=scale, u=BALL[0], v=BALL[1], across=ACROSS))

    ref = {}
    expected = {}
    for name, (frames, where) in inputs.items():
        for k, f in enumerate(frames):
            cv2.imwrite(os.path.join(a.out, f"{name}-{k}.png"), cv2.cvtColor(f, cv2.COLOR_RGB2BGR))
        x = np.concatenate([f.astype(np.float32).transpose(2, 0, 1) / 255.0 for f in frames], axis=0)[None]
        with torch.no_grad():
            hm = net(torch.from_numpy(x)).numpy()
        ref[name] = hm.astype(np.float16)
        mid = spots(hm[0, 1])
        expected[name] = dict(where, spots=[[where["x0"] + s[0] / where["scale"], where["y0"] + s[1] / where["scale"], s[2], s[3]]
                                            for s in mid],
                              # every frame's spots in the network's own pixels, for Core ML run on these inputs
                              network=[spots(hm[0, k]) for k in range(3)])
        print(name, x.shape, "middle frame's spots (frame pixels):", expected[name]["spots"])
    np.savez_compressed(os.path.join(a.out, "reference.npz"), **ref)
    json.dump(list(inputs.keys()), open(os.path.join(a.out, "inputs.json"), "w"))
    json.dump(expected, open(os.path.join(a.out, "expected.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
