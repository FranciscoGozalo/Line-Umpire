"""Makes modules/line-umpire-camera/ios/BallNet/BallNet.mlpackage from WASB's published tennis weights.

  python3 -m venv .venv && .venv/bin/pip install -r tools/ball-net/requirements.txt
  .venv/bin/python tools/ball-net/convert.py [--weights wasb_tennis_best.pth.tar]

Runs on Linux or a Mac (coremltools converts anywhere; only a Mac can run the result: .github/workflows/ball-net.yml).
The weights are fetched from the authors' link if not given, and checked against the file this was made from.
"""
import os
import sys
import argparse

import numpy as np
import torch
import coremltools as ct

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from ballnet_model import BallNet, build_wasb, fetch_weights  # noqa: E402

REPO = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(REPO, "modules", "line-umpire-camera", "ios", "BallNet", "BallNet.mlpackage")

# The sizes the phone may hand it (height, width). A crop around a candidate at the camera's own pixels, and the
# whole picture shrunk as WASB was trained (or a 512 x 288 window of the picture). Each is compiled for the Neural
# Engine on its own; the first is the default.
SHAPES = [(128, 128), (96, 96), (288, 512)]
VERSION = "wasb-tennis-1"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--weights", default=os.path.join(HERE, "wasb_tennis_best.pth.tar"))
    ap.add_argument("--out", default=OUT)
    a = ap.parse_args()

    net = BallNet(build_wasb(fetch_weights(a.weights))).eval()
    example = torch.rand(1, 9, *SHAPES[0])
    traced = torch.jit.trace(net, example)
    shapes = ct.EnumeratedShapes(shapes=[(1, 9, h, w) for (h, w) in SHAPES], default=(1, 9, *SHAPES[0]))
    ml = ct.convert(
        traced,
        inputs=[ct.TensorType(name="frames", shape=shapes, dtype=np.float32)],
        outputs=[ct.TensorType(name="heatmaps", dtype=np.float32)],
        convert_to="mlprogram",
        compute_precision=ct.precision.FLOAT16,
        minimum_deployment_target=ct.target.iOS16,
    )
    ml.short_description = ("Tennis ball finder: WASB (Tarashima et al., BMVC 2023) with its authors' tennis weights. "
                            "Three frames in, one heatmap per frame out.")
    ml.author = "WASB: NTT Communications (MIT licence); converted for Line Umpire"
    ml.license = "MIT (see LICENSE-WASB.txt)"
    ml.version = VERSION
    ml.input_description["frames"] = ("Three frames, oldest first, each red, green, blue from 0 to 1: 1 x 9 x H x W, "
                                      "H x W one of " + ", ".join(f"{h} x {w}" for h, w in SHAPES))
    ml.output_description["heatmaps"] = "For each frame, the chance that the ball's centre is at each pixel: 1 x 3 x H x W"
    ml.user_defined_metadata["shapes"] = ";".join(f"{h}x{w}" for h, w in SHAPES)
    ml.user_defined_metadata["source"] = "https://github.com/nttcom/WASB-SBDT wasb_tennis_best.pth.tar"
    if os.path.exists(a.out):
        import shutil
        shutil.rmtree(a.out)
    ml.save(a.out)
    size = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(a.out) for f in fs)
    print(f"{a.out}: {size / 1e6:.2f} MB, {sum(p.numel() for p in net.parameters()) / 1e6:.3f} M weights")


if __name__ == "__main__":
    main()
