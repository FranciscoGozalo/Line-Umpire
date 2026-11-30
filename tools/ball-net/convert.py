"""Makes the ball network's models (modules/line-umpire-camera/ios/BallNet/BallNet128, BallNet96 and BallNet288x512
.mlpackage) from WASB's published tennis weights: one model a size, each size fixed.

  python3 -m venv .venv && .venv/bin/pip install -r tools/ball-net/requirements.txt
  .venv/bin/python tools/ball-net/convert.py [--weights wasb_tennis_best.pth.tar]

Runs on Linux or a Mac (coremltools converts anywhere; only a Mac can run the result: .github/workflows/ball-net.yml).
The weights are fetched from the authors' link if not given, and checked against the file this was made from.
"""
import os
import sys
import shutil
import argparse

import numpy as np
import torch
import coremltools as ct

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from ballnet_model import BallNet, build_wasb, fetch_weights  # noqa: E402

REPO = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(REPO, "modules", "line-umpire-camera", "ios", "BallNet")

# The sizes the phone may hand it (height, width), one model each: a crop around a candidate at the camera's own
# pixels, and the whole picture shrunk as WASB was trained (or a 512 x 288 window of the picture). One model
# offering all three (Core ML's EnumeratedShapes) traps inside Core ML's CPU engine (BNNS) at its first prediction on
# macOS 26.7, whatever its precision or target, while a model of one fixed size runs (tools/ball-net/variants.py,
# the Ball net workflow's variants job, 30 November 2026); the iPhone shares that engine.
SHAPES = {"BallNet128": (128, 128), "BallNet96": (96, 96), "BallNet288x512": (288, 512)}
VERSION = "wasb-tennis-2"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--weights", default=os.path.join(HERE, "wasb_tennis_best.pth.tar"))
    ap.add_argument("--out", default=OUT)
    a = ap.parse_args()

    net = BallNet(build_wasb(fetch_weights(a.weights))).eval()
    os.makedirs(a.out, exist_ok=True)
    for name, (h, w) in SHAPES.items():
        traced = torch.jit.trace(net, torch.rand(1, 9, h, w))
        ml = ct.convert(
            traced,
            inputs=[ct.TensorType(name="frames", shape=(1, 9, h, w), dtype=np.float32)],
            outputs=[ct.TensorType(name="heatmaps", dtype=np.float32)],
            convert_to="mlprogram",
            compute_precision=ct.precision.FLOAT16,
            minimum_deployment_target=ct.target.iOS16,
        )
        ml.short_description = ("Tennis ball finder: WASB (Tarashima et al., BMVC 2023) with its authors' tennis "
                                f"weights, for {h} x {w}. Three frames in, one heatmap per frame out.")
        ml.author = "WASB: NTT Communications (MIT licence); converted for Line Umpire"
        ml.license = "MIT (see LICENSE-WASB.txt)"
        ml.version = VERSION
        ml.input_description["frames"] = f"Three frames, oldest first, each red, green, blue from 0 to 1: 1 x 9 x {h} x {w}"
        ml.output_description["heatmaps"] = f"For each frame, the chance that the ball's centre is at each pixel: 1 x 3 x {h} x {w}"
        ml.user_defined_metadata["source"] = "https://github.com/nttcom/WASB-SBDT wasb_tennis_best.pth.tar"
        path = os.path.join(a.out, name + ".mlpackage")
        if os.path.exists(path):
            shutil.rmtree(path)
        ml.save(path)
        size = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(path) for f in fs)
        print(f"{path}: {size / 1e6:.2f} MB")
    print(f"{sum(p.numel() for p in net.parameters()) / 1e6:.3f} M weights")


if __name__ == "__main__":
    main()
