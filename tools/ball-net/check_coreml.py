"""On a Mac: runs BallNet.mlpackage in Apple's own Core ML on the test frames and checks it gives what the original
network (PyTorch, float32) gave on them here (testdata/reference.npz, made by make_testdata.py).

  python3 tools/ball-net/check_coreml.py modules/line-umpire-camera/ios/BallNet/BallNet.mlpackage tools/ball-net/testdata

For each processor choice (CPU only, CPU and GPU, CPU and Neural Engine, all) and each test input it prints the
largest difference anywhere in the heatmaps, the spots found and where, and the time a prediction takes. It fails
if a clear spot (peak 0.6 or more) moves by more than a pixel or its peak by more than 0.05, or one appears
or goes.
"""
import os
import sys
import time
import json

import numpy as np
from PIL import Image
import coremltools as ct

THRESH = 0.5


def spots(hm):
    """pixels above the threshold joined (8 neighbours), each at its centre of weight: (x, y, peak, mass)"""
    h, w = hm.shape
    seen = np.zeros_like(hm, dtype=bool)
    out = []
    for y0, x0 in zip(*np.where(hm > THRESH)):
        if seen[y0, x0]:
            continue
        stack = [(y0, x0)]
        seen[y0, x0] = True
        sx = sy = s = 0.0
        top = 0.0
        while stack:
            y, x = stack.pop()
            v = float(hm[y, x])
            s += v; sx += x * v; sy += y * v; top = max(top, v)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < h and 0 <= nx < w and not seen[ny, nx] and hm[ny, nx] > THRESH:
                        seen[ny, nx] = True
                        stack.append((ny, nx))
        out.append((sx / s, sy / s, top, s))
    return sorted(out, key=lambda t: -t[3])


def load_input(testdata, name):
    frames = [np.asarray(Image.open(os.path.join(testdata, f"{name}-{k}.png")).convert("RGB"), dtype=np.float32) / 255.0
              for k in range(3)]
    return np.concatenate([f.transpose(2, 0, 1) for f in frames], axis=0)[None]


def main():
    pkg, testdata = sys.argv[1], sys.argv[2]
    ref = np.load(os.path.join(testdata, "reference.npz"))
    names = json.load(open(os.path.join(testdata, "inputs.json")))
    failed = []
    units = [("CPU only", ct.ComputeUnit.CPU_ONLY), ("CPU and GPU", ct.ComputeUnit.CPU_AND_GPU),
             ("CPU and Neural Engine", ct.ComputeUnit.CPU_AND_NE), ("all", ct.ComputeUnit.ALL)]
    for label, cu in units:
        t0 = time.time()
        model = ct.models.MLModel(pkg, compute_units=cu)
        print(f"\n== {label} (loaded and compiled in {time.time() - t0:.1f} s)")
        if label == "all":
            plan(model)
        for n in names:
            x = load_input(testdata, n)
            want = ref[n].astype(np.float32)
            got = model.predict({"frames": x})["heatmaps"].astype(np.float32)
            times = []
            for _ in range(3):
                model.predict({"frames": x})
            for _ in range(20):
                t = time.perf_counter()
                model.predict({"frames": x})
                times.append((time.perf_counter() - t) * 1000)
            diff = float(np.abs(got - want).max())
            print(f"{n} {x.shape[2]}x{x.shape[3]}: {np.median(times):.2f} ms a prediction (median of 20), "
                  f"largest difference from PyTorch {diff:.4f}")
            for k in range(3):
                a, b = spots(want[0, k]), spots(got[0, k])
                print(f"  frame {k}: PyTorch {fmt(a)}")
                print(f"           Core ML {fmt(b)}")
                # the clear spots (peak 0.6 or more) must match one for one; a faint one at the threshold's edge
                # may come or go with float16's rounding without meaning anything
                ca, cb = [p for p in a if p[2] >= 0.6], [q for q in b if q[2] >= 0.6]
                if len(ca) != len(cb) or any(np.hypot(p[0] - q[0], p[1] - q[1]) > 1.0 or abs(p[2] - q[2]) > 0.05
                                             for p, q in zip(ca, cb)):
                    failed.append(f"{label} {n} frame {k}")
    print()
    if failed:
        print("DIFFERENT from the original network:", ", ".join(failed))
        sys.exit(1)
    print("Core ML gives the original network's answers on every test input and every processor.")


def fmt(sp):
    return "; ".join(f"({x:.2f}, {y:.2f}) peak {p:.3f} mass {m:.2f}" for x, y, p, m in sp) or "no spot"


def plan(model):
    """Which processor Core ML would give each operation (macOS 14.4 and later; skipped where unavailable)."""
    try:
        from coremltools.models.compute_plan import MLComputePlan
        path = model.get_compiled_model_path()
        cp = MLComputePlan.load_from_path(path=path, compute_units=ct.ComputeUnit.ALL)
        counts = {}
        prog = cp.model_structure.program
        for fn in prog.functions.values():
            for op in fn.block.operations:
                u = cp.get_compute_device_usage_for_mlprogram_operation(op)
                d = type(u.preferred_compute_device).__name__ if u else "none"
                counts[d] = counts.get(d, 0) + 1
        print("operations by preferred processor:", counts)
    except Exception as e:  # older macOS or coremltools
        print("(no compute plan here:", e, ")")


if __name__ == "__main__":
    main()
